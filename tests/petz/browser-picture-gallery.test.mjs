import test from 'node:test';import assert from 'node:assert/strict';
import {unzipSync} from '../../web/vendor/fflate.js';
import {loadBrowserPictureJxl,browserPictureJxlPixels,writeBrowserPictureJxlPackage,browserPictureJxlFile,browserPictureJxlFileInfo,browserPictureJxlPhotoTurns,BROWSER_PICTURE_JXL_BAND} from '../../web/shared/browser-picture-jxl.js';
import {createBrowserPictureKeeper,packBrowserPictureNow,browserPictureKeptForm} from '../../web/shared/browser-picture-keep.js';
import {readFileSync} from 'node:fs';
import {openBrowserPictureStorage,validateBrowserPicture} from '../../web/petz/browser-picture-storage.js';
import {openBrowserNativePhotoStorage,createBrowserNativePhotoPersistence,browserPhotoBackupEntries,BROWSER_PHOTO_DIRECTORY} from '../../web/shared/browser-native-photo-storage.js';
import {createBrowserRuntimeFilesystem} from '../../web/petz/browser-runtime-filesystem.js';
import {createBrowserPictureGallery,browserPictureGalleryName,browserPictureFrameReferences,browserPictureGalleryBmp,browserPictureGalleryPngPixels,browserPictureGalleryView,browserPictureGalleryLabel,browserPictureGalleryTitle,browserPictureGalleryRooms,browserPictureGalleryRoomCounts,browserPictureGalleryCounts,browserPictureGalleryDeletion,BROWSER_PICTURE_GALLERY_SORTS,BROWSER_PICTURE_GALLERY_FORMATS} from '../../web/shared/browser-picture-gallery.js';
import {browserPngToBmp} from '../../web/shared/browser-picture-png.js';
import {encodePhotoPng,encodePhotoGif,validateEncodedPhoto} from '../../web/shared/browser-photo-encoding.js';
import {BrowserRefusal,browserRefusalText} from '../../web/shared/browser-refusal.js';
import {createBrowserApplicationMenuPlatform,BROWSER_PICTURE_GALLERY_COMMAND,browserPictureGalleryKeys,BROWSER_LOCAL_FILES_COMMAND} from '../../web/shared/browser-application-menu-platform.js';
import {TEST_PETS} from './test-pets.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
// The Picture Gallery's data (browser-picture-gallery.js) over the real frame picture and photo stores on a small
// in-memory IndexedDB, a keeper that packs on the calling thread, and the File menu's row. The window, the game's side
// and real IndexedDB are tests/petz/check_browser_picture_gallery.py's. Every picture is made here.
test('transparent gallery JPEG XL downloads encode the decoded rows without temporary BMP, RGB or mask buffers',async()=>{
 const width=37,height=17,count=width*height,rgba=new Uint8ClampedArray(count*4+16).subarray(8,-8);
 for(let i=0;i<count;i++)rgba.set([i%256,(i*17)%256,(i*53)%256,[0,1,127,255][i%4]],i*4);
 const copy=rgba.slice(),clear=Uint8Array.from({length:count},(_,i)=>Number(rgba[i*4+3]===0));
 const expected=encodePhotoPng(browserPictureGalleryBmp(width,height,rgba).subarray(14),{width,height,clear});
 const item={kind:'photo',key:'petz0.jxl',name:'petz0.jxl',id:'owned',alpha:true};
 const gallery=createBrowserPictureGallery({stores:{photos:{read:async()=>({id:'owned',bytes:Uint8Array.of(0xff,0x0a)})}},
  keeper:{pixels:async()=>({width,height,rgba})}});
 const sizes=new Set([count,count*3,54+Math.ceil(width*3/4)*4*height]),allocated=[],Bytes=Uint8Array;
 let download;
 try{
  globalThis.Uint8Array=new Proxy(Bytes,{construct(target,args){if(sizes.has(args[0]))allocated.push(args[0]);return Reflect.construct(target,args);}});
  download=await gallery.download(item,'png');
 }finally{globalThis.Uint8Array=Bytes;}
 assert.equal(download.extension,'png');assert.deepEqual(download.bytes,expected);assert.deepEqual(rgba,copy);
 assert.deepEqual(allocated,[]);
});
// A picture changed or deleted in another tab, a GIF photo without the page's decoder and a picture that cannot be read
// are refused in the page's words (i18n), else in the English catalog's. The first keeps its code, and an entry the
// page's catalog leaves out stays English.
test('the gallery\'s refusals are the catalog\'s, in the page\'s words when the page gives them',async()=>{
 const english=createBrowserI18n(),i18n=createBrowserI18n({messages:{'pictureGallery.gone':'Gone elsewhere.','pictureGallery.unreadable':'<b>Unreadable.</b>'}});
 const photo=name=>({kind:'photo',key:name,name,id:'owned'}),stores=found=>({photos:{read:async()=>found}}),keeper={pixels:async()=>null};
 const refusal=async(options,work)=>{try{await work(createBrowserPictureGallery({keeper,...options}));}catch(error){return error;}assert.fail('not refused');};
 for(const [given,words] of [[{},english],[{i18n},i18n]]){
  const gone=await refusal({...given,stores:stores(null)},gallery=>gallery.file(photo('petz0.bmp')));
  assert.equal(gone.code,'gone');assert.equal(gone.message,words.t('pictureGallery.gone'));
  const gif=await refusal({...given,stores:stores({id:'owned',bytes:Uint8Array.of(0x47,0x49,0x46)})},gallery=>gallery.bmp(photo('petz1.gif')));
  assert.equal(gif.message,'GIF photos cannot be converted here.');
  const unreadable=await refusal({...given,stores:stores({id:'owned',bytes:Uint8Array.of(0xff,0x0a)})},gallery=>gallery.pixels(photo('petz2.jxl')));
  assert.equal(unreadable.message,words.t('pictureGallery.unreadable'));
 }
 assert.deepEqual(['pictureGallery.gone','pictureGallery.unreadable'].map(key=>english.t(key)),['That picture was changed or deleted in another tab.','The picture cannot be read.']);
 assert.equal(i18n.t('pictureGallery.unreadable'),'<b>Unreadable.</b>');
});
function memoryIndexedDB(){
 const stores=new Map();let made=false;
 const order=(a,b)=>typeof a==='number'&&typeof b==='number'?a-b:String(a)<String(b)?-1:String(a)>String(b)?1:0,clone=v=>v instanceof Blob?v:structuredClone(v);
 const db={createObjectStore(name,{keyPath=null,autoIncrement=false}={}){made=true;stores.set(name,{keyPath,autoIncrement,next:1,rows:new Map()});return{createIndex(){}};},close(){},
  transaction(_names,mode){
   const draft=new Map([...stores].map(([name,s])=>[name,{...s,rows:new Map(s.rows)}])),queue=[];let done=false,running=false;
   const run=()=>{if(running)return;running=true;queueMicrotask(function step(){if(done)return;const next=queue.shift();if(next){next();queueMicrotask(step);return;}done=true;if(mode==='readwrite')for(const [name,s]of draft)stores.set(name,s);tx.oncomplete?.();});};
   const ask=work=>{const request={};queue.push(()=>{request.result=work();request.onsuccess?.();});run();return request;};
   const tx={error:null,abort(){if(done)throw Object.assign(Error('finished'),{name:'InvalidStateError'});done=true;queueMicrotask(()=>tx.onabort?.());},
    objectStore(name){const s=draft.get(name),keys=()=>[...s.rows.keys()].sort(order);
     return{getAll:()=>ask(()=>keys().map(k=>clone(s.rows.get(k)))),getAllKeys:()=>ask(keys),get:k=>ask(()=>clone(s.rows.get(k))),getKey:k=>ask(()=>s.rows.has(k)?k:undefined),delete:k=>ask(()=>{s.rows.delete(k);}),
      put:(value,key)=>ask(()=>{const row=clone(value);let k=key??(s.keyPath?row[s.keyPath]:undefined);if(k===undefined&&s.autoIncrement){k=s.next++;row[s.keyPath]=k;}s.rows.set(k,row);return k;}),
      index:field=>({get:k=>ask(()=>clone([...s.rows.values()].find(row=>row[field]===k))),
       getKey:k=>ask(()=>[...s.rows].find(([,row])=>row[field]===k)?.[0])}),
      openCursor(){const list=keys(),request={};let at=0;const emit=()=>{queue.push(()=>{request.result=at<list.length?{value:clone(s.rows.get(list[at])),continue(){at++;emit();}}:null;request.onsuccess?.();});run();};emit();return request;}};}};
   run();return tx;}};
 return{store:name=>stores.get(name).rows,rows:name=>[...(stores.get(name)?.rows.values()??[])],indexedDB:{open(){const request={};queueMicrotask(()=>{request.result=db;if(!made)request.onupgradeneeded?.();request.onsuccess?.();});return request;}}};
}
const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
const same=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
function bmp24(width,height,seed=0){const stride=(width*3+3)&~3,b=new Uint8Array(54+stride*height),d=new DataView(b.buffer);d.setUint16(0,0x4d42,true);d.setUint32(2,b.length,true);d.setUint32(10,54,true);d.setUint32(14,40,true);d.setInt32(18,width,true);d.setInt32(22,height,true);d.setUint16(26,1,true);d.setUint16(28,24,true);d.setUint32(34,stride*height,true);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){const o=54+y*stride+x*3;b[o]=(x*2+seed*40)&255;b[o+1]=(y*3+seed)&255;b[o+2]=((x+y)>>1)&255;}return b;}
const keeper=createBrowserPictureKeeper({Worker:null,quiet:0}),stat={ctime:100,mtime:200};
async function fixture(){
 const frames=memoryIndexedDB(),shots=memoryIndexedDB(),pictures=await openBrowserPictureStorage({name:'f',indexedDB:frames.indexedDB,keeper}),photos=await openBrowserNativePhotoStorage({name:'p',indexedDB:shots.indexedDB,keeper});
 const A=bmp24(64,48,1),photo=bmp24(40,30,2),png=encodePhotoPng(bmp24(20,10,3).subarray(14)),gif=encodePhotoGif(bmp24(12,8,4).subarray(14));
 await (await pictures.commit({picture:A,upload:{name:'holiday.bmp',bytes:bmp24(63,48,1)}})).stored;
 for(const [name,bytes]of [['petz3.bmp',photo],['petz3.png',png],['petz4.gif',gif]])await photos.commit({name,bytes,stat:{ctime:100,mtime:name==='petz4.gif'?300:200},expectedId:null});
 return{frames,shots,pictures,photos,A,photo,png,gif};
}

