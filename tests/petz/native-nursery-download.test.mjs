import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {nativeLoadInfoStorage} from '../../web/petz/native-breed-load-info.js';
import {createBorrowedNativeResourceLibrary} from '../../web/petz/native-resource-library.js';
import {createNativeNurseryInitialization} from '../../web/petz/native-nursery-initialization.js';
import {nativeNurseryTables,NATIVE_NURSERY_MODULE_SHA256} from '../../web/petz/native-nursery-construction.js';
import {isNativeDownloadAreaBannerTable,isNativeDownloadAreaDownloadTable} from '../../web/petz/native-download-area-construction.js';

// Resource consumers and host registration are observed boundaries here.
// Construction, both download initializers, region union, saved-list framing,
// ledge construction and captured-table selection use their real implementations.
test('Nursery primary export follows actual download initialization into its regions and two ledges',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),module={container:'Area/Nursery.env',sha256:NATIVE_NURSERY_MODULE_SHA256},events=[],world={...heap.hostServices,getScriptCallbackGlobals:()=>({field4fc:3}),getNativeAreaConstructionScratch:()=>new Uint8Array(52),getNativeDownloadAreaLoadingScratch:(_a,n)=>new Uint8Array(n),getNativeDownloadAreaInitializationScratch:(_a,n)=>new Uint8Array(n),getNativeNurseryInitializationStackBytes:(_a,n)=>new Uint8Array(n),getNativeRegionAddStackBytes:n=>new Uint8Array(n),getNativeHostLoadStackBytes:n=>new Uint8Array(n).fill(0xa5),global66a0c8:{field0:0,field4:0,field8:1024,fieldc:768}};
 const text=b=>new TextDecoder().decode(b.subarray(0,b.indexOf(0))),library=createBorrowedNativeResourceLibrary([module]);let area;
 Object.assign(world,{
  loadNativeDownloadAreaString(owner,id,bytes,capacity){assert.equal(owner,module);assert.equal(id,1002);events.push(['name',capacity]);bytes.set(new TextEncoder().encode('Nursery\0'));return 7;},
  loadNativeDownloadAreaSounds(owner,path){assert.equal(owner.execution.field0,nativeNurseryTables(module).download);events.push(text(path));},
  loadNativeDownloadAreaBanner(owner,member,table,path){assert.equal(table,nativeNurseryTables(module).banner);events.push(text(path));},
  constructNativeDownloadAreaSurfaceMap(raw,path,owner){assert.equal(owner,library);events.push(text(path));return raw;},
  registerNativeDownloadArea(owner){area=owner;events.push('registered');},
  initializeNativeDownloadAreaHost(owner){assert.equal(owner,area);owner.field668=world.allocateNativePetConstruction(0x2d8);events.push('host');},
  readNativeHostOption(_host,_key,cell){cell.field0=0;},
 });
 const info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));info.field308=0;const download=createNativeNurseryInitialization(world).getSprite(module,info,library),tables=nativeNurseryTables(module);
 assert.equal(download,area.fieldae8);assert.equal(download.field0,tables.download);assert.equal(area.field0,tables.root);assert.equal(area.fieldaec,library);assert.equal(isNativeDownloadAreaDownloadTable(download.field0),true);assert.equal(isNativeDownloadAreaBannerTable(area.fieldc18.field0),true);assert.equal(isNativeDownloadAreaDownloadTable({...download.field0}),false);
 assert.deepEqual(events,[['name',50],['name',256],'\\Art\\Sprites\\Area\\Nursery\\Sounds_Area_Nursery.txt','\\Art\\Sprites\\Area\\Nursery\\BEvent_Nursery.txt','\\Art\\Sprites\\Area\\Nursery\\Nursery.srf','registered','host']);
 assert.equal(text(heap.bytes(area,0x6aa)),'\\Art\\Sprites\\Area\\Nursery\\Nursery.bmp');assert.equal(text(heap.bytes(area,0x7ae)),'\\Art\\Sprites\\Area\\Nursery\\Nurseryn.bmp');
 for(const[offset,rect]of [[0xd0,[75,350,950,650]],[0x2a4,[507,367,553,426]]]){const pointer=heap.readPointer(area.field668,offset),row=heap.bytes(pointer,0,16);assert.deepEqual([...new Int32Array(row.buffer,row.byteOffset,4)],rect);}
 // Each stored +658 pointer resolves to its Ledge record (ctor flags +28 0, +29 1, rectangle at +c), not to the pending allocation's raw bytes.
 assert.equal(area.field65c,2);for(const[i,rect]of [[0,[710,299,840,304]],[1,[150,348,375,353]]]){const ledge=heap.readPointer(area.field658,i*4);assert.ok(!(ledge instanceof Uint8Array),'a ledge resolves to its record');assert.equal(heap.readPointer(ledge,0),tables.ledge);assert.equal(ledge.field0,tables.ledge);assert.equal(ledge.field4,ledge);assert.equal(ledge.field8,ledge);assert.deepEqual([ledge.flag28,ledge.flag29],[0,1]);assert.deepEqual([ledge.fieldc,ledge.field10,ledge.field14,ledge.field18],rect);}assert.equal(heap.stackDiagnostics().frames,0);
});
