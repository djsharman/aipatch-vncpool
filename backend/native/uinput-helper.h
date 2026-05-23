/* uinput-helper — shared declarations.
 *
 * Implementation split across:
 *   uinput-helper.c     main + signal handling
 *   uinput-events.c     low-level evdev event emission
 *   uinput-device.c     virtual device creation + sysfs lookup
 *   uinput-commands.c   stdin command parser + loop
 */

#ifndef UINPUT_HELPER_H
#define UINPUT_HELPER_H

#include <stddef.h>

extern int uinput_fd;

/* events */
void emit(int type, int code, int value);
void sync_event(void);
int  btn_code(int button);
void enable_event_bits(void);

/* device */
int  create_uinput_device(const char *name, int width, int height);
int  find_device_path(const char *name, char *out, size_t out_size);

/* commands */
void handle_command(const char *line);
void run_command_loop(void);

#endif /* UINPUT_HELPER_H */