test('camera names survive storage, search, download and clearing a custom title without changing the file key',async()=>{
 await loadBrowserPictureJxl({encoder:true});
 const f=await fixture(),gallery=createBrowserPictureGallery({stores:f,keeper});
 const filesystem=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz'],currentDirectory:'C:\\Petz'});
 const persistence=await createBrowserNativePhotoPersistence({store:f.photos,filesystem});
 const pets=TEST_PETS.maleDog.name+' & '+TEST_PETS.femaleCat.name,title=pets+' - petz8';
 const file={path:BROWSER_PHOTO_DIRECTORY+'\\petz8.png',bytes:f.png};
 await persistence.closed(file,pets);
 const listed=async()=>(await gallery.items()).find(i=>i.key==='petz8.png');
 const item=await listed();
 assert.equal(browserPictureGalleryTitle(item),title);
 assert.deepEqual(browserPictureGalleryView(await gallery.items(),{search:TEST_PETS.femaleCat.name}),[item]);
 assert.equal(browserPictureGalleryName(item,new Set(),'jxl'),title+'.jxl');
 assert.equal(browserPictureGalleryName({...item,petNames:pets+'/:*'}),pets+'___ - petz8.bmp');
 const zip=await gallery.zip([item],{format:'png'});
 assert.ok(same(unzipSync(new Uint8Array(await zip.file.arrayBuffer()))['Photos/'+title+'.png'],f.png));
 await gallery.annotate(item,{label:'Family'});
 assert.equal(browserPictureGalleryName(await listed()),'Family.bmp');
 await gallery.annotate(item,{label:''});
 assert.equal(browserPictureGalleryName(await listed()),title+'.bmp');
 await persistence.closed(file);
 assert.equal(browserPictureGalleryTitle(await listed()),'petz8');
});

test('download names contain only the export extension, with numbered collisions across original formats',()=>{
 const taken=new Set(),id='ab'.repeat(32),other='ab'.repeat(6)+'cd'.repeat(26);
 assert.equal(browserPictureGalleryName({kind:'photo',name:'petz3.bmp'},taken),'petz3.bmp');
 assert.equal(browserPictureGalleryName({kind:'photo',name:'petz3.png'},taken),'petz3 (2).bmp');
 assert.equal(browserPictureGalleryName({kind:'photo',name:'Petz3.GIF'},taken),'Petz3 (3).bmp');
 assert.equal(browserPictureGalleryName({kind:'frame',id},taken),'picture-'+id.slice(0,12)+'.bmp');
 assert.equal(browserPictureGalleryName({kind:'frame',id:other},taken),'picture-'+other.slice(0,13)+'.bmp','two pictures sharing 12 digits take one more');
 assert.equal(browserPictureGalleryName({kind:'photo',name:'petz3.bmp'},taken),'petz3 (4).bmp');
 const bmp=browserPictureGalleryBmp(2,1,Uint8Array.of(255,0,0,255,0,0,255,255));assert.deepEqual([...bmp.subarray(54,62)],[0,0,255,255,0,0,0,0]);
});

test('multiword gallery search and name sorting read each eligible photo title once',()=>{
 let reads=0;
 const photo=(key,label,time)=>({kind:'photo',key,time,get label(){reads++;return label;}});
 const pet=TEST_PETS.maleDog.name; //photos titled after the pet in them
 const items=[photo('a',`${pet} Portrait 10.png`,7),photo('b',`${pet} Portrait 2.jxl`,4),
  photo('c',`${pet.toUpperCase()} portrait 2.bmp`,6),photo('d',`${pet} sleeping`,1),
  {kind:'frame',get label(){assert.fail('a filtered-out item must not be read');}}];
 const names=browserPictureGalleryView(items,{show:'photos',search:`${pet.toLowerCase()} portrait`,sort:'name'});
 assert.deepEqual(names.map(row=>row.key),['c','b','a'],'numeric name order with newest first on ties');
 assert.equal(reads,4);
 reads=0;
 browserPictureGalleryView(items,{show:'photos',sort:'newest'});
 assert.equal(reads,0,'no title needed in an unfiltered date sort');
});

test('favorite pictures and photos resist stale deletion requests, and bulk selection excludes favorites',async()=>{
 const f=await fixture(),gallery=createBrowserPictureGallery({stores:{pictures:f.pictures,photos:f.photos},keeper});
 try{
  const stale=await gallery.items(),frame=stale.find(i=>i.kind==='frame'),photo=stale.find(i=>i.name==='petz3.png');
  await gallery.annotate(frame,{favorite:true});await gallery.annotate(photo,{favorite:true});
  const chosen=browserPictureGalleryDeletion(stale,await gallery.items());assert.equal(chosen.protected,2);assert.deepEqual(chosen.items.map(i=>i.name),['petz4.gif','petz3.bmp']);
  assert.equal(await f.pictures.isFavorite(frame.id),true);
  await assert.rejects(f.pictures.remove(frame.id),e=>e.code==='favorite');
  await assert.rejects(f.photos.remove({key:photo.key,expectedId:photo.id}),e=>e.code==='favorite');
  assert.equal((await gallery.items()).length,4,'both deletion transactions preserve favorite records');
  assert.deepEqual(browserPictureGalleryDeletion((await gallery.items()).filter(i=>i.favorite)),{items:[],protected:2});
  await gallery.annotate(frame,{favorite:false});await gallery.annotate(photo,{favorite:false});
  assert.equal(await f.pictures.remove(frame.id),true);assert.equal(await f.photos.remove({key:photo.key,expectedId:photo.id}),true);
 }finally{f.pictures.close();f.photos.close();}
});

test('gallery titles and exports strip image suffixes without changing source identities',()=>{
 for(const name of['Petz12.PNG','Petz12.png.jxl']){
  const item={kind:'photo',key:name,name,label:null};assert.equal(browserPictureGalleryTitle(item),'Petz12');
  for(const format of['jxl','png','bmp','gif'])assert.equal(browserPictureGalleryName(item,new Set(),format),'Petz12.'+format);
  assert.equal(item.name,name);assert.equal(item.key,name);
 }
 assert.equal(browserPictureGalleryTitle({kind:'frame',name:'garden.png',label:'My cat.png.jxl'}),'My cat');
 assert.equal(browserPictureGalleryName({kind:'photo',name:'old.png',label:'cat.png.jxl'},new Set(),'gif'),'cat.gif');
});

