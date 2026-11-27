import test from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {zlibSync} from '../../web/vendor/fflate.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {loadBrowserPictureJxl,browserPictureJxlChosen,BROWSER_PICTURE_JXL_SETTINGS,BROWSER_PICTURE_JXL_LIMITS} from '../../web/shared/browser-picture-jxl.js';
import {createBrowserPictureKeeper} from '../../web/shared/browser-picture-keep.js';
import {browserPngToBmp,browserPictureKind,browserPictureRgbaBmp} from '../../web/shared/browser-picture-png.js';
import {browserPictureFromJxl,browserPictureFromPng,normalizeBrowserPicture,createBrowserPicturePicker} from '../../web/petz/browser-picture-picker.js';
import {createBrowserOpenFilePicker} from '../../web/petz/browser-open-file-picker.js';
// A JPEG XL file a player chooses from the computer (port addition): the reader (browser-picture-jxl.js
// browserPictureJxlChosen), the keeper's job that runs it, and the three places that take one: Select a Picture and the
// Picture Gallery's Add pictures... (normalizeBrowserPicture) and Postcards' Browse For Picture (the open-file picker).
// Every picture is made here with the project's own vendored encoder; headers are written bit by bit.
const settle=()=>new Promise(resolve=>setImmediate(resolve));
const i18n=createBrowserI18n(),keeper=createBrowserPictureKeeper({Worker:null,quiet:0});
await loadBrowserPictureJxl();
// The vendored encoder alone, lossless at the project's settings: a bare codestream of RGBA samples.
const encode=await(async()=>{const factory=(await import('../../web/vendor/jxl_enc.js')).default,module=await WebAssembly.compile(await readFile(new URL('../../web/vendor/jxl_enc.wasm',import.meta.url)));
 return(width,height,at)=>{const rgba=new Uint8Array(width*height*4);for(let y=0;y<height;y++)for(let x=0;x<width;x++)rgba.set(at(x,y),(y*width+x)*4);
  const M={noInitialRun:true,instantiateWasm(imports,receive){const i=new WebAssembly.Instance(module,imports);receive(i);return i.exports;}};factory(M);return{rgba,jxl:new Uint8Array(M.encode(rgba,width,height,BROWSER_PICTURE_JXL_SETTINGS))};};})();
// No colour here is one the vendored decoder gives back one level of red darker (those are green-dominant).
const opaque=(x,y)=>[x*40+10,y*20+5,100+x*20+y*5,255];
const seeThrough=(x,y)=>[[200,30,90],[10,60,250],[255,128,0],[90,90,90]][x],alphas=[0,64,128,255];
const box=(type,data)=>{const out=new Uint8Array(8+data.length);new DataView(out.buffer).setUint32(0,out.length);out.set([...type].map(c=>c.charCodeAt(0)),4);out.set(data,8);return out;};
const concat=(...parts)=>{const out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let at=0;for(const p of parts){out.set(p,at);at+=p.length;}return out;};
// The container format: the signature box, ftyp, and the codestream in one jxlc box.
const container=jxl=>concat(Uint8Array.of(0,0,0,12,0x4a,0x58,0x4c,0x20,13,10,0x87,10),box('ftyp',Uint8Array.from([...'jxl ',0,0,0,0,...'jxl '].map(x=>typeof x==='string'?x.charCodeAt(0):x))),box('jxlc',jxl));
// An 8-bit RGBA PNG of the same samples (colour type 6, every row after filter byte 0).
const crcTable=Uint32Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
const chunk=(type,data)=>{const out=new Uint8Array(12+data.length),v=new DataView(out.buffer);v.setUint32(0,data.length);out.set([...type].map(c=>c.charCodeAt(0)),4);out.set(data,8);let c=0xffffffff;for(let i=4;i<8+data.length;i++)c=crcTable[(c^out[i])&255]^(c>>>8);v.setUint32(8+data.length,(c^0xffffffff)>>>0);return out;};
function png(width,height,rgba){const head=new Uint8Array(13),v=new DataView(head.buffer);v.setUint32(0,width);v.setUint32(4,height);head[8]=8;head[9]=6;const raw=new Uint8Array(height*(width*4+1));for(let y=0;y<height;y++)raw.set(rgba.subarray(y*width*4,(y+1)*width*4),y*(width*4+1)+1);
 return concat(Uint8Array.of(137,80,78,71,13,10,26,10),chunk('IHDR',head),chunk('IDAT',zlibSync(raw)),chunk('IEND',new Uint8Array(0)));}
