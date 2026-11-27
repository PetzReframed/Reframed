//! Exercise the installed WKWebView and AppKit's actual mouse-down hit test.
use core_graphics::{display::CGDisplay, event::CGEvent, event_source::{CGEventSource, CGEventSourceStateID}};
use objc2::MainThreadMarker;
use objc2_app_kit::NSWindow;
use std::time::{Duration, Instant};
use tauri::{Manager, WebviewWindow};

#[derive(Debug)]
struct Sample {
    frame: [f64; 4],
    colors: [[u8; 4]; 2],
    left: bool,
    right: bool,
    topmost: bool,
}

// Only sample this process's own window. Resolve the legacy window-image function at
// probe time so its availability never affects normal startup on newer macOS releases.
fn colors(number: u32) -> Result<[[u8; 4]; 2], String> {
    use core_graphics::{
        base::{kCGBitmapByteOrder32Big, kCGImageAlphaPremultipliedLast},
        color_space::CGColorSpace, context::CGContext,
        geometry::{CGPoint, CGRect, CGSize}, image::CGImage,
        window::{kCGWindowImageBoundsIgnoreFraming, kCGWindowListOptionIncludingWindow},
    };
    use foreign_types::ForeignType;
    type Capture = unsafe extern "C" fn(CGRect, u32, u32, u32) -> *mut <CGImage as ForeignType>::CType;
    let function = unsafe { libc::dlsym(libc::RTLD_DEFAULT, c"CGWindowListCreateImage".as_ptr()) };
    if function.is_null() { return Err("Window Server image capture unavailable".into()); }
    let capture: Capture = unsafe { std::mem::transmute(function) };
    extern "C" { static CGRectNull: CGRect; }
    let raw = unsafe { capture(CGRectNull, kCGWindowListOptionIncludingWindow, number, kCGWindowImageBoundsIgnoreFraming) };
    if raw.is_null() { return Err("could not capture the app's own window".into()); }
    let image = unsafe { CGImage::from_ptr(raw) };
    let mut bitmap = CGContext::create_bitmap_context(None, 8, 8, 8, 32, &CGColorSpace::create_device_rgb(),
        kCGBitmapByteOrder32Big | kCGImageAlphaPremultipliedLast);
    bitmap.draw_image(CGRect::new(&CGPoint::new(0., 0.), &CGSize::new(8., 8.)), &image);
    let row = &bitmap.data()[4*32..5*32];
    Ok([row[8..12].try_into().unwrap(), row[24..28].try_into().unwrap()])
}

async fn sample(window: &WebviewWindow) -> Result<Sample, String> {
    let (send, receive) = tokio::sync::oneshot::channel();
    let target = window.clone();
    window.run_on_main_thread(move || {
        let value = (|| {
            let marker = MainThreadMarker::new().ok_or("AppKit requires the main thread")?;
            let handle = target.ns_window().map_err(|e| e.to_string())?;
            // Tauri owns this NSWindow for the lifetime of the main-thread callback.
            let native = unsafe { handle.cast::<NSWindow>().as_ref() }.ok_or("missing NSWindow")?;
            let frame = native.frame();
            let hit = |x| {
                let mut point = frame.origin;
                point.x += frame.size.width * x;
                point.y += frame.size.height * 0.5;
                NSWindow::windowNumberAtPoint_belowWindowWithWindowNumber(point, 0, marker) == native.windowNumber()
            };
            Ok(Sample {
                frame: [frame.origin.x, frame.origin.y, frame.size.width, frame.size.height],
                colors: colors(native.windowNumber() as u32)?,
                left: hit(0.25), right: hit(0.75),
                topmost: target.is_always_on_top().map_err(|e| e.to_string())?,
            })
        })();
        let _ = send.send(value);
    }).map_err(|e| e.to_string())?;
    receive.await.map_err(|e| e.to_string())?
}

async fn wait(window: &WebviewWindow, phase: &str, matches: impl Fn(&Sample) -> bool) -> Result<Sample, String> {
    let start = Instant::now();
    loop {
        let value = sample(window).await?;
        if matches(&value) { return Ok(value); }
        if start.elapsed() >= Duration::from_secs(8) {
            return Err(format!("{phase} timed out: {value:?}"));
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
}

async fn check(window: &WebviewWindow) -> Result<(), String> {
    let original = wait(window, "opaque fixture", |s| s.left && s.right && s.colors[0][3] > 250 && s.colors[1][3] > 250).await?;
    window.eval("window.setOverlayScene(true)").map_err(|e| e.to_string())?;
    wait(window, "composited transparent background and solid foreground", |s| {
        s.topmost && s.colors[0][3] <= 2 && s.colors[1][3] > 250 && s.colors[1][2] > 70
    }).await?;
    // Move the physical pointer before each AppKit mouse-down lookup: acceptance follows the pointer.
    let size = window.inner_size().map_err(|e| e.to_string())?;
    let move_to = |x| window.set_cursor_position(tauri::PhysicalPosition::new(x, size.height/2)).map_err(|e| e.to_string());
    move_to(size.width/4)?;
    wait(window, "click through the transparent background", |s| !s.left).await?;
    move_to(size.width*3/4)?;
    wait(window, "click the solid foreground", |s| s.right).await?;
    move_to(size.width/4)?;
    wait(window, "pass through after leaving the foreground", |s| !s.left).await?;
    window.eval("window.setOverlayScene(false)").map_err(|e| e.to_string())?;
    wait(window, "restored input, opaque background, and frame", |s| {
        s.left && s.right && s.colors[0][3] > 250 && s.topmost == original.topmost
            && s.frame.iter().zip(original.frame).all(|(a, b)| (a-b).abs() <= 1.0)
    }).await?;
    Ok(())
}

pub fn start(window: WebviewWindow) {
    tauri::async_runtime::spawn(async move {
        let cursor = CGEventSource::new(CGEventSourceStateID::CombinedSessionState).and_then(CGEvent::new).ok().map(|e| e.location());
        let result = check(&window).await;
        if let Some(point) = cursor { let _ = CGDisplay::warp_mouse_cursor_position(point); }
        if let Err(error) = &result {
            crate::report_smoke_failure(&format!("Petz Desktop AppKit hit test: {error}"));
        }
        window.app_handle().exit(if result.is_ok() { 0 } else { 1 });
    });
}
