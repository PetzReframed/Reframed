// Port addition, both games: the gear that shows or hides a game's menu bar, its glyph and its switch. Petz 5's gear
// is on the medium and large Toy Case (petz/browser-case-search.js draws it, petz/browser-application-window-platform.js
// switches the main window's bar with it). Oddballz's is the Shelf's button 3, drawn in the Shelf's own picture
// (oddballz/shelf-gear.js) and pressed through the Shelf's own buttons (oddballz/app.js bindOddballzMenuBarCommand).

// The gear, 13 by 12 pixels, rows top-down ('X' drawn): eight teeth around a ring with a hole.
export const BROWSER_GEAR_GLYPH=Object.freeze(['.....XXX.....','.XX..XXX..XX.','.XXXXXXXXXXX.','..XXX...XXX..','XXX.X...X.XXX','XXXX.....XXXX','XXXX.....XXXX','XXX.X...X.XXX','..XXX...XXX..','.XXXXXXXXXXX.','.XX..XXX..XX.','.....XXX.....']);

// Whether the bar is shown, kept per browser ("false" while it is hidden). Each game keeps it in its own storage:
// Petz 5 under this name, Oddballz under its own prefix (oddballz.petz-port.menu-bar-visible).
export const BROWSER_MENU_BAR_VISIBLE_KEY='petz-port.menu-bar-visible';

// The switch of one bar. It changes nothing until show() or toggle(): the caller shows the bar as kept (show(kept)).
// storage: getItem and setItem; one that fails keeps the choice for the visit. close(): closes an open menu of the bar
// as the bar hides. shown(visible): told after each change, the bar already shown or hidden.
export function createBrowserMenuBarSwitch(bar,{storage=null,close=null,shown=null}={}){
 const display=bar.style.display??'';
 let kept=true,visible=true;
 try{kept=storage?.getItem(BROWSER_MENU_BAR_VISIBLE_KEY)!=='false';}catch{/* Storage can be unavailable in a private browser. */}
 function show(next){
  visible=next;
  if(!next)close?.();
  bar.hidden=!next;bar.style.display=next?display:'none';
  shown?.(next);
 }
 return{
  get visible(){return visible;},
  // The browser's choice: what a start shows.
  get kept(){return kept;},
  show,
  // A press of the gear: the other state, which becomes the browser's choice unless keep is false (Petz 5's Desktop
  // shows the bar for that visit only).
  toggle(keep=true){
   show(!visible);
   if(!keep)return;
   kept=visible;
   try{storage?.setItem(BROWSER_MENU_BAR_VISIBLE_KEY,String(visible));}catch{/* Keep the choice for this session. */}
  }};
}
