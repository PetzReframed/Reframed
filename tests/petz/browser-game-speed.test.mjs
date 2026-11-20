import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {createBrowserGameSpeed,browserFramePhaseRate,BROWSER_GAME_SPEED_MENU} from '../../web/shared/browser-game-speed.js';
import {createBrowserMessagePlatform} from '../../web/petz/browser-message-platform.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserApplicationMenuPlatform} from '../../web/shared/browser-application-menu-platform.js';
import {browserFramePhases} from '../../web/petz/browser-frame-motion.js';

test('Normal speed is the host clock itself until a speed is chosen',()=>{
 let t=1234.5678;const speed=createBrowserGameSpeed({now:()=>t});
 for(const value of [0,1e-9,1234.5678,987654.321,2**40+0.25]){t=value;assert.equal(Object.is(speed.now(),t)||speed.now()===t,true);}
 assert.equal(speed.rate,1);assert.equal(speed.delay(50),50);
 t=100;speed.reach(500);assert.equal(speed.now(),100,'reach never moves the clock at Normal');
 assert.throws(()=>createBrowserGameSpeed({}),/monotonic clock/);
 for(const bad of [0,4,1.5,'2',null])assert.throws(()=>speed.set(bad),/1, 2 or 3/);
});

test('a speed change keeps the tick clock continuous and scales its rate',()=>{
 let t=1000;const speed=createBrowserGameSpeed({now:()=>t}),seen=[];speed.subscribe(v=>seen.push(v));
 speed.set(2);assert.equal(speed.now(),1000);t=1100;assert.equal(speed.now(),1200);assert.equal(speed.delay(50),25);
 speed.set(3);assert.equal(speed.now(),1200);t=1110;assert.equal(speed.now(),1230);
 speed.set(3);assert.deepEqual(seen,[2,3],'an unchanged speed does not notify');
 speed.reach(1240);assert.equal(speed.now(),1230,'an early host timer does not advance the clock');speed.reach(1000);assert.equal(speed.now(),1230,'the clock never runs back');
 speed.set(1);t=1120;assert.equal(speed.now(),1240);
});

test('reach corrects only floating-point rounding, without granting early timers time',()=>{
 let t=0;const speed=createBrowserGameSpeed({now:()=>t});speed.set(3);
 t=50/3-Number.EPSILON*16;assert.ok(speed.now()<50);speed.reach(50);assert.equal(speed.now(),50);
 for(const delta of [0.000001,0.1,1,10]){const before=speed.now();speed.reach(before+delta);assert.equal(speed.now(),before);}
});

// The Application's wiring (browser-native-application.js): the message
// platform reads the tick clock, waits are converted to real milliseconds and a
// delivery sees its deadline exactly. The host clock is virtual: it advances
// only to each scheduled wake, like the startup check's virtual time.
function speedRun(rate,{updates=30,lateBy=0,quantize=ms=>ms}={}){
 const memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});let real=0;const jobs=[];
 const speed=createBrowserGameSpeed({now:()=>real});
 const platform=createBrowserMessagePlatform(memory,{now:speed.now,periodic:true,getCursorPosition:()=>({x:0,y:0}),
  schedule:(fn,ms)=>{const due=speed.now()+ms,job={at:real+quantize(speed.delay(ms)),fn:()=>{speed.reach(due);fn();}};jobs.push(job);return job;},cancel:job=>{const i=jobs.indexOf(job);if(i>=0)jobs.splice(i,1);}});
 const delivered=[],ticks=[],hwnd=platform.createWindow(msg=>{delivered.push(real);ticks.push({time:msg.time,tick:Math.trunc(speed.now())>>>0});real+=lateBy;});
 speed.set(rate);platform.hostServices.setTimer(hwnd,1003,50,null);
 while(ticks.length<updates){jobs.sort((a,b)=>a.at-b.at);const job=jobs.shift();real=Math.max(real,job.at);job.fn();}
 platform.dispose();return {ticks,real,delivered};
}

