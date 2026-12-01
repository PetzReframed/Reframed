import test from 'node:test';
import assert from 'node:assert/strict';
import {encodeLnzText} from '../../web/petz/editor/lnz-text.js';
import {createPreviewModels} from '../../web/petz/editor/preview-model.js';
import {NATIVE_RAW_FRAME_SIGNATURE} from '../../web/petz/native-raw-frame-cache.js';
import {createNativeResourceModuleRegistry,registerNativeResourceModules} from '../../web/petz/native-texture-resources.js';
import {createBrowserPetEditorPreview} from '../../web/petz/browser-pet-editor-tool.js';
import {installSoftwareCanvas,SoftwareCanvas,opaqueColours,binaryAlpha,enlargementFactor,enlargeRgba} from '../../tools/petz/pet_picture/canvas.mjs';
import {encodeAnimatedGif} from '../../tools/petz/pet_picture/gif.mjs';
import {previewSource,breedRow,loadClip,clipRenderer,drawFrames,frameCoverage,speciesResource,rankClips,shortlistClips,nativePassSpecs} from '../../tools/petz/pet_picture/render.mjs';

// The pet pictures of the rehoming bot (tools/petz/pet_picture), drawn by the editor's preview outside the game with no
// original file: the software canvas, the GIF writer, and a pet of a breed written here drawn on a transparent
// background. The breed is the one tests/petz/pet-editor-preview-model.test.mjs writes (a cat skeleton of 67 balls with
// two clips, a master definition, a breed module with its palette bitmap and a coat texture), its builders copied, with
// fur on every other ball so that the fur's seed shows.
installSoftwareCanvas();

const BALLS=67,SIZES=Array.from({length:BALLS},(_,ball)=>20+ball%7);
const frame=seed=>({flags:0x10+seed,points:Array.from({length:BALLS},(_,ball)=>[ball*3-100+seed,(ball%10)*4,(ball%5)*6-seed]),
 rotations:Array.from({length:BALLS},(_,ball)=>[0,(ball+seed)%5,0]),changes:seed===0?[{ball:5,delta:2}]:[]});
