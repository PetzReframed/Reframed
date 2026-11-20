import {openBrowserNativePetStorage} from '/petz/browser-native-pet-storage.js';
self.onmessage=async({data})=>{
 let storage;
 try{storage=await openBrowserNativePetStorage({name:data.name});postMessage({phase:'ready',locks:typeof navigator.locks?.request==='function'});
 const before=await storage.loadFiles();
 let written=null;if(data.write)written=await storage.commit({name:before[0].name,bytes:new Uint8Array(data.write),stat:before[0].stat,expectedId:before[0].id});
 postMessage({phase:'done',before:before.map(x=>({id:x.id,bytes:Array.from(x.bytes)})),written,diagnostics:storage.diagnostics()});
 }catch(error){postMessage({phase:'error',error:String(error?.stack??error)});}finally{storage?.close();}
};