test('the frame pictures the stored settings name: the checkpoint first, then the registry key; other files are not pictures',()=>{
 const name='petz-native.application.v1',key=name+':80000002:SOFTWARE\\STUDIOMYTHOS\\PETZ 5\\4.00.00',id='0f'.repeat(32),ansi=s=>[...s].map(c=>c.charCodeAt(0)).concat(0);
 const record=values=>JSON.stringify({version:1,values}),storage=items=>({getItem:k=>items[k]??null});
 const value=(n,path)=>({name:n,type:1,bytes:ansi(path)});
 assert.deepEqual(browserPictureFrameReferences(storage({[key]:record([value("YELLOW PICTURE FRAME 7'S PICTFILE",'C:\\Petz\\Pictures\\'+id.toUpperCase()+'.bmp'),value("RED PICTURE FRAME 9'S PICTFILE",'\\Art\\AutoBuild\\Picture.bmp'),value("YELLOW PICTURE FRAME 7'S PHYSICAL",'x')])})),[{key:"YELLOW PICTURE FRAME 7'S PICTFILE",id}]);
 const staged={[name+':world-checkpoint.v1']:JSON.stringify({version:1,entries:[[key,record([value("Wanted Poster 3's PictFile",'c:\\petz\\pictures\\'+id+'.bmp')])]]}),[key]:record([])};
 assert.deepEqual(browserPictureFrameReferences(storage(staged)).map(r=>r.id),[id],'the checkpoint\'s entry wins');
 assert.deepEqual(browserPictureFrameReferences(storage({[name+':world-checkpoint.v1']:JSON.stringify({version:1,entries:[[key,null]]}),[key]:record([value("A 1's PictFile",'C:\\Petz\\Pictures\\'+id+'.bmp')])})),[],'deleted in the checkpoint');
 assert.deepEqual(browserPictureFrameReferences(storage({[key]:'not json'})),[]);assert.deepEqual(browserPictureFrameReferences(null),[]);
});

test('the gallery lists every stored picture newest first with its thumbnail, and gives each as its BMP, one or all in a ZIP',async()=>{
 await loadBrowserPictureJxl({encoder:true});const f=await fixture(),gallery=createBrowserPictureGallery({stores:{pictures:f.pictures,photos:f.photos},keeper});
 const items=await gallery.items();assert.deepEqual(items.map(i=>i.kind==='photo'?i.name:'frame '+i.name),['frame holiday.bmp','petz4.gif','petz3.bmp','petz3.png'],'newest first');
 const frame=items.find(i=>i.kind==='frame');assert.deepEqual([frame.width,frame.height,frame.size,frame.packed,frame.damaged],[64,48,f.A.length,true,false]);
 for(const item of items){assert.ok(item.thumb instanceof Uint8Array);const pixels=await gallery.thumbnail(item);assert.equal(pixels.width,item.width);}
 assert.ok(same(await gallery.bmp(frame),f.A));const png=items.find(i=>i.name==='petz3.png');assert.ok(same(await gallery.bmp(png),browserPngToBmp(f.png)));
 const bmpPhoto=items.find(i=>i.name==='petz3.bmp');assert.ok(same(await gallery.bmp(bmpPhoto),f.photo));
 await assert.rejects(gallery.bmp(items.find(i=>i.name==='petz4.gif')),/GIF photos cannot be converted here/);
 // A GIF photo through the page's decoder (here the writer's own colours): the BMP of its pixels.
 const withGif=createBrowserPictureGallery({stores:{pictures:f.pictures,photos:f.photos},keeper,decodeGif:async()=>({width:12,height:8,rgba:new Uint8Array(12*8*4).fill(7)})});
 assert.equal((await withGif.bmp(items.find(i=>i.name==='petz4.gif'))).length,54+12*3*8);
 const zipped=await withGif.zip(items,{format:'bmp'}),members=unzipSync(new Uint8Array(await zipped.file.arrayBuffer()));assert.equal(zipped.count,4);assert.match(zipped.file.name,/^petz-pictures-\d{8}T\d{6}\.\d{3}Z\.zip$/);
 assert.deepEqual(Object.keys(members).sort(),['Frame Pictures/picture-'+frame.id.slice(0,12)+'.bmp','Photos/petz3 (2).bmp','Photos/petz3.bmp','Photos/petz4.bmp']);assert.ok(same(members['Frame Pictures/picture-'+frame.id.slice(0,12)+'.bmp'],f.A));
 // A picture that cannot be read is left out of the ZIP and named; one deleted meanwhile is said to be gone.
 f.frames.store('pictures').get(frame.id).jxl[60]^=1;const partial=await withGif.zip(items,{format:'bmp'});assert.equal(partial.count,3);assert.deepEqual(partial.skipped.map(i=>i.kind),['frame']);
 assert.equal(await f.photos.remove({key:'petz3.png',expectedId:png.id}),true);await assert.rejects(gallery.bmp(png),e=>e.code==='gone');
});

test('the stores: a catalog without packages, a package read as stored, deletion only of the content shown; the game forgets a deleted photo',async()=>{
 await loadBrowserPictureJxl({encoder:true});const f=await fixture(),[frame]=await f.pictures.catalog(),shots=await f.photos.catalog();
 assert.deepEqual(Object.keys(frame).sort(),['damaged','favorite','height','id','label','name','packed','size','thumb','time','width']);assert.deepEqual(Object.keys(shots[0]).sort(),['alpha','damaged','favorite','height','id','key','label','name','ordinal','packed','room','size','thumb','time','width']);assert.equal(frame.name,'holiday.bmp');
 assert.deepEqual(shots.map(s=>[s.name,s.width,s.height]),[['petz3.bmp',40,30],['petz3.png',20,10],['petz4.gif',12,8]]);
 const raw=await f.pictures.read(frame.id,{packed:true});assert.ok(raw.jxl&&!raw.bytes);assert.ok(same((await f.pictures.read(frame.id)).bytes,f.A));assert.equal(await f.pictures.read('0'.repeat(64)),null);
 assert.equal(await f.photos.remove({key:'petz3.bmp',expectedId:'0'.repeat(64)}),false,'another content: kept');assert.equal(await f.photos.remove({key:'petz3.bmp',expectedId:await sha(f.photo)}),true);
 assert.equal(await f.pictures.remove(frame.id),true);assert.equal(await f.pictures.remove(frame.id),false);assert.deepEqual(await f.pictures.catalog(),[]);
 // A running game: the photo's file leaves the folder and the record of it, so the next save of that name is no conflict.
 const fs=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz'],currentDirectory:'C:\\Petz'}),closed=[],persistence=await createBrowserNativePhotoPersistence({store:f.photos,filesystem:fs});
 assert.equal(fs.fileExists(BROWSER_PHOTO_DIRECTORY+'\\petz4.gif'),true);assert.equal(await f.photos.remove({key:'petz4.gif',expectedId:await sha(f.gif)}),true);assert.equal(persistence.forget('petz4.gif'),true);
 assert.equal(fs.fileExists(BROWSER_PHOTO_DIRECTORY+'\\petz4.gif'),false);persistence.closed({path:BROWSER_PHOTO_DIRECTORY+'\\petz4.gif',bytes:f.gif});await persistence.settled();
 assert.ok(f.shots.rows('files').some(r=>r.name==='petz4.gif'),'saved again under its name');void closed;
 // A package stored before thumbnails: the gallery makes one in the moment, keeping it nowhere.
 const P=bmp24(50,40,9),idP=await sha(P),old=memoryIndexedDB(),store=await openBrowserPictureStorage({name:'o',indexedDB:old.indexedDB,keeper});old.store('pictures').set(idP,{id:idP,time:1,...await browserPictureKeptForm(packBrowserPictureNow(P))});
 const gallery=createBrowserPictureGallery({stores:{pictures:store,photos:f.photos},keeper}),item=(await gallery.items()).find(i=>i.kind==='frame');assert.equal(item.thumb,null);
 assert.deepEqual([(await gallery.thumbnail(item)).width,(await gallery.thumbnail(item)).height],[50,40]);assert.equal(old.store('pictures').get(idP).thumb,undefined);
});