test('N updates at 2x and 3x see exactly the tick values of N updates at Normal, in a half or a third of the real time',()=>{
 const normal=speedRun(1),double=speedRun(2),triple=speedRun(3);
 assert.deepEqual(normal.ticks.map(t=>t.tick),Array.from({length:30},(_,i)=>50*(i+1)));
 assert.deepEqual(double.ticks,normal.ticks);assert.deepEqual(triple.ticks,normal.ticks);
 assert.equal(normal.real,1500);assert.equal(double.real,750);assert.ok(Math.abs(triple.real-500)<1e-6,triple.real);
});

test('integer timer delays and dispatch overhead never advance the periodic timeline',()=>{
 for(const rate of [1,2,3]){
  const run=speedRun(rate,{updates:600,lateBy:0.2,quantize:ms=>Math.max(1,Math.floor(ms))});
  for(const [i,at] of run.delivered.entries())assert.ok(at*rate+1e-7>=50*(i+1),`${rate}x update ${i+1} arrived at ${at} ms`);
 }
});

test('a machine that cannot keep up gets fewer updates, never a backlog',()=>{
 // Each update costs 30 ms of real time: 3x asks for one every 16.7 ms.
 const slow=speedRun(3,{updates:20,lateBy:30});
 const gaps=slow.ticks.slice(1).map((t,i)=>t.tick-slow.ticks[i].tick);
 // Missed expiries collapse into one delivery: never two deliveries closer than one interval.
 assert.ok(gaps.every(g=>g===90),gaps);assert.ok(Math.abs(slow.real-20*30)<=30,slow.real);
});

test('real timers make progress without exceeding the elapsed game-time budget',async()=>{
 const rates={};
 for(const rate of [1,2,3]){
  const memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),speed=createBrowserGameSpeed({now:()=>performance.now()});
  const platform=createBrowserMessagePlatform(memory,{now:speed.now,periodic:true,getCursorPosition:()=>({x:0,y:0}),
   schedule:(fn,ms)=>{const due=speed.now()+ms;return setTimeout(()=>{speed.reach(due);fn();},speed.delay(ms));},cancel:id=>clearTimeout(id)});
  let count=0;const hwnd=platform.createWindow(()=>{count++;});speed.set(rate);
  const started=performance.now();platform.hostServices.setTimer(hwnd,1003,50,null);await new Promise(r=>setTimeout(r,2000));const elapsed=performance.now()-started;platform.dispose();
  rates[rate]=count*1000/elapsed;
  assert.ok(count>0,`${rate}x made no progress`);
  assert.ok(count*50<=elapsed*rate+1e-7,`${rate}x: ${count} updates in ${elapsed} ms`);
 }
 // Actual throughput depends on host load; separate real-time windows cannot
 // reliably order the rates. The deterministic tests above prove their scaling.
 console.log('real-timer rates',JSON.stringify(rates));
});

test('a speed change re-arms the pending wake at the new rate',()=>{
 const memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});let real=0;const jobs=[];
 const speed=createBrowserGameSpeed({now:()=>real});
 const platform=createBrowserMessagePlatform(memory,{now:speed.now,periodic:true,getCursorPosition:()=>({x:0,y:0}),schedule:(fn,ms)=>{const job={at:real+speed.delay(ms),fn};jobs.push(job);return job;},cancel:job=>jobs.splice(jobs.indexOf(job),1)});
 speed.subscribe(()=>platform.retime());
 const hwnd=platform.createWindow(()=>{});platform.hostServices.setTimer(hwnd,1003,50,null);assert.deepEqual(jobs.map(j=>j.at),[50]);
 real=10;speed.set(2);assert.deepEqual(jobs.map(j=>j.at),[30],'40 tick ms left take 20 real ms');
 platform.retime();assert.equal(jobs.length,1,'retime keeps one wake');platform.dispose();
});