// Two clips: two frames, then one.
const CLIPS=[[frame(0),frame(1)],[frame(2)]];
const frameSize=f=>14+BALLS*10+2+4*f.changes.length;
function bhd(){
 const ends=CLIPS.reduce((list,clip)=>[...list,(list.at(-1)??0)+clip.length],[]),total=ends.at(-1),table=40+BALLS*2+CLIPS.length*2;
 const bytes=new Uint8Array(table+total*4),view=new DataView(bytes.buffer);
 view.setUint16(0,table,true);view.setUint16(2,14,true);view.setUint16(4,15,true);view.setUint16(6,BALLS,true);view.setUint16(12,total,true);
 SIZES.forEach((size,ball)=>view.setUint16(38+ball*2,size,true));view.setUint16(38+BALLS*2,CLIPS.length,true);
 ends.forEach((end,index)=>view.setUint16(40+BALLS*2+index*2,end,true));
 let at=0;for(const clip of CLIPS){let offset=84;for(const f of clip){view.setUint32(table+at*4,offset,true);offset+=frameSize(f);at++;}}
 return bytes;
}
function bdt(clip){
 const size=84+clip.reduce((sum,f)=>sum+frameSize(f),0),bytes=new Uint8Array(size),view=new DataView(bytes.buffer);
 view.setInt32(0,size,true);view.setInt16(4,15,true);
 for(let i=0;i<NATIVE_RAW_FRAME_SIGNATURE.length;i++)bytes[6+i]=NATIVE_RAW_FRAME_SIGNATURE.charCodeAt(i);
 let at=84;
 for(const f of clip){
  view.setUint16(at+12,f.flags,true);
  f.points.forEach((point,ball)=>{const p=at+14+ball*10;point.forEach((value,axis)=>view.setInt16(p+axis*2,value,true));
   f.rotations[ball].forEach((value,axis)=>view.setInt8(p+6+axis,value));bytes[p+9]=ball%3;});
  const trailer=at+14+BALLS*10;view.setInt16(trailer,f.changes.length,true);
  f.changes.forEach((change,index)=>{view.setInt16(trailer+2+index*4,change.ball,true);view.setInt16(trailer+4+index*4,change.delta,true);});
  at+=frameSize(f);
 }
 return bytes;
}
// An 8-bit bitmap: a .bmp file, or a packed DIB; entry i of its colours is (255-i, 3i, i).
function bmp(width,height,indices,{colors=256,file=true}={}){
 const stride=(width+3)&~3,base=file?14:0,start=base+40+colors*4,rows=Math.abs(height);
 const bytes=new Uint8Array(start+stride*rows),view=new DataView(bytes.buffer);
 if(file){bytes[0]=0x42;bytes[1]=0x4d;view.setUint32(2,bytes.length,true);view.setUint32(10,start,true);}
 view.setUint32(base,40,true);view.setInt32(base+4,width,true);view.setInt32(base+8,height,true);view.setUint16(base+12,1,true);
 view.setUint16(base+14,8,true);view.setUint32(base+32,colors===256?0:colors,true);
 for(let i=0;i<colors;i++){const at=base+40+i*4;bytes[at]=i;bytes[at+1]=(i*3)&255;bytes[at+2]=255-i;}
 for(let y=0;y<rows;y++)for(let x=0;x<width;x++)bytes[start+(height>0?rows-1-y:y)*stride+x]=indices[y*width+x];
 return bytes;
}
const hex=value=>value.toString(16).padStart(2,'0');
const PALETTE=Array.from({length:256},(_,i)=>`#${hex(255-i)}${hex((i*3)&255)}${hex(i)}`);
// A 32-bit Windows module whose one resource is the bitmap BMP:PALETTE (custom-breed-file.js readBreedModule's layout).
function breedModule(picture){
 const text=value=>{const out=new Uint8Array(2+value.length*2),v=new DataView(out.buffer);v.setUint16(0,value.length,true);[...value].forEach((c,i)=>v.setUint16(2+i*2,c.charCodeAt(0),true));return out;};
 const data=112,size=data+picture.length,raw=(size+511)&~511,rva=0x1000,rsrc=512,bytes=new Uint8Array(rsrc+raw),view=new DataView(bytes.buffer);
 view.setUint16(0,0x5a4d,true);view.setUint32(60,64,true);view.setUint32(64,0x4550,true);view.setUint16(68,0x14c,true);view.setUint16(70,1,true);view.setUint16(84,224,true);
 view.setUint16(88,0x10b,true);view.setUint32(88+92,16,true);view.setUint32(88+96+16,rva,true);view.setUint32(88+96+20,size,true);
 const section=88+224;[...'.rsrc'].forEach((c,i)=>{bytes[section+i]=c.charCodeAt(0);});
 view.setUint32(section+8,size,true);view.setUint32(section+12,rva,true);view.setUint32(section+16,raw,true);view.setUint32(section+20,rsrc,true);view.setUint32(section+36,0x40000040,true);
 const directory=(at,named,ids)=>{view.setUint16(rsrc+at+12,named,true);view.setUint16(rsrc+at+14,ids,true);};
 const entry=(at,id,child)=>{view.setUint32(rsrc+at,id>>>0,true);view.setUint32(rsrc+at+4,child>>>0,true);};
 directory(0,1,0);entry(16,0x80000000|88,0x80000000|24);directory(24,1,0);entry(40,0x80000000|96,0x80000000|48);directory(48,0,1);entry(64,1033,72);
 view.setUint32(rsrc+72,rva+data,true);view.setUint32(rsrc+76,picture.length,true);
 bytes.set(text('BMP'),rsrc+88);bytes.set(text('PALETTE'),rsrc+96);bytes.set(picture,rsrc+data);
 return bytes;
}
const row=(...values)=>values.join(' ');
// A pet's definition with every section the preview reads; every other ball has fur 3.
function definition({scales=[120,110],extra=[]}={}){
 return ['[Species]','1','[Default Scales]',...scales.map(String),
  '[Ballz Info]',...SIZES.map((_,ball)=>row(15+ball%3,-1,0,ball%2?0:3,-1,ball%4,-1,ball===0?0:-1)),
  '[Add Ball]',row(3,0,-10,5,20,-1,-1,0,0,-1,8,0,0,-1,-1),
  '[Linez]',row(0,1,0,-1,-1,-1,100,100),row(3,67,0,15,-1,-1,50,50),
  '[Move]',row(2,1,2,3),'[Project Ball]',row(1,4,50),'[Omissions]','66','[Thin/Fat]',row(5,-3,4),'[Ball Size Override]',row(7,30),
  '[Texture List]','\\art\\textures\\coat.bmp 1 256 256','[Whiskers]',row(24,25),'[Eyes]',row(40,41),row(42,43),
  '[Paint Ballz]',row(6,50,1,0,0,30,-1,0,-1,0,-1),...extra,''].join('\r\n');
}
// The master's [Key Balls] as the cat's master lists them: head, chest, neck, jaw, tongue1, tongue2, chin, nose, butt.
const MASTER='[Eyes]\r\n10 11\r\n12 13\r\n[256 Eyelid Color]\r\n9\r\n\r\n[Key Balls]\r\n24\t\thead\r\n6\r\n36\r\n-1\r\n55\r\n56\r\n-1\r\n37\r\n3\r\n';
const COAT=bmp(4,2,[10,11,12,13,20,21,22,23]);
// The default members of the cat's head (the native body categories), as pet-editor-preview-model.test.mjs lists them.
const CAT_HEAD=[4,5,7,8,9,10,11,14,15,24,27,28,29,30,31,36,37,40,55,56,57,58,59,60,61,62];
// The breed as the game would hold it, and the editor's reader and models over it. master: false leaves the species'
// master definition out, as the Bunny's packet does (its definition names none).
function testcat({master=true}={}){
 const registry=createNativeResourceModuleRegistry(),BREED=breedModule(bmp(1,1,[0]));
 const resource=(container,type,name,bytes)=>({metadata:Object.freeze({name,type,language:'1033',offset:0,size:bytes.length,sha256:'0'.repeat(64),container}),bytes});
 const species='Catz 5 Rez.dll',modules=registerNativeResourceModules(registry,[
  {module:{container:'Catz/Testcat.cat',size:BREED.length,sha256:'1'.repeat(64)},resources:[]},
  {module:{container:species,size:1,sha256:'2'.repeat(64)},resources:[resource(species,'BHD','CAT',bhd()),resource(species,'BDT','CAT0',bdt(CLIPS[0])),
   resource(species,'BDT','CAT1',bdt(CLIPS[1])),...(master?[resource(species,'LNZ','CATMASTER',encodeLnzText(MASTER))]:[]),resource(species,'BMP','COAT',COAT)]},
  {module:{container:'Petz 5 Rez.dll',size:1,sha256:'3'.repeat(64)},resources:[]}]);
 const reader=createBrowserPetEditorPreview({breeds:[{provider:{breedId:'cat-0123456789abcdef',species:'cat',modules,breedModuleBytes:BREED}}],registry});
 return{reader,models:createPreviewModels(previewSource(reader))};
}
const APPEARANCE=Object.freeze({breedName:'Testcat',species:'cat',adult:definition(),juvenile:definition({scales:[80,90],extra:['[Head Enlargement]','110','5']}),age:100,fatness:50});