test('File > Picture Gallery... sits under File Manager..., in the game\'s File menu and the page\'s own, and follows its keys',()=>{
 assert.equal(BROWSER_PICTURE_GALLERY_COMMAND.id,61404);assert.deepEqual(browserPictureGalleryKeys(),['menu.file','menu.file.picture_gallery','command.61404']);
 const target=()=>{const listeners=new Map();return{listeners,addEventListener(type,fn){if(!listeners.has(type))listeners.set(type,new Set());listeners.get(type).add(fn);},removeEventListener(type,fn){listeners.get(type)?.delete(fn);},fire(type,event={}){for(const fn of [...listeners.get(type)??[]])fn(event);}};};
 function menu({fileItems,uiConfiguration={}}){
  const doc={...target(),defaultView:target()},asked=[];
  doc.createElement=tag=>({...target(),tag,ownerDocument:doc,style:{},dataset:{},children:[],disabled:false,offsetLeft:0,setAttribute(){},appendChild(child){child.parentElement=this;this.children.push(child);return child;},remove(){this.parentElement.children=this.parentElement.children.filter(c=>c!==this);},replaceWith(){},contains(node){return node===this||this.children.some(c=>c.contains?.(node));},querySelector:()=>null,focus(){}});
  const container=doc.createElement('div');container.parentElement={clientHeight:600};
  const resources={menuItems:handle=>handle==='root'?[{text:'&File',children:'file',flags:0}]:fileItems};
  const platform=createBrowserApplicationMenuPlatform(resources,{sendMessage:()=>0,uiConfiguration,optionsPanels:{localFiles:()=>asked.push('local-files'),pictureGallery:()=>asked.push('picture-gallery')}});
  platform.attachMenu('root',container,1);container.children[0].fire('click');const panel=container.children.find(c=>c.children&&c.children.some(b=>b.dataset?.portCommand));
  return{rows:(panel?.children??[]).filter(c=>c.tag==='button').map(b=>b.textContent),asked,panel};
 }
 const game=menu({fileItems:[{text:'Select &Skinz...',id:BROWSER_LOCAL_FILES_COMMAND.after,flags:0},{text:'E&xit',id:0x4e23,flags:0}]});
 assert.deepEqual(game.rows.slice(0,3),['File Manager...','Picture Gallery...','Exit']);
 game.panel.children.find(b=>b.textContent==='Picture Gallery...').fire('click');assert.deepEqual(game.asked,['picture-gallery']);
 assert.deepEqual(menu({fileItems:[]}).rows.slice(0,2),['File Manager...','Picture Gallery...'],'the page\'s File menu before Run');
 assert.ok(!menu({fileItems:[],uiConfiguration:{hidden:['menu.file.picture_gallery']}}).rows.includes('Picture Gallery...'));
 assert.deepEqual(menu({fileItems:[],uiConfiguration:{hidden:['menu.file.local_files']}}).rows.slice(0,1),['Picture Gallery...'],'without File Manager the row keeps its place');
});

test('the camera button has no tab and no menu: an alternate press on the zone over it opens the Picture Gallery; without the gallery\'s keys there is no zone',async()=>{
 const {createBrowserCameraOptions}=await import('../../web/petz/browser-camera-options.js'),{createNativeRuntimeMemory}=await import('../../web/shared/native-runtime-memory.js');
 const make=(uiConfiguration,gallery=true)=>{
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),actor=heap.hostServices.allocateNativePetConstruction(0x4000);heap.bytes(actor).fill(0);
  const rect=new DataView(heap.bytes(actor,0x3c94,16).buffer,heap.bytes(actor,0x3c94,16).byteOffset,16);[85,440,110,463].forEach((v,i)=>rect.setInt32(i*4,v,true));
  const node=tag=>({tag,ownerDocument:page,style:{},dataset:{},children:[],textContent:'',appendChild(c){this.children.push(c);return c;},addEventListener(){assert.fail('the zone listens to nothing itself');}}),page={createElement:node},host=node('div');
  const records=[],asked=[],bound=[],d={flag29:0,field38:5},world={getNativeApplicationGlobals:()=>d};
  const options=createBrowserCameraOptions(world,{uiConfiguration,client:()=>host,overlay:r=>records.push(r),alternatePress:(element,handler)=>bound.push([element,handler]),gallery:gallery?()=>asked.push('gallery'):null});
  if(options){assert.equal(world.nativeCameraOptions,options);options.input(actor);options.endUpdate();}return{options,records,asked,bound,d,world,host,root:host.children[0]};
 };
 const shown=make({});assert.equal(shown.records.length,1);assert.deepEqual([shown.records[0].hidden,shown.records[0].x,shown.records[0].y,shown.records[0].styles],[false,85,440,[]]);
 // Nothing is drawn: one zone exactly over the camera button, without a picture, a text or a child.
 assert.equal(shown.root.children.length,1);const zone=shown.root.children[0];assert.equal(zone.dataset.cameraZone,'true');assert.deepEqual(zone.children,[]);assert.equal(zone.textContent,'');
 assert.deepEqual(zone.style,{position:'absolute',left:'0',top:'0',pointerEvents:'auto',touchAction:'pinch-zoom',width:'25px',height:'23px'});
 // The zone's alternate press is the client input's; it opens the gallery and asks for no photo.
 assert.deepEqual(shown.bound.map(b=>b[0]),[zone]);shown.bound[0][1]();assert.deepEqual(shown.asked,['gallery']);assert.equal(shown.d.flag29,0,'no photo asked for');assert.equal(shown.world.browserPhotoDialogRequested,undefined);
 for(const uiConfiguration of [{hidden:['menu.file.picture_gallery']},{disabled:['command.61404']},{hidden:['menu.file']}]){
  const none=make(uiConfiguration);assert.equal(none.options,null);assert.equal(none.world.nativeCameraOptions,undefined,'no Case tracking either');assert.deepEqual(none.host.children,[]);
 }
 assert.equal(make({},false).options,null,'no gallery to open');assert.notEqual(make({hidden:['photo.options']}).options,null,'the Options row\'s key does not concern the zone');
});
test('a Transparent photo: listed with alpha and a see-through thumbnail, shown with its own alpha, and as a BMP on its fill',async()=>{
 await loadBrowserPictureJxl({encoder:true});const f=await fixture(),gallery=createBrowserPictureGallery({stores:{pictures:f.pictures,photos:f.photos},keeper});
 const source=bmp24(20,10,5).subarray(14),clear=Uint8Array.from({length:200},(_,p)=>Number(p%20<8)),png=encodePhotoPng(source,{width:20,height:10,clear});
 await f.photos.commit({name:'petz9.png',bytes:png,stat:{ctime:100,mtime:900},expectedId:null});
 const items=await gallery.items(),item=items.find(i=>i.name==='petz9.png');assert.deepEqual([item.alpha,item.width,item.height],[true,20,10]);assert.deepEqual(items.filter(i=>i!==item).map(i=>Boolean(i.alpha)),[false,false,false,false],'no other picture has alpha');
 const small=await gallery.thumbnail(item);assert.deepEqual([small.rgba[3],small.rgba[19*4+3]],[0,255]);
 const shown=await gallery.pixels(item),opaque=browserPictureGalleryPngPixels(encodePhotoPng(source));assert.deepEqual([shown.width,shown.height],[20,10]);
 for(let p=0;p<200;p++){assert.equal(shown.rgba[p*4+3],clear[p]?0:255);assert.deepEqual([...shown.rgba.subarray(p*4,p*4+3)],[...opaque.rgba.subarray(p*4,p*4+3)],'the colour under a clear pixel is the photo\'s fill');}
 // BMP has no transparency: the same bytes as the photo taken without the box (its fill shows).
 assert.ok(same(await gallery.bmp(item),browserPngToBmp(encodePhotoPng(source))));assert.ok(same(await gallery.file(item),png),'its own file is the RGBA PNG');
 const zipped=await gallery.zip([item],{format:'bmp'}),members=unzipSync(new Uint8Array(await zipped.file.arrayBuffer()));assert.ok(same(members['Photos/petz9.bmp'],browserPngToBmp(encodePhotoPng(source))));
 // Each format says whether the transparency is in the file: JPEG XL and PNG carry it, BMP and GIF are on the fill.
 const kept=await gallery.download(item),seen=browserPictureJxlPixels(kept.bytes);assert.deepEqual([kept.extension,kept.flat,seen.rgba[3],seen.rgba[19*4+3]],['jxl',false,0,255]);
 assert.deepEqual([(await gallery.download(item,'png')).flat,(await gallery.download(item,'bmp')).flat,(await gallery.download(item,'gif')).flat],[false,true,true]);assert.ok(same((await gallery.download(item,'png')).bytes,png));
});

