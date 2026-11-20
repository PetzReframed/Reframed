import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeLnzStorage} from '../../web/petz/native-lnz-storage.js';
import {createNativeLnzMaterializedWriting} from '../../web/petz/native-lnz-materialized-writing.js';
import {createNativeLnzSaveStreamPlatform} from '../../web/petz/native-lnz-save-stream-platform.js';
import {nativeLnzFurAllocationView} from '../../web/petz/native-lnz-fur-storage.js';
import {createNativeLnzClothingConstruction,nativeLnzClothingAllocationView} from '../../web/petz/native-lnz-clothing-construction.js';
import {createNativeLnzClothingAttachment} from '../../web/petz/native-lnz-clothing-attachment.js';
// Selected component composition, not an original-pet/save acceptance test.
// Only geometry invalidation notification is observed at its host boundary;
// all writer, stream, typed clothing, allocation and ownership bodies are real.
function fixture(){
 const h=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),initial=h.diagnostics(),world={...h.hostServices},alloc=n=>world.allocateNativePetConstruction(n),changes=[];
 for(const name of ['MaterializedWriting','MaterializedMetadata','MaterializedSections','ClothingWriting','FurWriting'])world['getNativeLnz'+name+'StackBytes']=n=>new Uint8Array(n).fill(0xa5);
 world.clothesAddBallzChanged=(actor,node)=>{assert.equal(actor,null);changes.push(node);};
 const lnzRaw=alloc(0x1e274),lnz=createNativeLnzStorage(h,lnzRaw);lnz.field8=1;lnz.field10=0;lnz.field14=99;lnz.field18=1;
 new Int32Array(lnzRaw.buffer,lnzRaw.byteOffset+0x874,10).fill(-1);
 const adjust=alloc(432);adjust[24]=1;const a=new DataView(adjust.buffer,adjust.byteOffset,432);a.setInt32(28,-2,true);a.setInt32(32,3,true);a.setInt32(36,4,true);a.setFloat64(40,1.25,true);lnz.field3210=adjust;
 const furRaw=alloc(0xb0),fur=nativeLnzFurAllocationView(furRaw,'fur');fur.field0=lnz;fur.field4.fill(-1);fur.field4[0]=12;fur.field2c.fill(-1);lnz.field3214=fur;
 const container=nativeLnzClothingAllocationView(alloc(0x218)),construction=createNativeLnzClothingConstruction(world);lnz.field3218=container;
 const row=construction.appendVector(container,0,'flat');row.field4=1;h.bytes(row,8,9).set(new TextEncoder().encode('coat.clo\0'));h.bytes(row,0x48,7).set(new TextEncoder().encode('coatDB\0'));
 const part=construction.appendVector(row,0xe0,'part');Object.assign(part,{field0:0,field4:20,field8:21,fieldc:22,field10:23,field14:24,field18:5,field1c:-1,field20:-1});
 for(const name of ['fieldd7d4','fielddfd4','fielde7d4','field1ca70','fieldefd4','field1d270','fieldf7d4'])lnz[name][0]=100;
 const node={field184:lnz};node.fieldc=node;const attachment=createNativeLnzClothingAttachment(null,world);attachment.attach(container,node,1);assert.equal(lnz.field1d270[0],105);
 const platform=createNativeLnzSaveStreamPlatform(world);Object.assign(world,platform.hostServices);const stream=alloc(0x58);platform.construct(stream,1);world.setNativeLnzOutputStreamBuffer(platform.getBuffer(stream),0,0x1400);
 const writer=createNativeLnzMaterializedWriting(world),write=()=>writer.write(lnz,stream),text=()=>{world.putNativeLnzOutputStream(stream,0);const bytes=platform.text(stream),end=bytes.indexOf(0);return new TextDecoder().decode(bytes.subarray(0,end));};
 function cleanup(){if(row.fieldc8!==null)attachment.detach(container);platform.freeze(platform.getBuffer(stream),0);platform.destroy(stream,1);construction.destroy(container,1);world.freeNativePetConstruction(furRaw);world.freeNativePetConstruction(adjust);world.freeNativePetConstruction(lnzRaw);assert.deepEqual(h.diagnostics(),initial);assert.equal(h.stackDiagnostics().frames,0);}
 return{h,world,lnz,lnzRaw,adjust,furRaw,container,row,node,changes,write,text,cleanup};
}
test('materialized tail writes actual adjustment, fur and clothing, then restores typed attachment geometry',()=>{
 const f=fixture(),before=f.lnzRaw.slice(),adjust=f.adjust.slice(),fur=f.furRaw.slice();f.write();const text=f.text();
 assert.ok(text.endsWith('[Adjust Clothing]\nShirt -2 3 4 1.25\n[Fur Color Areas]\n1 12\n[Flat Clothing]\nShirt "coat.clo" "coatDB"\n'),text);
 assert.ok(text.includes('[Ballz Info]\n100 100 0 100 100 100 100 0\n'),text);
 assert.equal(f.row.fieldc8,f.node);assert.equal(f.lnz.field1d270[0],105);assert.equal(f.container.field18[0],1);assert.deepEqual(f.changes,[f.node,f.node]);assert.deepEqual(f.lnzRaw,before);assert.deepEqual(f.adjust,adjust);assert.deepEqual(f.furRaw,fur);assert.equal(f.h.stackDiagnostics().frames,0);f.cleanup();
});
test('native fur output failure keeps the real detached prefix without reattachment or owner loss',()=>{
 const f=fixture(),error=Object.assign(Error('selected output failure'),{nativeCode:7}),write=f.world.writeNativeLnzOutputStream;f.world.writeNativeLnzOutputStream=(stream,bytes,count)=>{if(new TextDecoder().decode(bytes.subarray(0,count))==='[Fur Color Areas]')throw error;return write(stream,bytes,count);};
 assert.throws(f.write,e=>e===error);assert.equal(f.row.fieldc8,null);assert.equal(f.row.fieldcc,-1);assert.equal(f.lnz.field1d270[0],100);assert.equal(f.container.field18[0],0);assert.deepEqual(f.changes,[f.node]);assert.equal(f.lnz.field14,99);assert.equal(f.h.stackDiagnostics().frames,0);assert.ok(f.text().endsWith('[Adjust Clothing]\nShirt -2 3 4 1.25\n'));f.cleanup();
});