// A codestream's header (ISO/IEC 18181-1 SizeHeader and the start of ImageMetadata, bits from the low end of each byte),
// then bytes no decoder takes. Sides are written as 30-bit numbers; preview: {div8, ratio} (its fields all ones).
function header({width=8,height=8,defaults=false,orientation=1,intrinsic=false,preview=null,animated=false,extra=0,tail=16}={}){
 const bits=[],put=(x,n)=>{for(let i=0;i<n;i++)bits.push(Math.floor(x/2**i)&1);},size=(w,h)=>{put(0,1);put(3,2);put(h-1,30);put(0,3);put(3,2);put(w-1,30);};
 size(width,height);put(defaults?1:0,1);
 if(!defaults){const fields=orientation!==1||intrinsic||preview||animated;put(fields?1:0,1);
  if(fields){put(orientation-1,3);put(intrinsic?1:0,1);if(intrinsic)size(width*2,height*2);put(preview?1:0,1);
   if(preview){put(preview.div8?1:0,1);if(preview.div8){put(3,2);put(511,9);}else{put(3,2);put(4095,12);}put(preview.ratio,3);if(!preview.ratio){put(3,2);put(preview.div8?511:4095,preview.div8?9:12);}}
   put(animated?1:0,1);if(animated)put(0,64);}
  put(0,1);put(0,2);put(1,1); //8-bit integer samples, 16-bit buffers enough
  if(extra<2)put(extra,2);else{put(2,2);put(extra-2,4);}}
 const out=new Uint8Array(2+(bits.length+7>>3)+tail).fill(0x55);out[0]=0xff;out[1]=0x0a;out.fill(0,2,2+(bits.length+7>>3));bits.forEach((x,i)=>out[2+(i>>3)]|=x<<(i&7));return out;
}
const reason=(bytes,want,what=want)=>assert.throws(()=>browserPictureJxlChosen(bytes),error=>{assert.equal(error.reason,want,what);return true;});
// A 64 x 32 codestream with orientation 6 (turned 90 degrees clockwise): its left half 10, its right half 200, written by
// libjxl 0.12's jxl_from_tree from "Width 64 / Height 32 / Orientation 6 / if x > 31 / - Set 200 / - Set 10" (the
// vendored encoder writes no orientation).
const TURNED=Uint8Array.from(Buffer.from('ff0ac72d00130806010034004b38618c8b3d87790e09252418','hex'));

