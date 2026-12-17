import {createTrial,PEN_SIZE} from './editor-trial.js';
import {penColorButton} from './editor-pen-color.js';
import {penInput} from './editor-pen-input.js';
import {editorConnection} from './editor-connection.js';
import {createEditorTemplates} from './editor-templates.js';
import {createWorkspace} from './editor-workspace.js';
import {editorInstaller,overrideKind} from './editor-install.js';
import {readBrowserPetSoundFolder} from '../../web/petz/browser-pet-sounds.js';

// The still preview has its own layers. During a trial the game is the view.
function testPen(canvas){
 canvas.width=PEN_SIZE.width;
 canvas.height=PEN_SIZE.height;
 let background='#9bc8bc';
 const ctx=canvas.getContext('2d'),layers=new Map();
 function draw(){
  ctx.imageSmoothingEnabled=false;
  ctx.fillStyle=background;
  ctx.fillRect(0,0,canvas.width,canvas.height);
  for(const {image,x,y,width,height} of [...layers.values()].sort((a,b)=>a.y-b.y)){
   ctx.drawImage(image,x-width/2,y-height,width,height);
  }
 }
 draw();
 return {
  get background(){return background;},
  set background(color){background=color;draw();},
  place({assetId,x,y,size},{width,height,rgba}){
   const image=document.createElement('canvas');
   image.width=width;image.height=height;
   image.getContext('2d').putImageData(new ImageData(rgba,width,height),0,0);
   const scale=size/Math.max(width,height);
   layers.set(assetId,{image,x,y,width:Math.round(width*scale),height:Math.round(height*scale)});
   draw();
  },
  clear(id){if(id===undefined)layers.clear();else layers.delete(id);draw();},
  image:()=>canvas.toDataURL('image/png').split(',')[1]
 };
}

