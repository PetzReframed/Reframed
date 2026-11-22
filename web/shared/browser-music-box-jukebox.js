// The Jukebox: the panel of Petz 5's Music Box, which Oddballz's Pop Box uses too (web/oddballz/pop-box-jukebox.js).
// The game behind it is the caller's: runtime() answers snapshot(session) and command(session,action,index).
import {classicPortPanel,classicPushButton} from './browser-classic-dialog-style.js';
import {browserWheelDelta,trackbarWheelLines} from './browser-trackbar-wheel.js';
const styled=new WeakSet();
// Scoped to the Jukebox: the page's form rules (style.css: rounded borders, a 3-pixel tan focus
// ring) stay off the classic window. The track list is a classic list box: whole 13-pixel rows,
// the dotted focus rectangle on the selected row (drawn inverted, as DrawFocusRect over the
// highlight) once the keyboard is used. Phone widths use the 16-pixel text and 44-pixel targets
// of the other port panels (browser-mobile-layout.js) and 40-pixel rows.
function style(doc){if(styled.has(doc))return;const sheet=new doc.defaultView.CSSStyleSheet();sheet.replaceSync(`[data-jukebox] [role=listbox]{position:relative;overflow-x:hidden;overflow-y:auto;scroll-snap-type:y mandatory;outline:none}[data-jukebox] [role=option]{box-sizing:border-box;height:13px;line-height:13px;scroll-snap-align:start;text-overflow:ellipsis}[data-jukebox] [role=listbox]:focus-visible>[aria-selected=true]{outline:1px dotted #f5db95;outline-offset:-1px}[data-jukebox] input[type=range]{border:0;border-radius:0;outline-offset:0}[data-jukebox] .nd-push[data-jukebox-control]{display:inline-flex;align-items:center;justify-content:center;width:34px;height:26px;padding:0}[data-jukebox] [data-jukebox-control] svg{width:16px;height:16px;fill:currentColor}[data-jukebox] .nd-push[data-jukebox-control]:is([data-jukebox-repeat=all],[data-jukebox-repeat=one]){box-shadow:inset 1px 1px #404040,inset -1px -1px #fff,inset 2px 2px #808080,inset -2px -2px #d4d0c8;background:repeating-conic-gradient(#d4d0c8 0 25%,#fff 0 50%) 0 0/2px 2px}[data-jukebox] :is([data-jukebox-repeat=all],[data-jukebox-repeat=one]) svg{translate:1px 1px}[data-jukebox] [data-jukebox-repeat=off] svg{fill:#808080}[data-jukebox] .nd-push[data-jukebox-repeat]{position:relative}[data-jukebox] [data-jukebox-repeat=one]::after{content:'1';position:absolute;right:2px;top:1px;font:700 9px/9px Tahoma,Arial,sans-serif}
@media(max-width:1055px){[data-jukebox] .nd-window{font-size:16px!important;line-height:22px!important;letter-spacing:normal!important}[data-jukebox] .nd-caption{height:48px;line-height:48px;font-size:16px;padding-right:50px}[data-jukebox] .nd-close,[data-jukebox] .nd-close:hover:not(:disabled){width:44px;height:44px;background-position:18px 18px}[data-jukebox] .nd-close:active:not(:disabled){background-position:19px 19px}[data-jukebox] .nd-push{font:inherit;min-height:44px;height:auto!important}[data-jukebox] .nd-push[data-jukebox-control]{width:56px;height:44px!important}[data-jukebox] [data-jukebox-control] svg{width:22px;height:22px}[data-jukebox] [data-jukebox-repeat=one]::after{right:6px;top:4px;font-size:13px;line-height:13px}[data-jukebox] [role=option]{height:40px;line-height:40px;padding:0 8px}[data-jukebox] input[type=range]{height:44px}[data-jukebox] label,[data-jukebox] [role=dialog]>.nd-scroll>div:last-child{margin-top:4px!important}}`);doc.adoptedStyleSheets=[...doc.adoptedStyleSheets,sheet];styled.add(doc);}
// The width below which the page fits the game to a phone (browser-mobile-layout.js).
const NARROW=1056;
// Rows the list box shows: up to 8 whole rows, fewer when the window would not fit, never under 3.
export function jukeboxListRows(space,row,{min=3,max=8}={}){if(!(row>0)||!Number.isFinite(space))return max;return Math.max(min,Math.min(max,Math.floor(space/row)));}
// The row a list box key selects (LBS_NOTIFY list box): arrows, Home/End, a page less one row,
// and a typed letter for the next track starting with it. null: not a list key.
export function jukeboxListKey(key,{index,count,page,names}){
 if(count<1)return null;const at=Math.max(0,Math.min(count-1,index|0)),clamp=n=>Math.max(0,Math.min(count-1,n)),step=Math.max(1,(page|0)-1);
 if(key==='ArrowDown')return clamp(at+1);if(key==='ArrowUp')return clamp(at-1);if(key==='Home')return 0;if(key==='End')return count-1;if(key==='PageDown')return clamp(at+step);if(key==='PageUp')return clamp(at-step);
 if(typeof key!=='string'||key.length!==1||key===' ')return null;const wanted=key.toLowerCase();
 for(let k=1;k<=count;k++){const i=(at+k)%count;if(String(names?.[i]??'').toLowerCase().startsWith(wanted))return i;}return at;
}
// Which commands can act in a state: Play starts or resumes, Pause needs a playing song.
export function jukeboxAllowed(action,state){return action==='play'?state!=='playing':action==='pause'?state==='playing':true;}
// Media player glyphs on a 16-pixel grid, drawn in the button's text colour.
const ICONS=Object.freeze({previous:'M3 3h2v10H3zm10 0v10L6 8z',play:'M5 3v10l8-5z',pause:'M4 3h3v10H4zm5 0h3v10H9z',next:'M11 3h2v10h-2zM3 3v10l7-5z',repeat:'M3 4h8v1.5H4.5V7H3zm8-3 3.5 3.75L11 8.5zm2 11H5v-1.5h6.5V9H13zM5 7.5V15l-3.5-3.75z'});
const icon=name=>`<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="${ICONS[name]}"/></svg>`;
// Repeat (port setting) for a playlist the panel plays: all (default) starts the list again after its
// last track, one repeats the track, off stops at the end of the list. Kept per browser like the other
// port settings, under the key that first held the two-state Loop: 'true' reads as all, 'false' as off.
export const BROWSER_JUKEBOX_REPEAT_KEY='petz-port.jukebox-loop';
export const JUKEBOX_REPEAT=Object.freeze(['off','all','one']);
export const jukeboxRepeatMode=value=>value==='one'||value==='off'?value:value==='false'?'off':'all';
const NEXT_REPEAT=Object.freeze({all:'one',one:'off',off:'all'});
// Viewport-owned panel; all native access stays behind the runtime facade.
// titleKey names the window (Petz 5: Music Box; Oddballz: Pop Box). extras, when given, fills a part of the window that is the game's own,
// between the volume and the error line: it is called at each opening with {doc,node,button,close}, node the empty
// part and button(text) a classic push button. rows, when given, is the game's own addition to the track list: it is
// called at every showing of a state with {doc,list,snapshot}, list the list box whose children are the tracks' rows
// in order (new rows whenever the names change), and may add to a row (Oddballz: a tick box before the name). A press
// on what it adds is its own: the list takes only a press on a row itself.
export function createBrowserMusicBoxJukebox({container,runtime,sound,i18n,storage=null,titleKey='jukebox.title',extras=null,rows=null}){
 const doc=container.ownerDocument,view=doc.defaultView,{t}=i18n,store=storage??(()=>{try{return view.localStorage??null;}catch{return null;}})();let repeat='all',active=null,volumeRevision=0,volumePending=null,volumeWriting=false,lastVolume=null;
 async function volumeDrain(){
  if(volumeWriting)return;volumeWriting=true;
  try{while(volumePending!==null){const value=volumePending,revision=volumeRevision;volumePending=null;
   try{const next=await sound().apply({musicVolume:value});if(active&&revision===volumeRevision){active.volume.value=String(next.musicVolume);active.output.textContent=t('soundOptions.percent',{value:next.musicVolume});}}
   catch(error){if(active&&revision===volumeRevision)active.error.textContent=String(error?.message??error);}
  }}finally{volumeWriting=false;}
 }
 function close(){const p=active;if(!p)return;active=null;view.clearTimeout(p.timer);p.cleanup?.();p.overlay.remove();if(p.previous?.isConnected)p.previous.focus();}
 function open(initial){
  close();try{repeat=jukeboxRepeatMode(store?.getItem(BROWSER_JUKEBOX_REPEAT_KEY));}catch{repeat='all';}const overlay=doc.createElement('div'),previous=doc.activeElement,{dialog,body}=classicPortPanel(doc,t(titleKey),close,t('dialog.closeWindow'));style(doc);
  overlay.dataset.jukebox='';Object.assign(overlay.style,{position:'absolute',inset:'0',zIndex:'10000',display:'flex',alignItems:'center',justifyContent:'center',padding:'12px',boxSizing:'border-box'});
  dialog.setAttribute('role','dialog');dialog.setAttribute('aria-label',t(titleKey));dialog.setAttribute('aria-modal','true');dialog.tabIndex=-1;
  const label=doc.createElement('div'),frame=doc.createElement('div'),list=doc.createElement('div'),status=doc.createElement('p'),error=doc.createElement('p'),buttons=doc.createElement('div'),volumeLabel=doc.createElement('label'),volumeText=doc.createElement('span'),volume=doc.createElement('input'),output=doc.createElement('output'),footer=doc.createElement('div');
  label.textContent=t('jukebox.tracks');label.style.marginBottom='3px';frame.className='nd-sunken';Object.assign(frame.style,{padding:'2px',background:'#fff'});
  list.className='nd-list nd-scroll';list.tabIndex=0;list.setAttribute('role','listbox');list.setAttribute('aria-label',t('jukebox.tracks'));frame.append(list);label.addEventListener('click',()=>list.focus());
  buttons.style.cssText='display:flex;flex-wrap:wrap;align-items:center;gap:4px;margin-top:7px';volume.type='range';volume.min=0;volume.max=100;volume.step=1;volume.setAttribute('aria-label',t('soundOptions.channel.music'));volumeText.textContent=t('soundOptions.channel.music');Object.assign(volumeLabel.style,{display:'flex',alignItems:'center',gap:'6px',flexWrap:'wrap',marginTop:'10px'});Object.assign(volume.style,{flex:'1 1 120px',minWidth:'80px',maxWidth:'240px'});Object.assign(output.style,{minWidth:'40px',fontVariantNumeric:'tabular-nums'});volumeLabel.append(volumeText,volume,output);
  status.setAttribute('role','status');error.setAttribute('role','alert');Object.assign(status.style,{flex:'1 1 auto',margin:'0'});Object.assign(error.style,{margin:'6px 0 0',color:'#a00000',whiteSpace:'pre-wrap'});Object.assign(footer.style,{display:'flex',alignItems:'center',gap:'6px',marginTop:'10px'});
  const own=extras?doc.createElement('div'):null;if(own){own.dataset.jukeboxExtras='';own.style.marginTop='10px';extras({doc,node:own,button:text=>classicPushButton(doc,text),close});}
  body.append(label,frame,buttons,volumeLabel,...(own?[own]:[]),error,footer);overlay.append(dialog);container.append(overlay);
  const p={overlay,dialog,previous,session:initial.session,timer:null,busy:false,pending:null,revision:0,shown:-1,toggle:null,sync:false,state:initial,volume,output,error};active=p;
  // Phone widths: the whole visible window, as the other port panels; otherwise the visible part of the game.
  const fit=()=>{const row=list.children[0]?.offsetHeight,available=overlay.clientHeight-2*parseFloat(overlay.style.padding);if(!(row>0)||!(available>0))return;const chrome=dialog.offsetHeight-body.clientHeight+body.scrollHeight-list.offsetHeight,height=jukeboxListRows(available-chrome,row)*row+'px';if(list.style.height!==height){list.style.height=height;reveal(p.shown);}};
  const position=()=>{if(active!==p)return;const narrow=view.innerWidth<NARROW,r=container.getBoundingClientRect?.();if(!r&&!narrow)return;
   const left=narrow?0:Math.max(0,r.left),top=narrow?0:Math.max(0,r.top),right=narrow?view.innerWidth:Math.min(view.innerWidth,r.right),bottom=narrow?view.innerHeight:Math.min(view.innerHeight,r.bottom);
   Object.assign(overlay.style,{position:'fixed',inset:'auto',left:left+'px',top:top+'px',width:Math.max(0,right-left)+'px',height:Math.max(0,bottom-top)+'px',padding:narrow?'8px':'12px'});fit();};
  // The page refits the game after the window's resize event, so the game's box is observed too.
  const observer=typeof view.ResizeObserver==='function'?new view.ResizeObserver(position):null;observer?.observe(container);
  view.addEventListener?.('resize',position);view.addEventListener?.('scroll',position,true);p.cleanup=()=>{observer?.disconnect();view.removeEventListener?.('resize',position);view.removeEventListener?.('scroll',position,true);};
  Object.assign(body.style,{minHeight:'0',overflow:'auto'});
  const allowed=action=>jukeboxAllowed(action,p.state.state);
  // The Play/Pause toggle shows what a press does: Pause while a song plays, otherwise Play.
  // The status tells a box that plays without its song (the original's Play Sound Effects option is
  // off, which stops the song: RunUpdate 10001d0e) from one that is heard.
  const face=(button,name,text)=>{button.innerHTML=icon(name);button.setAttribute('aria-label',text);button.title=text;};
  const toggleShows=()=>{const action=p.state.state==='playing'?'pause':'play';if(p.toggle.dataset.jukeboxControl!==action){p.toggle.dataset.jukeboxControl=action;face(p.toggle,action,t('jukebox.'+action));}};
  const mark=index=>{for(const [i,row] of [...list.children].entries())row.setAttribute('aria-selected',String(i===index));const row=list.children[index];if(row)list.setAttribute('aria-activedescendant',row.id);};
  const reveal=index=>{const row=list.children[index];if(!row||!(row.offsetHeight>0))return;const top=row.offsetTop,bottom=top+row.offsetHeight;if(top<list.scrollTop)list.scrollTop=top;else if(bottom>list.scrollTop+list.clientHeight)list.scrollTop=bottom-list.clientHeight;};
  function paint(snapshot){if(active!==p)return;if(!snapshot.available){close();return;}p.state=snapshot;
   const names=snapshot.tracks;if(names.join('\0')!==p.names){p.names=names.join('\0');p.shown=-1;list.replaceChildren(...names.map((name,index)=>{const row=doc.createElement('div');row.id='jukebox-track-'+index;row.setAttribute('role','option');row.textContent=name;return row;}));}
   rows?.({doc,list,snapshot});
   if(snapshot.index!==p.shown){p.shown=snapshot.index;mark(snapshot.index);reveal(snapshot.index);}status.textContent=t(snapshot.state==='playing'&&snapshot.audible===false?'jukebox.silent':'jukebox.'+snapshot.state);toggleShows();
  }
  // One command at a time; a newer request replaces a waiting one and is dropped if the state no longer allows it.
  // The Repeat choice waits separately, so a track choice cannot replace it.
  async function drain(){if(p.busy)return;p.busy=true;p.revision++;error.textContent='';dialog.setAttribute('aria-busy','true');
   try{while(active===p&&(p.sync||p.pending)){let action='repeat',index=JUKEBOX_REPEAT.indexOf(repeat);if(p.sync)p.sync=false;else{({action,index}=p.pending);p.pending=null;if(!allowed(action))continue;}const next=await runtime().command(p.session,action,index);p.revision++;if(active===p&&(!(p.pending||p.sync)||!next.available))paint(next);}}
   catch(e){p.pending=null;if(active===p)error.textContent=String(e?.message??e);}
   finally{p.busy=false;if(active===p)dialog.setAttribute('aria-busy','false');}
  }
  const command=(action,index)=>{if(active!==p||!allowed(action))return;if(action==='repeat')p.sync=true;else p.pending={action,index};void drain();};
  const choose=index=>{if(index===p.shown||index<0||index>=list.children.length)return;p.shown=index;mark(index);reveal(index);command('select',index);};
  const iconButton=(name,action,text=t('jukebox.'+name))=>{const button=classicPushButton(doc,'');Object.assign(button.style,{width:'',height:'',minWidth:'',padding:''});button.dataset.jukeboxControl=name;face(button,name,text);button.addEventListener('click',action);buttons.append(button);return button;};
  iconButton('previous',()=>command('previous'));p.toggle=iconButton('play',()=>command(p.state.state==='playing'?'pause':'play'));iconButton('next',()=>command('next'));
  // Repeat cycles all, one, off as players do; its name and look say the mode (lit, lit with a 1 badge, unlit).
  const repeatShows=()=>{repeater.dataset.jukeboxRepeat=repeat;face(repeater,'repeat',t('jukebox.repeat.'+repeat));};
  const repeater=iconButton('repeat',()=>{repeat=NEXT_REPEAT[repeat];try{store?.setItem(BROWSER_JUKEBOX_REPEAT_KEY,repeat);}catch{}repeatShows();command('repeat');},t('jukebox.repeat.'+repeat));repeater.style.marginLeft='8px';repeatShows();
  const done=classicPushButton(doc,t('jukebox.close'));done.addEventListener('click',close);footer.append(status,done);
  list.addEventListener('click',e=>choose([...list.children].indexOf(e.target)));
  list.addEventListener('dblclick',e=>{if([...list.children].includes(e.target))command('play');});
  list.addEventListener('keydown',e=>{if(e.ctrlKey||e.altKey||e.metaKey)return;const row=list.children[0]?.offsetHeight,page=row>0?Math.round(list.clientHeight/row):8,next=jukeboxListKey(e.key,{index:p.shown,count:list.children.length,page,names:p.state.tracks});if(next===null)return;e.preventDefault();choose(next);});
  const setVolume=value=>{volumeRevision++;volumePending=value;lastVolume=value;output.textContent=t('soundOptions.percent',{value});void volumeDrain();};
  volume.addEventListener('input',()=>setVolume(Number(volume.value)));
  // The wheel moves the trackbar as in Sound Options (browser-trackbar-wheel.js).
  const wheel={wheel:0};volume.addEventListener('wheel',e=>{e.preventDefault();const value=Math.max(0,Math.min(100,Number(volume.value)+trackbarWheelLines(wheel,browserWheelDelta(e))));if(String(value)===volume.value)return;volume.value=String(value);setVolume(value);},{passive:false});
  for(const type of ['pointerdown','pointerup','pointermove','click','dblclick','wheel','keyup'])overlay.addEventListener(type,e=>e.stopPropagation());
  // A press beside the window keeps the focus (and so Escape and Tab) inside it.
  overlay.addEventListener('mousedown',e=>{if(e.target===overlay)e.preventDefault();});
  overlay.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();close();}else if(e.key==='Tab'){const items=[...dialog.querySelectorAll('[role=listbox],button,input,select')].filter(n=>!n.disabled&&n.tabIndex!==-1),index=items.indexOf(doc.activeElement);if(items.length){e.preventDefault();items[index<0?(e.shiftKey?items.length-1:0):(index+(e.shiftKey?-1:1)+items.length)%items.length].focus();}}});
  async function poll(){if(active!==p)return;const revision=p.revision;
   try{const snapshot=await runtime().snapshot(p.session);if(active===p&&!p.busy&&revision===p.revision)paint(snapshot);}
   catch(e){if(active===p&&!p.busy&&revision===p.revision)error.textContent=String(e?.message??e);}
   if(active===p)p.timer=view.setTimeout(poll,250);
  }
  paint(initial);position();list.focus();command('repeat');const initialVolumeRevision=volumeRevision;
  if(volumeWriting||volumePending!==null){volume.value=String(lastVolume);output.textContent=t('soundOptions.percent',{value:lastVolume});}
  else void Promise.resolve(sound().snapshot()).then(value=>{if(active!==p||volumeRevision!==initialVolumeRevision)return;volume.value=String(value.musicVolume);output.textContent=t('soundOptions.percent',{value:value.musicVolume});},e=>{if(active===p)error.textContent=String(e?.message??e);});p.timer=view.setTimeout(poll,250);
 }
 return Object.freeze({open,close,dispose:close,isOpen:()=>active!==null});
}
