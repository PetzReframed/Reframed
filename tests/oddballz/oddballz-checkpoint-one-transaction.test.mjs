// The page's checkpoint as one IndexedDB transaction (web/oddballz/app.js bindOddballzCreatureProfiles, together;
// storage.js together; docs oddballz/page-and-storage.md "One checkpoint, one transaction"). With several creatures
// out the checkpoint writes every creature's rows and the option rows; a browser that closes, or a write that fails,
// part way must leave the stored visit whole: all of the checkpoint or none of it.
// The model below is IndexedDB as that needs it: a transaction's puts are staged and reach the rows only when it
// commits, transactions of a store run one after another in the order they were made, a put can be refused (a full
// disk) which aborts the transaction, and a page that is torn down runs no handler: it keeps a transaction only if
// that one asked for its commit and no earlier transaction of the store is still open. A transaction that did not
// ask stays open on such a page (it would end after its handlers), so it is lost with every transaction made after
// it. Every transaction is noted (its mode, the rows it put, how it ended), so a test counts them.
import test from 'node:test';
import assert from 'node:assert/strict';
import {openOddballzStorage,ODDBALLZ_DATABASE} from '../../web/oddballz/storage.js';
import {bindOddballzCreatureProfiles} from '../../web/oddballz/app.js';
import {createOddballzWorld} from '../../web/oddballz/world.js';

function transactionalOrigin(){
 const databases=new Map(),log=[];let gone=false,refuse=null;
 const later=work=>queueMicrotask(work),failure=(name,message)=>Object.assign(Error(message),{name});
 function connection(record){
  return{createObjectStore(name,{keyPath}){record.stores.set(name,{keyPath,rows:new Map(),waiting:[]});},close(){},
   transaction(name,mode='readonly'){
    const {keyPath,rows,waiting}=record.stores.get(name),staged=new Map(),queue=[],noted={mode,puts:[],end:null};
    let committing=false,ended=false;
    log.push(noted);
    const seen=key=>structuredClone(staged.has(key)?staged.get(key):rows.get(key));
    const ask=work=>{
     if(ended||committing)throw failure('TransactionInactiveError','The transaction is not active.');
     const request={};
     queue.push(()=>{const result=work();if(ended)return;request.result=result;if(!gone)request.onsuccess?.();});
     return request;
    };
    const writing=()=>{if(mode!=='readwrite')throw failure('ReadOnlyError','The transaction is read-only.');};
    // told: the page's handler, run before the next transaction's first request (a browser runs it in a task of its
    // own, before that transaction's requests are answered).
    const finish=(end,told)=>{
     ended=true;noted.end=end;queue.length=0;
     try{if(!gone)told?.();}
     finally{
      const head=waiting[0]===step;
      waiting.splice(waiting.indexOf(step),1);
      if(head&&waiting.length)later(waiting[0]);
     }
    };
    const abort=error=>{if(ended)return;tx.error=error;finish('aborted',()=>tx.onabort?.());};
    const tx={error:null,commit(){committing=true;},abort:()=>abort(null),
     objectStore:()=>({
      get:key=>ask(()=>seen(key)),
      getAll:()=>ask(()=>[...new Set([...rows.keys(),...staged.keys()])].map(seen).filter(row=>row!==undefined)),
      put(value){
       writing();const copy=structuredClone(value),key=copy[keyPath];
       return ask(()=>{
        if(refuse?.(key)){refuse=null;abort(failure('QuotaExceededError','The quota has been exceeded.'));return;}
        noted.puts.push(key);staged.set(key,copy);return key;
       });
      },
      delete(key){writing();return ask(()=>{staged.set(key,undefined);});}})};
    function step(){
     if(ended)return;
     const next=queue.shift();
     if(next){next();if(!ended)later(step);return;}
     // A page that went before its transaction ended keeps it only if it had asked for the commit. One that did not
     // ask never ends there, and the transactions made after it never start: the browser aborts them all with the page.
     if(gone&&!committing){for(const held of waiting.splice(0))held.lose();return;}
     for(const [key,value] of staged)if(value===undefined)rows.delete(key);else rows.set(key,value);
     finish('committed',()=>tx.oncomplete?.());
    }
    step.lose=()=>{ended=true;noted.end='lost';queue.length=0;};
    waiting.push(step);if(waiting.length===1)later(step);
    return tx;
   }};
 }
 const all=()=>[...databases.values()].flatMap(({stores})=>[...stores.values()].flatMap(({rows})=>[...rows.values()]));
 return{
  indexedDB:{open(name){
   const request={};
   later(()=>{
    const fresh=!databases.has(name);if(fresh)databases.set(name,{stores:new Map()});
    request.result=connection(databases.get(name));
    if(fresh)request.onupgradeneeded?.({});
    request.onsuccess?.();
   });
   return request;
  }},
  // The page is torn down: no handler runs from here on.
  leave(){gone=true;},
  // The next put of a row whose name passes the test is refused, once.
  refusePut(named){refuse=named;},
  // Every stored row, in the order of the names.
  stored:()=>all().map(row=>structuredClone(row)).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0),
  row(id){const row=all().find(found=>found.id===id);return row?structuredClone(row):null;},
  // since(): the write transactions begun after this call.
  mark(){const from=log.length;return()=>log.slice(from).filter(noted=>noted.mode==='readwrite');}};
}
const settle=async()=>{for(let i=0;i<3;i++)await new Promise(resolve=>setTimeout(resolve,0));};
const sorted=list=>list.slice().sort();
const sliders=(origin,id)=>new Map(origin.row(id)?.values);