test('names: a typed name is one bounded line; a picture is shown and downloaded under it, with the extension of the format asked for',()=>{
 assert.equal(browserPictureGalleryLabel('  My\tcat \n at the beach  '),'My cat at the beach');assert.equal(browserPictureGalleryLabel(' \n '),null);assert.equal(browserPictureGalleryLabel(null),null);assert.equal(browserPictureGalleryLabel('x'.repeat(200)).length,80);assert.equal(browserPictureGalleryLabel('a\u0000b\u007fc'),'a b c');
 const photo={kind:'photo',name:'petz3.png',label:null},frame={kind:'frame',id:'ab'.repeat(32),name:null,label:null};
 assert.equal(browserPictureGalleryTitle(photo),'petz3');assert.equal(browserPictureGalleryTitle(frame,'Frame picture'),'Frame picture');assert.equal(browserPictureGalleryTitle({...frame,name:'holiday.bmp'},'x'),'holiday');assert.equal(browserPictureGalleryTitle({...photo,label:'Tabby'}),'Tabby');
 const taken=new Set();
 assert.equal(browserPictureGalleryName(photo,taken,'png'),'petz3.png');assert.equal(browserPictureGalleryName(photo,taken,'bmp'),'petz3.bmp');assert.equal(browserPictureGalleryName(photo,taken,'jxl'),'petz3.jxl');
 assert.equal(browserPictureGalleryName({kind:'photo',name:'petz3.bmp'},taken,'bmp'),'petz3 (2).bmp');assert.equal(browserPictureGalleryName({kind:'photo',name:'petz3.bmp'},taken,'jxl'),'petz3 (2).jxl','legacy format collisions get numbers rather than a source-format suffix');
 assert.equal(browserPictureGalleryName(photo,taken,'png'),'petz3 (2).png','a second file of one name is numbered before its extension');
 assert.equal(browserPictureGalleryName({...photo,label:'My cat: "Tabby"?'},taken,'bmp'),'My cat_ _Tabby__.bmp');assert.equal(browserPictureGalleryName({...photo,label:'Tabby.png'},taken,'png'),'Tabby.png');assert.equal(browserPictureGalleryName({...photo,label:'Tabby.png'},taken,'jxl'),'Tabby.jxl');
 assert.equal(browserPictureGalleryName({...frame,label:'...'},taken),'picture.bmp');assert.equal(browserPictureGalleryName({...frame,label:'Garden'},taken,'jxl'),'Garden.jxl');assert.equal(browserPictureGalleryName(frame,taken,'jxl'),'picture-'+frame.id.slice(0,12)+'.jxl');
 assert.deepEqual([BROWSER_PICTURE_GALLERY_SORTS,BROWSER_PICTURE_GALLERY_FORMATS],[['newest','oldest','name','bytes','pixels'],['jxl','png','bmp','gif']]);
});
test('room totals in the gallery read each picture room once',()=>{
 let reads=0;
 const items=['Kitchen','Family Room','Kitchen',null,'',17,'__proto__'].map(room=>({get room(){reads++;return room;}}));
 assert.deepEqual(browserPictureGalleryRoomCounts(items),[['Family Room',1],['Kitchen',2],['__proto__',1]]);
 assert.equal(reads,items.length);
});
test('what a window shows: Show by kind, favorites or room, a search of the shown names, and five orders',()=>{
 const item=(kind,key,time,more={})=>({kind,key,id:key,name:kind==='photo'?key:null,label:null,favorite:false,room:null,time,size:100,width:10,height:10,...more});
 const items=[item('photo','petz1.png',50,{room:'Family Room',size:900}),item('photo','petz10.png',40,{room:'Kitchen',favorite:true,width:100}),item('photo','petz2.png',30,{label:'Zebra crossing',room:'Family Room'}),item('frame','aa',60,{name:'holiday 2.bmp',favorite:true,size:5000,width:640,height:480}),item('frame','bb',20,{}),item('frame','cc',20,{label:'apple pie'})];
 const keys=options=>browserPictureGalleryView(items,{fallback:'Frame picture',...options}).map(i=>i.key),before=items.map(i=>i.key);
 assert.deepEqual(keys({}),['aa','petz1.png','petz10.png','petz2.png','bb','cc'],'newest first, a tie by key');assert.deepEqual(items.map(i=>i.key),before,'the list given is not reordered');
 assert.deepEqual(keys({sort:'oldest'}),['bb','cc','petz2.png','petz10.png','petz1.png','aa']);
 assert.deepEqual(keys({sort:'name'}),['cc','bb','aa','petz1.png','petz10.png','petz2.png'],'by the shown name, numbers as numbers: apple pie, Frame picture, holiday 2, petz1, petz10, Zebra crossing');
 assert.deepEqual(keys({sort:'bytes'}).slice(0,2),['aa','petz1.png']);assert.deepEqual(keys({sort:'pixels'}).slice(0,2),['aa','petz10.png']);assert.deepEqual(keys({sort:'nonsense'}),keys({}));
 assert.deepEqual(keys({show:'photos'}),['petz1.png','petz10.png','petz2.png']);assert.deepEqual(keys({show:'frames'}),['aa','bb','cc']);assert.deepEqual(keys({show:'favorites'}),['aa','petz10.png']);
 assert.deepEqual(keys({show:'room:Family Room'}),['petz1.png','petz2.png']);assert.deepEqual(keys({show:'room:Circus'}),[]);
 assert.deepEqual(keys({search:'PETZ1'}),['petz1.png','petz10.png']);assert.deepEqual(keys({search:' zebra  cross '}),['petz2.png'],'every word, in the name shown');assert.deepEqual(keys({search:'frame'}),['bb'],'a picture without a name is found by what it is called');
 assert.deepEqual(keys({search:'petz',show:'favorites'}),['petz10.png']);assert.deepEqual(keys({search:'nothing like it'}),[]);
 assert.deepEqual(browserPictureGalleryRooms(items),['Family Room','Kitchen']);assert.deepEqual(browserPictureGalleryCounts(items),{all:6,photos:3,frames:3,favorites:2});
});
test('a name, a star and the room are kept with the picture: listed again, used for downloads, gone with a photo written anew',async()=>{
 await loadBrowserPictureJxl({encoder:true});const f=await fixture(),gallery=createBrowserPictureGallery({stores:{pictures:f.pictures,photos:f.photos},keeper});
 await f.photos.commit({name:'petz7.png',bytes:encodePhotoPng(bmp24(20,10,6).subarray(14)),stat:{ctime:100,mtime:150},expectedId:null,room:'Family Room'});
 let items=await gallery.items();const by=name=>items.find(i=>i.name===name),frame=()=>items.find(i=>i.kind==='frame');
 assert.deepEqual(items.map(i=>[i.label,i.favorite]),Array(5).fill([null,false]),'nothing named or starred at first');assert.deepEqual([by('petz7.png').room,by('petz3.png').room,frame().room],['Family Room',null,null]);assert.deepEqual([by('petz7.png').format,by('petz4.gif').format,frame().format],['png','gif','bmp']);
 await gallery.annotate(by('petz3.png'),{label:'  Tabby on\nthe sofa '});await gallery.annotate(by('petz3.png'),{favorite:true});await gallery.annotate(frame(),{label:'Garden',favorite:true});
 items=await gallery.items();assert.deepEqual([by('petz3.png').label,by('petz3.png').favorite,frame().label,frame().favorite,frame().name],['Tabby on the sofa',true,'Garden',true,'holiday.bmp']);
 assert.ok(same(await gallery.bmp(by('petz3.png')),browserPngToBmp(f.png)),'the picture itself is untouched');assert.ok(same(await gallery.bmp(frame()),f.A));assert.ok((await gallery.thumbnail(by('petz3.png'))).width>0);
 // Downloads. JPEG XL, the first format: the picture's lossless codestream as it is stored, viewable as it is.
 const near=(a,b)=>a.length===b.length&&a.every((v,i)=>Math.abs(v-b[i])<=(i%4===0?1:0)); //the decoder's one level of red (browser-picture-jxl.js) is no part of the file
 const jxl=await gallery.download(by('petz3.png'));assert.deepEqual([jxl.type,jxl.extension,jxl.flat,jxl.instead,jxl.bytes[0],jxl.bytes[1]],['image/jxl','jxl',false,false,0xff,0x0a]);
 const shown=browserPictureJxlPixels(jxl.bytes);assert.deepEqual([shown.width,shown.height],[20,10]);assert.ok(near(shown.rgba,browserPictureGalleryPngPixels(f.png).rgba),'the JPEG XL file shows the photo');
 const framed=await gallery.download(frame(),'jxl');assert.deepEqual([browserPictureJxlPixels(framed.bytes).width,framed.extension],[64,'jxl']);assert.equal((await gallery.download(by('petz4.gif'))).extension,'jxl','a GIF photo too, with no decoder of the page');
 // PNG, BMP and GIF: a photo saved in that format is its own file; else the BMP, or the photo writers' PNG or GIF of it.
 const saved=await gallery.download(by('petz3.png'),'png');assert.ok(same(saved.bytes,f.png));assert.deepEqual([saved.type,saved.extension,saved.flat,saved.instead],['image/png','png',false,false]);
 const flat=await gallery.download(by('petz3.png'),'bmp');assert.ok(same(flat.bytes,browserPngToBmp(f.png)));assert.deepEqual([flat.type,flat.extension,flat.flat],['image/bmp','bmp',false]);
 assert.ok(same((await gallery.download(frame(),'bmp')).bytes,f.A));assert.ok(same((await gallery.download(by('petz3.bmp'),'bmp')).bytes,f.photo));assert.ok(same((await gallery.download(by('petz4.gif'),'gif')).bytes,f.gif));
 assert.ok(same((await gallery.download(frame(),'png')).bytes,encodePhotoPng(f.A.subarray(14))));assert.ok(same((await gallery.download(by('petz3.bmp'),'gif')).bytes,encodePhotoGif(f.photo.subarray(14))));
 await assert.rejects(gallery.download(by('petz4.gif'),'png'),/GIF photos cannot be converted here/,'a GIF photo as another old format needs the page\'s decoder');
 // A ZIP names its members by the gallery names, with the extension each was made in; JPEG XL unless another is asked for.
 const zipped=await gallery.zip([by('petz3.png'),frame(),by('petz7.png')],{format:'png'}),members=unzipSync(new Uint8Array(await zipped.file.arrayBuffer()));assert.deepEqual(Object.keys(members).sort(),['Frame Pictures/Garden.png','Photos/Tabby on the sofa.png','Photos/petz7.png']);assert.ok(same(members['Photos/Tabby on the sofa.png'],f.png));
 const packed=await gallery.zip([by('petz3.png'),frame(),by('petz7.png')]),inside=unzipSync(new Uint8Array(await packed.file.arrayBuffer()));assert.deepEqual(Object.keys(inside).sort(),['Frame Pictures/Garden.jxl','Photos/Tabby on the sofa.jxl','Photos/petz7.jxl']);assert.equal(packed.instead,0);assert.ok(same(inside['Photos/Tabby on the sofa.jxl'],jxl.bytes));
 // A picture kept as bands of rows (over 1,048,576 pixels) has no single codestream: asked for as JPEG XL it is given as PNG, and said so.
 const banded=writeBrowserPictureJxlPackage({recipe:{format:'petz-picture-jxl-v1',band:1,streams:[1,1]},jxl:Uint8Array.of(1,2)}),large={kind:'frame',key:'ee'.repeat(32),id:'ee'.repeat(32),name:null,label:null,alpha:false};
 const wide=createBrowserPictureGallery({stores:{pictures:{read:async(id,{packed=false}={})=>packed?{jxl:banded}:{bytes:f.A}},photos:f.photos},keeper});
 const given=await wide.download(large,'jxl');assert.deepEqual([given.extension,given.type,given.instead],['png','image/png',true]);assert.ok(same(given.bytes,encodePhotoPng(f.A.subarray(14))));
 const mixed=await wide.zip([large],{format:'jxl'});assert.equal(mixed.instead,1);assert.deepEqual(Object.keys(unzipSync(new Uint8Array(await mixed.file.arrayBuffer()))),['Frame Pictures/picture-'+'ee'.repeat(6)+'.png']);
 // One field at a time; null or an empty name takes the name away; the star alone goes too.
 await gallery.annotate(by('petz3.png'),{label:''});await gallery.annotate(frame(),{favorite:false});items=await gallery.items();assert.deepEqual([by('petz3.png').label,by('petz3.png').favorite,frame().label,frame().favorite],[null,true,'Garden',false]);
 // The stored rows carry only these extra fields, and a start's mount and a backup read them as before.
 assert.deepEqual(f.shots.rows('files').map(r=>[r.name,r.label,r.fav,r.room]),[['petz3.bmp',undefined,undefined,undefined],['petz3.png',undefined,true,undefined],['petz4.gif',undefined,undefined,undefined],['petz7.png',undefined,undefined,'Family Room']]);
 assert.equal((await f.photos.mountFiles()).length,4);assert.equal((await f.pictures.mountFiles()).length,1);assert.equal((await f.photos.loadFiles()).find(x=>x.name==='petz3.png').bytes.length,f.png.length);
 // The game writing the same name anew (a photo's number reused after a delete) is a new photo: no name, no star.
 const old=by('petz3.png');await assert.rejects(f.photos.remove({key:'petz3.png',expectedId:old.id}),e=>e.code==='favorite');await gallery.annotate(old,{favorite:false});assert.equal(await f.photos.remove({key:'petz3.png',expectedId:old.id}),true);await f.photos.commit({name:'petz3.png',bytes:encodePhotoPng(bmp24(20,10,9).subarray(14)),stat:{ctime:100,mtime:500},expectedId:null});
 items=await gallery.items();assert.deepEqual([by('petz3.png').label,by('petz3.png').favorite],[null,false]);await assert.rejects(gallery.annotate(old,{favorite:true}),e=>e.code==='gone','the entry listed before is not that photo');
 // A room is a short string or nothing; the photo persistence passes the game's room with the file.
 await f.photos.commit({name:'petz8.png',bytes:encodePhotoPng(bmp24(20,10,7).subarray(14)),stat:{ctime:1,mtime:2},expectedId:null,room:'x'.repeat(65)});await f.photos.commit({name:'petz9.png',bytes:encodePhotoPng(bmp24(20,10,8).subarray(14)),stat:{ctime:1,mtime:2},expectedId:null,room:7});
 items=await gallery.items();assert.deepEqual([by('petz8.png').room,by('petz9.png').room],[null,null]);
 const fs=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz'],currentDirectory:'C:\\Petz',onOutputClose:file=>live.closed(file)});let where='Circus';const live=await createBrowserNativePhotoPersistence({store:f.photos,filesystem:fs,now:()=>1700000000000,room:()=>where});
 const z=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0)),write=(name,bytes)=>{const h=fs.hostServices,file=h.fopen(z(BROWSER_PHOTO_DIRECTORY+'\\'+name),z('wb'));h.fwrite(bytes,1,bytes.length,file);h.fclose(file);};
 write('petz20.png',encodePhotoPng(bmp24(20,10,11).subarray(14)));where=null;write('petz21.png',encodePhotoPng(bmp24(20,10,12).subarray(14)));await live.settled();items=await gallery.items();assert.deepEqual([by('petz20.png').room,by('petz21.png').room],['Circus',null]);
});
test('a JPEG XL photo file from the photo writer\'s PNG: lossless with its alpha, the colour under a clear pixel kept, a thumbnail; a .jxl file is looked at as it is; what it cannot make is refused',async()=>{
 await loadBrowserPictureJxl({encoder:true});
 const source=bmp24(30,16,3).subarray(14),clear=Uint8Array.from({length:480},(_,p)=>Number(p%30<9||p>=420)),png=encodePhotoPng(source,{width:30,height:16,clear}),want=browserPictureGalleryPngPixels(png);
 const made=await browserPictureJxlPhotoTurns(png,{thumb:8});assert.ok(browserPictureJxlFile(made.jxl));assert.deepEqual(browserPictureJxlFileInfo(made.jxl),{width:30,height:16});assert.equal(made.alpha,true);
 assert.ok(same(browserPictureJxlPixels(made.jxl).rgba,want.rgba),'every pixel and its alpha come back, the fill under clear pixels too');
 const small=browserPictureJxlPixels(made.thumb);assert.deepEqual([small.width,small.height],[8,4]);
 const opaque=await browserPictureJxlPhotoTurns(encodePhotoPng(source));assert.deepEqual([opaque.alpha,opaque.thumb],[false,undefined]);assert.ok(same(browserPictureJxlPixels(opaque.jxl).rgba,browserPictureGalleryPngPixels(encodePhotoPng(source)).rgba));
 const again=await browserPictureJxlPhotoTurns(made.jxl,{thumb:8});assert.ok(same(again.jxl,made.jxl),'a file is answered as it is');assert.equal(again.alpha,true);assert.ok(again.thumb instanceof Uint8Array);
 // A PNG the writer did not make, a photo larger than one codestream may be, a damaged file.
 const filtered=png.slice();assert.equal((await browserPictureJxlPhotoTurns(filtered.subarray(0,20))).reason,'corrupt');
 const wide=encodePhotoPng(bmp24(1025,1024,1).subarray(14));assert.ok(1025*1024>BROWSER_PICTURE_JXL_BAND);assert.equal((await browserPictureJxlPhotoTurns(wide)).reason,'dimensions');
 const wideOk=await browserPictureJxlPhotoTurns(wide,{maxPixels:4_194_304});assert.ok(browserPictureJxlFile(wideOk.jxl));assert.deepEqual(browserPictureJxlFileInfo(wideOk.jxl),{width:1025,height:1024});
 const broken=made.jxl.slice(0,12);await assert.rejects(browserPictureJxlPhotoTurns(broken),e=>typeof e.reason==='string');
 assert.equal((await keeper.photo(png,{thumb:8})).alpha,true);assert.ok(same((await keeper.photo(png)).file,made.jxl),'the keeper runs the same job');assert.equal((await keeper.photo(Uint8Array.of(1,2,3))).reason,'corrupt');
});
test('finishing a camera photo checks its current bytes without copying the mounted picture',async t=>{
 const path=BROWSER_PHOTO_DIRECTORY+'\\petz0.jxl';
 const fs=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz',BROWSER_PHOTO_DIRECTORY],currentDirectory:'C:\\Petz'});
 const encoded=Uint8Array.of(0xff,0x0a,5);
 const store={loadFiles:async()=>[],commit:async({stat})=>({id:'photo',stat,file:encoded})};
 const live=await createBrowserNativePhotoPersistence({store,filesystem:fs});
 const read=fs.fileBytes;
 const copies=t.mock.method(fs,'fileBytes',read);
 const original=Uint8Array.of(1,2,3,4);
 for(const change of ['same','different','deleted']){
  fs.mountFile({path,bytes:original});
  const stored=live.closed({path,bytes:original});
  if(change==='different')fs.mountFile({path,bytes:Uint8Array.of(1,2,3,5)});
  if(change==='deleted')fs.removeFile(path);
  assert.deepEqual(await stored,encoded);
  const expected=change==='same'?encoded:change==='different'?Uint8Array.of(1,2,3,5):null;
  assert.deepEqual(read(path),expected);
 }
 assert.equal(copies.mock.callCount(),0);
});
test('a photo taken as JPEG XL is kept as its own .jxl file: the game writes the photo writer\'s PNG for the moment, the store makes the file and the game\'s folder gets it; listed, shown, downloaded, backed up and restored from it',async()=>{
 await loadBrowserPictureJxl({encoder:true});const f=await fixture(),gallery=createBrowserPictureGallery({stores:{pictures:f.pictures,photos:f.photos},keeper});
 const source=bmp24(20,10,5).subarray(14),clear=Uint8Array.from({length:200},(_,p)=>Number(p%20<8)),png=encodePhotoPng(source,{width:20,height:10,clear}),plain=encodePhotoPng(bmp24(24,12,6).subarray(14));
 const z=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0)),fs=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz'],currentDirectory:'C:\\Petz',onOutputClose:file=>live.closed(file)});
 const live=await createBrowserNativePhotoPersistence({store:f.photos,filesystem:fs,now:()=>1700000000000,room:()=>'Kitchen'}),write=(name,bytes)=>{const h=fs.hostServices,file=h.fopen(z(BROWSER_PHOTO_DIRECTORY+'\\'+name),z('wb'));h.fwrite(bytes,1,bytes.length,file);h.fclose(file);};
 fs.createDirectory(BROWSER_PHOTO_DIRECTORY);write('petz0.jxl',png);write('petz1.jxl',plain);assert.ok(same(fs.fileBytes(BROWSER_PHOTO_DIRECTORY+'\\petz0.jxl'),png),'until it is stored the game\'s file is the PNG');await live.settled();
 const rows=f.shots.rows('files').filter(r=>r.name.endsWith('.jxl'));assert.deepEqual(rows.map(r=>[r.name,r.alpha,r.room]),[['petz0.jxl',true,'Kitchen'],['petz1.jxl',undefined,'Kitchen']]);
 for(const row of rows){assert.ok(browserPictureJxlFile(row.bytes));assert.deepEqual([row.jxl,row.sum,row.size],[undefined,undefined,undefined],'no package');assert.equal(row.id,await sha(row.bytes),'its content ID is the .jxl file\'s');assert.ok(row.thumb instanceof Uint8Array);
  assert.ok(same(fs.fileBytes(BROWSER_PHOTO_DIRECTORY+'\\'+row.name),row.bytes),'the game\'s folder holds the JPEG XL file');}
 assert.ok(same(browserPictureJxlPixels(rows[0].bytes).rgba,browserPictureGalleryPngPixels(png).rgba),'lossless');
 // The gallery: listed with its format, size and alpha; its thumbnail, its pixels; each download made from the file in the moment.
 const items=await gallery.items(),item=items.find(i=>i.name==='petz0.jxl'),opaque=items.find(i=>i.name==='petz1.jxl');
 assert.deepEqual([item.format,item.alpha,item.width,item.height,item.size,item.packed,item.damaged],['jxl',true,20,10,rows[0].bytes.length,false,false]);assert.deepEqual([opaque.format,opaque.alpha,opaque.width,opaque.height],['jxl',false,24,12]);
 const small=await gallery.thumbnail(item);assert.deepEqual([small.rgba[3],small.rgba[19*4+3]],[0,255]);assert.ok(same((await gallery.pixels(item)).rgba,browserPictureGalleryPngPixels(png).rgba));
 const own=await gallery.download(item);assert.ok(same(own.bytes,rows[0].bytes));assert.deepEqual([own.type,own.extension,own.flat,own.instead],['image/jxl','jxl',false,false]);
 const asPng=await gallery.download(item,'png');assert.ok(same(asPng.bytes,png),'its PNG is the writer\'s RGBA PNG of it, byte for byte');assert.equal(asPng.flat,false);assert.ok(same((await gallery.download(opaque,'png')).bytes,plain));
 const asBmp=await gallery.download(item,'bmp');assert.ok(same(asBmp.bytes,browserPngToBmp(encodePhotoPng(source))),'BMP: on its fill');assert.equal(asBmp.flat,true);assert.ok(same(await gallery.bmp(item),asBmp.bytes),'the BMP a frame or a picker gets');
 const asGif=await gallery.download(item,'gif');assert.ok(same(asGif.bytes,encodePhotoGif(source)));assert.equal(asGif.flat,true);
 assert.deepEqual([gallery.name(item,new Set(),'jxl'),gallery.name(item,new Set(),'png')],['petz0.jxl','petz0.png']);
 const zipped=unzipSync(new Uint8Array(await (await gallery.zip([item,opaque])).file.arrayBuffer()));assert.deepEqual(Object.keys(zipped).sort(),['Photos/petz0.jxl','Photos/petz1.jxl']);assert.ok(same(zipped['Photos/petz0.jxl'],rows[0].bytes));
 // A start mounts it as the file (nothing to unpack); a backup carries the file, and a restore keeps it with its thumbnail and alpha.
 const mounted=(await f.photos.mountFiles()).find(x=>x.name==='petz0.jxl');assert.ok(same(mounted.bytes,rows[0].bytes));assert.equal(mounted.load,undefined);
 const files=new Map(rows.map(r=>[r.id,r.bytes])),entries=await browserPhotoBackupEntries(rows.map(r=>({id:r.id,path:'PetzPix\\'+r.name,size:r.bytes.length,ctime:r.stat.ctime,mtime:r.stat.mtime})),files);
 const other=memoryIndexedDB(),restored=await openBrowserNativePhotoStorage({name:'r',indexedDB:other.indexedDB,keeper});assert.deepEqual(await restored.restoreFiles(entries),{imported:2,duplicates:0,kept:0,total:2});
 assert.deepEqual(other.rows('files').map(r=>[r.name,r.alpha,r.thumb instanceof Uint8Array,r.id]),rows.map(r=>[r.name,r.alpha,true,r.id]));
 await assert.rejects(browserPhotoBackupEntries([{id:await sha(png),path:'PetzPix\\petz5.jxl',size:png.length,ctime:1,mtime:2}],new Map([[await sha(png),png]])),/Malformed jxl/,'a .jxl in a backup is a JPEG XL file');
 // The game wrote the name again before the first was stored: its own file stays, and is replaced only by its own JPEG XL file.
 const first=encodePhotoPng(bmp24(16,8,7).subarray(14)),second=encodePhotoPng(bmp24(16,8,8).subarray(14));write('petz2.jxl',first);write('petz2.jxl',second);await live.settled();
 const latest=f.shots.rows('files').find(r=>r.name==='petz2.jxl');assert.ok(same(browserPictureJxlPixels(latest.bytes).rgba,browserPictureGalleryPngPixels(second).rgba));assert.ok(same(fs.fileBytes(BROWSER_PHOTO_DIRECTORY+'\\petz2.jxl'),latest.bytes));
});
test('Add pictures...: a JPEG XL file becomes the frame picture of its BMP, the same picture as its PNG, packed as any picture with no file kept beside it',async()=>{
 const [{browserPictureFromJxl,browserPictureFromPng},{createBrowserI18n}]=await Promise.all([import('../../web/petz/browser-picture-picker.js'),import('../../web/shared/browser-i18n.js')]),i18n=createBrowserI18n();await loadBrowserPictureJxl({encoder:true});
 const frames=memoryIndexedDB(),shots=memoryIndexedDB(),pictures=await openBrowserPictureStorage({name:'f',indexedDB:frames.indexedDB,keeper}),photos=await openBrowserNativePhotoStorage({name:'p',indexedDB:shots.indexedDB,keeper});
 const png=encodePhotoPng(bmp24(32,20,3).subarray(14)),file=(await browserPictureJxlPhotoTurns(png)).jxl; //a lossless .jxl of the project's own encoder, as the gallery downloads one
 const picture=await browserPictureFromJxl(file,'beach day.jxl',i18n,keeper);assert.deepEqual(picture,browserPictureFromPng(png,'beach day.png',i18n),'its PNG gives the same BMP');
 const made=await pictures.commit(picture);await made.stored;const again=await pictures.commit(browserPictureFromPng(png,'beach day.png',i18n));await again.stored;assert.equal(again.path,made.path,'one frame picture');
 const rows=frames.rows('pictures');assert.equal(rows.length,1);assert.ok(rows[0].jxl instanceof Uint8Array&&rows[0].thumb instanceof Uint8Array&&rows[0].upload===undefined&&rows[0].bytes===undefined,'a package with its thumbnail; the JPEG XL file is not kept beside it');
 const gallery=createBrowserPictureGallery({stores:{pictures,photos},keeper}),[item]=await gallery.items();assert.deepEqual([item.kind,item.width,item.height],['frame',32,20]);
 assert.deepEqual((await gallery.download(item,'bmp')).bytes,picture);const jxl=await gallery.download(item,'jxl');assert.equal(jxl.extension,'jxl');
 assert.ok(same(browserPictureJxlPixels(jxl.bytes).rgba,browserPictureGalleryPngPixels(png).rgba),'its JPEG XL download shows the picture');
 pictures.close();photos.close();
});