test('a chosen JPEG XL file: its pixels and alpha as the decoder gives them, bare or in the container; the header is read before decoding',async()=>{
 const plain=encode(6,4,opaque),clear=encode(4,2,(x,y)=>[...seeThrough(x,y),alphas[(x+y*2)%4]]);
 for(const bytes of [plain.jxl,container(plain.jxl)]){const got=browserPictureJxlChosen(bytes);assert.deepEqual([got.width,got.height],[6,4]);assert.deepEqual(Array.from(got.rgba),Array.from(plain.rgba));}
 const got=browserPictureJxlChosen(clear.jxl);assert.deepEqual(Array.from(got.rgba),Array.from(clear.rgba),'alpha not premultiplied, the colour under a clear pixel kept');
 assert.equal(browserPictureKind(plain.jxl),'jxl');assert.equal(browserPictureKind(container(plain.jxl)),'jxl');assert.equal(browserPictureKind(Uint8Array.of(0xff)),null);
 const turned=browserPictureJxlChosen(TURNED);assert.deepEqual([turned.width,turned.height],[32,64],'orientation 6: width and height change places');
 assert.deepEqual([turned.rgba[0],turned.rgba[(31*32+31)*4],turned.rgba[32*32*4],turned.rgba.at(-4)],[10,10,200,200],'its top half is the left half');
 // Damaged, oversized and other files.
 for(const n of [1,2,5,plain.jxl.length>>1,plain.jxl.length-1])reason(plain.jxl.subarray(0,n),'corrupt','cut at '+n);
 reason(new TextEncoder().encode('not a picture at all'),'corrupt');reason(png(1,1,Uint8Array.of(1,2,3,255)),'corrupt','a PNG');reason(header({}),'corrupt','a header and nothing the decoder takes');
 reason(container(new Uint8Array(0)).subarray(0,32),'codestream','a container without its codestream');
 reason(header({width:4097,height:1}),'dimensions');reason(header({width:1,height:5000}),'dimensions');reason(header({width:2049,height:2049}),'dimensions');reason(header({width:2**30,height:2**30}),'dimensions');
 const huge=new Uint8Array(BROWSER_PICTURE_JXL_LIMITS.bytes+1);huge.set(plain.jxl);reason(huge,'size');
 reason(header({animated:true}),'animated');reason(header({extra:2}),'corrupt','more channels than a PNG');reason(header({extra:5,orientation:3}),'corrupt');
 // The extra fields are read through: an intrinsic size and a preview of each form before the animation flag.
 for(const preview of [null,{div8:false,ratio:0},{div8:false,ratio:1},{div8:true,ratio:0},{div8:true,ratio:5}])for(const intrinsic of [false,true]){
  reason(header({preview,intrinsic,animated:true,orientation:7}),'animated',JSON.stringify({preview,intrinsic}));
  assert.throws(()=>browserPictureJxlChosen(header({preview,intrinsic,orientation:7})),error=>error.reason==='corrupt','still, then left to the decoder');}
 reason(header({defaults:true}),'corrupt','all default metadata: left to the decoder');
});

test('the keeper decodes a chosen file in its codec job and rejects with the reader\'s reason',async()=>{
 const plain=encode(6,4,opaque),got=await keeper.chosen(plain.jxl);assert.deepEqual([got.width,got.height,Array.from(got.rgba)],[6,4,Array.from(plain.rgba)]);
 await assert.rejects(keeper.chosen(header({width:5000,height:1})),error=>error.reason==='dimensions');await assert.rejects(keeper.chosen(header({animated:true})),error=>error.reason==='animated');
});

