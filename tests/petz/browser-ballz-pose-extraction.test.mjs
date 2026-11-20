import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

// Real replica storage/interpolation/restoration; replace only native drawing.
// The private bitmap is 80 bytes. Observe its own subarray method, never a
// global intrinsic; this counts extraction views rather than wall-clock speed.
const source=readFileSync(new URL('../../web/petz/browser-ballz-pose-replica.js',import.meta.url),'utf8');
const names=[],values=[];
for(const match of source.matchAll(/^import \{([^}]+)\} from '([^']+)';\r?$/gm)){
 if(match[1]==='createNativeBallzDrawing')continue;
 const module=await import(new URL(match[2],new URL('../../web/petz/browser-ballz-pose-replica.js',import.meta.url)));
 for(const name of match[1].split(',').map(name=>name.trim())){names.push(name);values.push(module[name]);}
}
const create=new Function('createNativeBallzDrawing',...names,
 source.replace(/^import .*;\r?$/gm,'').replace(/^export /gm,'')+'\nreturn createBrowserBallzPoseReplica;');

function fixture(topDown){
 const width=5,height=5,stride=16,sentinel=[254,1,254],originals=[];
 let views=0,turn=0,failure=null,privateBits;
 const replica=create(world=>({draw(){
  const raw=world.global663488;privateBits=raw;
  if(!Object.hasOwn(raw,'subarray'))Object.defineProperty(raw,'subarray',{value:function(...args){views++;return Uint8Array.prototype.subarray.apply(this,args);}});
  for(let y=0;y<height;y++){
   const row=(topDown?y:height-1-y)*stride;
   assert.equal(raw[row+15],0xa5,'DIB padding survives background/cleanup');
   for(let x=0;x<width;x++)if((x+y)%3){const p=row+x*3;raw[p]=10+x+turn;raw[p+1]=30+y;raw[p+2]=50+x+y;}
  }
  assert.equal(world.nextRandom(),123);
  if(failure)throw failure;
 }}),...values)();
 function learn(id,kind,bytes){originals.push([bytes,bytes.slice()]);replica.learn({added:[{id,kind,length:bytes.length,bytes}],named:[]});return {node:id,offset:0,length:bytes.length};}
 const destination=new Uint8Array(32),d=new DataView(destination.buffer);d.setInt32(12,1,true);d.setInt32(16,2,true);
 const ballz=learn(1,'heap',new Uint8Array(4)),dest=learn(2,'heap',destination),shell=learn(3,'heap',new Uint8Array(4));
 learn(4,'bits',new Uint8Array(stride*height).fill(0xa5));const palette=learn(5,'loose',new Uint8Array(1024));
 function render(bounds={field0:-1,field4:-2,field8:4,fieldc:3}){
  const pose={frame:new Uint8Array(0x550),points:new Uint8Array(10),state:new Uint8Array(0x134),count:1,bounds,draws:[123]};
  const output=replica.render({ballz,destination:dest,shell,bitmap:{width,height,stride,topDown,bits:4},a:pose,b:pose,layout:new Int32Array(),buffer:new ArrayBuffer(0),globals:{global662cd8:palette,global663488:{node:4,offset:0,length:stride*height}}},0.5);
  assert.ok(output);assert.equal(replica.blank(),true);
  const pixels=[],mask=[];
  for(let y=output.top;y<output.top+output.height;y++)for(let x=output.left;x<output.left+output.width;x++){
   const bx=x+1,by=y+2,painted=Boolean((bx+by)%3);mask.push(Number(painted));pixels.push(...(painted?[10+bx+turn,30+by,50+bx+by]:sentinel));
  }
  assert.deepEqual([...output.pixels],pixels);assert.deepEqual([...output.mask],mask);
  originals.forEach(([input,saved])=>assert.deepEqual(input,saved,'learned input bytes are borrowed and unchanged'));
  assert.notEqual(output.pixels.buffer,privateBits.buffer);
  return output;
 }
 return {replica,render,views:()=>views,next:()=>turn++,fail:error=>{failure=error;}};
}

for(const topDown of [true,false])test(`replica extraction creates no row views (${topDown?'top-down':'bottom-up'})`,()=>{
 const f=fixture(topDown),output=f.render();assert.deepEqual([output.left,output.top,output.width,output.height],[-1,-2,5,5]);
 assert.equal(f.views(),0,'mask scan also copies BGR without temporary per-row views');
});

for(const topDown of [true,false])test(`replica extraction preserves clipped padded rows (${topDown?'top-down':'bottom-up'})`,()=>{
 const f=fixture(topDown),output=f.render({field0:1,field4:-10,field8:10,fieldc:1});
 assert.deepEqual([output.left,output.top,output.width,output.height],[1,-2,3,3]);
});

test('replica extraction outputs remain independently owned across later draws',()=>{
 const f=fixture(false),first=f.render(),pixels=first.pixels.slice(),mask=first.mask.slice();f.next();const second=f.render();
 assert.notEqual(first.pixels.buffer,second.pixels.buffer);assert.notEqual(first.mask.buffer,second.mask.buffer);
 assert.deepEqual(first.pixels,pixels);assert.deepEqual(first.mask,mask);assert.notDeepEqual(first.pixels,second.pixels);
});

test('replica extraction keeps native draw failure cleanup and recovery',()=>{
 const f=fixture(true),error=Error('native draw failed');f.fail(error);
 assert.throws(()=>f.render(),failure=>failure===error);assert.equal(f.replica.blank(),true);f.fail(null);f.render();
});
