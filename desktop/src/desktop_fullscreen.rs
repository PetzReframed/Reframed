use tauri::{PhysicalPosition, PhysicalSize};

type Size = PhysicalSize<u32>;
type Position = PhysicalPosition<i32>;

#[derive(Default)]
pub struct RoomMenuSize {
    pub hidden: bool,
    applied_hidden: bool,
    pub wide: bool,
    applied_wide: bool,
    previous_height: Option<(Size, u32)>,
    classic_window: Option<(Position, Size, bool)>,
}

fn menu_height(size: Size, wide: bool, hidden: bool, dpi: f64) -> u32 {
    let scale = if wide {
        dpi
    } else {
        let base_height = 720.0 + if hidden { 0.0 } else { 22.0 };
        (size.width as f64 / 1024.0).min(size.height as f64 / base_height)
    };
    (22.0 * scale).round() as u32
}

fn wide_size(dpi: f64, hidden: bool) -> Size {
    Size::new((1920.0 * dpi).round() as u32, ((1080.0 + if hidden { 0.0 } else { 22.0 }) * dpi).round() as u32)
}

// Monitor and window rectangles are physical pixels. Leave space for the OS
// frame and title bar; the webview crops only the added scenery to this client.
fn fit_window(position: Position, size: Size, frame: Size, origin: Position, work: Size) -> (Position, Size) {
    let size = Size::new(size.width.min(work.width.saturating_sub(frame.width)).max(1),
                         size.height.min(work.height.saturating_sub(frame.height)).max(1));
    let edge = |start: i32, span: u32, client: u32, trim: u32, old: i32| {
        let spare = span.saturating_sub(client).saturating_sub(trim);
        i64::from(old).clamp(i64::from(start), i64::from(start) + i64::from(spare)) as i32
    };
    (Position::new(edge(origin.x, work.width, size.width, frame.width, position.x),
                   edge(origin.y, work.height, size.height, frame.height, position.y)), size)
}

impl RoomMenuSize {
    pub fn apply(&mut self, window: &tauri::WebviewWindow) -> tauri::Result<()> {
        if (self.hidden == self.applied_hidden && self.wide == self.applied_wide) || window.is_maximized()? || window.is_fullscreen()? || window.is_minimized()? {
            return Ok(());
        }
        let size = window.inner_size()?;
        let position = window.outer_position()?;
        let dpi = window.scale_factor()?;
        let layout_changed = self.wide != self.applied_wide;
        let mut target_position = position;
        let mut target_size;

        if layout_changed && self.wide {
            target_size = wide_size(dpi, self.hidden);
        } else {
            let (original, old_hidden) = if layout_changed {
                let (saved_position, saved_size, saved_hidden) = self.classic_window.unwrap_or((position, size, self.applied_hidden));
                target_position = saved_position;
                (saved_size, saved_hidden)
            } else {
                (size, self.applied_hidden)
            };
            target_size = original;
            if self.hidden != old_hidden {
                let menu = menu_height(original, self.wide, old_hidden, dpi);
                target_size.height = if self.hidden {
                    original.height.saturating_sub(menu).max(1)
                } else if let Some((_, height)) = self.previous_height.filter(|(hidden, _)| !layout_changed && *hidden == original) {
                    height
                } else {
                    original.height.saturating_add(menu)
                };
            }
        }

        if let Some(monitor) = window.current_monitor()? {
            let outer = window.outer_size()?;
            let frame = Size::new(outer.width.saturating_sub(size.width), outer.height.saturating_sub(size.height));
            let work = monitor.work_area();
            (target_position, target_size) = fit_window(target_position, target_size, frame, work.position, work.size);
        }
        if target_position != position { window.set_position(target_position)?; }
        if target_size != size { window.set_size(target_size)?; }
        if layout_changed {
            self.classic_window = self.wide.then_some((position, size, self.applied_hidden));
        }
        self.applied_wide = self.wide;
        self.previous_height = (self.hidden && !layout_changed).then_some((target_size, size.height));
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
    fn native_room_and_menu_use_logical_pixels_under_display_scaling() {
        assert_eq!(super::wide_size(1.0, false), super::Size::new(1920, 1102));
        assert_eq!(super::wide_size(1.0, true), super::Size::new(1920, 1080));
        assert_eq!(super::wide_size(1.5, false), super::Size::new(2880, 1653));
    }

    #[test]
    fn smaller_monitor_crops_width_and_height_independently_and_keeps_the_os_frame_visible() {
        use super::{fit_window, wide_size, Position, Size};
        let origin = Position::new(-1600, 30);
        let (position, size) = fit_window(Position::new(-900, 80), wide_size(1.0, false),
            Size::new(16, 39), origin, Size::new(1600, 900));
        assert_eq!(position, origin);
        assert_eq!(size, Size::new(1584, 861));
        let (position, size) = fit_window(Position::new(200, 30), wide_size(1.0, false),
            Size::new(16, 39), Position::new(0, 0), Size::new(2560, 1440));
        assert_eq!(position, Position::new(200, 30));
        assert_eq!(size, Size::new(1920, 1102));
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
