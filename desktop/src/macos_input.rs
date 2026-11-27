use super::InputRegion;
use objc2_app_kit::{NSEvent, NSWindow};
use std::{cell::RefCell, sync::{Arc, atomic::{AtomicU64, Ordering}}, time::Duration};
use tauri::WebviewWindow;

// All AppKit access, including the latest region, stays on the UI thread.
struct Overlay { previous_ignore: bool, shape: Option<InputRegion> }
thread_local! { static OVERLAY: RefCell<Option<Overlay>> = const { RefCell::new(None) }; }

fn native(window: &WebviewWindow) -> tauri::Result<&NSWindow> {
    let handle = window.ns_window()?;
    // Called on the main thread while Tauri retains the live window.
    Ok(unsafe { &*handle.cast::<NSWindow>() })
}

fn track(window: &WebviewWindow) -> tauri::Result<()> {
    let native = native(window)?;
    // Keep either the pet or the underlying app in control throughout an active drag.
    if NSEvent::pressedMouseButtons() != 0 { return Ok(()); }
    OVERLAY.with_borrow(|state| {
        let Some(shape) = state.as_ref().and_then(|overlay| overlay.shape.as_ref()) else { return };
        let point = native.convertPointToScreen(native.mouseLocationOutsideOfEventStream());
        let bounds = native.contentRectForFrameRect(native.frame());
        if bounds.size.width <= 0.0 || bounds.size.height <= 0.0 { return; }
        let x = (point.x - bounds.origin.x) * f64::from(shape.width) / bounds.size.width;
        let y = (bounds.origin.y + bounds.size.height - point.y) * f64::from(shape.height) / bounds.size.height;
        let hit = shape.rects.iter().any(|&[l,t,w,h]| {
            x >= f64::from(l) && x < f64::from(l+w) && y >= f64::from(t) && y < f64::from(t+h)
        });
        if native.ignoresMouseEvents() == hit { native.setIgnoresMouseEvents(!hit); }
    });
    Ok(())
}

pub(super) fn apply(window: &WebviewWindow, shape: &InputRegion) -> bool {
    OVERLAY.with_borrow_mut(|state| {
        if let Some(overlay) = state { overlay.shape = Some(shape.clone()); }
    });
    track(window).is_ok()
}

pub(super) fn transition(window: &WebviewWindow, generation: &Arc<AtomicU64>, active: bool) -> tauri::Result<()> {
    let native = native(window)?;
    if active == OVERLAY.with_borrow(|state| state.is_some()) { return Ok(()); }
    let epoch = generation.fetch_add(1, Ordering::AcqRel) + 1;
    if !active {
        if let Some(overlay) = OVERLAY.take() { native.setIgnoresMouseEvents(overlay.previous_ignore); }
        return Ok(());
    }
    OVERLAY.set(Some(Overlay { previous_ignore: native.ignoresMouseEvents(), shape: None }));
    let window = window.clone();
    let generation = generation.clone();
    tauri::async_runtime::spawn(async move {
        // Tracking also runs when the app gets no events because the pointer is over another window.
        // Wait for the previous UI callback before queuing another.
        while generation.load(Ordering::Acquire) == epoch {
            tokio::time::sleep(Duration::from_millis(16)).await;
            let current = generation.clone();
            let target = window.clone();
            let (done, result) = tokio::sync::oneshot::channel();
            if window.run_on_main_thread(move || {
                if current.load(Ordering::Acquire) == epoch { let _ = track(&target); }
                let _ = done.send(());
            }).is_err() || result.await.is_err() { break; }
        }
    });
    Ok(())
}
