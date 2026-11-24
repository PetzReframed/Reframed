// Egg profiles on the page (web/oddballz/egg-profile-page.js) and the file's writer (egg-profile-import.js
// writeOddballzEggProfile): what File > Local Files' Egg Profiles folder is made of. The folder itself, in the
// window, is tests/oddballz/oddballz-local-files-window.test.mjs. An earlier version of this file tested the Import
// Egg Profile dialog, which that folder replaced.
import test from 'node:test';
import assert from 'node:assert/strict';
import {oddballzEggProfileRows,oddballzEggProfileBlocked,oddballzEggProfileLike,describeOddballzEggProfile,importOddballzEggProfile,exportOddballzEggProfile,guardPendingEggWrite} from '../../web/oddballz/egg-profile-page.js';
import {readOddballzEggProfile,writeOddballzEggProfile,ODDBALLZ_EGG_PROFILE_FIELDS} from '../../web/oddballz/egg-profile-import.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {openOddballzStorage} from '../../web/oddballz/storage.js';
import {memoryOrigin} from './oddballz-origin-storage-model.mjs';

const t=createBrowserI18n().t;
const bytes=text=>Uint8Array.from(text,c=>c.charCodeAt(0)),text=data=>new TextDecoder('windows-1252').decode(data);
function playpen(eggs=[{name:'Walret',tray:1,slot:7},{name:'Jester',tray:2,slot:4}]){
 const changes=[];
 return{changes,world:{crate:{eggs,out:[]},scene:{creatureProfiles:{integers:new Map(),eggNames:new Map()},async importEggProfile(change){changes.push(change);}}}};
}

test('the folder’s rows are the crate’s eggs, each by the creature’s name and breed as the window title has it',()=>{
 const f=playpen([{name:'Jester',tray:1,slot:7},{name:'Jester',tray:2,slot:4}]);
 f.world.scene.creatureProfiles.eggNames.set('1/6','<b>Joy</b>').set('2/3','');
 assert.deepEqual(oddballzEggProfileRows(f.world,t).map(row=>[row.key,row.label,row.egg.tray]),[['1/7','"<b>Joy</b>" the Jester',1],['2/4','Jester',2]]);
 delete f.world.scene.creatureProfiles;
 assert.deepEqual(oddballzEggProfileRows(f.world,t).map(row=>row.label),['Jester','Jester']);
});

test('a profile is written or read only while every egg is in the tray and the playpen can save',()=>{
 const f=playpen();
 assert.equal(oddballzEggProfileBlocked(f.world),null);
 f.world.scene.canWriteEggInfo=()=>false;assert.equal(oddballzEggProfileBlocked(f.world),'unavailable');
 f.world.scene.canWriteEggInfo=()=>true;assert.equal(oddballzEggProfileBlocked(f.world),null);
 f.world.crate.out.push({tray:2,slot:3});assert.equal(oddballzEggProfileBlocked(f.world),'out');
 f.world.crate.out.length=0;delete f.world.scene.importEggProfile;assert.equal(oddballzEggProfileBlocked(f.world),'unavailable');
});

test('a file is offered as an egg profile by its name or by how its text begins',()=>{
 assert.equal(oddballzEggProfileLike('Walret.INI',bytes('anything')),true);
 assert.equal(oddballzEggProfileLike('walret.txt',bytes('; saved\r\n\r\n[ODDBALLZ]\r\nAge=1\r\n')),true);
 assert.equal(oddballzEggProfileLike('walret.txt',bytes('Age=1\r\n')),false);
 assert.equal(oddballzEggProfileLike('song.wav',bytes('RIFF....WAVE')),false);
});

test('what a profile holds is said with every value and what it does to the saved name',()=>{
 assert.equal(describeOddballzEggProfile({values:[[20,18],[13,7]],name:'Wally'},t),'Age = 18, Fear = 7 Saved name: Wally.');
 assert.equal(describeOddballzEggProfile({values:[[20,18]]},t),'Age = 18');
 assert.match(describeOddballzEggProfile({values:[],name:''},t),/clears the saved name/);
});

test('an import is one write into the egg’s slot, with the page guarded while it is on its way',async()=>{
 const f=playpen(),win=new EventTarget(),pending=Promise.withResolvers();
 const canLeave=()=>{const event=new Event('beforeunload',{cancelable:true});Object.defineProperty(event,'returnValue',{value:'',writable:true});return win.dispatchEvent(event);};
 f.world.scene.importEggProfile=change=>{f.changes.push(change);return pending.promise;};
 assert.equal(canLeave(),true);
 const writing=importOddballzEggProfile(f.world,f.world.crate.eggs[0],{values:[[20,18]],name:'Wally'},win);
 assert.deepEqual(f.changes,[{tray:1,slot:6,values:[[20,18]],name:'Wally'}]);assert.equal(canLeave(),false);
 pending.reject(Error('Storage unavailable'));await assert.rejects(writing,/Storage unavailable/);assert.equal(canLeave(),true,'a failed write releases the page');
 // The guard alone, as Egg Info uses it.
 const release=guardPendingEggWrite(win);assert.equal(canLeave(),false);release();assert.equal(canLeave(),true);
});

