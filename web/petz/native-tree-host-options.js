import{nativeRuntimeMemoryFor}from'../shared/native-runtime-memory.js';
import{createNativeOptionStorage}from'./native-option-storage.js';
import{createNativeOptionWriting}from'./native-option-writing.js';
import{createNativeCaseOptions}from'./native-case-options.js';
const MAX=64*1024*1024,fail=x=>{throw Error('Tree sidecar '+x);};
const text=b=>{const end=b.indexOf(0);if(end<0)fail('terminated ANSI bytes');return String.fromCharCode(...b.subarray(0,end));};
function validateKey(key){if(typeof key!=='string'||!key.length||key.length+5>=256||[...key].some(c=>c.charCodeAt(0)===0||c.charCodeAt(0)>255))fail('key bound/ANSI');}
export const treeHostKey=name=>{if(typeof name!=='string')fail('Host name');const key=`Host ${name}'s Reframed Tree State v1`;validateKey(key);return key;};
export const claimsKey='Reframed Tree Legacy Claims v1';
function metadata(world,key){
 if(typeof key!=='string'||key.length>=256||[...key].some(c=>c.charCodeAt(0)===0||c.charCodeAt(0)>255))fail('key bound/ANSI');const heap=nativeRuntimeMemoryFor(world.global6658d0),path=text(heap.bytes(world.global6658d0,0x2000)),h={field0:null};
 const status=world.regOpenKeyExA(0x80000002,path,0,0x20019,h);if(status===2)return null;if(status!==0)fail('open status '+status);
 try{const count=new Uint32Array(1),type=new Uint32Array(1),r=world.regQueryValueExA(h.field0,key,null,type,null,count);if(r===2)return null;if(r!==0)fail('query status '+r);return{size:count[0],type:type[0]};}finally{world.regCloseKey(h.field0);}
}
function readData(world,key,n,data=metadata(world,key)){
 if(n<1||n>MAX||data===null)fail('payload length/data');const read=createNativeOptionStorage(world).read,out=new Uint8Array(n);
 if(n<=2048){if(data.size!==n||data.type!==3)fail('inline payload length/type');if(!read(world.global6658d0,key,out,n,3,0))fail('payload read');return out;}
 if(data.type!==1||data.size<2||data.size>260)fail('file payload metadata');const name=new Uint8Array(data.size);if(!read(world.global6658d0,key,name,name.length,1,0)||name.at(-1)!==0||name.indexOf(0)!==name.length-1)fail('file payload name');
 const file=world.fopen(text(name),'rb');if(file===null||file===0)fail('file payload open');let okay=false,closed;
 try{okay=world.fread(out,1,n,file)===n&&world.fgetc(file)===-1;}finally{closed=world.fclose(file);}
 if(!okay||closed!==0)fail('file payload length/read');return out;
}
// Publication is atomic only inside the caller's checkpoint-journal transaction.
export function readBlob(world,key){
 validateKey(key);
 const length=metadata(world,key+' Size'),data=metadata(world,key);if(length===null){if(data!==null)fail('orphan payload');return null;}
 if(length.size!==4||length.type!==3||data===null)fail('length/header mismatch');const b=new Uint8Array(4),read=createNativeOptionStorage(world).read;if(!read(world.global6658d0,key+' Size',b,4,3,0))fail('length read');
 return readData(world,key,new DataView(b.buffer).getUint32(0,true),data);
}
export function writeBlob(world,key,bytes){
 validateKey(key);if(!(bytes instanceof Uint8Array)||bytes.length<1||bytes.length>MAX)fail('write size');const b=new Uint8Array(4);new DataView(b.buffer).setUint32(0,bytes.length,true);const write=createNativeOptionWriting(world).write;
 write(world.global6658d0,key,bytes,bytes.length,3);
 const payload=readData(world,key,bytes.length);if(!payload.every((value,i)=>value===bytes[i]))fail('payload write verification');
 write(world.global6658d0,key+' Size',b,4,3);
 const restored=readBlob(world,key);if(restored===null||restored.length!==bytes.length||!restored.every((value,i)=>value===bytes[i]))fail('write verification');
}
export function removeBlob(world,key){validateKey(key);const remove=createNativeCaseOptions(world).removeOption;remove(world.global6658d0,key);remove(world.global6658d0,key+' Size');if(readBlob(world,key)!==null)fail('remove verification');}

// Native HostSave does not report registry/file write failures. Do not bind a
// new sidecar or claim a legacy ordinal until the actual parent rows match.
export function verifyTreeHostRows(world,name,raw){
 if(!(raw instanceof Uint8Array)||raw.length%0x2b4||raw.length>MAX)fail('Host row bytes');
 const list=`Host ${name}'s ListSize`,rows=`Host ${name}'s AlpoInfo`;validateKey(list);validateKey(rows);
 const listMeta=metadata(world,list),rowMeta=metadata(world,rows);
 if(raw.length===0){if(listMeta!==null||rowMeta!==null)fail('empty Host rows remain');return;}
 const size=readData(world,list,4,listMeta);if(new DataView(size.buffer).getInt32(0,true)!==raw.length/0x2b4)fail('Host row count');
 const saved=readData(world,rows,raw.length,rowMeta);if(!saved.every((value,index)=>value===raw[index]))fail('Host row write verification');
}
