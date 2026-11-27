use axum::{
    extract::{DefaultBodyLimit, Json},
    http::{header::ORIGIN, HeaderMap, StatusCode},
    routing::post,
    Router,
};
use gtk::{cairo::{RectangleInt, Region}, prelude::*};
use serde::Deserialize;
use std::sync::{Arc, Mutex, atomic::{AtomicU64, Ordering}};
use tauri::{AppHandle, Manager, WebviewWindow};

#[derive(Clone, Default)]
pub struct LinuxInput {
    generation: Arc<AtomicU64>,
    previous_topmost: Arc<Mutex<Option<bool>>>,
}

#[derive(Deserialize)]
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

    fn apply(&self, window: &gtk::ApplicationWindow) {
        let width = i64::from(window.allocated_width());
        let height = i64::from(window.allocated_height());
        let viewport_width = i64::from(self.width);
        let viewport_height = i64::from(self.height);
        let rects = self.rects.iter().map(|&[x, y, w, h]| {
            let left = i64::from(x) * width / viewport_width;
            let top = i64::from(y) * height / viewport_height;
            let right = (i64::from(x + w) * width + viewport_width - 1) / viewport_width;
            let bottom = (i64::from(y + h) * height + viewport_height - 1) / viewport_height;
            RectangleInt::new(left as i32, top as i32, (right - left) as i32, (bottom - top) as i32)
        }).collect::<Vec<_>>();
        window.input_shape_combine_region(Some(&Region::create_rectangles(&rects)));
    }
}

impl LinuxInput {
    pub fn transition(&self, window: &WebviewWindow, active: bool) -> tauri::Result<()> {
        let mut previous = self.previous_topmost.lock().unwrap_or_else(|e| e.into_inner());
        if active && previous.is_none() {
            let topmost = window.is_always_on_top()?;
            window.set_always_on_top(true)?;
            *previous = Some(topmost);
            self.generation.fetch_add(1, Ordering::AcqRel);
        } else if !active {
            if let Some(topmost) = *previous {
                window.gtk_window()?.input_shape_combine_region(None);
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
                    } else if let Ok(gtk) = window.gtk_window() {
                        shape.apply(&gtk);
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
