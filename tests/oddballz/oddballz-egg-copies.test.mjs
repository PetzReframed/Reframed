// Egg copies (web/oddballz/egg-copies.js, port addition; docs oddballz/several-creatures-out.md "Egg copies"): a player may have several
// eggs of a type, the installed one and copies made in File > Local Files > Egg Profiles. What is proven here needs no
// original file: the saved list, the slot a copy takes, the rows a copy saves under its own names and their life in
// one modelled browser origin (bound as the page binds it, app.js bindOddballzCreatureProfiles) across a reload, a
// delete, another tab, and Back Up and Restore; and the window's Copy Egg and Delete on a small page. Copies out in a
// playpen with their creatures are tests/oddballz/oddballz-egg-copies-stage.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {memoryOrigin} from './oddballz-origin-storage-model.mjs';
import {bindOddballzCreatureProfiles} from '../../web/oddballz/app.js';
import {openOddballzStorage,readOddballzBackupRows,replaceOddballzBackupRows,oddballzEggCopiesText} from '../../web/oddballz/storage.js';
import {exportOddballzBackup,restoreOddballzBackup,oddballzBackupRowValid} from '../../web/oddballz/backup.js';
import {addOddballzEggCopies,copyOddballzEgg,deleteOddballzEggCopy,oddballzEggCopySlot,readOddballzEggCopies,writeOddballzEggCopies,
 ODDBALLZ_EGG_COPIES_ROW,ODDBALLZ_EGG_COPIES_MOST} from '../../web/oddballz/egg-copies.js';
import {createOddballzEggInfo} from '../../web/oddballz/egg-info.js';
import {bindOddballzLocalFiles,oddballzLocalFilesRefusal,ODDBALLZ_LOCAL_FILES_REFUSALS} from '../../web/oddballz/local-files-page.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {LocalFileError} from '../../web/shared/browser-local-files-core.js';
import {localFilesDocument,localFilesWindowView,localFilesIdle} from '../shared/local-files-window-dom.mjs';

const t=createBrowserI18n().t;
// The installed eggs of this small crate: two on tray 1 and the last of all on tray 2, as the game's own crate ends.
const INSTALLED=()=>[{code:'HK',name:'Honker',tray:1,slot:1},{code:'WA',name:'Walret',tray:1,slot:7},{code:'GZ',name:'Grubz',tray:2,slot:1}];
const brain=fill=>({events:new Uint8Array(20).fill(fill),responses:new Uint8Array(4).fill(fill),groups:new Uint8Array(24).fill(fill)});
const coat=colour=>'3\r\n\r\n'+colour+' 2\r\n\r\n\r\n';
// Every row of the game's database but the version record, by name.
const rows=origin=>origin.snapshot().databases.flatMap(([,stores])=>stores.flatMap(([,found])=>found)).filter(row=>row.id!=='version').sort((a,b)=>a.id<b.id?-1:1);
const names=origin=>rows(origin).map(row=>row.id);
// One visit of the page: the saved rows read, the copies added to the scene's eggs, and a crate made of them.
async function visit(origin,installed=INSTALLED()){
 const scene={eggs:installed},errors=[];
 const release=await bindOddballzCreatureProfiles(scene,{openStorage:options=>openOddballzStorage({...options,indexedDB:origin.indexedDB}),onFailure:(key,error)=>errors.push([key,String(error)])});
 addOddballzEggCopies(scene);
 const world={scene,crate:{eggs:scene.eggs.map(egg=>({...egg})),out:[],tray:1}};
 return{scene,world,release,errors,profiles:scene.creatureProfiles,list:()=>scene.creatureProfiles.toyOptions.get(ODDBALLZ_EGG_COPIES_ROW),
  egg:(code,key)=>world.crate.eggs.find(egg=>egg.code===code&&egg.key===key),
  places:()=>world.crate.eggs.map(egg=>(egg.key??egg.code)+'@'+egg.tray+'/'+egg.slot)};
}
// What a visit of a creature saves: its slot's values, what it learned, its coat and a form's coat, its name and notes.
async function play({scene},{tray,slot,key,age,fill,name}){
 await scene.writeCreatureProfile({tray,slot:slot-1,values:[[20,age],[99,0]],code:key,brain:brain(fill),paintStem:key,paint:coat(fill)});
 await scene.writeCreatureProfile({values:[],paintStem:key+'/COW',paint:coat(fill+1)});
 await scene.writeEggInfo({tray,slot:slot-1,name,notesKey:'eggz/'+key,notes:name+' likes food'});
}
// Egg Info's data for those eggs (bundle.js loadOddballzEggInfo), with nothing to show but the pages themselves.
const INFO=()=>({entries:INSTALLED().map(egg=>({...egg,collected:true,description:'',defaultNotes:'',portraitStem:egg.code})),
 welcome:{description:'',defaultNotes:''},collection:{description:'',defaultNotes:''},strings:new Map(),trayCount:3});
