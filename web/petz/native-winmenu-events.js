// WinMenu::DoHandleEvents 406920..406a78, reached from WndProc for messages
// 0x15, 0x2b, 0x2c and 0x11f. The WM_MENUSELECT arm (4069f7..406a74) is
// complete: an owner-drawn row (MF_OWNERDRAW 0x100) sets Shell +554, and the
// menu-closing notification (flags 0xffff, NULL menu) clears it; both clear
// 6587ed/6587ec and release capture. 4098f0 is a RET diagnostic. The owner-draw
// measure/draw arms and WM_SYSCOLORCHANGE are not reached: the browser presents
// menus as DOM rows.
export function createNativeWinMenuEvents(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native WinMenu events require ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native WinMenu events require synchronous ${n}.`);return r;};
 function dispatch(_menu,_hwnd,message,wParam,lParam){
  if(message!==0x11f)throw Error(`Native WinMenu event ${message} is not recovered.`);
  const flags=(wParam>>>16)&0xffff;if(!(flags&0x100))return 1;
  call('getShlGlobals').flag554=(lParam===null||lParam===0)&&flags===0xffff?0:1;
  world.global6587ed=0;world.global6587ec=0;
  if(call('getCapture'))call('releaseCapture');
  return 0;
 }
 return{dispatch,hostServices:{nativeApplicationMessage406920:dispatch}};
}
