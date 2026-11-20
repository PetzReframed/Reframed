import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserRuntimeFilesystem} from '../../web/petz/browser-runtime-filesystem.js';
import {openBrowserNativePlaysceneStorage,createBrowserNativePlayscenePersistence,BROWSER_PLAYSCENE_DIRECTORY} from '../../web/petz/browser-native-playscene-storage.js';
import {sharedIndexedDB} from '../shared/shared-tab-idb-model.mjs';
import {createNativePlaysceneFiles,editorPlaysceneCompanions,mountedPlaysceneReferences} from '../../web/petz/native-playscene-files.js';
import {nativeEditorAreaTables} from '../../web/petz/native-editor-area-construction.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {readEditorPlayscene} from '../../web/petz/browser-playscene-file.js';
import {buildEditorPlayscene,fullEditorPlayscene,playsceneBmp,playsceneIcon,playsceneWave,playsceneImaWave,playsceneMsWave} from './playscene-fixture.mjs';
// The Local Files Playscenes folder on the game's side: the real store owner over the real virtual filesystem, with
// a recording store (the durable one is IndexedDB in the browser checks) and a recording game side. What the game
// side itself decides (in use, the Area's registration) is checked in tests/petz/check_browser_local_files.py.
const AREA=BROWSER_PLAYSCENE_DIRECTORY,SHIPPED=AREA+'\\Kitchen.env';
test('mounted rooms in use follow current, pending, Editor and Host toy owners between requests',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=heap.hostServices.allocateNativePetConstruction;
 const {root}=nativeEditorAreaTables({container:'Area/Editor.env',sha256:'7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'});
 const editor=alloc(0x102c),name=alloc(8);heap.bytes(name).set(new TextEncoder().encode('EDITED\0'));heap.writePointer(editor,0xdbc,name);
 const rooms=['current','pending','edited','toy','idle'].map(label=>({label,path:AREA+'\\'+label+'.env'}));
 const areas=rooms.map(r=>({field0:root,fielddd4:22,field32a:r.label}));
 const host={field3b64:areas[3],flag366a:1},manager={field34:areas.map(fieldc=>({fieldc})),field38:areas.length,
  field4:{fieldc:areas[0]},field14:{fieldc:areas[1]},actors:[{execution:host}],actorCount:1};
 const world={getShlGlobals:()=>({field378:0}),global66a810:manager,global66a800:editor,global66a820:editor};
 assert.deepEqual(mountedPlaysceneReferences(world,rooms),rooms.slice(0,4).map(r=>r.path));
 world.global66a820=null;manager.field4.fieldc=areas[4];manager.field14.fieldc=null;host.flag366a=0;
 assert.deepEqual(mountedPlaysceneReferences(world,rooms),[rooms[4].path]);
});
const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
// The store's contract: a commit or a removal applies only while the record still has the content its writer saw.
// A record's path is in the game's character set (windows-1252), as the real store gives it.
const ansi=name=>Array.from(name,c=>c==='€'?'\x80':c).join('');
function store(){
 const rows=new Map(),log=[];let fail=null;
 return{rows,log,failNext:error=>{fail=error;},async loadFiles(){return[];},
  async commit({name,bytes,stat,expectedId}){if(fail){const e=fail;fail=null;throw e;}const key=name.toLowerCase(),old=rows.get(key)??null;if((old?.id??null)!==expectedId)throw Error('Playscene save conflicts with a newer browser copy.');const row={key,name,id:await sha(bytes),bytes:bytes.slice(),stat,path:AREA+'\\'+ansi(name)};rows.set(key,row);log.push(['commit',name]);return{key,name,id:row.id,stat,path:row.path};},
  async rename({name,to,stat,expectedId}){
   if(fail){const e=fail;fail=null;throw e;}
   const source=name.toLowerCase(),key=to.toLowerCase(),old=rows.get(source);
   if(old?.id!==expectedId||old.name!==name||source!==key&&rows.has(key))throw Error('Playscene rename conflict.');
   const row={...old,key,name:to,stat,path:AREA+'\\'+ansi(to)};
   rows.delete(source);rows.set(key,row);log.push(['rename',name,to]);return row;
  },
  async remove({name,expectedId}){if(fail){const e=fail;fail=null;throw e;}const key=name.toLowerCase(),old=rows.get(key);if(!old||old.id!==expectedId)throw Error('Playscene removal conflicts with a newer or missing browser copy.');rows.delete(key);log.push(['remove',name]);return old;}};
}
const SOUNDS='C:\\Petz\\Resource\\Playscene Editor',UPLOADS='C:\\Uploads',BIRD=Uint8Array.of(82,73,70,70,1,2,3);
async function fixture({use=()=>null,taken=()=>false,run=work=>work(),mounted=[]}={}){
 const filesystem=createBrowserRuntimeFilesystem({files:[{path:SHIPPED,bytes:Uint8Array.of(77,90)},{path:SOUNDS+'\\Bird1.wav',bytes:BIRD},...mounted],directories:['C:\\Petz'],currentDirectory:'C:\\Petz'}),s=store(),calls=[],kept=[];
 const persistence=await createBrowserNativePlayscenePersistence({store:s,filesystem,now:()=>1_000_000});
 const areas={use:base=>{calls.push(['use',base]);return use(base);},taken:base=>taken(base),register:base=>{calls.push(['register',base]);return true;},retire:base=>{calls.push(['retire',base]);return true;},refresh:()=>{calls.push(['refresh']);}};
 const files=createNativePlaysceneFiles({world:null,filesystem,persistence,areas,run,commit:()=>{calls.push(['commit']);},uploads:{added:(path,bytes,stat)=>{kept.push([path,bytes.length,stat]);}},now:()=>1_700_000_000_999});
 return{filesystem,store:s,calls,kept,persistence,files,listed:()=>persistence.list().map(h=>h.name)};
}
const scene=(change={})=>fullEditorPlayscene(change);

