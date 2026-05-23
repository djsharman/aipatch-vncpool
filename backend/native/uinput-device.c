/* Virtual uinput device creation + sysfs lookup for uinput-helper. */

#include <linux/uinput.h>
#include <unistd.h>
#include <string.h>
#include <stdio.h>
#include <glob.h>
#include "uinput-helper.h"

int create_uinput_device(const char *name, int width, int height) {
    struct uinput_user_dev uidev;
    memset(&uidev, 0, sizeof(uidev));
    snprintf(uidev.name, UINPUT_MAX_NAME_SIZE, "%s", name);
    uidev.id.bustype = BUS_VIRTUAL;
    uidev.id.vendor  = 0x7670;  /* 'vp' */
    uidev.id.product = 0x0001;
    uidev.id.version = 1;
    uidev.absmin[ABS_X] = 0;
    uidev.absmax[ABS_X] = width - 1;
    uidev.absmin[ABS_Y] = 0;
    uidev.absmax[ABS_Y] = height - 1;

    if (write(uinput_fd, &uidev, sizeof(uidev)) != sizeof(uidev)) {
        perror("write uinput_user_dev");
        return -1;
    }
    if (ioctl(uinput_fd, UI_DEV_CREATE) < 0) {
        perror("UI_DEV_CREATE");
        return -1;
    }
    return 0;
}

static void extract_event_path(const char *sys_path, char *out, size_t out_size) {
    const char *p = strstr(sys_path, "event");
    if (!p) return;
    char evname[32];
    sscanf(p, "%31[^/]", evname);
    snprintf(out, out_size, "/dev/input/%s", evname);
}

int find_device_path(const char *name, char *out, size_t out_size) {
    glob_t g;
    out[0] = 0;
    if (glob("/sys/class/input/event*/device/name", 0, NULL, &g) != 0) {
        return -1;
    }
    for (size_t i = 0; i < g.gl_pathc; i++) {
        FILE *f = fopen(g.gl_pathv[i], "r");
        if (!f) continue;
        char buf[256];
        if (fgets(buf, sizeof(buf), f)) {
            buf[strcspn(buf, "\n")] = 0;
            if (strcmp(buf, name) == 0) {
                extract_event_path(g.gl_pathv[i], out, out_size);
            }
        }
        fclose(f);
        if (out[0]) break;
    }
    globfree(&g);
    return out[0] ? 0 : -1;
}
