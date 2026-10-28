import {createUiAvailability} from './ui-availability.js';
import {openBrowserNativePetStorage} from './browser-native-pet-storage.js';
import {nativeUnixTime} from './browser-system-time.js';
import {loadNativeApplicationPayload} from './native-application-loader.js';
import {createBrowserFrameRateSetting} from './browser-frame-rate-setting.js';
import {browserImportPetKeys} from './browser-application-menu-platform.js';
import {createBrowserHelpViewer} from './browser-help-viewer.js';
// User activation creates/resumes audio before asynchronous resource preload.
// skipPregame launches on mount without activation, so audio resumes on the first pointer or key input.
// The Application runs in a dedicated worker when the page is cross-origin
// isolated; ?runtime=main, or a page without isolation, runs it on this thread.
// Run is centred over the game area until launch; loading progress (loader
// transport events, then startup phases) replaces it until the first update.
// File > Import From > Petz 5 Pet (.pet)... asks this page to pick the file.
// WinHelpA (Help > Help... and the dialogs' Help buttons) asks this page to show its help viewer.
export function mountNativeApplicationPage(root,{uiConfiguration={}}={}){
 const availability=createUiAvailability(uiConfiguration);
 const doc=root.ownerDocument,view=doc.defaultView;if(!doc||!view)throw Error('Game page requires a DOM owner.');
 const page=doc.createElement('main'),start=doc.createElement('button'),save=doc.createElement('button'),closeButton=doc.createElement('button'),fileInput=doc.createElement('input'),status=doc.createElement('p'),viewport=doc.createElement('div'),workspace=doc.createElement('div'),overlay=doc.createElement('div'),progress=doc.createElement('p');
 fileInput.type='file';fileInput.accept='.pet';fileInput.hidden=true;
 closeButton.type='button';closeButton.textContent='Close game';closeButton.hidden=true;
 save.type='button';save.textContent='Save pets';save.hidden=true;
 start.type='button';start.textContent='Run';progress.setAttribute('role','status');progress.setAttribute('aria-live','polite');progress.hidden=true;status.textContent='Development build. Gameplay is incomplete. Use Save pets to keep changes in this browser.';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 Object.assign(page.style,{maxWidth:'none',padding:'16px',margin:'0'});Object.assign(viewport.style,{overflow:'auto',width:'100%',position:'relative'});Object.assign(workspace.style,{position:'relative',width:'100%',minWidth:'1024px',height:'max(768px, calc(100vh - 150px))',background:'#285b60',overflow:'hidden'});workspace.setAttribute('aria-label','Petz game');
 Object.assign(overlay.style,{position:'absolute',inset:'0',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',padding:'16px',pointerEvents:'none',zIndex:'20'});
 Object.assign(start.style,{pointerEvents:'auto',font:'bold 20px Tahoma, sans-serif',padding:'12px 48px',cursor:'pointer'});
 Object.assign(progress.style,{margin:'0',padding:'8px 14px',maxWidth:'90%',background:'#000b',color:'#fff',font:'14px Tahoma, sans-serif',borderRadius:'4px',textAlign:'center'});
 overlay.append(start,progress);viewport.append(workspace,overlay);page.append(save,closeButton,fileInput,status,viewport);root.replaceChildren(page);
 let started=false;
 const helpViewer=createBrowserHelpViewer({container:workspace,load:async()=>{const r=await view.fetch('/api/native-help');if(!r.ok)throw Error(`HTTP ${r.status}`);return r.json();}});
 // Options > Frame Rate (port setting): the player's choice, else PETZ_FPS.
 const frameRate=createBrowserFrameRateSetting({storage:view.localStorage,defaultFps:uiConfiguration.fps??60});
 let phase='idle',application=null,error=null,audio=null,petStorage=null,storagePromise=null,saving=false,importing=false;
 function controls(){
  availability.apply(start,'toolbar.start',{hidden:phase!=='idle',disabled:phase!=='idle'||importing});
  availability.apply(save,'toolbar.save_pets',{hidden:!started,disabled:phase!=='playing'||saving||importing});
  availability.apply(closeButton,'toolbar.close_game',{hidden:!started,disabled:!['playing','stopped'].includes(phase)||saving||importing});
  overlay.style.display=start.hidden&&progress.hidden?'none':'flex';
 }
 // Startup phases sit at the bottom of the game area so the original splash
 // and Intro pages stay visible; resource loading is shown centred.
 function showProgress(text,bottom=false){progress.textContent=text;progress.hidden=false;overlay.style.justifyContent=bottom?'flex-end':'center';controls();}
 function hideProgress(){progress.hidden=true;controls();}
 const megabytes=n=>(n/1048576).toFixed(1),fileLabel=name=>({strings:'resource strings',bytes:'resource data'})[name]??name.replace(/[A-Z]/g,c=>' '+c.toLowerCase());
 function loaderProgress(event){
  if(phase!=='loading')return;if(event.stage==='prepare'){showProgress('Preparing game resources…');return;}
  const {files,bytes}=event,count=`${Math.min(files.done+1,files.count)}/${files.count}`;
  showProgress(event.stage==='verify'?`Verifying ${fileLabel(event.file)} (file ${count})…`:`Loading ${fileLabel(event.file)} (file ${count}) · ${megabytes(bytes.loaded)} of ${megabytes(bytes.total)} MB (${Math.floor(bytes.loaded*100/bytes.total)}%)`);
 }
 // The first update builds the scene the original chose; progress stays until it has run.
 function awaitFirstUpdate(){
  const first=application.snapshot(),tick=first?.tick;showProgress(first?.scene?`Building ${first.scene}…`:'Building the first scene…',true);
  const watch=()=>{const current=application.snapshot();if(phase!=='playing'||typeof tick!=='number'||current?.state==='failed'||current?.tick!==tick)hideProgress();else view.requestAnimationFrame(watch);};watch();
 }
 // On the main thread, let the progress text paint before a long synchronous step.
 const painted=()=>new Promise(resolve=>view.requestAnimationFrame(()=>view.setTimeout(resolve,0)));
 function requestImport(){if(browserImportPetKeys().every(availability.allowed)&&!importing&&!saving&&['idle','playing','stopped'].includes(phase))fileInput.click();}
 const storage=()=>storagePromise??=(openBrowserNativePetStorage().then(value=>petStorage=value));
 function failed(reason){error=reason;phase='failed';start.disabled=true;save.disabled=true;closeButton.disabled=true;progress.hidden=true;status.hidden=false;status.setAttribute('role','alert');status.textContent='The game could not continue. Reload this page to try again.';view.console.error(reason);controls();}
 async function launch(automatic=false){
  if(!availability.allowed('toolbar.start')||phase!=='idle'||importing)return;phase='loading';start.disabled=true;showProgress('Loading game files…');
  try{
   audio=new view.AudioContext();if(automatic===true){const resume=()=>{if(audio.state==='suspended')void audio.resume();};for(const type of ['pointerdown','keydown'])view.addEventListener(type,resume,{once:true,capture:true});}else await audio.resume();
   const owners={container:workspace,optionStorage:view.localStorage,audioContext:audio,frameRate,onCloseRequest:request=>closeGame(request),onFailure:failed,onImportRequest:requestImport,onHelpRequest:request=>void helpViewer.request(request),onProgress:loaderProgress,viewport:()=>({left:0,top:0,right:workspace.clientWidth,bottom:workspace.clientHeight})};
   const host=view.crossOriginIsolated===true&&new URLSearchParams(view.location?.search??'').get('runtime')!=='main'?await import('./browser-native-application-host.js'):null;
   if(host?.browserNativeApplicationWorkerAvailable(view)){await storage();application=await host.createBrowserNativeApplicationWorker({uiConfiguration,...owners});}
   else{const [{createBrowserNativeApplication},payload]=await Promise.all([import('./browser-native-application.js'),loadNativeApplicationPayload({onProgress:loaderProgress}),storage()]);
    loaderProgress({stage:'prepare'});await painted();application=await createBrowserNativeApplication({uiConfiguration,payload,petStorage,...owners});}
   phase='initializing';showProgress('Starting native application…',true);if(application.runtime!=='worker')await painted();if(await application.initialize()!==true)throw Error('Application initialization did not succeed.');
   application.start();phase='playing';started=true;save.hidden=false;closeButton.hidden=false;status.hidden=true;awaitFirstUpdate();
  }catch(reason){failed(reason);}
 }
 async function savePets(){
  if(!availability.allowed('toolbar.save_pets')||phase!=='playing'||saving)return;saving=true;save.disabled=true;controls();
  try{const result=await application.savePets();status.hidden=false;status.setAttribute('role','status');status.textContent=result.cancelled?`Saved ${result.saved} pets; the remaining save was cancelled.`:result.saved?`Saved ${result.saved} pet${result.saved===1?'':'s'} in this browser.`:'No pets are ready to save.';return result;}
  catch(reason){status.hidden=false;status.setAttribute('role','alert');status.textContent='Saving could not finish. Some changes may not have been saved.';view.console.error(reason);if(application.snapshot().state==='failed')failed(reason);}
  finally{saving=false;controls();}
 }
 async function closeGame(request=null){
  if(!request&&!availability.allowed('toolbar.close_game'))return false;
  if(!['playing','stopped'].includes(phase)||saving||importing){if(request){const reason=Error('Native Exit requires an available Application close boundary.');try{request.commands.fail(reason);}catch(error){failed(error);}}return false;}
  const previous=phase;phase='closing';controls();
  try{const closed=await application.close(request);if(!closed){phase=previous;return false;}
   phase='closed';petStorage?.close();await audio.close();status.hidden=false;status.setAttribute('role','status');status.textContent='Game closed.';return true;
  }catch(reason){failed(reason);return false;}
  finally{controls();}
 }
 async function importPet(file){
  if(!browserImportPetKeys().every(availability.allowed)||importing||saving||!['idle','playing','stopped'].includes(phase))return;importing=true;controls();
  try{const owner=await storage(),seconds=nativeUnixTime(Date.now());await owner.commit({name:file.name,bytes:new Uint8Array(await file.arrayBuffer()),stat:{ctime:seconds,mtime:seconds},expectedId:null});status.hidden=false;status.setAttribute('role','status');status.textContent=phase==='idle'?'Pet imported. Run the game to make it available.':'Pet imported. Reload this page to make it available.';return true;}
  catch(reason){status.hidden=false;status.setAttribute('role','alert');status.textContent=reason.message.includes('conflicts')?'A pet with that filename is already stored. Import a different filename to keep both.':'This pet could not be imported. Existing pets are unchanged.';return false;}
  finally{importing=false;controls();fileInput.value='';}
 }
 fileInput.addEventListener('change',()=>{if(fileInput.files[0])void importPet(fileInput.files[0]);});
 save.addEventListener('pointerdown',event=>event.preventDefault());save.addEventListener('click',savePets);
 closeButton.addEventListener('pointerdown',event=>event.preventDefault());closeButton.addEventListener('click',()=>closeGame());
 start.addEventListener('click',launch);
 view.addEventListener('error',event=>{if(phase==='playing'){const reason=event.error??Error(event.message);try{application.stop();}catch(stopError){view.console.error(stopError);}finally{failed(reason);}}});
 controls();
 if(uiConfiguration.skipPregame===true)void launch(true);
 return Object.freeze({get runtime(){return application;},start:launch,savePets,importPet,close:closeGame,stop:()=>{if(phase==='playing'){application.stop();phase='stopped';controls();}},snapshot:()=>({phase,error,loading:progress.hidden?null:progress.textContent,application:application?.snapshot()??null})});
}