const HONKER_ROWS=['brain/HK','egg-name/1/0','egg-notes/eggz/HK','paint/HK','paint/HK/COW','slider/1/0'];
const copyRows=(key,tray,slot)=>['brain/'+key,'egg-name/'+tray+'/'+(slot-1),'egg-notes/eggz/'+key,'paint/'+key,'paint/'+key+'/COW','slider/'+tray+'/'+(slot-1)];

test('Oddballz egg copies: the saved list is a text of copies, and a value that is no such list is neither read nor backed up',async t=>{
 const copies=[{code:'HK',n:1,tray:2,slot:2},{code:'HK',n:2,tray:2,slot:12},{code:'QP',n:1,tray:3,slot:1}];
 assert.equal(writeOddballzEggCopies(copies),'HK~1@2/2,HK~2@2/12,QP~1@3/1');
 assert.deepEqual(readOddballzEggCopies('HK~1@2/2,HK~2@2/12,QP~1@3/1'),copies);
 assert.deepEqual([readOddballzEggCopies(undefined),readOddballzEggCopies(''),writeOddballzEggCopies([])],[[],[],'']);
 for(const bad of ['','HK~0@2/2','HK~1@2/13','HK~1@0/1','hk~1@2/2','HK~1@2/2,','HK~1 @2/2',7,null,['HK~1@2/2']])assert.equal(oddballzEggCopiesText(bad),false,JSON.stringify(bad));
 assert.equal(oddballzEggCopiesText('HK~1@2/2,HK~2@2/12'),true);
 assert.equal(oddballzBackupRowValid({id:'toy/203',value:'HK~1@2/2'}),true);
 for(const value of [1,'HK','',true,['HK~1@2/2']])assert.equal(oddballzBackupRowValid({id:'toy/203',value}),false,JSON.stringify(value));
 assert.equal(oddballzBackupRowValid({id:'toy/203',value:'HK~1@2/2',more:1}),false);
 // A stored value of another shape stays stored and is passed over: the crate has its installed eggs and no more,
 // and nothing is written over it.
 const origin=memoryOrigin(),storage=await openOddballzStorage({indexedDB:origin.indexedDB});
 await storage.writeToyOptions(new Map([[ODDBALLZ_EGG_COPIES_ROW,'not a list']]));storage.close();
 const warned=t.mock.method(console,'warn',()=>{}),page=await visit(origin);
 assert.equal(page.list(),undefined);assert.ok(warned.mock.calls.some(call=>/toy\/203/.test(String(call.arguments[0]))),'the row that is passed over is named in the console');
 assert.deepEqual(page.places(),['HK@1/1','WA@1/7','GZ@2/1']);
 assert.deepEqual(await copyOddballzEgg(page.world,page.egg('HK')),{refused:'changed'});
 assert.deepEqual(rows(origin),[{id:'toy/203',value:'not a list'}]);
 page.release();
});

