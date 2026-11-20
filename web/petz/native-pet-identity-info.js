import { nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";
import { createNativeHeapRecordViews } from "./native-actor-storage.js";

// TextInfo4b9e10, CommentInfo4ba090, AncestryInfo4eedc0; string ownership
//4b9f70/4b9f80 and4ef1d0/4ef240/4ef2b0. No copy/stream/family adoption
// overload is implied. ANSI strings are owned byte allocations, never JS
// property strings on raw native objects. Host contract failures retain stores.
export const NATIVE_EMPTY_IDENTITY_TEXT = Uint8Array.of(0);
Object.defineProperty(NATIVE_EMPTY_IDENTITY_TEXT, "address", { value: 0x5b6428 });
const prepared = new WeakMap();
const fail = name => { throw new Error(`Native pet identity info requires ${name}.`); };
const nil = value => value === null || value === 0;
const record = value => { if (!value || typeof value !== "object" || Array.isArray(value)) fail("live receiver"); return value; };
const signed = value => { if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail("signed DWORD"); return value; };
function prepare(raw, kind) {
  record(raw);
  const heap = nativeRuntimeMemoryFor(raw);
  if (!heap) return raw;
  if (prepared.has(raw)) {
    if (prepared.get(raw) !== kind) fail("unchanging identity layout");
    heap.bytes(raw); return raw;
  }
  const size = kind === "ancestry" ? 0x34 : kind === "comment" ? 16 : 12;
  const {record: viewAt, pointers, embed, backing} = createNativeHeapRecordViews(heap, raw);
  const view = viewAt(0,size), names=[];
  for (let offset=0;offset<size;offset+=4) names.push(`field${offset.toString(16)}`);
  if (kind === "ancestry") {
    for (const offset of [0,4,8,12,16]) pointers.add(offset);
    embed(view,"field1c",backing.subarray(0x1c,0x2c));
    names.splice(names.indexOf("field30"),1);names.push("flag30","flag31");
  } else pointers.add(4);
  Object.defineProperty(raw,"backing",{configurable:true,value:backing});
  for (const name of names) Object.defineProperty(raw,name,{configurable:true,enumerable:true,
    get:()=>view[name],set:value=>{view[name]=value;}});
  prepared.set(raw,kind);return raw;
}
function bytes(value) {
  if (!(value instanceof Uint8Array)) fail("ANSI byte storage");
  const heap=nativeRuntimeMemoryFor(value);if(heap)heap.bytes(value);
  return value;
}
function sourceBytes(value) {
  if (typeof value !== "string") return bytes(value);
  const result=[];
  for (let i=0;i<value.length;i++) {
    const code=value.charCodeAt(i);if(code===0)break;
    if(code>255)fail("single-byte ANSI text");result.push(code);
  }
  return Uint8Array.from([...result,0]);
}
function length(source) {
  const input=bytes(source),end=input.indexOf(0);
  if(end<0)fail("NUL-terminated source");return end;
}
function copyCString(destination,source) {
  const count=length(source)+1;
  for(let offset=0;offset<count;) {
    const width=offset+4<=count?4:1;
    const input=bytes(source),output=bytes(destination);
    if(offset+width>input.length||offset+width>output.length)fail("bounded native string copy");
    const chunk=input.slice(offset,offset+width);output.set(chunk,offset);offset+=width;
  }
}
export function createNativePetIdentityInfo(world) {
  const call=(name,...args)=>{
    if(typeof world?.[name]!=="function")fail(name);
    const result=world[name](...args);
    if(result&&typeof result.then==="function")fail(`synchronous ${name}`);
    return result;
  };
  function constructText(raw) {
    raw=prepare(raw,"text");raw.field4=null;raw.field8=0;raw.field0=0x5b6430;return raw;
  }
  function constructComment(raw) {
    raw=prepare(raw,"comment");raw.field4=null;raw.field8=0;raw.field0=0x5b6430;
    raw.fieldc=signed(call("nextUnixTime",null));raw.field0=0x5b6440;return raw;
  }
  function constructAncestry(raw,sex=0,adopted=0) {
    raw=prepare(raw,"ancestry");
    for(const offset of [0,4,8,12,16])raw[`field${offset.toString(16)}`]=null;
    raw.field14=0;raw.field18=0;
    if(!(raw.field1c instanceof Uint8Array))fail("live16-byte GUID backing");
    const guid=new DataView(raw.field1c.buffer,raw.field1c.byteOffset,raw.field1c.byteLength);
    for(let offset=0;offset<16;offset+=4)guid.setUint32(offset,0,true);
    const lowByte=value=>{
      if(typeof value==="boolean")return Number(value);
      if(!Number.isInteger(value)||value < -0x80000000||value>0xffffffff)fail("byte argument");
      return value&255;
    };
    const adoptedByte=lowByte(adopted),sexByte=lowByte(sex);
    raw.field2c=1;raw.flag30=adoptedByte;raw.flag31=sexByte;return raw;
  }
  function getText(info) {
    const value=record(info).field4;if(value===undefined)fail("explicit text pointer");
    return nil(value)?NATIVE_EMPTY_IDENTITY_TEXT:value;
  }
  function replace(info,key,source) {
    record(info);const previous=info[key];if(previous===undefined)fail("explicit string pointer");
    if(!nil(previous)){call("freeNativePetConstruction",previous);info[key]=null;}
    info[key]=null;
    if(nil(source))return;
    const input=sourceBytes(source),size=length(input)+1;
    const output=call("allocateNativePetConstruction",size);info[key]=output;
    copyCString(output,input);
  }
  function adoptText(info,source,requested=-1) {
    record(info);const previous=info.field4;if(previous===undefined)fail("explicit text pointer");
    if(!nil(previous)){call("freeNativePetConstruction",previous);info.field4=null;}
    signed(requested);
    if(requested===0||nil(source)){info.field4=null;info.field8=0;return;}
    const input=sourceBytes(source);
    info.field8=requested>0?requested:length(input);
    const output=call("allocateNativePetConstruction",(info.field8+1)>>>0);info.field4=output;
    copyCString(output,input);
    const end=signed(info.field8),live=bytes(info.field4);
    if(end<0||end>=live.length)fail("text terminator backing");live[end]=0;
  }
  return {constructText,constructComment,constructAncestry,getText,adoptText,
    setAncestryName:(info,source)=>replace(info,"field8",source),
    setAncestryBreed:(info,source)=>replace(info,"fieldc",source),
    setAncestryAdopter:(info,source)=>replace(info,"field10",source)};
}
