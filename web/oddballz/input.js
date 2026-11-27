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
 return{left:0,right:0,leftDouble:0,rightDouble:0,unsampledTouchPress:false,releaseBeforeTouchRight:false,windowMoved:false,shift:false,x:-1,y:-1,active:true,
  touchEggOrigin:null,touchRightTap:null,touchRightDoublePoint:null,touchRightLift:null,touchCreatureRelease:null,rightPressedAfterLift:false,cancelledTouchPoint:null,touchReleasePoint:null,mouseAfterTouchLift:null,
  cancelTouch(){this.cancelledTouchPoint??=this.touchReleasePoint??{x:this.x,y:this.y};this.touchReleasePoint=null;},
  leftDown(touch=false,eggOrigin=null){this.left=1;this.touchRightTap=null;this.unsampledTouchPress=touch;this.touchEggOrigin=eggOrigin;},
  leftUp(completeTap=false){this.left=0;if(!completeTap){this.unsampledTouchPress=false;this.touchEggOrigin=null;}},
  rightDown(afterTouchClaim=false){this.right=1;this.rightPressedAfterLift=!!this.touchRightLift;this.touchRightTap=null;this.releaseBeforeTouchRight=afterTouchClaim;},
  rightUp(tapPoint=null){this.right=0;this.touchRightTap=tapPoint;if(!tapPoint)this.releaseBeforeTouchRight=false;},
  leftDoubleClick(){this.unsampledTouchPress=false;this.touchRightTap=null;this.leftDouble=1;},rightDoubleClick(point=null){this.touchRightTap=null;this.touchRightDoublePoint=point;this.rightDouble=1;},
  moveTo(x,y){this.x=Math.trunc(x);this.y=Math.trunc(y);}};
}
// The shell record's pointer part (word indices of [8350]): left button 0x116 (byte +0x22c; +0x22e the update
// before), right button 0x10c (+0x218, +0x21a), left double click 0x12a (+0x254), right 0x120 (+0x240), the place
// (x, y) 0x134/0x135 (+0x268, +0x26a; +0x26c, +0x26e before): ten updates each, index 0 the current one. width and
// height: the stage (+0x2ba..+0x2c0, client coordinates). active: the window is the active one (+0x214) and not minimized.
export function createOddballzShell(stage){
 const h=()=>new Int16Array(ODDBALLZ_SHELL_HISTORY);
 return{left:h(),right:h(),leftDouble:h(),rightDouble:h(),x:h(),y:h(),physicalPointer:{x:h(),y:h()},active:true,width:stage.width,height:stage.height,updates:0,eggTray:-1,eggSlot:-1,
  // First-start shell allocation is zero-filled. Desktop target RECT +3e0
  // is empty; Cover Grubhole (profile 47) defaults off and +438 starts zero.
  // 11a8:098a initializes Show On-screen Tips from profile key 0x60, default 1.
  // The playpen draws the 8-bit palette, with ten shades per colour group.
  ballJumpStrength:4, // Profile row 1, read by BigMetalBall on release.
  magnetRange:350,magnetIntensity:2,magnetCriticalMass:4,magnetOnlyWhenHeld:false,atomicValence:2,popBoxSongLength:1,roboPogoFollow:0,
  field4:0,field2b8:0,field3f4:8,field400:10,field404:7,navigationRect:{left:0,top:0,right:0,bottom:0},field432:1,field436:0,field438:0,field43a:0,field43c:0,field440:1,field442:1};
}
// 11b0:286e(0): each history moves back one; the buttons are read from the latches unless the window is not active
// (shell[0x10a]) (then 0), the double clicks are copied and their latches cleared, and the place is the pointer's,
// less the client area's corner (the stage's corner in the playpen: 0).
export function sampleOddballzShell(shell,pointer){
 for(const k of ['left','right','leftDouble','rightDouble','x','y'])shell[k].copyWithin(1,0,ODDBALLZ_SHELL_HISTORY-1);
 // Native+290 has its own history: virtual cursor changes must not enter it.
 for(const axis of ['x','y'])shell.physicalPointer[axis].copyWithin(1,0,ODDBALLZ_SHELL_HISTORY-1);
 shell.active=pointer.active;
 shell.shift=Boolean(pointer.active&&pointer.shift);
 // A replacement contact can arrive before this update. Release the sampled
 // drag at its last position, keeping the new contact's press for the next tick.
 const cancelled=pointer.cancelledTouchPoint;
 pointer.cancelledTouchPoint=null;
 // A sampled left press must release at its own lift position even when a
 // different primary touch or a hardware mouse has already arrived. The
 // shell's previous left sample distinguishes a live drag from an unsampled tap.
 // A completed two-finger carry releases at the anchor's position when the
 // right button lifted. Later movement of the remaining finger is a new sample.
 const carriedLift=shell.right[1]&&pointer.touchRightLift;
 // 10e0:623e..6259 needs two consecutive right-up samples for a creature.
 // Let that release finish before sampling a replacement gesture.
 const pendingPress=pointer.left||pointer.right||pointer.unsampledTouchPress||pointer.touchRightTap||pointer.leftDouble||pointer.rightDouble;
 const creatureRelease=pendingPress&&pointer.touchCreatureRelease;
 pointer.touchCreatureRelease=carriedLift?.creature?carriedLift:null;
 const releasePoint=creatureRelease||carriedLift||cancelled||
  (shell.left[1]&&(pointer.mouseAfterTouchLift||(pointer.unsampledTouchPress&&pointer.touchReleasePoint)));
 // Discard the tap that already picked up the object. A later completed
 // press may be waiting at a different anchor and needs its own next sample.
 if(carriedLift&&!pointer.rightPressedAfterLift)pointer.touchRightTap=null;
 pointer.rightPressedAfterLift=false;
 pointer.touchRightLift=null;
 const completedEggLift=!pointer.left&&pointer.unsampledTouchPress&&pointer.touchEggOrigin&&pointer.mouseAfterTouchLift;
 pointer.mouseAfterTouchLift=null;
 pointer.touchReleasePoint=null;
 const releaseDrag=releasePoint&&(shell.left[1]||shell.right[1]||creatureRelease);
 // A brief second-finger tap can finish between ticks. A right press already
 // seen by the game must release immediately, even if that tap was short.
 const rightTap=pointer.active&&!shell.right[1]&&pointer.touchRightTap;
 if(!pointer.active||releaseDrag){shell.right[0]=0;shell.left[0]=0;shell.leftDouble[0]=0;shell.rightDouble[0]=0;}
 else{shell.left[0]=pointer.unsampledTouchPress?1:pointer.left;shell.right[0]=rightTap?1:pointer.right;shell.leftDouble[0]=pointer.leftDouble;shell.rightDouble[0]=pointer.rightDouble;}
 // +204 tests a new right press before +f0 releases the previous left
 // claim. Let that release complete on its own sample when touch switches hands.
 if(pointer.releaseBeforeTouchRight&&shell.left[1])shell.right[0]=0;
 // A completed tap between timer messages contributes one press. Its release
 // is sampled normally on the following update. Mouse latches stay physical.
 // For a tray or loose-egg press, retain the down coordinate until the first sample,
 // including a completed tap. The stage still decides what occupies it.
 const doublePoint=shell.rightDouble[0]&&pointer.touchRightDoublePoint;
 const samplePoint=releaseDrag?releasePoint:(doublePoint||rightTap||pointer.active&&pointer.unsampledTouchPress&&pointer.touchEggOrigin||pointer);
 if(!releaseDrag&&pointer.active&&pointer.unsampledTouchPress&&!pointer.left&&shell.left[0]){
  pointer.touchReleasePoint=completedEggLift||{x:pointer.x,y:pointer.y};
  if(completedEggLift)pointer.mouseAfterTouchLift=completedEggLift;
 }
 if(!releaseDrag||!pointer.active){
  pointer.touchEggOrigin=null;pointer.unsampledTouchPress=false;
  if(!rightTap||shell.right[0])pointer.touchRightTap=null;
  pointer.releaseBeforeTouchRight=false;
  pointer.leftDouble=0;pointer.rightDouble=0;pointer.touchRightDoublePoint=null;
 }
 shell.x[0]=samplePoint.x;shell.y[0]=samplePoint.y;shell.physicalPointer.x[0]=shell.x[0];shell.physicalPointer.y[0]=shell.y[0];shell.updates++;
}
// Edges the sprites test: a press is "down now and not the update before" (+0x22c != 0 && +0x22e == 0).
export const oddballzPressed=(shell,b)=>shell[b][0]!==0&&shell[b][1]===0;
export const oddballzReleased=(shell,b)=>shell[b][0]===0&&shell[b][1]!==0;
