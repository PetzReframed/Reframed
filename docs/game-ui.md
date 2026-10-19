# Game interface and runtime controls

[Documentation](README.md) | [Project](../README.md) | [Completion plan](completion-plan.md)

## Game pause and speed

Both the prototype (`/`) and original-copy (`/original`) playrooms now have
**Pause/Resume and 1x/2x/3x buttons inside the playroom**. Speed uses direct
buttons, not a browser-native popup menu. Controls wrap within the container
on mobile and expose their selected state to assistive technology.

- Pause freezes animation, needs, movement, toy physics and original-action
  progress. Gameplay commands, imports and replacements are blocked rather
  than queued. Carrying is released safely; viewing-angle controls and
  expandable information remain responsive.
- Resume retains the selected speed. Pause, speed changes and tab visibility
  reset the wall-time baseline, so there is no backlog jump. Returning to a
  tab does not override a manual pause.
- The default remains 1x. At 2x/3x, the clock repeats the existing bounded
  simulation step two/three times per display frame instead of enlarging a
  physics step. Animation and original sound cues use simulation time;
  autosave timing also follows simulation time. The existing 50ms wall-frame
  cap still prevents catch-up after long stalls.
- Audio is suspended while paused. At faster speeds its pitch and duration
  stay unchanged, so cues can overlap more. Existing channel routing and
  voice limits remain intact. Failed audio pause/resume stops playback,
  leaves the game paused and reports an error with a retry path.
- These are session controls, not new pet-save fields. Reload starts at 1x,
  unpaused. Research inspectors retain their independent preview controls.

This is an intentional playback improvement, not a claim that the prototype
now implements the complete native simulation. The sound-channel menu
remains deferred until the main reconstructed game UI is ready.

Eight clock regression groups pass in the **2486-group script suite**.
Deterministic browser checks at **390px and 1280px** verify measured movement
and needs at every speed, identical ball physics/catching at equal simulated
times, paused pixels/state, blocked inputs, carry release, responsive viewing,
visibility behavior and containment. Original-action audio regressions verify
frozen audio time and pixels, complete 2x/3x cue delivery at unchanged pitch,
error recovery, cleanup and original-copy isolation.

```powershell
python -m tests.check_game_time_browser --url http://127.0.0.1:8000
python -m tests.check_original_audio_browser --url http://127.0.0.1:8000
```

## Game settings and live debug inspector

Open **Options -> General Options** in the scene-first playroom, or **Settings**
in the workbench. The dialog shares contained keyboard
focus, Escape/Close, gameplay freeze and audio suspension/resumption with other
game menus. A manually paused game stays paused when the dialog closes.

- **Interface scale:** 75%, 100%, 125% or 150%, independent of the pet/world.
  Game UI text scales with CSS variables, with minimum 44px button targets.
  The canvas backing size stays 1024x768; there is no whole-page zoom or changed
  simulation coordinate system. Close without Apply discards uncommitted choices.
- **Wide viewport-fit layout:** opt in to the available page width while fitting
  the scene to the window height. The existing scene retains its original
  proportions, with space around it as needed. This is not a reconstructed
  ultrawide native camera or additional playable world area.
- **Fullscreen:** enter/exit browser fullscreen on the current display.
  Unsupported/denied requests report their real status. Move the browser window
  to another monitor first; screen selection and OS-resolution changes are not
  implemented. Viewport size, displayed/backing canvas dimensions and DPR are
  reported separately and refreshed on resize, focus and fullscreen changes.
- **Debug inspector:** disabled by default; enable it in Settings to expose the
  contained **Debug** button. Refresh a read-only snapshot of the active pet,
  scene, position, needs, movement target, simulation speed/pause, action/time,
  frame count/render bounds, saved brain values and audio context/voice count.
  Gameplay/audio stay frozen while inspecting. This does not run aging, modify
  native snapshots, write a pet file or replace the standalone research labs.

Apply saves these small preferences separately from gameplay slots. If saving
fails, the UI explicitly reports tab-only settings. Invalid/unsupported stored
settings remain untouched until an explicit Apply; defaults and the failure are
reported. Fullscreen itself is not restored automatically on reload.

Validation covers all four scales at 320/375/1280/3440px, exact pointer-to-native
movement targets in a fitted scene, unchanged canvas pixels while paused in a
dialog, keyboard containment, reload and debug gating. It also covers real
fullscreen entry/exit, DPR 2, resize reporting, denied/unavailable/late fullscreen
requests, preference failures, and live original-pet action/audio inspection.
Existing carry/timing, library/recovery and replacement-menu regressions remain
required. Run the focused checks against a running server:

```powershell
python -m tests.check_settings_browser --url http://127.0.0.1:8000
```

Age-up/de-age, editable simulation tools, monitor selection and full display
configuration remain later milestones rather than nonfunctional menu items.

