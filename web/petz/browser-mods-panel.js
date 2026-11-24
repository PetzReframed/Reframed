// Options > Mods... (port addition, command 61205, petz/interface/mods.md): a classic window inside the game area with three
// views. Browse lists the deployment's catalog with a search box and a category list; Installed lists what this
// browser holds, with Enable, Disable, Remove and the import of a package file; Updates asks the catalog, when the
// player presses the button, whether a newer version of an installed catalog mod exists. Details of the chosen
// mod sit below the list; an install first shows what it downloads and enables. Progress, errors (with a stable
// code and a report that can be copied) and confirmations stay in this window. Nothing here changes the running
// game: a change is used by the next start, which Restart Now performs after the game's own save and close.
// Pack and catalog text is untrusted: it is only ever set as text, and a preview is a checked PNG shown by an <img>.
// Drawn as the other port panels (browser-classic-dialog-style.js); the phone layout reflows it through
// data-browser-options (browser-mobile-layout.js).
import {classicPortPanel,classicPushButton} from '../shared/browser-classic-dialog-style.js';
import {BROWSER_GAME_TOP} from '../shared/browser-game-area.js';
import {createBrowserI18n} from '../shared/browser-i18n.js';
export const BROWSER_MOD_CATEGORIES=Object.freeze(['breeds','toyz','playscenes','skins','music','clothes','textures','sounds','hosts','translations','themes','other']);
// Which sentence explains a stable code. The code itself is always shown beside it.
const MESSAGES=Object.freeze({hash:['archive-hash','manifest-hash','file-hash','catalog-mismatch','catalog-changed'],
 roomName:['path-collision'],roomInventory:['room-inventory'],breedInventory:['breed-inventory'],savedBreed:['saved-breed-in-use'],
 unsupported:['unsupported-type','unsupported-capability','unsupported-override','unsupported-behavior','engine-mismatch','not-installable','yanked','incomplete-record'],
 large:['too-large','download-size','archive-size','file-size','expanded-size','decoded-size','file-count','type-count','manifest-size'],quota:['store-quota','browser-quota'],network:['network','http-status','timeout','origin-not-allowed'],archiveTimeout:['archive-timeout'],rate:['rate-limited'],
 catalog:['catalog-index','catalog-record','catalog-source','unknown-project','unknown-release'],conflict:['conflict','version-conflict'],dependency:['missing-dependency','dependency-unavailable','dependency-cycle','dependency-depth','dependency-failed','missing-pack'],required:['required-by'],inUse:['in-use'],running:['in-use-running','retained'],enabled:['enabled'],
 planChanged:['plan-changed'],changed:['revision-conflict'],cancelled:['cancelled'],installed:['already-installed'],importOff:['local-import-disabled'],store:['store','store-unavailable','stored-summary','busy','no-previous'],
 invalid:['archive','manifest-json','manifest-schema','duplicate-path','unsafe-path','file-extension','type-not-in-categories','target-namespace','duplicate-target','metadata-target','missing-file','no-content','notice-not-listed','preview-not-listed','declared-size','nested-archive','lfs-pointer','invalid-skin','invalid-music','invalid-breed','invalid-playscene','invalid-preview','invalid-notice']});
