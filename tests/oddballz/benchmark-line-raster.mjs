import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {fileURLToPath} from 'node:url';
import {readOddballzBallzHeader,readOddballzBallzFrames,createOddballzBallz,poseOddballzFrame} from '../../web/oddballz/ballz.js';
import {readOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {shapeOddballzFrames} from '../../web/oddballz/shape.js';
import {createOddballzSpanTables} from '../../web/oddballz/raster.js';

// node tests/oddballz/benchmark-line-raster.mjs <baseline revision>
// node tests/oddballz/benchmark-line-raster.mjs --census
// node tests/oddballz/benchmark-line-raster.mjs --spans <baseline revision>
// node tests/oddballz/benchmark-line-raster.mjs --packed-spans
// node tests/oddballz/benchmark-line-raster.mjs --first-use <baseline revision>
// Replay the actual strokes of stock Walret's standing animation, with a
// deterministic texture and palette. Creature posing is outside the timing.
const root=new URL('../../',import.meta.url),dir=new URL('web/oddballz/',root);
const tree=new URL('resources/oddballz/',root),path='web/oddballz/raster.js';
const git=(...args)=>execFileSync('git',args,{cwd:fileURLToPath(root),encoding:'utf8'}).trimEnd();
const moduleUrl=source=>'data:text/javascript;base64,'+Buffer.from(source).toString('base64');
const load=source=>import(moduleUrl(source));
const hash=value=>createHash('sha256').update(value).digest('hex');
function checkPixels(expected,actual,frame){
 if(hash(expected)===hash(actual))return;
 const offset=expected.findIndex((byte,i)=>byte!==actual[i]);
 assert.fail(`Frame ${frame}, pixel offset ${offset}: expected ${expected[offset]}, got ${actual[offset]}`);
}
const rasterSource=readFileSync(new URL(path,root),'utf8').trimEnd();
const frameSource=readFileSync(new URL('draw.js',dir),'utf8').replace(/from '(\.\/[^']+)'/g,(_,file)=>"from '"+new URL(file,dir).href+"'");
function lnz(folder,file){
 const manifest=JSON.parse(readFileSync(new URL(folder+'/module.json',tree),'utf8'));
 const padded=new Uint8Array(manifest.entries.find(e=>e.file===file).padded);
 padded.set(readFileSync(new URL(folder+'/'+file,tree)));return padded;
}
const model=readOddballzLnzModel(lnz('eggs/WALRET/odd','lnz/WA.lnz'),readOddballzLnzModel(lnz('common/base','lnz/MASTER.lnz')));
const header=readOddballzBallzHeader(readFileSync(new URL('common/base/animations/ODD.bhd',tree)));
const ballz=createOddballzBallz(header,model),frames=readOddballzBallzFrames(readFileSync(new URL('common/base/animations/ODD1.bdt',tree)),header,1);
shapeOddballzFrames(frames,ballz,model);
const makeSurface=()=>({width:240,height:240,pixels:new Uint8Array(240*240)});
const texture=Uint8Array.from({length:8192},(_,i)=>10+i%120),index=i=>i&255;
const scene={tables:createOddballzSpanTables(),index,textures:()=>texture};
if(process.argv[2]==='--first-use')await firstUse();
else if(process.argv[2]==='--census')await census();
else if(process.argv[2]==='--spans'||process.argv[2]==='--packed-spans')await benchmarkSpans();
else await benchmark();

