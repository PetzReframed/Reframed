import {createBrowserI18n} from '../shared/browser-i18n.js';

export function browserAdoptionNameLayout(template){
 return {...template,controls:template.controls.map(item=>item.id===0x44e?{...item,width:Math.max(1,item.width-20)}:item)};
}

// A browser-only action beside adoption dialog 163's original name edit.
// Suggestions never submit the dialog or consume the simulation RNG.
export function createBrowserAdoptionNameExtension(doc,{suggest,breed,i18n=createBrowserI18n()}={}){
 const panel=doc.createElement('div'),button=doc.createElement('button'),{t}=i18n;
 panel.dataset.nativeDialogClient='true';panel.dataset.adoptionNameSuggestion='true';
 Object.assign(panel.style,{position:'absolute',inset:'0',pointerEvents:'none'});
 button.type='button';button.className='nd-push';button.textContent='\u2684';
 button.title=t('adoption.randomName');button.setAttribute('aria-label',t('adoption.randomName'));
 Object.assign(button.style,{position:'static',flex:'0 0 26px',width:'26px',padding:'0',fontSize:'19px',pointerEvents:'auto'});
 let closed=false,pending=false,edit=null,interactive=()=>false,change=()=>{};
 panel.focusable=()=>closed||button.disabled?[]:[button];
 panel.finish=()=>{closed=true;};
 panel.mount=api=>{
  edit=api.control(0x44e);if(!edit)return;
  interactive=api.interactive;change=()=>api.change(0x44e);
  // The browser template reserves room; native and DOM edit bounds still agree.
  Object.assign(button.style,{position:'absolute',left:`${parseFloat(edit.style.left)+parseFloat(edit.style.width)+4}px`,top:edit.style.top,height:edit.style.height});
  panel.appendChild(button);
 };
 async function roll(){
  if(closed||pending||!edit||!interactive()||edit.disabled)return;
  const before=edit.value;pending=true;button.disabled=true;
  try{
   const name=await suggest({breed:typeof breed==='function'?breed():breed,currentName:before});
   if(closed||!interactive()||edit.value!==before)return;
   if(typeof name!=='string'||!name.trim()||name.length>255||/[\x00-\x1f\x7f-\uffff\\/:*?<>|"&]/.test(name))throw Error('Invalid name suggestion');
   edit.value=name;change();edit.focus();edit.select();button.title=t('adoption.randomName');
  }catch{
   if(!closed)button.title=t('adoption.randomNameUnavailable');
  }finally{pending=false;if(!closed)button.disabled=false;}
 }
 // Worker DOM events are synchronous RPC callbacks; never return a Promise
 // across that boundary. The async request remains owned by this dialog.
 button.addEventListener('click',()=>{void roll();});
 return panel;
}
