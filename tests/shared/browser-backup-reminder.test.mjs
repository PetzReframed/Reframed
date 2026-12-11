// The backup reminder (port addition, web/shared/browser-backup-reminder.js), the one window both
// games show in place of the hourly notice: its countdown on an injected time of day (a kept stamp, so it carries on
// while the game is closed), the length that is kept the moment it is chosen, the window (not modal, in a holder that
// takes no press), "Don't show this again", Download with the flow of Backup's window (the second press included),
// one window at a time, and opening it at once for Debug Options. Then how each game uses it, read from its source.
// The page is a small model: elements with children and listeners. Oddballz's row and page are
// tests/oddballz/oddballz-backup-page.test.mjs; Petz 5's Debug Options button is tests/petz/browser-options-panels.test.mjs.
import test from 'node:test';import assert from 'node:assert/strict';import {existsSync,readFileSync} from 'node:fs';
import {BACKUP_REMINDER_MINUTES,BACKUP_REMINDER_DEFAULT_MINUTES,BACKUP_REMINDER_SETTLE_MS,createBackupReminderInterval,createBackupReminderClock,createBrowserBackupReminder} from '../../web/shared/browser-backup-reminder.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {BROWSER_GAME_TOP} from '../../web/shared/browser-game-area.js';
import {BROWSER_BACKUP_REMINDER_INTERVAL_KEY,BROWSER_BACKUP_REMINDER_STARTED_KEY} from '../../web/petz/browser-general-options-extension.js';
import {browserSettingsBackupKey} from '../../web/petz/browser-player-backup.js';
import {oddballzSettingsKey,ODDBALLZ_BACKUP_REMINDER_STARTED_KEY} from '../../web/oddballz/storage.js';
const english=JSON.parse(readFileSync(new URL('../../web/content/ui-en.json',import.meta.url),'utf8')),source=name=>readFileSync(new URL('../../'+name,import.meta.url),'utf8');
// T0: a time of day (milliseconds, as Date.now gives it) for the injected clocks.
const settle=()=>new Promise(resolve=>setImmediate(resolve)),MINUTE=60000,T0=1800000000000;
function dom(){
 // modal: what the page's modal windows are now, each {getClientRects()} (shown when it has a box).
 const doc={activeElement:null,adoptedStyleSheets:[],modal:[],defaultView:{CSSStyleSheet:class{replaceSync(text){this.text=text;}}},querySelectorAll(selector){doc.asked=selector;return doc.modal;}};
 doc.createElement=tag=>({tag,ownerDocument:doc,style:{},dataset:{},attributes:{},children:[],listeners:new Map(),disabled:false,checked:false,tabIndex:0,value:'',textContent:'',parentElement:null,
  appendChild(child){child.parentElement=this;this.children.push(child);return child;},remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;},
  setAttribute(k,v){this.attributes[k]=v;},getAttribute(k){return this.attributes[k];},contains(node){for(let n=node;n;n=n.parentElement)if(n===this)return true;return false;},
  get isConnected(){return this===doc.root||Boolean(this.parentElement?.isConnected);},addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);},removeEventListener(){},
  fire(type,event={}){event.preventDefault??=()=>{event.prevented=true;};event.stopPropagation??=()=>{event.stopped=true;};for(const fn of this.listeners.get(type)??[])fn(event);return event;},
  focus(){doc.activeElement=this;},all(out=[]){for(const child of this.children){out.push(child);child.all(out);}return out;}});
 doc.root=doc.createElement('main');const prior=doc.createElement('canvas');doc.root.appendChild(prior);prior.focus();return{doc,container:doc.root,prior};
}
const memory=(values=new Map())=>({values,getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,String(value))});
const switchOf=(on=true)=>{const listeners=new Set();return{get enabled(){return on;},set(value){value=value===true;if(value===on)return;on=value;for(const listener of listeners)listener(value);},subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);}};};
// time.now: the injected time of day (at: where it starts). started: the files whose download started; asked: for each
// try, whether it was made in a press of Download itself; gate.allow false is a browser that lets no download start now.
// can.show: the page's allowed(). modalSelector false: a browser whose CSS has no ":modal" (it says so through
// CSS.supports). stored: the game's kept values (the length under game.interval, the stamp under game.started); kept:
// a storage of the test's own in their place.
function fixture({backup=async()=>({file:{name:'made.zip'}}),on=true,stored=new Map(),kept=null,at=T0,t=key=>key,modalSelector=true,...options}={}){
 const f=dom(),time={now:at},started=[],asked=[],gate={allow:true},can={show:true},storage=kept??memory(stored),setting=switchOf(on),interval=createBackupReminderInterval({storage,key:'game.interval'});
 f.doc.defaultView.CSS={supports:query=>query==='selector(dialog:modal)'&&modalSelector};
 const api=createBrowserBackupReminder({container:f.container,i18n:{t},setting,interval,backup,allowed:()=>can.show,now:()=>time.now,storage,startedKey:'game.started',download:(view,file,pressed)=>{assert.equal(view,f.doc.defaultView);asked.push(pressed);if(!gate.allow)return false;started.push(file);return true;},...options});
 const holder=()=>f.container.children.find(node=>node.dataset.browserOptions==='backup-reminder'),holders=()=>f.container.children.filter(node=>node.dataset.browserOptions==='backup-reminder'),all=()=>holder()?.all()??[];
 const find=tag=>all().filter(node=>node.tag===tag),download=()=>find('button').find(node=>node.textContent==='transfer.download'),x=()=>find('button').find(node=>node.className==='nd-close');
 return{...f,api,time,started,asked,gate,can,storage,setting,interval,holder,holders,all,find,download,x,select:()=>find('select')[0],never:()=>find('input')[0],dialog:()=>holder()?.children[0],status:()=>find('p').find(node=>node.attributes.role==='status').textContent};
}

