import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBrowserCrashDialog} from '../../web/shared/browser-crash-dialog.js';
function dom(){const doc={adoptedStyleSheets:[],defaultView:{CSSStyleSheet:class{replaceSync(text){this.text=text;}}}};doc.createElement=tag=>({tag,style:{},children:[],listeners:{},open:false,checked:false,disabled:false,setAttribute(k,v){this[k]=v;},append(...children){this.children.push(...children);},addEventListener(k,fn){this.listeners[k]=fn;},showModal(){this.open=true;},close(){this.open=false;},focus(){doc.activeElement=this;},select(){this.selected=true;},remove(){this.removed=true;}});doc.body=doc.createElement('body');return doc;}
const all=node=>[node,...node.children.flatMap(all)];
test('attachment opt-ins require report feature flags, start unchecked and reset only for a new crash',()=>{
 const doc=dom(),m=createBrowserCrashDialog({document:doc,t:k=>k,configuration:{enabled:true,screenshotEnabled:true,savedDataEnabled:true}}),inputs=all(m.dialog).filter(e=>e.tag==='input');
 assert.equal(inputs.length,2);assert.deepEqual(m.selections(),{screenshot:false,savedData:false});
 m.show({text:'first'},'failure');assert.equal(m.dialog.open,true);assert.equal(doc.activeElement,m.reload);
 inputs[0].checked=true;const selected=m.selections();m.setPending(true);assert.ok(inputs.every(e=>e.disabled));inputs[0].checked=false;assert.equal(selected.screenshot,true,'selection snapshot cannot change during async prepare');
 m.setPending(false);inputs[1].checked=true;m.dialog.close();m.open();assert.equal(m.selections().savedData,true,'same report reopen retains selection');
 m.show({text:'second'},'new');assert.deepEqual(m.selections(),{screenshot:false,savedData:false});assert.equal(m.text.value,'second');assert.equal(m.status.textContent,'');m.dispose();assert.equal(m.dialog.open,false);assert.equal(m.dialog.removed,true);
});
test('disabled report upload hides both attachment options regardless of individual flags',()=>{
 for(const configuration of [undefined,{enabled:false,screenshotEnabled:true,savedDataEnabled:true},{enabled:true}]){const m=createBrowserCrashDialog({document:dom(),t:k=>k,configuration});assert.equal(all(m.dialog).filter(e=>e.tag==='input').length,0);assert.deepEqual(m.selections(),{screenshot:false,savedData:false});}
});
// A report server learned after the window opened (web/shared/browser-report-server.js): offer() makes its choices then,
// each time unticked and only for the attachments that server takes.
test('offer makes the attachment choices of settings learned after the window opened, each time unticked',()=>{
 const m=createBrowserCrashDialog({document:dom(),t:k=>k}),live=node=>node.removed?[]:[node,...node.children.flatMap(live)],inputs=()=>live(m.dialog).filter(e=>e.tag==='input');
 m.show({text:'report'},'failure');assert.equal(inputs().length,0);
 m.offer({enabled:true,screenshotEnabled:true,savedDataEnabled:false});assert.equal(inputs().length,1);inputs()[0].checked=true;assert.deepEqual(m.selections(),{screenshot:true,savedData:false});
 m.offer({enabled:true,screenshotEnabled:true,savedDataEnabled:true});assert.equal(inputs().length,2);assert.deepEqual(m.selections(),{screenshot:false,savedData:false});
 m.setPending(true);assert.ok(inputs().every(e=>e.disabled));
 for(const settings of [null,{enabled:false,screenshotEnabled:true,savedDataEnabled:true}]){m.offer(settings);assert.equal(inputs().length,0);assert.deepEqual(m.selections(),{screenshot:false,savedData:false});}
});
test('report stays selectable; primary Reload calls the explicit callback once without dismissing',()=>{
 let calls=0;const m=createBrowserCrashDialog({document:dom(),t:k=>k,reload:()=>{calls++;}});m.show({text:'report'},'error');assert.equal(m.text.readOnly,true);m.text.listeners.click();assert.equal(m.text.selected,true);
 assert.equal(all(m.dialog).filter(e=>e.tag==='button')[0],m.reload);
 m.reload.listeners.click();m.reload.listeners.click();assert.equal(calls,1);assert.equal(m.reload.disabled,true);assert.equal(m.dialog.open,true);assert.equal(m.text.value,'report');
 assert.equal(m.copy.disabled,false);assert.equal(m.download.disabled,false);
});

test('Escape cannot dismiss fatal report and only programmatic disposal closes it',()=>{
 let reloads=0,prevented=0;const m=createBrowserCrashDialog({document:dom(),t:k=>k,reload:()=>reloads++});m.show({text:'report'},'failure');m.dialog.listeners.cancel({preventDefault(){prevented++;}});assert.equal(prevented,1);assert.equal(m.dialog.open,true);assert.equal(m.dialog.closedby,'none');assert.equal(reloads,0);m.dispose();assert.equal(m.dialog.open,false);assert.equal(m.dialog.removed,true);
});