test('Oddballz egg copies: a copy takes the first free slot after the last installed egg, slot by slot and then tray by tray',()=>{
 const eggs=INSTALLED();
 assert.deepEqual(oddballzEggCopySlot(eggs),{tray:2,slot:2});
 // A free slot before the last installed egg is not taken: copies come after the game's own eggs.
 assert.deepEqual(oddballzEggCopySlot(eggs.slice(0,2)),{tray:1,slot:8});
 for(let slot=2;slot<=12;slot++)eggs.push({code:'HK',key:'HK~'+slot,tray:2,slot});
 assert.deepEqual(oddballzEggCopySlot(eggs),{tray:3,slot:1});
 eggs.splice(5,1); //the copy in tray 2, slot 4 is gone
 assert.deepEqual(oddballzEggCopySlot(eggs),{tray:2,slot:4});
 // A slot the saved list names is taken even when its copy is not in this crate.
 assert.deepEqual(oddballzEggCopySlot(eggs,[{code:'ZZ',n:1,tray:2,slot:4}]),{tray:3,slot:1});
 assert.deepEqual(oddballzEggCopySlot([]),{tray:1,slot:1});
});

test('Oddballz egg copies: a copy starts fresh in the crate at once, saves under its own names and is there after a reload; the installed egg’s rows stay as they were',async()=>{
 const origin=memoryOrigin(),first=await visit(origin);
 await play(first,{tray:1,slot:1,key:'HK',age:40,fill:1,name:'Old Honker'});
 assert.deepEqual(names(origin),HONKER_ROWS);
 const before=rows(origin);
 const made=await copyOddballzEgg(first.world,first.egg('HK'));
 assert.deepEqual({...made.egg},{code:'HK',name:'Honker',tray:2,slot:2,key:'HK~1',copy:1});
 assert.equal(first.world.crate.eggs.at(-1),made.egg,'the crate has the egg at once');
 assert.deepEqual(first.scene.eggs.at(-1),made.egg);assert.notEqual(first.scene.eggs.at(-1),made.egg,'the crate’s rows are its own');
 assert.equal(first.list(),'HK~1@2/2');
 // Making it wrote the list and nothing else: the egg has no row yet, and the installed Honker's are byte for byte.
 assert.deepEqual(rows(origin),[...before,{id:'toy/203',value:'HK~1@2/2'}]);
 await play(first,{tray:2,slot:2,key:'HK~1',age:3,fill:7,name:'Twin'});
 assert.deepEqual(names(origin),[...HONKER_ROWS,...copyRows('HK~1',2,2),'toy/203'].sort());
 assert.deepEqual(rows(origin).filter(row=>HONKER_ROWS.includes(row.id)),before,'the installed egg’s rows did not change');
 assert.deepEqual(first.errors,[]);first.release();
 // The next start of the game: the copy lies in its slot, and what was saved for it is read under its own names.
 const second=await visit(origin),{profiles}=second;
 assert.deepEqual(second.places(),['HK@1/1','WA@1/7','GZ@2/1','HK~1@2/2']);
 assert.deepEqual({...second.egg('HK','HK~1')},{code:'HK',name:'Honker',tray:2,slot:2,key:'HK~1',copy:1});
 assert.deepEqual([profiles.integers.get('1/0/20'),profiles.integers.get('2/1/20')],[40,3]);
 assert.deepEqual([profiles.learned.get('HK').events[0],profiles.learned.get('HK~1').events[0]],[1,7]);
 assert.deepEqual([profiles.paint.get('HK'),profiles.paint.get('HK~1'),profiles.paint.get('HK/COW'),profiles.paint.get('HK~1/COW')],[coat(1),coat(7),coat(2),coat(8)]);
 assert.deepEqual([profiles.eggNames.get('1/0'),profiles.eggNames.get('2/1'),profiles.eggNotes.get('eggz/HK'),profiles.eggNotes.get('eggz/HK~1')],['Old Honker','Twin','Old Honker likes food','Twin likes food']);
 // Asked for twice, the copies are added once.
 addOddballzEggCopies(second.scene);assert.equal(second.scene.eggs.length,4);
 // Egg Info has a page for the copy after the eggs' pages, with its own name and notes; the type's page keeps its own.
 const book=createOddballzEggInfo(second.world,INFO(),null,'HK~1');
 assert.deepEqual([book.page.name,book.page.notes,book.page.breed],['Twin','Twin likes food','Honker']);
 book.move(1);assert.equal(book.page.kind,'collection','the copy’s page is the last egg page');
 const type=createOddballzEggInfo(second.world,INFO(),null,'HK');
 assert.deepEqual([type.page.name,type.page.notes],['Old Honker','Old Honker likes food']);
 second.release();
});