test('the pickers take a JPEG XL file named .jxl as the BMP the game writes for a photo, transparency on white as a PNG\'s, and refuse with their messages',async()=>{
 const plain=encode(6,4,opaque),clear=encode(4,2,(x,y)=>[...seeThrough(x,y),alphas[(x+y*2)%4]]);
 assert.deepEqual(await browserPictureFromJxl(plain.jxl,'beach.JXL',i18n,keeper),browserPngToBmp(png(6,4,plain.rgba)),'the BMP its PNG becomes');
 assert.deepEqual(await browserPictureFromJxl(clear.jxl,'glass.jxl',i18n,keeper),browserPngToBmp(png(4,2,clear.rgba)),'composited on white as a PNG is');
 assert.deepEqual(browserPictureRgbaBmp(2,1,Uint8Array.of(255,0,0,0,0,0,255,128)),browserPngToBmp(png(2,1,Uint8Array.of(255,0,0,0,0,0,255,128))));
 assert.deepEqual(await browserPictureFromJxl(container(plain.jxl),'boxed.jxl',i18n,keeper),browserPngToBmp(png(6,4,plain.rgba)));
 const bmp=browserPngToBmp(png(6,4,plain.rgba));assert.equal(await browserPictureFromJxl(bmp,'photo.bmp',i18n,keeper),null,'a BMP is left to the BMP path');assert.equal(browserPictureFromPng(plain.jxl,'beach.jxl',i18n),null,'and a JPEG XL file to its own');
 const message=async(bytes,name,key)=>assert.rejects(browserPictureFromJxl(bytes,name,i18n,keeper),{message:i18n.t(key)});
 await message(plain.jxl,'beach.bmp','picturePicker.unreadable');await message(bmp,'beach.jxl','picturePicker.unreadable');await message(png(1,1,Uint8Array.of(1,2,3,255)),'beach.jxl','picturePicker.unreadable');
 await message(plain.jxl.subarray(0,plain.jxl.length>>1),'cut.jxl','picturePicker.unreadable');await message(header({width:5000,height:1}),'huge.jxl','picturePicker.dimensionsLimit');
 await message(header({animated:true}),'anim.jxl','picturePicker.animated');await message(header({extra:3}),'odd.jxl','picturePicker.unreadable');
 const huge=new Uint8Array(BROWSER_PICTURE_JXL_LIMITS.bytes+1);huge.set(plain.jxl);await message(huge,'big.jxl','picturePicker.sizeLimit');
 assert.throws(()=>browserPictureFromPng(plain.jxl,'beach.png',i18n),{message:i18n.t('picturePicker.unreadable')},'JPEG XL named .png');
 const lost=Error('The picture codec is unavailable.');await assert.rejects(browserPictureFromJxl(plain.jxl,'beach.jxl',i18n,{chosen:async()=>{throw lost;}}),error=>error===lost,'an error that is not the file\'s is passed on');
 for(const key of ['picturePicker.unreadable','picturePicker.animated','picturePicker.file','picturePicker.choose','picturePicker.sizeLimit','filePicker.pictures'])assert.match(i18n.t(key),/JPEG XL/,key);
});

// A page's image decoder and canvas as normalizeBrowserPicture uses them, for the 24-bit bottom-up BMPs it hands the
// decoder: a canvas filled white, the picture drawn at 0,0 and its last column drawn again to fill the width.
function canvasView(view={}){
 const decode=async blob=>{const b=new Uint8Array(await blob.arrayBuffer()),d=new DataView(b.buffer),width=d.getInt32(18,true),height=d.getInt32(22,true),stride=(width*3+3)&~3,rgba=new Uint8ClampedArray(width*height*4);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){const s=54+(height-1-y)*stride+x*3,o=(y*width+x)*4;rgba[o]=b[s+2];rgba[o+1]=b[s+1];rgba[o+2]=b[s];rgba[o+3]=255;}return{width,height,rgba,close(){}};};
 const canvas=()=>{const c={width:0,height:0,data:null,getContext:()=>({fillRect(){c.data=new Uint8ClampedArray(c.width*c.height*4).fill(255);},getImageData:()=>({data:c.data}),
  drawImage(image,...a){const [sx,sy,sw,sh,dx,dy,dw,dh]=a.length===2?[0,0,image.width,image.height,a[0],a[1],image.width,image.height]:a;for(let y=0;y<dh;y++)for(let x=0;x<dw;x++){const from=((sy+Math.floor(y*sh/dh))*image.width+sx+Math.floor(x*sw/dw))*4;c.data.set(image.rgba.subarray(from,from+4),((dy+y)*c.width+dx+x)*4);}}})};return c;};
 const create=view.document?.createElement;return Object.assign(view,{Blob,createImageBitmap:decode,document:{...view.document,createElement:tag=>tag==='canvas'?canvas():create(tag)}});
}

