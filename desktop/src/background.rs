use std::io;
use std::sync::Mutex;
use tauri::WebviewWindow;

#[link(name = "user32")]
extern "system" {
    fn GetWindowLongW(hwnd: isize, index: i32) -> i32;
    fn SetWindowLongW(hwnd: isize, index: i32, value: i32) -> i32;
    fn SetLayeredWindowAttributes(hwnd: isize, key: u32, alpha: u8, flags: u32) -> i32;
}

const GWL_EXSTYLE: i32 = -20;
const WS_EX_LAYERED: i32 = 0x80000;
const COLOR_KEY: u32 = 0x03fe01; // COLORREF for the stage's RGB(1,254,3).
static PREVIOUS_WINDOW: Mutex<Option<(i32, bool)>> = Mutex::new(None);

pub fn set(window: &WebviewWindow, active: bool) -> Result<(), Box<dyn std::error::Error>> {
    let hwnd = window.hwnd()?.0 as isize;
    let mut previous = PREVIOUS_WINDOW.lock().unwrap_or_else(|error| error.into_inner());
    if active {
        if previous.is_some() { return Ok(()); }
        let was_fullscreen = window.is_fullscreen()?;
        let style = unsafe { GetWindowLongW(hwnd, GWL_EXSTYLE) };
        window.set_fullscreen(true)?;
        unsafe {
            SetWindowLongW(hwnd, GWL_EXSTYLE, style | WS_EX_LAYERED);
            if SetLayeredWindowAttributes(hwnd, COLOR_KEY, 255, 1) == 0 {
                let error = io::Error::last_os_error();
                SetWindowLongW(hwnd, GWL_EXSTYLE, style);
                window.set_fullscreen(was_fullscreen)?;
                return Err(error.into());
            }
        }
        *previous = Some((style, was_fullscreen));
    } else if let Some((style, was_fullscreen)) = *previous {
        unsafe { SetWindowLongW(hwnd, GWL_EXSTYLE, style); }
        window.set_fullscreen(was_fullscreen)?;
        *previous = None;
    }
    Ok(())
}