// A playpen bound as the page binds it. checkpoint(scene, options): what the page's checkpoint asks to be saved.
async function page(origin,checkpoint){
 const win=new EventTarget(),doc=Object.assign(new EventTarget(),{visibilityState:'visible'}),scene={},failures=[];
 const release=await bindOddballzCreatureProfiles(scene,{win,doc,openStorage:options=>openOddballzStorage({...options,indexedDB:origin.indexedDB}),
  onFailure:(key,error)=>failures.push(key+': '+(error?.name??error)),checkpoint:options=>checkpoint(scene,options)});
 const seen=state=>{doc.visibilityState=state;doc.dispatchEvent(new Event('visibilitychange'));};
 const pagehide=persisted=>win.dispatchEvent(Object.assign(new Event('pagehide'),{persisted}));
 return{scene,release,failures,hide:()=>seen('hidden'),show:()=>seen('visible'),freeze:()=>pagehide(true),leave:()=>pagehide(false)};
}
const learned=mark=>{const events=new Uint8Array(40);if(mark>=0)events[mark]=1;return{events,responses:new Uint8Array(4),groups:new Uint8Array(24)};};
// One creature's save: the sliders, age and visit date of its slot, what its egg learned, its coat.
const creature=(slot,age)=>({tray:1,slot,code:'E'+slot,paintStem:'E'+slot,values:[[6,40+slot],[20,age],[55,18],[56,11],[57,126]],
 paint:'coat '+slot+' at '+age,brain:learned(slot)});
const FIVE=[0,1,2,3,4];
// Five creatures out, the tray shown and the toys left standing (rows toy/129 and toy/201).
const fiveOut=state=>scene=>{
 for(const slot of FIVE)scene.writeCreatureProfile(creature(slot,state.age+slot));
 scene.writeToyOptions(new Map([[0x81,state.age]]));scene.writeToyOptions(new Map([[201,[17,300,400,state.age]]]));
};
const ages=origin=>FIVE.map(slot=>sliders(origin,'slider/1/'+slot).get(20));
const coats=origin=>FIVE.map(slot=>origin.row('paint/E'+slot)?.paint);

