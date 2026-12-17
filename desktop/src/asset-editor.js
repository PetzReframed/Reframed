import {createTrial} from './editor-trial.js';
import {editorConnection} from './editor-connection.js';
import {createEditorTemplates} from './editor-templates.js';
import {createWorkspace} from './editor-workspace.js';
import {editorInstaller,overrideKind} from './editor-install.js';
import {readBrowserPetSoundFolder} from '../../web/petz/browser-pet-sounds.js';

// No DOM capture: the only surface returned to the client is this pen.
function testPen(canvas){
 canvas.width=640;
 canvas.height=400;
 const ctx=canvas.getContext('2d'),layers=new Map();
 function draw(){
  ctx.imageSmoothingEnabled=false;
  ctx.fillStyle='#faf3d9';ctx.fillRect(0,0,640,132);
  ctx.fillStyle='#aa7a47';ctx.fillRect(0,132,640,8);
  ctx.fillStyle='#9bc8bc';ctx.fillRect(0,140,640,260);
  for(const {image,x,y,width,height} of [...layers.values()].sort((a,b)=>a.y-b.y)){
   ctx.drawImage(image,x-width/2,y-height,width,height);
  }
 }
 draw();
 return {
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
canvas{width:100%;border:2px inset #eee;image-rendering:pixelated;cursor:crosshair}
.status,.help{padding:7px;border:1px inset #eee;background:#fffce5;overflow-wrap:anywhere}
dialog{font:inherit;max-width:min(420px,90vw);background:#d4d0c8;border:3px outset white}
dialog .bar{justify-content:flex-end}
@media(max-width:580px){main{grid-template-columns:1fr}section>select{height:80px;min-height:80px}input{flex-basis:150px}}
`;
function openEditor(env,templates,installer){
 const win=document.createElement('dialog');
 const host=document.createElement('div');
 win.append(host);
 win.style.cssText='margin:auto;padding:0;border:0;background:transparent;max-width:98vw;max-height:98vh';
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
 const close=()=>win.close();
 button(title,'×',close).setAttribute('aria-label','Close');
 const toolbar=bar(root);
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
 element(scene,'b','Test Pen');
 const canvas=element(scene,'canvas');
 canvas.setAttribute('aria-label','Test Pen');
 const pen=testPen(canvas);
 const live=element(scene,'div');
 live.style.cssText='width:100%;aspect-ratio:3/2;overflow:hidden';
 live.hidden=true;
 const actions=bar(scene);
 const run=button(actions,'Run in Game',()=>trial.run(workspace.get(list.value,'pet'),null,new AbortController().signal));
 const end=button(actions,'End Trial',()=>trial.stop());
 end.hidden=true;
 const trial=createTrial({container:live,worker:env.worker,templates,report,active(on){
  canvas.hidden=on;
  live.hidden=end.hidden=!on;
  run.disabled=on;
 }});
 const view=button(actions,'Show in Pen',()=>workspace.place({assetId:list.value}));
 const play=button(actions,'Play Sound',playSound);
 const tracks=element(actions,'select');tracks.setAttribute('aria-label','Recording');
 button(actions,'Clear Pen',()=>{trial.stop();workspace.clear();});
 const details=element(root,'div',undefined,'details');
 const active=element(details,'select');active.setAttribute('aria-label','Installed appearance');
 button(details,'Restore Original',()=>{
  installer.remove(active.value||null);
  refresh();
  report('Restart Petz to restore the original appearance.');
 });
 const help=element(root,'div',
  'Start MCP, then configure a local Streamable HTTP client with the URL and Authorization header Bearer followed by a space and the token. Keep the token private. Ask the client to list its tools, create a draft and use pen_place. The client can inspect drafts you open here. Click in the pen to move a preview. Breed icons show the original portrait. Run in Game tests a pet in a separate, silent Playpen for up to five minutes. Close stops the server and discards drafts. Install keeps a file in Petz or applies a reversible appearance after restart.','help');
 help.hidden=true;
 const status=element(root,'div','Start MCP to connect a local client. Only install work you trust.','status');
 status.setAttribute('role','status');
 const bottom=bar(root);
 const save=button(bottom,'Export…',()=>env.download(workspace.get(list.value)));
 const keep=button(bottom,'Install…',async()=>{
  const asset=workspace.get(list.value);
  await workspace.validate(asset);
  if(!win.open||list.value!==asset.assetId)return;
  const prompt=element(root,'dialog');
  element(prompt,'b','Install '+asset.name+'?');
  const action=overrideKind(asset.kind)?'Replace the appearance of '+asset.templateId+' at the next start. You can restore the original here.':
   ['cat','dog'].includes(asset.kind)?'Install this breed in File Manager. A replacement will affect every pet that uses that breed.':
   'Keep this draft in File Manager. Existing files with the same name will be left alone.';
  element(prompt,'p',action);
  const buttons=bar(prompt);
  button(buttons,'Install',async()=>{
   prompt.close();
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
  if(event==='removed')list.querySelector('option[value="'+id+'"]')?.remove();
  else list.value=id;
  select();
  if(event==='review')report('Review '+workspace.get(id).name+' and choose Install to keep it.');
  else if(event==='placed')report('Showing '+workspace.get(id).name+' in the test pen.');
  else if(event==='added')report('Created '+workspace.get(id).name+'. Select Show in Pen to preview it.');
 }});
 const server=editorConnection({tools:workspace.tools,invoke:async(...args)=>{
  report('Client requested '+args[0]+'.');
  try{return await workspace.invoke(...args);}
  catch(error){fail(error);throw error;}
 },disconnected(error){connected(null);fail(error);}});
 function connected(info){
  hideCopy();
  if(!info)trial.stop();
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
    await server.stop();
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
 function select(){
  silence();
  const asset=list.value&&workspace.get(list.value),sound=asset?.kind==='sound';
  keep.disabled=save.disabled=discard.disabled=view.disabled=!asset;
  run.hidden=asset?.kind!=='pet';
  view.hidden=sound;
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
 list.onchange=select;
 list.ondblclick=()=>{if(!view.hidden)view.click();};
 choose.onchange=async()=>{
  const file=choose.files[0];choose.value='';
  if(!file)return;
  try{
   if(file.size>1024*1024)throw Error('Select a Petz file under 1 MiB.');
   workspace.importPet(file.name,new Uint8Array(await file.arrayBuffer()));
  }catch(error){fail(error);}
 };
 canvas.onclick=event=>{
  if(!list.value||view.hidden)return;
  const r=canvas.getBoundingClientRect();
  void workspace.place({assetId:list.value,x:Math.round((event.clientX-r.left)*640/r.width),y:Math.round((event.clientY-r.top)*400/r.height)}).catch(fail);
 };
 const dispose=()=>{
  connected(null);
  void server.stop().catch(()=>{});
  silence();
  window.removeEventListener('pagehide',dispose);
  win.remove();
 };
 win.onclose=dispose;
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
