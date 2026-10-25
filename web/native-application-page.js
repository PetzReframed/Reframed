import {openBrowserNativePetStorage} from './browser-native-pet-storage.js';
import {loadNativeApplicationPayload} from './native-application-loader.js';
// User activation creates/resumes audio before asynchronous resource preload.
// The prototype module is never imported by this entry.
export function mountNativeApplicationPage(root){
 const doc=root.ownerDocument,view=doc.defaultView;if(!doc||!view)throw Error('Game page requires a DOM owner.');
 const page=doc.createElement('main'),heading=doc.createElement('h1'),start=doc.createElement('button'),save=doc.createElement('button'),closeButton=doc.createElement('button'),importButton=doc.createElement('button'),fileInput=doc.createElement('input'),status=doc.createElement('p'),viewport=doc.createElement('div'),workspace=doc.createElement('div');
 importButton.type='button';importButton.textContent='Import pet';fileInput.type='file';fileInput.accept='.pet';fileInput.hidden=true;
 closeButton.type='button';closeButton.textContent='Close game';closeButton.hidden=true;
 save.type='button';save.textContent='Save pets';save.hidden=true;
 heading.textContent='Petz5Reframed';start.type='button';start.textContent='Start game';status.textContent='Development build. Gameplay is incomplete. Use Save pets to keep changes in this browser.';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 Object.assign(page.style,{maxWidth:'none',padding:'16px',margin:'0'});Object.assign(viewport.style,{overflow:'auto',width:'100%'});Object.assign(workspace.style,{position:'relative',width:'100%',minWidth:'1024px',height:'max(768px, calc(100vh - 150px))',background:'#285b60',overflow:'hidden'});workspace.setAttribute('aria-label','Petz game');viewport.appendChild(workspace);page.append(heading,start,save,closeButton,importButton,fileInput,status,viewport);root.replaceChildren(page);
 let phase='idle',application=null,error=null,audio=null,petStorage=null,storagePromise=null,saving=false,importing=false;
 const storage=()=>storagePromise??=(openBrowserNativePetStorage().then(value=>petStorage=value));
 function failed(reason){error=reason;phase='failed';start.disabled=true;save.disabled=true;closeButton.disabled=true;importButton.disabled=true;status.hidden=false;status.setAttribute('role','alert');status.textContent='The game could not continue. Reload this page to try again.';view.console.error(reason);}
 async function launch(){
  if(phase!=='idle'||importing)return;phase='loading';start.disabled=true;importButton.disabled=true;status.textContent='Loading game files…';
  try{
   audio=new view.AudioContext();await audio.resume();
   const [{createBrowserNativeApplication},payload]=await Promise.all([import('./browser-native-application.js'),loadNativeApplicationPayload(),storage()]);
   application=await createBrowserNativeApplication({payload,container:workspace,optionStorage:view.localStorage,audioContext:audio,petStorage,onCloseRequest:request=>closeGame(request),onFailure:failed,viewport:()=>({left:0,top:0,right:workspace.clientWidth,bottom:workspace.clientHeight})});
   phase='initializing';status.textContent='Starting Petz…';if(await application.initialize()!==true)throw Error('Application initialization did not succeed.');
   application.start();phase='playing';start.hidden=true;save.hidden=false;closeButton.hidden=false;importButton.disabled=false;status.hidden=true;
  }catch(reason){failed(reason);}
 }
 async function savePets(){
  if(phase!=='playing'||saving)return;saving=true;save.disabled=true;
  try{const result=await application.savePets();status.hidden=false;status.setAttribute('role','status');status.textContent=result.cancelled?`Saved ${result.saved} pets; the remaining save was cancelled.`:result.saved?`Saved ${result.saved} pet${result.saved===1?'':'s'} in this browser.`:'No pets are ready to save.';return result;}
  catch(reason){status.hidden=false;status.setAttribute('role','alert');status.textContent='Saving could not finish. Some changes may not have been saved.';view.console.error(reason);if(application.snapshot().state==='failed')failed(reason);}
  finally{saving=false;save.disabled=phase!=='playing';}
 }
 async function closeGame(request=null){
  if(!['playing','stopped'].includes(phase)||saving||importing){if(request){const reason=Error('Native Exit requires an available Application close boundary.');try{request.commands.fail(reason);}catch(error){failed(error);}}return false;}
  const previous=phase;phase='closing';save.disabled=true;closeButton.disabled=true;importButton.disabled=true;
  try{const closed=await application.close(request);if(!closed){phase=previous;return false;}
   phase='closed';petStorage?.close();await audio.close();status.hidden=false;status.setAttribute('role','status');status.textContent='Game closed.';return true;
  }catch(reason){failed(reason);return false;}
  finally{save.disabled=phase!=='playing';closeButton.disabled=!['playing','stopped'].includes(phase);importButton.disabled=!['idle','playing','stopped'].includes(phase);}
 }
 async function importPet(file){
  if(importing||saving||!['idle','playing','stopped'].includes(phase))return;importing=true;importButton.disabled=true;start.disabled=true;
  try{const owner=await storage(),seconds=Math.floor(Date.now()/1000);await owner.commit({name:file.name,bytes:new Uint8Array(await file.arrayBuffer()),stat:{ctime:seconds,mtime:seconds},expectedId:null});status.hidden=false;status.setAttribute('role','status');status.textContent=phase==='idle'?'Pet imported. Start the game to make it available.':'Pet imported. Reload this page to make it available.';return true;}
  catch(reason){status.hidden=false;status.setAttribute('role','alert');status.textContent=reason.message.includes('conflicts')?'A pet with that filename is already stored. Import a different filename to keep both.':'This pet could not be imported. Existing pets are unchanged.';return false;}
  finally{importing=false;importButton.disabled=false;start.disabled=phase!=='idle';fileInput.value='';}
 }
 importButton.addEventListener('click',()=>fileInput.click());fileInput.addEventListener('change',()=>{if(fileInput.files[0])void importPet(fileInput.files[0]);});
 save.addEventListener('pointerdown',event=>event.preventDefault());save.addEventListener('click',savePets);
 closeButton.addEventListener('pointerdown',event=>event.preventDefault());closeButton.addEventListener('click',()=>closeGame());
 start.addEventListener('click',launch);
 view.addEventListener('error',event=>{if(phase==='playing'){const reason=event.error??Error(event.message);try{application.stop();}catch(stopError){view.console.error(stopError);}finally{failed(reason);}}});
 return Object.freeze({get runtime(){return application;},start:launch,savePets,importPet,close:closeGame,stop:()=>{if(phase==='playing'){application.stop();phase='stopped';}},snapshot:()=>({phase,error,application:application?.snapshot()??null})});
}