const styles=`
:host{display:block;box-sizing:border-box;background:#d4d0c8;border:3px outset #eee;color:#101010;width:min(930px,97vw);max-height:96vh;padding:4px;overflow:auto;font:14px Tahoma,Arial,sans-serif}

[hidden]{display:none!important}
*{box-sizing:border-box}
header,.bar,.details{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
header{background:linear-gradient(90deg,#092563,#a3c2e2);color:white;font-weight:bold;justify-content:space-between;padding:3px 5px}
.bar,.details,.status,.help{margin:8px}
button,input,select{font:inherit;padding:5px;min-width:0}
button{background:#d4d0c8;border:2px outset #eee;padding:5px 12px}
button:active{border-style:inset}header button{padding:0 5px;font-weight:bold}
input,.space{flex:1}input{font:14px monospace}
main{display:grid;gap:10px;margin:10px;grid-template-columns:minmax(150px,1fr) minmax(0,3fr)}
section{display:flex;flex-direction:column;gap:6px;min-width:0}
section .bar{margin:0}section>select{flex:1;min-height:130px}
section .bar select{max-width:45%}option{padding:3px}
canvas{box-sizing:content-box;width:calc(100% - 4px);aspect-ratio:8/5;border:2px inset #eee;overflow:hidden;image-rendering:pixelated;cursor:crosshair;touch-action:none}
canvas.turn{cursor:grab}canvas.turn:active{cursor:grabbing}
.hint{font-size:12px}
.status,.help{padding:7px;border:1px inset #eee;background:#fffce5;overflow-wrap:anywhere}
dialog{font:inherit;max-width:min(420px,90vw);background:#d4d0c8;border:3px outset white}
dialog .bar{justify-content:flex-end}
@media(max-width:580px){main{grid-template-columns:1fr}section>select{height:80px;min-height:80px}input{flex-basis:150px}}
:host(.running){display:flex;flex-direction:column;width:100%;height:100%;max-height:none;font-size:13px;gap:8px}
:host(.running)>*{margin:0;flex:none}
:host(.running) main{flex:1 0 auto;display:flex;flex-direction:column;gap:8px}
:host(.running) section:first-child{flex:1}
:host(.running) section:last-child{order:-1;flex-direction:row;align-items:center;justify-content:space-between}
:host(.running) section>select{min-height:80px;height:80px}
:host(.running) button{padding:4px}
:host(.running) .connection{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}
:host(.running) .connection input{grid-column:1/-1;grid-row:1}
:host(.running) .details,:host(.running) .actions>:not(.end){display:none}
`;
function openEditor(env,templates,installer){
 const win=document.createElement('dialog');
 const host=document.createElement('div');
 win.append(host);
 const centered='margin:auto;padding:0;border:0;background:transparent;max-width:98vw;max-height:98vh';
 win.style.cssText=centered;
 win.setAttribute('aria-label','AI Asset Editor');
 const root=host.attachShadow({mode:'open'});
 function element(parent,tag,label,cls){
  const node=document.createElement(tag);
  if(label!==undefined)node.textContent=label;
  if(cls)node.className=cls;
  parent.append(node);return node;
 }
 const sheet=new CSSStyleSheet();
 sheet.replaceSync(styles);
 root.adoptedStyleSheets=[sheet];
 const report=message=>{status.textContent=message;};
 const fail=error=>report(error?.message||'Could not finish the operation.');
 function button(parent,label,action){
  const button=element(parent,'button',label);
  button.type='button';
  button.onclick=async()=>{try{await action();}catch(error){fail(error);}};
  return button;
 }
 const bar=parent=>element(parent,'div',undefined,'bar');
 const title=element(root,'header','AI Asset Editor');
 const close=async()=>{
  await trial.stop();
  win.close();
 };
 win.oncancel=event=>{event.preventDefault();void close().catch(fail);};
 button(title,'×',close).setAttribute('aria-label','Close');
 const toolbar=bar(root);
 toolbar.classList.add('connection');
 const toggle=button(toolbar,'Start MCP',toggleMcp);
 toggle.dataset.mcpToggle='';
 const address=element(toolbar,'input');
 address.readOnly=true;address.placeholder='Server stopped';address.setAttribute('aria-label','MCP URL');
 const manual=element(root,'textarea');
 manual.readOnly=true;manual.hidden=true;manual.style.width='100%';
 manual.setAttribute('aria-label','Copy connection details');
 const hideCopy=()=>{manual.hidden=true;manual.value='';};
 manual.onblur=hideCopy;
 const copy=async text=>{
  const link=credentials;
  try{
   await navigator.clipboard.writeText(text);
   if(link===credentials)report('Copied. Share credentials only with your chosen local client.');
  }catch{
   if(link!==credentials)return;
   manual.value=text;manual.hidden=false;manual.focus();manual.select();
   report('Copy the selected text, then click outside the box to hide it.');
  }
 };
 const url=button(toolbar,'Copy URL',()=>copy(address.value));
 const auth=button(toolbar,'Copy Token',()=>copy(credentials.token));
 const config=button(toolbar,'Copy Config',()=>copy(JSON.stringify({mcpServers:{petz:{type:'http',url:address.value,headers:{Authorization:'Bearer '+credentials.token}}}},null,2)));
 const body=element(root,'main');
 const sidebar=element(body,'section');
 element(sidebar,'b','Drafts');
 const list=element(sidebar,'select');
 list.size=8;list.setAttribute('aria-label','Drafts');
 const files=bar(sidebar);
 const choose=element(files,'input');
 choose.type='file';choose.accept='.pet';choose.hidden=true;
 button(files,'Open Pet…',()=>choose.click());
 const discard=button(files,'Discard',()=>workspace.drop(list.value));
 const scene=element(body,'section');
 const penTitle=bar(scene);
 element(penTitle,'b','Test Pen');
 element(penTitle,'span',undefined,'space');
 const hint=element(penTitle,'span','Drag to rotate · Shift + drag to spin','hint');
 const canvas=element(scene,'canvas');
 canvas.setAttribute('aria-label','Test Pen');
 const pen=testPen(canvas);
 const live=element(scene,'canvas',undefined,'trial');
 live.setAttribute('aria-label','Live Petz Test Pen');
 live.hidden=true; // MCP captures only. The player uses the game's actual window.
 const actions=bar(scene);
 actions.classList.add('actions');
 const background=penColorButton(actions,pen.background,color=>{pen.background=color;});
 const reset=button(actions,'Reset View',()=>input.reset());
 const run=button(actions,'Run in Game',()=>{
  input.cancel();
  return trial.run(workspace.get(list.value,'pet'),null,new AbortController().signal);
 });
 const end=button(actions,'End Trial',async()=>{
  await trial.stop();
  report('Trial ended. Returned to the previous room.');
 });
 end.hidden=true;
 end.className='end';
 const gameMenu=document.querySelector('[data-petz-main-window] [data-desktop-menu]');
 const wasInert=gameMenu?.inert;
 function trialKeys(event){
  if(event.isComposing||document.querySelector('dialog:modal'))return;
  if(event.type==='keyup'||event.key!=='Escape'){
   // Keep application shortcuts out of the temporary room.
   if(!event.composedPath().includes(win))event.stopPropagation();
   return;
  }
  event.preventDefault();
  event.stopPropagation();
  if(!event.repeat)end.click();
 }
 function dock(on){
  const page=document.documentElement;
  if(on){
   page.dataset.assetTrial=win.dataset.assetTrial='true';
   page.style.setProperty('--asset-trial-sidebar','clamp(180px,35vw,290px)');
   win.style.cssText='position:fixed;inset:0 0 0 auto;width:var(--asset-trial-sidebar);height:100%;margin:0;padding:0;border:0;z-index:20';
   if(gameMenu)gameMenu.inert=true;
   window.addEventListener('keydown',trialKeys,true);
   window.addEventListener('keyup',trialKeys,true);
  }else{
   delete page.dataset.assetTrial;
   delete win.dataset.assetTrial;
   page.style.removeProperty('--asset-trial-sidebar');
   win.style.cssText=centered;
   if(gameMenu)gameMenu.inert=wasInert;
   window.removeEventListener('keydown',trialKeys,true);
   window.removeEventListener('keyup',trialKeys,true);
  }
  host.classList.toggle('running',on);
 }
 const trial=createTrial({container:live,application:env.application,templates,report,getBackground:()=>pen.background,active(on){
  if(!win.open||on===win.hasAttribute('data-asset-trial'))return;
  if(on&&(win.querySelector('dialog[open]')||root.querySelector('dialog[open]')))throw Error('Finish the open dialog before starting a trial.');
  // A modal dialog makes the rest of the document inert. Reopen the same
  // editor as a normal panel so the room receives pointer input directly.
  win.close();
  dock(on);
  keep.hidden=save.hidden=files.hidden=canvas.hidden=on;
  end.hidden=!on;
  hint.hidden=on||reset.hidden;
  if(on){win.show();end.focus();}
  else{win.showModal();list.focus();}
  window.dispatchEvent(new Event('resize'));
 }});
 const play=button(actions,'Play Sound',playSound);
 const tracks=element(actions,'select');tracks.setAttribute('aria-label','Recording');
 button(actions,'Clear Pen',()=>{list.selectedIndex=-1;select(true);});
 const details=element(root,'div',undefined,'details');
 const active=element(details,'select');active.setAttribute('aria-label','Installed appearance');
 button(details,'Restore Original',()=>{
  installer.remove(active.value||null);
  refresh();
  report('Restart Petz to restore the original appearance.');
 });
 const help=element(root,'div',
  'Start MCP, then configure a local Streamable HTTP client with the URL and Authorization header Bearer followed by a space and the token. Keep the token private. Choose a draft to preview it. Drag a pet to turn and tilt it. Shift + drag or right-drag to spin it. Click to move a flat item. Choose Background before a live trial. The client can inspect drafts you open here. Breed icons show the original portrait. Run in Game moves the editor to the side so you can play in a private Test Pen for up to five minutes. Your regular rooms and the Case stay separate. Press Escape or choose End Trial to return to the previous room and discard trial changes. Close stops the server and discards drafts. Install keeps a file in Petz or applies a reversible appearance after restart.','help');
 help.hidden=true;
 const status=element(root,'div','Start MCP to connect a local client. Only install work you trust.','status');
 status.setAttribute('role','status');
 const bottom=bar(root);
 const save=button(bottom,'Export…',()=>env.download(workspace.get(list.value)));
 const keep=button(bottom,'Install…',async()=>{
  const asset=workspace.get(list.value);
  await workspace.validate(asset);
  if(!win.open||!end.hidden||list.value!==asset.assetId)return;
  const prompt=element(root,'dialog');
  element(prompt,'b','Install '+asset.name+'?');
  const action=overrideKind(asset.kind)?'Replace the appearance of '+asset.templateId+' at the next start. You can restore the original here.':
   ['cat','dog'].includes(asset.kind)?'Install this breed in File Manager. A replacement will affect every pet that uses that breed.':
   'Keep this draft in File Manager. Existing files with the same name will be left alone.';
  element(prompt,'p',action);
  const buttons=bar(prompt);
  button(buttons,'Install',async()=>{
   prompt.close();
   await trial.stop();
   if(!win.open)return;
   if(workspace.get(asset.assetId)!==asset)throw Error('Draft changed. Review it again.');
   report(await installer.install(asset));
   refresh();
  });
  button(buttons,'Cancel',()=>prompt.close()).autofocus=true;
  prompt.onclose=()=>prompt.remove();
  prompt.showModal();
 });
 element(bottom,'span',undefined,'space');
 button(bottom,'Close',close);
 button(bottom,'Help',()=>{help.hidden=!help.hidden;});
 let credentials,playing,audioURL;
 const workspace=createWorkspace({templates,pen,trial,application:env.application,change(event,id){
  if(event==='added')list.add(new Option(workspace.get(id).name+' ('+id.slice(6)+')',id));
  if(event==='removed'){
   const selected=list.value===id;
   list.querySelector('option[value="'+id+'"]')?.remove();
   if(selected)select(true);
   return;
  }
  const changed=list.value!==id;
  list.value=id;
  if(event==='added'||changed)select(event!=='placed');
  if(event==='review')report('Review '+workspace.get(id).name+' and choose Install to keep it.');
  else if(event==='added')report('Selected '+workspace.get(id).name+'.');
  else if(event==='placed'&&changed)report('Showing '+workspace.get(id).name+' in the test pen.');
 }});
 const input=penInput(canvas,{
  selected:()=>workspace.list().find(item=>item.assetId===list.value),
  place:workspace.place,fail
 });
 const server=editorConnection({tools:workspace.tools,invoke:async(...args)=>{
  if(['pen_place','pen_run','pen_clear'].includes(args[0]))input.cancel();
  if(args[0]==='pen_run'&&workspace.list().some(item=>item.kind==='pet'&&item.assetId===args[1]?.assetId)){
   list.value=args[1].assetId;
   select();
  }
  report('Client requested '+args[0]+'.');
  try{return await workspace.invoke(...args);}
  catch(error){fail(error);throw error;}
 },disconnected(error){
  connected(null);
  void trial.stop().catch(fail);
  fail(error);
 }});
 function connected(info){
  hideCopy();
  credentials=info;
  toggle.textContent=info?'Stop MCP':'Start MCP';
  address.value=info?.url??'';
  url.disabled=auth.disabled=config.disabled=!info;
 }
 async function toggleMcp(){
  toggle.disabled=true;
  try{
   if(credentials){
    connected(null);
    await Promise.all([server.stop(),trial.stop()]);
    report('MCP stopped. The previous token has expired.');
   }else{
    const info=await server.start();
    if(info){connected(info);report('MCP listening on this computer. Copy the URL and token into your client.');}
   }
  }finally{toggle.disabled=false;}
 }
 function refresh(){
  active.replaceChildren();
  try{
   for(const entry of installer.entries())active.add(new Option(entry.templateId,entry.templateId));
  }catch{active.add(new Option('Unreadable appearance collection',''));}
  details.hidden=!active.length;
 }
 function silence(){
  playing?.pause();
  if(audioURL)URL.revokeObjectURL(audioURL);
  playing=audioURL=null;
 }
 function select(preview=false){
  silence();
  if(preview){input.cancel();void trial.stop().catch(fail);workspace.clear();}
  const asset=list.value&&workspace.get(list.value),sound=asset?.kind==='sound';
  keep.disabled=save.disabled=!asset;
  discard.disabled=!asset;
  run.hidden=reset.hidden=asset?.kind!=='pet';
  hint.hidden=reset.hidden||!end.hidden;
  canvas.classList.toggle('turn',!reset.hidden);
  if(preview&&asset&&!sound)input.show({assetId:asset.assetId});
  play.hidden=tracks.hidden=!sound;
  tracks.replaceChildren();
  if(sound)for(const clip of readBrowserPetSoundFolder(asset.bytes))tracks.add(new Option(clip.name));
 }
 function playSound(){
  silence();
  const clip=readBrowserPetSoundFolder(workspace.get(list.value).bytes)[tracks.selectedIndex];
  audioURL=URL.createObjectURL(new Blob([clip.bytes],{type:'audio/wav'}));
  playing=new Audio(audioURL);
  return playing.play();
 }
 list.onchange=()=>select(true);
 choose.onchange=async()=>{
  const file=choose.files[0];choose.value='';
  if(!file)return;
  try{
   if(file.size>1024*1024)throw Error('Select a Petz file under 1 MiB.');
   workspace.importPet(file.name,new Uint8Array(await file.arrayBuffer()));
  }catch(error){fail(error);}
 };
 const dispose=()=>{
  win.onclose=null;
  if(!end.hidden){dock(false);window.dispatchEvent(new Event('resize'));}
  input.cancel();
  workspace.clear();
  connected(null);
  void trial.stop().catch(fail);
  void server.stop().catch(()=>{});
  silence();
  window.removeEventListener('pagehide',dispose);
  win.remove();
 };
 // Closing and reopening to switch modality queues a close event too.
 win.onclose=()=>{if(!win.open)dispose();};
 win.onkeydown=event=>event.stopPropagation();
 window.addEventListener('pagehide',dispose,{once:true});
 document.body.append(win);
 connected(null);refresh();select();
 win.showModal();
 return win;
}

globalThis.__REFRAMED_ASSET_WORKBENCH__=async env=>{
 const templates=await createEditorTemplates(env),installer=editorInstaller(env,templates);
 let win;
 return {
  open(){if(!win?.open)win=openEditor(env,templates,installer);},
  overrides:installer.overrides
 };
};
