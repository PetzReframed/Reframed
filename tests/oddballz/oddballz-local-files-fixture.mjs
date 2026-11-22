// Synthetic files and small helpers for the tests of Oddballz's Local Files (tests/oddballz/oddballz-local-files*.test.mjs,
// tests/shared/browser-local-files-store-core.test.mjs). Nothing here is taken from the game or from a player.
import {createBrowserPictureKeeper} from '../../web/shared/browser-picture-keep.js';
import {ODDBALLZ_DATABASE} from '../../web/oddballz/storage.js';
// A PCM WAVE file whose samples are all `level`. Without list and pad it is the file the cleaner writes (a 44-byte
// header, then the samples). list: an INFO chunk before fmt, as editors write; pad: one byte after the samples.
export function pcmWave({rate=8000,bits=16,channels=1,frames=4000,level=0,list=false,pad=false}={}){
 const align=channels*bits/8,length=frames*align,out=new Uint8Array(44+(list?12:0)+length+(pad?1:0)),d=new DataView(out.buffer);let at=12;
 const text=(offset,value)=>{for(let i=0;i<4;i++)out[offset+i]=value.charCodeAt(i);};
 text(0,'RIFF');d.setUint32(4,out.length-8,true);text(8,'WAVE');
 if(list){text(at,'LIST');d.setUint32(at+4,4,true);text(at+8,'INFO');at+=12;}
 text(at,'fmt ');d.setUint32(at+4,16,true);d.setUint16(at+8,1,true);d.setUint16(at+10,channels,true);d.setUint32(at+12,rate,true);d.setUint32(at+16,rate*align,true);d.setUint16(at+20,align,true);d.setUint16(at+22,bits,true);at+=24;
 text(at,'data');d.setUint32(at+4,length,true);at+=8;
 for(let i=0;i<frames*channels;i++){if(bits===8)out[at+i]=128+level;else d.setInt16(at+i*2,level,true);}
 return out;
}
// The codec service on the test's own thread (no worker, no shared locks).
export const testKeeper=()=>createBrowserPictureKeeper({Worker:null,locks:null,slots:1,quiet:0});
export const sha256=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
export const localFileCode=(code,detail)=>error=>error?.name==='LocalFileError'&&error.code===code&&(detail===undefined||error.detail===detail);
// The game's own database as a build before the Local Files store left it: the row 'pop-box/imports' with these
// songs (a Map of '\songs\<name>' to a Blob), and the songs left out, when given.
export async function seedOldPopBoxSongs(indexedDB,files,excluded=null){
 const db=await new Promise((resolve,reject)=>{
  const request=indexedDB.open(ODDBALLZ_DATABASE,1);
  request.onupgradeneeded=()=>request.result.createObjectStore('records',{keyPath:'id'});
  request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
 });
 const tx=db.transaction('records','readwrite'),store=tx.objectStore('records');
 store.put({id:'pop-box/imports',files});
 if(excluded)store.put({id:'pop-box/excluded',names:excluded});
 await new Promise(resolve=>{tx.oncomplete=resolve;});
 db.close();
}
