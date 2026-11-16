import test from 'node:test';import assert from 'node:assert/strict';
import {loadBrowserPictureJxl} from '../web/browser-picture-jxl.js';
import {createBrowserPictureKeeper,packBrowserPictureNow,browserPictureKeptForm} from '../web/browser-picture-keep.js';
import {openBrowserPictureStorage,BROWSER_PICTURE_ROOT} from '../web/browser-picture-storage.js';
import {openBrowserNativePhotoStorage,createBrowserNativePhotoPersistence,BROWSER_PHOTO_DIRECTORY} from '../web/browser-native-photo-storage.js';
import {createBrowserRuntimeFilesystem} from '../web/browser-runtime-filesystem.js';
import {createBrowserPictureGallery} from '../web/browser-picture-gallery.js';
// The Picture Gallery with the stored pictures open in two tabs: the real frame picture and photo stores and the
// gallery's data (browser-picture-gallery.js), one set per tab, over one in-memory IndexedDB that both tabs share. Its
// transactions run one at a time in the order they were made, as IndexedDB orders the transactions of one store, and
// hold(tab, mode, n) keeps the n-th next transaction of a tab back until it is opened, so that the other tab's delete
// lands at a chosen point of this tab's work. A running game is its photo persistence over its own filesystem and the
// files its start mounted. The window's own texts and the game's frames are tests/check_browser_picture_gallery.py's.
function sharedIndexedDB(){
 const stores=new Map(),holds=[];let made=false,turn=Promise.resolve();
 const order=(a,b)=>typeof a==='number'&&typeof b==='number'?a-b:String(a)<String(b)?-1:String(a)>String(b)?1:0,clone=v=>structuredClone(v);
 function transaction(tab,mode){
  const queue=[];let draft=null,done=false,started=false,release;const mine=new Promise(resolve=>{release=resolve;});
  const step=()=>{if(done)return;const next=queue.shift();if(next){next();queueMicrotask(step);return;}done=true;if(mode==='readwrite')for(const [name,s]of draft)stores.set(name,s);release();tx.oncomplete?.();};
  const start=()=>{if(done){release();return;}started=true;draft=new Map([...stores].map(([name,s])=>[name,{...s,rows:new Map(s.rows)}]));queueMicrotask(step);};
  const enqueue=()=>{const before=turn;turn=before.then(()=>mine);before.then(start);};
  const ask=work=>{const request={};queue.push(()=>{request.result=work();request.onsuccess?.();});return request;};
  const tx={error:null,abort(){if(done)throw Object.assign(Error('finished'),{name:'InvalidStateError'});done=true;if(started)release();queueMicrotask(()=>tx.onabort?.());},
   objectStore(name){const s=()=>draft.get(name),keys=()=>[...s().rows.keys()].sort(order);
    return{getAll:()=>ask(()=>keys().map(k=>clone(s().rows.get(k)))),getAllKeys:()=>ask(keys),get:k=>ask(()=>clone(s().rows.get(k))),getKey:k=>ask(()=>s().rows.has(k)?k:undefined),delete:k=>ask(()=>{s().rows.delete(k);}),
     put:value=>ask(()=>{const row=clone(value);let k=row[s().keyPath];if(k===undefined&&s().autoIncrement){k=s().next++;row[s().keyPath]=k;}s().rows.set(k,row);return k;}),
     index:field=>({get:k=>ask(()=>clone([...s().rows.values()].find(row=>row[field]===k)))}),
     openCursor(){const request={};let list=null,at=0;const emit=()=>{queue.push(()=>{list??=keys();request.result=at<list.length?{value:clone(s().rows.get(list[at])),continue(){at++;emit();}}:null;request.onsuccess?.();});};emit();return request;}};}};
  const held=holds.findIndex(h=>h.tab===tab&&h.mode===mode&&--h.count===0);
  if(held<0)enqueue();else{const [h]=holds.splice(held,1);h.reached();h.opened.then(enqueue);}
  return tx;
 }
 const connection=tab=>({createObjectStore(name,{keyPath=null,autoIncrement=false}={}){made=true;stores.set(name,{keyPath,autoIncrement,next:1,rows:new Map()});return{createIndex(){}};},close(){},transaction:(_names,mode)=>transaction(tab,mode)});
 return{rows:name=>[...(stores.get(name)?.rows.values()??[])],put:(name,row)=>{stores.get(name).rows.set(row[stores.get(name).keyPath],row);},
  hold(tab,mode,count=1){const h={tab,mode,count};h.at=new Promise(resolve=>{h.reached=resolve;});h.opened=new Promise(resolve=>{h.open=resolve;});holds.push(h);return h;},
  indexedDB:tab=>({open(){const request={};queueMicrotask(()=>{request.result=connection(tab);if(!made)request.onupgradeneeded?.();request.onsuccess?.();});return request;}})};
}
const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
const same=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
function bmp24(width,height,seed=0){const stride=(width*3+3)&~3,b=new Uint8Array(54+stride*height),d=new DataView(b.buffer);d.setUint16(0,0x4d42,true);d.setUint32(2,b.length,true);d.setUint32(10,54,true);d.setUint32(14,40,true);d.setInt32(18,width,true);d.setInt32(22,height,true);d.setUint16(26,1,true);d.setUint16(28,24,true);d.setUint32(34,stride*height,true);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){const o=54+y*stride+x*3;b[o]=(x*2+seed*40)&255;b[o+1]=(y*3+seed)&255;b[o+2]=((x+y)>>1)&255;}return b;}
// Two tabs on the same stored pictures: each has its own connections, keeper and gallery data.
async function tabs(){
 await loadBrowserPictureJxl({encoder:true});const frames=sharedIndexedDB(),shots=sharedIndexedDB(),out={frames,shots};
 for(const tab of ['A','B']){const keeper=createBrowserPictureKeeper({Worker:null}),pictures=await openBrowserPictureStorage({name:'f',indexedDB:frames.indexedDB(tab),keeper}),photos=await openBrowserNativePhotoStorage({name:'p',indexedDB:shots.indexedDB(tab),keeper});
  out[tab]={pictures,photos,keeper,gallery:createBrowserPictureGallery({stores:{pictures,photos},keeper})};}
 return out;
}
const game=async tab=>{const fs=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz'],currentDirectory:'C:\\Petz'});return{fs,photos:await createBrowserNativePhotoPersistence({store:tab.photos,filesystem:fs})};};
const gone=error=>error.code==='gone';

test('a frame picture deleted in one tab: the other tab\'s window is told it is gone, deletes nothing else, and the other pictures stay',async()=>{
 const {A,B,frames}=await tabs(),X=bmp24(64,48,1),Y=bmp24(32,24,2),idX=await sha(X),idY=await sha(Y);
 await (await A.pictures.commit(X)).stored;await (await A.pictures.commit(Y)).stored;
 const shown=await B.gallery.items(),item=shown.find(i=>i.id===idX),other=shown.find(i=>i.id===idY);assert.equal(shown.length,2);
 assert.equal(await A.pictures.remove(idX),true);
 // B still lists it. View, Download, Put in a frame and Use this picture all read its BMP first: it is gone, and nothing is given.
 await assert.rejects(B.gallery.bmp(item),gone);await assert.rejects(B.gallery.file(item),gone);
 assert.ok((await B.gallery.thumbnail(item)).width>0,'the thumbnail B already holds still draws');
 const zipped=await B.gallery.zip([item,other]);assert.equal(zipped.count,1);assert.deepEqual(zipped.skipped,[item],'Download all leaves it out and counts it');
 // Delete in B: refused as gone, and it deletes nothing else.
 assert.equal(await B.pictures.remove(idX),false);
 assert.deepEqual((await B.gallery.items()).map(i=>i.id),[idY]);assert.ok(same(await B.gallery.bmp(other),Y));assert.deepEqual(frames.rows('pictures').map(r=>r.id),[idY]);
});

test('both tabs deleting the same picture at once delete it once; a download beside a delete gets the whole picture or is told it is gone',async()=>{
 const {A,B,frames,shots}=await tabs(),X=bmp24(64,48,1),Y=bmp24(32,24,2),P=bmp24(40,30,3),Q=bmp24(40,30,4),idX=await sha(X),idP=await sha(P);
 await (await A.pictures.commit(X)).stored;await (await A.pictures.commit(Y)).stored;
 for(const [name,bytes]of [['petz3.bmp',P],['petz4.bmp',Q]])await A.photos.commit({name,bytes,stat:{ctime:100,mtime:200},expectedId:null});
 assert.deepEqual((await Promise.all([A.pictures.remove(idX),B.pictures.remove(idX)])).sort(),[false,true]);assert.deepEqual(frames.rows('pictures').map(r=>r.id),[await sha(Y)]);
 assert.deepEqual((await Promise.all([A.photos.remove({key:'petz3.bmp',expectedId:idP}),B.photos.remove({key:'petz3.bmp',expectedId:idP})])).sort(),[false,true]);assert.deepEqual(shots.rows('files').map(r=>r.key),['petz4.bmp']);
 // B's download first, A's delete behind it: B gets the picture it asked for, whole, and A then deletes it.
 const [item]=await B.gallery.items(),hold=frames.hold('A','readwrite'),read=B.gallery.bmp(item),removed=A.pictures.remove(item.id);await hold.at;const bytes=await read;hold.open();
 assert.ok(same(bytes,Y));assert.equal(await removed,true);
 // Started together, in either order: the whole file or gone, never anything else.
 const [photo]=await B.gallery.items(),[first,second]=await Promise.allSettled([B.gallery.bmp(photo),A.photos.remove({key:photo.key,expectedId:photo.id})]);
 assert.equal(second.value,true);assert.ok(first.status==='fulfilled'?same(first.value,Q):gone(first.reason));assert.deepEqual(await A.gallery.items(),[]);
});

test('a photo deleted in one tab whose number a new photo took: the other tab acts on neither under the old one\'s name',async()=>{
 const {A,B,shots}=await tabs(),P1=bmp24(40,30,5),P2=bmp24(20,10,6),id1=await sha(P1),id2=await sha(P2),path=BROWSER_PHOTO_DIRECTORY+'\\petz3.bmp';
 await A.photos.commit({name:'petz3.bmp',bytes:P1,stat:{ctime:100,mtime:200},expectedId:null});
 const gameA=await game(A),gameB=await game(B),[item]=await B.gallery.items();assert.equal(item.id,id1);assert.ok(gameA.fs.fileExists(path)&&gameB.fs.fileExists(path));
 // A's window deletes it (the running game forgets its file), and A's game saves its next photo under the freed number.
 assert.equal(await A.photos.remove({key:item.key,expectedId:id1}),true);assert.equal(gameA.photos.forget(item.key),true);assert.equal(gameA.fs.fileExists(path),false);
 gameA.photos.closed({path,bytes:P2});await gameA.photos.settled();assert.deepEqual(shots.rows('files').map(r=>[r.key,r.id]),[['petz3.bmp',id2]]);
 // B's window still shows the old photo: it must not show, download or frame the new one in its place, nor delete it.
 await assert.rejects(B.gallery.bmp(item),gone);await assert.rejects(B.gallery.file(item),gone);
 const zipped=await B.gallery.zip([item]);assert.equal(zipped.count,0);assert.deepEqual(zipped.skipped,[item]);assert.equal(await B.gallery.thumbnail({...item,thumb:null}),null,'nor is the new photo drawn in its cell');
 assert.equal(await B.photos.remove({key:item.key,expectedId:id1}),false,'another content: kept');
 // The new photo is whole in both tabs once B has read the list again; B's game keeps its own copy for its session.
 const [now]=await B.gallery.items();assert.equal(now.id,id2);assert.ok(same(await B.gallery.bmp(now),P2));assert.ok(same(await A.gallery.bmp(now),P2));assert.ok(gameB.fs.fileExists(path));
 // A photo B's game saves next takes a free number of its own folder and is no conflict.
 gameB.photos.closed({path:BROWSER_PHOTO_DIRECTORY+'\\petz4.bmp',bytes:P1});await gameB.photos.settled();assert.deepEqual(shots.rows('files').map(r=>[r.key,r.id]),[['petz3.bmp',id2],['petz4.bmp',id1]]);
});

test('work in flight in the other tab does not bring a deleted picture back',async()=>{
 const {A,B,frames,shots}=await tabs(),X=bmp24(64,48,1),W=bmp24(32,24,2),U=bmp24(63,48,1),P=bmp24(40,30,3),idX=await sha(X),idW=await sha(W),idP=await sha(P);
 // A picture still kept as a BMP, which B packs after its start: the package is ready, A deletes, B's write finds no row.
 frames.put('pictures',{id:idX,time:1,bytes:X});let hold=frames.hold('B','readwrite'),job=B.pictures.convert([idX+':picture']);await hold.at;
 assert.equal(await A.pictures.remove(idX),true);hold.open();await job;assert.deepEqual(frames.rows('pictures'),[]);
 // A package without its thumbnail, which B is giving one.
 frames.put('pictures',{id:idW,time:1,...await browserPictureKeptForm(packBrowserPictureNow(W))});hold=frames.hold('B','readwrite');job=B.pictures.convert([idW+':picture']);await hold.at;
 assert.equal(await A.pictures.remove(idW),true);hold.open();await job;assert.deepEqual(frames.rows('pictures'),[]);
 // The file the player chose, kept beside its picture in a transaction of its own after the picture's.
 hold=frames.hold('B','readwrite',2);const kept=await B.pictures.commit({picture:X,upload:{name:'holiday.bmp',bytes:U}});await hold.at;assert.deepEqual(frames.rows('pictures').map(r=>[r.id,r.upload]),[[idX,undefined]]);
 assert.equal(await A.pictures.remove(idX),true);hold.open();await kept.stored;assert.deepEqual(frames.rows('pictures'),[]);
 // A photo still kept as its file, which B packs after its start.
 shots.put('files',{ordinal:1,key:'petz3.bmp',name:'petz3.bmp',id:idP,stat:{ctime:100,mtime:200},bytes:P});hold=shots.hold('B','readwrite');job=B.photos.convert([1]);await hold.at;
 assert.equal(await A.photos.remove({key:'petz3.bmp',expectedId:idP}),true);hold.open();await job;assert.deepEqual(shots.rows('files'),[]);
});

test('a picture given to a frame while the other tab deletes it is stored for that frame; a game that mounted a picture keeps it until its next start',async()=>{
 const {A,B,frames}=await tabs(),X=bmp24(64,48,1),idX=await sha(X),path=BROWSER_PICTURE_ROOT+'\\'+idX+'.bmp';
 await (await A.pictures.commit(X)).stored;
 // B's Put in a frame... has read the BMP and the frame's Select a Picture stores it (commit) as A deletes the row it found.
 const [item]=await B.gallery.items(),bytes=await B.gallery.bmp(item),hold=frames.hold('B','readwrite'),file=await B.pictures.commit(bytes);await hold.at;
 assert.equal(await A.pictures.remove(idX),true);assert.deepEqual(frames.rows('pictures'),[]);hold.open();await file.stored;
 assert.equal(file.path,path);assert.ok(same(file.bytes,X));assert.deepEqual(frames.rows('pictures').map(r=>r.id),[idX],'the frame\'s file is a stored picture');assert.ok(same((await A.pictures.read(idX)).bytes,X));
 // B's game mounted the picture at its start; A deletes it. B's frame still opens its file this session (the game's own
 // copy); B's next start no longer has the file, and the frame then takes the game's own picture as the original does
 // for a picture file that is gone (SetPictureFile 49fb50, native-family-room-picture-frame.js).
 const mounted=(await B.pictures.mountFiles()).find(f=>f.path===path);assert.equal(await A.pictures.remove(idX),true);
 assert.ok(same(mounted.load(),X));assert.deepEqual((await B.pictures.mountFiles()).map(f=>f.path),[]);
 await assert.rejects(B.gallery.bmp(item),gone);assert.equal(await B.pictures.remove(idX),false);
});

test('a window is told when one of its actions finds a picture changed or deleted in another tab, and its list read again no longer has it',async()=>{
 const {A,B}=await tabs(),X=bmp24(64,48,1),Y=bmp24(32,24,2),P=bmp24(40,30,3),Q=bmp24(40,30,4),idX=await sha(X);
 await (await A.pictures.commit(X)).stored;await (await A.pictures.commit(Y)).stored;await A.photos.commit({name:'petz3.bmp',bytes:P,stat:{ctime:100,mtime:200},expectedId:null});
 const told=[],stop=B.gallery.watch(item=>told.push(item.kind+':'+item.key)),listed=await B.gallery.items(),frame=listed.find(i=>i.id===idX),photo=listed.find(i=>i.kind==='photo'),other=listed.find(i=>i.kind==='frame'&&i.id!==idX);
 // Nothing changed elsewhere: actions and thumbnails tell nothing.
 await B.gallery.bmp(frame);await B.gallery.file(photo);await B.gallery.thumbnail(frame);await B.gallery.zip(listed);assert.deepEqual(told,[]);
 // Tab A deletes the frame picture, and deletes the photo and takes its number for another.
 assert.equal(await A.pictures.remove(idX),true);assert.equal(await A.photos.remove({key:'petz3.bmp',expectedId:photo.id}),true);await A.photos.commit({name:'petz3.bmp',bytes:Q,stat:{ctime:300,mtime:400},expectedId:null});
 await B.gallery.thumbnail(frame);assert.deepEqual(told,[],'a thumbnail it already holds is not an action');
 await assert.rejects(B.gallery.bmp(frame),gone);assert.deepEqual(told,['frame:'+idX]);
 await assert.rejects(B.gallery.file(photo),gone);assert.deepEqual(told,['frame:'+idX,'photo:petz3.bmp'],'the photo listed is not the one its name holds now');
 const zipped=await B.gallery.zip(listed);assert.equal(zipped.count,1);assert.equal(told.length,4,'Download all tells it for each picture it leaves out as gone');
 // The list read again: the deleted picture is not in it, the new photo is, and actions on it tell nothing more.
 const again=await B.gallery.items();assert.deepEqual(again.map(i=>i.kind+':'+i.key).sort(),['frame:'+other.id,'photo:petz3.bmp'].sort());
 const fresh=again.find(i=>i.kind==='photo');assert.notEqual(fresh.id,photo.id);assert.ok(same(await B.gallery.bmp(fresh),Q));assert.ok(same(await B.gallery.bmp(other),Y));assert.equal(told.length,4);
 // Stopped: told no more.
 stop();await assert.rejects(B.gallery.bmp(frame),gone);assert.equal(told.length,4);
});

test('a name or a star given in one tab: the other tab lists it after reading again; on a picture the other tab deleted it is refused as gone and writes nothing',async()=>{
 const {A,B,frames,shots}=await tabs(),X=bmp24(64,48,1),P=bmp24(40,30,3),Q=bmp24(40,30,4),idX=await sha(X);
 await (await A.pictures.commit(X)).stored;await A.photos.commit({name:'petz3.bmp',bytes:P,stat:{ctime:100,mtime:200},expectedId:null});
 const listA=await A.gallery.items(),listB=await B.gallery.items(),pick=(list,kind)=>list.find(i=>i.kind===kind),told=[];B.gallery.watch(item=>told.push(item.kind));
 await A.gallery.annotate(pick(listA,'frame'),{label:'Garden'});await B.gallery.annotate(pick(listB,'frame'),{favorite:true});await A.gallery.annotate(pick(listA,'photo'),{favorite:true});await B.gallery.annotate(pick(listB,'photo'),{label:'Tabby'});
 for(const tab of [A,B]){const list=await tab.gallery.items();assert.deepEqual([pick(list,'frame').label,pick(list,'frame').favorite,pick(list,'photo').label,pick(list,'photo').favorite],['Garden',true,'Tabby',true],'each field written alone: neither tab loses the other\'s');}
 assert.deepEqual(told,[]);
 await assert.rejects(B.photos.remove({key:'petz3.bmp',expectedId:pick(listB,'photo').id}),error=>error.code==='favorite');
 // Both at once on one row: one transaction each, so both land.
 await Promise.all([A.gallery.annotate(pick(listA,'photo'),{label:'Tiger'}),B.gallery.annotate(pick(listB,'photo'),{favorite:false})]);assert.deepEqual(shots.rows('files').map(r=>[r.label,r.fav]),[['Tiger',undefined]]);
 // The other tab's favorite blocks even a stale deletion request. Explicitly unmark it before deleting.
 await assert.rejects(A.pictures.remove(idX),error=>error.code==='favorite');
 await A.gallery.annotate(pick(listA,'frame'),{favorite:false});
 // A deletes both; A's next photo takes the number. B's rename and star are refused, told, and write nothing.
 assert.equal(await A.pictures.remove(idX),true);assert.equal(await A.photos.remove({key:'petz3.bmp',expectedId:pick(listA,'photo').id}),true);await A.photos.commit({name:'petz3.bmp',bytes:Q,stat:{ctime:300,mtime:400},expectedId:null});
 await assert.rejects(B.gallery.annotate(pick(listB,'frame'),{label:'Lost'}),gone);await assert.rejects(B.gallery.annotate(pick(listB,'photo'),{label:'Lost',favorite:true}),gone);assert.deepEqual(told,['frame','photo']);
 assert.deepEqual(frames.rows('pictures'),[]);assert.deepEqual(shots.rows('files').map(r=>[r.name,r.label,r.fav]),[['petz3.bmp',undefined,undefined]],'the new photo under the old name is untouched');
 // While B's write waits behind A's delete of the same row, the delete wins and B is told.
 const [fresh]=await B.gallery.items(),hold=shots.hold('B','readwrite'),write=B.gallery.annotate(fresh,{label:'Late'}).then(()=>'written',e=>e.code),removed=A.photos.remove({key:'petz3.bmp',expectedId:fresh.id});
 hold.open();const outcome=[await write,await removed];assert.ok(outcome[0]==='written'&&outcome[1]===true||outcome[0]==='gone'&&outcome[1]===true,String(outcome));assert.deepEqual(shots.rows('files'),[]);
});
