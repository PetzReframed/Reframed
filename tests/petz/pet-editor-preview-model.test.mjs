import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {rawOrientationTrace} from '../../web/shared/texture-orientation.js';
import {modelDrawSequence,projectModel} from '../../web/shared/renderer.js';
import {rawAttachmentModel} from '../../web/petz/texture-body.js';
import {preparePaintballRendering} from '../../web/petz/paintball-surface.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {PetEditorRefusal,petEditorErrorText} from '../../web/petz/editor/pet-editor-refusal.js';
import {encodeLnzText} from '../../web/petz/editor/lnz-text.js';
import {previewDefinition,previewTextureList,assemblePreviewModel,previewTextureRequests,previewTextureSources,indexedBitmap,
 breedPalette,textureRemaps,createPreviewModels} from '../../web/petz/editor/preview-model.js';
import {lnzSections} from '../../web/petz/custom-breed-file.js';
import {decodeRawFrameDirectory} from '../../web/petz/raw-frame-directory.js';
import {createNativeLiveRawResources} from '../../web/petz/native-live-raw-resources.js';
import {materializeNativeIndividualFrames} from '../../web/petz/native-individual-resources.js';
import {NATIVE_RAW_FRAME_SIGNATURE} from '../../web/petz/native-raw-frame-cache.js';
import {createNativeResourceModuleRegistry,registerNativeResourceModules} from '../../web/petz/native-texture-resources.js';
import {createBrowserPetEditorPreview} from '../../web/petz/browser-pet-editor-tool.js';
import {createBrowserPetEditorOptions} from '../../web/petz/browser-pet-editor-options.js';
import {individualRenderer} from '../../web/petz/individual-model.js';
import {rotateNativeActorPoint} from '../../web/shared/texture-orientation.js';
import {eyelidExpressionTargets,eyelidPose,rasterNativeEye} from '../../web/petz/eyelids.js';
import {rasterNativeBall} from '../../web/shared/ball-surface.js';
import {rasterNativeLine} from '../../web/shared/line-surface.js';
import {createNativeBitmapPaletteTables,createNativeTextureCodec} from '../../web/petz/native-texture-codec.js';

// Tools > Editor: the visual editor's preview made in the browser (editor/preview-model.js) from resources the game
// would hold, all written here: a cat skeleton of 67 balls with two clips (BHD and two BDT groups), a master definition,
// a breed module with its palette bitmap, a coat texture, and a pet's two definitions. The model is the server's
// individual model (server/petz/assets.py), checked here field by field on values worked out by hand; the original
// resources are compared with the server's own assembly in pet-editor-preview-original.test.mjs.
globalThis.ImageData??=class{constructor(data,width,height){Object.assign(this,{data,width,height});}};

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
// A pet's definition: every section the preview reads, with Windows line endings as the game writes them.
function definition({scales=[120,110],extra=[]}={}){
 return ['[Species]','1','[Default Scales]',...scales.map(String),
  '[Ballz Info]',...SIZES.map((_,ball)=>row(15+ball%3,-1,0,0,-1,ball%4,-1,ball===0?0:-1)),
  '[Add Ball]',row(3,0,-10,5,20,-1,-1,0,0,-1,8,0,0,-1,-1),
  '[Linez]',row(0,1,0,-1,-1,-1,100,100),row(3,67,0,15,-1,-1,50,50),
  '[Move]',row(2,1,2,3),'[Project Ball]',row(1,4,50),'[Omissions]','66','[Thin/Fat]',row(5,-3,4),'[Ball Size Override]',row(7,30),
  '[Texture List]','\\art\\textures\\coat.bmp 1 256 256','[Whiskers]',row(24,25),'[Eyes]',row(40,41),row(42,43),
  '[Paint Ballz]',row(6,50,1,0,0,30,-1,0,-1,0,-1),...extra,''].join('\r\n');
}
const ADULT=definition(),JUVENILE=definition({scales:[80,90],extra:['[Head Enlargement]','110','5']});
const MASTER='[Eyes]\r\n10 11\r\n12 13\r\n[256 Eyelid Color]\r\n9\r\n';
const COAT=bmp(4,2,[10,11,12,13,20,21,22,23]);
// The default members of the cat's head and of its hands and feet (the native body categories).
const CAT_HEAD=[4,5,7,8,9,10,11,14,15,24,27,28,29,30,31,36,37,40,55,56,57,58,59,60,61,62];
const CAT_FEET=[16,17,18,19,20,21,22,23,34,35,41,42,49,50,51,52,53,54];
const sorted=values=>[...values].sort((a,b)=>a-b);

function assembled(adult=ADULT,juvenile=JUVENILE,animation=0,master=MASTER){
 return assemblePreviewModel({species:'cat',file:'Testcat.cat',adult:previewDefinition(adult,'adult','cat'),juvenile:previewDefinition(juvenile,'juvenile','cat'),
  master:lnzSections(encodeLnzText(master)),directory:decodeRawFrameDirectory(bhd()),group:bdt(CLIPS[animation]),animation,palette:PALETTE});
}

test('native exponents in paint normals preserve the remaining marking fields',()=>{
 const preview=line=>assembled(ADULT.replace(row(6,50,1,0,0,30,-1,0,-1,0,-1),line)).paintballs[0];
 const mark=preview('6,50,1e-005,-2.5E-006,+.1e+001,30,-1,0,-1,2,-1,0');
 assert.deepEqual(mark.direction,[1e-5,-2.5e-6,1]);
 assert.deepEqual([mark.colorIndex,mark.colorGroup,mark.project],[30,2,false]);
 for(const normal of ['1e','1e--5','1e309','1e-005.1','1e'+'0'.repeat(26)]){
  assert.throws(()=>preview(row(6,50,normal,1,0,30,-1,0,-1,2,-1)),{code:'model.paintValues'});
 }
 for(const index of [0,1,5,6,7,8,9,10,11]){
  const fields=[6,50,0,1,0,30,-1,0,-1,2,-1,0];
  fields[index]+='e0';
  assert.throws(()=>preview(row(...fields)),{code:'model.paintValues'});
 }
});

