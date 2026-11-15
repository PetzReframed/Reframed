import test from 'node:test';import assert from 'node:assert/strict';
import {unzipSync} from '../web/vendor/fflate.js';
import {loadBrowserPictureJxl,browserPictureJxlPixels} from '../web/browser-picture-jxl.js';
import {createBrowserPictureKeeper,packBrowserPictureNow,browserPictureKeptForm} from '../web/browser-picture-keep.js';
import {openBrowserPictureStorage} from '../web/browser-picture-storage.js';
import {openBrowserNativePhotoStorage,createBrowserNativePhotoPersistence,BROWSER_PHOTO_DIRECTORY} from '../web/browser-native-photo-storage.js';
import {createBrowserRuntimeFilesystem} from '../web/browser-runtime-filesystem.js';
import {createBrowserPictureGallery,browserPictureGalleryName,browserPictureFrameReferences,browserPictureGalleryBmp} from '../web/browser-picture-gallery.js';
import {browserPngToBmp} from '../web/browser-picture-png.js';
import {encodePhotoPng,encodePhotoGif} from '../web/browser-photo-encoding.js';
import {createBrowserApplicationMenuPlatform,BROWSER_PICTURE_GALLERY_COMMAND,browserPictureGalleryKeys,BROWSER_LOCAL_FILES_COMMAND} from '../web/browser-application-menu-platform.js';
// The Picture Gallery's data (browser-picture-gallery.js) over the real frame picture and photo stores on a small
// in-memory IndexedDB, a keeper that packs on the calling thread, and the File menu's row. The window, the game's side
// and real IndexedDB are tests/check_browser_picture_gallery.py's. Every picture is made here.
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
      index:field=>({get:k=>ask(()=>clone([...s.rows.values()].find(row=>row[field]===k)))}),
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

test('download names: a BMP photo its own, PNG and GIF photos as BMP beside them, a frame picture by its content ID',()=>{
 const taken=new Set(),id='ab'.repeat(32),other='ab'.repeat(6)+'cd'.repeat(26);
 assert.equal(browserPictureGalleryName({kind:'photo',name:'petz3.bmp'},taken),'petz3.bmp');
 assert.equal(browserPictureGalleryName({kind:'photo',name:'petz3.png'},taken),'petz3-png.bmp');
 assert.equal(browserPictureGalleryName({kind:'photo',name:'Petz3.GIF'},taken),'Petz3-gif.bmp');
 assert.equal(browserPictureGalleryName({kind:'frame',id},taken),'picture-'+id.slice(0,12)+'.bmp');
 assert.equal(browserPictureGalleryName({kind:'frame',id:other},taken),'picture-'+other.slice(0,13)+'.bmp','two pictures sharing 12 digits take one more');
 assert.equal(browserPictureGalleryName({kind:'photo',name:'petz3.bmp'},taken),'petz3 (2).bmp');
 const bmp=browserPictureGalleryBmp(2,1,Uint8Array.of(255,0,0,255,0,0,255,255));assert.deepEqual([...bmp.subarray(54,62)],[0,0,255,255,0,0,0,0]);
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
 const zipped=await withGif.zip(items),members=unzipSync(new Uint8Array(await zipped.file.arrayBuffer()));assert.equal(zipped.count,4);assert.match(zipped.file.name,/^petz-pictures-\d{8}T\d{6}\.\d{3}Z\.zip$/);
 assert.deepEqual(Object.keys(members).sort(),['Frame Pictures/picture-'+frame.id.slice(0,12)+'.bmp','Photos/petz3-png.bmp','Photos/petz3.bmp','Photos/petz4-gif.bmp']);assert.ok(same(members['Frame Pictures/picture-'+frame.id.slice(0,12)+'.bmp'],f.A));
 // A picture that cannot be read is left out of the ZIP and named; one deleted meanwhile is said to be gone.
 f.frames.store('pictures').get(frame.id).jxl[60]^=1;const partial=await withGif.zip(items);assert.equal(partial.count,3);assert.deepEqual(partial.skipped.map(i=>i.kind),['frame']);
 assert.equal(await f.photos.remove({key:'petz3.png',expectedId:png.id}),true);await assert.rejects(gallery.bmp(png),e=>e.code==='gone');
});

