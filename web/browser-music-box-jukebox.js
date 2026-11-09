import {classicPortPanel,classicPushButton} from './browser-classic-dialog-style.js';
const styled=new WeakSet();
function style(doc){if(styled.has(doc))return;const sheet=new doc.defaultView.CSSStyleSheet();sheet.replaceSync(`@media(max-width:1055px){[data-jukebox] .nd-window{font-size:16px!important;line-height:22px!important;letter-spacing:normal!important}[data-jukebox] .nd-caption{font-size:16px;min-height:32px;height:auto;line-height:24px}[data-jukebox] .nd-push{font:inherit;min-height:44px;height:auto!important}[data-jukebox] select option{padding:10px 8px;min-height:44px}[data-jukebox] input{min-height:44px}}`);doc.adoptedStyleSheets=[...doc.adoptedStyleSheets,sheet];styled.add(doc);}
// Viewport-owned panel; all native access stays behind the runtime facade.
export function createBrowserMusicBoxJukebox({container,runtime,sound,i18n}){
 const doc=container.ownerDocument,view=doc.defaultView,{t}=i18n;let active=null,volumeRevision=0,volumePending=null,volumeWriting=false,lastVolume=null;
 async function volumeDrain(){
  if(volumeWriting)return;volumeWriting=true;
  try{while(volumePending!==null){const value=volumePending,revision=volumeRevision;volumePending=null;
   try{const next=await sound().apply({musicVolume:value});if(active&&revision===volumeRevision){active.volume.value=String(next.musicVolume);active.output.textContent=t('soundOptions.percent',{value:next.musicVolume});}}
   catch(error){if(active&&revision===volumeRevision)active.error.textContent=String(error?.message??error);}
  }}finally{volumeWriting=false;}
 }
 function close(){const p=active;if(!p)return;active=null;view.clearTimeout(p.timer);p.cleanup?.();p.overlay.remove();if(p.previous?.isConnected)p.previous.focus();}
 function open(initial){
  close();style(doc);const overlay=doc.createElement('div'),previous=doc.activeElement,{dialog,body}=classicPortPanel(doc,t('jukebox.title'),close,t('dialog.closeWindow'));
  overlay.dataset.jukebox='';Object.assign(overlay.style,{position:'absolute',inset:'0',zIndex:'10000',display:'flex',alignItems:'center',justifyContent:'center',padding:'12px',boxSizing:'border-box'});
  dialog.setAttribute('role','dialog');dialog.setAttribute('aria-label',t('jukebox.title'));dialog.setAttribute('aria-modal','true');dialog.tabIndex=-1;
  const tracks=doc.createElement('select'),label=doc.createElement('label'),status=doc.createElement('p'),error=doc.createElement('p'),buttons=doc.createElement('div'),volumeLabel=doc.createElement('label'),volume=doc.createElement('input'),output=doc.createElement('output');
  label.textContent=t('jukebox.tracks');tracks.size=8;tracks.className='nd-list nd-sunken';tracks.setAttribute('aria-label',t('jukebox.tracks'));Object.assign(tracks.style,{display:'block',width:'100%',font:'inherit',borderRadius:'0',border:'0',padding:'2px',boxSizing:'border-box'});label.append(tracks);
  buttons.style.cssText='display:flex;flex-wrap:wrap;gap:6px;margin:8px 0';volume.type='range';volume.min=0;volume.max=100;volume.step=1;volume.setAttribute('aria-label',t('soundOptions.channel.music'));volumeLabel.textContent=t('soundOptions.channel.music');Object.assign(volumeLabel.style,{display:'flex',alignItems:'center',gap:'6px',flexWrap:'wrap'});Object.assign(volume.style,{flex:'1 1 120px',minWidth:'80px',maxWidth:'240px'});volumeLabel.append(volume,output);
  status.setAttribute('role','status');error.setAttribute('role','alert');body.append(label,buttons,volumeLabel,status,error);overlay.append(dialog);container.append(overlay);
  const p={overlay,dialog,previous,session:initial.session,timer:null,busy:false,revision:0,controls:[tracks],state:initial,volume,output,error};active=p;
  const position=()=>{const r=container.getBoundingClientRect?.();if(!r)return;const left=Math.max(0,r.left),top=Math.max(0,r.top),right=Math.min(view.innerWidth,r.right),bottom=Math.min(view.innerHeight,r.bottom);Object.assign(overlay.style,{position:'fixed',inset:'auto',left:left+'px',top:top+'px',width:Math.max(0,right-left)+'px',height:Math.max(0,bottom-top)+'px'});};
  position();view.addEventListener?.('resize',position);view.addEventListener?.('scroll',position,true);p.cleanup=()=>{view.removeEventListener?.('resize',position);view.removeEventListener?.('scroll',position,true);};
  Object.assign(body.style,{minHeight:'0',overflow:'auto'});
  const enabled=()=>{for(const element of p.controls)element.disabled=p.busy||!p.state.available;dialog.setAttribute('aria-busy',String(p.busy));};
  function paint(snapshot){if(active!==p)return;if(!snapshot.available){close();return;}p.state=snapshot;
   const names=snapshot.tracks;if(names.join('\0')!==p.names){p.names=names.join('\0');tracks.replaceChildren(...names.map((name,index)=>{const option=doc.createElement('option');option.value=String(index);option.textContent=name;return option;}));}
   tracks.value=String(snapshot.index);status.textContent=t('jukebox.'+snapshot.state);enabled();
  }
  async function run(operation){if(active!==p||p.busy)return;p.busy=true;p.revision++;enabled();error.textContent='';try{await operation();}catch(e){if(active===p)error.textContent=String(e?.message??e);}finally{if(active===p){p.busy=false;enabled();}}}
  const command=(action,index)=>run(async()=>paint(await runtime().command(p.session,action,index)));
  for(const action of ['previous','play','pause','stop','next']){const button=classicPushButton(doc,t('jukebox.'+action));p.controls.push(button);button.addEventListener('click',()=>void command(action));buttons.append(button);}
  const done=classicPushButton(doc,t('jukebox.close'));done.addEventListener('click',close);body.append(done);
  tracks.addEventListener('change',()=>void command('select',Number(tracks.value)));
  volume.addEventListener('input',()=>{const value=Number(volume.value);volumeRevision++;volumePending=value;lastVolume=value;output.textContent=t('soundOptions.percent',{value});void volumeDrain();});
  for(const type of ['pointerdown','pointerup','pointermove','click','dblclick','wheel','keyup'])overlay.addEventListener(type,e=>e.stopPropagation());
  overlay.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();close();}else if(e.key==='Tab'){const items=[...dialog.querySelectorAll('button,input,select')].filter(n=>!n.disabled&&n.tabIndex!==-1),index=items.indexOf(doc.activeElement);if(items.length){e.preventDefault();items[(index+(e.shiftKey?-1:1)+items.length)%items.length].focus();}}});
  async function poll(){if(active!==p)return;const revision=p.revision;
   try{const snapshot=await runtime().snapshot(p.session);if(active===p&&!p.busy&&revision===p.revision)paint(snapshot);}
   catch(e){if(active===p&&!p.busy&&revision===p.revision)error.textContent=String(e?.message??e);}
   if(active===p)p.timer=view.setTimeout(poll,250);
  }
  paint(initial);tracks.focus();const initialVolumeRevision=volumeRevision;
  if(volumeWriting||volumePending!==null){volume.value=String(lastVolume);output.textContent=t('soundOptions.percent',{value:lastVolume});}
  else void Promise.resolve(sound().snapshot()).then(value=>{if(active!==p||volumeRevision!==initialVolumeRevision)return;volume.value=String(value.musicVolume);output.textContent=t('soundOptions.percent',{value:value.musicVolume});},e=>{if(active===p)error.textContent=String(e?.message??e);});p.timer=view.setTimeout(poll,250);
 }
 return Object.freeze({open,close,dispose:close});
}