test('a definition is read as the server reads a saved pet\'s: resolved, complete, of the breed\'s species, at most 512 balls',()=>{
 assert.ok(previewDefinition(ADULT,'adult','cat').get('ballz info').length===BALLS);
 assert.throws(()=>previewDefinition(ADULT.replace('[Omissions]\r\n66','[Omissions]\r\n#1\r\n66\r\n##'),'adult','cat'),/resolved LNZ/);
 assert.throws(()=>previewDefinition('[Default Linez File]\r\ncatmaster.lnz\r\n'+ADULT,'adult','cat'),/file inheritance/);
 assert.throws(()=>previewDefinition(ADULT,'adult','dog'),/species does not match/);
 const added=Array.from({length:446},()=>row(0,0,0,0,20,-1,-1,0,0,-1,8,0,0,-1,-1));
 assert.throws(()=>previewDefinition(ADULT.replace('[Add Ball]\r\n',`[Add Ball]\r\n${added.join('\r\n')}\r\n`),'adult','cat'),/at most 512 balls/);
 assert.throws(()=>previewDefinition('','adult','cat'),/1 to 262144 characters/);
 assert.throws(()=>previewDefinition(ADULT+'Ā','juvenile','cat'),/juvenile LNZ is not Windows-1252/);
});

test('a saved texture row is "<path>.bmp <mode> 256 256", named by its file name',()=>{
 const list=rowValue=>previewTextureList(new Map([['texture list',[rowValue]]]));
 assert.deepEqual(list('\\art\\textures\\coat.bmp 1 256 256'),[{name:'COAT',mode:1}]);
 assert.deepEqual(list('Hair4.BMP 23 256 256'),[{name:'HAIR4',mode:23}]);
 for(const bad of ['coat.bmp 1','coat.bmp 1 128 256','coat.bmp 1000 256 256'])assert.throws(()=>list(bad),/four fields/,bad);
 assert.throws(()=>list('coat.bmp 5 256 256'),/remap mode: 5/);assert.throws(()=>list('coat.png 1 256 256'),/Unsupported Texture List row/);
});

test('loose Texture List rows accept the game defaults and bounded custom tile dimensions',()=>{
 const list=row=>previewTextureList(new Map([['texture list',[row]]]),{looseTextures:true});
 assert.deepEqual(list('Art\\Coat.BMP 1'),list('coat.bmp 1 256 256'));
 assert.deepEqual(list('coat.bmp 23 1024 1'),[{name:'COAT',mode:23,width:1024,height:1}]);
 assert.deepEqual(list('coat.bmp 23 1024,1'),list('coat.bmp 23 1024 1'));
 for(const suffix of ['128','128 0','1025 512','4.5 1','1 1 1'])assert.throws(()=>list('coat.bmp 1 '+suffix),/four fields/);
 assert.throws(()=>list('coat.bmp 5'),/remap mode: 5/);
 const [source]=previewTextureSources([[0,15]],list('coat.bmp 0 2 1'),new Map([['COAT',[COAT]]]),PALETTE).values();
 assert.deepEqual([source.width,source.height,...source.indices],[2,1,20,21]);
});

test('an 8-bit bitmap gives its indices top row first and its colours, as a file or a packed DIB; others are refused',()=>{
 const indices=[1,2,3,4,5,6];
 for(const [height,file] of [[2,true],[-2,true],[2,false]]){
  const read=indexedBitmap(bmp(3,height,indices,{colors:8,file}));
  assert.deepEqual([read.width,read.height,[...read.indices]],[3,2,indices],`${height} ${file}`);assert.deepEqual(read.colors,PALETTE.slice(0,8));
 }
 const deep=bmp(1,1,[0]);new DataView(deep.buffer).setUint16(14+14,24,true);
 assert.throws(()=>indexedBitmap(deep),/8-bit Windows bitmap/);
 assert.throws(()=>indexedBitmap(bmp(2,1,[0,5],{colors:4})),/exceeds its palette/);
 assert.throws(()=>indexedBitmap(bmp(4,4,Array(16).fill(1)).subarray(0,200)),/Truncated bitmap palette/);
 assert.throws(()=>indexedBitmap(bmp(4,4,Array(16).fill(1)).subarray(0,1080)),/pixels are truncated/);
 assert.deepEqual(breedPalette(breedModule(bmp(1,1,[0])),'Testcat.cat'),PALETTE);
});

test('the remap of a texture follows the original\'s two shade tables for every ball colour',()=>{
 const at=(mode,color,source)=>textureRemaps(mode)[(color-10)*256+source];
 assert.equal(textureRemaps(1).length,140*256);
 // Mode 1 (whole coat): 10 + first table[shade of the ball][shade of the pixel], moved into the ball's colour group.
 assert.equal(at(1,25,13),24);assert.equal(at(1,25,3),13);assert.equal(at(1,25,200),210);
 // Mode 0: second table, the pixel's own group kept.
 assert.equal(at(0,25,13),17);assert.equal(at(0,25,3),3);
 // Mode 20 (group 1 recoloured): pixels of group 1 take the ball's group, others keep theirs.
 assert.equal(at(20,37,23),37);assert.equal(at(20,37,45),47);assert.equal(at(20,37,5),35);
});

