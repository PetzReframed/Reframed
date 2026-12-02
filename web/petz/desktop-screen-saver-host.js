// The running game keeps its WebView2 controller, storage origin and live DOM.
export function installScreenSaverHost(view) {
 const doc=view.document;
 let dialog,previousFocus;
 view.addEventListener('petz-show-screen-saver',()=>{
  if(dialog)return;
  previousFocus=doc.activeElement;
  dialog=doc.createElement('dialog');
  dialog.setAttribute('aria-label','Petz Reframed Screen Saver');
  dialog.style.cssText='position:fixed;inset:0;margin:0;padding:0;border:0;width:100vw;height:100vh;max-width:none;max-height:none;background:black;overflow:hidden';
  const frame=doc.createElement('iframe');
  frame.dataset.petzScreenSaver='true';
  frame.title='Petz Reframed Screen Saver';
  frame.style.cssText='display:block;width:100%;height:100%;border:0;background:black';
  frame.src='/petz/?screensaver=1';
  dialog.addEventListener('cancel',event=>{
   event.preventDefault();
   view.location.assign('/__desktop/screensaver/dismiss');
  });
  dialog.append(frame);doc.body.append(dialog);
  dialog.showModal();
  frame.focus();
 });
 view.addEventListener('petz-hide-screen-saver',()=>{
  if(!dialog)return;
  dialog.close();dialog.remove();dialog=null;
  if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});
  previousFocus=null;
 });
}