// A previously unseen clip on an already initialized Walret. Each read
// creates independent frames; shaping mutates them as createFrames.load does.
async function firstUse(){
 const ref=git('rev-parse','--verify','--end-of-options',(process.argv[3]??'HEAD')+'^{commit}');
 const source=git('show',ref+':web/oddballz/ballz.js').replace(/from '(\.\/[^']+)'/g,(_,file)=>"from '"+new URL(file,dir).href+"'");
 const prior=await load(source),readers=[prior.readOddballzBallzFrames,readOddballzBallzFrames];
 const middle=xs=>{const sorted=xs.slice().sort((a,b)=>a-b);return (sorted[3]+sorted[4])/2;};
 for(const clip of [1,0,76]){
  const bytes=readFileSync(new URL('common/base/animations/ODD'+clip+'.bdt',tree));
  const decoded=readers.map(read=>read(bytes,header,clip));assert.deepEqual(decoded[1],decoded[0]);
  const faces=decoded.map(frames=>shapeOddballzFrames(frames,ballz,model));
  assert.deepEqual(faces[1],faces[0]);assert.deepEqual(decoded[1],decoded[0]);
  const samples=[];
  for(let round=0;round<10;round++){
   const pair=[];
   for(const i of round%2?[1,0]:[0,1]){
    let decodeMs=0,totalMs=0;
    for(let n=0;n<8;n++){
     const start=performance.now(),frames=readers[i](bytes,header,clip),afterRead=performance.now();
     shapeOddballzFrames(frames,ballz,model);
     totalMs+=performance.now()-start;decodeMs+=afterRead-start;
    }
    pair[i]={decodeMs:decodeMs/8,totalMs:totalMs/8};
   }
   if(round>=2)samples.push(pair);
  }
  const result={ref,clip,frames:decoded[0].length,positionWords:decoded[0].length*header.balls*3};
  for(const metric of ['decodeMs','totalMs']){
   result[metric]={baseline:middle(samples.map(p=>p[0][metric])),candidate:middle(samples.map(p=>p[1][metric])),
    pairedRatio:middle(samples.map(p=>p[1][metric]/p[0][metric]))};
  }
  console.log(JSON.stringify(result));
 }
}

async function frameWithRaster(raster,label){
 const imports='drawOddballzBall,drawOddballzBallPen,drawOddballzLine,';
 assert.ok(frameSource.includes(imports));
 const instrumented=await load(frameSource.replace(imports,'')+
  '\nlet drawOddballzBall,drawOddballzBallPen,drawOddballzLine;export function useRaster(r){({drawOddballzBall,drawOddballzBallPen,drawOddballzLine}=r);}\n// '+label);
 instrumented.useRaster(raster);
 return instrumented;
}

// Test-only candidate. One unaligned 32-bit access supplies two independent
// native WORD sums. Mask the first sum before combining to discard its carry.
function packedRow(surface,x,y,source,from,count,add){
 const {pixels,width,height}=surface;
 if(count<12||x<0||x+count>width||y<0||y>=height||from<0||from+count>source.length||
    !(source instanceof Uint8Array)||!(pixels instanceof Uint8Array)||pixels.buffer===source.buffer)
  return scalarRow(surface,x,y,source,from,count,add);
 const src=rowView(source),dst=rowView(pixels),both=add|add<<8;
 const end=from+count;
 let pos=y*width+x;
 if(count&1)pixels[pos++]=source[from++]+add;
 while(from+4<=end){
  const word=src.getUint32(from,true);
  dst.setUint32(pos,(((word&65535)+both)&65535)|(((word>>>16)+both)<<16),true);
  from+=4;pos+=4;
 }
 if(from<end)dst.setUint16(pos,src.getUint16(from,true)+both,true);
}
function rowView(bytes){
 let view=rowViews.get(bytes);
 if(!view){view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);rowViews.set(bytes,view);}
 return view;
}

