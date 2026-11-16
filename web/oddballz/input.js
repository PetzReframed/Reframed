// The pointer as the original reads it (ODDBALLZ.WAD, PETZ\WINMAIN.CPP, segment 11b0; addresses are Ghidra
// selector:offset). The window procedure (11b0:2f10, table 11b0:3cb5) only latches the buttons: WM_LBUTTONDOWN (35ee)
// sets [836c], WM_LBUTTONUP (35dc) clears it, WM_RBUTTONDOWN/UP (35c9, 35bd) set and clear [836e], each with
// SetCapture/ReleaseCapture; the window class has CS_DBLCLKS (style 0x0b, 11b0:18a3), so the second press of a double
// click arrives as WM_LBUTTONDBLCLK / WM_RBUTTONDBLCLK (36d0, 36dd) and only sets [8368] / [836a] (the button latch
// is not set again). The pointer's place is not taken from the messages: each update reads GetCursorPos.
// createOddballzPointer is that latch (the page feeds it from pointer events); sampleOddballzShell is the start of each
// update, 11b0:286e(0), which copies it into the shell record's histories.
export const ODDBALLZ_SHELL_HISTORY=10;
export function createOddballzPointer(){
 return{left:0,right:0,leftDouble:0,rightDouble:0,x:-1,y:-1,active:true,
  leftDown(){this.left=1;},leftUp(){this.left=0;},rightDown(){this.right=1;},rightUp(){this.right=0;},
  leftDoubleClick(){this.leftDouble=1;},rightDoubleClick(){this.rightDouble=1;},
  moveTo(x,y){this.x=Math.trunc(x);this.y=Math.trunc(y);}};
}
// The shell record's pointer part (word indices of [8350]): left button 0x116 (byte +0x22c; +0x22e the update
// before), right button 0x10c (+0x218, +0x21a), left double click 0x12a (+0x254), right 0x120 (+0x240), the place
// (x, y) 0x134/0x135 (+0x268, +0x26a; +0x26c, +0x26e before): ten updates each, index 0 the current one. width and
// height: the stage (+0x2ba..+0x2c0, client coordinates). active: the window is the active one (+0x214) and not minimized.
export function createOddballzShell(stage){
 const h=()=>new Int16Array(ODDBALLZ_SHELL_HISTORY);
 return{left:h(),right:h(),leftDouble:h(),rightDouble:h(),x:h(),y:h(),active:true,width:stage.width,height:stage.height,updates:0,eggTray:-1,eggSlot:-1};
}
// 11b0:286e(0): each history moves back one; the buttons are read from the latches unless the window is not active
// (shell[0x10a]) (then 0), the double clicks are copied and their latches cleared, and the place is the pointer's,
// less the client area's corner (the stage's corner in the playpen: 0).
export function sampleOddballzShell(shell,pointer){
 for(const k of ['left','right','leftDouble','rightDouble','x','y'])shell[k].copyWithin(1,0,ODDBALLZ_SHELL_HISTORY-1);
 shell.active=pointer.active;
 if(!pointer.active){shell.right[0]=0;shell.left[0]=0;shell.leftDouble[0]=0;shell.rightDouble[0]=0;}
 else{shell.left[0]=pointer.left;shell.right[0]=pointer.right;shell.leftDouble[0]=pointer.leftDouble;shell.rightDouble[0]=pointer.rightDouble;}
 pointer.leftDouble=0;pointer.rightDouble=0;
 shell.x[0]=pointer.x;shell.y[0]=pointer.y;shell.updates++;
}
// Edges the sprites test: a press is "down now and not the update before" (+0x22c != 0 && +0x22e == 0).
export const oddballzPressed=(shell,b)=>shell[b][0]!==0&&shell[b][1]===0;
export const oddballzReleased=(shell,b)=>shell[b][0]===0&&shell[b][1]!==0;