test('the model is the server\'s: balls, attachments, lines, whiskers, Move, projections, sizes, enlargements, eyes, paint and the age profile',()=>{
 const model=assembled();
 assert.equal(model.baseBallCount,BALLS);assert.equal(model.balls.length,BALLS);assert.equal(model.species,'cat');assert.equal(model.breed,'Testcat');
 assert.deepEqual(model.source,{breed:'Testcat.cat',lnz:'saved-adult',skeleton:'Catz 5 Rez.dll',appearance:'individual-saved-lnz'});
 assert.deepEqual([model.animation,model.animationCount,model.frameIds,model.resourceFrameIds,model.frameHeadings],[0,2,null,[0,1],[null,null]]);
 assert.deepEqual(model.balls[0],{radius:10,color:PALETTE[15],colorIndex:15,outlineColor:null,fuzz:0,outline:-1,texture:0,visible:true,omitted:false,parent:null});
 assert.equal(model.balls[1].radius,11);assert.equal(model.balls[7].radius,25,'Ball Size Override replaces the breed offset');
 assert.equal(model.balls[66].visible,false);assert.equal(model.balls[66].omitted,true);assert.equal(model.balls[25].whiskerTip,true);
 assert.deepEqual(model.attachments.balls,[{radius:4,sizeValue:8,color:PALETTE[20],colorIndex:20,outlineColor:null,fuzz:0,outline:-1,texture:-1,
  visible:true,omitted:false,parent:3,offset:[0,-10,5],addGroup:0,sizeReference:null}]);
 assert.deepEqual(model.lines.map(line=>[line.start,line.end,line.textureBall,line.color]),[[0,1,0,PALETTE[15]]]);
 assert.deepEqual(model.attachments.lines.map(line=>[line.start,line.end,line.textureBall,line.colorIndex,line.startWidth]),[[3,67,null,15,.5]]);
 assert.deepEqual(model.whiskers,[{start:24,end:25}]);
 assert.deepEqual(model.moves,[{target:2,reference:2,offset:[1,2,3]}]);
 assert.deepEqual(model.frames[0][2],CLIPS[0][0].points[2].map((value,axis)=>value+[1,2,3][axis]),'Move as a fixed shift of the decoded frame');
 assert.deepEqual(model.frames[1][0],CLIPS[0][1].points[0]);
 assert.deepEqual(model.projections,[{anchor:1,target:4,percent:50}]);
 assert.deepEqual(model.sizing,{baseSizes:SIZES,sizeOffsets:SIZES.map((_,ball)=>ball===7?30:ball%4),drawSmallBalls:true,overrides:[{ball:7,size:30}],thinFat:[{ball:5,thin:-3,fat:4}]});
 assert.deepEqual(model.head.balls,sorted([...CAT_HEAD,25]),'the whisker end joins the head');assert.equal(model.head.bodyAreas[25],14);
 assert.deepEqual([model.head.percent,model.head.balance,model.head.pivot],[100,0,24]);assert.deepEqual(model.feet.balls,CAT_FEET);
 assert.deepEqual([model.extensions,model.legs,model.ears,model.scales],[{body:0,face:0},{front:0,hind:0},{percent:100},{points:120,balls:110}]);
 assert.deepEqual(model.eyes,{right:{ball:40,iris:42,color:PALETTE[16],irisColor:PALETTE[15]},left:{ball:41,iris:43,color:PALETTE[17],irisColor:PALETTE[16]},
  lidColor:PALETTE[7],colorIndex:7,defaultColorIndex:7,material:0},'the master\'s lid colour 9 is entry 7');
 assert.deepEqual(model.paintballs,[{ball:6,sizePercent:50,direction:[1,0,0],colorIndex:30,color:PALETTE[30],outlineColorIndex:-1,outlineColor:null,
  fuzz:0,outline:-1,colorGroup:0,texture:-1,project:true}]);
 assert.deepEqual([model.ageScales.adult,model.ageScales.juvenile],[{points:120,balls:110},{points:80,balls:90}]);
 assert.deepEqual(model.ageScales.anatomy.adult.added,[{parent:3,offset:[0,-10,5],fuzz:0,sizeValue:8}]);
 assert.deepEqual([model.ageScales.anatomy.adult.head,model.ageScales.anatomy.juvenile.head],[{percent:100,balance:0},{percent:110,balance:5}]);
 assert.notEqual(model.sizing.sizeOffsets,model.head.sizeOffsets,'the server\'s lists are separate arrays');
 // A definition of version 2 moves balls between body groups.
 const grouped=assembled(definition({extra:['[LNZ Version]','2','[Head Balls]','3','[Right Foot Balls]','26']}));
 assert.ok(grouped.head.balls.includes(3)&&grouped.head.bodyAreas[3]===8);assert.ok(grouped.feet.balls.includes(26)&&!grouped.head.balls.includes(26));
 assert.deepEqual(assembled(ADULT,JUVENILE,1).resourceFrameIds,[2]);
 assert.throws(()=>assembled(ADULT,JUVENILE.replace(/\r\n15 -1 0 0 -1 0 -1 -1\r\n/,'\r\n')),/Ballz Info count/,'the juvenile is checked too');
 assert.throws(()=>assemblePreviewModel({species:'cat',file:'Testcat.cat',adult:previewDefinition(ADULT,'adult','cat'),juvenile:previewDefinition(JUVENILE,'juvenile','cat'),
  master:new Map(),directory:decodeRawFrameDirectory(bhd()),group:bdt(CLIPS[0]),animation:2,palette:PALETTE}),/Animation must be between 0 and 1/);
});

test('added whiskers retain their position among base tips at the same root',()=>{
 const base=assembled(ADULT.replace('[Whiskers]','[Whiskers]\r\n24 67'));
 const complete=rawAttachmentModel({...base,frameRotations:CLIPS[0].map(frame=>frame.rotations)});
 assert.deepEqual(complete.whiskers,[{start:24,end:67},{start:24,end:25}]);
 assert.equal(Object.hasOwn(assembled().attachments,'whiskerPositions'),false);
});

test('interleaved base and added lines draw in reverse definition order at their shared endpoint',()=>{
 const first=[row(0,67,0,20,-1,-1,100,100),row(0,2,0,21,-1,-1,100,100),row(0,67,0,22,-1,-1,100,100)];
 const base=assembled(ADULT.replace('[Linez]',['[Linez]',...first].join('\r\n')));
 assert.deepEqual(base.attachments.linePositions,[0,2,4]);
 assert.equal(Object.hasOwn(assembled().attachments,'linePositions'),false);
 const complete=rawAttachmentModel({...base,frameRotations:CLIPS[0].map(frame=>frame.rotations)});
 assert.deepEqual(complete.lines.map(line=>line.colorIndex),[20,21,22,-1,15]);
 const points=projectModel(complete,0,0,1,0);
 const sequence=modelDrawSequence(complete,points,{ballOrder:points.map(point=>point.index)});
 assert.deepEqual(sequence.slice(0,4).map(shape=>shape.line.colorIndex),[-1,22,21,20]);
 assert.equal(sequence[4].point.index,0);
});

test('a definition holds at most the 512 lines the game keeps',()=>{
 const linez=count=>ADULT.replace('[Linez]\r\n',`[Linez]\r\n${Array(count).fill(row(0,1,0,-1,-1,-1,100,100)).join('\r\n')}\r\n`);
 assert.equal(assembled(linez(510)).lines.length,511,'512 rows: 511 between base balls, one to the added ball');
 assert.throws(()=>assembled(linez(511)),/512-line limit/);
});

test('[No Texture Rotate] selects base and added balls and replaces the master list even when empty',()=>{
 const master=MASTER+'[No Texture Rotate]\r\n2\r\n';
 const selected=extra=>{
  const model=assembled(definition({extra}),JUVENILE,0,master);
  return [...model.balls,...model.attachments.balls].flatMap((ball,index)=>ball.noTextureRotate?[index]:[]);
 };
 assert.deepEqual(selected([]),[2]);
 assert.deepEqual(selected(['[No Texture Rotate]']),[]);
 assert.deepEqual(selected(['[No Texture Rotate]','0, 1',String(BALLS),'511']),[0,BALLS]);
 assert.deepEqual(selected(['[No Texture Rotate]','-1','512']),Array.from({length:BALLS+1},(_,i)=>i));
 for(const value of ['-1','512'])assert.throws(()=>selected(['[No Texture Rotate]','1',value]),/Invalid \[No Texture Rotate\] ball index/);
});