// A GIF read back as a browser reads it: the global table, each frame's control (disposal, delay, transparent
// index) and its LZW codes (the code size growing when the next free code reaches it, at most 12 bits, a clear code
// starting the table again).
function decodeGif(bytes){
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),ascii=(at,n)=>String.fromCharCode(...bytes.subarray(at,at+n));
 assert.equal(ascii(0,6),'GIF89a');
 const width=view.getUint16(6,true),height=view.getUint16(8,true),packed=bytes[10];
 assert.ok(packed&0x80,'a global colour table');
 const size=2<<(packed&7),table=bytes.slice(13,13+size*3),frames=[];let at=13+size*3,control=null,loop=null;
 const blocks=()=>{const parts=[];for(let n=bytes[at++];n;n=bytes[at++]){parts.push(bytes.subarray(at,at+n));at+=n;}return parts;};
 for(;;){
  const kind=bytes[at++];
  if(kind===0x3b)break;
  if(kind===0x21){
   const label=bytes[at++],parts=blocks();
   if(label===0xf9)control={disposal:parts[0][0]>>2&7,transparent:parts[0][0]&1?parts[0][3]:null,delay:parts[0][1]|parts[0][2]<<8};
   if(label===0xff&&String.fromCharCode(...parts[0])==='NETSCAPE2.0')loop=parts[1][1]|parts[1][2]<<8;
   continue;
  }
  assert.equal(kind,0x2c,'an image descriptor');
  const w=view.getUint16(at+4,true),h=view.getUint16(at+6,true);assert.equal(bytes[at+8]&0x80,0,'no local table');at+=9;
  const minimum=bytes[at++],data=Uint8Array.from(blocks().flatMap(part=>[...part]));
  frames.push({width:w,height:h,control,indices:lzwDecode(data,minimum,w*h)});control=null;
 }
 return{width,height,table,frames,loop};
}
function lzwDecode(data,minimum,count){
 const clear=1<<minimum,end=clear+1,out=new Uint8Array(count),prefix=new Int32Array(4096).fill(-1),suffix=new Uint8Array(4096),first=new Uint8Array(4096);
 for(let i=0;i<clear;i++){suffix[i]=i;first[i]=i;}
 let size=minimum+1,next=end+1,bit=0,length=0,previous=-1;
 const put=code=>{const stack=[];for(let c=code;c!==-1;c=prefix[c])stack.push(suffix[c]);for(let i=stack.length-1;i>=0;i--){assert.ok(length<count,'no more pixels than the frame has');out[length++]=stack[i];}};
 for(;;){
  assert.ok(bit+size<=data.length*8,'the codes end with the end code');
  let code=0;for(let i=0;i<size;i++,bit++)code|=(data[bit>>3]>>(bit&7)&1)<<i;
  if(code===clear){size=minimum+1;next=end+1;previous=-1;continue;}
  if(code===end)break;
  if(previous===-1){assert.ok(code<clear,'a first code is a pixel');put(code);previous=code;continue;}
  let head;
  if(code<next){put(code);head=first[code];}
  else{assert.equal(code,next,'a code is known or the next one');put(previous);head=first[previous];assert.ok(length<count);out[length++]=head;}
  if(next<4096){prefix[next]=previous;suffix[next]=head;first[next]=first[previous];next++;if(next===1<<size&&size<12)size++;}
  previous=code;
 }
 assert.equal(length,count,'one index a pixel');
 return out;
}
const rgbaOf=(gif,frame)=>{const out=new Uint8ClampedArray(frame.indices.length*4);frame.indices.forEach((index,pixel)=>{if(index===frame.control.transparent)return;out.set([...gif.table.subarray(index*3,index*3+3),255],pixel*4);});return out;};
// What a GIF keeps of a frame: the colour of a drawn pixel, nothing of a transparent one.
const kept=data=>{const out=new Uint8ClampedArray(data.length);for(let at=0;at<data.length;at+=4)if(data[at+3])out.set([data[at],data[at+1],data[at+2],255],at);return out;};

