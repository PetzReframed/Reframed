// Port addition: the mouse wheel over a trackbar (owner request, 2026-11-07).
// Petz 5's trackbars are the common-controls msctls_trackbar32, which takes
// WM_MOUSEWHEEL; the browser's range input ignores the wheel.
// browserWheelDelta: the WM_MOUSEWHEEL delta of a DOM wheel event, as the game
// client reads it (browser-application-client-input.js): WHEEL_DELTA 120 a
// notch, positive away from the user; Chromium's wheelDeltaY is that delta,
// otherwise a notch is 100 pixels or 3 lines.
export function browserWheelDelta(e){const legacy=e.wheelDeltaY,mode=e.deltaMode;return Math.max(-32768,Math.min(32767,Math.round(Number.isFinite(legacy)&&legacy!==0?legacy:-e.deltaY*(mode===1?40:mode===2?120:1.2))));}
// trackbarWheelLines: the line steps a trackbar moves for a delta. Partial
// deltas (high-resolution wheels, touchpads) add up in state.wheel until they
// make a whole WHEEL_DELTA; each one moves one line, a turn away from the user
// toward the start of the range (TB_LINEUP: left, or the top of a TBS_VERT bar).
// The step per notch is as briefed, not measured on Windows here.
export function trackbarWheelLines(state,delta){const total=(state.wheel|0)+(delta|0),notches=Math.trunc(total/120);state.wheel=total-notches*120;return -notches;}