async function benchmarkSpans(){
 const packed=process.argv[2]==='--packed-spans';
 const revision=packed?'working tree':git('rev-parse','--verify',(process.argv[3]??'HEAD')+'^{commit}');
 // Substitute only the row helper. Other raster changes between revisions must not affect these timings.
 const helper=/^function copyAddingRow\([^\n]*\)\{[\s\S]*?^\}/m;
 const current=rasterSource.match(helper)?.[0];assert.ok(current,'missing textured row helper');
 let before=rasterSource,after=rasterSource;
 if(packed){
  after=rasterSource.replace(helper,()=>current.replace('function copyAddingRow','function scalarRow')+'\n'+
   'const rowViews=new WeakMap();\n'+rowView.toString()+'\n'+packedRow.toString().replace('function packedRow','function copyAddingRow'));
  const probe=await load(after+'\nexport {scalarRow,copyAddingRow};');
  // Nonzero byte offsets, odd first byte, cross-byte carry, out-of-view source and cropped destination.
  const texture=new Uint8Array(40).subarray(1);texture.set([254,255,255,255,255,255,255,255,255,255,255,255,255,255,255,255]);
  for(const n of [11,12,13,14,15,16,17])for(const from of [0,1,28])for(const x of [-1,2,40]){
   const rows=[probe.scalarRow,probe.copyAddingRow].map(write=>{
    const pixels=new Uint8Array(49).subarray(1);write({width:48,height:1,pixels},x,0,texture,from,n,20);return pixels;
   });
   assert.deepEqual(rows[0],rows[1]);
  }
 }else{
  const old=git('show',revision+':'+path).match(helper)?.[0];assert.ok(old,'missing baseline row helper');
  before=rasterSource.replace(helper,()=>old);
  assert.notEqual(old.replaceAll('\r',''),current.replaceAll('\r',''),'baseline already uses the candidate row helper');
 }
 const lanes=await Promise.all([before,after].map(async (s,id)=>{
  const m=await frameWithRaster(await load(s),'span lane '+id);
  return {draw:m.drawOddballzBallzFrame,state:m.createOddballzDrawState(),surface:makeSurface()};
 }));
 const poses=Array.from(frames,frame=>poseOddballzFrame(frame,ballz,model,{scale:model.scale,ballScale:model.ballScale}));
 function draw(lane,pose,dx){
  lane.draw(lane.surface,scene,{pose,model,ballz,drawState:lane.state,point:{x:100+pose.bounds.left+dx,y:20}});
 }
 // Check the timed centre placement and the same pose crossing either edge, retaining the original texture phase.
 for(const dx of [0,-100,140])for(const [i,pose] of poses.entries()){
  for(const lane of lanes){lane.surface.pixels.fill(0);draw(lane,pose,dx);}
  checkPixels(lanes[0].surface.pixels,lanes[1].surface.pixels,i);
 }
 const samples=[];
 for(let round=0;round<12;round++){
  const ms=[];
  for(const id of round%2?[1,0]:[0,1]){
   const start=performance.now();for(const pose of poses)draw(lanes[id],pose,0);ms[id]=performance.now()-start;
  }
  if(round>=2)samples.push({baselineMs:ms[0],candidateMs:ms[1]});
 }
 const ratios=samples.map(s=>s.candidateMs/s.baselineMs).sort((a,b)=>a-b);
 console.log(JSON.stringify({revision,frames:poses.length,validatedPlacements:3,samples,medianPairedRatio:(ratios[4]+ratios[5])/2},null,2));
}

