// The game's modal dialogs above the port's own windows (port rule; interface/page-and-windows.md "Port windows under the game's
// dialogs"). In Windows a modal dialog of the game comes above the game's other windows and takes the input; the
// port's windows (classicPortPanel marks each with data-port-panel: Sound, Debug, Cheat and Hosts Options, Local Files,
// Mods, the rehoming dialogs, the Vase's room list, Voice Commands, About Host, the Jukebox, the Licence window and the
// saved-data note) behave as those windows do. While the game has a modal dialog open (an original dialog shown modal
// by the dialog platform, a message box, or an Open or Select a Picture box), every open port window:
// - lies under it: z-index 99, below the platform's modal dialogs (100 and up) and above its modeless ones (50); a
//   window that is already that low keeps its place;
// - takes no input (inert) and looks unavailable: its caption in the Windows 2000 inactive colours, its face veiled;
// - stays open. When the game's last modal dialog closes it is as it was, and the focus the dialog could not give back
//   to it (it was inert then) returns to where it was in it.
// A window the open dialog itself opens (its holder marked data-port-owned: Local Files from the Welcome page's Files
// button, native-application-page.js) is that dialog's own, as a dialog's owned window is in Windows: it stays above
// the dialog and takes the input, and the dialog is under it until it closes.
// The phone layout scales the game area with a transform, which makes the game area a layer of its own, so a window
// outside it (the Jukebox and the Licence window in the game view, the note on the page) cannot lie between the game's
// picture and an original dialog: it is hidden while one is open. Message boxes and the boxes the page draws for the
// game are in the browser's top layer, above everything: under those it stays in view. The game's dialogs, and their
// order, do not change.
const MODAL='[data-native-dialog-id][aria-modal="true"]',BOX=':scope > dialog:is([data-native-error-dialog],[data-native-file-picker])',PANEL=':scope > * > [data-port-panel]',UNDER=99;
const styled=new WeakSet();
function installStyle(doc){
 if(styled.has(doc)||typeof doc.defaultView?.CSSStyleSheet!=='function')return;const sheet=new doc.defaultView.CSSStyleSheet();
 // The page's Content-Security-Policy blocks <style> elements, so the rules are a constructed sheet. The veil is the dialog face at half strength.
 sheet.replaceSync(`[data-port-covered=under]{z-index:${UNDER}!important}[data-port-covered=hidden]{visibility:hidden!important}[data-port-covered]>[data-port-panel]::after{content:'';position:absolute;inset:0;z-index:2147483647;background:#d4d0c880;pointer-events:none}[data-port-covered]>[data-port-panel]>.nd-caption{background:linear-gradient(90deg,#808080,#c0c0c0);color:#d4d0c8}`);
 doc.adoptedStyleSheets=[...doc.adoptedStyleSheets,sheet];styled.add(doc);
}
// workspace: the game area (the dialog platform's container); viewport: the game view around it.
export function createBrowserPortWindowStacking({workspace,viewport}){
 const doc=workspace.ownerDocument,view=doc.defaultView;if(typeof view?.MutationObserver!=='function')return Object.freeze({sync(){},dispose(){}});
 installStyle(doc);const mine=new WeakSet();let covered=false,windowFocus=null,dialogFocus=null;
 const holders=()=>[workspace,viewport,doc.body].flatMap(parent=>[...parent.querySelectorAll(PANEL)].map(panel=>panel.parentElement));
 const blank=()=>!doc.activeElement||doc.activeElement===doc.body;
 function sync(){
  const original=workspace.querySelector(MODAL)!==null,open=original||doc.body.querySelector(BOX)!==null,scaled=original&&view.getComputedStyle(workspace).transform!=='none';
  for(const holder of holders()){
   const mode=!open||holder.dataset.portOwned==='true'?null:scaled&&!workspace.contains(holder)?'hidden':Number(holder.style.zIndex)>UNDER?'under':'veiled';
   if(mode===null){if(holder.dataset.portCovered!==undefined)delete holder.dataset.portCovered;if(mine.delete(holder))holder.inert=false;continue;}
   if(holder.dataset.portCovered!==mode)holder.dataset.portCovered=mode;if(!holder.inert){holder.inert=true;mine.add(holder);}
  }
  // A port window opened under the dialog took the focus as it opened: the dialog has it back. A closing dialog gave its
  // focus back to a port window that was still inert: it goes there now.
  if(open&&(blank()||doc.activeElement.closest?.('[data-port-covered]'))&&dialogFocus?.isConnected)dialogFocus.focus({preventScroll:true});
  else if(!open&&covered&&blank()&&windowFocus?.isConnected&&!windowFocus.closest('[data-port-covered]'))windowFocus.focus({preventScroll:true});
  covered=open;
 }
 const track=event=>{const target=event.target;if(typeof target?.closest!=='function')return;if(target.closest('[data-port-panel]'))windowFocus=target;else if(target.closest(`${MODAL},dialog[data-native-error-dialog],dialog[data-native-file-picker]`))dialogFocus=target;};
 const observer=new view.MutationObserver(sync);observer.observe(workspace,{childList:true,attributes:true,attributeFilter:['style']}); //the phone layout's scale comes and goes with the workspace's style
 observer.observe(viewport,{childList:true});observer.observe(doc.body,{childList:true});doc.addEventListener('focusin',track,true);
 return Object.freeze({sync,dispose(){observer.disconnect();doc.removeEventListener('focusin',track,true);}});
}
