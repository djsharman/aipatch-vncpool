/* Low-level evdev event emission for uinput-helper. */

#include <linux/uinput.h>
#include <unistd.h>
#include <string.h>
#include "uinput-helper.h"

void emit(int type, int code, int value) {
    struct input_event ev;
    memset(&ev, 0, sizeof(ev));
    ev.type  = type;
    ev.code  = code;
    ev.value = value;
    write(uinput_fd, &ev, sizeof(ev));
}

void sync_event(void) {
    emit(EV_SYN, SYN_REPORT, 0);
}

int btn_code(int button) {
    switch (button) {
        case 2:  return BTN_MIDDLE;
        case 3:  return BTN_RIGHT;
        default: return BTN_LEFT;
    }
}

void enable_event_bits(void) {
    ioctl(uinput_fd, UI_SET_EVBIT, EV_KEY);
    ioctl(uinput_fd, UI_SET_EVBIT, EV_ABS);
    ioctl(uinput_fd, UI_SET_EVBIT, EV_SYN);

    ioctl(uinput_fd, UI_SET_KEYBIT, BTN_LEFT);
    ioctl(uinput_fd, UI_SET_KEYBIT, BTN_RIGHT);
    ioctl(uinput_fd, UI_SET_KEYBIT, BTN_MIDDLE);

    ioctl(uinput_fd, UI_SET_ABSBIT, ABS_X);
    ioctl(uinput_fd, UI_SET_ABSBIT, ABS_Y);

    /* Set INPUT_PROP_POINTER so the device is recognised as a pointer.
     * Also enable BTN_TOOL_PEN — evdev 2.10.x ignores INPUT_PROP and
     * classifies ABS_X+ABS_Y devices as touchscreens by default.
     * BTN_TOOL_PEN triggers evdev's tablet path, which generates normal
     * pointer motion and button events that all X11 apps handle. */
    ioctl(uinput_fd, UI_SET_PROPBIT, INPUT_PROP_POINTER);
    ioctl(uinput_fd, UI_SET_KEYBIT, BTN_TOOL_PEN);
}
