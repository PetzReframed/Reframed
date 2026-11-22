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
// soundLevelRow: one sound level as a row: its name, a 0..100 trackbar that takes the wheel, and the level in words.
// Sound Options' levels and the Music volume of the Music Box / Pop Box panel are this one row (owner, 2026-11-22:
// "need to be the same bar and sync"). percent(value) words the level. change(value) is told of each move the player
// makes (drag, keys, wheel); show(value) sets the bar from outside and tells nobody.
export function soundLevelRow(doc,label,percent,change){
 const row=doc.createElement('label'),text=doc.createElement('span'),control=doc.createElement('input'),level=doc.createElement('output');
 text.textContent=label;control.type='range';control.min='0';control.max='100';control.step='1';control.setAttribute('aria-label',label);
 Object.assign(control.style,{font:'inherit',width:'100%'});
 Object.assign(row.style,{display:'grid',gridTemplateColumns:'minmax(0, 1.2fr) minmax(0, 1fr) 40px',alignItems:'center',gap:'4px',margin:'6px 0'});
 Object.assign(level.style,{textAlign:'right',fontVariantNumeric:'tabular-nums'});
 for(const part of [text,control,level])row.appendChild(part);
 const show=value=>{control.value=String(value);level.textContent=percent(control.value);};
 control.addEventListener('input',()=>{level.textContent=percent(control.value);change(Number(control.value));});
 // One step a notch, shown like an arrow key's.
 const wheel={wheel:0};control.addEventListener('wheel',e=>{if(control.disabled)return;e.preventDefault();const value=Math.max(0,Math.min(100,Number(control.value)+trackbarWheelLines(wheel,browserWheelDelta(e))));if(String(value)===control.value)return;show(value);change(value);},{passive:false});
 return{row,control,show};
}