test('a checkpoint with several creatures out is one transaction that carries every row it writes',async()=>{
 const origin=transactionalOrigin(),state={age:1},play=await page(origin,fiveOut(state));
 // The minute's checkpoint of a shown page: every row is merged through a read, inside the one transaction.
 let since=origin.mark();
 play.release.checkpointNow();await settle();
 let made=since();
 assert.deepEqual(made.map(noted=>noted.end),['committed'],'one write transaction');
 assert.deepEqual(sorted(made[0].puts),sorted([...FIVE.flatMap(slot=>['slider/1/'+slot,'brain/E'+slot,'paint/E'+slot]),'toy/129','toy/201']));
 assert.deepEqual(ages(origin),[1,2,3,4,5]);
 // A hidden page: one transaction again, every row put by the call and the commit asked for.
 state.age=7;since=origin.mark();
 play.hide();await settle();
 made=since();
 assert.deepEqual(made.map(noted=>noted.end),['committed']);
 for(const slot of FIVE)assert.ok(made[0].puts.includes('slider/1/'+slot)&&made[0].puts.includes('paint/E'+slot),'creature '+slot+' is in it');
 assert.deepEqual([ages(origin),origin.row('toy/129').value,origin.row('toy/201').value],[[7,8,9,10,11],7,[17,300,400,7]]);
 // The page is closed and torn down before any handler runs: the last checkpoint still lands whole.
 state.age=12;since=origin.mark();
 play.leave();origin.leave();await settle();
 made=since();
 assert.deepEqual(made.map(noted=>noted.end),['committed']);
 assert.deepEqual([ages(origin),coats(origin),origin.row('toy/129').value],[[12,13,14,15,16],FIVE.map(slot=>'coat '+slot+' at '+(12+slot)),12]);
 assert.deepEqual(play.failures,[]);
});

// The page's own order on a second visit whose Shelf was never moved: the creature hatched (its visit date is written
// at the hatch, 10c0:1a22; its age only by the checkpoint), then the page is left while it is shown. The Shelf's
// place is then a guarded row, which waits for its read and so has a transaction of its own that a torn-down page
// never ends. The checkpoint's shared transaction must be made before that one: made after it, it would wait behind
// it and be lost with it, its commit asked for or not, and the visit would keep its new date beside its old age.
for(const how of ['left','hidden'])test('a guarded Shelf row that waits for its read does not hold back the checkpoint of a page that is '+how+' and torn down',async()=>{
 const origin=transactionalOrigin(),day=number=>[[55,number],[56,11],[57,126]];
 const earlier=await openOddballzStorage({indexedDB:origin.indexedDB});
 await earlier.writeCreatureProfile({tray:1,slot:6,values:[[20,1],...day(18)]});earlier.close();
 let world;
 // The page's checkpoint in its order: the creature, the Shelf's place, a row of the Food sliders.
 const play=await page(origin,scene=>{
  scene.writeCreatureProfile({...creature(6,7),values:[[6,46],[20,7],...day(19)]});
  world.checkpointShelfPosition();
  scene.writeToyOptions(new Map([[21,50]]));
 });
 Object.assign(play.scene,{shelf:{named:()=>({left:29,top:24,right:367,bottom:301,width:338,height:277})},eggs:[]});
 world=createOddballzWorld(play.scene,{width:640,height:480},{next:()=>100});
 // The hatch of the second visit writes the date, on the shown page.
 await play.scene.writeCreatureProfile({tray:1,slot:6,values:day(19)});
 assert.deepEqual([20,55].map(id=>sliders(origin,'slider/1/6').get(id)),[1,19]);
 const since=origin.mark();
 // The page is shown when it is left (pagehide comes before the page is hidden), or it is hidden; either way no
 // task runs after the event.
 if(how==='left')play.leave();else play.hide();
 origin.leave();await settle();
 assert.deepEqual([20,55,6].map(id=>sliders(origin,'slider/1/6').get(id)),[7,19,46],'the age of the visit is stored with its date');
 assert.deepEqual([origin.row('paint/E6')?.paint,origin.row('toy/21')?.value],['coat 6 at 7',50],'with the other rows of the checkpoint');
 // The shared transaction was made first and committed; the guarded row's own transaction never ended.
 assert.deepEqual(since().map(noted=>[noted.end,noted.puts.includes('slider/1/6')]),[['committed',true],['lost',false]]);
 assert.equal(origin.row('toy/1'),null,'a guarded row is not written by a page that is torn down');
 assert.deepEqual(play.failures,[]);
});

