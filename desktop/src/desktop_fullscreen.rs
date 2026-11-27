#[derive(Default)]
pub struct RoomMenuSize {
    pub hidden: bool,
    applied_hidden: bool,
    previous_height: Option<(tauri::PhysicalSize<u32>, u32)>,
}

impl RoomMenuSize {
    pub fn apply(&mut self, window: &tauri::WebviewWindow) -> tauri::Result<()> {
        if self.hidden == self.applied_hidden || window.is_maximized()? || window.is_fullscreen()? || window.is_minimized()? {
            return Ok(());
        }
        let size = window.inner_size()?;
        let from_height = if self.hidden { 742.0 } else { 720.0 };
        let scale = (size.width as f64 / 1024.0).min(size.height as f64 / from_height);
        let menu = (22.0 * scale).round() as u32;
        let height = if self.hidden {
            size.height.saturating_sub(menu).max(1)
        } else if let Some((_, original)) = self.previous_height.filter(|(hidden, _)| *hidden == size) {
            original
        } else {
            size.height.saturating_add(menu)
        };
        window.set_size(tauri::PhysicalSize::new(size.width, height))?;
        self.previous_height = self.hidden.then_some((tauri::PhysicalSize::new(size.width, height), size.height));
        self.applied_hidden = self.hidden;
        Ok(())
    }
}

/// Save the window's mode on entry, then restore it when leaving the Desktop scene.
pub fn transition<E>(
    previous: &mut Option<bool>,
    active: bool,
    is_fullscreen: impl FnOnce() -> Result<bool, E>,
    set_fullscreen: impl FnOnce(bool) -> Result<(), E>,
) -> Result<(), E> {
    match (active, *previous) {
        (true, None) => {
            let initial = is_fullscreen()?;
            set_fullscreen(true)?;
            *previous = Some(initial);
        }
        (false, Some(initial)) => {
            set_fullscreen(initial)?;
            *previous = None;
        }
        _ => {}
    }
    Ok(())
}

#[cfg(target_os = "macos")]
pub struct MacOverlay {
    was_fullscreen: bool,
    was_topmost: bool,
    waiting_for_space: bool,
}

#[cfg(target_os = "macos")]
pub fn macos(
    window: &tauri::WebviewWindow,
    state: &std::sync::Mutex<Option<MacOverlay>>,
    active: bool,
) -> tauri::Result<()> {
    let mut previous = state.lock().unwrap_or_else(|e| e.into_inner());
    if active && previous.is_none() {
        let was_fullscreen = window.is_fullscreen()?;
        let was_topmost = window.is_always_on_top()?;
        *previous = Some(MacOverlay { was_fullscreen, was_topmost, waiting_for_space: was_fullscreen });
        let entered = if was_fullscreen {
            // Cocoa sends a resize after returning to the original Space.
            window.set_fullscreen(false)
        } else {
            // Simple fullscreen fills the current desktop. Native fullscreen creates a new Space.
            window.set_simple_fullscreen(true).and_then(|()| window.set_always_on_top(true))
        };
        if let Err(error) = entered {
            if !was_fullscreen { let _ = window.set_simple_fullscreen(false); }
            *previous = None;
            return Err(error);
        }
    } else if !active {
        if let Some(overlay) = previous.as_ref() {
            window.set_simple_fullscreen(false)?;
            window.set_always_on_top(overlay.was_topmost)?;
            if overlay.was_fullscreen { window.set_fullscreen(true)?; }
            *previous = None;
        }
    }
    Ok(())
}

#[cfg(target_os = "macos")]
pub fn watch_space_transition(
    window: &tauri::WebviewWindow,
    state: std::sync::Arc<std::sync::Mutex<Option<MacOverlay>>>,
) {
    let target = window.clone();
    window.on_window_event(move |event| {
        if !matches!(event, tauri::WindowEvent::Resized(_)) { return; }
        // A synchronous resize from simple fullscreen can re-enter this callback.
        let Ok(mut previous) = state.try_lock() else { return };
        let Some(overlay) = previous.as_mut() else { return };
        if overlay.waiting_for_space && matches!(target.is_fullscreen(), Ok(false)) {
            match target.set_simple_fullscreen(true).and_then(|()| target.set_always_on_top(true)) {
                Ok(()) => overlay.waiting_for_space = false,
                Err(error) => eprintln!("Desktop scene window: {error}"),
            }
        }
    });
}

#[cfg(test)]
mod tests {
    use super::transition;
    use std::cell::Cell;

    #[test]
    fn restores_windowed_and_fullscreen_after_repeated_scene_requests() {
        for initial in [false, true] {
            let window = Cell::new(initial);
            let mut previous = None;
            for active in [false, true, true, false, false] {
                transition(&mut previous, active, || Ok::<_, ()>(window.get()), |value| {
                    window.set(value);
                    Ok(())
                }).unwrap();
                assert_eq!(window.get(), active || initial);
                assert_eq!(previous, active.then_some(initial));
            }
        }
    }

    #[test]
    fn failed_requests_preserve_state_for_retry() {
        let mut previous = None;
        assert!(transition(&mut previous, true, || Ok(false), |_| Err(())).is_err());
        assert_eq!(previous, None);
        transition(&mut previous, true, || Ok(false), |_| Ok::<_, ()>(())).unwrap();
        assert!(transition(&mut previous, false, || unreachable!(), |_| Err(())).is_err());
        assert_eq!(previous, Some(false));
        transition(&mut previous, false, || unreachable!(), |value| {
            assert!(!value);
            Ok::<_, ()>(())
        }).unwrap();
        assert_eq!(previous, None);
    }
}
