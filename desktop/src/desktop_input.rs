#[cfg(target_os = "macos")]
#[path = "macos_input.rs"]
mod macos;

use axum::{
    extract::{DefaultBodyLimit, Json},
    http::{header::ORIGIN, HeaderMap, StatusCode},
    routing::post,
    Router,
};
#[cfg(target_os = "linux")]
use gtk::{cairo::{RectangleInt, Region}, prelude::*};
use serde::Deserialize;
use std::sync::{Arc, Mutex, atomic::{AtomicU64, Ordering}};
use tauri::{AppHandle, Manager, WebviewWindow};

#[derive(Clone, Default)]
pub struct DesktopInput {
    generation: Arc<AtomicU64>,
    #[cfg(not(target_os = "macos"))]
    previous_topmost: Arc<Mutex<Option<bool>>>,
}

#[derive(Clone, Deserialize)]
struct InputRegion {
    width: i32,
    height: i32,
    rects: Vec<[i32; 4]>,
}

impl InputRegion {
    fn valid(&self) -> bool {
        (1..=32768).contains(&self.width) && (1..=32768).contains(&self.height)
            && self.rects.len() <= 512 && self.rects.iter().all(|&[x, y, w, h]| {
                x >= 0 && y >= 0 && w > 0 && h > 0
                    && x <= self.width - w && y <= self.height - h
            })
    }

    fn scaled(&self, width: i64, height: i64) -> Vec<[i32; 4]> {
        let viewport_width = i64::from(self.width);
        let viewport_height = i64::from(self.height);
        self.rects.iter().map(|&[x, y, w, h]| {
            let left = i64::from(x) * width / viewport_width;
            let top = i64::from(y) * height / viewport_height;
            let right = (i64::from(x + w) * width + viewport_width - 1) / viewport_width;
            let bottom = (i64::from(y + h) * height + viewport_height - 1) / viewport_height;
            [left as i32, top as i32, right as i32, bottom as i32]
        }).collect()
    }

    #[cfg(target_os = "linux")]
    fn apply(&self, window: &WebviewWindow) -> bool {
        let Ok(gtk) = window.gtk_window() else { return false };
        let rects = self.scaled(gtk.allocated_width().into(), gtk.allocated_height().into())
            .into_iter().map(|[l,t,r,b]| RectangleInt::new(l,t,r-l,b-t)).collect::<Vec<_>>();
        gtk.input_shape_combine_region(Some(&Region::create_rectangles(&rects)));
        true
    }

    #[cfg(target_os = "macos")]
    fn apply(&self, window: &WebviewWindow) -> bool { macos::apply(window, self) }

    #[cfg(windows)]
    fn apply(&self, window: &WebviewWindow) -> bool {
        let Ok(size) = window.inner_size() else { return false };
        crate::background::apply(window, &self.scaled(size.width.into(), size.height.into())).is_ok()
    }
}

impl DesktopInput {
    #[cfg(target_os = "macos")]
    pub fn macos_input(&self, window: &WebviewWindow, active: bool) -> tauri::Result<()> {
        macos::transition(window, &self.generation, active)
    }

    #[cfg(not(target_os = "macos"))]
    pub fn set_scene(&self, window: &WebviewWindow, fullscreen: &Mutex<Option<bool>>, active: bool) -> tauri::Result<()> {
        let mut fullscreen = fullscreen.lock().unwrap_or_else(|e| e.into_inner());
        if active {
            // Fullscreen can change the window's stacking order on Windows.
            self.transition(window, true)?;
        }
        let result = crate::desktop_fullscreen::transition(&mut fullscreen, active,
            || window.is_fullscreen(), |value| window.set_fullscreen(value));
        if !active || result.is_err() {
            self.transition(window, false)?;
        }
        result
    }

    #[cfg(not(target_os = "macos"))]
    fn transition(&self, window: &WebviewWindow, active: bool) -> tauri::Result<()> {
        let mut previous = self.previous_topmost.lock().unwrap_or_else(|e| e.into_inner());
        if active && previous.is_none() {
            let topmost = window.is_always_on_top()?;
            window.set_always_on_top(true)?;
            *previous = Some(topmost);
            self.generation.fetch_add(1, Ordering::AcqRel);
        } else if !active {
            if let Some(topmost) = *previous {
                #[cfg(target_os = "linux")]
                window.gtk_window()?.input_shape_combine_region(None);
                #[cfg(windows)]
                crate::background::clear(window)?;
                window.set_always_on_top(topmost)?;
                self.generation.fetch_add(1, Ordering::AcqRel);
                *previous = None;
            }
        }
        Ok(())
    }

    pub fn serve(&self, routes: Router, app: AppHandle, origin: String) -> Router {
        let active = self.generation.clone();
        routes.route("/__desktop/background/input", post(move |headers: HeaderMap, Json(shape): Json<InputRegion>| {
            let generation = active.clone();
            let app = app.clone();
            let allowed = headers.get(ORIGIN).and_then(|h| h.to_str().ok()) == Some(origin.as_str());
            async move {
                if !allowed { return StatusCode::FORBIDDEN; }
                if !shape.valid() { return StatusCode::BAD_REQUEST; }
                let request = generation.load(Ordering::Acquire);
                if request % 2 == 0 { return StatusCode::CONFLICT; }
                let Some(window) = app.get_webview_window("main") else { return StatusCode::NOT_FOUND };
                let (done, result) = tokio::sync::oneshot::channel();
                let dispatch = app.run_on_main_thread(move || {
                    let status = if generation.load(Ordering::Acquire) != request {
                        StatusCode::CONFLICT
                    } else if shape.apply(&window) {
                        StatusCode::NO_CONTENT
                    } else {
                        StatusCode::INTERNAL_SERVER_ERROR
                    };
                    let _ = done.send(status);
                });
                if dispatch.is_err() { return StatusCode::INTERNAL_SERVER_ERROR; }
                result.await.unwrap_or(StatusCode::INTERNAL_SERVER_ERROR)
            }
        }).layer(DefaultBodyLimit::max(32 * 1024)))
    }
}

#[cfg(test)]
mod tests {
    use super::InputRegion;

    #[test]
    fn scales_viewport_rectangles_outward_at_fractional_display_scale() {
        let shape = InputRegion { width: 4, height: 4, rects: vec![[1, 1, 2, 2], [3, 3, 1, 1]] };
        assert_eq!(shape.scaled(5, 6), vec![[1, 1, 4, 5], [3, 4, 5, 6]]);
    }

    #[test]
    fn accepts_empty_background_and_rejects_unbounded_regions() {
        let mut shape = InputRegion { width: 1920, height: 1080, rects: vec![] };
        assert!(shape.valid());
        for rect in [[0, 0, 1920, 1080], [1919, 1079, 1, 1]] {
            shape.rects = vec![rect];
            assert!(shape.valid());
        }
        for rect in [[-1, 0, 10, 10], [1919, 1079, 2, 1], [0, 0, i32::MAX, 1]] {
            shape.rects = vec![rect];
            assert!(!shape.valid());
        }
    }
}
