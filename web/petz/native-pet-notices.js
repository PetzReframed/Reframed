import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeApplicationNotice} from './native-application-notice.js';
// Shared PetSprite notice imports: live BYTE6587d0, vector6587e0 and
// PostMessageA. Callers own the original20-byte automatic row and its padding.
export function createNativePetNotices(world){
 let applicationNotice;
 const call=(name,...args)=>{const fn=world[name];if(typeof fn!=='function')throw Error(`Native pet notices require ${name}.`);const result=fn.call(world,...args);if(result?.then)throw Error(`Native pet notices require synchronous ${name}.`);return result;};
 function queued(){const value=world.global6587d0;if(typeof value==='boolean')return value;if(!Number.isInteger(value))throw Error('Native pet notices require live global6587d0.');return(value&255)!==0;}
 function queue(_actor,row){return (applicationNotice??=createNativeApplicationNotice(world)).queue(world.global6587e0,row);}
 function post(_actor,hwnd,message,wparam,lparam){return call('postMessageA',hwnd,message,wparam,lparam);}
 return{hostServices:{isPetUpdateNoticeQueued:queued,queuePetUpdateNotice:queue,postPetUpdateMessage:post}};
}

export function createNativePetNoticeFrame(actor,world,name,size){
 const heap=nativeRuntimeMemoryFor(actor);if(!heap)return null;
 const provider=world[name];if(typeof provider!=='function')throw Error(`Native pet notices require ${name}.`);const bytes=provider.call(world,actor,size);if(!(bytes instanceof Uint8Array)||bytes.length!==size)throw Error(`Native pet notices require ${size} automatic bytes.`);
 const raw=heap.registerStackStorage(bytes);let views;
 return{heap,raw,get views(){return views??=createNativeHeapRecordViews(heap,raw);},release:()=>heap.releaseStackStorage(raw)};
}
