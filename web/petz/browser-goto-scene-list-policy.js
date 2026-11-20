import {createUiAvailability,menuControlKey} from '../shared/ui-availability.js';

// The overflow dialog uses the same deployment keys as the Go To popup.
// Restrictions affect presentation and selection, never native catalog indices.
export function createBrowserGotoSceneListPolicy(config={}){
 const policy=createUiAvailability(config);
 return({dialogId,controlId,param,text})=>{
  if(dialogId!==215||controlId!==1256||![0x2cea,0x2ede,0x36ae].includes(param))return null;
  const key=menuControlKey(param===0x36ae?'goto.custom_scenes':'goto',text);
  return{key,hidden:policy.hidden(key),disabled:!policy.allowed(key)};
 };
}