test('in-between phases per update follow the game speed',()=>{
 assert.deepEqual([[60,1],[60,2],[60,3],[40,1],[40,2],[40,3],[20,1],[20,2],[20,3]].map(([f,s])=>browserFramePhaseRate(f,s)),[60,40,20,40,20,20,20,20,20]);
 assert.deepEqual(browserFramePhases(browserFramePhaseRate(60,2)),[0.5]);
});

// Minimal DOM: the operations the menu platform performs.
function element(doc,tag){
 const e={tag,ownerDocument:doc,style:{},dataset:{},children:[],attributes:{},listeners:{},disabled:false,offsetLeft:0,parent:null,textContent:'',
  setAttribute(k,v){this.attributes[k]=String(v);},getAttribute(k){return this.attributes[k]??null;},
  appendChild(c){c.parent=this;this.children.push(c);return c;},remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);},
  replaceWith(n){const i=this.parent.children.indexOf(this);n.parent=this.parent;this.parent.children[i]=n;},
  addEventListener(type,fn){this.listeners[type]=fn;},removeEventListener(){},focus(){},
  querySelector(){return null;},click(){this.listeners.click?.();}};
 return e;
}
function harness({config={},i18n,state={rate:1,paused:false,canPause:true,canResume:false}}={}){
 const doc={addEventListener(){},removeEventListener(){},defaultView:{addEventListener(){},removeEventListener(){}},createElement:tag=>element(doc,tag)},root=element(doc,'div');root.parentElement={clientHeight:500};
 const sent=[],chosen=[],options={},handle={},current={...state};
 const trees=new Map([[handle,[{text:'&Options',id:null,flags:0,children:options}]],[options,[{text:'&Sound',id:40001,flags:0}]]]);
 const platform=createBrowserApplicationMenuPlatform({menuItems:h=>trees.get(h)},{uiConfiguration:config,i18n,gameSpeed:{state:()=>({...current}),choose:speed=>chosen.push(speed)},sendMessage:(...a)=>sent.push(a)});
 platform.attachMenu(handle,root,{});
 const open=()=>{root.children[0].click();return root.children.at(-1);};
 const speeds=panel=>{const sub=panel.children.find(c=>c.dataset?.uiControl==='menu.options.game_speed');if(!sub)return null;sub.click();return panel.children.find(c=>c.tag==='div').children;};
 return {sent,chosen,current,open,speeds};
}

test('Options gains a port-only Game Speed submenu with radio rows',()=>{
 const h=harness(),panel=h.open();
 assert.ok(panel.children.some(c=>c.textContent==='Sound'),'original items are kept');
 const items=h.speeds(panel);
 assert.deepEqual(items.map(i=>i.dataset.uiCommand),['61300','61301','61302','61303']);
 assert.deepEqual(items.map(i=>i.dataset.uiControl),['menu.options.game_speed.pause','menu.options.game_speed.normal','menu.options.game_speed.2x','menu.options.game_speed.3x']);
 assert.deepEqual(items.map(i=>i.textContent),['Pause','✓ Normal','2x','3x']);
 assert.deepEqual(items.map(i=>i.getAttribute('aria-checked')),['false','true','false','false']);
 assert.ok(items.every(i=>i.getAttribute('role')==='menuitemradio'));
 assert.deepEqual(BROWSER_GAME_SPEED_MENU.items.map(i=>i.speed),[0,1,2,3]);
});

test('localized Game Speed choices keep numeric rates, checkmarks and original policy keys',()=>{
 const messages={'menu.speed.title':'Pace & timing','menu.speed.pause':'Stop','menu.speed.normal':'Default','menu.speed.double':'Twice','menu.speed.triple':'Triple'};
 const h=harness({i18n:createBrowserI18n({messages}),config:{disabled:['menu.options.game_speed.pause']}}),panel=h.open();
 assert.equal(panel.children.find(c=>c.dataset.uiControl==='menu.options.game_speed').textContent,'Pace & timing');
 const rows=h.speeds(panel);assert.deepEqual(rows.map(c=>c.textContent),['Stop','✓ Default','Twice','Triple']);
 assert.equal(rows[0].disabled,true);rows[0].click();rows[2].click();assert.deepEqual(h.chosen,[2]);
});