test('aligned PNG and JPEG XL frame pictures reuse their converted BMP without a canvas round trip',async()=>{
 for(const width of [4,8]){
  const plain=encode(width,3,opaque),source=png(width,3,plain.rgba),bmp=browserPngToBmp(source);
  const reference=await normalizeBrowserPicture(new File([bmp],'given.bmp'),canvasView(),i18n);
  const noCanvas={createImageBitmap(){assert.fail('aligned converted image decoded again');}};
  for(const [bytes,name] of [[source,'given.png'],[plain.jxl,'given.jxl']]){
   const result=await normalizeBrowserPicture(new File([bytes],name),noCanvas,i18n,keeper);
   assert.deepEqual(result,reference);
  }
 }
});

test('Select a Picture and Add pictures...: a JPEG XL file is normalized exactly as the same picture as PNG or BMP',async()=>{
 const view=canvasView(),plain=encode(6,4,opaque),as=(bytes,name)=>new File([bytes],name);
 const fromJxl=await normalizeBrowserPicture(as(plain.jxl,'beach.jxl'),view,i18n,keeper),fromPng=await normalizeBrowserPicture(as(png(6,4,plain.rgba),'beach.png'),view,i18n),fromBmp=await normalizeBrowserPicture(as(browserPngToBmp(png(6,4,plain.rgba)),'beach.bmp'),view,i18n);
 assert.deepEqual(fromJxl,fromPng);assert.deepEqual(fromJxl,fromBmp);assert.equal(new DataView(fromJxl.buffer).getInt32(18,true),8,'its width made a multiple of four');
 const row=Array.from(fromJxl.subarray(54+3*24,54+4*24));assert.deepEqual(row.slice(15,18),row.slice(18,21),'the last column repeated');
 const tiny=encode(1,1,()=>[20,10,200,255]);assert.ok(tiny.jxl.length<54);assert.equal((await normalizeBrowserPicture(as(tiny.jxl,'dot.jxl'),view,i18n,keeper)).length,54+12,'a JPEG XL file smaller than a BMP\'s header');
 await assert.rejects(normalizeBrowserPicture(as(header({width:4097,height:2}),'wide.jxl'),view,i18n,keeper),{message:i18n.t('picturePicker.dimensionsLimit')});
 await assert.rejects(normalizeBrowserPicture(as(new Uint8Array(0),'empty.jxl'),view,i18n,keeper),{message:i18n.t('picturePicker.sizeLimit')});
});

// The pickers' own windows, on a document of plain objects.
function dom(){
 const doc={activeElement:null,adoptedStyleSheets:[],addEventListener(){},defaultView:{CSSStyleSheet:class{replaceSync(text){this.text=text;}}}};
 doc.createElement=tag=>({tag,ownerDocument:doc,style:{},dataset:{},attributes:{},children:[],listeners:new Map(),disabled:false,value:'',textContent:'',parentElement:null,get classList(){return{add:()=>{}};},
  append(...children){for(const child of children){child.parentElement=this;this.children.push(child);}},prepend(child){child.parentElement=this;this.children.unshift(child);},remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;},
  get isConnected(){return this===doc.root||Boolean(this.parentElement?.isConnected);},addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);},fire(type,event={}){event.preventDefault??=()=>{};for(const fn of this.listeners.get(type)??[])fn(event);return event;},
  showModal(){this.open=true;},close(){this.open=false;},setAttribute(k,v){this.attributes[k]=v;},focus(){doc.activeElement=this;},querySelectorAll(selector){const out=[],visit=n=>{for(const c of n.children){if(c.tag===selector)out.push(c);visit(c);}};visit(this);return out;}});
 doc.defaultView.document=doc;doc.root=doc.createElement('main');canvasView(doc.defaultView);return{doc,container:doc.root};
}
const find=(f,tag,text)=>f.container.querySelectorAll(tag).find(e=>text===undefined||e.textContent===text);
const until=async(test,what)=>{for(let i=0;i<400&&!test();i++)await new Promise(resolve=>setTimeout(resolve,5));assert.ok(test(),what);};