test('Oddballz egg copies: a type has no limit of its own and the crate gains trays; a full saved list refuses and changes nothing',async()=>{
 const origin=memoryOrigin(),page=await visit(origin);
 // Thirteen copies of one type, asked of the installed egg and of a copy alike: the eleven free slots of tray 2,
 // then a third tray.
 for(let n=1;n<=13;n++)assert.equal((await copyOddballzEgg(page.world,page.egg('HK',n%2?undefined:'HK~1'))).egg.key,'HK~'+n);
 assert.deepEqual(page.places().slice(-3),['HK~11@2/12','HK~12@3/1','HK~13@3/2']);assert.equal(page.world.crate.eggs.length,16);
 assert.equal((await copyOddballzEgg(page.world,page.egg('WA'))).egg.key,'WA~1');
 assert.equal(page.list().split(',').length,14);
 page.release();
 // A list with a copy this game cannot place (a type it lacks, a slot an installed egg has): left out of the crate
 // and kept in the list, its slot still taken.
 const crowded=memoryOrigin(),storage=await openOddballzStorage({indexedDB:crowded.indexedDB});
 const listed='HK~1@2/2,ZZ~1@2/3,WA~1@2/1';
 await storage.writeToyOptions(new Map([[ODDBALLZ_EGG_COPIES_ROW,listed]]));storage.close();
 const next=await visit(crowded);
 assert.deepEqual(next.places(),['HK@1/1','WA@1/7','GZ@2/1','HK~1@2/2'],'no unknown type, no egg on an installed egg’s slot');
 assert.deepEqual({...(await copyOddballzEgg(next.world,next.egg('GZ'))).egg},{code:'GZ',name:'Grubz',tray:2,slot:4,key:'GZ~1',copy:1});
 assert.equal(next.list(),listed+',GZ~1@2/4');
 next.release();
 // The saved list holds a bounded number of copies (what a backup can carry): at the bound Copy Egg says so.
 const full=memoryOrigin(),filled=await openOddballzStorage({indexedDB:full.indexedDB});
 const many=Array.from({length:ODDBALLZ_EGG_COPIES_MOST},(_,i)=>`ZZ~${i+1}@${10+Math.floor(i/12)}/${i%12+1}`).join(',');
 assert.equal(oddballzBackupRowValid({id:'toy/203',value:many}),true,'a backup carries a full list');
 await filled.writeToyOptions(new Map([[ODDBALLZ_EGG_COPIES_ROW,many]]));filled.close();
 const last=await visit(full),before=rows(full);
 assert.deepEqual(await copyOddballzEgg(last.world,last.egg('HK')),{refused:'full'});
 assert.deepEqual(rows(full),before);assert.equal(last.world.crate.eggs.length,3);
 assert.match(oddballzLocalFilesRefusal(new LocalFileError('copy-full'),t),/cannot hold more copies/);
 last.release();
});

