/* Stdin command parser + main loop for uinput-helper.
 *
 * Commands (one per line):
 *   MOVE <x> <y>     move pointer to absolute coordinates
 *   CLICK <button>   press and release (1=left, 2=middle, 3=right)
 *   DOWN <button>    press button
 *   UP <button>      release button
 */

#include <linux/uinput.h>
#include <unistd.h>
#include <stdio.h>
#include "uinput-helper.h"

void handle_command(const char *line) {
    int x, y, button;
    if (sscanf(line, "MOVE %d %d", &x, &y) == 2) {
        emit(EV_KEY, BTN_TOOL_PEN, 1);  /* assert proximity every move */
        emit(EV_ABS, ABS_X, x);
        emit(EV_ABS, ABS_Y, y);
        sync_event();
    } else if (sscanf(line, "CLICK %d", &button) == 1) {
        int code = btn_code(button);
        emit(EV_KEY, BTN_TOOL_PEN, 1);  /* ensure proximity */
        emit(EV_KEY, code, 1);
        sync_event();
        usleep(50000);  /* 50ms press duration */
        emit(EV_KEY, code, 0);
        sync_event();
    } else if (sscanf(line, "DOWN %d", &button) == 1) {
        emit(EV_KEY, btn_code(button), 1);
        sync_event();
    } else if (sscanf(line, "UP %d", &button) == 1) {
        emit(EV_KEY, btn_code(button), 0);
        sync_event();
    }
    /* Unknown commands silently ignored */
}

void run_command_loop(void) {
    char line[256];
    while (fgets(line, sizeof(line), stdin)) {
        handle_command(line);
    }
}
