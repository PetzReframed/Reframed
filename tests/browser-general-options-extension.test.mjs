import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserGeneralOptionsExtension,BROWSER_FPS_OVERLAY_CONTROL} from '../web/browser-general-options-extension.js';

const doc={createElement:tag=>({tag,style:{},dataset:{},attributes:{},children:[],listeners:{},disabled:false,checked:false,value:'',textContent:'',
 setAttribute(k,v){this.attributes[k]=v;},getAttribute(k){return this.attributes[k];},appendChild(c){this.children.push(c);return c;},addEventListener(k,f){this.listeners[k]=f;},fire(k){this.listeners[k]();}})};
const all=node=>node.children.flatMap(c=>[c,...all(c)]);
const find=(node,label)=>all(node).find(c=>c.getAttribute?.('aria-label')===label);
function fixture(uiConfiguration={},{fps=20,overlay=false,withOverlay=true}={}){
 const calls=[],frameRate={fps,set:n=>{calls.push(['fps',n]);frameRate.fps=n;}},rateOverlay={enabled:overlay,set:v=>{calls.push(['overlay',v]);rateOverlay.enabled=v;}};
 const node=createBrowserGeneralOptionsExtension({uiConfiguration,frameRate,rateOverlay:withOverlay?rateOverlay:null})(doc);
 return{node,calls,frameRate,rateOverlay,fps:node&&find(node,'Presentation FPS'),box:node&&find(node,'Show FPS / TPS overlay')};
}

test('General Options gains a separate browser settings panel below the original dialog',()=>{
 const f=fixture();assert.equal(f.node.dataset.portGeneralOptions,'true');assert.equal(f.node.style.position,'absolute');assert.equal(f.node.style.top,'100%');
 assert.deepEqual(f.fps.children.map(o=>[o.value,o.textContent,o.disabled]),[['20','20 (Original)',false],['40','40',false],['60','60',false]]);assert.equal(f.fps.value,'20');assert.equal(f.box.type,'checkbox');assert.equal(f.box.checked,false);
 f.fps.value='60';f.fps.fire('change');assert.equal(f.frameRate.fps,60);f.box.checked=true;f.box.fire('change');assert.deepEqual(f.calls,[['fps',60],['overlay',true]]);
 assert.equal(fixture({},{fps:40,overlay:true}).box.checked,true);assert.equal(fixture({},{fps:40}).fps.value,'40');
});

test('Presentation FPS keeps the Frame Rate deployment keys',()=>{
 assert.equal(fixture({hidden:['menu.options.frame_rate']}).fps,undefined);
 const hiddenRate=fixture({hidden:['command.61040']});assert.deepEqual(hiddenRate.fps.children.map(o=>o.value),['20','60']);hiddenRate.fps.value='40';hiddenRate.fps.fire('change');assert.deepEqual(hiddenRate.calls,[]);assert.equal(hiddenRate.fps.value,'20');
 const disabledRate=fixture({disabled:['command.61060']});assert.equal(disabledRate.fps.children[2].disabled,true);disabledRate.fps.value='60';disabledRate.fps.fire('change');assert.deepEqual(disabledRate.calls,[]);assert.equal(disabledRate.fps.value,'20');
 const disabled=fixture({disabled:['menu.options.frame_rate']});assert.equal(disabled.fps.disabled,true);disabled.fps.value='40';disabled.fps.fire('change');assert.deepEqual(disabled.calls,[]);
 assert.equal(fixture({hidden:['command.61020','command.61040','command.61060']}).fps,undefined,'no selectable rate leaves the control out');
});

test('the overlay switch has its own key, and with nothing to show there is no extension',()=>{
 assert.equal(BROWSER_FPS_OVERLAY_CONTROL,'menu.options.general_options.fps_overlay');
 assert.equal(fixture({hidden:[BROWSER_FPS_OVERLAY_CONTROL]}).box,undefined);
 const locked=fixture({disabled:[BROWSER_FPS_OVERLAY_CONTROL]});assert.equal(locked.box.disabled,true);locked.box.checked=true;locked.box.fire('change');assert.deepEqual(locked.calls,[]);assert.equal(locked.box.checked,false);
 assert.equal(fixture({hidden:['menu.options.frame_rate',BROWSER_FPS_OVERLAY_CONTROL]}).node,null);
 assert.equal(fixture({hidden:['menu.options.general_options']}).node.children.length,1,'the dialog key itself does not hide the FPS select');
 assert.equal(fixture({hidden:['menu.options.frame_rate']},{withOverlay:false}).node,null);
});