test('Oddballz egg copies: deleting a copy removes its rows and frees its slot; an installed egg and an egg that is out are refused',async()=>{
 const origin=memoryOrigin(),page=await visit(origin),{profiles,world}=page;
 await play(page,{tray:1,slot:1,key:'HK',age:40,fill:1,name:'Old Honker'});
 const one=(await copyOddballzEgg(world,page.egg('HK'))).egg,two=(await copyOddballzEgg(world,page.egg('HK'))).egg;
 await play(page,{tray:2,slot:2,key:'HK~1',age:3,fill:7,name:'Twin'});
 await play(page,{tray:2,slot:3,key:'HK~2',age:9,fill:9,name:'Third'});
 // What the page holds of them, as a playpen fills these maps while it runs.
 profiles.integers.set('2/1/20',3).set('2/2/20',9);profiles.learned.set('HK~1',brain(7)).set('HK~2',brain(9));
 profiles.paint.set('HK~1',coat(7)).set('HK~1/COW',coat(8)).set('HK~2',coat(9));
 (profiles.eggNames??=new Map()).set('2/1','Twin').set('2/2','Third');(profiles.eggNotes??=new Map()).set('eggz/HK~1','n').set('eggz/HK~2','m');
 const kept=rows(origin).filter(row=>![...copyRows('HK~1',2,2),'toy/203'].includes(row.id));
 assert.deepEqual(await deleteOddballzEggCopy(world,page.egg('HK')),{refused:'stock'});
 world.crate.out.push({tray:2,slot:1});
 assert.deepEqual(await deleteOddballzEggCopy(world,one),{refused:'out'});
 world.crate.out.length=0;
 assert.equal(names(origin).length,HONKER_ROWS.length+13,'nothing was deleted by a refusal');
 // A crate that shows the tray the copies alone made goes back to the last tray there is.
 world.crate.tray=3;
 assert.deepEqual(await deleteOddballzEggCopy(world,one),{});
 assert.deepEqual(page.places(),['HK@1/1','WA@1/7','GZ@2/1','HK~2@2/3']);assert.equal(page.scene.eggs.some(egg=>egg.key==='HK~1'),false);
 assert.equal(world.crate.tray,3,'tray 3 is still the empty tray after the last egg');
 assert.equal(page.list(),'HK~2@2/3');
 assert.deepEqual(rows(origin),[...kept,{id:'toy/203',value:'HK~2@2/3'}].sort((a,b)=>a.id<b.id?-1:1),'its six rows are gone; the other copy’s and the installed egg’s are as they were');
 assert.deepEqual([profiles.integers.has('2/1/20'),profiles.learned.has('HK~1'),profiles.paint.has('HK~1'),profiles.paint.has('HK~1/COW'),profiles.eggNames.has('2/1'),profiles.eggNotes.has('eggz/HK~1')],[false,false,false,false,false,false]);
 assert.deepEqual([profiles.integers.get('2/2/20'),profiles.learned.has('HK~2'),profiles.paint.has('HK~2'),profiles.eggNames.get('2/2'),profiles.eggNotes.get('eggz/HK~2')],[9,true,true,'Third','m']);
 // The freed slot and number go to the next copy, which starts with nothing saved.
 const again=(await copyOddballzEgg(world,two)).egg;
 assert.deepEqual([again.key,again.tray,again.slot],['HK~1',2,2]);
 assert.equal(names(origin).some(name=>copyRows('HK~1',2,2).includes(name)),false);
 // A write for the deleted copy that comes afterwards (the name asked for when its egg first came back) is cleared
 // when the slot is next given out.
 assert.deepEqual(await deleteOddballzEggCopy(world,again),{});
 await page.scene.writeEggInfo({tray:2,slot:1,name:'Late'});assert.ok(names(origin).includes('egg-name/2/1'));
 await copyOddballzEgg(world,page.egg('HK'));
 assert.equal(names(origin).includes('egg-name/2/1'),false);
 // The last copy deleted leaves no list row.
 for(const egg of world.crate.eggs.filter(egg=>egg.key))assert.deepEqual(await deleteOddballzEggCopy(world,egg),{});
 assert.equal(page.list(),undefined);assert.deepEqual(names(origin),HONKER_ROWS);
 assert.equal(world.crate.tray,3);
 assert.deepEqual(page.errors,[]);page.release();
 // A tray that copies alone made is gone with its last copy: a crate that shows the tray after it shows the last one.
 const few=await visit(memoryOrigin(),INSTALLED().slice(0,2));
 for(let i=0;i<4;i++)await copyOddballzEgg(few.world,few.egg('HK'));
 await copyOddballzEgg(few.world,few.egg('WA'));
 const far=(await copyOddballzEgg(few.world,few.egg('WA'))).egg;
 assert.deepEqual(few.places(),['HK@1/1','WA@1/7','HK~1@1/8','HK~2@1/9','HK~3@1/10','HK~4@1/11','WA~1@1/12','WA~2@2/1']);
 few.world.crate.tray=3;
 assert.deepEqual(await deleteOddballzEggCopy(few.world,far),{});
 assert.equal(few.world.crate.tray,2);
 few.release();
});