async function census(){
 // Insert observers in a private module copy, at the same helper entries used by stock drawing.
 let source=rasterSource;
 const observe=(name,code)=>{
  const entry=new RegExp('function '+name+'\\([^)]*\\)\\{','g');
  assert.equal([...source.matchAll(entry)].length,1,name);
  source=source.replace(entry,signature=>signature+code);
 };
 for(const [name,kind] of [['circle','circle'],['drawOddballzLine','line'],['eyelid','eyelid']])observe(name,"censusPrimitive='"+kind+"';");
 observe('fillRow',"record(censusPrimitive,surface,x,y,count,'plain');");
 observe('copyAddingRow',"record(censusPrimitive,surface,x,y,count,'textured');");
 const rows={};
 function record(kind,surface,x,y,count,pattern){
  if(count<=0)return;
  const name=kind+' '+pattern;
  const group=rows[name]??={rows:0,widths:{},clipped:0,offscreen:0,requestedPixels:0,visiblePixels:0};
  const visible=y<0||y>=surface.height?0:Math.max(0,Math.min(x+count,surface.width)-Math.max(0,x));
  group.rows++;group.widths[count]=(group.widths[count]??0)+1;
  if(visible===0)group.offscreen++;else if(visible<count)group.clipped++;
  group.requestedPixels+=count;group.visiblePixels+=visible;
 }
 const raster=await load(source+'\nlet censusPrimitive,record;export function observeRows(fn){record=fn;}');
 raster.observeRows(record);
 const instrumented=await frameWithRaster(raster,'census');
 const modules=[await import(new URL('draw.js',dir)),instrumented];
 const states=modules.map(m=>m.createOddballzDrawState()),surfaces=modules.map(makeSurface);
 for(const [frameNumber,frame] of frames.entries()){
  const pose=poseOddballzFrame(frame,ballz,model,{scale:model.scale,ballScale:model.ballScale});
  for(const [i,m] of modules.entries()){
   surfaces[i].pixels.fill(0);
   m.drawOddballzBallzFrame(surfaces[i],scene,{pose,ballz,model,drawState:states[i],point:{x:100+pose.bounds.left,y:20}});
  }
  checkPixels(surfaces[0].pixels,surfaces[1].pixels,frameNumber);
 }
 assert.ok(rows['circle textured']?.rows&&rows['line textured']?.rows);
 console.log(JSON.stringify({animation:'Walret ODD1',frames:frames.length,surface:[240,240],interiorSpans:rows},null,2));
}

async function benchmark(){
const baseline=git('rev-parse','--verify',(process.argv[2]??'HEAD')+'^{commit}');
const sources=[git('show',baseline+':'+path),rasterSource];
const draw=await Promise.all(sources.map(async source=>(await load(source)).drawOddballzLine));
const {drawOddballzBallzFrame,createOddballzDrawState,strokes}=await load(frameSource
 .replace('drawOddballzLine(surface,{','capture(surface,{')+'\nexport const strokes=[];function capture(surface,line){strokes.push(line);}');
const drawState=createOddballzDrawState(),surface=makeSurface();
const ends=[];
for(const frame of frames){
 const pose=poseOddballzFrame(frame,ballz,model,{scale:model.scale,ballScale:model.ballScale});
 drawOddballzBallzFrame(surface,scene,{pose,ballz,model,drawState,point:{x:100+pose.bounds.left,y:20}});
 ends.push(strokes.length);
}
assert.ok(strokes.length>0);
const lanes=draw.map(()=>makeSurface());
const replay=id=>{for(const line of strokes)draw[id](lanes[id],line,index);};
let first=0;
for(const [frameNumber,end] of ends.entries()){
 for(const id of [0,1]){
  lanes[id].pixels.fill(0);
  for(let i=first;i<end;i++)draw[id](lanes[id],strokes[i],index);
 }
 checkPixels(lanes[0].pixels,lanes[1].pixels,frameNumber);
 first=end;
}
const samples=[];
for(let i=0;i<12;i++){
 const pair=[];
 for(const id of i%2?[1,0]:[0,1]){
  const start=performance.now();replay(id);pair[id]=performance.now()-start;
 }
 if(i>=2)samples.push({baselineMs:pair[0],candidateMs:pair[1]});
}
const ratios=samples.map(s=>s.candidateMs/s.baselineMs).sort((a,b)=>a-b);
console.log(JSON.stringify({baseline,sourceHashes:sources.map(hash),node:process.version,platform:process.platform,arch:process.arch,
 frames:frames.length,strokes:strokes.length,textured:strokes.filter(s=>s.texture).length,pixelHash:hash(lanes[1].pixels),
 samples,medianPairedRatio:(ratios[4]+ratios[5])/2},null,2));
}
