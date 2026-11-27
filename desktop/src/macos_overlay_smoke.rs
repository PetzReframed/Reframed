//! Exercise the installed WKWebView and AppKit's actual mouse-down hit test.
use objc2::MainThreadMarker;
use objc2_app_kit::NSWindow;
use std::time::{Duration, Instant};
use tauri::{Manager, WebviewWindow};

#[derive(Debug)]
struct Sample {
    frame: [f64; 4],
    left: bool,
    right: bool,
    topmost: bool,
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
    let original = wait(window, "opaque fixture", |s| s.left && s.right).await?;
    window.eval("window.setOverlayScene(true)").map_err(|e| e.to_string())?;
    wait(window, "transparent background and interactive foreground", |s| !s.left && s.right && s.topmost).await?;
    window.eval("window.setOverlayScene(false)").map_err(|e| e.to_string())?;
    wait(window, "restored input and frame", |s| {
        s.left && s.right && s.topmost == original.topmost
            && s.frame.iter().zip(original.frame).all(|(a, b)| (a-b).abs() <= 1.0)
    }).await?;
    Ok(())
}

pub fn start(window: WebviewWindow) {
    tauri::async_runtime::spawn(async move {
        let result = check(&window).await;
        if let Err(error) = &result {
            crate::report_smoke_failure(&format!("Petz Desktop AppKit hit test: {error}"));
        }
        window.app_handle().exit(if result.is_ok() { 0 } else { 1 });
    });
}