test('the software canvas copies rasters by nearest neighbour under a translation, blends alpha over, strokes one-pixel lines and skips fills',()=>{
 const target=new SoftwareCanvas(8,6),context=target.getContext('2d'),tile=new SoftwareCanvas(2,2);
 const at=(x,y)=>[...target.data.subarray((y*8+x)*4,(y*8+x)*4+4)];
 tile.getContext('2d').putImageData(new ImageData(Uint8ClampedArray.from([255,0,0,255,0,255,0,255,0,0,255,255,0,0,0,0]),2,2),0,0);
 context.save();context.translate(3,1);context.drawImage(tile,1,1);context.restore();
 assert.deepEqual([at(4,2),at(5,2),at(4,3),at(5,3),at(3,1)],[[255,0,0,255],[0,255,0,255],[0,0,255,255],[0,0,0,0],[0,0,0,0]]);
 context.clearRect(0,0,8,6);context.drawImage(tile,0,0,4,4);
 assert.deepEqual([at(1,1),at(2,1),at(1,2),at(3,3)],[[255,0,0,255],[0,255,0,255],[0,0,255,255],[0,0,0,0]],'each source pixel a 2 x 2 square');
 const glass=new SoftwareCanvas(1,1),white=new SoftwareCanvas(1,1);
 glass.getContext('2d').putImageData(new ImageData(Uint8ClampedArray.from([0,0,0,128]),1,1),0,0);
 white.getContext('2d').putImageData(new ImageData(Uint8ClampedArray.from([255,255,255,255]),1,1),0,0);white.getContext('2d').drawImage(glass,0,0);
 assert.deepEqual([...white.data],[127,127,127,255],'half black over white');
 context.clearRect(0,0,8,6);context.strokeStyle='#102030';context.beginPath();context.moveTo(0,0);context.lineTo(3,3);context.stroke();
 assert.deepEqual([0,1,2,3].map(n=>at(n,n)),Array(4).fill([16,32,48,255]));assert.deepEqual(at(1,0),[0,0,0,0]);
 const before=target.data.slice();context.fillStyle='#24331f30';context.beginPath();context.ellipse(4,3,3,2,0,0,Math.PI*2);context.fill();
 assert.deepEqual(target.data,before,'a fill draws nothing');assert.equal(context.skipped.fill,1);
 assert.throws(()=>context.scale(2,2),/translation only/);assert.throws(()=>context.drawImage(tile,0,0,1,1,0,0,1,1),/source rectangle/);
});