test('a favorite added while live frames clear restores their assignments before refusing deletion',async()=>{
 const [{createBrowserPictureGalleryRuntime,BROWSER_PICTURE_GALLERY_DEFAULT},{createNativeRuntimeMemory},{createNativeFamilyRoomPictureFrame,NATIVE_PICTURE_FRAME_MODULES}]=await Promise.all([
  import('../../web/petz/browser-picture-gallery-runtime.js'),import('../../web/shared/native-runtime-memory.js'),import('../../web/petz/native-family-room-picture-frame.js')]);
 const f=await fixture(),[picture]=await f.pictures.catalog(),path='C:\\Petz\\Pictures\\'+picture.id+'.bmp',heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const scene={},world={...heap.hostServices,global66a094:null,global66a810:{field4c:null,field50:0},global66a820:scene,getShlGlobals:()=>({flag2d:1}),getNativePictureFrameStackBytes:(_actor,n)=>new Uint8Array(n),getNativePictureFrameDestructionStackBytes:(_actor,n)=>new Uint8Array(n)};
 const native=createNativeFamilyRoomPictureFrame(world),module={container:'Toyz/Yellow Picture Frame.toy',sha256:NATIVE_PICTURE_FRAME_MODULES['Toyz/Yellow Picture Frame.toy'].sha256};
 const actors=Array.from({length:2},()=>native.construct(world.allocateNativePetConstruction(0x402c),module)),assignments=new Map(),events=[];
 const assign=(actor,file)=>{const bytes=heap.bytes(actor,0x3c78,260);bytes.fill(0);bytes.set(Uint8Array.from(file,c=>c.charCodeAt(0)));assignments.set(actor,file);};
 actors.forEach(actor=>{actor.execution.field3b64=scene;assign(actor,path);});
 world.global66a85c=heap.registerStaticStorage(new Uint8Array(8));world.global66a860=2;actors.forEach((actor,i)=>heap.writePointer(world.global66a85c,i*4,actor));
 let answer;
 world.queueNativePictureFrameNotice=(_owner,notice)=>{const actor=heap.readPointer(notice,12);assign(actor,answer.path);events.push(answer.path);answer.taken=true;};
 const runtime=createBrowserPictureGalleryRuntime({world,heap,busy:()=>null,afterAutosave:work=>work(),answerPicture:value=>{answer=value;},options:()=>actors.map((actor,i)=>({name:i+"'S PICTFILE",bytes:[...assignments.get(actor)].map(c=>c.charCodeAt(0)).concat(0)}))});
 try{
  assert.equal(await f.pictures.isFavorite(picture.id),false);
  await assert.rejects(runtime.empty(picture.id,async()=>{
   assert.deepEqual([...assignments.values()],[BROWSER_PICTURE_GALLERY_DEFAULT,BROWSER_PICTURE_GALLERY_DEFAULT]);
   // The other tab commits its star after the runtime's precheck and frame clearing.
   await f.pictures.annotate({id:picture.id,favorite:true});
   return{ok:await f.pictures.remove(picture.id),code:'gone'};
  }),error=>error.code==='favorite');
  assert.deepEqual([...assignments.values()],[path,path]);assert.equal(runtime.references().filter(row=>row.id===picture.id&&row.here).length,2);
  assert.equal(await f.pictures.isFavorite(picture.id),true);assert.ok(await f.pictures.read(picture.id));
  assert.deepEqual(events,[BROWSER_PICTURE_GALLERY_DEFAULT,BROWSER_PICTURE_GALLERY_DEFAULT,path,path]);
  await f.pictures.annotate({id:picture.id,favorite:false});
  assert.deepEqual(await runtime.empty(picture.id,async()=>({ok:await f.pictures.remove(picture.id),code:'gone'})),{ok:true,emptied:2});
  assert.deepEqual([...assignments.values()],[BROWSER_PICTURE_GALLERY_DEFAULT,BROWSER_PICTURE_GALLERY_DEFAULT]);assert.equal(await f.pictures.read(picture.id),null);
 }finally{f.pictures.close();f.photos.close();for(const actor of actors){actor.execution.field3b64=null;native.deleteActor(actor,1);}assert.equal(heap.stackDiagnostics().frames,0);assert.equal(heap.diagnostics().heapAllocations,0);}
});

