// The Food owners' four sliders between visits, and Restore Original Colors > Grubz (docs oddballz/page-and-storage.md "What Oddballz
// keeps between visits" and "The Grubz' sliders and flavours"). The original reads profile rows 21..24 into the four
// sliders of every Food owner at its set-up (1108:0d47) and writes them from each owner's destructor (1108:0360); its
// stage deletes the owners in the order of their types (11a0:0cce), so the rows hold the sliders of type 13. Each
// visit here is the stock playpen of oddballz-response-sweep-fixture.mjs bound to one modelled browser origin as the
// page binds it (app.js bindOddballzCreatureProfiles, with the page's checkpoint).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {memoryOrigin} from './oddballz-origin-storage-model.mjs';
import {sweepPlaypenScene,sweepEggPresent,sweepTreePresent} from './oddballz-response-sweep-fixture.mjs';
import {stockPlaypenClock} from './oddballz-stock-clock-fixture.mjs';
import {createOddballzWorld,updateOddballzWorld} from '../../web/oddballz/world.js';
import {createOddballzPointer} from '../../web/oddballz/input.js';
import {bindOddballzCreatureProfiles,bindOddballzRestoreColors} from '../../web/oddballz/app.js';
import {openOddballzStorage,readOddballzBackupRows,replaceOddballzBackupRows} from '../../web/oddballz/storage.js';
import {exportOddballzBackup,restoreOddballzBackup,oddballzBackupRowValid} from '../../web/oddballz/backup.js';

const stock=!sweepTreePresent()?{skip:'Original Oddballz assets are unavailable'}:{skip:!sweepEggPresent('WALRET','WA')&&'Original Walret egg is unavailable'};
const settle=async()=>{for(let i=0;i<4;i++)await new Promise(resolve=>setTimeout(resolve,0));};
const FOODS=[9,10,11,12,13];

async function visit(origin){
 const {scene,random}=await sweepPlaypenScene({directory:'WALRET',code:'WA',edition:'RDB',seed:1});
 const win=new EventTarget(),doc=Object.assign(new EventTarget(),{visibilityState:'visible'});
 let w;
 const release=await bindOddballzCreatureProfiles(scene,{win,doc,openStorage:options=>openOddballzStorage({...options,indexedDB:origin.indexedDB}),
  onFailure:(key,error)=>assert.fail(key+': '+error),
  // The page's checkpoint (app.js mountOddballzPlaypen).
  checkpoint(options){w.checkpointActiveCreature(options);w.checkpointEggTray();w.checkpointShelfPosition();w.checkpointKeptPlaypen?.();w.checkpointFoodSliders();}});
 w=createOddballzWorld(scene,{width:1280,height:757},random,{readLocalTime:stockPlaypenClock});
 const pointer=createOddballzPointer();
 return {w,release,step:()=>updateOddballzWorld(w,pointer),start:structuredClone(w.random.state),
  // The four sliders of each Food owner, by its type.
  sliders:()=>new Map(FOODS.map(type=>[type,w.resolveSprite(type).sliders.map(slider=>slider.value)])),
  set(type,values){values.forEach((value,i)=>w.resolveSprite(type).sliders[i].setValue(value));},
  // The page is left: its last checkpoint, then nothing more is written.
  async leave(){win.dispatchEvent(Object.assign(new Event('pagehide'),{persisted:false}));await settle();}};
}
async function store(origin,rows){
 const page=await openOddballzStorage({indexedDB:origin.indexedDB});
 await page.writeToyOptions(new Map(rows));page.close();
}
const sliderRows=origin=>(origin.snapshot().databases.flatMap(([,stores])=>stores.flatMap(([,rows])=>rows))).filter(row=>/^toy\/2[1-4]$/.test(row.id)).sort((a,b)=>a.id<b.id?-1:1);
const rowsOf=values=>values.map((value,i)=>({id:'toy/'+(21+i),value}));

test('the four sliders of the last Food owner are in rows 21 to 24 after a leave, and every Food owner of the next start reads them',stock,async t=>{
 t.mock.method(performance,'now',()=>0);
 const origin=memoryOrigin(),first=await visit(origin),fresh=first.sliders();
 for(let i=0;i<4;i++)first.step();
 // The first Grub's sliders are not the ones kept: the original's last destructor is type 13's.
 first.set(9,[1,2,3,4]);first.set(13,[12,34,56,78]);
 await first.leave();
 assert.deepEqual(sliderRows(origin),rowsOf([12,34,56,78]),'rows 21, 22, 23, 24: the second eye\'s sliders');
 assert.ok(sliderRows(origin).every(oddballzBackupRowValid),'rows Back Up carries');

 const next=await visit(origin);
 // The rows are read after the set-up's draws (1108:0d47): the seeded start is draw for draw the same.
 assert.deepEqual(next.start,first.start,'the stored rows change no draw of the start');
 for(const [type,values] of next.sliders()){
  // The second slider is drawn again after the read (rand() % 50 + 50), as in the original.
  assert.deepEqual(values,[12,fresh.get(type)[1],56,78],'Food owner '+type);
 }
 // An untouched visit writes what changed: the second slider's new draw.
 await next.leave();
 assert.deepEqual(sliderRows(origin),rowsOf([12,fresh.get(13)[1],56,78]));
});