test('the countdown is the time of day passed since a kept stamp, against the length chosen now; it waits while it cannot show and stays due until it is restarted',()=>{
 let now=T0,minutes=60,ready=true;const kept=memory(),stamp=()=>kept.values.get('game.started'),clock=createBackupReminderClock({minutes:()=>minutes,now:()=>now,storage:kept,key:'game.started'}),can=()=>ready;
 // The first start ever: the stamp is written then, so a new player is not met by a reminder.
 assert.equal(clock.sample(can),false);assert.deepEqual([...kept.values],[['game.started',String(T0)]]);assert.equal(clock.started(),T0);
 now+=60*MINUTE-1;assert.equal(clock.sample(can),false);
 // Due, but the page cannot show it: it waits, however long, and then one is shown. Being due moves no stamp.
 ready=false;now+=1;assert.equal(clock.sample(can),false);now+=240*MINUTE;assert.equal(clock.sample(can),false);
 ready=true;assert.equal(clock.sample(can),true);assert.equal(clock.sample(can),true,'due until it is restarted');assert.equal(stamp(),String(T0));
 // Restarted (the window closed): this moment is written, and the length is counted from it.
 clock.restart();const since=now;assert.equal(stamp(),String(since));assert.equal(clock.sample(can),false);
 // Another length moves no stamp: it is measured from the same moment.
 minutes=15;now=since+15*MINUTE-1;assert.equal(clock.sample(can),false);now+=1;assert.equal(clock.sample(can),true);
 minutes=120;assert.equal(clock.sample(can),false);now=since+120*MINUTE;assert.equal(clock.sample(can),true);assert.deepEqual([clock.started(),stamp()],[since,String(since)]);
 // A backup made another way restarts it before it is due.
 clock.restart();now+=119*MINUTE;clock.restart();now+=119*MINUTE;assert.equal(clock.sample(can),false);now+=MINUTE;assert.equal(clock.sample(can),true);
 // Without a length, a time or a storage of its own: an hour, the real time of day, kept for the visit.
 const real=createBackupReminderClock();assert.equal(real.sample(()=>true),false);assert.ok(Math.abs(real.started()-Date.now())<60000);
});

test('the countdown carries on while the game is closed: a page that starts later measures from the kept stamp, and a stamp that cannot be right counts as now',()=>{
 let now=T0;const kept=memory(),stamp=()=>kept.values.get('game.started'),make=()=>createBackupReminderClock({minutes:()=>60,now:()=>now,storage:kept,key:'game.started'}),yes=()=>true;
 make().restart();
 // Started again after half the length: due after the other half.
 now+=30*MINUTE;const second=make();assert.equal(second.sample(yes),false);assert.deepEqual([second.started(),stamp()],[T0,String(T0)],'a start moves no stamp');
 now+=30*MINUTE-1;assert.equal(second.sample(yes),false);now+=1;assert.equal(second.sample(yes),true);
 // Closed for a day: due as soon as it is asked (the reminder itself gives the game a moment first).
 now+=24*60*MINUTE;assert.equal(make().sample(yes),true);assert.equal(stamp(),String(T0));
 // A stamp later than now (the computer's clock was set back): now, rewritten.
 kept.values.set('game.started',String(now+24*60*MINUTE));const back=make();assert.equal(back.sample(yes),false);assert.equal(stamp(),String(now));
 now+=60*MINUTE;assert.equal(back.sample(yes),true);
 // The clock set back while the page is open.
 now-=10*60*MINUTE;assert.equal(back.sample(yes),false);assert.equal(stamp(),String(now));
 // A stamp that cannot be read: now, rewritten.
 for(const bad of ['','soon','12.5','-5','1e3',' 17','NaN','9'.repeat(40)]){kept.values.set('game.started',bad);const fresh=make();assert.equal(fresh.sample(yes),false,bad);assert.equal(stamp(),String(now),bad);}
 // No storage, or one that refuses: the countdown is kept for the visit, as before.
 for(const storage of [null,{getItem(){throw Error('denied');},setItem(){throw Error('full');}}]){
  let time=T0;const visit=createBackupReminderClock({minutes:()=>60,now:()=>time,storage,key:'game.started'});
  assert.equal(visit.sample(yes),false);time+=60*MINUTE-1;assert.equal(visit.sample(yes),false);time+=1;assert.equal(visit.sample(yes),true);
  visit.restart();assert.equal(visit.sample(yes),false);time+=60*MINUTE;assert.equal(visit.sample(yes),true);
 }
});