test('an animated GIF keeps every frame: each drawn colour in one table beside the transparent entry, LZW over 4096 codes, a loop, 5/100 s and a clear between frames',()=>{
 const W=120,H=100,colour=i=>[i,255-i,(i*7)&255];let state=12345;const next=()=>(state=(Math.imul(state,1103515245)+12345)>>>0)>>>16;
 const frames=Array.from({length:3},()=>{const data=new Uint8ClampedArray(W*H*4);for(let pixel=0;pixel<W*H;pixel++){const value=next()%240;if(value<200)data.set([...colour(value),255],pixel*4);}return data;});
 frames[1][3]=77;frames[1][0]=1;frames[1][1]=254;frames[1][2]=7;// a pixel neither transparent nor opaque draws its colour
 const gif=decodeGif(encodeAnimatedGif({width:W,height:H,frames}));
 assert.deepEqual([gif.width,gif.height,gif.loop,gif.frames.length],[W,H,0,3]);
 for(const [index,frame] of gif.frames.entries()){
  assert.deepEqual([frame.width,frame.height,frame.control],[W,H,{disposal:2,transparent:0,delay:5}]);
  assert.deepEqual(rgbaOf(gif,frame),kept(frames[index]),`frame ${index}`);
 }
 // Few colours: a table of four entries and two-bit codes; one pixel; a frame of nothing but transparency.
 const small=[Uint8ClampedArray.from([9,9,9,255,0,0,0,0,200,10,10,255,9,9,9,255,9,9,9,255,0,0,0,0])];
 const tiny=decodeGif(encodeAnimatedGif({width:3,height:2,frames:small,delay:7,loop:2}));
 assert.equal(tiny.table.length,12);assert.deepEqual([tiny.loop,tiny.frames[0].control.delay],[2,7]);assert.deepEqual(rgbaOf(tiny,tiny.frames[0]),kept(small[0]));
 const one=decodeGif(encodeAnimatedGif({width:1,height:1,frames:[Uint8ClampedArray.from([1,2,3,255]),new Uint8ClampedArray(4)]}));
 assert.deepEqual(one.frames.map(frame=>[...rgbaOf(one,frame)]),[[1,2,3,255],[0,0,0,0]]);
 const many=new Uint8ClampedArray(16*16*4);for(let i=0;i<256;i++)many.set([i,0,0,255],i*4);
 assert.throws(()=>encodeAnimatedGif({width:16,height:16,frames:[many]}),error=>error.code==='colours');
 assert.throws(()=>encodeAnimatedGif({width:2,height:2,frames:[new Uint8ClampedArray(4)]}),/RGBA frames of its size/);
});