test('choosing a row asks the Application and never reaches the native window',()=>{
 const h=harness(),before=h.sent.length;
 h.speeds(h.open())[3].click();h.speeds(h.open())[0].click();
 assert.deepEqual(h.chosen,[3,0]);assert.ok(h.sent.slice(before).every(([,message])=>message!==0x111),'no WM_COMMAND for port commands');
});

test('the check follows the Debug pause and the current speed',()=>{
 const paused=harness({state:{rate:2,paused:true,canPause:false,canResume:true}});
 assert.deepEqual(paused.speeds(paused.open()).map(i=>i.getAttribute('aria-checked')),['true','false','false','false']);
 const fast=harness({state:{rate:2,paused:false,canPause:true,canResume:false}});
 assert.deepEqual(fast.speeds(fast.open()).map(i=>i.textContent),['Pause','Normal','✓ 2x','3x']);
 // Busy (a save or dialog): Pause cannot start and a paused game cannot resume.
 const busy=harness({state:{rate:1,paused:false,canPause:false,canResume:false}}),rows=busy.speeds(busy.open());
 assert.deepEqual(rows.map(i=>i.disabled),[true,false,false,false]);rows[0].click();assert.deepEqual(busy.chosen,[]);
 const busyPaused=harness({state:{rate:1,paused:true,canPause:false,canResume:false}});
 assert.deepEqual(busyPaused.speeds(busyPaused.open()).map(i=>i.disabled),[false,true,true,true]);
});

test('Game Speed follows PETZ_UI_HIDDEN and PETZ_UI_DISABLED',()=>{
 const hidden=harness({config:{hidden:['menu.options.game_speed']}});assert.equal(hidden.speeds(hidden.open()),null,'the submenu can be hidden');
 const row=harness({config:{hidden:['command.61302']}});assert.deepEqual(row.speeds(row.open()).map(i=>i.textContent),['Pause','✓ Normal','3x']);
 const path=harness({config:{hidden:['menu.options.game_speed.pause']}});assert.deepEqual(path.speeds(path.open()).map(i=>i.dataset.uiCommand),['61301','61302','61303']);
 const disabled=harness({config:{disabled:['command.61303']}}),items=disabled.speeds(disabled.open());
 assert.equal(items[3].disabled,true);items[3].click();assert.deepEqual(disabled.chosen,[],'a disabled speed cannot be chosen');
 const all=harness({config:{disabled:['menu.options.game_speed']}}),sub=all.open().children.find(c=>c.dataset?.uiControl==='menu.options.game_speed');
 assert.equal(sub.disabled,true);
});

test("a held world's wait does not pass on the tick clock: it stands still, then goes on from where it stopped",()=>{
 let real=1000;const speed=createBrowserGameSpeed({now:()=>real});
 assert.equal(speed.now(),1000);speed.freeze();real=1400;assert.equal(speed.now(),1000);real=9000;assert.equal(speed.now(),1000);
 speed.thaw();assert.equal(speed.now(),1000);real=9050;assert.equal(speed.now(),1050);
 // holds nest; a speed chosen during a hold applies from its end; reach() cannot move a held clock
 speed.set(2);real=9100;assert.equal(speed.now(),1150);speed.freeze();speed.freeze();real=9500;speed.reach(5000);assert.equal(speed.now(),1150);speed.set(3);speed.thaw();real=9900;assert.equal(speed.now(),1150);
 speed.thaw();assert.equal(speed.now(),1150);real=10000;assert.equal(speed.now(),1450);
 assert.throws(()=>speed.thaw(),/no hold to end/);
});