for(const hidden of [false,true])test('an aborted checkpoint leaves every stored row as it was and the next one writes them all, in a '+(hidden?'hidden':'shown')+' page',async()=>{
 const origin=transactionalOrigin(),state={age:1},play=await page(origin,fiveOut(state));
 const checkpoint=()=>hidden?play.release.checkpointHidden():play.release.checkpointNow();
 if(hidden)play.hide();else play.release.checkpointNow();
 await settle();
 const before=origin.stored();
 assert.deepEqual(ages(origin),[1,2,3,4,5]);
 // Storage refuses the fourth creature's row.
 state.age=7;origin.refusePut(id=>id==='slider/1/3');
 let since=origin.mark();
 checkpoint();await settle();
 assert.deepEqual(since().map(noted=>noted.end),['aborted']);
 assert.deepEqual(origin.stored(),before,'no creature has a new row beside the others\' old ones');
 assert.deepEqual(play.failures,['oddballz.profileSaveFailed: QuotaExceededError'],'the failed checkpoint is said once');
 since=origin.mark();
 checkpoint();await settle();
 assert.deepEqual(since().map(noted=>noted.end),['committed']);
 assert.deepEqual([ages(origin),coats(origin),origin.row('toy/129').value,origin.row('toy/201').value],
  [[7,8,9,10,11],FIVE.map(slot=>'coat '+slot+' at '+(7+slot)),7,[17,300,400,7]]);
 assert.equal(play.failures.length,1);
});

for(const event of ['pageshow','pagehide'])test('the saves of a failed checkpoint are tried again as one transaction at '+event+', without another checkpoint',async()=>{
 const origin=transactionalOrigin(),state={age:1};let asked=0;
 const play=await page(origin,scene=>{asked++;for(const slot of FIVE)scene.writeCreatureProfile(creature(slot,state.age+slot));});
 play.hide();await settle();
 const before=origin.stored();
 state.age=7;origin.refusePut(id=>id==='slider/1/3');
 play.release.checkpointHidden();await settle();
 assert.deepEqual([asked,origin.stored()],[2,before]);
 const since=origin.mark();
 // pageshow: the page is shown again and merges through reads. pagehide: a hidden page that is frozen puts the rows itself.
 if(event==='pageshow')play.show();else play.freeze();
 await settle();
 assert.equal(asked,2,'no checkpoint was asked for');
 assert.deepEqual(since().map(noted=>noted.end),['committed']);
 assert.deepEqual([ages(origin),coats(origin)],[[7,8,9,10,11],FIVE.map(slot=>'coat '+slot+' at '+(7+slot))]);
});

for(const hidden of [false,true])test('two unfinished saves of one slot are both stored when they are tried again together, '+(hidden?'put by a hidden page':'merged through reads'),async()=>{
 const origin=transactionalOrigin(),play=await page(origin,()=>{});
 // hidden: the two saves fail on a shown page and are tried again when it is hidden. Otherwise the other way round.
 if(!hidden)play.hide();
 origin.refusePut(id=>id==='slider/1/6');
 await play.scene.writeCreatureProfile({tray:1,slot:6,paintStem:'E6',paint:'first coat',values:[[20,7],[55,4]]});
 origin.refusePut(id=>id==='slider/1/6');
 // The newer save replaces the age; the date is still the older save's to write.
 await play.scene.writeCreatureProfile({tray:1,slot:6,paintStem:'E6',paint:'repainted coat',values:[[20,8]]});
 assert.equal(origin.row('slider/1/6'),null);assert.equal(origin.row('paint/E6'),null);assert.equal(play.failures.length,2);
 const since=origin.mark();
 if(hidden)play.hide();else play.show();
 await settle();
 assert.deepEqual(since().map(noted=>noted.end),['committed']);
 assert.deepEqual([...sliders(origin,'slider/1/6')].sort((a,b)=>a[0]-b[0]),[[20,8],[55,4]]);
 assert.equal(origin.row('paint/E6').paint,'repainted coat');
});

