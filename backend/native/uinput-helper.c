/*
 * uinput-helper — per-display virtual input device for vncPool.
 *
 * Creates a virtual absolute-pointer device via /dev/uinput, prints the
 * resulting /dev/input/eventN path on stdout, then forwards stdin commands
 * (see uinput-commands.c).
 *
 * One instance runs per display. Xorg is configured to read only from this
 * device (AutoAddDevices false + explicit InputDevice section), so each
 * display's input is fully isolated.
 *
 * Build: see Dockerfile (compiles uinput-*.c together).
 * Usage: uinput-helper <device-name> <screen-width> <screen-height>
 */

#include <linux/uinput.h>
#include <fcntl.h>
#include <unistd.h>
#include <stdio.h>
#include <stdlib.h>
#include <signal.h>
#include <sys/stat.h>
#include "uinput-helper.h"

int uinput_fd = -1;

static void cleanup(int sig) {
    if (sig) fprintf(stderr, "[uinput-helper] signal %d, cleaning up\n", sig);
    if (uinput_fd >= 0) {
        ioctl(uinput_fd, UI_DEV_DESTROY);
        close(uinput_fd);
    }
    _exit(sig ? 1 : 0);
}

int main(int argc, char *argv[]) {
    if (argc < 4) {
        fprintf(stderr, "Usage: %s <name> <width> <height>\n", argv[0]);
        return 1;
    }

    const char *name = argv[1];
    int width  = atoi(argv[2]);
    int height = atoi(argv[3]);

    if (width <= 0 || height <= 0) {
        fprintf(stderr, "Invalid dimensions: %dx%d\n", width, height);
        return 1;
    }

    signal(SIGTERM, cleanup);
    signal(SIGINT,  cleanup);

    uinput_fd = open("/dev/uinput", O_WRONLY | O_NONBLOCK);
    if (uinput_fd < 0) {
        perror("open /dev/uinput");
        return 1;
    }

    enable_event_bits();

    if (create_uinput_device(name, width, height) < 0) {
        close(uinput_fd);
        return 1;
    }

    /* Wait for udev to create the device node */
    usleep(200000);

    char devpath[256] = "";
    if (find_device_path(name, devpath, sizeof(devpath)) < 0) {
        fprintf(stderr, "Could not find device path for '%s'\n", name);
        cleanup(0);
        return 1;
    }

    /* Make the device world-readable so Xorg's evdev driver can open it.
     * In Docker containers, bind-mounted /dev/input devices may have
     * restrictive group permissions that even root can't override via
     * the cgroup device allowlist. */
    chmod(devpath, 0666);

    /* Output the device path — the Node backend reads this */
    printf("%s\n", devpath);
    fflush(stdout);

    /* Signal pen-in-proximity so evdev processes absolute position events */
    emit(EV_KEY, BTN_TOOL_PEN, 1);
    sync_event();

    fprintf(stderr, "[uinput-helper] %s ready on %s\n", name, devpath);
    run_command_loop();

    cleanup(0);
    return 0;
}