export function browserModErrorMessage(error,t){
 const code=typeof error?.code==='string'?error.code:'unexpected',kind=Object.keys(MESSAGES).find(key=>MESSAGES[key].includes(code))??'other',detail=String(error?.detail??'').slice(0,120);
 return detail?t('mods.error.detail',{message:t('mods.error.'+kind),code,detail}):t('mods.error',{message:t('mods.error.'+kind),code});
}
// service: the installer (browser-mod-service.js) or a promise of it. boot: the page's start record
// (browser-mod-boot.js). references(): saved paths that may name pack files. restart(): save, close, start again.
export function createBrowserModsPanel({container,service,boot,references=()=>[],restart=null,report=null,i18n=createBrowserI18n(),onError=()=>{}}={}){
 if(!container?.ownerDocument||!service||!boot)throw TypeError('Mods panel requires a DOM container, the installer and the start record.');
 const {t}=i18n,doc=container.ownerDocument,view=doc.defaultView;let active=null,openRequest=0;
 const node=(tag,text)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
 const megabytes=n=>(Math.max(0,n)/1048576).toFixed(1);
 function close(){openRequest++;const p=active;if(!p)return true;active=null;p.abort?.abort();p.updateReview?.controller.abort();p.unsubscribe();if(p.previewUrl)view.URL.revokeObjectURL(p.previewUrl);p.overlay.remove();if(p.previous?.isConnected)p.previous.focus();return true;}
 async function open(){
  close();
  const request=openRequest,mods=await service;
  if(request!==openRequest)return;
  const previous=doc.activeElement,overlay=node('div'),{dialog,body}=classicPortPanel(doc,t('mods.title'),close,t('dialog.closeWindow'));
  overlay.dataset.browserOptions='mods';dialog.style.width='560px';
  Object.assign(overlay.style,{position:'absolute',inset:`${BROWSER_GAME_TOP}px 0 0`,zIndex:'10000',display:'flex',alignItems:'center',justifyContent:'center',padding:'12px',boxSizing:'border-box',background:'transparent'});
  dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-label',t('mods.title'));dialog.tabIndex=-1;
  const p={overlay,dialog,previous,busy:false,abort:null,previewUrl:null,view:'browse',state:null,catalog:null,updates:null,selected:{browse:null,installed:null},updateReview:null,details:null,plan:null,unsubscribe:()=>{}};
  for(const type of ['pointerdown','pointerup','pointermove','click','wheel','keyup'])overlay.addEventListener(type,e=>e.stopPropagation());
  overlay.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();close();return;}if(e.key==='Tab'){const elements=[...dialog.querySelectorAll('button,input,select,textarea,[tabindex="0"]')].filter(x=>!x.disabled&&!x.hidden&&x.tabIndex!==-1&&x.offsetParent!==null);if(!elements.length){e.preventDefault();dialog.focus();return;}const first=elements[0],last=elements.at(-1);if(e.shiftKey&&(doc.activeElement===first||doc.activeElement===dialog)){e.preventDefault();last.focus();}else if(!e.shiftKey&&(doc.activeElement===last||doc.activeElement===dialog)){e.preventDefault();first.focus();}}});
  const alive=()=>active===p,controls=[];
  const button=(label,action,allowed=()=>true)=>{const b=classicPushButton(doc,label);controls.push({element:b,allowed});b.addEventListener('click',()=>{if(!b.disabled&&alive())void action();});return b;};
  const row=(...children)=>{const r=node('div');Object.assign(r.style,{display:'flex',flexWrap:'wrap',alignItems:'center',gap:'6px',margin:'6px 0'});r.append(...children);return r;};
  // Tabs: Left and Right move between them, as in a classic tab control.
  const tabs=node('div'),TABS=['browse','installed','updates'];tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label',t('mods.tabs'));Object.assign(tabs.style,{display:'flex',gap:'2px',marginBottom:'6px'});
  const tabButtons=Object.fromEntries(TABS.map(name=>{const b=classicPushButton(doc,t('mods.tab.'+name));b.setAttribute('role','tab');b.dataset.modsTab=name;b.addEventListener('click',()=>show(name));b.addEventListener('keydown',e=>{const step=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;if(!step)return;e.preventDefault();const next=TABS[(TABS.indexOf(name)+step+TABS.length)%TABS.length];show(next);tabButtons[next].focus();});tabs.append(b);return[name,b];}));
  const banner=node('div'),bannerText=node('span');banner.dataset.modsBanner='true';banner.setAttribute('role','status');Object.assign(banner.style,{display:'none',flexWrap:'wrap',alignItems:'center',gap:'6px',margin:'0 0 6px',padding:'4px 6px',background:'#ffffe1',border:'1px solid #000'});
  const restartButton=button(t('mods.action.restart'),()=>restart(),()=>typeof restart==='function'),rollbackButton=button(t('mods.action.rollback'),()=>change('rollback',null,async()=>mods.rollback({references:await references()}),()=>{boot.retry();return t('mods.done.rollback');}),()=>p.state?.previous!=null),retryButton=button(t('mods.action.retry'),async()=>{boot.retry();message(t('mods.done.retry'));render();});
  banner.append(bannerText,restartButton,rollbackButton,retryButton);
  // Filters of the Browse view.
  const search=node('input'),category=node('select'),refresh=button(t('mods.refresh'),()=>loadCatalog(true));search.type='search';search.className='nd-edit nd-sunken';search.setAttribute('aria-label',t('mods.search'));search.placeholder=t('mods.search');search.maxLength=80;Object.assign(search.style,{flex:'1 1 120px',height:'21px',minWidth:'0'});
  category.className='nd-combo';category.setAttribute('aria-label',t('mods.category'));for(const value of ['',...BROWSER_MOD_CATEGORIES]){const option=node('option',value?t('mods.category.'+value):t('mods.category.all'));option.value=value;category.append(option);}
  search.addEventListener('input',()=>render());category.addEventListener('change',()=>render());controls.push({element:search,allowed:()=>true},{element:category,allowed:()=>true});
  const filters=row(search,category,refresh);
  const fileInput=node('input');fileInput.type='file';fileInput.accept='.petzmod';fileInput.hidden=true;fileInput.setAttribute('aria-label',t('mods.import.label'));
  const importButton=button(t('mods.import'),async()=>fileInput.click(),()=>p.state?.localImport===true),importRow=row(importButton,fileInput);
  fileInput.addEventListener('change',()=>{const file=fileInput.files?.[0];fileInput.value='';if(file&&alive())void change('import',null,async()=>{progress(t('mods.progress.import'));return mods.importLocal(file,{signal:p.abort.signal});},result=>{p.selected.installed=result.key;return result.enabled?t('mods.done.imported',{pack:result.key}):t('mods.done.importedOnly',{pack:result.key,code:result.reason});});});
  const checkButton=button(t('mods.action.check'),()=>checkUpdates(),()=>p.state?.catalog===true),updatesRow=row(checkButton,node('span',t('mods.updates.intro')));
  // The list: a list box whose rows are buttons (Up, Down, Home and End move the choice).
  const list=node('div'),note=node('p');list.className='nd-list nd-sunken nd-scroll';list.setAttribute('role','listbox');list.dataset.modsList='true';Object.assign(list.style,{height:'132px',overflowY:'auto',display:'flex',flexDirection:'column'});note.setAttribute('role','status');Object.assign(note.style,{margin:'4px 0'});
  list.addEventListener('keydown',e=>{const rows=[...list.querySelectorAll('[role=option]')],at=rows.indexOf(doc.activeElement);if(!rows.length)return;const to=e.key==='ArrowDown'?Math.min(rows.length-1,at+1):e.key==='ArrowUp'?Math.max(0,at-1):e.key==='Home'?0:e.key==='End'?rows.length-1:-1;if(to<0)return;e.preventDefault();rows[to].focus();rows[to].click();});
  const details=node('fieldset'),legend=node('legend',t('mods.details')),preview=node('img'),facts=node('div'),actions=row();details.dataset.modsDetails='true';Object.assign(details.style,{marginTop:'6px'});Object.assign(preview.style,{float:'right',maxWidth:'96px',maxHeight:'96px',margin:'0 0 4px 8px',imageRendering:'pixelated'});preview.hidden=true;preview.alt='';Object.assign(facts.style,{overflowWrap:'anywhere',whiteSpace:'pre-wrap'});
  details.append(legend,preview,facts,actions);
  const progressRow=node('div'),meter=node('meter'),progressText=node('span'),cancel=classicPushButton(doc,t('mods.action.cancel'));progressRow.dataset.modsProgress='true';progressRow.setAttribute('role','status');progressRow.setAttribute('aria-live','polite');Object.assign(progressRow.style,{display:'none',flexWrap:'wrap',alignItems:'center',gap:'6px',margin:'6px 0'});meter.min=0;meter.max=1;meter.value=0;meter.setAttribute('aria-label',t('mods.progress'));meter.style.width='120px';cancel.addEventListener('click',()=>p.abort?.abort());progressRow.append(meter,progressText,cancel);
  const status=node('p'),error=node('p'),reportText=node('textarea'),copy=button(t('mods.action.copy'),()=>copyReport(),()=>reportText.value!=='');status.setAttribute('role','status');status.dataset.modsStatus='true';error.setAttribute('role','alert');error.dataset.modsError='true';Object.assign(error.style,{color:'#a00000',whiteSpace:'pre-wrap',margin:'4px 0'});
  reportText.readOnly=true;reportText.hidden=true;reportText.className='nd-edit nd-sunken nd-scroll';reportText.setAttribute('aria-label',t('mods.report'));Object.assign(reportText.style,{boxSizing:'border-box',width:'100%',height:'74px',font:'11px monospace'});copy.hidden=true;
  const footer=node('div'),closeButton=classicPushButton(doc,t('mods.action.close'));Object.assign(footer.style,{display:'flex',justifyContent:'flex-end',gap:'6px',marginTop:'10px'});closeButton.addEventListener('click',close);footer.append(closeButton);
  body.append(tabs,banner,filters,importRow,updatesRow,list,note,details,progressRow,status,error,reportText,row(copy),footer);
  // A button that was pressed may be gone or disabled afterwards: the keyboard (Escape, Tab) stays in the window.
  function enable(){for(const {element,allowed}of controls)element.disabled=p.busy||!allowed();dialog.setAttribute('aria-busy',String(p.busy));const focused=doc.activeElement;if(alive()&&(!focused||focused===doc.body||!focused.isConnected||focused.disabled&&dialog.contains(focused)))dialog.focus();}
  function message(text){status.textContent=text;}
  function fail(reason,context={}){
   if(!alive())return;error.textContent=browserModErrorMessage(reason,t);reportText.value=typeof report==='function'?report(reason,{...context,engineVersion:p.state?.engineVersion??''}):'';reportText.hidden=copy.hidden=reportText.value==='';enable();
   if(typeof reason?.code!=='string')try{onError(reason);}catch{}
  }
  function clearError(){error.textContent='';reportText.value='';reportText.hidden=copy.hidden=true;}
  async function copyReport(){try{if(typeof view.navigator.clipboard?.writeText!=='function')throw Error('Clipboard unavailable');await view.navigator.clipboard.writeText(reportText.value);if(alive())message(t('mods.copied'));}catch{if(!alive())return;reportText.focus();reportText.select();message(t('mods.copyManual'));}}
  function progress(text,loaded=null,total=null){progressRow.style.display='flex';progressText.textContent=text;const known=typeof loaded==='number'&&total>0;meter.hidden=!known;if(known){meter.max=total;meter.value=Math.min(loaded,total);}}
  // One operation at a time. It can be cancelled; whatever happens, the lists are read again afterwards.
  async function run(action,key,work,done){
   if(!alive()||p.busy)return;p.busy=true;p.abort=new view.AbortController();clearError();message('');progress(t('mods.progress.working'));enable();let text='';
   try{const result=await work();text=done?await done(result)??'':'';}
   catch(reason){if(alive())fail(reason,{action,key:key??''});}
   finally{if(alive()){p.busy=false;p.abort=null;progressRow.style.display='none';try{await loadState();}catch(reason){fail(reason,{action:'state'});}if(text)message(text);render();}}
  }
  const change=(action,key,work,done)=>run(action,key,work,done);
  async function loadState(){const state=await mods.state();if(!alive())return;p.state=state;boot.setActive(state.generation,state.active.length);}
  let catalogRequest=0;
  async function loadCatalog(refreshed=false){
   if(!alive()||!p.state?.catalog){p.catalog={configured:false,projects:[]};render();return;}
   const request=++catalogRequest;
   note.textContent=t('mods.browse.loading');
   try{const catalog=await mods.browse({refresh:refreshed});if(!alive()||request!==catalogRequest)return;p.catalog=catalog;p.details=null;clearError();}
   catch(reason){if(!alive()||request!==catalogRequest)return;p.catalog={configured:true,projects:[],failed:true};p.details=null;fail(reason,{action:'browse'});}
   render();
  }
  function clearUpdateReview(){
   p.updateReview?.controller.abort();
   p.updateReview=null;
  }
  async function selectUpdate(release){
   if(p.busy)return;
   clearUpdateReview();clearError();
   const review={release,controller:new view.AbortController(),plan:null};
   p.updateReview=review;render();
   try{
    const planned=await mods.plan(release.id,release.latest,{signal:review.controller.signal});
    if(alive()&&p.updateReview===review){review.plan=planned;render();}
   }catch(reason){
    if(!alive()||p.updateReview!==review)return;
    clearUpdateReview();fail(reason,{action:'plan',key:release.id+'@'+release.latest});render();
   }
  }
  async function checkUpdates(){clearUpdateReview();await run('updates',null,()=>mods.checkUpdates({signal:p.abort.signal}),result=>{p.updates=result;});}
  // The state words of the Installed view (petz/interface/mods.md, "Menu behavior").
  function stateOf(pack){
   const started=boot.report,mounted=started?.mounted?.some(m=>m.key===pack.key)===true,failed=started?.failed?.some(f=>f.key===pack.key)===true;
   if(pack.enabled)return failed?'failed':mounted?'enabled':'pending';
   return mounted?'pending':pack.missing.length?'missing':'downloaded';
  }
  const pending=()=>{if(!p.state)return false;const started=new Set([...(boot.report?.mounted??[]),...(boot.report?.failed??[])].map(x=>x.key)),now=new Set(p.state.active);return started.size!==now.size||[...now].some(key=>!started.has(key));};
  function show(name){
   if(p.view==='installed'&&name!=='installed'){p.details=null;setPreview(null);}
   if(p.view==='browse'&&name!=='browse'){catalogRequest++;if(p.details?.loading)p.details=null;}
   if(p.view==='updates'&&name!=='updates')clearUpdateReview();
   p.view=name;p.plan=null;p.engineRecovery=null;render();if(name==='browse'&&!p.catalog)void loadCatalog();
  }
  function option(key,label,selected,choose){const b=node('button',label);b.type='button';b.setAttribute('role','option');b.setAttribute('aria-selected',String(selected));b.dataset.modsRow=key;b.tabIndex=selected?0:-1;Object.assign(b.style,{flex:'none',font:'inherit',letterSpacing:'inherit',textAlign:'left',border:'0',borderRadius:'0',margin:'0',padding:'1px 3px',minHeight:'15px',background:selected?'#0a246a':'#fff',color:selected?'#fff':'#000',cursor:'default',whiteSpace:'pre-wrap',overflowWrap:'anywhere'});b.addEventListener('click',()=>{if(alive())choose();});return b;}
  function fact(text){const line=node('div',text);facts.append(line);return line;}
  function setPreview(bytes,name){if(p.previewUrl){view.URL.revokeObjectURL(p.previewUrl);p.previewUrl=null;}if(!bytes){preview.hidden=true;preview.removeAttribute('src');return;}p.previewUrl=view.URL.createObjectURL(new view.Blob([bytes],{type:'image/png'}));preview.src=p.previewUrl;preview.alt=t('mods.details.preview',{name});preview.hidden=false;}
  const names=keys=>i18n.list(keys);
  function contents(rows){const counts={};for(const c of rows)counts[c.type]=(counts[c.type]??0)+1;return i18n.list(Object.entries(counts).map(([type,count])=>type==='music'||type==='skins'||type==='playscenes'||type==='breeds'?t('mods.content.'+type,{count}):count+' '+type));}
  function renderInstalledDetails(pack){
   fact(pack.name).style.fontWeight='700';fact(t('mods.details.version',{version:pack.version}));fact(t('mods.details.state',{state:t('mods.state.'+stateOf(pack))}));fact(t('mods.details.by',{authors:names(pack.authors)}));fact(t('mods.details.license',{license:pack.license}));fact(t('mods.details.categories',{categories:names(pack.categories.map(c=>t('mods.category.'+c)))}));fact(t('mods.details.contents',{contents:contents(pack.content)}));
   if(pack.dependencies.length)fact(t('mods.details.dependencies',{packs:names(pack.dependencies.map(d=>d.id+'@'+d.version))}));if(pack.conflicts.length)fact(t('mods.details.conflicts',{packs:names(pack.conflicts)}));
   fact(t('mods.details.size',{size:megabytes(pack.storedBytes)}));fact(t(pack.source==='catalog'?'mods.details.catalog':'mods.details.local'));fact(pack.description);
   const started=boot.report?.failed?.find(f=>f.key===pack.key);if(started)fact(t('mods.error',{message:t('mods.state.failed'),code:started.code})).style.color='#a00000';
   const recovery=p.state.engineRecovery;
   if(recovery&&(recovery.incompatible.includes(pack.key)||recovery.dependents.includes(pack.key))){
    if(!p.engineRecovery)actions.append(button(t('mods.action.reviewIncompatible'),()=>{p.engineRecovery=recovery;render();}));
    else{
     const approved=p.engineRecovery;
     fact(t('mods.plan.incompatible',{packs:names(approved.incompatible)}));
     if(approved.dependents.length)fact(t('mods.plan.requiredBy',{packs:names(approved.dependents)}));
     actions.append(button(t('mods.action.disableListed'),()=>change('disable',pack.key,async()=>{
      p.engineRecovery=null;
      return mods.disableIncompatible(approved,{references:await references(),signal:p.abort.signal});
     },()=>t('mods.done.disabledListed'))),button(t('mods.action.cancel'),()=>{p.engineRecovery=null;render();}));
    }
   }
   else if(pack.enabled)actions.append(button(t('mods.action.disable'),()=>change('disable',pack.key,async()=>mods.disable(pack.key,{references:await references()}),()=>t('mods.done.disabled',{pack:pack.key}))));
   else{actions.append(button(t('mods.action.enable'),()=>change('enable',pack.key,async()=>mods.enable(pack.key,{references:await references()}),()=>t('mods.done.enabled',{pack:pack.key})),()=>pack.missing.length===0));
    actions.append(button(t('mods.action.remove'),()=>change('remove',pack.key,async()=>mods.remove(pack.key,{references:await references()}),()=>{p.selected.installed=null;return t('mods.done.removed',{pack:pack.key});})));}
   if(pack.preview&&p.details?.key!==pack.key){
    setPreview(null);
    const request=p.details={key:pack.key};
    void Promise.resolve(mods.preview(pack.key)).then(bytes=>{if(alive()&&p.details===request)setPreview(bytes,pack.name);},()=>{});
   }
   else if(!pack.preview){p.details=null;setPreview(null);}
  }
  function install(id,version,approvedPlan){
   const updating=p.view==='updates',key=id+'@'+version;
   p.plan=null;
   if(updating)clearUpdateReview();
   return run(updating?'update':'install',key,async()=>mods.install(id,version,{approvedPlan,signal:p.abort.signal,references:await references(),onProgress:v=>{if(!alive())return;if(v.stage==='download')progress(t('mods.progress.download',{pack:v.key,loaded:megabytes(v.loaded),total:megabytes(v.total)}),v.loaded,v.total);else progress(t('mods.progress.'+(v.stage==='verify'?'verify':'activate'),v.stage==='verify'?{pack:v.key}:{}));}}),()=>{p.plan=null;p.details=null;if(updating)p.updates=null;return t('mods.done.installed',{pack:key});});
  }
  async function plan(id,version){await run('plan',id+'@'+version,async()=>{progress(t('mods.plan.planning'));return mods.plan(id,version,{signal:p.abort.signal});},result=>{p.plan=result;});}
  function renderPlan(planned){
   const packs=names(planned.packs.map(x=>x.name===x.key?x.key:x.name+' ('+x.key+')'));
   const line=fact(planned.downloadBytes?t('mods.plan.download',{size:megabytes(planned.downloadBytes),packs}):t('mods.plan.noDownload',{packs}));
   line.dataset.modsPlan='true';line.style.fontWeight='700';
   if(planned.replaced.length)fact(t('mods.plan.replace',{packs:names(planned.replaced)}));
  }
  function renderCatalogDetails(id){
   const d=p.details;
   if(d?.id!==id){
    facts.append(node('div',t('mods.details.loading')));setPreview(null);
    if(d?.loading!==id){
     const request=p.details={loading:id};
     const current=()=>alive()&&p.details===request&&p.selected.browse===id;
     void Promise.resolve(mods.details(id)).then(value=>{
      if(current()){p.details={...value,version:value.releases[0]?.version??null};render();}
     },reason=>{if(current()){p.details=null;p.selected.browse=null;fail(reason,{action:'details',key:id});render();}});
    }
    return;
   }
   const release=d.releases.find(r=>r.version===d.version)??null;setPreview(null);
   fact(d.name).style.fontWeight='700';fact(t('mods.details.by',{authors:names(d.authors)}));fact(t('mods.details.license',{license:d.license}));fact(t('mods.details.categories',{categories:names(d.categories.map(c=>t('mods.category.'+c)))}));
   if(d.releases.length>1){const pick=node('select'),label=node('label',t('mods.details.versionLabel')+' ');pick.className='nd-combo';for(const r of d.releases){const o=node('option',r.version);o.value=r.version;pick.append(o);}pick.value=d.version;pick.addEventListener('change',()=>{d.version=pick.value;p.plan=null;render();});controls.push({element:pick,allowed:()=>true});label.append(pick);facts.append(label);}
   if(release){
    if(d.releases.length<=1)fact(t('mods.details.version',{version:release.version}));fact(t('mods.details.size',{size:megabytes(release.bytes)}));
    if(release.dependencies.length)fact(t('mods.details.dependencies',{packs:names(release.dependencies.map(x=>x.id+'@'+x.version))}));if(release.conflicts.length)fact(t('mods.details.conflicts',{packs:names(release.conflicts)}));
    if(release.changelog)fact(release.changelog);
    if(release.enabled)fact(t('mods.details.state',{state:t('mods.state.enabled')}));else if(release.installed)fact(t('mods.details.state',{state:t('mods.state.installed')}));
    if(!release.support.installable){const line=fact(t('mods.details.unsupported',{code:release.support.reason}));line.style.color='#a00000';line.dataset.modsUnsupported=release.support.reason;if(release.support.note)fact(release.support.note);}
   }
   fact(d.description);
   const planned=p.plan&&p.plan.root===id+'@'+d.version?p.plan:null;
   if(planned){
    renderPlan(planned);
    actions.append(button(t('mods.action.confirm'),()=>install(id,d.version,planned)),button(t('mods.action.cancel'),async()=>{p.plan=null;render();}));
   }else if(release&&release.support.installable&&!release.enabled)actions.append(button(t(release.installed?'mods.action.enable':'mods.action.install'),()=>plan(id,d.version)));
  }
  function render(){
   if(!alive())return;
   for(const name of TABS){const on=p.view===name;tabButtons[name].setAttribute('aria-selected',String(on));tabButtons[name].tabIndex=on?0:-1;tabButtons[name].classList.toggle('nd-default',on);}
   filters.style.display=p.view==='browse'?'flex':'none';importRow.style.display=p.view==='installed'&&p.state?.localImport?'flex':'none';updatesRow.style.display=p.view==='updates'?'flex':'none';
   const safe=boot.safeMode,changed=!safe&&pending();banner.style.display=safe||changed?'flex':'none';bannerText.textContent=safe?t('mods.safeMode'):t('mods.pending');restartButton.hidden=safe||typeof restart!=='function';rollbackButton.hidden=retryButton.hidden=!safe;
   // The controls of the previous details go; the fixed ones stay.
   for(let i=controls.length-1;i>=0;i--)if(actions.contains(controls[i].element)||facts.contains(controls[i].element))controls.splice(i,1);
   const focusList=list.contains(doc.activeElement);
   list.replaceChildren();facts.replaceChildren();actions.replaceChildren();list.setAttribute('aria-label',t('mods.list.'+p.view));note.textContent='';
   if(p.view==='browse'){
    const c=p.catalog,words=search.value.trim().toLowerCase().split(/\s+/).filter(Boolean),wanted=category.value;
    if(!c)note.textContent=t('mods.browse.loading');
    else if(!c.configured)note.textContent=t('mods.browse.unconfigured');
    else{
     const rows=c.projects.filter(x=>(!wanted||x.categories.includes(wanted))&&words.every(w=>(x.name+' '+x.id).toLowerCase().includes(w)));
     for(const x of rows){const installed=p.state?.packs.filter(s=>s.id===x.id)??[],state=installed.some(s=>s.enabled)?'enabled':installed.length?'installed':null;list.append(option(x.id,state?t('mods.row',{name:x.name,state:t('mods.state.'+state)}):t('mods.rowPlain',{name:x.name}),p.selected.browse===x.id,()=>{p.selected.browse=x.id;p.plan=null;render();}));}
     note.textContent=c.failed?'':c.stale?t('mods.browse.stale',{code:c.error??'network',date:new Date(c.fetchedAt).toLocaleDateString(i18n.locale)}):!c.projects.length?t('mods.browse.empty'):!rows.length?t('mods.browse.noMatch'):'';
     if(p.selected.browse&&rows.some(x=>x.id===p.selected.browse))renderCatalogDetails(p.selected.browse);else{facts.append(node('div',t('mods.details.none')));setPreview(null);}
    }
   }else if(p.view==='installed'){
    const packs=p.state?.packs??[];
    for(const pack of packs)list.append(option(pack.key,t('mods.row',{name:pack.name+' '+pack.version,state:t('mods.state.'+stateOf(pack))}),p.selected.installed===pack.key,()=>{p.selected.installed=pack.key;p.details=null;p.engineRecovery=null;render();}));
    if(!packs.length)note.textContent=t('mods.installed.empty');
    const chosen=packs.find(x=>x.key===p.selected.installed);if(chosen)renderInstalledDetails(chosen);else{p.details=null;facts.append(node('div',t('mods.details.none')));setPreview(null);}
   }else{
    setPreview(null);const u=p.updates;
    if(!p.state?.catalog)note.textContent=t('mods.updates.unconfigured');
    else if(u){
     for(const x of u.updates)list.append(option(x.id,t('mods.updates.row',{name:x.name,installed:x.installed,latest:x.latest,size:megabytes(x.bytes)}),p.updateReview?.release===x,()=>selectUpdate(x)));
     for(const n of u.notices)fact(t('mods.updates.notice.'+n.code,{pack:n.key}));
     if(!u.updates.length)note.textContent=t('mods.updates.none');
     const review=p.updateReview;
     if(review?.plan){
      renderPlan(review.plan);
      actions.append(button(t('mods.action.update'),()=>install(review.release.id,review.release.latest,review.plan)));
     }else if(review)fact(t('mods.plan.planning'));
    }
   }
   if(focusList)(list.querySelector('[aria-selected=true]')??list.querySelector('[role=option]'))?.focus();
   const first=list.querySelector('[role=option]');if(first&&!list.querySelector('[tabindex="0"]'))first.tabIndex=0;
   enable();
  }
  overlay.append(dialog);container.append(overlay);active=p;p.unsubscribe=boot.subscribe(()=>render());dialog.focus();render();
  try{await loadState();}catch(reason){fail(reason,{action:'state'});}
  if(!alive())return;
  // With nothing in a catalog to browse, the window opens on what is installed.
  if(!p.state?.catalog)p.view='installed';
  render();if(p.view==='browse')void loadCatalog();
 }
 return{open,close,get isOpen(){return active!==null;}};
}