// What a checkpoint with one creature out writes, beside the same writes made a transaction each (the storage calls
// the page made before the checkpoint became one transaction): the same rows are put and the same rows are stored.
for(const hidden of [false,true])test('one creature out stores the same rows as a transaction for each write did, in a '+(hidden?'hidden':'shown')+' page',async()=>{
 const grouped=transactionalOrigin(),apart=transactionalOrigin();
 const visits=[
  {creature:creature(6,1),tray:0,shelf:[922,418,1260,735]},
  // Older, painted, one learned row changed, the tray turned and the Shelf moved.
  {creature:{...creature(6,7),paint:'painted',brain:learned(25)},tray:2,shelf:[100,95,438,412]},
  // Nothing changed since.
  {creature:{...creature(6,7),paint:'painted',brain:learned(25)},tray:2,shelf:[100,95,438,412]}];
 let visit=visits[0];
 const play=await page(grouped,scene=>{
  scene.writeCreatureProfile(structuredClone(visit.creature));
  scene.writeToyOptions(new Map([[0x81,visit.tray]]));scene.writeToyOptions(new Map([[1,visit.shelf]]));
 });
 const alone=await openOddballzStorage({indexedDB:apart.indexedDB});await alone.readCreatureProfiles();
 for(const [index,next] of visits.entries()){
  visit=next;
  const one=grouped.mark(),each=apart.mark();
  if(!hidden)play.release.checkpointNow();else if(index===0)play.hide();else play.release.checkpointHidden();
  await settle();
  await alone.writeCreatureProfile(structuredClone(next.creature),{immediate:hidden});
  await alone.writeToyOptions(new Map([[0x81,next.tray]]),undefined,{immediate:hidden});
  await alone.writeToyOptions(new Map([[1,next.shelf]]),undefined,{immediate:hidden});
  assert.deepEqual([one().map(noted=>noted.end),each().map(noted=>noted.end)],[['committed'],['committed','committed','committed']],'visit '+index);
  assert.deepEqual(sorted(one()[0].puts),sorted(each().flatMap(noted=>noted.puts)),'the same rows are put at visit '+index);
  assert.deepEqual(grouped.stored(),apart.stored(),'the same rows are stored after visit '+index);
 }
 // The unchanged visit put only the two option rows, which are always put.
 assert.deepEqual(sliders(grouped,'slider/1/6').get(20),7);assert.equal(play.failures.length,0);
 alone.close();
});

