// The page shows the game area (the 1024 by 768 native desktop) from this row down. The rows above it hold
// the main window's 2-pixel top border and its 24-pixel caption strip, which the page cuts off so that the
// menu bar is the top edge of the game. The game is not told: windows keep their native rectangles, the
// work area stays 1024 by 768 and a pointer maps to the same screen and client points as before.
// A dialog or the Family Tree placed above this row is drawn at it (browser-window-platform.js shownTop), and
// a window moved by its caption stops at the top of the page's game view (browser-caption-drag.js).
export const BROWSER_GAME_TOP=26;
// The size of that desktop: the game's work area in a room, whatever the size the page shows it at.
export const BROWSER_GAME_AREA=Object.freeze({width:1024,height:768});

// A narrow desktop game window keeps the classic controls for a mouse.
// Touch desktops and browser windows retain their small-screen layout.
export function smallGameControlsMedia(view){
 return view?.__REFRAMED_DESKTOP__===true
  ? '@media (pointer:coarse) and (max-width:1055px)'
  : '@media(max-width:1055px)';
}