test('with no slider row stored the Food owners start from their own defaults, and the first checkpoint writes the four rows',stock,async t=>{
 t.mock.method(performance,'now',()=>0);
 const origin=memoryOrigin(),fresh=await visit(origin),defaults=fresh.sliders();
 assert.deepEqual(sliderRows(origin),[]);
 for(const values of defaults.values())assert.ok(values.length===4&&values.every(value=>Number.isInteger(value)&&value>=0&&value<=100),JSON.stringify(values));
 // Rows that are not integers are passed over: the same start.
 const odd=memoryOrigin();
 await store(odd,[[21,'high'],[22,1.5],[23,true]]);
 const same=await visit(odd);
 assert.deepEqual([...same.sliders()],[...defaults]);assert.deepEqual(same.start,fresh.start);
 // The original writes at every exit: so does the first checkpoint, the game going on.
 fresh.release.checkpointNow();await settle();
 assert.deepEqual(sliderRows(origin),rowsOf(fresh.sliders().get(13)));
 // Nothing changed since: nothing more is asked of the storage.
 assert.equal(fresh.w.checkpointFoodSliders(),undefined);
});

test('Back Up and Restore carry rows 21 to 24',stock,async()=>{
 const stores=origin=>({game:{read:()=>readOddballzBackupRows({indexedDB:origin.indexedDB}),replace:rows=>replaceOddballzBackupRows(rows,{indexedDB:origin.indexedDB})}});
 const origin=memoryOrigin(),first=await visit(origin);
 first.set(13,[90,80,70,60]);
 // Back Up asks the playpen for its checkpoint first (backup-page.js).
 first.release.checkpointNow();await settle();
 const made=await exportOddballzBackup(stores(origin));
 assert.equal(made.leftOut.rows,0);
 const other=memoryOrigin();
 await restoreOddballzBackup({...stores(other),file:made.file});
 assert.deepEqual(sliderRows(other),rowsOf([90,80,70,60]));
 const restored=await visit(other);
 for(const [type,values] of restored.sliders())assert.deepEqual([values[0],values[2],values[3]],[90,70,60],'Food owner '+type);
 // Shapes a backup refuses for these rows, and the rows beside them.
 for(const row of [{id:'toy/21',value:[90]},{id:'toy/20',value:1},{id:'toy/25',value:1}])assert.equal(oddballzBackupRowValid(row),false,JSON.stringify(row));
 await first.leave();
});

test('Restore Original Colors gives the Grubz the flavours the original\'s command gives, which are not those of a start',stock,async()=>{
 const {w}=await visit(memoryOrigin()),grubz=[9,10,11].map(type=>w.resolveSprite(type));
 // 1108:0719, the Food set-up: 7, 11, 5.
 assert.deepEqual(grubz.map(grub=>grub.field7f71),[7,11,5],'a start');
 const menu=Object.assign(new EventTarget(),{hidden:true});
 const controls=Object.fromEntries(['everything','oddball','grubz','tube','lollipop'].map(id=>['odd-restore-'+id,new EventTarget()]));
 bindOddballzRestoreColors({getElementById:id=>id==='odd-restore-colors'?menu:controls[id]},w,()=>{});
 for(const grub of grubz)grub.field7f71=3;
 controls['odd-restore-grubz'].dispatchEvent(new Event('click'));
 // 11a0:4a7c, command 6: 7, 5, 11. The original swaps the second and third Grub's flavour words here.
 assert.deepEqual(grubz.map(grub=>grub.field7f71),[7,5,11],'Restore Original Colors > Grubz');
 for(const grub of grubz)assert.ok(!grub.ballz.paintFlags.some(Boolean),'the coat is the Grub\'s own');
 for(const grub of grubz)grub.field7f71=3;
 controls['odd-restore-everything'].dispatchEvent(new Event('click'));
 assert.deepEqual(grubz.map(grub=>grub.field7f71),[7,5,11],'Everything');
});

test('the page\'s checkpoint asks for the Food sliders with its other saves',()=>{
 const app=readFileSync(new URL('../../web/oddballz/app.js',import.meta.url),'utf8');
 assert.match(app,/checkpoint:options=>\{[^}]*checkpointShelfPosition\(\);[^}]*checkpointFoodSliders\?\.\(\);[^}]*\}/);
});