test('paint follows each turn once, stays fixed during a held pose and returns with the parent',()=>{
 const {balls,paintballs}=assembled();
 const mark={...paintballs[0],ball:0,direction:[0,0,-1],project:false,texture:0};
 const pixels=new Map([['0:'+mark.colorIndex,{width:4,height:2,data:new Uint8ClampedArray(32)}]]);
 for(const [turn,expected] of [[[0,32,0],[32,0]],[[-32,0,0],[0,-32]]]){
  const rotations=[turn,turn,[0,0,0]];
  const model={balls:[balls[0]],paintballs:[mark],frameRadii:[[10],[10],[10]],frameRotations:rotations.map(r=>[r])};
  const trace=rawOrientationTrace(rotations,4,2,20);
  const {frames}=preparePaintballRendering(model,pixels,new Map([[0,{trace}]]));
  assert.deepEqual(frames.map(([row])=>[row.horizontal,row.vertical]),[expected,expected,[0,0]]);
  assert.deepEqual(frames[1][0].placement,frames[0][0].placement);
 }
});

test('coat textures: the requested colours, their indexed sources and remaps, and the raw frames restored through the native cache',()=>{
 const model=assembled(),requests=previewTextureRequests(model,1);
 assert.deepEqual(requests,[[0,15]],'ball 0 and the line that takes its coat');
 const sources=previewTextureSources(requests,[{name:'COAT',mode:1}],new Map([['COAT',[null,COAT,null]]]),PALETTE);
 assert.deepEqual([sources.get(0).width,sources.get(0).height,[...sources.get(0).indices]],[4,2,[10,11,12,13,20,21,22,23]]);
 assert.deepEqual([...sources.get(0).remaps],[...textureRemaps(1)]);
 assert.throws(()=>previewTextureSources(requests,[{name:'COAT',mode:1}],new Map()),/no matching local BMP resource/);
 assert.throws(()=>previewTextureSources(requests,[{name:'COAT',mode:1}],new Map([['COAT',[COAT,bmp(1,1,[0]),null]]])),/ambiguous resource overrides/);
 assert.throws(()=>previewTextureRequests(model,0),/outside its saved Texture List/);
 const groups=new Map([[0,bdt(CLIPS[0])]]);
 const resources=createNativeLiveRawResources({actor:model,rootKey:'cat-individual-original',species:'cat',directoryBytes:bhd(),groups});
 const {model:base}=materializeNativeIndividualFrames(model,resources,groups);
 assert.deepEqual(base.rawFrames,CLIPS[0].map(f=>f.points));assert.deepEqual(base.frameRotations,CLIPS[0].map(f=>f.rotations));
 assert.deepEqual(base.frameFlags,[0x10,0x11]);assert.deepEqual(base.sizing.changes,[[{ball:5,delta:2}],[]]);
 assert.equal(model.rawFrames,undefined,'the compact model is not changed');
 assert.throws(()=>materializeNativeIndividualFrames(model,resources,new Map([[1,bdt(CLIPS[1])]])),/not supplied/);
});

// The game reads a texture through its own colour table (native-texture-codec.js decode, 4376e0): an index stays where
// the table has the palette's colour, and pixel 0, pixel 255 and a pixel of another colour take the palette's nearest
// colour. A coat source of the preview is read so: the same bytes give the indices the game's own decode gives with the
// breed's colours as its palette. Petz 5's COTTONWHITE is such a texture: its specks are pixel 64 in a table of its
// own.
test('a coat texture is read through its own colour table, as the game\'s bitmap decode reads it',()=>{
 const pixels=[0,10,11,64,20,21,64,255],texture=bmp(4,2,pixels);
 // The texture's own colour at 64 is a grey the palette does not have there.
 texture.set([200,200,200],14+40+64*4);
 const [source]=previewTextureSources([[0,15]],[{name:'COAT',mode:0}],new Map([['COAT',[texture]]]),PALETTE).values();
 const palette=new Uint8Array(1024);
 PALETTE.forEach((color,i)=>palette.set([5,3,1].map(at=>parseInt(color.slice(at,at+2),16)),i*4));
 const {lookup,colorMap}=createNativeBitmapPaletteTables(palette),state={},bitmap={field4:null,fieldc:2,field11c:{fieldc:null}};
 const world={getShlGlobals:()=>null,globalAlloc:(_f,n)=>new Uint8Array(n).fill(0xcc),globalLock:h=>h,globalUnlock(){},globalFree(){},
  allocateNativePetConstruction:n=>new Uint8Array(n).fill(0xee),freeNativePetConstruction(){},getNativeBitmapDibPalette:()=>palette,
  getNativeBitmapPaletteLookup:()=>lookup,getNativeBitmapColorMap:()=>colorMap,getRawMemoryErrorState:()=>state,reportRawMemoryDiagnostic(){}};
 createNativeTextureCodec(world).decode(bitmap,{field18:texture,field4:null,fieldc:0,field8:texture.length},-1,1);
 // The game's rows are bottom-up, the preview's top-down.
 const game=bitmap.field11c.fieldc;
 assert.deepEqual([...source.indices],[...game.subarray(4,8),...game.subarray(0,4)]);
 assert.deepEqual([1,2,4,5].map(at=>source.indices[at]),[10,11,20,21],'the palette\'s own colours keep their indices');
 assert.ok([0,3,6,7].every(at=>source.indices[at]!==pixels[at]),'pixels 0 and 255 and the other grey are read through the lookup');
});

test('loose 24-bit coats use padded BGR rows and the original breed palette',()=>{
 const palette=Array(256).fill('#000000');
 palette.splice(10,4,'#ff0000','#00ff00','#0000ff','#ffffff');
 const bytes=new Uint8Array(54+16),header=new DataView(bytes.buffer);
 bytes.set([0x42,0x4d]);header.setUint32(2,bytes.length,true);header.setUint32(10,54,true);
 header.setUint32(14,40,true);header.setInt32(18,2,true);header.setInt32(22,2,true);
 header.setUint16(26,1,true);header.setUint16(28,24,true);
 bytes.set([254,2,1,253,252,251,0,0,1,2,254,2,253,1,0,0],54);
 const coat=texture=>previewTextureSources([[0,15]],[{name:'COAT',mode:0}],new Map([['COAT',[texture]]]),palette).get(0);
 assert.deepEqual([...coat(bytes).indices],[10,11,12,13]);
 assert.deepEqual([...coat(bytes.subarray(14)).indices],[10,11,12,13]);
 assert.throws(()=>coat(bytes.subarray(0,-1)),/pixels are truncated/);
});

test('large BMPs clip at the native tile edges and small colour tables keep matching indices',()=>{
 const coat=texture=>previewTextureSources([[0,15]],[{name:'COAT',mode:0}],new Map([['COAT',[texture]]]),PALETTE).get(0);
 const pixels=new Uint8Array(1024*257).fill(11);
 pixels[1024]=12;pixels[256*1024+255]=13;
 for(const height of [257,-257]){
  const source=coat(bmp(1024,height,pixels,{colors:16}));
  assert.deepEqual([source.width,source.height,source.indices[0],source.indices.at(-1)],[256,256,12,13]);
 }
 assert.throws(()=>coat(bmp(1025,1,pixels)),/dimensions exceed/);
});

