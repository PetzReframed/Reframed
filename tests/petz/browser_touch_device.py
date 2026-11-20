"""A touch-primary device for the phone checks: the pointer Chromium reports to the page.

A phone reports a coarse pointer steadily, and the page shows its touch bar by that ((pointer: coarse),
web/petz/browser-mobile-controls.js). A Playwright touch context (has_touch) answers the same from an override that Chromium's
touch emulation keeps in the page's renderer. The browser replaces that override with the machine's own pointer (a mouse:
fine, with hover) whenever it sends its preferences to the page again, and it does so at every system-wide setting
change (a WM_SETTINGCHANGE broadcast, a theme or colour change). From then on the page sees one touch point and a fine
pointer, which is a desktop that merely has a touchscreen and not a phone: the touch bar stays hidden until the first
touch.

TOUCH_DEVICE_ARGS are launch arguments that make the coarse pointer without hover the browser's own answer (Blink
settings, applied again after every preference update), so it holds. They cover every page of that browser, so a check
that also opens a desktop page launches a second browser without them.
"""
# Blink's PointerType: 2 is coarse (4 fine); HoverType: 1 is none (2 hover).
TOUCH_DEVICE_ARGS = ['--blink-settings=primaryPointerType=2,availablePointerTypes=2,primaryHoverType=1,availableHoverTypes=1']
