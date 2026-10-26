import {createUiAvailability} from './ui-availability.js';

// Stable menu paths also identify these controls in the workbench layout.
export const PROTOTYPE_UI_CONTROLS = Object.freeze({
 'game-menu-file':'menu.file','game-menu-options':'menu.options',
 'game-menu-web':'menu.web','game-menu-help':'menu.help',
 'game-import-from':'menu.file.import_from',
 'local-files':'menu.file.import_from.local_files',
 'game-pet-panel':'menu.file.petz','game-own-window':'menu.file.separate_window',
 'game-settings':'menu.options.general_options','game-toolbox-toggle':'menu.options.toolbox',
 'game-debug':'menu.options.debug','game-view-link':'menu.help.workbench',
 'game-web-info':'menu.web.local_play_privacy','game-help-info':'menu.help.playroom_help',
});
let current = null;
export const prototypeControlAllowed = element => !current || current.allowed(element);

export function installPrototypeUiAvailability(doc,config,{Observer=doc.defaultView.MutationObserver}={}){
 const policy=createUiAvailability(config);
 const keys=element=>{const key=PROTOTYPE_UI_CONTROLS[element?.id];return key?[key,...(element.id.startsWith('game-menu-')?[]:['toolbar'])]:[];};
 const allowed=element=>keys(element).every(policy.allowed);
 function apply(){
  for(const [id,key]of Object.entries(PROTOTYPE_UI_CONTROLS)){
   const element=doc.getElementById(id);if(!element)continue;
   element.dataset.uiControl=key;
   if(keys(element).some(policy.hidden)&&!element.hidden)element.hidden=true;
   if(!allowed(element)){
    if('disabled' in element&&!element.disabled)element.disabled=true;
    if(element.getAttribute('aria-disabled')!=='true')element.setAttribute('aria-disabled','true');
    if(element.tabIndex!==-1)element.tabIndex=-1;
   }
  }
 }
 // Capture before prototype handlers, including synthetic clicks, links and
 // hover menus. This remains effective even before MutationObserver delivery.
 const guard=event=>{for(let e=event.target;e&&e!==doc;e=e.parentElement)if(!allowed(e)){event.preventDefault();event.stopImmediatePropagation();return;}};
 const events=['click','auxclick','pointerdown','pointerover','keydown','submit'];
 for(const event of events)doc.addEventListener(event,guard,true);
 const observer=new Observer(apply);observer.observe(doc.body,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','disabled','tabindex','aria-disabled']});
 const session={allowed,apply,dispose(){observer.disconnect();for(const event of events)doc.removeEventListener(event,guard,true);if(current===session)current=null;}};
 current=session;apply();return session;
}