test('a pet of a breed written here is drawn by the editor\'s preview on a transparent background, in palette colours, the same pixels for the same fur seed',async()=>{
 const {reader,models}=testcat(),breed=breedRow(reader,APPEARANCE);
 assert.deepEqual(breed,{id:'cat-0123456789abcdef',name:'Testcat',species:'cat',container:'Catz/Testcat.cat'});
 assert.equal(breedRow(reader,{breedName:'Testcat',species:'dog'}),null,'a breed is of its species');
 const draw=async(furSeed,changes={})=>{
  const appearance={...APPEARANCE,...changes},renderer=clipRenderer(await loadClip({models,breed,appearance,clip:0}),appearance,{furSeed});
  try{return drawFrames(renderer,[0,1]);}finally{renderer.dispose();}
 };
 const drawn=await draw(7);
 assert.equal(drawn.frames.length,2);assert.ok(drawn.width>0&&drawn.height>0&&drawn.frames.every(data=>data.length===drawn.width*drawn.height*4));
 assert.ok(binaryAlpha(drawn.frames),'every pixel drawn or transparent: no shadow, nothing blended');
 assert.ok(drawn.frames.every(data=>data.some((value,at)=>at%4===3&&value===0)&&data.some((value,at)=>at%4===3&&value===255)));
 const palette=new Set(PALETTE.map(value=>parseInt(value.slice(1),16))),colours=opaqueColours(drawn.frames);
 assert.ok(colours.size>2);for(const value of colours)assert.ok(palette.has(value),`#${value.toString(16).padStart(6,'0')} is a palette colour`);
 assert.deepEqual([drawn.fills,drawn.clips,drawn.clipped],[2,0,false],'the one fill of a frame is the shadow, left out');
 // The picture is the box of the balls as drawModel measures them, give or take the fur at its edges (a fur of 3 moves
 // a row of a ball by one or two pixels) and a ball's raster one pixel narrower than its diameter.
 assert.ok(drawn.ballBounds.width>0&&Math.abs(drawn.width-drawn.ballBounds.width)<=8&&Math.abs(drawn.height-drawn.ballBounds.height)<=8,
  `${drawn.width} x ${drawn.height} drawn for balls over ${drawn.ballBounds.width} x ${drawn.ballBounds.height}`);
 // How much of the pet's balls the drawing covers (render.mjs frameCoverage): all of it here. Measured on a canvas left
 // clear it is none, on one drawn all over all of it.
 assert.ok(drawn.coverage.length===2&&drawn.coverage.every(share=>share>=.9),`coverage ${drawn.coverage}`);
 const measured=clipRenderer(await loadClip({models,breed,appearance:APPEARANCE,clip:0}),APPEARANCE,{furSeed:7}),canvas=value=>new Uint8ClampedArray(400*300*4).fill(value);
 try{assert.deepEqual([0,255].map(value=>frameCoverage(measured.model,0,canvas(value),400,300,200,150)),[0,1]);}finally{measured.dispose();}
 assert.deepEqual((await draw(7)).frames,drawn.frames,'the same seed draws the same pixels');
 assert.notDeepEqual((await draw(8)).frames,drawn.frames,'another seed draws other fur');
 assert.deepEqual((await draw(7,{age:250,fatness:-40})).frames,(await draw(7,{age:100,fatness:0})).frames,'a saved age or fatness outside 0 to 100 draws at the nearest end');
 const shared=clipRenderer(await loadClip({models,breed,appearance:APPEARANCE,clip:1}),APPEARANCE,{furSeed:null});
 try{assert.equal(drawFrames(shared,[0]).frames.length,1,'without a seed the editor\'s own fur');}finally{shared.dispose();}
});

