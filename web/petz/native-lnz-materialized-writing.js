import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeLnzTextOutput} from './native-lnz-text-output.js';
import {createNativeLnzMaterializedSections} from './native-lnz-materialized-sections.js';
import {createNativeLnzFurWriting} from './native-lnz-fur-writing.js';
import {createNativeLnzClothingWriting} from './native-lnz-clothing-writing.js';
import {createNativeLnzClothingAttachment} from './native-lnz-clothing-attachment.js';
import {createNativeTextureDrawing} from './native-texture-drawing.js';
import {createNativeTextureStorage} from './native-texture-ownership.js';
// LnZ::Write46f580..470384, numeric46ed60 and text46eec0 descriptors.
// Raw automatic aliases are retained across ostream callbacks. Only the
// temporary version replacement has native EH; clothing is not rolled back.
const ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
const numeric=[['Num Ballz',8],['Lnz Version',0x14],['Species',0x18],['Draw Linez Before Ballz',0x3220],['Circle Render Mode',0x3224],['Line Render Mode',0x3228],['Default Glue Ball',0x322c],['Z Shade Slope',0x3230],['Force To Female',0x3234],['Force To Male',0x3238],['Draw Small Balls',0x323c],['Body Extension',0x118d8],['Face Extension',0x118dc],['Ear Extension',0x118e0]].map(([s,o])=>[ansi('['+s+']'),o]);
const textual=[['Sounds',0x3240,260,0],['Breed Name',0x3344,100,1],['Little one',0x33a8,260,0],['Additional Frames',0x34ac,260,0]].map(([s,...a])=>[ansi('['+s+']'),...a]);
const pairs=[['[Leg Extension]',0x118e4],['[Head Enlargement]',0x118ec],['[Feet Enlargement]',0x118f4],['[Default Scales]',0x118fc],['[Head Rotation Limits]',0x35b0],['[Head Tilt Limits]',0x35b8]].map(([s,o])=>[ansi(s),o]);
const nil=x=>x===null||x===0;
export function createNativeLnzMaterializedWriting(world){
 const output=createNativeLnzTextOutput(world),sections=createNativeLnzMaterializedSections(world),fur=createNativeLnzFurWriting(world),clothing=createNativeLnzClothingWriting(world),textures=createNativeTextureDrawing(world);
 const fail=n=>{throw Error(`Native materialized LnZ writing requires ${n}.`);};
 function memory(input){const h=nativeRuntimeMemoryFor(input);if(!h)fail('shared LnZ storage');return h;}
 function access(h){
  const at=(p,o=0,n=4)=>{const owner=h.owner(p),start=h.bytes(p).byteOffset-h.bytes(owner).byteOffset;return h.bytes(owner,(start+o)|0,n);};
  const word=(p,o=0)=>{const b=at(p,o);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);};
  const put=(p,o,x)=>{const b=at(p,o);new DataView(b.buffer,b.byteOffset,4).setInt32(0,x,true);};
  return{at,word,put,ptr:(p,o=0)=>h.readPointer(at(p,o),0),store:(p,o,v)=>h.writePointer(at(p,o),0,v),byte:(p,o=0)=>at(p,o,1)[0],text:p=>{const owner=h.owner(p),offset=h.bytes(p).byteOffset-h.bytes(owner).byteOffset;return h.bytes(owner,offset);}};
 }
 function frame(h,name,n){if(typeof world[name]!=='function')fail(name);const bytes=world[name](n);if(!(bytes instanceof Uint8Array)||bytes.length!==n)fail(`${n} automatic bytes`);return h.registerStackStorage(bytes);}
 function descriptor(input,index,out,isText){
  const h=memory(input),a=access(h),width=isText?16:8,table=isText?textual:numeric,n=isText?64:112,raw=frame(h,'getNativeLnzMaterializedMetadataStackBytes',n);
  try{
   for(let i=0;i<table.length;i++){const [label,offset,length,flag]=table[i];a.store(raw,i*width,label);a.store(raw,i*width+4,a.at(input,offset));if(isText){a.put(raw,i*width+8,length);a.at(raw,i*width+12,1)[0]=flag;}}
   if((index>>>0)>=table.length){h.releaseStackStorage(raw);return 0;}
   const offset=Math.imul(index,width);
   if(isText){for(let j=0;j<width;j+=4){if(j<8)a.store(out,j,a.ptr(raw,offset+j));else a.put(out,j,a.word(raw,offset+j));}}
   else{const label=a.ptr(raw,offset),pointer=a.ptr(raw,offset+4);a.store(out,0,label);a.store(out,4,pointer);}
  }catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}
  h.releaseStackStorage(raw);return 1;
 }
 function write(input,stream){
  const h=memory(input),a=access(h),raw=frame(h,'getNativeLnzMaterializedWritingStackBytes',136),v=createNativeHeapRecordViews(h,raw),g=o=>a.word(raw,o),put=(o,x)=>a.put(raw,o,x),r=o=>a.ptr(raw,o),p=(o,x)=>a.store(raw,o,x),W=o=>a.word(input,o),P=o=>a.ptr(input,o),A=o=>a.at(input,o),B=o=>a.byte(input,o);
  const attachment=createNativeLnzClothingAttachment(null,world);let stage=-1;
  p(132,stream);put(12,0);
  try{
   const modifier=P(0x3218);if(!nil(modifier))p(12,attachment.detach(modifier));
   let count=W(0x8d8);const integer=output.int32;stream=r(132);const text=output.text;
   const end=s=>output.endl(s),heading=s=>end(text(stream,s)),numbers=(values,start=stream)=>{let result=start;for(let i=0;i<values.length;i++){if(i)result=text(result,' ');result=integer(result,values[i]);}return result;};
   const rectangle=(texture,out)=>textures.rectangle(texture instanceof Uint8Array?createNativeTextureStorage(a.at(texture,0,0x144)):texture,out);
   if(count>0){heading('[Texture List]');count=W(0x8d8);put(0,0);while(g(0)<count){const index=g(0),vector=P(0x8cc),texture=a.ptr(vector,Math.imul(index,4));p(4,texture);if(!nil(texture)){
    text(text(stream,a.text(a.at(texture,0x18))),' ');let value=0;if(a.byte(r(4),0x11c)!==0){value=a.word(r(4),0x120);value=value<0?1:Math.imul((value+1)|0,10);}integer(stream,value);
    const first=rectangle(r(4),v.record(52,16));p(16,first);const second=rectangle(r(4),v.record(68,16)),height=(a.word(r(16),12)-a.word(r(16),4))|0,width=(a.word(second,8)-a.word(second))|0;end(integer(text(integer(text(stream,' '),width),' '),height));
   }count=W(0x8d8);put(0,(g(0)+1)|0);}}
   const saved=W(0x14),version=world.global5aaa90??2;put(20,saved);p(16,A(0x14));a.put(r(16),0,version);stage=0;put(0,0);
   while(descriptor(input,g(0),a.at(raw,28,8),false)){if(!nil(r(32))){heading(r(28));end(integer(stream,a.word(r(32))));}put(0,(g(0)+1)|0);}
   const restore=g(20);stage=-1;a.put(input,0x14,restore);put(0,0);
   while(descriptor(input,g(0),a.at(raw,36,16),true)){if(!nil(r(40))&&a.byte(r(40))!==0){heading(r(36));end(text(stream,a.text(r(40))));}put(0,(g(0)+1)|0);}
   const initPairs=(start,count)=>{for(let i=0;i<count;i++){const [label,offset]=pairs[start+i];p(68+i*12,label);p(72+i*12,A(offset));p(76+i*12,A(offset+4));}put(0,0);p(8,a.at(raw,68,48));};
   initPairs(0,4);while((g(0)>>>0)<4){const row=r(8),label=a.ptr(row),first=a.ptr(row,4),second=a.ptr(row,8);p(20,first);p(24,second);if(!nil(first)){heading(label);end(integer(stream,a.word(r(20))));end(integer(stream,a.word(r(24))));}const i=g(0),next=a.at(r(8),12);put(0,(i+1)|0);p(8,next);}
   initPairs(4,2);while((g(0)>>>0)<2){const row=r(8),label=a.ptr(row),first=a.ptr(row,4),second=a.ptr(row,8);p(20,first);p(24,second);if(!nil(first)){heading(label);const y=a.word(r(24)),x=a.word(r(20));end(numbers([x,y]));}const i=g(0),next=a.at(r(8),12);put(0,(i+1)|0);p(8,next);}
   let i=0;for(;i<512&&B(0x8e0+i*20)!==0;i++);if(i<512){heading('[No Texture Rotate]');i=0;for(;i<512&&B(0x8e0+i*20)===0;i++);if(i===512)end(text(stream,'-1'));else{let total=(W(12)+W(8))|0;put(0,0);if(total>0)p(8,A(0x8e0));while(g(0)<total){if(a.byte(r(8))===0)end(integer(stream,g(0)));const index=g(0),next=a.at(r(8),20);total=(W(12)+W(8))|0;put(0,(index+1)|0);p(8,next);}}}
   if(W(0x30f0)>0){heading('[Head Shot]');const value=W(0x30dc);end(output.long(stream,value));for(const offset of [0x311c,0x3124,0x3120,0x3130,0x3134,0x3138])end(integer(stream,W(offset)));for(const [first,second]of [[0x314c,0x3150],[0x3140,0x313c],[0x315c,0x3160]]){const y=W(second),x=W(first);end(numbers([x,y]));}}
   heading('[256 Eyelid Color]');{const y=W(0x35c8),x=W(0x35c0);end(numbers([x,y]));}
   if(W(12)>0){heading('[Add Ball]');count=W(12);put(0,0);if(count>0)p(4,A(0x15118));while(g(0)<count){let result=text(integer(stream,a.word(r(4),-8)),' ');let row=r(4),z=a.word(row,4),y=a.word(row),x=a.word(row,-4);result=numbers([x,y,z],result);row=r(4);const reversed=[];for(let o=0x2c;o>=8;o-=4)reversed.push(a.word(row,o));const values=reversed.reverse();result=text(result,' ');result=integer(result,values[0]);result=text(result,' ');result=integer(result,values[1]);result=text(result,' ');result=text(result,'0 ');for(let k=2;k<values.length;k++){if(k>2)result=text(result,' ');result=integer(result,values[k]);}end(stream);const index=g(0),next=a.at(r(4),56);count=W(12);put(0,(index+1)|0);p(4,next);}}
   i=512;while(i>0&&W(0x11904+(i-1)*4)===0&&W(0x12104+(i-1)*4)===0)i--;put(4,i);
   if(i>0){heading('[Thin/Fat]');const thinCount=g(4);put(0,0);if(thinCount>0){p(8,A(0x11904));while(g(0)<g(4)){const thin=a.word(r(8));if(thin!==0||a.word(r(8),0x800)!==0){const fat=a.word(r(8),0x800),index=g(0);end(numbers([index,thin,fat]));}const index=g(0),next=a.at(r(8),4);put(0,(index+1)|0);p(8,next);}}}
   if(W(0x12904)>0){heading('[Move]');count=W(0x12904);put(0,0);if(count>0)p(4,A(0x12910));while(g(0)<count){let result=text(integer(stream,a.word(r(4),-8)),' ');const row=r(4),z=a.word(row,4),y=a.word(row),x=a.word(row,-4);result=output.long(result,x);result=text(result,' ');result=output.long(result,y);result=text(result,' ');result=output.long(result,z);const value=a.word(r(4),8);end(integer(text(result,' '),value));const index=g(0),next=a.at(r(4),20);count=W(0x12904);put(0,(index+1)|0);p(4,next);}}
   if(W(0x1b26c)>0){heading('[Project Ball]');count=W(0x1b26c);put(0,0);if(count>0)p(8,A(0x1b274));while(g(0)<count){const row=r(8),z=a.word(row,4),y=a.word(row),x=a.word(row,-4);end(numbers([x,y,z]));const index=g(0),next=a.at(r(8),12);count=W(0x1b26c);put(0,(index+1)|0);p(8,next);}}
   sections.writeGroups(input,stream);heading('[Omissions]');count=(W(12)+W(8))|0;put(0,0);while(g(0)<count){let index=g(0);if(B(0x35cc+index)!==0){end(integer(stream,index));index=g(0);}count=(W(12)+W(8))|0;put(0,(index+1)|0);}
   if(W(0x37cc)>0){heading('[Linez]');count=W(0x37cc);put(0,0);if(count>0)p(8,A(0x37f4));while(g(0)<count){const row=r(8),flag=a.byte(row,4),last=a.word(row),four=a.word(row,-16),three=a.word(row,-20),eight=a.word(row,-4),seven=a.word(row,-8),six=a.word(row,-12),two=a.word(row,-24),one=a.word(row,-28),zero=a.word(row,-32);end(numbers([zero,one,two,six,seven,eight,three,four,last,flag]));const index=g(0),next=a.at(r(8),40);count=W(0x37cc);put(0,(index+1)|0);p(8,next);}}
   heading('[Ballz Info]');count=W(8);put(0,0);if(count>0){p(8,A(0x1d270));p(4,A(0x8dc));}while(g(0)<count){const texture=a.word(r(4)),row=r(8),six=a.word(row,-0xda9c),five=a.word(row),four=a.word(row,-0xe29c),three=a.word(row,-0x800),two=a.word(row,-0xea9c),one=a.word(row,-0xf29c);let result=numbers([one,two]);result=text(result,' ');result=text(result,'0 ');result=numbers([three,four,five,six,texture],result);end(stream);const next=a.at(r(8),4),index=g(0),textureNext=a.at(r(4),20);p(8,next);count=W(8);put(0,(index+1)|0);p(4,textureNext);}
   if(W(0x10014)!==W(0x10018)){heading('[Whiskers]');put(0,0);p(8,A(0x10014));do{const row=r(8),first=a.word(row),second=a.word(row,4);if(first===second)break;end(text(numbers([first,second]),' '));const index=g(0),next=a.at(r(8),12);put(0,(index+1)|0);p(8,next);}while(g(0)<16);}
   count=(W(12)+W(8))|0;i=0;put(0,0);while(i<count&&W(0x8e8+i*20)<=0)i++;put(0,i);
   if(i<count){heading('[Paint Ballz]');count=(W(12)+W(8))|0;const index=g(0);if(index<count)p(4,A(0x8e8+index*20));while(g(0)<count){put(16,0);if(a.word(r(4))>0){put(8,0);do{const row=r(4),ball=g(0),pointer=a.ptr(row,-4),paint=a.at(pointer,g(8),0x90);let result=text(integer(stream,ball),' ');result=sections.writePaint(result,paint);end(result);const offset=g(8),index=g(16);put(8,(offset+0x90)|0);const live=r(4);put(16,(index+1)|0);if(g(16)>=a.word(live))break;}while(true);}const next=a.at(r(4),20),index=g(0),baseCount=W(8);p(4,next);count=(W(12)+baseCount)|0;put(0,(index+1)|0);}}
   const adjustment=P(0x3210);if(!nil(adjustment))clothing.writeAdjustment(adjustment,stream);const furOwner=P(0x3214);if(!nil(furOwner))fur.write(furOwner,stream);if(!nil(r(12))){clothing.writeClothing(P(0x3218),stream);const bound=r(12),modifier=P(0x3218);attachment.attach(modifier,bound,0);}
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(stage===0)a.put(r(16),0,g(20));h.releaseStackStorage(raw);}throw error;}
  h.releaseStackStorage(raw);
 }
 return{write,numericDescriptor:(lnz,index,out)=>descriptor(lnz,index,out,false),textDescriptor:(lnz,index,out)=>descriptor(lnz,index,out,true)};
}
