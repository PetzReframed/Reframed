use std::io;
use tauri::WebviewWindow;

#[link(name = "gdi32")]
extern "system" {
    fn CreateRectRgn(left: i32, top: i32, right: i32, bottom: i32) -> isize;
    fn CombineRgn(dest: isize, first: isize, second: isize, mode: i32) -> i32;
    fn DeleteObject(object: isize) -> i32;
}

#[link(name = "user32")]
extern "system" {
    fn SetWindowRgn(hwnd: isize, region: isize, redraw: i32) -> i32;
}

// WebView2 composites its child HWND independently of the parent's layer key.
// A region on the fullscreen top-level window cuts holes through both windows.
pub fn apply(window: &WebviewWindow, rectangles: &[[i32; 4]]) -> io::Result<()> {
    let hwnd = window.hwnd().map_err(io::Error::other)?.0 as isize;
    let region = unsafe { CreateRectRgn(0, 0, 0, 0) };
    if region == 0 { return Err(io::Error::last_os_error()); }
    for &[left, top, right, bottom] in rectangles {
        let rect = unsafe { CreateRectRgn(left, top, right, bottom) };
        if rect == 0 {
            let error = io::Error::last_os_error();
            unsafe { DeleteObject(region) };
            return Err(error);
        }
        const RGN_OR: i32 = 2;
        let combined = unsafe { CombineRgn(region, region, rect, RGN_OR) };
        let error = if combined == 0 { Some(io::Error::last_os_error()) } else { None };
        unsafe { DeleteObject(rect) };
        if let Some(error) = error {
            unsafe { DeleteObject(region) };
            return Err(error);
        }
    }
    if unsafe { SetWindowRgn(hwnd, region, 1) } == 0 {
        let error = io::Error::last_os_error();
        unsafe { DeleteObject(region) };
        return Err(error);
    }
    // SetWindowRgn takes ownership on success.
    Ok(())
}

pub fn clear(window: &WebviewWindow) -> io::Result<()> {
    let hwnd = window.hwnd().map_err(io::Error::other)?.0 as isize;
    if unsafe { SetWindowRgn(hwnd, 0, 1) } == 0 { return Err(io::Error::last_os_error()); }
    Ok(())
}