test('a breed whose packet holds no master definition is drawn from its own [Eyes]; without them the eyes\' check refuses it',async()=>{
 const {reader,models}=testcat({master:false}),breed=breedRow(reader,APPEARANCE);
 assert.equal(speciesResource(reader,breed)('LNZ','CATMASTER'),null,'the game holds no master for this breed');
 const renderer=clipRenderer(await loadClip({models,breed,appearance:APPEARANCE,clip:0}),APPEARANCE,{furSeed:7});
 try{assert.ok(binaryAlpha(drawFrames(renderer,[0]).frames));}finally{renderer.dispose();}
 const blind={...APPEARANCE,adult:APPEARANCE.adult.replace('[Eyes]\r\n40 41\r\n42 43\r\n','')};
 assert.notEqual(blind.adult,APPEARANCE.adult);
 await assert.rejects(loadClip({models,breed,appearance:blind,clip:0}),/two \[Eyes\] rows/);
});

test('the game\'s draw order and depth shading read the key balls and head members the editor leaves out, and draw when asked',async()=>{
 const {reader,models}=testcat(),breed=breedRow(reader,APPEARANCE),loaded=await loadClip({models,breed,appearance:APPEARANCE,clip:0});
 const master=speciesResource(reader,breed)('LNZ','CATMASTER');
 assert.deepEqual(nativePassSpecs(loaded.base,APPEARANCE,master),{depthOrder:{headBall:24,mouthBalls:[-1,-1,55,56]},shading:{referenceBalls:[6,3]},
  headRotation:{pivot:36,balls:[...CAT_HEAD,25].sort((a,b)=>a-b)}},'the master\'s keys; the head\'s base members and the whisker end; the added ball is a body ball');
 assert.deepEqual(nativePassSpecs(loaded.base,{...APPEARANCE,adult:APPEARANCE.adult+'[Key Balls]\r\n52\r\n'},master).depthOrder,{headBall:52,mouthBalls:[-1,-1,-1,-1]},
  'a definition\'s own [Key Balls] replace the master\'s');
 for(const passes of [{depthOrder:true},{shading:true},{depthOrder:true,shading:true}]){
  const renderer=clipRenderer(loaded,APPEARANCE,{furSeed:7,master,...passes});
  try{const drawn=drawFrames(renderer,[0,1]);assert.ok(binaryAlpha(drawn.frames)&&drawn.frames.length===2,JSON.stringify(passes));}finally{renderer.dispose();}
 }
});

test('the species\' clips are ranked from their raw frames, and the shortlist takes the gentle loops of a loop\'s length',()=>{
 const {reader}=testcat(),breed=breedRow(reader,APPEARANCE),ranking=rankClips(speciesResource(reader,breed),'cat');
 assert.deepEqual(ranking,[{clip:0,frames:2,loop:1.41,step:1.41,amplitude:1.41,closure:1,aspect:.18},{clip:1,frames:1,loop:0,step:0,amplitude:0,closure:0,aspect:.18}],
  'between the two frames every ball moves by (1, 0, -1); the skeleton spans 198 by 36 units');
 assert.deepEqual(shortlistClips(ranking),[],'two frames are no loop');assert.deepEqual(shortlistClips(ranking,{minFrames:2}),[0]);
 const tall=row=>({frames:20,loop:1,step:1,amplitude:2,closure:1,missing:false,...row});
 assert.deepEqual(shortlistClips([tall({clip:0,aspect:.5,amplitude:1.5}),tall({clip:1,aspect:1.4}),tall({clip:2,aspect:1.1,amplitude:3})]),[1,2,0],
  'a pose taller than wide comes before a gentler one lying down');
});

test('a picture for a chat is enlarged by the smallest whole factor that reaches 320 pixels, at most 4, each pixel a square',()=>{
 assert.deepEqual([[100,60],[200,150],[400,300],[50,20],[320,10]].map(([w,h])=>enlargementFactor(w,h)),[4,2,1,4,1]);
 const picture=Uint8ClampedArray.from([1,2,3,255,4,5,6,0]);
 assert.deepEqual([...enlargeRgba(picture,2,1,2)],[1,2,3,255,1,2,3,255,4,5,6,0,4,5,6,0,1,2,3,255,1,2,3,255,4,5,6,0,4,5,6,0]);
});
