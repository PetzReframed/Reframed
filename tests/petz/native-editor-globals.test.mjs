import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeEditorGlobals} from '../../web/petz/native-editor-globals.js';
const module={container:'Area/Editor.env',sha256:'7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'};
const memory=()=>createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
test('Editor static views preserve original data and live relocated pointers across API instances',()=>{
 const heap=memory(),first=createNativeEditorGlobals(heap,module),second=createNativeEditorGlobals(heap,module);
 assert.equal(first,second);const initial=first.readPointer(0x24154);assert.equal(Buffer.from(initial).toString(),'Playscene Editor Advanced\0');assert.equal(first.bytes(0x24ed4,1)[0],0);assert.equal(first.readPointer(0x24f44),null);
 assert.equal(Buffer.from(first.readPointer(0x2416c)).toString(),'Playscene State\0');const stateName=heap.registerStaticStorage(Buffer.from('Changed state\0'));heap.writePointer(first.bytes(0x2416c,4),0,stateName);assert.equal(second.readPointer(0x2416c),stateName);
 const changed=heap.registerStaticStorage(Buffer.from('Changed option\0'));heap.writePointer(first.bytes(0x24154,4),0,changed);assert.equal(second.hostServices.readNativeEditorModulePointer(module,0x24154),changed);
 const film=heap.hostServices.allocateNativePetConstruction(0x150);heap.writePointer(first.bytes(0x24f44,4),0,film);assert.equal(second.readPointer(0x24f44),film);first.bytes(0x24ed4,1)[0]=9;assert.equal(second.bytes(0x24ed4,1)[0],9);
 assert.equal(first.readPointer(0x24ed8),null);heap.writePointer(first.bytes(0x24ed8,4),0,film);assert.equal(second.readPointer(0x24ed8),film);heap.writePointer(first.bytes(0x24ed8,4),0,null);assert.equal(first.readPointer(0x24ed8),null);
 assert.throws(()=>first.hostServices.getNativeEditorModuleStaticBytes({...module},0x24ed4,1),/canonical module/);assert.throws(()=>first.bytes(0x24ed4,2),/recovered data/);
});
test('same verified module in another runtime receives independent original static memory',()=>{
 const first=createNativeEditorGlobals(memory(),module),second=createNativeEditorGlobals(memory(),module);first.bytes(0x24ed4,1)[0]=8;assert.equal(second.bytes(0x24ed4,1)[0],0);
 assert.throws(()=>createNativeEditorGlobals(memory(),{...module,sha256:'changed'}),/verified original module/);
});
// Area_Editor::PlayFootstep 1000ee80 copies the six footprint letters "\0CDSW\0" from 24d54.
// A pet walking in the Editor stopped the game (soak 2026-11-02): the bytes were not recovered.
test('Editor footprint letters 24d54 are the original module data',async()=>{
 const g=createNativeEditorGlobals(memory(),module);assert.deepEqual([...g.hostServices.getNativeEditorModuleStaticBytes(module,0x24d54,6)],[0,0x43,0x44,0x53,0x57,0]);
 const {readFileSync,existsSync}=await import('node:fs'),file=(process.env.PETZ_GAME_DIR??'D:/Others/Petz 5')+'/Resource/Area/Editor.env';
 if(existsSync(file)){const b=readFileSync(file),pe=b.readUInt32LE(0x3c),n=b.readUInt16LE(pe+6),opt=b.readUInt16LE(pe+20);
  for(let i=0;i<n;i++){const s=pe+24+opt+i*40,va=b.readUInt32LE(s+12),size=b.readUInt32LE(s+16),raw=b.readUInt32LE(s+20);if(0x24d54>=va&&0x24d5a<=va+size)assert.deepEqual([...b.subarray(raw+0x24d54-va,raw+0x24d5a-va)],[0,0x43,0x44,0x53,0x57,0]);}}
});