test('the writer gives the text the reader takes back: the same values and the same name',()=>{
 const values=[[6,5],[20,18],[55,29],[56,2],[57,100],[99,1],[137,0]];
 const made=writeOddballzEggProfile({values:[...values].reverse().concat([[3,9]]),name:'Wälly €'});
 assert.equal(text(made),'[ODDBALLZ]\r\nLiveliness=5\r\nAge=18\r\nOddball Name=Wälly €\r\nLast Day=29\r\nLast Month=2\r\nLast Year=100\r\nFirst Time=1\r\nBrand New Egg=0\r\n');
 assert.equal(made[made.indexOf(0x80)],0x80,'the euro sign is its windows-1252 byte');
 assert.deepEqual(readOddballzEggProfile(made),{values,name:'Wälly €'});
 // A name the reader would change is written between quotes: spaces at an end, a pair of quotes around it.
 for(const name of [' padded ','"quoted"',"'single'",'',' ','"','a"b','[x]',';x','=x'])assert.equal(readOddballzEggProfile(writeOddballzEggProfile({values:[[20,1]],name})).name,name,JSON.stringify(name));
 assert.equal(text(writeOddballzEggProfile({values:[[20,1]],name:'"quoted"'})),'[ODDBALLZ]\r\nAge=1\r\nOddball Name=""quoted""\r\n');
 // No name given: no name line, and the reader leaves the saved name alone.
 assert.deepEqual(readOddballzEggProfile(writeOddballzEggProfile({values:[[20,1]]})),{values:[[20,1]]});
 assert.deepEqual(readOddballzEggProfile(writeOddballzEggProfile({name:'Only'})),{values:[],name:'Only'});
 assert.deepEqual(ODDBALLZ_EGG_PROFILE_FIELDS,[6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,45,55,56,57,99,137]);
 // What no such file can hold is refused, never written wrong.
 assert.throws(()=>writeOddballzEggProfile({values:[[20,101]]}),/Invalid egg profile value for age/);
 assert.throws(()=>writeOddballzEggProfile({values:[[20,1.5]]}),/Invalid egg profile value for age/);
 assert.throws(()=>writeOddballzEggProfile({values:[[3,9]]}),/No supported fields/);
 assert.throws(()=>writeOddballzEggProfile({values:[[20,1]],name:'x'.repeat(129)}),/Invalid Oddball Name/);
 assert.throws(()=>writeOddballzEggProfile({values:[[20,1]],name:'line\nbreak'}),/Invalid Oddball Name/);
 assert.throws(()=>writeOddballzEggProfile({values:[[20,1]],name:'snow ☃'}),/Invalid Oddball Name/);
});

test('an egg’s download is its saved rows as that text, checked by reading it back',async()=>{
 const origin=memoryOrigin(),store=await openOddballzStorage({indexedDB:origin.indexedDB});
 try{
  await store.importEggProfile({tray:1,slot:6,values:[[20,18],[13,7],[55,31],[56,3]],name:'Wally'});
  const profiles=await store.readCreatureProfiles(),f=playpen();f.world.scene.creatureProfiles=profiles;
  const file=exportOddballzEggProfile(f.world,f.world.crate.eggs[0]);
  assert.equal(file.name,'Walret.ini');
  assert.equal(text(file.bytes),'[ODDBALLZ]\r\nFear=7\r\nAge=18\r\nOddball Name=Wally\r\nLast Day=31\r\nLast Month=3\r\n');
  // The file goes back into another egg as it came out.
  const read=readOddballzEggProfile(file.bytes);
  await store.importEggProfile({tray:2,slot:3,...read});
  const again=await store.readCreatureProfiles();
  for(const id of [13,20,55,56])assert.equal(again.integers.get('2/3/'+id),profiles.integers.get('1/6/'+id));
  assert.equal(again.eggNames.get('2/3'),'Wally');
  // An egg with nothing saved, and rows no such file can hold, give no file.
  assert.throws(()=>exportOddballzEggProfile(f.world,f.world.crate.eggs[1]),/No supported fields/);
  profiles.integers.set('2/3/20',400);assert.throws(()=>exportOddballzEggProfile(f.world,f.world.crate.eggs[1]),/Invalid egg profile value for age/);
  profiles.integers.set('2/3/20',4).set('2/3/55',31).set('2/3/56',2);assert.throws(()=>exportOddballzEggProfile(f.world,f.world.crate.eggs[1]),/visit date/);
  // A breed whose name no file name can hold is written under a safe one.
  assert.equal(exportOddballzEggProfile(f.world,{name:'Wal/ret?',tray:1,slot:7}).name,'Wal_ret_.ini');
 }finally{store.close();}
});
