import {createNativeShellStartup} from '../../web/petz/native-shell-startup.js';
import {createBrowserOptionPlatform} from '../../web/petz/browser-option-platform.js';
import {createBrowserCrtTime} from '../../web/shared/browser-system-time.js';
import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
import {createNativeOptionWriting} from '../../web/petz/native-option-writing.js';
export function loadNativeSavedCatalogForLaunchFixture({world,heap,shell,petRegistry,launchDay,assert}){
 const records=new Map(),options=createBrowserOptionPlatform({namespace:'original-launch-day',storage:{getItem:k=>records.get(k)??null,setItem:(k,v)=>records.set(k,v)}});
 Object.assign(world,options.hostServices,createBrowserCrtTime(heap,{now:()=>launchDay.currentMilliseconds}).hostServices);
 world.global6658d0=createNativeOptionStorage(world).initialize(heap.registerStaticStorage(new Uint8Array(0x3000)));
 const previous=new Uint8Array(4);new DataView(previous.buffer).setInt32(0,Math.floor(launchDay.previousMilliseconds/1000),true);
 createNativeOptionWriting(world).write(world.global6658d0,'Time Last Launched',previous,4,3);
 world.nextUnixTime(heap.bytes(shell,0x35c,4));world.getNativePetRegistry=()=>petRegistry;
 const baseline=heap.stackDiagnostics(),cell=heap.registerStackStorage(new Uint8Array(4));
 try{createNativeShellStartup(world).loadAdoptedPetsForLaunch(shell,cell);}finally{heap.releaseStackStorage(cell);}
 assert.deepEqual(heap.stackDiagnostics(),baseline);assert.equal(options.diagnostics().openKeys,0);
 const saved=new Uint8Array(4);assert.equal(createNativeOptionStorage(world).read(world.global6658d0,'Time Last Launched',saved,4,3,1),true);
 assert.equal(new DataView(saved.buffer).getInt32(0,true),Math.floor(launchDay.currentMilliseconds/1000));
}