test('a checkpoint of several creatures keeps what another tab saved since: its coat, its learned rows, its visit and its Shelf',async()=>{
 const origin=transactionalOrigin(),open=()=>openOddballzStorage({indexedDB:origin.indexedDB});
 const coat=(lid,colours)=>[String(lid),'',...colours,'','',''].join('\r\n'),balls=[0,1,5];
 const hatched=slot=>({tray:1,slot,code:'E'+slot,paintStem:'E'+slot,values:[[20,1],[55,30],[56,11],[57,126]],paint:coat(80,['80 0','81 0','82 0']),brain:learned(-1)});
 // Both eggs were saved by an earlier visit.
 const earlier=await open();
 for(const slot of [0,1]){earlier.rememberCreatureDefaults({...hatched(slot),paintBallIds:balls});await earlier.writeCreatureProfile(hatched(slot));}
 earlier.close();
 // This tab has both creatures out and has not moved its Shelf.
 let rows,world;
 const play=await page(origin,scene=>{for(const row of rows)scene.writeCreatureProfile(structuredClone(row));world.checkpointShelfPosition();});
 Object.assign(play.scene,{shelf:{named:()=>({left:29,top:24,right:367,bottom:301,width:338,height:277})},eggs:[]});
 world=createOddballzWorld(play.scene,{width:640,height:480},{next:()=>100});
 for(const slot of [0,1])play.scene.rememberCreatureDefaults({...hatched(slot),paintBallIds:balls});
 // The other tab, later: the first creature older and visited on another day, its first ball painted, a row of
 // its learning changed; and the Shelf moved.
 const peer=await open();await peer.readCreatureProfiles();
 for(const slot of [0,1])peer.rememberCreatureDefaults({...hatched(slot),paintBallIds:balls});
 const newer=hatched(0);
 newer.values=[[20,7],[55,1],[56,12],[57,126]];newer.paint=coat(80,['90 1','81 0','82 0']);newer.brain.events[4]=35;
 await peer.writeCreatureProfile(newer);
 await peer.writeToyOptions(new Map([[1,[100,95,438,372]]]));
 // This tab's checkpoint: the first creature as it read it but for its third ball and another learned row, the
 // second creature older.
 const mine=hatched(0),second=hatched(1);
 mine.paint=coat(80,['80 0','81 0','92 1']);mine.brain.events[24]=55;second.values=[[20,9],[55,30],[56,11],[57,126]];
 rows=[mine,second];
 let since=origin.mark();
 play.release.checkpointNow();await settle();
 assert.deepEqual(since().map(noted=>noted.end),['committed'],'one transaction, its reads included');
 const first=sliders(origin,'slider/1/0'),brain=origin.row('brain/E0').brain;
 assert.equal(origin.row('paint/E0').paint,coat(80,['90 1','81 0','92 1']),'both tabs\' painted balls');
 assert.deepEqual([brain.events[4],brain.events[24]],[35,55],'both tabs\' learned rows');
 assert.deepEqual([20,55,56,57].map(id=>first.get(id)),[7,1,12,126],'the newer visit is not put back');
 assert.equal(sliders(origin,'slider/1/1').get(20),9,'this tab\'s own change is stored');
 assert.deepEqual(origin.row('toy/1').value,[100,95,438,372],'an unmoved Shelf does not replace the other tab\'s');
 // The same checkpoint again changes nothing.
 since=origin.mark();
 play.release.checkpointNow();await settle();
 assert.deepEqual(since().flatMap(noted=>noted.puts),[]);
 assert.deepEqual(play.failures,[]);
 play.release();peer.close();
});

test('a creature whose slot row cannot be read fails alone: the others of the checkpoint are stored and its row is left as it is',async()=>{
 const origin=transactionalOrigin();
 // A slot row in a form this build cannot read (another build's).
 const db=await new Promise(resolve=>{
  const request=origin.indexedDB.open(ODDBALLZ_DATABASE,1);
  request.onupgradeneeded=()=>request.result.createObjectStore('records',{keyPath:'id'});
  request.onsuccess=()=>resolve(request.result);
 });
 await new Promise(resolve=>{const tx=db.transaction('records','readwrite');tx.oncomplete=resolve;tx.objectStore('records').put({id:'slider/1/7',values:'an old form'});});
 const warn=console.warn;console.warn=()=>{};
 let play;
 try{play=await page(origin,scene=>{for(const slot of [6,7,8])scene.writeCreatureProfile(creature(slot,5));});}
 finally{console.warn=warn;}
 const since=origin.mark();
 play.release.checkpointNow();await settle();
 assert.deepEqual(since().map(noted=>noted.end),['committed']);
 assert.deepEqual([6,8].map(slot=>sliders(origin,'slider/1/'+slot).get(20)),[5,5]);
 assert.deepEqual(origin.row('slider/1/7'),{id:'slider/1/7',values:'an old form'});
 assert.deepEqual([origin.row('brain/E7'),origin.row('paint/E7')],[null,null],'nothing of the refused save is stored');
 assert.deepEqual(play.failures,['oddballz.profileSaveFailed: Error']);
 play.release();
});