test('the whole preview from the game\'s resources: the breeds it lists, copies of what it holds, a model the renderer draws',async()=>{
 const registry=createNativeResourceModuleRegistry(),BREED=breedModule(bmp(1,1,[0]));
 const resource=(container,type,name,bytes)=>({metadata:Object.freeze({name,type,language:'1033',offset:0,size:bytes.length,sha256:'0'.repeat(64),container}),bytes});
 const species='Catz 5 Rez.dll',modules=registerNativeResourceModules(registry,[
  {module:{container:'Catz/Testcat.cat',size:BREED.length,sha256:'1'.repeat(64)},resources:[]},
  {module:{container:species,size:1,sha256:'2'.repeat(64)},resources:[resource(species,'BHD','CAT',bhd()),resource(species,'BDT','CAT0',bdt(CLIPS[0])),
   resource(species,'BDT','CAT1',bdt(CLIPS[1])),resource(species,'LNZ','CATMASTER',encodeLnzText(MASTER)),resource(species,'BMP','COAT',COAT)]},
  {module:{container:'Petz 5 Rez.dll',size:1,sha256:'3'.repeat(64)},resources:[]}]);
 const provider={breedId:'cat-0123456789abcdef',species:'cat',modules,breedModuleBytes:BREED};
 const reader=createBrowserPetEditorPreview({breeds:[{provider}],registry}),asked=[];
 const options=createBrowserPetEditorOptions({runtimeSnapshot:()=>({state:'initialized',phase:2}),run:async operation=>operation(),
  tool:{breeds:()=>[],make:async()=>null,adopt:async()=>null,replace:async()=>null},pets:async()=>[],preview:{breeds:reader.breeds,read:(id,request)=>{asked.push(request.module);return reader.read(id,request);}}});
 const breed=options.preview().breeds[0];
 assert.deepEqual(breed,{id:'cat-0123456789abcdef',name:'Testcat',species:'cat',container:'Catz/Testcat.cat'});
 // The game's answer is a copy: changing it changes nothing the game holds.
 const copy=reader.read(breed.id,{module:true,resources:[{type:'BMP',name:'coat'}]});
 copy.module[0]=0;copy.resources[0].bytes[1][0]=0;assert.equal(BREED[0],0x4d);
 assert.deepEqual([...reader.read(breed.id,{resources:[{type:'BMP',name:'COAT'}]}).resources[0].bytes[1]],[...COAT]);
 assert.deepEqual(reader.read(breed.id,{resources:[{type:'BDT',name:'CAT9'}]}).resources[0].bytes,[null,null,null]);
 assert.equal(reader.read('dog-0000000000000000',{}),null);
 const models=createPreviewModels(request=>options.preview(request)),loaded=await models.load({breed,adult:ADULT,juvenile:JUVENILE,animation:0});
 assert.deepEqual(loaded.base.palette,PALETTE);assert.deepEqual(loaded.base.rawFrames,CLIPS[0].map(f=>f.points));
 // Pixel (0,0) is index 10 on a ball of colour 15: 10 + first table[5][0] = entry 11.
 assert.deepEqual([...loaded.pixels.get('0:15').data.slice(0,4)],[244,33,11,255]);
 const second=await models.load({breed,adult:ADULT,juvenile:ADULT,animation:1});
 assert.deepEqual(asked,[true,false],'the breed module is asked for once, for its palette');assert.deepEqual(second.base.resourceFrameIds,[2]);
 assert.equal(registry.diagnostics().outstandingLoads,0,'every resource the game loaded for a copy is freed');
 await assert.rejects(models.load({breed,adult:ADULT,juvenile:JUVENILE,animation:5}),/Animation must be between 0 and 1/);
 await assert.rejects(models.load({breed:{...breed,id:'cat-ffffffffffffffff'},adult:ADULT,juvenile:JUVENILE,animation:0}),/holds no resources/);
 const renderer=individualRenderer({...loaded.base},loaded.pixels,100,50,null,{eyelids:null});
 try{
  assert.equal(renderer.model.balls.length,BALLS+1,'the added ball is drawn');assert.equal(renderer.model.frames.length,2);
  assert.ok(renderer.model.frameRadii.every(radii=>radii.length===BALLS+1));
 }finally{renderer.dispose();}
 // The editor's view turns the preview as the game turns an actor (individualRenderer actorRotation): every frame is
 // the unturned frame turned by rotateNativeActorPoint before its signed-short store (no point here is outside the
 // signed shorts, and every ball is active), no radius changes, and the eye pass draws with the turn.
 const eyelids=eyelidExpressionTargets({leftClosure:20,rightClosure:20,leftSlant:10,rightSlant:10},'normal');
 const rotation={yaw:21,pitch:-37,roll:50,tilt:0};
 const fixed=await models.load({breed,adult:definition({extra:['[No Texture Rotate]','0']}),juvenile:JUVENILE,animation:0});
 const flat=individualRenderer({...loaded.base},loaded.pixels,100,50,null,{eyelids});
 const turned=individualRenderer({...loaded.base},loaded.pixels,100,50,null,{eyelids,actorRotation:rotation});
 const centered=individualRenderer(fixed.base,fixed.pixels,100,50,null,{eyelids,actorRotation:rotation});
 try{
  assert.deepEqual(centered.model.frames,turned.model.frames,'the ball still turns with the pet');
  const offsets=preview=>preview.traces.get(0).trace.map(({horizontal,vertical})=>[horizontal,vertical]);
  assert.deepEqual(offsets(centered),[[0,0],[0,0]],'the coat samples the center in both frames');
  assert.notDeepEqual(offsets(turned),offsets(centered),'the default coat follows the rotation');
  turned.model.frames.forEach((points,frame)=>points.forEach((point,ball)=>assert.deepEqual(point,
   rotateNativeActorPoint(flat.model.frames[frame][ball],rotation).map(value=>(value<<16)>>16),`frame ${frame}, ball ${ball}`)));
  assert.deepEqual(turned.model.frameRadii,flat.model.frameRadii,'the turn changes no radius');
  assert.deepEqual(turned.model.actorRotationFrames,turned.model.frames.map(()=>rotation),'every frame carries the view');
  const {left,right}=turned.model.eyes;
  assert.deepEqual(turned.eyelids.poses,turned.model.frameRotations.map(rotations=>
   eyelidPose(eyelids,rotations[left.ball],rotations[right.ball],null,null,rotation)),'the eye pass takes the turn');
  assert.notDeepEqual(turned.eyelids.poses,flat.eyelids.poses,'the eyelids turn with the pet');
 }finally{flat.dispose();turned.dispose();centered.dispose();}
});