test('the length is one of the eight, an hour unless chosen, kept the moment it is set under the game\'s own key and read by the next page',()=>{
 assert.deepEqual([...BACKUP_REMINDER_MINUTES],[15,30,60,120,180,240,300,360]);assert.equal(BACKUP_REMINDER_DEFAULT_MINUTES,60);assert.ok(Object.isFrozen(BACKUP_REMINDER_MINUTES));
 const storage=memory(),first=createBackupReminderInterval({storage,key:'game.interval'});
 assert.equal(first.minutes,60);assert.equal(storage.values.size,0,'the default is not written');
 first.set(30);assert.deepEqual([first.minutes,[...storage.values]],[30,[['game.interval','30']]]);
 first.set('240');assert.deepEqual([first.minutes,storage.values.get('game.interval')],[240,'240'],'the drop-down gives its value as text');
 for(const bad of [45,0,-15,'soon',null,undefined,NaN,361])first.set(bad);assert.deepEqual([first.minutes,storage.values.get('game.interval')],[240,'240']);
 assert.equal(createBackupReminderInterval({storage,key:'game.interval'}).minutes,240);assert.equal(createBackupReminderInterval({storage,key:'other.interval'}).minutes,60,'each game has its own key');
 for(const kept of ['45','','abc','60.5','1e2'])assert.equal(createBackupReminderInterval({storage:memory(new Map([['k',kept]])),key:'k'}).minutes,60,kept);
 // No storage, or one that refuses: the choice lasts for the visit.
 const none=createBackupReminderInterval({key:'k'});none.set(15);assert.equal(none.minutes,15);
 const refused=createBackupReminderInterval({storage:{getItem(){throw Error('denied');},setItem(){throw Error('full');}},key:'k'});assert.equal(refused.minutes,60);refused.set(120);assert.equal(refused.minutes,120);
});

