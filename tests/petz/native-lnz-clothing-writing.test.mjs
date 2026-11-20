import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeLnzClothingWriting} from '../../web/petz/native-lnz-clothing-writing.js';
import {createNativeLnzSaveStreamPlatform} from '../../web/petz/native-lnz-save-stream-platform.js';
import {createNativeLnzClothingLoading,createNativeLnzAdjustmentStorage} from '../../web/petz/native-lnz-clothing-loading.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),allocate=n=>heap.hostServices.allocateNativePetConstruction(n),events=[],stream={};
 const scratch=[],world={...heap.hostServices,getNativeLnzClothingWritingStackBytes:n=>{const bytes=new Uint8Array(n).fill(0xa5);scratch.push(bytes);return bytes;}};
 for(const[name,kind]of [['writeNativeLnzText','text'],['writeNativeLnzInt32','int'],['writeNativeLnzDouble','double'],['writeNativeLnzByte','byte']])world[name]=(out,value)=>{events.push([kind,value]);return out;};
 world.endNativeLnzLine=out=>{events.push(['endl']);return out;};
 const put=(owner,offset,value)=>{const b=heap.bytes(owner,offset,4);new DataView(b.buffer,b.byteOffset,4).setInt32(0,value,true);};
 const str=(owner,offset,text)=>heap.bytes(owner,offset,text.length+1).set(Uint8Array.from(text+'\0',c=>c.charCodeAt(0)));
 return{heap,allocate,events,stream,world,put,str,scratch,api:createNativeLnzClothingWriting(world)};
}
const decode=value=>value instanceof Uint8Array?new TextDecoder().decode(value.subarray(0,value.indexOf(0))):value;
test('adjustments emit active rows in native category order and borrow all backing',()=>{
 const f=fixture(),base=f.allocate(448),input=f.heap.bytes(base,16,432);input.fill(0xa5);for(let i=0;i<18;i++)input[i*24]=0;
 for(const[id,xyz,scale]of [[1,[-1,0,7],1.25],[17,[2147483647,-2147483648,9],-0.5]]){input[id*24]=1;xyz.forEach((x,i)=>f.put(input,id*24+4+i*4,x));new DataView(input.buffer,input.byteOffset,input.length).setFloat64(id*24+16,scale,true);}
 const before=input.slice(),stats=f.heap.diagnostics();f.api.writeAdjustment(input,f.stream);
 assert.deepEqual(f.events,[['text','[Adjust Clothing]'],['endl'],['text','Shirt'],['text',' '],['int',-1],['text',' '],['int',0],['text',' '],['int',7],['text',' '],['double',1.25],['endl'],['text','Pant_Long'],['text',' '],['int',2147483647],['text',' '],['int',-2147483648],['text',' '],['int',9],['text',' '],['double',-0.5],['endl']]);
 assert.deepEqual(input,before);assert.deepEqual(f.heap.diagnostics(),stats);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('adjustment captures text before heading, integer after heading, XYZ together and double after integer writes',()=>{
 const f=fixture(),input=f.allocate(432);input[24]=1;f.put(input,28,1);f.put(input,32,2);f.put(input,36,3);const data=new DataView(input.buffer,input.byteOffset,input.length);data.setFloat64(40,1,true);let integerCalls=0,lines=0;
 const firstText=f.world.writeNativeLnzText;f.world.writeNativeLnzText=(out,value)=>{if(value==='[Adjust Clothing]'){f.world.writeNativeLnzText=()=>assert.fail('text import reloaded');f.world.endNativeLnzLine=out=>{lines++;if(lines===1)f.world.writeNativeLnzInt32=(out,n)=>{f.events.push(['int',n]);if(++integerCalls===1){f.put(input,32,99);f.put(input,36,100);}if(integerCalls===3)data.setFloat64(40,2.5,true);return out;};return out;};}return firstText(out,value);};
 f.api.writeAdjustment(input,f.stream);assert.deepEqual(f.events.filter(e=>e[0]==='int').map(e=>e[1]),[1,2,3]);assert.deepEqual(f.events.find(e=>e[0]==='double'),['double',2.5]);assert.equal(lines,2);
});
test('double words are captured before their separator callback and active slot zero is passed as native null category',()=>{
 const f=fixture(),input=f.allocate(432),data=new DataView(input.buffer,input.byteOffset,input.length);input[0]=1;data.setFloat64(16,3.5,true);let spaces=0;
 f.world.writeNativeLnzText=(out,value)=>{f.events.push(['text',value]);if(value===' '&&++spaces===4)data.setFloat64(16,9,true);return out;};f.api.writeAdjustment(input,f.stream);
 assert.deepEqual(f.events[2],['text',null]);assert.deepEqual(f.events.find(e=>e[0]==='double'),['double',3.5]);
});
function row(f,storage,offset,id,file,resource){f.put(storage,offset+4,id);f.str(storage,offset+8,file);f.str(storage,offset+0x48,resource);}
test('flat and added clothing use exact strides, quotes and live byte strings',()=>{
 const f=fixture(),modifier=f.allocate(24),flat=f.allocate(0x220),added=f.allocate(0x128);f.heap.writePointer(modifier,0,flat);f.heap.writePointer(modifier,12,added);f.put(modifier,4,2);f.put(modifier,16,1);row(f,flat,0,1,'one.clo','A');row(f,flat,0x110,8,'two.clo','B');row(f,added,0,17,'three.clo','C');
 f.api.writeClothing(modifier,f.stream);let text='';for(const[k,v]of f.events)text+=k==='endl'?'\n':k==='byte'?String.fromCharCode(v):decode(v);
 assert.equal(text,'[Flat Clothing]\nShirt "one.clo" "A"\nHat "two.clo" "B"\n[Add Clothing]\nPant_Long "three.clo" "C"\n');assert.equal(f.api.clothingId(f.heap.bytes(flat,0x114)),8);
});
test('clothing reloads vector after category output and captures both string pointers before quote callbacks',()=>{
 const f=fixture(),m=f.allocate(24),old=f.allocate(0x110),next=f.allocate(0x110),last=f.allocate(0x110);f.heap.writePointer(m,0,old);f.put(m,4,1);row(f,old,0,1,'old','old-resource');row(f,next,0,8,'next','next-resource');row(f,last,0,9,'last','last-resource');
 f.world.writeNativeLnzText=(out,value)=>{f.events.push(['text',decode(value)]);if(value==='Shirt')f.heap.writePointer(m,0,next);if(value===' "'){f.heap.writePointer(m,0,last);f.str(next,0x48,'live-resource');}return out;};f.api.writeClothing(m,f.stream);
 assert.deepEqual(f.events.filter(e=>e[0]==='text').map(e=>e[1]),['[Flat Clothing]','Shirt',' "','next','" "','live-resource']);
});
test('clothing reloads count after heading and does not own cleanup on an output exception',()=>{
 const f=fixture(),m=f.allocate(24);f.put(m,4,1);f.world.endNativeLnzLine=out=>{f.put(m,4,0);return out;};f.api.writeClothing(m,f.stream);assert.deepEqual(f.events,[['text','[Flat Clothing]']]);
 const error={nativeCode:7},before=f.heap.diagnostics();f.world.writeNativeLnzText=()=>{throw error;};assert.throws(()=>f.api.writeAdjustment(f.allocate(432),f.stream),e=>e===error);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.heap.diagnostics().heapAllocations,before.heapAllocations+1);
});

test('clothing reuses its incoming argument counter while retaining the stream and physical row offset',()=>{
 const f=fixture(),m=f.allocate(24),rows=f.allocate(0x330);f.heap.writePointer(m,0,rows);f.put(m,4,3);for(let i=0;i<3;i++)row(f,rows,i*0x110,i+1,'row'+i,'resource');let lines=0;
 f.world.endNativeLnzLine=out=>{assert.equal(out,f.stream);if(++lines===2)f.put(f.scratch[0],0,1);return out;};f.api.writeClothing(m,f.stream);
 assert.equal(lines,3);assert.deepEqual(f.events.filter(e=>['Shirt','Pant','Sock_FrontL'].includes(e[1])).map(e=>e[1]),['Shirt','Pant']);assert.equal(new DataView(f.scratch[0].buffer).getInt32(0,true),3);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('adjustment reloads its incoming stream after the header and retires the argument on native failure',()=>{
 const f=fixture(),input=f.allocate(432),replacement={};input[24]=1;const seen=[];f.world.writeNativeLnzText=(out,value)=>{seen.push([out,value]);return out;};let lines=0;
 f.world.endNativeLnzLine=out=>{if(++lines===1)f.heap.writePointer(f.scratch[0],0,replacement);return out;};f.api.writeAdjustment(input,f.stream);assert.equal(seen[0][0],f.stream);assert.ok(seen.slice(1).every(([out])=>out===replacement));assert.equal(f.heap.stackDiagnostics().frames,0);
 const error={nativeCode:11};f.world.writeNativeLnzText=()=>{throw error;};assert.throws(()=>f.api.writeAdjustment(input,f.stream),e=>e===error);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('actual owned text stream roundtrips active adjustment rows through the native parser',()=>{
 const f=fixture();for(const name of ['writeNativeLnzText','writeNativeLnzInt32','writeNativeLnzDouble','writeNativeLnzByte','endNativeLnzLine'])delete f.world[name];
 const platform=createNativeLnzSaveStreamPlatform(f.world);Object.assign(f.world,platform.hostServices);const original=f.allocate(432),loaded=f.allocate(432).fill(0xa5),originalView=new DataView(original.buffer,original.byteOffset,432),expected=[[1,[-1,0,7],1.25],[17,[2147483647,-2147483648,9],-0.5]];
 for(const[id,xyz,scale]of expected){original[id*24]=1;xyz.forEach((n,i)=>originalView.setInt32(id*24+4+i*4,n,true));originalView.setFloat64(id*24+16,scale,true);}
 const baseline=f.heap.diagnostics(),stream=f.allocate(0x58);platform.construct(stream,1);f.world.setNativeLnzOutputStreamBuffer(platform.getBuffer(stream),0,0x1400);f.api.writeAdjustment(original,stream);f.world.putNativeLnzOutputStream(stream,0);const output=decode(platform.text(stream));
 assert.equal(output,'[Adjust Clothing]\nShirt -1 0 7 1.25\nPant_Long 2147483647 -2147483648 9 -0.5\n');const lines=output.trimEnd().split('\n').slice(1).map(line=>Uint8Array.from(line+'\0',c=>c.charCodeAt(0)));f.world.getNativeLnzParserLocale=()=> 'C';
 createNativeLnzClothingLoading(f.world,{nextLine:()=>lines.shift()??null}).constructAdjustment(createNativeLnzAdjustmentStorage(loaded),{});const v=new DataView(loaded.buffer,loaded.byteOffset,432);
 for(const[id,xyz,scale]of expected){assert.equal(v.getUint8(id*24),1);assert.deepEqual([4,8,12].map(o=>v.getInt32(id*24+o,true)),xyz);assert.equal(v.getFloat64(id*24+16,true),scale);}
 for(let id=0;id<18;id++)assert.deepEqual([...loaded.subarray(id*24+1,id*24+4)],[0xa5,0xa5,0xa5]);
 platform.freeze(platform.getBuffer(stream),0);platform.destroy(stream,1);assert.deepEqual(f.heap.diagnostics(),baseline);assert.equal(f.heap.stackDiagnostics().frames,0);
});
