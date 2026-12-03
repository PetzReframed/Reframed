// node tests/petz/bench_motion_snapshot.mjs path/to/worker-motion-volume.json
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

const production=await readFile(new URL('../../web/petz/browser-frame-motion.js',import.meta.url),'utf8');
const start=production.indexOf(' const alternateLimit='),end=production.indexOf(' function before(actor',start);
const insert='  for(let y=top;y<bottom;y++){\n   const at=row(info,y)+left*3,out=(y-top)*rowBytes,source=pixels.subarray';
const body=production.slice(start,end).replaceAll('\r\n','\n');
assert.ok(start>=0&&end>start&&body.includes(insert),'Update the snapshot probe for the current capture source');

// Each candidate includes the same full baseline, allocation/loan handling,
// tiny and full-width paths, plus guards and its proposed strided row copy.
// Keep source rewriting private to this benchmark while comparing a single change.
const guard=`
  if(rowBytes>24&&bottom-top>=3&&isPlainBgr(pixels)&&isPlainBgr(copy)&&
     !Object.hasOwn(pixels,'byteOffset')&&!Object.hasOwn(pixels,'byteLength')&&
     !Object.hasOwn(copy,'byteOffset')&&!Object.hasOwn(copy,'byteLength')&&
     !Object.hasOwn(copy,'set')&&copy.set===nativeBgrSet&&copy.buffer!==pixels.buffer&&copy.length===size){
   const stride=Object.getOwnPropertyDescriptor(info,'stride')?.value;
   const h=Object.getOwnPropertyDescriptor(info,'height')?.value;
   const topDown=Object.getOwnPropertyDescriptor(info,'topDown')?.value;
   if(Number.isSafeInteger(stride)&&Number.isSafeInteger(h)&&typeof topDown==='boolean'&&
      top>=0&&bottom<=h&&stride>=right*3&&(topDown?bottom-1:h-1-top)*stride+right*3<=pixels.length){
    const step=topDown?stride:-stride;
    let source=(topDown?top:h-1-top)*stride+left*3,dest=0;
    COPY
    return copy;
   }
  }
`;
const candidates={
 stock:null,
 view:`const buffer=pixels.buffer,offset=pixels.byteOffset;
    for(let y=top;y<bottom;y++,source+=step,dest+=rowBytes)copy.set(new Uint8Array(buffer,offset+source,rowBytes),dest);`,
 words:`const src=new DataView(pixels.buffer,pixels.byteOffset,pixels.byteLength);
    const dst=new DataView(copy.buffer,copy.byteOffset,copy.byteLength);
    for(let y=top;y<bottom;y++,source+=step,dest+=rowBytes){
     let i=0;
     for(;i+16<=rowBytes;i+=16){
      dst.setUint32(dest+i,src.getUint32(source+i,true),true);
      dst.setUint32(dest+i+4,src.getUint32(source+i+4,true),true);
      dst.setUint32(dest+i+8,src.getUint32(source+i+8,true),true);
      dst.setUint32(dest+i+12,src.getUint32(source+i+12,true),true);
     }
     for(;i+4<=rowBytes;i+=4)dst.setUint32(dest+i,src.getUint32(source+i,true),true);
     for(;i<rowBytes;i++)copy[dest+i]=pixels[source+i];
    }`,
};
export function snapshotVariants(){
 return Object.fromEntries(Object.entries(candidates).map(([name,copy])=>{
  const source=copy===null?body:body.replace(insert,guard.replace('COPY',copy)+insert);
  const run=new Function('nativeBgrSubarray','nativeBgrSet',source+
   '\nreturn (info,pixels,rect,loan)=>{spare=loan;alternate=null;return snapshot(info,pixels,...rect);};');
  return[name,run(Uint8Array.prototype.subarray,Uint8Array.prototype.set)];
 }));
}
function stats(values){
 const sorted=[...values].sort((a,b)=>a-b);
 return{p50:sorted[Math.ceil(sorted.length*.5)-1],p95:sorted[Math.ceil(sorted.length*.95)-1]};
}
async function benchmark(path){
 const census=JSON.parse(await readFile(path,'utf8'));
 assert.ok(!census.error&&census.patches.length>0&&census.patches.length<=24);
 const variants=snapshotVariants(),names=Object.keys(variants),samples=[];
 for(const [index,f] of census.patches.entries()){
  // Census coordinates are display coordinates. Reconstruct a synthetic DIB
  // containing all measured rectangles, preserving dimensions and row alignment.
  const bounds=f.layers.map(l=>l.rect);
  const x0=Math.min(f.viewport[0],...bounds.map(r=>r[0])),y0=Math.min(f.viewport[1],...bounds.map(r=>r[1]));
  const width=Math.max(f.viewport[2],...bounds.map(r=>r[2]))-x0,height=Math.max(f.viewport[3],...bounds.map(r=>r[3]))-y0;
  const stride=(width*3+3)&~3,size=stride*height,pixels=new Uint8Array(new ArrayBuffer(size+3),3,size);
  for(let i=0;i<size;i++)pixels[i]=(Math.imul(i,71)^(i>>>11)^index)&255;
  const rects=bounds.map(([a,b,r,d])=>[a-x0,b-y0,r-x0,d-y0]);
  for(const topDown of [false,true]){
   const info={width,height,stride,topDown};
   const expected=rects.map(rect=>variants.stock(info,pixels,rect,null));
   for(const loan of [false,true]){
    // Fresh outputs represent captured movers. Loans approximate reusable
    // stationary storage of the same sizes, independently for each lane.
    const loans=Object.fromEntries(names.map(name=>[name,expected.map(v=>loan?new Uint8Array(v.length):null)]));
    for(let round=-1;round<4;round++)for(let j=0;j<names.length;j++){
     const name=names[(index+round+1+j)%names.length],snap=variants[name],outputs=[];
     const t=performance.now();
     for(const [i,rect] of rects.entries())outputs.push(snap(info,pixels,rect,loans[name][i]));
     const ms=performance.now()-t;
     for(let i=0;i<outputs.length;i++)assert.equal(Buffer.compare(outputs[i],expected[i]),0);
     if(round>=0)samples.push({frame:index,round,topDown,loan,name,ms});
    }
   }
  }
 }
 const summary={};
 for(const topDown of [false,true])for(const loan of [false,true]){
  const group=summary[(topDown?'topDown':'bottomUp')+(loan?'Loan':'Fresh')]={};
  const times=name=>samples.filter(s=>s.topDown===topDown&&s.loan===loan&&s.name===name).map(s=>s.ms);
  const baseline=times('stock');
  for(const name of names){const values=times(name);group[name]={ms:stats(values),pairedDelta:stats(values.map((v,i)=>v-baseline[i]))};}
 }
 console.log(JSON.stringify({source:path,frames:census.patches.length,rounds:4,summary},null,2));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await benchmark(process.argv[2]);