test('hex options keep iris coats separate from lids and key palette index 253 even with duplicate colours',async()=>{
 const rows=ADULT.split('\r\n'),first=rows.indexOf('[Ballz Info]')+1;
 rows[first+42]=row(15,-1,0,0,-1,0,-1,0);
 rows[first+2]=row(253,253,0,0,1,0,-1,-1);
 const palette=PALETTE.slice();
 palette[252]=palette[253];
 const library={BHD:bhd(),BDT:bdt(CLIPS[0]),LNZ:encodeLnzText(MASTER),BMP:bmp(2,1,[252,253])};
 const source=({resources})=>({ready:true,module:breedModule(bmp(1,1,[0])),
  resources:resources.map(item=>({...item,bytes:[null,library[item.type]]}))});
 const breed={id:'cat',species:'cat',container:'Catz/Testcat.cat'},eyelids={leftClosure:0,rightClosure:0,leftSlant:0,rightSlant:0};
 for(const enabled of [false,true]){
  const models=createPreviewModels(source,{paletteOverride:palette,enableTransparency:enabled});
  const loaded=await models.load({breed,adult:rows.join('\r\n'),juvenile:JUVENILE,animation:0});
  const tile=loaded.pixels.get('0:15');
  assert.deepEqual([tile.data[3],tile.data[7]],[255,enabled?0:255]);
  const renderer=individualRenderer(loaded.base,loaded.pixels,100,50,null,{eyelids,texturedIrises:enabled,enableTransparency:enabled});
  try{
   const {fur:lookup,transparentIndex}=renderer;
   assert.equal(renderer.traces.has(42),enabled);
   const solid=rasterNativeBall({...loaded.base.balls[2],radius:5,lookup,transparentIndex});
   assert.equal(solid.data.some(Boolean),!enabled);
   const line=rasterNativeLine({a:{x:0,y:0},b:{x:10,y:0},startWidth:1,endWidth:1,startRadius:4,endRadius:4,
    color:palette[253],colorIndex:-1,textureColorIndex:253,transparentIndex,lookup:renderer.lineFur});
   assert.equal(line.data.some(Boolean),!enabled);
   const eye=rasterNativeEye({eye:{...loaded.base.balls[40],radius:6,color:'#ffffff'},
    iris:{...loaded.base.balls[42],radius:4,color:'#000000'},offset:[0,0],pose:{closure:0,angle:null},
    lookup,lidColor:'#ff0000',transparentIndex,irisSource:renderer.traces.get(42)?.source});
   assert.equal(eye.data.some((value,i)=>i%4===0&&value===2),enabled,'the clipped iris samples the opaque coat colour');
  }finally{renderer.dispose();}
 }
});

test('Paint Ballz accepts signed 32-bit percentages and loose models normalize hexed LNZ conventions',async()=>{
 const bred=assembled(ADULT.replace('[Paint Ballz]\r\n',
  '[Paint Ballz]\r\n6 165 0 0 -1 30 -1 0 -1 0 -1 1\r\n6 -20 0 0 -1 30 -1 0 -1 0 -1 1\r\n'));
 assert.deepEqual(bred.paintballs.map(mark=>mark.sizePercent),[165,-20,50]);
 const rgb24=bmp(1,1,[0]);new DataView(rgb24.buffer).setUint16(14+14,24,true);
 const library={BHD:bhd(),BDT:bdt(CLIPS[0]),LNZ:encodeLnzText(MASTER),BMP:COAT};
 const source=({resources})=>({ready:true,module:breedModule(rgb24),
  resources:resources.map(item=>({...item,bytes:[null,library[item.type]]}))});
 const breed={id:'cat',species:'cat',container:'Catz/Testcat.cat'};
 const hexedAdult=[
  '[Default Linez File]','CATMASTER.LNZ','[Species]','1 // cat','#1','999','##',
  '[Default Scales]','100','110','[Default Linez Thickness]','80',
  '[Texture List]','coat.bmp, 244, 0, 0','coat.bmp -1','END',
  '[Ballz Info]',...SIZES.map((_,ball)=>row(10+(ball%14)*10,-1,0,0,ball===1?-4:ball===2?-5:-1,0,-1,ball===3?99:0)),
  '[Add Ball]',
  row(24,0,-6,4,20,-1,-1,0,0,-1,10,-1,-1),
  row(67,2,3,-2,25,-1,-1,0,0,-4,-5,8,0,0,-2,99),
  '[Linez]',
  '24 68',
  row(0,1,0,-3,-2,-2,100,-1,0),
  row(1,2,0,-1,-1,-1,-1,-1,0),
  row(2,3,0,-1,-1,-1,100,100,2),
  row(0,66,0,-1,-1,-1,100,100),
  row(0,120,0,-1,-1,-1,100,100),
  '[Omissions]','66','140',
  '[Move]',row(2,1,2,3),row(90,1,2,3),
  '[Project Ball]',row(24,67,50),row(24,140,50),
  '[Thin/Fat]',row(5,-2,3),row(140,-2,3),
  '[Ball Size Override]',row(7,12),row(140,12),
  '[Whiskers]','24 25 244 0','24 140',
  '[Key Balls]','24','6','99',
  '[Paint Ballz]',
  ...Array.from({length:520},(_,i)=>row(6,130,0,0,-1,20+(i%5),0,0,-5,20,i%3,1)),
  row(140,120,0,0,-1,30,-1,0,-1,0,-1,1),
  row(6,80,0,0,0,30,-1,0,-1,0,-1,1),
 ].join('\r\n');
 const hexedJuvenile=JUVENILE.replace('[Add Ball]\r\n',
  `[Add Ball]\r\n${row(3,0,-4,2,20,-1,-1,0,0,-1,8,0,0,-1,-1)}\r\n${row(3,0,-8,4,20,-1,-1,0,0,-1,8,0,0,-1,-1)}\r\n`)
  .replace('[Project Ball]\r\n',`[Project Ball]\r\n${row(1,69,50)}\r\n`)
  .replace('[Thin/Fat]\r\n',`[Thin/Fat]\r\n${row(69,-2,4)}\r\n`);
 const models=createPreviewModels(source,{missingTextures:'undrawn',looseTextures:true,loose:true,defaultPalette:PALETTE});
 const loaded=await models.load({breed,adult:hexedAdult,juvenile:hexedJuvenile,animation:0});
 const passes=loaded.nativePasses();
 assert.equal(passes.headRotation.pivot,null,'an out-of-base neck key ball disables neck turns instead of failing');
 assert.ok(passes.headRotation.balls.includes(68)&&!passes.headRotation.balls.includes(67));
 assert.equal(loaded.base.paintballs.length,520);
 const renderer=individualRenderer({...loaded.base,...passes},loaded.pixels,56,65,null,{eyelids:null,allowInactiveProjections:true});
 try{
  assert.equal(renderer.model.balls.length,BALLS+2);
  assert.equal(renderer.model.balls[67].visible,false);
  assert.equal(renderer.model.balls[68].visible,true);
 }finally{renderer.dispose();}
 const centeredAdult=hexedAdult.replace(
  row(6,80,0,0,0,30,-1,0,-1,0,-1,1),
  `${row(6,80,0,0,0,30,-1,0,-1,0,-1,1)}\r\n${row(6,25,0,0,0,245,-1,0,-1,0,-1,0)}`);
 const centered=await models.load({breed,adult:centeredAdult,juvenile:hexedJuvenile,animation:0});
 assert.equal(centered.base.paintballs.length,521);
 assert.deepEqual(centered.base.paintballs.at(-1)?.direction,[0,0,0]);
 assert.equal(centered.base.paintballs.at(-1)?.project,false);
 const centeredRenderer=individualRenderer({...centered.base,...centered.nativePasses()},centered.pixels,56,65,null,{eyelids:null,allowInactiveProjections:true});
 centeredRenderer.dispose();
});

