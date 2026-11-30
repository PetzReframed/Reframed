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

/// The Playpen's smallest stage as the window's inner size: Petz 4's 560 by 440 window less the 26-pixel caption the
/// page crops (docs petz/world/playpen.md, the desktop app).
pub const PLAYPEN_MIN_INNER_SIZE: (f64, f64) = (560.0, 414.0);

/// The window while the game is in the Playpen, whose page fills it at one game pixel per pixel: entry keeps the window
/// no smaller than the Playpen's smallest stage, leaving lifts that limit and gives the window back the size it had on
/// entry. `saved` is `Some` while the game is in the Playpen and holds that size, `None` when the window was maximized,
/// full screen or minimized then (`free_size` answers it). A failed step leaves the state as it was, for a retry.
pub fn playpen_window<S, E>(
    saved: &mut Option<Option<S>>,
    active: bool,
    free_size: impl FnOnce() -> Result<Option<S>, E>,
    set_minimum: impl FnOnce(bool) -> Result<(), E>,
    restore: impl FnOnce(S) -> Result<(), E>,
) -> Result<(), E> {
    if active {
        if saved.is_none() {
            let size = free_size()?;
            set_minimum(true)?;
            *saved = Some(size);
        }
        return Ok(());
    }
    let Some(size) = saved.take() else { return Ok(()) };
    if let Err(error) = set_minimum(false) {
        *saved = Some(size);
        return Err(error);
    }
    match size {
        Some(size) => restore(size),
        None => Ok(()),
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
    use super::{playpen_window, transition};
    use std::cell::Cell;

    #[test]
    fn the_playpen_keeps_a_minimum_and_gives_the_entry_size_back() {
        let minimum = Cell::new(false);
        let mut saved = None;
        playpen_window(&mut saved, true, || Ok::<_, ()>(Some((1024, 742))), |on| { minimum.set(on); Ok(()) }, |_| unreachable!()).unwrap();
        // Entering again (the page says it once per entry) keeps the size of the first entry.
        playpen_window(&mut saved, true, || Ok::<_, ()>(Some((1600, 900))), |_| unreachable!(), |_| unreachable!()).unwrap();
        assert!(minimum.get());
        assert_eq!(saved, Some(Some((1024, 742))));
        let restored = Cell::new(None);
        playpen_window(&mut saved, false, || unreachable!(), |on| { minimum.set(on); Ok::<_, ()>(()) }, |size| { restored.set(Some(size)); Ok(()) }).unwrap();
        assert!(!minimum.get());
        assert_eq!((restored.get(), saved), (Some((1024, 742)), None));
        // Leaving again does nothing.
        playpen_window::<(u32, u32), ()>(&mut saved, false, || unreachable!(), |_| unreachable!(), |_| unreachable!()).unwrap();
        assert_eq!(saved, None);
    }

    #[test]
    fn a_window_maximized_on_entry_is_left_as_it_is() {
        let mut saved = None;
        playpen_window(&mut saved, true, || Ok::<_, ()>(None::<(u32, u32)>), |_| Ok(()), |_| unreachable!()).unwrap();
        assert_eq!(saved, Some(None));
        playpen_window(&mut saved, false, || unreachable!(), |_| Ok::<_, ()>(()), |_| unreachable!()).unwrap();
        assert_eq!(saved, None);
    }

    #[test]
    fn a_failed_playpen_step_keeps_its_state_for_a_retry() {
        let mut saved = None;
        assert!(playpen_window(&mut saved, true, || Ok(Some((1024, 742))), |_| Err(()), |_| unreachable!()).is_err());
        assert_eq!(saved, None);
        playpen_window(&mut saved, true, || Ok(Some((1024, 742))), |_| Ok::<_, ()>(()), |_| unreachable!()).unwrap();
        assert!(playpen_window(&mut saved, false, || unreachable!(), |_| Err(()), |_| unreachable!()).is_err());
        assert_eq!(saved, Some(Some((1024, 742))));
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