test('Select a Picture offers JPEG XL, reads a .jxl in the codec worker and answers its normalized BMP with no file kept beside it',async()=>{
 const f=dom(),picker=createBrowserPicturePicker(f),answer=picker.open({kind:'open-picture'}),input=find(f,'input'),status=find(f,'p'),use=find(f,'button','Use picture'),plain=encode(6,4,opaque);
 assert.equal(input.accept,'.bmp,.png,.jxl,image/bmp,image/png,image/jxl');assert.equal(find(f,'label').textContent,'BMP, PNG or JPEG XL picture ');assert.equal(status.textContent,'Choose a BMP, PNG or JPEG XL picture to put in this frame.');
 for(const [name,bytes,key] of [['cut.jxl',plain.jxl.subarray(0,9),'picturePicker.unreadable'],['huge.jxl',header({width:9000,height:1}),'picturePicker.dimensionsLimit'],['anim.jxl',header({animated:true}),'picturePicker.animated'],['photo.png',plain.jxl,'picturePicker.unreadable']]){
  input.files=[new File([bytes],name)];input.fire('change');await until(()=>status.textContent===i18n.t(key),name);assert.equal(use.disabled,true,name);}
 input.files=[new File([plain.jxl],'beach.jxl')];input.fire('change');await until(()=>!use.disabled,'read');assert.equal(status.textContent,'beach.jxl');use.fire('click');
 const chosen=await answer;assert.deepEqual(chosen.picture,await normalizeBrowserPicture(new File([png(6,4,plain.rgba)],'beach.png'),f.doc.defaultView,i18n));assert.equal(chosen.upload,null,'a JPEG XL file is not kept beside its picture, as a PNG is not');
});

test('Postcards\' Browse For Picture offers JPEG XL and answers a .jxl as <name>.bmp, the BMP the game writes for a photo; other files are refused with the picker\'s messages',async()=>{
 const f=dom(),picker=createBrowserOpenFilePicker(f),clear=encode(4,2,(x,y)=>[...seeThrough(x,y),alphas[(x+y*2)%4]]);
 const answer=picker.open({kind:'open-file',owner:'postcard',filter:'Bitmap Files (*.bmp)\0*.bmp\0\0'}),input=find(f,'input'),status=find(f,'p'),open=find(f,'button','Open');
 assert.equal(input.accept,'.bmp,.png,.jxl,image/bmp,image/png,image/jxl');assert.equal(find(f,'label').textContent,'BMP, PNG or JPEG XL picture (*.bmp;*.png;*.jxl) ');
 for(const [name,bytes,key] of [['notes.jxl',new TextEncoder().encode('not a picture'),'picturePicker.unreadable'],['photo.bmp',clear.jxl,'picturePicker.unreadable'],['cut.jxl',clear.jxl.subarray(0,clear.jxl.length>>1),'picturePicker.unreadable'],['huge.jxl',header({width:3000,height:3000}),'picturePicker.dimensionsLimit'],['anim.jxl',header({animated:true}),'picturePicker.animated']]){
  input.files=[new File([bytes],name)];input.fire('change');await until(()=>status.textContent===i18n.t(key),name);assert.equal(open.disabled,true,name);}
 input.files=[new File([clear.jxl],'window–view.jxl',{lastModified:42})];input.fire('change');await until(()=>!open.disabled,'read');assert.equal(status.textContent,'window–view.bmp');open.fire('click');
 assert.deepEqual(await answer,{name:'window\x96view.bmp',bytes:browserPngToBmp(png(4,2,clear.rgba)),mtime:42});
 const plain=createBrowserOpenFilePicker(f).open({kind:'open-file',filter:'Pets\0*.pet\0\0'});assert.equal(find(f,'input').accept,'.pet','only Postcards\' pictures');find(f,'dialog').fire('cancel');assert.equal(await plain,null);
});