test('loose preview models resolve out-of-range colour indices through the original colour-table rule while strict previews refuse them',()=>{
 const badAdd=ADULT.replace(row(3,0,-10,5,20,-1,-1,0,0,-1,8,0,0,-1,-1),row(3,0,-10,5,-1,-1,0,0,6,-1,7,0,0,0,-1));
 assert.throws(()=>assembled(badAdd),{code:'model.index.palette'});
 const badPaint=ADULT.replace(row(6,50,1,0,0,30,-1,0,-1,0,-1),row(6,50,1,0,0,-1,-1,0,-1,0,0));
 assert.throws(()=>assembled(badPaint),{code:'model.paintFill'});
 const looseText=[
  '[Species]','1','[Default Scales]','100','100',
  '[Texture List]','\\art\\textures\\coat.bmp 1 256 256',
  '[256 Eyelid Color]','-1',
  '[Ballz Info]',
  ...SIZES.map((_,ball)=>ball===0?row(-1,-1,0,0,-1,0,-1,0):ball===1?row(-3,-4,0,0,1,0,-1,0):row(15,-1,0,0,-1,0,-1,-1)),
  '[Add Ball]',
  row(3,0,-10,5,-1,-1,0,0,6,-1,7,0,0,0,-1),
  row(3,0,-12,5,300,300,0,0,6,1,7,0,0,0,-1),
  '[Linez]',row(0,1,0,300,300,-2,100,100),
  '[Eyes]',row(40,41),row(42,43),
  '[Paint Ballz]',row(6,50,1,0,0,-1,-2,0,-1,0,0),
 ].join('\r\n');
 const model=assemblePreviewModel({species:'cat',file:'Testcat.cat',
  adult:previewDefinition(looseText,'adult','cat',{loose:true}),
  juvenile:previewDefinition(looseText,'juvenile','cat',{loose:true}),
  master:lnzSections(encodeLnzText(MASTER)),directory:decodeRawFrameDirectory(bhd()),
  group:bdt(CLIPS[0]),animation:0,palette:PALETTE,loose:true,textureCount:1});
 assert.deepEqual([model.balls[0].colorIndex,model.balls[0].color,model.balls[0].texture],[0,PALETTE[0],-1]);
 assert.deepEqual([model.balls[1].colorIndex,model.balls[1].color,model.balls[1].outlineColor,model.balls[1].texture],[0x20,PALETTE[0x20],PALETTE[0xc1],-1]);
 assert.deepEqual([model.attachments.balls[0].colorIndex,model.attachments.balls[0].color,model.attachments.balls[0].texture],[0,PALETTE[0],-1]);
 assert.deepEqual([model.attachments.balls[1].colorIndex,model.attachments.balls[1].color,model.attachments.balls[1].outlineColor,model.attachments.balls[1].texture],[0,PALETTE[0],PALETTE[0],-1]);
 assert.deepEqual([model.lines[0].colorIndex,model.lines[0].color,model.lines[0].leftColor,model.lines[0].rightColor],[0,PALETTE[0],PALETTE[0],null]);
 assert.deepEqual([model.paintballs[0].colorIndex,model.paintballs[0].color,model.paintballs[0].outlineColor,model.paintballs[0].texture],[245,PALETTE[0],null,-1]);
 assert.deepEqual([model.eyes.colorIndex,model.eyes.lidColor],[0,PALETTE[245]]);
});