test('playscene storage rename rolls back a staged destination and carries the current source bytes',async()=>{
 const model=sharedIndexedDB(),open=tab=>openBrowserNativePlaysceneStorage({indexedDB:model.indexedDB(tab)});
 const store=await open('game'),peer=await open('peer'),stat={ctime:1,mtime:2};
 try{
  const source=await store.commit({name:'Garden.env',bytes:scene(),stat,expectedId:null});
  const latest=scene({author:'Peer edit'}),updated=await peer.commit({name:source.name,bytes:latest,stat,expectedId:source.id});
  const rename=id=>store.rename({name:source.name,to:'Park.env',expectedId:id,stat});
  await assert.rejects(rename(source.id),/conflicts/);
  model.failNextDelete(Error('disk full while deleting source'));
  await assert.rejects(rename(updated.id),/disk full/);
  const [retained,...others]=await peer.loadFiles();
  assert.deepEqual([retained.name,retained.id,retained.bytes,others],[source.name,updated.id,latest,[]]);
  const head=await rename(updated.id),[saved,...rest]=await peer.loadFiles();
  assert.deepEqual([head.name,head.id,saved.name,saved.id,saved.bytes,rest],['Park.env',updated.id,'Park.env',updated.id,latest,[]]);
 }finally{peer.close();store.close();}
});