test('the window: a classic one in the middle of the game area that takes no press beside it, with the sentence, the lengths, the box, Download and the caption\'s X',()=>{
 const f=fixture({t:createBrowserI18n().t});assert.equal(f.holder(),undefined,'nothing is shown until it is due or asked for');
 assert.equal(f.api.open(),true);assert.equal(f.api.shown,true);
 const holder=f.holder(),dialog=f.dialog();
 // The holder: over the shown game area, centring its window, under the options panels, and never in the way of a press.
 assert.deepEqual([holder.parentElement===f.container,holder.style.position,holder.style.inset,holder.style.display,holder.style.alignItems,holder.style.justifyContent,holder.style.zIndex,holder.style.pointerEvents],[true,'absolute',BROWSER_GAME_TOP+'px 0 0','flex','center','center','9999','none']);
 // The window: a port panel (the phone layout and the game's modal dialogs treat it as one), not modal, named.
 assert.deepEqual([dialog.className,dialog.dataset.portPanel,dialog.attributes.role,dialog.attributes['aria-label'],dialog.attributes['aria-modal'],dialog.style.pointerEvents,dialog.tabIndex],['nd-window nd-frame3','true','dialog',english['backup.reminder.title'],undefined,'auto',-1]);
 const caption=dialog.children[0];assert.deepEqual([caption.className,caption.textContent,caption.listeners.get('pointerdown')?.length],['nd-caption nd-has-close',english['backup.reminder.title'],1],'the caption names it and moves it');
 assert.equal(f.doc.activeElement,f.prior,'the game keeps the keyboard');
 assert.ok(f.all().some(node=>node.tag==='p'&&node.textContent===english['backup.reminder']));
 assert.doesNotMatch(english['backup.reminder'],/File|menu/i,'the sentence points at the window\'s own Download');assert.match(english['backup.reminder'],/Download/);
 // "Remind me again in:" with the eight lengths, an hour chosen.
 const select=f.select();assert.deepEqual([select.className,select.attributes['aria-label'],select.parentElement.tag,select.parentElement.children[0].textContent],['nd-combo',english['backup.reminder.again'],'label','Remind me again in:']);
 assert.deepEqual(select.children.map(option=>[option.value,option.textContent]),[['15','15 minutes'],['30','30 minutes'],['60','1 hour'],['120','2 hours'],['180','3 hours'],['240','4 hours'],['300','5 hours'],['360','6 hours']]);assert.equal(select.value,'60');
 // "Don't show this again", unticked; Download; the caption's X. No Close or OK button.
 const never=f.never();assert.deepEqual([never.type,never.checked,never.attributes['aria-label'],never.parentElement.children[1].textContent],['checkbox',false,'Don\'t show this again','Don\'t show this again']);
 assert.deepEqual(f.find('button').map(node=>[node.className,node.attributes['aria-label']??node.textContent,node.disabled]),[['nd-close',english['transfer.close'],false],['nd-push',english['transfer.download'],false]]);
 assert.equal(f.status(),'');
 // On a small screen its controls are 44-pixel touch targets (a constructed sheet, installed once).
 const sheet=f.doc.adoptedStyleSheets.find(made=>made.text.includes('[data-browser-options=backup-reminder]'));assert.match(sheet.text,/^@media\(max-width:1055px\)\{/);assert.match(sheet.text,/min-height:44px/);assert.match(sheet.text,/select\.nd-combo\{height:44px/);
 f.x().fire('click');f.api.open();assert.equal(f.doc.adoptedStyleSheets.filter(made=>made.text.includes('backup-reminder')).length,1);
});

test('what is pressed or typed in the window stays in it, and Escape there closes it; the keyboard goes back to the game',()=>{
 const f=fixture();f.api.open();const dialog=f.dialog();
 for(const type of ['pointerdown','pointerup','pointermove','click','wheel','keyup'])assert.equal(dialog.fire(type).stopped,true,type);
 const typed=dialog.fire('keydown',{key:'a'});assert.deepEqual([typed.stopped,typed.prevented,f.api.shown],[true,undefined,true]);
 // The player pressed into the window: it has the keyboard, and gives it back where it was when it closes.
 f.download().focus();const escape=dialog.fire('keydown',{key:'Escape'});assert.deepEqual([escape.stopped,escape.prevented,f.api.shown,f.holder()],[true,true,false,undefined]);
 assert.equal(f.doc.activeElement,f.prior);
 // Closed while the game has the keyboard: nothing takes it.
 f.api.open();const other=f.doc.createElement('button');f.container.appendChild(other);other.focus();f.x().fire('click');assert.equal(f.doc.activeElement,other);
});

test('it opens when the setting is on, the time has come, the game can be backed up and no modal window is open; otherwise it waits and opens when it can',()=>{
 const f=fixture();
 assert.equal(f.api.sample(),false);f.time.now+=60*MINUTE-1;assert.equal(f.api.sample(),false);assert.equal(f.holder(),undefined);
 // Due while the page cannot show it (hidden, saving, a deployment's restriction): it waits.
 f.can.show=false;f.time.now+=1;assert.equal(f.api.sample(),false);f.time.now+=30*MINUTE;assert.equal(f.api.sample(),false);
 // Due while a modal dialog, a panel or Backup's or Restore's window is open: it waits.
 const open={getClientRects:()=>[{}]},closed={getClientRects:()=>[]};
 f.can.show=true;f.doc.modal=[closed,open];assert.equal(f.api.sample(),false);assert.equal(f.doc.asked,'dialog:modal,[aria-modal="true"],dialog[data-player-transfer]');assert.equal(f.holder(),undefined);
 // One that is in the page but not shown (a closed dialog) holds nothing back.
 f.doc.modal=[closed];assert.equal(f.api.sample(),true);assert.equal(f.holders().length,1);
 // A browser without ":modal" is asked for the page's own marks alone (an unknown selector would throw).
 const old=fixture({modalSelector:false});old.api.restart();old.time.now+=60*MINUTE;old.doc.modal=[open];assert.equal(old.api.sample(),false);assert.equal(old.doc.asked,'[aria-modal="true"],dialog[data-player-transfer]');
 // Never a second one, however long it stays open.
 f.time.now+=600*MINUTE;assert.equal(f.api.sample(),false);assert.equal(f.api.open(),false);assert.equal(f.holders().length,1);
 // Closed: the chosen length is counted from that moment.
 f.x().fire('click');assert.equal(f.holder(),undefined);f.time.now+=60*MINUTE-1;assert.equal(f.api.sample(),false);f.time.now+=1;assert.equal(f.api.sample(),true);
 // The setting off: nothing opens, however late; on again: the clock starts anew.
 f.x().fire('click');f.setting.set(false);f.time.now+=600*MINUTE;assert.equal(f.api.sample(),false);
 f.setting.set(true);assert.equal(f.api.sample(),false);f.time.now+=60*MINUTE-1;assert.equal(f.api.sample(),false);f.time.now+=1;assert.equal(f.api.sample(),true);
 // A backup made another way (the page calls restart) puts the next one a whole length away.
 f.x().fire('click');f.time.now+=59*MINUTE;f.api.restart();f.time.now+=59*MINUTE;assert.equal(f.api.sample(),false);f.time.now+=MINUTE;assert.equal(f.api.sample(),true);
});

test('a changed length is kept at once, counted from the close and chosen in the window next time',()=>{
 const f=fixture();f.api.open();const select=f.select();
 select.value='15';select.fire('change');assert.deepEqual([f.interval.minutes,f.storage.values.get('game.interval')],[15,'15'],'kept before the window closes');
 f.x().fire('click');f.time.now+=15*MINUTE-1;assert.equal(f.api.sample(),false);f.time.now+=1;assert.equal(f.api.sample(),true);
 assert.equal(f.select().value,'15');
 // A page that starts again on the same storage has it too.
 const next=fixture({stored:f.storage.values});next.api.open();assert.equal(next.select().value,'15');
 next.select().value='360';next.select().fire('change');next.x().fire('click');next.time.now+=360*MINUTE-1;assert.equal(next.api.sample(),false);next.time.now+=1;assert.equal(next.api.sample(),true);
});

test('the game opening again starts no countdown anew: the rest of the length is waited, and a reminder that is already due waits until the game has settled',()=>{
 assert.equal(BACKUP_REMINDER_SETTLE_MS,60000);
 // The first start ever: the stamp is written at once, and the first reminder is a whole length away.
 const first=fixture(),stamp=()=>first.storage.values.get('game.started');assert.equal(stamp(),undefined);
 first.api.begin();assert.equal(stamp(),String(T0));
 first.time.now+=BACKUP_REMINDER_SETTLE_MS;assert.equal(first.api.sample(),false);first.time.now=T0+60*MINUTE-1;assert.equal(first.api.sample(),false);first.time.now+=1;assert.equal(first.api.sample(),true);
 first.x().fire('click');const closed=first.time.now;assert.equal(stamp(),String(closed),'the window closed: the countdown starts here');
 // The game is closed, and opened again after half the length: the reminder comes after the other half.
 const half=fixture({stored:first.storage.values,at:closed+30*MINUTE});half.api.begin();assert.equal(stamp(),String(closed),'a start moves no stamp');
 half.time.now+=BACKUP_REMINDER_SETTLE_MS;assert.equal(half.api.sample(),false);half.time.now=closed+60*MINUTE-1;assert.equal(half.api.sample(),false);half.time.now+=1;assert.equal(half.api.sample(),true);
 // The game closes with the reminder open (close): nothing was answered, so the stamp stays.
 half.api.close();assert.deepEqual([half.holder(),stamp()],[undefined,String(closed)]);
 // Opened again hours later, it is due at the start: not at once, but once the game has played for the settled time.
 const late=fixture({stored:first.storage.values,at:closed+10*60*MINUTE});late.api.begin();
 assert.equal(late.api.sample(),false,'not at once');late.time.now+=BACKUP_REMINDER_SETTLE_MS-1;assert.equal(late.api.sample(),false);assert.equal(late.holder(),undefined);
 late.time.now+=1;assert.equal(late.api.sample(),true);assert.equal(stamp(),String(closed));
 // The same page, its game closed and run again: settled again.
 late.api.close();late.api.begin();assert.equal(late.api.sample(),false);late.time.now+=BACKUP_REMINDER_SETTLE_MS;assert.equal(late.api.sample(),true);
 // Debug Options opens it at once even in those first seconds.
 const asked=fixture({stored:first.storage.values,at:late.time.now});asked.api.begin();assert.equal(asked.api.sample(),false);assert.equal(asked.api.open(),true);
 // A clock set back far beyond the start settles nothing for hours: the game is not kept quiet by it.
 const back=fixture({stored:new Map([['game.started',String(T0)]]),at:T0+10*60*MINUTE});back.api.begin();back.time.now-=5*60*MINUTE;assert.equal(back.api.sample(),true);
});

test('the stamp moves when the player closes the window, when a backup is made another way and when the reminders are turned on again; never for a chosen length',()=>{
 const f=fixture(),stamp=()=>f.storage.values.get('game.started');f.api.begin();assert.equal(stamp(),String(T0));
 // Another length, chosen five minutes in: the stamp stays, and the new length is measured from it.
 f.time.now+=5*MINUTE;f.api.open();f.select().value='15';f.select().fire('change');assert.equal(stamp(),String(T0));
 f.api.close();assert.equal(stamp(),String(T0));f.time.now=T0+15*MINUTE-1;assert.equal(f.api.sample(),false);f.time.now+=1;assert.equal(f.api.sample(),true);
 // X: here.
 f.time.now+=MINUTE;f.x().fire('click');assert.equal(stamp(),String(f.time.now));
 // A backup made another way (the page calls restart): here.
 f.time.now+=MINUTE;f.api.restart();assert.equal(stamp(),String(f.time.now));
 // "Don't show this again": off. Hours later the reminders are turned on again: the countdown starts then.
 f.time.now+=MINUTE;f.api.open();f.never().checked=true;f.dialog().fire('keydown',{key:'Escape'});const off=f.time.now;assert.deepEqual([f.setting.enabled,stamp()],[false,String(off)]);
 f.time.now+=600*MINUTE;assert.equal(f.api.sample(),false);assert.equal(stamp(),String(off));
 f.setting.set(true);assert.equal(stamp(),String(f.time.now));assert.equal(f.api.sample(),false);f.time.now+=15*MINUTE-1;assert.equal(f.api.sample(),false);f.time.now+=1;assert.equal(f.api.sample(),true);
 // Turned off elsewhere while the window is open: the window goes, the stamp stays.
 const before=stamp();f.time.now+=MINUTE;f.setting.set(false);assert.deepEqual([f.holder(),stamp()],[undefined,before]);
 // A browser that keeps nothing: the countdown is this visit's, as it was before the stamp.
 const visit=fixture({kept:{getItem(){throw Error('denied');},setItem(){throw Error('full');}}});visit.api.begin();
 visit.time.now+=60*MINUTE-1;assert.equal(visit.api.sample(),false);visit.time.now+=1;assert.equal(visit.api.sample(),true);
 visit.x().fire('click');visit.time.now+=60*MINUTE-1;assert.equal(visit.api.sample(),false);visit.time.now+=1;assert.equal(visit.api.sample(),true);
});

test('"Don\'t show this again" turns the game\'s setting off when the player closes the window, by X, Escape or a download',async()=>{
 for(const leave of ['x','escape','download']){
  const f=fixture(),changes=[];f.setting.subscribe(value=>changes.push(value));f.api.open();f.never().checked=true;
  assert.deepEqual([f.setting.enabled,changes],[true,[]],leave+': ticking alone changes nothing');
  if(leave==='x')f.x().fire('click');else if(leave==='escape')f.dialog().fire('keydown',{key:'Escape'});else{f.download().fire('click');await settle();}
  assert.deepEqual([f.setting.enabled,changes,f.holder()],[false,[false],undefined],leave);
  f.time.now+=600*MINUTE;assert.equal(f.api.sample(),false,leave+': no more reminders');
 }
 // Unticked: the setting stays on.
 const kept=fixture();kept.api.open();kept.x().fire('click');assert.equal(kept.setting.enabled,true);
 // The game closing it (close) is not the player: a ticked box does not count.
 const closed=fixture();closed.api.open();closed.never().checked=true;closed.api.close();assert.deepEqual([closed.setting.enabled,closed.holder(),closed.api.shown],[true,undefined,false]);closed.api.close();
 // The setting turned off elsewhere while the window is open: the window goes.
 const off=fixture();off.api.open();off.setting.set(false);assert.equal(off.holder(),undefined);
});

test('Download makes the backup in the press and closes the window once the download has started',async()=>{
 const pending=[];let calls=0;const f=fixture({backup:()=>{calls++;return new Promise(resolve=>pending.push(resolve));}});f.api.open();await settle();
 assert.deepEqual([calls,f.status()],[0,''],'nothing is made when it opens');
 const get=f.download();get.focus();get.fire('click');await settle();
 assert.deepEqual([calls,f.status(),get.disabled,f.x().disabled],[1,'transfer.preparing',true,false]);
 get.fire('click');await settle();assert.equal(calls,1,'a press meanwhile does nothing');
 const file={name:'made.zip'};pending.shift()({file});await settle();
 assert.deepEqual([f.started,f.asked,f.holder(),f.api.shown],[[file],[false],undefined,false]);assert.equal(f.doc.activeElement,f.prior);
 // The next reminder is counted from that close.
 f.time.now+=60*MINUTE-1;assert.equal(f.api.sample(),false);f.time.now+=1;assert.equal(f.api.sample(),true);
});

test('when the browser no longer lets a download start, the made file is kept, the window stays and says so, and the next press downloads it without making it again',async()=>{
 let calls=0;const file={name:'slow.zip'},f=fixture({backup:async()=>{calls++;return{file};}});f.api.open();f.gate.allow=false;
 const get=f.download();get.focus();get.fire('click');await settle();
 assert.deepEqual([calls,f.started,f.asked,f.status(),get.disabled,f.api.shown,f.doc.activeElement===get],[1,[],[false],'transfer.ready',false,true,true]);
 get.fire('click');await settle();assert.deepEqual([calls,f.started,f.asked,f.status()],[1,[],[false,true],'transfer.ready'],'still refused: still kept');
 f.gate.allow=true;get.fire('click');await settle();
 assert.deepEqual([calls,f.started,f.asked,f.holder()],[1,[file],[false,true,true],undefined],'the press itself starts the kept file\'s download, and the window closes');
 // The real texts.
 assert.equal(english['transfer.ready'],'Your backup is ready. Press Download to keep a copy outside this browser.');assert.equal(english['transfer.preparing'],'Preparing backup…');
});

test('a failure or nothing to back up leaves its reason in the window and Download enabled',async()=>{
 for(const [made,said]of[[async()=>{throw Error('no room');},'no room'],[()=>{throw Error('at once');},'at once'],[async()=>null,'backup.none'],[async()=>false,'backup.none'],[async()=>({file:null,said:'nothing for that game'}),'nothing for that game']]){
  const f=fixture({backup:made});f.api.open();f.download().fire('click');await settle();
  assert.deepEqual([f.status(),f.download().disabled,f.started,f.api.shown],[said,false,[],true],said);
 }
 // A game's own sentence for nothing to back up.
 const own=fixture({backup:async()=>null,none:'oddballz.backup.none'});own.api.open();own.download().fire('click');await settle();assert.equal(own.status(),'oddballz.backup.none');
 // A game's own reminder sentence.
 const worded=fixture({sentence:'oddballz.backup.reminder'});worded.api.open();assert.ok(worded.find('p').some(node=>node.textContent==='oddballz.backup.reminder'));
 // Closed while the backup is made: the late result is dropped, nothing is downloaded and nothing opens.
 let finish;const late=fixture({backup:()=>new Promise(resolve=>finish=resolve)});late.api.open();late.download().fire('click');await settle();late.x().fire('click');finish({file:{name:'late.zip'}});await settle();
 assert.deepEqual([late.started,late.holder()],[[],undefined]);
});

test('opening it at once (Debug Options) ignores the clock, the setting and what the page allows, and still never opens a second one',()=>{
 const f=fixture({on:false});f.can.show=false;f.doc.modal=[{getClientRects:()=>[{}]}];
 assert.equal(f.api.sample(),false);assert.equal(f.api.open(),true);assert.equal(f.holders().length,1);assert.equal(f.api.open(),false);assert.equal(f.holders().length,1);
 // Closed unticked, the setting stays as it was; ticked, it is off (as it already was).
 f.x().fire('click');assert.equal(f.setting.enabled,false);
 const on=fixture();on.time.now+=5*MINUTE;assert.equal(on.api.open(),true,'before its time');on.never().checked=true;on.x().fire('click');assert.equal(on.setting.enabled,false);
});

test('both games show this one window, the hourly notice is gone, and the module is served',()=>{
 const strip=text=>text.replace(/^\s*\/\/.*$/gm,''),page=strip(source('web/petz/native-application-page.js')),oddballz=strip(source('web/oddballz/backup-page.js'));
 // Petz 5: the Reframed backup (not the files for Petz 5 or Petz 4 of the window's choice), asked while the game plays, its countdown kept, restarted by a backup (not by a start), closed with the game.
 // It waits while Tools > Editor covers the page (the session's editing), so it never opens under the editor's window.
 assert.match(page,/import \{createBrowserBackupReminder,createBackupReminderInterval\} from '\.\.\/shared\/browser-backup-reminder\.js';/);
 assert.match(page,/createBrowserBackupReminder\(\{container:workspace,i18n,setting:backupReminders,interval:createBackupReminderInterval\(\{storage:optionStorage,key:BROWSER_BACKUP_REMINDER_INTERVAL_KEY\}\),backup:\(\)=>backUpPlayer\(\),allowed:canShowBackupReminder,storage:optionStorage,startedKey:BROWSER_BACKUP_REMINDER_STARTED_KEY\}\)/);
 assert.match(page,/function canShowBackupReminder\(\)\{return !showcase&&!doc\.hidden&&!saving&&!importing&&!petEditor\.editing&&!availability\.hidden\(BROWSER_BACKUP_REMINDERS_CONTROL\)&&browserPlayerFileKeys\('backup'\)\.every\(availability\.allowed\);\}/);
 assert.match(page,/phase='playing';backupReminder\.begin\(\);/);assert.equal(page.split('backupReminder.begin()').length,2,'the game comes to play');assert.equal(page.split('backupReminder.restart()').length,2,'a made backup alone starts the countdown anew');assert.equal(page.split('backupReminder.close()').length,3,'the game closed, and a failure');
 assert.match(page,/async function showBackupReminder\(\)\{await optionsPanels\?\.close\(\);if\(phase==='playing'\)backupReminder\.open\(\);\}/);
 // Oddballz: its own backup, sentence and keys.
 assert.match(oddballz,/import \{createBrowserBackupReminder,createBackupReminderInterval\} from '\.\.\/shared\/browser-backup-reminder\.js';/);
 assert.match(oddballz,/createBrowserBackupReminder\(\{container,i18n,setting,interval:createBackupReminderInterval\(\{storage:preferences,key:ODDBALLZ_BACKUP_REMINDER_INTERVAL_KEY\}\),backup:backUp,sentence:'oddballz\.backup\.reminder',none:'oddballz\.backup\.none',/);
 assert.match(oddballz,/storage:preferences,startedKey:ODDBALLZ_BACKUP_REMINDER_STARTED_KEY\}\);/);assert.match(oddballz,/reminder\.begin\(\);timer=win\.setInterval\(\(\)=>reminder\.sample\(\),5000\);/);
 assert.equal(oddballz.split('reminder.restart()').length,2,'a made backup alone starts the countdown anew');
 // The stamp is each browser's own: reset with the other keys, in no backup and changed by no restore. The length is a setting and travels.
 assert.deepEqual([BROWSER_BACKUP_REMINDER_INTERVAL_KEY,BROWSER_BACKUP_REMINDER_STARTED_KEY,ODDBALLZ_BACKUP_REMINDER_STARTED_KEY],['petz-port.backup-reminder-interval','petz-backup-reminder.started','backup-reminder-started']);
 assert.deepEqual([browserSettingsBackupKey(BROWSER_BACKUP_REMINDER_INTERVAL_KEY),browserSettingsBackupKey(BROWSER_BACKUP_REMINDER_STARTED_KEY)],[true,false]);
 assert.deepEqual([oddballzSettingsKey('oddballz.backup-reminder-interval'),oddballzSettingsKey('oddballz.backup-reminders'),oddballzSettingsKey('oddballz.'+ODDBALLZ_BACKUP_REMINDER_STARTED_KEY)],[true,true,false]);
 assert.match(source('web/petz/browser-game-reset.js'),/\|\|key===BROWSER_BACKUP_REMINDER_INTERVAL_KEY\|\|key===BROWSER_BACKUP_REMINDER_STARTED_KEY /);
 // The notice over the game no longer has a reminder form, and the old clock is gone.
 for(const name of ['web/petz/native-application-page.js','web/shared/browser-game-page.js','web/shared/browser-back-up-now.js','web/oddballz/app.js'])assert.doesNotMatch(source(name),/backupReminder:true|dataset\.backupReminder|#17365d|createBackupReminderClock|reminderClock/,name);
 assert.match(source('web/shared/browser-game-page.js'),/function show\(text,role='status',\{duration=0\}=\{\}\)\{/);
 // Its texts, and each game's own sentence.
 for(const key of ['backup.reminder','backup.reminder.title','backup.reminder.again','backup.reminder.never','oddballz.backup.reminder','debug.backupReminder','general.backupReminders'])assert.equal(typeof english[key],'string',key);
 assert.deepEqual([english['backup.reminder.title'],english['backup.reminder.never'],english['debug.backupReminder']],['Backup reminder','Don\'t show this again','Show Backup Reminder Now']);
 assert.notEqual(english['oddballz.backup.reminder'],english['backup.reminder']);assert.match(english['oddballz.backup.reminder'],/Download/);
 // Served by the source server, which answers every file of web/shared at the address of its own path (web_files in
 // server/shared/server.py).
 assert.ok(existsSync(new URL('../../web/shared/browser-backup-reminder.js',import.meta.url)));
});

test('a narrow packaged desktop requires a coarse pointer for touch-sized reminder controls',()=>{
 const f=fixture();
 f.doc.defaultView.__REFRAMED_DESKTOP__=true;
 f.api.open();
 const sheet=f.doc.adoptedStyleSheets.find(s=>s.text.includes('[data-browser-options=backup-reminder]'));
 assert.match(sheet.text,/^@media \(pointer:coarse\) and \(max-width:1055px\)\{/);
});