// The picture and photo stores' own sentences are refusals of the catalog (web/shared/browser-refusal.js:
// store.pictures.*, store.photos.*): the English sentence they had before as their message, which the Picture Gallery
// and the page say in their words, English for an entry the page's catalog leaves out. A store closed (another tab's
// version took it), a photo whose checksum does not match, and a file the stores do not take.
test('the picture and photo stores\' sentences are refusals of the catalog, said in the gallery\'s words',async()=>{
 const injected=createBrowserI18n({messages:{'store.photos.checksum':'<b>Damaged photo.</b>','store.pictures.closed':'Pictures closed.'}});
 const refused=async work=>{const error=await Promise.resolve().then(work).then(()=>assert.fail('not refused'),error=>error);assert.ok(error instanceof BrowserRefusal,String(error));return error;};
 const pictures=await openBrowserPictureStorage({name:'c',indexedDB:memoryIndexedDB().indexedDB,keeper});pictures.close();
 const closed=await refused(()=>pictures.catalog());
 assert.deepEqual([closed.key,closed.message,browserRefusalText(closed,injected.t)],['store.pictures.closed','Picture storage is closed.','Pictures closed.']);
 const shots=memoryIndexedDB(),photos=await openBrowserNativePhotoStorage({name:'d',indexedDB:shots.indexedDB,keeper});
 await photos.commit({name:'petz7.bmp',bytes:bmp24(40,30,6),stat,expectedId:null});
 const other='0'.repeat(64),[ordinal,row]=[...shots.store('files')][0];shots.store('files').set(ordinal,{...row,id:other});
 const damaged=await refused(()=>createBrowserPictureGallery({stores:{photos},keeper}).file({kind:'photo',key:'petz7.bmp',name:'petz7.bmp',id:other}));
 assert.deepEqual([damaged.key,damaged.message,browserRefusalText(damaged,injected.t)],['store.photos.checksum','Stored photo checksum mismatch.','<b>Damaged photo.</b>']);
 photos.close();assert.equal(browserRefusalText(await refused(()=>photos.catalog()),injected.t),'Photo storage is closed.');
 assert.equal((await refused(()=>validateBrowserPicture(new Uint8Array(10)))).message,'Choose a BMP picture smaller than 16 MB.');
 const malformed=await refused(()=>validateEncodedPhoto(Uint8Array.of(1,2,3),'png'));
 assert.deepEqual([malformed.key,malformed.values,malformed.message],['store.photos.malformed',{format:'png'},'Malformed png photo.']);
 // The gallery's window and the page say a failure through the same words.
 const source=name=>readFileSync(new URL('../../web/'+name,import.meta.url),'utf8'),panel=source('shared/browser-picture-gallery-panel.js');
 assert.equal(panel.match(/browserRefusalText\(error,t\)/g).length,3);assert.doesNotMatch(panel,/String\(error\?\.message\?\?error\)/);
 assert.match(source('petz/native-application-page.js'),/t\('pictureGallery\.error',\{message:browserRefusalText\(reason,t\)\}\)/);
});
