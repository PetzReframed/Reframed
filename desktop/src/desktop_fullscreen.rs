#[derive(Default)]
pub struct RoomMenuSize {
    pub hidden: bool,
    applied_hidden: bool,
    pub wide: bool,
    applied_wide: bool,
    previous_height: Option<(tauri::PhysicalSize<u32>, u32)>,
}

impl RoomMenuSize {
    pub fn apply(&mut self, window: &tauri::WebviewWindow) -> tauri::Result<()> {
        if (self.hidden == self.applied_hidden && self.wide == self.applied_wide) || window.is_maximized()? || window.is_fullscreen()? || window.is_minimized()? {
            return Ok(());
        }
        let size = window.inner_size()?;
        let base_height = if self.wide { 768.0 } else { 720.0 };
        let base_width = if self.wide { 1366.0 } else { 1024.0 };
        let from_height = base_height + if self.applied_hidden { 0.0 } else { 22.0 };
        let scale = (size.width as f64 / base_width).min(size.height as f64 / from_height);
        let menu = (22.0 * scale).round() as u32;
        let layout_changed = self.wide != self.applied_wide;
        let height = if layout_changed {
            room_height(size.width, self.wide, self.hidden)
        } else if self.hidden {
            size.height.saturating_sub(menu).max(1)
        } else if let Some((_, original)) = self.previous_height.filter(|(hidden, _)| *hidden == size) {
            original
        } else {
            size.height.saturating_add(menu)
        };
        window.set_size(tauri::PhysicalSize::new(size.width, height))?;
        self.applied_wide = self.wide;
        self.previous_height = (self.hidden && !layout_changed).then_some((tauri::PhysicalSize::new(size.width, height), size.height));
        self.applied_hidden = self.hidden;
        Ok(())
    }
}

fn room_height(width: u32, wide: bool, hidden: bool) -> u32 {
    let (room_width, room_height) = if wide { (1366.0, 768.0) } else { (1024.0, 720.0) };
    let menu = if hidden { 0.0 } else { 22.0 };
    ((width as f64 * (room_height + menu) / room_width).round() as u32).max(1)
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
    fn switching_layout_preserves_client_width_and_accounts_for_the_menu() {
        assert_eq!(super::room_height(1366, true, false), 790);
        assert_eq!(super::room_height(1366, true, true), 768);
        assert_eq!(super::room_height(1024, false, false), 742);
        assert_eq!(super::room_height(1024, false, true), 720);
    }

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
