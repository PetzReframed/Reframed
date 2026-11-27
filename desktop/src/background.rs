use std::io;
use std::sync::Mutex;
use tauri::WebviewWindow;

#[link(name = "user32")]
extern "system" {
    fn GetWindowLongW(hwnd: isize, index: i32) -> i32;
    fn SetWindowLongW(hwnd: isize, index: i32, value: i32) -> i32;
    fn GetLayeredWindowAttributes(hwnd: isize, key: *mut u32, alpha: *mut u8, flags: *mut u32) -> i32;
    fn SetLayeredWindowAttributes(hwnd: isize, key: u32, alpha: u8, flags: u32) -> i32;
    fn SetWindowPos(hwnd: isize, after: isize, x: i32, y: i32, cx: i32, cy: i32, flags: u32) -> i32;
}

#[link(name = "kernel32")]
extern "system" {
    fn SetLastError(error: u32);
}

const GWL_EXSTYLE: i32 = -20;
const WS_EX_TOPMOST: i32 = 0x8;
const WS_EX_TRANSPARENT: i32 = 0x20;
const WS_EX_LAYERED: i32 = 0x80000;
const HIT_TEST_STYLES: i32 = WS_EX_LAYERED | WS_EX_TRANSPARENT;
const COLOR_KEY: u32 = 0x03fe01; // COLORREF for the stage's RGB(1,254,3).
const LWA_COLORKEY: u32 = 1;

#[derive(Clone, Copy)]
struct Layer {
    key: u32,
    alpha: u8,
    flags: u32,
}

#[derive(Clone, Copy)]
struct PreviousWindow {
    fullscreen: bool,
    style: i32,
    layer: Option<Layer>,
}

static PREVIOUS_WINDOW: Mutex<Option<PreviousWindow>> = Mutex::new(None);

fn checked(result: i32) -> io::Result<()> {
    if result == 0 { Err(io::Error::last_os_error()) } else { Ok(()) }
}

// Both window-long functions can legitimately return a previous style of zero.
fn window_long(call: impl FnOnce() -> i32) -> io::Result<i32> {
    unsafe { SetLastError(0) };
    let value = call();
    if value == 0 {
        let error = io::Error::last_os_error();
        if error.raw_os_error() != Some(0) { return Err(error); }
    }
    Ok(value)
}

fn style(hwnd: isize) -> io::Result<i32> {
    window_long(|| unsafe { GetWindowLongW(hwnd, GWL_EXSTYLE) })
}

fn with_hit_test_styles(current: i32, target: i32) -> i32 {
    (current & !HIT_TEST_STYLES) | (target & HIT_TEST_STYLES)
}

fn apply_window(hwnd: isize, target: i32, layer: Option<Layer>, topmost: bool) -> io::Result<()> {
    // Windows passes clicks through color-keyed pixels. WS_EX_TRANSPARENT would
    // also pass through the pets, toys and menus.
    let current = style(hwnd)?;
    let next = with_hit_test_styles(current, target);
    if next != current {
        window_long(|| unsafe { SetWindowLongW(hwnd, GWL_EXSTYLE, next) })?;
    }
    if let Some(layer) = layer {
        checked(unsafe { SetLayeredWindowAttributes(hwnd, layer.key, layer.alpha, layer.flags) })?;
    }
    const HWND_TOPMOST: isize = -1;
    const HWND_NOTOPMOST: isize = -2;
    const SWP_NOSIZE: u32 = 1;
    const SWP_NOMOVE: u32 = 2;
    const SWP_NOACTIVATE: u32 = 0x10;
    const SWP_FRAMECHANGED: u32 = 0x20;
    let after = if topmost { HWND_TOPMOST } else { HWND_NOTOPMOST };
    checked(unsafe { SetWindowPos(hwnd, after, 0, 0, 0, 0,
        SWP_NOSIZE | SWP_NOMOVE | SWP_NOACTIVATE | SWP_FRAMECHANGED) })
}

impl PreviousWindow {
    fn capture(window: &WebviewWindow, hwnd: isize) -> Result<Self, Box<dyn std::error::Error>> {
        let fullscreen = window.is_fullscreen()?;
        let style = style(hwnd)?;
        let layer = if style & WS_EX_LAYERED != 0 {
            let mut layer = Layer { key: 0, alpha: 0, flags: 0 };
            checked(unsafe { GetLayeredWindowAttributes(hwnd, &mut layer.key, &mut layer.alpha, &mut layer.flags) })?;
            Some(layer)
        } else { None };
        Ok(Self { fullscreen, style, layer })
    }

    fn restore(self, window: &WebviewWindow, hwnd: isize) -> Result<(), Box<dyn std::error::Error>> {
        window.set_fullscreen(self.fullscreen)?;
        apply_window(hwnd, self.style, self.layer, self.style & WS_EX_TOPMOST != 0)?;
        Ok(())
    }
}

pub fn set(window: &WebviewWindow, active: bool) -> Result<(), Box<dyn std::error::Error>> {
    let hwnd = window.hwnd()?.0 as isize;
    let mut previous = PREVIOUS_WINDOW.lock().unwrap_or_else(|error| error.into_inner());
    match (active, *previous) {
        (true, None) => {
            let saved = PreviousWindow::capture(window, hwnd)?;
            window.set_fullscreen(true)?;
            *previous = Some(saved);
            let layer = Layer { key: COLOR_KEY, alpha: 255, flags: LWA_COLORKEY };
            if let Err(error) = apply_window(hwnd, WS_EX_LAYERED, Some(layer), true) {
                saved.restore(window, hwnd)?;
                *previous = None;
                return Err(error.into());
            }
        }
        (false, Some(saved)) => {
            saved.restore(window, hwnd)?;
            *previous = None;
        }
        _ => {}
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn desktop_keeps_solid_pixels_interactive_and_restores_only_its_style_bits() {
        for layer in [0, WS_EX_LAYERED, WS_EX_TRANSPARENT, HIT_TEST_STYLES] {
            let before = 0x40000 | layer;
            let active = with_hit_test_styles(before, WS_EX_LAYERED);
            assert_eq!(active, 0x40000 | WS_EX_LAYERED);
            let changed = active | 0x80;
            assert_eq!(with_hit_test_styles(changed, before), before | 0x80);
        }
    }
}