test('Oddballz egg copies: a list another tab changed, and a session that cannot save, refuse without writing',async()=>{
 const origin=memoryOrigin(),page=await visit(origin),other=await visit(origin);
 assert.equal((await copyOddballzEgg(other.world,other.egg('WA'))).egg.key,'WA~1');
 const before=rows(origin);
 assert.deepEqual(await copyOddballzEgg(page.world,page.egg('HK')),{refused:'changed'});
 assert.deepEqual(rows(origin),before);assert.deepEqual(page.places(),['HK@1/1','WA@1/7','GZ@2/1']);
 // A delete that is not written puts the egg back in the crate.
 const mine=(await copyOddballzEgg(other.world,other.egg('HK'))).egg;
 const third=await visit(origin);await copyOddballzEgg(third.world,third.egg('GZ'));
 assert.deepEqual(await deleteOddballzEggCopy(other.world,mine),{refused:'changed'});
 assert.equal(other.world.crate.eggs.includes(mine),true);assert.ok(names(origin).includes('toy/203'));
 // A storage failure is thrown to the caller, and the egg is back as well.
 const failing={scene:{eggs:INSTALLED(),creatureProfiles:{toyOptions:new Map([[ODDBALLZ_EGG_COPIES_ROW,'HK~1@2/2']])},writeEggCopies:async()=>{throw Error('disk');}}};
 addOddballzEggCopies(failing.scene);failing.crate={eggs:failing.scene.eggs.map(egg=>({...egg})),out:[],tray:1};
 const egg=failing.crate.eggs.at(-1);
 await assert.rejects(deleteOddballzEggCopy(failing,egg),/disk/);assert.equal(failing.crate.eggs.at(-1),egg);
 await assert.rejects(copyOddballzEgg(failing,egg),/disk/);assert.equal(failing.crate.eggs.length,4);
 // No storage: no copy.
 const bare={scene:{eggs:INSTALLED()},crate:{eggs:INSTALLED(),out:[],tray:1}};
 assert.deepEqual(await copyOddballzEgg(bare,bare.crate.eggs[0]),{refused:'unavailable'});
 // A page whose storage has closed cannot save either.
 page.release();
 assert.deepEqual(await copyOddballzEgg(page.world,page.egg('HK')),{refused:'unavailable'});
 other.release();third.release();
});