test('the stores: a catalog without packages, a package read as stored, deletion only of the content shown; the game forgets a deleted photo',async()=>{
 await loadBrowserPictureJxl({encoder:true});const f=await fixture(),[frame]=await f.pictures.catalog(),shots=await f.photos.catalog();
 assert.deepEqual(Object.keys(frame).sort(),['damaged','height','id','name','packed','size','thumb','time','width']);assert.equal(frame.name,'holiday.bmp');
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

test('File > Picture Gallery... sits under Local Files..., in the game\'s File menu and the page\'s own, and follows its keys',()=>{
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
 assert.deepEqual(game.rows.slice(0,3),['Local Files...','Picture Gallery...','Exit']);
 game.panel.children.find(b=>b.textContent==='Picture Gallery...').fire('click');assert.deepEqual(game.asked,['picture-gallery']);
 assert.deepEqual(menu({fileItems:[]}).rows.slice(0,2),['Local Files...','Picture Gallery...'],'the page\'s File menu before Run');
 assert.ok(!menu({fileItems:[],uiConfiguration:{hidden:['menu.file.picture_gallery']}}).rows.includes('Picture Gallery...'));
 assert.deepEqual(menu({fileItems:[],uiConfiguration:{hidden:['menu.file.local_files']}}).rows.slice(0,1),['Picture Gallery...'],'without Local Files the row keeps its place');
});

test('the camera tab is the camera\'s menu with the gallery, shown with Auto Save off too; without the gallery\'s keys it is the tab of before',async()=>{
 const {createBrowserCameraOptions}=await import('../web/browser-camera-options.js'),{createNativeRuntimeMemory}=await import('../web/native-runtime-memory.js');
 const make=(uiConfiguration,autoSave)=>{
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),block=n=>{const r=heap.hostServices.allocateNativePetConstruction(n);heap.bytes(r).fill(0);return r;},shell=block(0x600),actor=block(0x4000);heap.bytes(shell,0x3e4,1)[0]=autoSave?1:0;
  const node=tag=>({tag,ownerDocument:page,style:{},dataset:{},children:[],attributes:{},listeners:{},setAttribute(k,v){this.attributes[k]=v;},appendChild(c){this.children.push(c);return c;},addEventListener(k,f){this.listeners[k]=f;},contains(){return false;},focus(){}}),page={createElement:node,createElementNS:(ns,tag)=>node(tag)},host=node('div');
  const records=[],asked=[],world={getShlGlobals:()=>shell,getNativeApplicationGlobals:()=>({})};
  const options=createBrowserCameraOptions(world,{uiConfiguration,client:()=>host,overlay:r=>records.push(r),i18n:{t:k=>k},gallery:()=>asked.push('gallery')});
  options.input(actor);options.endUpdate();return{records,asked,root:host.children[0]};
 };
 const shown=make({},false);assert.equal(shown.records.length,1,'placed with Auto Save off');assert.equal(shown.records[0].hidden,false);
 const [button,menu]=shown.root.children;assert.equal(menu.dataset.cameraMenu,'true');assert.deepEqual(menu.children.map(r=>r.textContent),['photo.menu.options','photo.menu.gallery']);
 assert.equal(menu.style.display,'none','closed at first');button.listeners.click();assert.equal(menu.style.display,'flex');menu.children[1].listeners.click();assert.deepEqual(shown.asked,['gallery']);assert.equal(menu.style.display,'none');
 for(const uiConfiguration of [{hidden:['menu.file.picture_gallery']},{disabled:['command.61404']},{hidden:['menu.file']}]){
  const before=make(uiConfiguration,false);assert.equal(before.records.length,0,'no tab while Auto Save is off');
  const on=make(uiConfiguration,true);assert.equal(on.root.children.length,1,'the tab alone, no menu');
 }
});
