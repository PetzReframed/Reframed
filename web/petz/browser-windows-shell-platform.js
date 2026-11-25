// Windows shell services that a browser page does not have. Each answers with
// the real outcome in a browser, the way the API reports that outcome; nothing
// is emulated. Used by Options > Screen Saver Options (4b2df0), the General
// Options Help button (DoHelpThing 40a080). COM stays with the audio platform,
// which has no ShellLink class, so 40aa60's CoCreateInstance fails there.
// WinHelpA is the exception: onHelp hands the request to the page's help viewer
// (shared/browser-help-viewer.js), a separate window like WinHelp's own process, so the
// call succeeds once it is delivered. DoHelpThing uses HELP_QUIT (2),
// HELP_CONTENTS (3) and HELP_FORCEFILE (9).
const SE_ERR_FNF=2,SPI_SETSCREENSAVEACTIVE=0x11,HELP_COMMANDS=new Set([2,3,9]);
const ansi=b=>{const end=b instanceof Uint8Array?b.indexOf(0):-1;if(end<0)throw Error('Browser Windows shell requires terminated ANSI text.');return String.fromCharCode(...b.subarray(0,end));};
export function createBrowserWindowsShellPlatform({fallback={},onHelp=null}={}){
 return{hostServices:{
  findWindowA:()=>null, //no other application's top-level windows
  winHelpA(window,file,command,data){if(typeof onHelp!=='function')return 0;if(!HELP_COMMANDS.has(command))throw Error(`Browser help viewer requires a recovered WinHelp command, not ${command}.`);onHelp({file:ansi(file),command,data:data>>>0});return 1;},
  getSystemDirectoryA:()=>0, //no Windows system directory; the buffer is left unwritten
  writePrivateProfileStringA:()=>0, //no INI files
  systemParametersInfoA(action,...args){if(action===SPI_SETSCREENSAVEACTIVE)return 0;if(typeof fallback.systemParametersInfoA!=='function')throw Error('Browser Windows shell requires fallback systemParametersInfoA.');return fallback.systemParametersInfoA(action,...args);}, //no system screen saver
  shellExecuteA:()=>SE_ERR_FNF, //no programs to launch, so rundll32.exe is not found
 }};
}