test('Oddballz egg copies: Back Up and Restore carry the copies with their rows; a backup made before any copy restores a crate without them',async()=>{
 const stores=origin=>({game:{read:()=>readOddballzBackupRows({indexedDB:origin.indexedDB}),replace:found=>replaceOddballzBackupRows(found,{indexedDB:origin.indexedDB})}});
 const origin=memoryOrigin(),page=await visit(origin);
 await play(page,{tray:1,slot:1,key:'HK',age:40,fill:1,name:'Old Honker'});
 // The backup of a player who never made a copy.
 const plain=await exportOddballzBackup(stores(origin)),plainRows=rows(origin);
 assert.equal(plain.leftOut.rows,0);
 await copyOddballzEgg(page.world,page.egg('HK'));await copyOddballzEgg(page.world,page.egg('WA'));
 await play(page,{tray:2,slot:2,key:'HK~1',age:3,fill:7,name:'Twin'});
 const made=await exportOddballzBackup(stores(origin)),withCopies=rows(origin);
 assert.deepEqual([made.rows,made.leftOut.rows],[withCopies.length,0],'every row is carried, the list and the copy’s six among them');
 assert.ok(['toy/203',...copyRows('HK~1',2,2)].every(name=>withCopies.some(row=>row.id===name)));
 page.release();
 // Restored into a browser that has nothing: the same rows, and the next start has the copies with what they saved.
 const wiped=memoryOrigin();
 await restoreOddballzBackup({...stores(wiped),file:made.file});
 assert.deepEqual(rows(wiped),withCopies);
 const back=await visit(wiped);
 assert.deepEqual(back.places(),['HK@1/1','WA@1/7','GZ@2/1','HK~1@2/2','WA~1@2/3']);
 assert.deepEqual([back.profiles.integers.get('2/1/20'),back.profiles.learned.get('HK~1').events[0],back.profiles.paint.get('HK~1'),back.profiles.eggNames.get('2/1')],[3,7,coat(7),'Twin']);
 // The older backup restored over the copies: the rows it was made of, exactly, and a crate without copies.
 back.release();
 await restoreOddballzBackup({...stores(wiped),file:plain.file});
 assert.deepEqual(rows(wiped),plainRows);
 const older=await visit(wiped);
 assert.deepEqual(older.places(),['HK@1/1','WA@1/7','GZ@2/1']);assert.equal(older.list(),undefined);
 assert.deepEqual([older.profiles.integers.get('1/0/20'),older.profiles.eggNames.get('1/0')],[40,'Old Honker']);
 older.release();
});

test('Oddballz egg copies: for a player who never copies an egg the eggs and the saved rows are as they were',async()=>{
 const origin=memoryOrigin(),page=await visit(origin);
 assert.deepEqual(page.scene.eggs,INSTALLED());assert.deepEqual(rows(origin),[]);
 await play(page,{tray:1,slot:1,key:'HK',age:40,fill:1,name:'Old Honker'});
 assert.deepEqual(names(origin),HONKER_ROWS);
 // Egg Info lists the eggs' pages and no more, and opens the page of the egg's code.
 const book=createOddballzEggInfo(page.world,INFO(),null,'WA'),seen=[];
 for(let i=0;i<6;i++){seen.push(book.page.kind+' '+(book.page.breed??''));book.move(1);}
 assert.deepEqual(seen,['egg Walret','egg Grubz','collection ','welcome ','egg Honker','egg Walret'],'five pages: the welcome, the three eggs and the collection');
 page.release();
 const again=await visit(origin);
 assert.deepEqual(again.scene.eggs,INSTALLED());assert.deepEqual(names(origin),HONKER_ROWS);
 again.release();
});