test('an added playscene is stored, enters the folder and is registered; then it can be read back',async()=>{
 const f=await fixture(),bytes=scene(),made=await f.files.add({name:'Flower Corner.env',bytes});
 assert.deepEqual([made.ok,made.name,made.replaced,made.id],[true,'Flower Corner.env',false,await sha(bytes)]);
 assert.deepEqual(f.filesystem.fileBytes(AREA+'\\Flower Corner.env'),bytes);assert.deepEqual(f.store.rows.get('flower corner.env').bytes,bytes);
 assert.deepEqual(f.calls,[['register','Flower Corner'],['refresh']]);assert.deepEqual(f.listed(),['Flower Corner.env']);
 assert.equal(f.persistence.owns('flower corner.ENV'),true);assert.equal(f.persistence.owns('Kitchen.env'),false);
 const read=await f.files.read({name:'flower corner.env'});assert.deepEqual([read.ok,read.name],[true,'Flower Corner.env']);assert.deepEqual(read.bytes,bytes);
 assert.deepEqual(await f.files.read({name:'Nothing.env'}),{ok:false,code:'missing',detail:''});assert.deepEqual(await f.files.read({name:'Kitchen.env'}),{ok:false,code:'missing',detail:''},'a file of the game is not the player\'s to read');
});
test('a file that fails the reader or has no usable name changes nothing',async()=>{
 const f=await fixture(),bytes=scene();
 for(const [request,code,detail]of[
  [{name:'A.env',bytes:bytes.subarray(0,bytes.length-3)},'playscene-damaged','truncated'],[{name:'A.env',bytes:buildEditorPlayscene({backdrop:playsceneBmp(4,4,4)})},'playscene-damaged','picture'],
  [{name:'A.env',bytes:'text'},'playscene-damaged','size'],[{name:'A.env'},'playscene-damaged','size'],[{name:'A.env',bytes:Uint8Array.of(77,90,0,0)},'playscene-damaged','header'],
  [{name:'a.b.env',bytes},'name','playscene'],[{name:'..\\A.env',bytes},'name','playscene'],[{name:'Jard\u00edn.env',bytes},'name','playscene'],[{name:'x'.repeat(50)+'.env',bytes},'name','playscene-length'],[{name:'A.bmp',bytes},'name','playscene'],[{bytes},'name','playscene'],
 ])assert.deepEqual(await f.files.add(request),{ok:false,code,detail},JSON.stringify([request.name,code]));
 assert.deepEqual(f.calls,[]);assert.deepEqual(f.store.log,[]);assert.deepEqual(f.listed(),[]);
});
test('a name of the game\'s own is refused, as a file and as a registered Area',async()=>{
 const f=await fixture({taken:base=>base==='Asian Temple'}),bytes=scene();
 assert.deepEqual(await f.files.add({name:'kitchen.env',bytes}),{ok:false,code:'scene-original',detail:'kitchen.env'});
 assert.deepEqual(await f.files.add({name:'Kitchen.env',bytes,replace:true}),{ok:false,code:'scene-original',detail:'Kitchen.env'});
 assert.deepEqual(await f.files.add({name:'Asian Temple.env',bytes}),{ok:false,code:'scene-original',detail:'Asian Temple.env'});
 assert.deepEqual(f.filesystem.fileBytes(SHIPPED),Uint8Array.of(77,90));assert.deepEqual(f.store.log,[]);
 await f.files.add({name:'Mine.env',bytes});
 assert.deepEqual(await f.files.rename({name:'Mine.env',to:'Kitchen.env'}),{ok:false,code:'scene-original',detail:'Kitchen.env'});
 assert.deepEqual(await f.files.rename({name:'Mine.env',to:'Asian Temple.env'}),{ok:false,code:'scene-original',detail:'Asian Temple.env'});assert.deepEqual(f.listed(),['Mine.env']);
});
test('a stored name is replaced only when asked, and only while nothing holds it',async()=>{
 let held=null;const f=await fixture({use:()=>held}),first=scene(),second=scene({author:'Someone else'});
 await f.files.add({name:'Garden.env',bytes:first});f.calls.length=0;
 assert.deepEqual(await f.files.add({name:'garden.env',bytes:second}),{ok:false,code:'exists',detail:'Garden.env'});assert.deepEqual(f.calls,[]);
 for(held of ['scene-current','scene-editing','scene-toys']){assert.deepEqual(await f.files.add({name:'garden.env',bytes:second,replace:true}),{ok:false,code:held,detail:'Garden.env'});assert.deepEqual(f.filesystem.fileBytes(AREA+'\\Garden.env'),first);}
 held=null;f.calls.length=0;f.store.log.length=0;
 const made=await f.files.add({name:'garden.env',bytes:second,replace:true});assert.deepEqual([made.ok,made.name,made.replaced],[true,'garden.env',true]);
 // One commit over the stored record; the old Area and its saved rows go, the new one is registered.
 assert.deepEqual(f.store.log,[['commit','garden.env']]);assert.deepEqual(f.calls,[['use','Garden'],['retire','Garden'],['register','garden'],['refresh'],['commit']]);
 assert.deepEqual(f.filesystem.fileBytes(AREA+'\\garden.env'),second);assert.deepEqual(f.listed(),['garden.env']);assert.equal(f.store.rows.size,1);
});
test('a playscene in use is not removed; otherwise the store, the folder and the Area let it go',async()=>{
 let held='scene-toys';const f=await fixture({use:()=>held}),bytes=scene();await f.files.add({name:'Garden.env',bytes});await f.files.add({name:'Park.env',bytes});f.calls.length=0;
 for(held of ['scene-current','scene-editing','scene-toys'])assert.deepEqual(await f.files.remove({name:'Garden.env'}),{ok:false,code:held,detail:'Garden.env'});
 assert.deepEqual(f.listed(),['Garden.env','Park.env']);assert.equal(f.filesystem.fileExists(AREA+'\\Garden.env'),true);assert.ok(f.calls.every(c=>c[0]==='use'));
 held=null;f.calls.length=0;
 assert.deepEqual(await f.files.remove({name:'GARDEN.env'}),{ok:true,name:'Garden.env'});
 assert.deepEqual(f.calls,[['use','Garden'],['retire','Garden'],['refresh'],['commit']]);assert.deepEqual(f.listed(),['Park.env']);assert.equal(f.filesystem.fileExists(AREA+'\\Garden.env'),false);assert.equal(f.store.rows.has('garden.env'),false);
 assert.deepEqual(f.filesystem.fileBytes(AREA+'\\Park.env'),bytes);
 assert.deepEqual(await f.files.remove({name:'Garden.env'}),{ok:false,code:'missing',detail:''});assert.deepEqual(await f.files.remove({name:'Kitchen.env'}),{ok:false,code:'missing',detail:''});assert.equal(f.filesystem.fileExists(SHIPPED),true);
});
test('Local Files Add and Rename preserve mounted pack Go To names in both directions',async()=>{
 for(const [packed,target] of [['GARDEN.env','GardenTrn.env'],['GardenTrn.env','garden.env']]){
  const f=await fixture(),bytes=scene(),packBytes=scene({author:'Pack'});
  f.filesystem.mountReadOnlyFile({path:AREA+'\\'+packed,bytes:packBytes});
  assert.ok((await f.files.add({name:'Yard.env',bytes})).ok);
  f.store.log.length=0;f.calls.length=0;
  const refused={ok:false,code:'scene-original',detail:target};
  assert.deepEqual(await f.files.add({name:target,bytes}),refused);
  assert.deepEqual(await f.files.rename({name:'Yard.env',to:target}),refused);
  assert.deepEqual(f.store.log,[]);assert.deepEqual(f.calls,[]);
  assert.deepEqual(f.filesystem.fileBytes(AREA+'\\'+packed),packBytes);
  assert.deepEqual(f.listed(),['Yard.env']);
  assert.ok((await f.files.add({name:'YardTrn.env',bytes})).ok,'player-only room names keep their native behavior');
 }
});
test('Local Files refuses replacement and case-only rename into a protected transition alias',async()=>{
 const f=await fixture(),old=scene(),replacement=scene({author:'Updated'});
 assert.ok((await f.files.add({name:'Garden.env',bytes:old})).ok);
 f.filesystem.mountReadOnlyFile({path:AREA+'\\GardenTrn.env',bytes:scene({author:'Pack'})});
 f.store.log.length=0;
 assert.deepEqual(await f.files.add({name:'Garden.env',bytes:replacement,replace:true}),
  {ok:false,code:'scene-original',detail:'Garden.env'});
 assert.deepEqual(await f.files.rename({name:'Garden.env',to:'GARDEN.env'}),
  {ok:false,code:'scene-original',detail:'GARDEN.env'});
 assert.deepEqual(f.store.log,[]);assert.deepEqual(f.filesystem.fileBytes(AREA+'\\Garden.env'),old);
 assert.ok((await f.files.rename({name:'Garden.env',to:'Yard.env'})).ok);
});
test('Local Files rename after a peer edit leaves no orphaned destination',async()=>{
 const f=await fixture(),original=scene(),peer=scene({author:'Other player'});
 const added=await f.files.add({name:'Garden.env',bytes:original});
 assert.equal(added.ok,true);
 await f.store.commit({name:'Garden.env',bytes:peer,stat:{ctime:1,mtime:2},expectedId:added.id});
 f.calls.length=0;
 const answer=await f.files.rename({name:'Garden.env',to:'Meadow.env'});
 assert.deepEqual([answer.ok,answer.code],[false,'store']);
 assert.deepEqual(f.store.rows.get('garden.env').bytes,peer);
 assert.equal(f.store.rows.has('meadow.env'),false);
 assert.equal(f.filesystem.fileExists(AREA+'\\Meadow.env'),false);
 assert.deepEqual(f.listed(),['Garden.env']);
 assert.deepEqual(f.calls,[['use','Garden']]);
});
test('a rename stores the new name before the old one goes, and keeps the bytes',async()=>{
 let held=null;const f=await fixture({use:()=>held}),bytes=scene();await f.files.add({name:'Garden.env',bytes});await f.files.add({name:'Park.env',bytes:scene({author:'P'})});
 assert.deepEqual(await f.files.rename({name:'Garden.env',to:'Park.env'}),{ok:false,code:'exists',detail:'Park.env'});
 assert.deepEqual(await f.files.rename({name:'Garden.env',to:'a?.env'}),{ok:false,code:'name',detail:'playscene'});assert.deepEqual(await f.files.rename({name:'Gone.env',to:'B.env'}),{ok:false,code:'missing',detail:''});
 held='scene-toys';assert.deepEqual(await f.files.rename({name:'Garden.env',to:'Meadow.env'}),{ok:false,code:'scene-toys',detail:'Garden.env'});held=null;
 f.calls.length=0;f.store.log.length=0;
 const made=await f.files.rename({name:'Garden.env',to:'Meadow.env'});assert.deepEqual([made.ok,made.name],[true,'Meadow.env']);
 assert.deepEqual(f.store.log,[['rename','Garden.env','Meadow.env']]);assert.deepEqual(f.calls,[['use','Garden'],['retire','Garden'],['register','Meadow'],['refresh'],['commit']]);
 assert.deepEqual(f.filesystem.fileBytes(AREA+'\\Meadow.env'),bytes);assert.equal(f.filesystem.fileExists(AREA+'\\Garden.env'),false);assert.deepEqual(f.listed().sort(),['Meadow.env','Park.env']);
 // Other capitals: the same stored record under its new spelling.
 f.store.log.length=0;const again=await f.files.rename({name:'Meadow.env',to:'MEADOW.env'});assert.deepEqual([again.ok,again.name],[true,'MEADOW.env']);assert.deepEqual(f.store.log,[['rename','Meadow.env','MEADOW.env']]);
 assert.deepEqual(f.listed().sort(),['MEADOW.env','Park.env']);assert.deepEqual(f.filesystem.fileBytes(AREA+'\\MEADOW.env'),bytes);assert.equal(f.store.rows.get('meadow.env').name,'MEADOW.env');
 assert.deepEqual(await f.files.rename({name:'MEADOW.env',to:'MEADOW.env'}),{ok:true,name:'MEADOW.env'});
});
test('a store that fails, or a game that cannot be held, changes nothing',async()=>{
 const f=await fixture(),bytes=scene();
 f.store.failNext(Object.assign(Error('no room'),{name:'QuotaExceededError'}));assert.deepEqual(await f.files.add({name:'Garden.env',bytes}),{ok:false,code:'browser-quota',detail:'no room'});
 assert.deepEqual(f.listed(),[]);assert.equal(f.filesystem.fileExists(AREA+'\\Garden.env'),false);assert.deepEqual(f.calls,[]);
 await f.files.add({name:'Garden.env',bytes});f.calls.length=0;
 f.store.failNext(Error('blocked'));assert.deepEqual(await f.files.remove({name:'Garden.env'}),{ok:false,code:'store',detail:'blocked'});
 assert.deepEqual(f.listed(),['Garden.env']);assert.deepEqual(f.filesystem.fileBytes(AREA+'\\Garden.env'),bytes);assert.deepEqual(f.calls,[['use','Garden']]);
 // The store owner still works after a refused change.
 assert.equal((await f.files.remove({name:'Garden.env'})).ok,true);
 const busy=await fixture({run:async()=>null});
 for(const answer of [await busy.files.add({name:'Garden.env',bytes}),await busy.files.remove({name:'Garden.env'}),await busy.files.rename({name:'Garden.env',to:'B.env'})])assert.deepEqual(answer,{ok:false,code:'busy',detail:''});
 assert.deepEqual(busy.store.log,[]);
 assert.throws(()=>createNativePlaysceneFiles({world:null,filesystem:f.filesystem,persistence:null,run:w=>w()}),TypeError);
});
test('an added playscene gives the Editor the pictures and sounds it will look for, and replaces none',async()=>{
 const mine=playsceneBmp(3,3),f=await fixture({mounted:[{path:UPLOADS+'\\frame1.bmp',bytes:mine}]}),bytes=scene(),made=await f.files.add({name:'Garden.env',bytes});
 // Every embedded copy whose recorded file is missing: five pictures, the icon as a BMP file, four sounds. The
 // Editor's own Bird1.wav and the player's frame1.bmp are there already and stay as they are.
 assert.equal(made.supplied,10);
 const stat={mtime:1_700_000_000,ctime:1_700_000_000},icon=playsceneIcon(32,32,8);
 assert.deepEqual(f.kept.map(k=>k[0]).sort(),[SOUNDS+'\\Click.wav',SOUNDS+'\\Loop 01.WAV',SOUNDS+'\\Loop 05.WAV',SOUNDS+'\\Ocean1.wav',UPLOADS+'\\backdrop.bmp',UPLOADS+'\\bird.bmp',UPLOADS+'\\bird2.bmp',UPLOADS+'\\bird3.bmp',UPLOADS+'\\frame2.bmp',UPLOADS+'\\icon.bmp'].sort());
 assert.ok(f.kept.every(k=>k[2].mtime===stat.mtime&&k[2].ctime===stat.ctime));
 assert.deepEqual(f.filesystem.fileBytes(UPLOADS+'\\backdrop.bmp'),playsceneBmp(64,48,24));assert.deepEqual(f.filesystem.fileBytes(UPLOADS+'\\frame2.bmp'),playsceneBmp(20,12,24,{seed:2}));
 assert.deepEqual(f.filesystem.fileBytes(UPLOADS+'\\frame1.bmp'),mine);assert.deepEqual(f.filesystem.fileBytes(SOUNDS+'\\Bird1.wav'),BIRD);
 assert.deepEqual(f.filesystem.fileBytes(SOUNDS+'\\Loop 01.WAV'),playsceneImaWave());assert.deepEqual(f.filesystem.fileBytes(SOUNDS+'\\Click.wav').subarray(0,4),Uint8Array.of(82,73,70,70));
 // The icon is embedded without a file header and gets one: "BM", the size, the pixels after the header and its 256 colours.
 const file=f.filesystem.fileBytes(UPLOADS+'\\icon.bmp'),d=new DataView(file.buffer,file.byteOffset);
 assert.deepEqual([file[0],file[1],d.getUint32(2,true),d.getUint32(10,true)],[0x42,0x4d,14+icon.length,14+40+1024]);assert.deepEqual(file.subarray(14),icon);
 // A second playscene with the same files adds nothing; a replaced one neither.
 f.kept.length=0;assert.equal((await f.files.add({name:'Park.env',bytes})).supplied,0);assert.equal((await f.files.add({name:'Park.env',bytes,replace:true})).supplied,0);assert.deepEqual(f.kept,[]);
});
test('files recorded outside the Editor\'s folders are left alone; an icon copied from the backdrop keeps the backdrop',()=>{
 const picture=playsceneBmp(9,9),found=(change,exists=()=>false)=>{const bytes=buildEditorPlayscene(change);return editorPlaysceneCompanions(bytes,readEditorPlayscene(bytes),exists);};
 // A playscene of the original game names pictures anywhere on its disk.
 assert.deepEqual(found({backdrop:picture,backdropFile:'D:\\My Pictures\\beach.bmp',icon:playsceneIcon(8,8),iconFile:'C:\\Petz 5\\icon.bmp'}),[]);
 for(const name of ['C:\\Uploads\\sub\\a.bmp','C:\\Uploads Other\\a.bmp','C:\\Uploads\\a.bmp ','C:\\Uploads\\a.','C:\\Uploads\\'+'x'.repeat(241)])assert.deepEqual(found({backdrop:picture,backdropFile:name}),[],name);
 assert.deepEqual(found({backdrop:picture,backdropFile:'c:\\uploads\\Sky.BMP'}).map(c=>c.path),['C:\\Uploads\\Sky.BMP']);
 const both=found({backdrop:picture,backdropFile:'C:\\Uploads\\sky.bmp',icon:playsceneIcon(8,8),iconFile:'C:\\Uploads\\Sky.bmp'});
 assert.deepEqual(both.map(c=>c.path),['C:\\Uploads\\sky.bmp']);assert.deepEqual(both[0].bytes,picture);
 const sounds=found({background:[['Meow.wav','Bird1.wav'],[],[],[]],sounds:[{name:'Meow.wav',bytes:playsceneWave()},{name:'Bird1.wav',bytes:playsceneMsWave()}]},path=>path.endsWith('\\Bird1.wav'));
 assert.deepEqual(sounds.map(c=>c.path),[SOUNDS+'\\Meow.wav']);assert.deepEqual(sounds[0].bytes,playsceneWave());
});
test('a playscene the Editor saved under a name outside ASCII is known to the game by its own spelling',async()=>{
 const f=await fixture(),bytes=scene();
 // The Editor wrote Resource\Area\<0x80> Park.env; the store keeps the name as text, the game as its bytes.
 f.filesystem.mountFile({path:AREA+'\\\x80 Park.env',bytes});f.persistence.closed({path:AREA+'\\\x80 Park.env',bytes});await f.persistence.settled();
 assert.deepEqual(f.listed(),['€ Park.env']);assert.deepEqual((await f.files.read({name:'€ Park.env'})).bytes,bytes);
 assert.deepEqual(await f.files.remove({name:'€ Park.env'}),{ok:true,name:'€ Park.env'});
 assert.deepEqual(f.calls,[['use','\x80 Park'],['retire','\x80 Park'],['refresh'],['commit']]);assert.equal(f.filesystem.fileExists(AREA+'\\\x80 Park.env'),false);
});
test('the Editor\'s own save and a file from the window share one stored record',async()=>{
 const f=await fixture(),first=scene(),second=scene({author:'Edited'});await f.files.add({name:'Garden.env',bytes:first});
 // The Editor writes Resource\Area\Garden.env again: the commit is made against the record the window stored.
 f.persistence.closed({path:AREA+'\\Garden.env',bytes:second});await f.persistence.settled();
 assert.deepEqual(f.store.rows.get('garden.env').bytes,second);assert.equal(f.store.rows.get('garden.env').id,await sha(second));
 assert.equal((await f.files.remove({name:'Garden.env'})).ok,true);assert.equal(f.store.rows.size,0);
});