test('default Reload navigates the current page once',()=>{
 const doc=dom();let reloads=0;doc.defaultView.location={reload:()=>reloads++};const m=createBrowserCrashDialog({document:doc,t:k=>k});m.show({text:'report'},'failure');m.reload.listeners.click();m.reload.listeners.click();assert.equal(reloads,1);
});
function callback({allowed=true,confirm=true,pause=async()=>{},state={ready:true,running:true,paused:false,busy:false,canPause:true}}={}){
 const source=readFileSync(new URL('../../web/petz/native-application-page.js',import.meta.url),'utf8'),body=source.slice(source.indexOf(' async function requestTestCrash(){'),source.indexOf(' async function resetGame(')),calls=[];
 const make=new Function('phase','saving','importing','availability','view','t','optionsPanels','application','failed',body+';return requestTestCrash;');
 return {calls,run:make('playing',false,false,{allowed:()=>allowed},{confirm:()=>{calls.push('confirm');return confirm;}},k=>k,{close:async()=>calls.push('close')},{debugOptions:{status:async()=>{calls.push('status');return state;},pause:async()=>{calls.push('pause');await pause();return{ready:true,paused:true,running:false,busy:false};}}},e=>calls.push(e))};
}
test('Debug intentional crash waits for safe native pause acknowledgement before closing panel or failing page',async()=>{
 let release;const f=callback({pause:()=>new Promise(resolve=>release=resolve)}),pending=f.run();await new Promise(resolve=>setImmediate(resolve));assert.deepEqual(f.calls,['confirm','status','pause']);release();assert.equal(await pending,true);assert.equal(f.calls.at(-2),'close');const error=f.calls.at(-1);assert.equal(error.message,'Intentional Debug test crash');assert.equal(error.nativeCode,0x50545a54);
});
test('Debug cancelled, disabled, busy or failed-pause tests never force a crash',async()=>{
 const cancel=callback({confirm:false});assert.equal(await cancel.run(),false);assert.deepEqual(cancel.calls,['confirm']);const disabled=callback({allowed:false});assert.equal(await disabled.run(),false);assert.deepEqual(disabled.calls,[]);
 const busy=callback({state:{ready:true,running:true,busy:true,canPause:false}});await assert.rejects(busy.run(),/status.busy/);assert.deepEqual(busy.calls,['confirm','status']);
 const cause=Error('pause failed'),f=callback({pause:()=>Promise.reject(cause)});await assert.rejects(f.run(),error=>error===cause);assert.deepEqual(f.calls,['confirm','status','pause']);
});
test('Debug keeps an existing proper pause without pausing or resuming again',async()=>{
 const f=callback({state:{ready:true,running:false,paused:true,busy:false}});assert.equal(await f.run(),true);assert.deepEqual(f.calls.slice(0,-1),['confirm','status','close']);assert.equal(f.calls.at(-1).nativeCode,0x50545a54);
});

test('worker stop exposes its acknowledgement and preserves the existing failure callback',async()=>{
 const source=readFileSync(new URL('../../web/petz/browser-native-application-host.js',import.meta.url),'utf8'),match=source.match(/stop:(\(\)=>command\('stop'\)\.catch\(fail\)),/);assert.ok(match,'worker stop must return acknowledgement');let resolve,reject;const calls=[],command=name=>{calls.push(name);return new Promise((yes,no)=>{resolve=yes;reject=no;});},fail=error=>calls.push(error),stop=new Function('command','fail','return '+match[1])(command,fail);
 const ack=stop();assert.equal(typeof ack.then,'function');let done=false;ack.then(()=>done=true);await Promise.resolve();assert.equal(done,false);resolve();await ack;assert.equal(done,true);assert.deepEqual(calls,['stop']);const failed=stop(),error=Error('worker stop failed');reject(error);await failed;assert.equal(calls.at(-1),error);
});

test('modal centers on visible game area, clamps at viewport edges, and removes resize listener',()=>{
 const doc=dom(),events=new Map();Object.assign(doc.defaultView,{innerWidth:1200,innerHeight:1400,addEventListener:(k,fn)=>events.set(k,fn),removeEventListener:(k,fn)=>{assert.equal(events.get(k),fn);events.delete(k);}});let rect={left:88,top:16,right:1112,bottom:784};const m=createBrowserCrashDialog({document:doc,t:k=>k,area:{getBoundingClientRect:()=>rect}});m.dialog.getBoundingClientRect=()=>({width:680,height:300});m.show({text:'report'},'failure');assert.equal(m.dialog.style.left,'260px');assert.equal(m.dialog.style.top,'250px','center is visible game y400 rather than viewport y700');
 Object.assign(doc.defaultView,{innerWidth:390,innerHeight:844});rect={left:0,top:16,right:390,bottom:310};m.dialog.getBoundingClientRect=()=>({width:366,height:500});events.get('resize')();assert.equal(m.dialog.style.left,'12px');assert.equal(m.dialog.style.top,'12px');m.dispose();assert.equal(events.size,0);
});

test('opening after the page replaces document.body attaches the original modal before showModal',()=>{
 const doc=dom(),m=createBrowserCrashDialog({document:doc,t:k=>k});
 // Production app.js mounts on document.body, then root.replaceChildren(page).
 doc.body.children=[];
 m.dialog.showModal=()=>{assert.ok(doc.body.children.includes(m.dialog),'showModal requires a connected dialog');m.dialog.open=true;};
 m.show({text:'actual page failure'},'error');assert.equal(m.dialog.open,true);assert.equal(m.text.value,'actual page failure');
});


test('crash report retains classic frame and report actions without either dismissal control',()=>{
 const m=createBrowserCrashDialog({document:dom(),t:k=>k,configuration:{enabled:true,screenshotEnabled:true,savedDataEnabled:true}});
 assert.equal(m.dialog.className,'petz-crash-dialog nd-window nd-frame3');
 const caption=m.dialog.children[0];assert.equal(caption.className,'nd-caption');assert.equal(caption.children.length,0);
 for(const button of [m.reload,m.copy,m.download,m.send])assert.equal(button.className,'nd-push');
 assert.equal(m.text.className,'nd-edit nd-sunken');
 assert.deepEqual(all(m.dialog).filter(n=>n.tag==='button').map(n=>n.textContent),['error.reloadGame','error.copy','error.download','error.send']);
 assert.equal(all(m.dialog).some(n=>n.className==='nd-close'),false);
});
