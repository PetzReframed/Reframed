import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserGeneralOptionsExtension,createBrowserVoiceFeedbackSetting,browserGeneralOptionsLayout,BROWSER_FPS_OVERLAY_CONTROL,BROWSER_VOICE_FEEDBACK_CONTROL,BROWSER_VOICE_FEEDBACK_KEY} from '../web/browser-general-options-extension.js';

const doc={createElement:tag=>({tag,style:{},dataset:{},attributes:{},children:[],listeners:{},disabled:false,checked:false,value:'',textContent:'',
 setAttribute(k,v){this.attributes[k]=v;},getAttribute(k){return this.attributes[k];},appendChild(c){this.children.push(c);return c;},addEventListener(k,f){this.listeners[k]=f;},fire(k){this.listeners[k]();}})};
const all=node=>node.children.flatMap(c=>[c,...all(c)]);
const find=(node,label)=>all(node).find(c=>c.getAttribute?.('aria-label')===label);
function fixture(uiConfiguration={},{fps=20,overlay=false,withOverlay=true,feedback=true,withFeedback=false}={}){
 const calls=[],frameRate={fps,set:n=>{calls.push(['fps',n]);frameRate.fps=n;}},rateOverlay={enabled:overlay,set:v=>{calls.push(['overlay',v]);rateOverlay.enabled=v;}},voiceFeedback={enabled:feedback,set:v=>{calls.push(['feedback',v]);voiceFeedback.enabled=v;}};
 const node=createBrowserGeneralOptionsExtension({uiConfiguration,frameRate,rateOverlay:withOverlay?rateOverlay:null,voiceFeedback:withFeedback?voiceFeedback:null})(doc);
 return{node,calls,frameRate,rateOverlay,voiceFeedback,fps:node&&find(node,'Presentation FPS'),box:node&&find(node,'Show FPS / TPS overlay'),feedback:node&&find(node,'Show voice command feedback')};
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

test('the voice command feedback switch (default on) has its own key and storage, and follows Voice Commands',()=>{
 assert.equal(BROWSER_VOICE_FEEDBACK_CONTROL,'menu.options.general_options.voice_feedback');
 const f=fixture({},{withFeedback:true});assert.equal(f.feedback.type,'checkbox');assert.equal(f.feedback.checked,true);
 assert.deepEqual(all(f.node).filter(c=>c.tag==='span').map(c=>c.textContent),['Presentation FPS','Show FPS / TPS overlay','Show voice command feedback']);
 f.feedback.checked=false;f.feedback.fire('change');assert.deepEqual(f.calls,[['feedback',false]]);assert.equal(f.voiceFeedback.enabled,false);
 assert.equal(fixture({},{withFeedback:true,feedback:false}).feedback.checked,false);
 for(const key of [BROWSER_VOICE_FEEDBACK_CONTROL,'menu.options.voice_commands','command.61203'])assert.equal(fixture({hidden:[key]},{withFeedback:true}).feedback,undefined,key);
 const locked=fixture({disabled:[BROWSER_VOICE_FEEDBACK_CONTROL]},{withFeedback:true});assert.equal(locked.feedback.disabled,true);locked.feedback.checked=false;locked.feedback.fire('change');assert.deepEqual(locked.calls,[]);assert.equal(locked.feedback.checked,true);
 assert.equal(fixture({hidden:['menu.options.frame_rate']},{withOverlay:false,withFeedback:true}).node.children[0].children.length,2,'legend and the feedback row');
 assert.equal(fixture({hidden:['menu.options.frame_rate',BROWSER_VOICE_FEEDBACK_CONTROL]},{withOverlay:false,withFeedback:true}).node,null);
});

test('the voice command feedback setting is on until switched off, and is kept per browser',()=>{
 const store=(values={})=>{const map=new Map(Object.entries(values));return{map,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v))};};
 assert.equal(BROWSER_VOICE_FEEDBACK_KEY,'petz-port.voice-feedback');
 assert.equal(createBrowserVoiceFeedbackSetting().enabled,true);
 const storage=store(),setting=createBrowserVoiceFeedbackSetting({storage}),seen=[];setting.subscribe(v=>seen.push(v));
 assert.equal(setting.enabled,true);assert.equal(storage.map.size,0,'reading never writes');
 setting.set(false);setting.set(false);assert.equal(storage.map.get(BROWSER_VOICE_FEEDBACK_KEY),'false');assert.deepEqual(seen,[false]);
 assert.equal(createBrowserVoiceFeedbackSetting({storage}).enabled,false,'a new page reads the stored choice');
 setting.set(true);assert.equal(storage.map.get(BROWSER_VOICE_FEEDBACK_KEY),'true');assert.deepEqual(seen,[false,true]);
 assert.equal(createBrowserVoiceFeedbackSetting({storage:store({[BROWSER_VOICE_FEEDBACK_KEY]:'no'})}).enabled,true,'only false switches it off');
 const throwing={getItem(){throw Error('denied');},setItem(){throw Error('denied');}},fallback=createBrowserVoiceFeedbackSetting({storage:throwing});assert.equal(fallback.enabled,true);fallback.set(false);assert.equal(fallback.enabled,false);
});

test('the General Options port layout drops the logo and raises Weather and Day-Night Effects into its place',()=>{
 // Dialog 128's right column as in Petz 5.exe (id, y, height, style); x and width do not change.
 const rows=[[1,225,15,0x50010001],[2,243,15,0x50010000],[9,261,15,0x50010000],[0x405,17,60,0x50000008],[0x52f,4,114,0x50000007],[0x527,122,29,0x50000007],[0x528,156,67,0x50020007],[0x40b,133,12,0x50010003],[0x4f8,166,12,0x50020009],[0x4f9,179,12,0x50020009],[0x4fa,193,12,0x50020009],[0x4fb,206,12,0x50020009],[0x404,14,12,0x50010003]];
 const template=Object.freeze({width:268,height:281,style:0x90c808c0,controls:Object.freeze(rows.map(([id,y,height,style])=>Object.freeze({id,x:171,y,width:93,height,style,title:'t'+id})))});
 const out=browserGeneralOptionsLayout(template),at=id=>out.controls.find(c=>c.id===id);
 assert.equal(out.width,268);assert.equal(out.height,281);assert.equal(out.style,template.style);assert.deepEqual(out.controls.map(c=>c.id),template.controls.map(c=>c.id),'same controls, same order');
 assert.deepEqual([0x527,0x40b,0x528,0x4f8,0x4f9,0x4fa,0x4fb].map(id=>at(id).y),[4,15,38,48,61,75,88]);
 assert.equal(at(0x527).y,at(0x52f).y,'Weather Effects takes the top of the former logo group');
 assert.equal(at(0x528).y-(at(0x527).y+at(0x527).height),5,'the gap between the groups is kept');
 assert.ok(at(0x528).y+at(0x528).height<at(1).y,'Day-Night Effects ends above OK');
 assert.equal(at(0x405).style&0x10000000,0,'the logo frame is hidden');assert.ok(at(0x405).y>=template.height,'and below the client area');
 for(const id of [1,2,9,0x52f,0x404])assert.equal(at(id),template.controls.find(c=>c.id===id),'unchanged');
 assert.equal(template.controls.find(c=>c.id===0x527).y,122,'the parsed template is not changed');
});
