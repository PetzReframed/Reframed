import assert from 'node:assert/strict';
import {bindOddballzEggName} from '../../web/oddballz/egg-info-page.js';

// The stage supplies command 16 and its tray/slot. Only the page's dialog
// elements are doubled; the real binder selects the egg and writes its name.
export function bindStockEggNameFixture(world){
 const nodes=new Map();
 function get(id){
  if(!nodes.has(id))nodes.set(id,Object.assign(new EventTarget(),{focus(){}}));
  return nodes.get(id);
 }
 const dialog=get('egg-name-dialog'),form=new EventTarget();
 dialog.open=false;
 dialog.showModal=()=>{dialog.open=true;};
 dialog.close=()=>{dialog.open=false;};
 dialog.querySelector=selector=>{assert.equal(selector,'form');return form;};
 const dispatch=bindOddballzEggName({getElementById:get},world,(_key,{breed})=>breed,assert.fail);
 return {dispatch,submit(breed,name){
  assert.equal(dispatch(),true);assert.equal(get('egg-name-prompt').textContent,breed);
  get('egg-name-input').value=name;
  form.dispatchEvent(new Event('submit',{cancelable:true}));
 }};
}