test('loose preview models match native LNZ defaults, dummy texture slots, short rows and seeded variations while strict previews refuse them',async()=>{
 const shortPaint=ADULT.replace(row(6,50,1,0,0,30,-1,0,-1,0,-1),row(6,50,1,0,0,30,-1,0,-1,0));
 assert.throws(()=>assembled(shortPaint),{code:'model.paintValues'});
 const oneScale=ADULT.replace('[Default Scales]\r\n120\r\n110','[Default Scales]\r\n120');
 assert.throws(()=>assembled(oneScale),{code:'model.scaleLines'});
 const dummyList=new Map([['texture list',['transparent 0','coat.bmp 1 128']]]);
 assert.throws(()=>previewTextureList(dummyList,{looseTextures:true}),{code:'model.textureRow'});
 const parsedList=previewTextureList(dummyList,{looseTextures:true,loose:true});
 assert.deepEqual(parsedList,[
  {name:'',mode:0},
  {name:'COAT',mode:1,width:128,height:256},
 ]);
 const varied=[
  '[Species]','1',
  '[Default Scales]','105',
  '[Leg Extension]','10',
  '[Head Enlargement]','115',
  '[Feet Enlargement]','95',
  '[Draw Linez Before Ballz]',
  '[Eyes]',
  '[256 Eyelid Color]',
  '[No Texture Rotate]','0','999',
  '[Texture List]','transparent 0','\\art\\textures\\coat.bmp 1 128',
  '[Ballz Info]',
  '#2.A',row(20,-1,0,0,-1,2),'#1.A',row(30,-1,0,0,-1,4),'##',
  ...SIZES.slice(1,60).map(()=>row(15,-1,0,0,-1,0,-1,1)),
  '[Add Ball]',
  row(200,1,2,3,20,-1,-1,0,0,-1,8,0,0,1,-1),
  row(3,0,-10,5,25,-1,-1,0,0,-1,8,0,0,1,99),
  '[Paint Ballz]',
  row(6,50,1,0,0,30,-1,0,-1,0),
 ].join('\r\n');
 const library={BHD:bhd(),BDT:bdt(CLIPS[0]),LNZ:encodeLnzText(MASTER),BMP:COAT};
 const source=({resources})=>({ready:true,module:breedModule(COAT),
  resources:resources.map(item=>({...item,bytes:[null,library[item.type]]}))});
 const models=createPreviewModels(source,{missingTextures:'undrawn',looseTextures:true,loose:true});
 const breed={id:'cat',species:'cat',container:'Catz/Testcat.cat'};
 const seedA=await models.load({breed,adult:varied,juvenile:varied,animation:0,furSeed:1});
 const seedAgain=await models.load({breed,adult:varied,juvenile:varied,animation:0,furSeed:1});
 const observed=new Set([seedA.base.balls[0].colorIndex]);
 for(let seed=2;seed<=16&&observed.size<2;seed++){
  observed.add((await models.load({breed,adult:varied,juvenile:varied,animation:0,furSeed:seed})).base.balls[0].colorIndex);
 }
 assert.equal(seedA.base.balls.length,BALLS);
 assert.equal(seedA.base.balls[0].noTextureRotate,true);
 assert.equal(seedA.base.balls[65].colorIndex,248,'missing Ballz Info rows use the native fill default');
 assert.equal(seedA.base.attachments.balls[0].visible,false,'invalid Add Ball parent is omitted without shifting later balls');
 assert.equal(seedA.base.attachments.balls[1].visible,true);
 assert.equal(seedA.base.attachments.balls[1].sizeReference,null);
 assert.equal(seedA.base.attachments.balls[1].texture,1,'dummy texture slot keeps later texture indices intact');
 assert.equal(seedA.base.paintballs.length,1,'10-column Paint Ballz row pads missing texture and projection');
 assert.deepEqual(seedA.missingTextures,[],'dummy placeholder slots are not reported as missing BMPs');
 assert.equal(seedAgain.base.balls[0].colorIndex,seedA.base.balls[0].colorIndex,'#count.A is deterministic for a fixed furSeed');
 assert.deepEqual([...observed].sort((a,b)=>a-b),[20,30],'#count.A selects each variation branch according to furSeed');
});

// A check of a definition's preview model is a refusal of the catalog (pet-editor-refusal.js:
// petEditor.refusal.model.*): its code and values, the server's English sentence as its message and the editor's words
// in its error line, English for an entry the window's catalog leaves out. A row of the file stays as written. A word
// the sentence was made of (a life stage, a body area, the kind of an index) has a sentence of its own, the one the
// model made of the word.
test('the preview model\'s checks are refusals of the catalog with the server\'s sentence, said in the editor\'s words',()=>{
 const english=createBrowserI18n(),injected=createBrowserI18n({messages:{'petEditor.refusal.model.remapMode':'Mode {mode}?'}});
 const caught=work=>{try{work();}catch(error){assert.ok(error instanceof PetEditorRefusal,String(error));return error;}assert.fail('not refused');};
 const list=rowValue=>()=>previewTextureList(new Map([['texture list',[rowValue]]]));
 const mode=caught(list('coat.bmp 5 256 256'));
 assert.deepEqual([mode.code,mode.values,mode.message],['model.remapMode',{mode:5},'Unsupported texture remap mode: 5']);
 assert.equal(petEditorErrorText(mode,english.t),mode.message);assert.equal(petEditorErrorText(mode,injected.t),'Mode 5?');
 assert.equal(petEditorErrorText(caught(list('<b>{x}</b>.png 1 256 256')),injected.t),'Unsupported Texture List row: <b>{x}</b>.png 1');
 assert.equal(caught(()=>previewDefinition('','adult','cat')).message,'Individual adult LNZ must contain 1 to 262144 characters without NUL');
 assert.equal(petEditorErrorText(caught(()=>previewDefinition(ADULT,'adult','dog')),injected.t),'Saved LNZ species does not match the selected resource breed');
 for(const label of ['adult','juvenile'])assert.deepEqual([english.t(`petEditor.refusal.model.${label}Length`,{max:262144}),english.t(`petEditor.refusal.model.${label}Text`)],
  [`Individual ${label} LNZ must contain 1 to 262144 characters without NUL`,`Individual ${label} LNZ is not Windows-1252 text`]);
 for(const area of ['head','feet']){
  const title=area[0].toUpperCase()+area.slice(1);
  assert.deepEqual(['Skeleton','Offsets','Sizes'].map(part=>english.t(`petEditor.refusal.model.${area}${part}`)),
   [`${title} preview requires a stock 67-ball cat or dog skeleton`,`${title} preview requires Ballz Info size offsets`,`${title} preview requires matching BHD sizes and breed offsets`]);
 }
 const kinds={palette:'palette',addballParent:'addball parent',sizeReference:'size reference',omittedBall:'omitted ball',movedBall:'moved base ball',lineStart:'line start',lineEnd:'line end'};
 for(const [code,label] of Object.entries(kinds))assert.equal(english.t('petEditor.refusal.model.index.'+code,{value:-1,count:4}),`Invalid ${label} index -1 (count 4)`,code);
 // Every code the model names, and every word it names one by, is an entry; every entry is named; the sentences left
 // in the module are the checks of its own arguments.
 const source=readFileSync(new URL('../../web/petz/editor/preview-model.js',import.meta.url),'utf8'),catalog=JSON.parse(readFileSync(new URL('../../web/content/ui-en.json',import.meta.url),'utf8'));
 const indices=[...source.matchAll(/index\([^;]*?, "([A-Za-z]+)"\)/g)].map(m=>m[1]);
 const named=new Set([...[...source.matchAll(/fail\("(model\.[A-Za-z.]+)"/g)].map(m=>m[1]),...['adult','juvenile'].flatMap(label=>[`model.${label}Length`,`model.${label}Text`]),
  ...['head','feet'].flatMap(area=>['Skeleton','Offsets','Sizes'].map(part=>`model.${area}${part}`)),...indices.map(code=>'model.index.'+code)]);
 assert.deepEqual([...new Set(indices)].sort(),Object.keys(kinds).sort());assert.ok(named.size>100,'the codes were found');
 for(const code of named)assert.equal(typeof catalog['petEditor.refusal.'+code],'string',code);
 assert.deepEqual(Object.keys(catalog).filter(key=>key.startsWith('petEditor.refusal.model.')).sort(),[...named].map(code=>'petEditor.refusal.'+code).sort());
 assert.deepEqual([...source.matchAll(/new (?:Type)?Error\("([^"]+)"/g)].map(m=>m[1]),["The editor's preview requires the game's resources.",
  "The editor's preview requires a missing-texture mode."]);
});