test('Oddballz egg copies: Local Files > Egg Profiles has Copy Egg for an egg and Delete for a copy alone',async()=>{
 const origin=memoryOrigin(),game=await visit(origin),{world}=game,errors=[];
 const page=localFilesDocument(),area=page.add('area'),control=page.add('oddballz-local-files','button');
 page.add('oddballz-window','div',area);
 // A browser without a Local Files store: the folders of files are empty, which this test does not look at.
 const panel=bindOddballzLocalFiles(page.doc,world,t,{open:async()=>{throw new LocalFileError('store','absent');},win:null,onError:reason=>errors.push(String(reason))});
 const v=localFilesWindowView(area),copy=()=>v.button('Copy Egg'),remove=()=>v.button(t('localFiles.action.delete'));
 await panel.open();await localFilesIdle(v);
 assert.ok(copy(),'the button is the game’s own, in the shared window’s toolbar');
 assert.equal(copy().parentElement.dataset.localFilesToolbar,'true');
 // Pressed with no egg chosen, here or in another folder: the window says where to choose one.
 copy().click();assert.match(v.status().textContent,/Choose an egg in Egg Profiles first/);
 v.folder('profiles').click();
 assert.deepEqual(v.names(),['Honker','Walret','Grubz']);
 copy().click();assert.match(v.status().textContent,/Choose an egg in Egg Profiles first/);
 v.row('Honker').click();assert.equal(remove().disabled,true,'an installed egg has no Delete');
 copy().click();await localFilesIdle(v);
 assert.deepEqual(v.names(),['Honker','Walret','Grubz','Honker (copy 1)']);
 assert.equal(v.status().textContent,'Another Honker egg is in egg tray 2 now. It starts as a fresh egg: nothing learned, no name.');
 assert.equal(v.row('Honker (copy 1)').getAttribute('aria-selected'),'true');assert.equal(v.cells('Honker (copy 1)').status,'In the tray');
 assert.deepEqual(game.places(),['HK@1/1','WA@1/7','GZ@2/1','HK~1@2/2']);assert.deepEqual(rows(origin),[{id:'toy/203',value:'HK~1@2/2'}]);
 // A copy of a copy is another egg of the type; a name given in Egg Info shows with the copy's number.
 copy().click();await localFilesIdle(v);
 (game.profiles.eggNames??=new Map()).set('2/2','Bo');v.row('Honker').click();
 assert.deepEqual(v.names(),['Honker','Walret','Grubz','Honker (copy 1)','"Bo" the Honker (copy 2)']);
 // A type has as many copies as the player makes.
 v.row('Honker').click();copy().click();await localFilesIdle(v);copy().click();await localFilesIdle(v);
 assert.equal(v.names().length,7);
 // Delete is for a copy: one question, then the egg is gone from the crate and from the saved list.
 v.row('Honker (copy 1)').click();assert.equal(remove().disabled,false);
 world.crate.out.push({tray:2,slot:1});
 remove().click();assert.equal(v.question().kind,'delete');
 assert.equal(v.question().text,'Delete Honker (copy 1)? This copy of the egg goes for good, with its name, its coat and all it has learned.');
 v.question().buttons[0].click();await localFilesIdle(v);
 assert.equal(v.status().dataset.code,'copy-out');assert.match(v.status().textContent,/Return this egg or its creature to the tray before deleting it/);
 assert.equal(v.cells('Honker (copy 1)').status,'Out in the playpen');
 world.crate.out.length=0;
 v.row('Honker (copy 1)').click();remove().click();v.question().buttons[1].click();await localFilesIdle(v);
 assert.equal(v.names().length,7,'Cancel deletes nothing');
 remove().click();v.question().buttons[0].click();await localFilesIdle(v);
 assert.equal(v.status().textContent,'Honker (copy 1) was deleted with everything it had saved.');
 assert.deepEqual(v.names(),['Honker','Walret','Grubz','"Bo" the Honker (copy 2)','Honker (copy 3)','Honker (copy 4)']);
 assert.equal(game.list(),'HK~2@2/3,HK~3@2/4,HK~4@2/5');
 // The Delete key on an installed egg and F2 on a copy say why not.
 const key=(element,name)=>element.fire('keydown',{key:name});
 v.row('Honker').click();v.row('Honker').focus();key(page.doc.activeElement,'Delete');
 assert.match(v.status().textContent,/An egg cannot be renamed or deleted here/);assert.equal(v.question(),null);
 v.row('Honker (copy 3)').click();v.row('Honker (copy 3)').focus();key(page.doc.activeElement,'F2');
 assert.match(v.status().textContent,/A copy of an egg cannot be renamed here/);assert.equal(v.renameBox(),null);
 key(page.doc.activeElement,'Delete');assert.equal(v.question()?.kind,'delete');
 // Every refusal of a copy has its sentence.
 for(const code of ['copy-full','copy-unavailable','copy-changed','copy-out','copy-stock','copy-save']){
  assert.ok(ODDBALLZ_LOCAL_FILES_REFUSALS.has(code),code);assert.notEqual(oddballzLocalFilesRefusal(new LocalFileError(code),t),'oddballz.localFiles.refused.'+code);
 }
 assert.deepEqual([errors,game.errors],[[],[]]);
 panel.close();game.release();
});
