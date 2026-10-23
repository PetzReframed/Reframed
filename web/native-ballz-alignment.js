import { nativeBallzDwords } from './native-ballz-storage.js';
import { createNativeRawFrameCache } from './native-raw-frame-cache.js';
import { createNativeRawFrameRelease } from './native-raw-frame-release.js';

// XBallzData::GetAlignment452750..4528cd (381bytes), SHA256:
//358c18ed5109db58f78d339321d48cd36da24a5e19a65e1a0dcf5b25a660c63b.
//PopScript485173
// passes the captured actor+3080 Ballz directly (no +c receiver adjustment).
// Same synchronous actor-first raw-frame host as cache/release: getRawFrameNode,
// lockRawFrameMemory, unlockRawFrameMemory, getRawFrameErrorState. Optional
// acquireRawFrame/releaseRawFrame override the actual cache/release bodies.
// Inline local release is deliberately not replaced by a second ring traversal.
// No finally: native acquisition/release failures preserve all completed effects.
export function createNativeBallzAlignment(world) {
  const fail = message => { throw new Error(`Native Ballz alignment requires ${message}.`); };
  const signed = value => {
    if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail('signed DWORD');
    return value;
  };
  const record = value => { if (!value || typeof value !== 'object') fail('live record');return value; };
  function getFrameUpdateAlignment(actor, receiver, frame) {
    signed(frame);
    const call=(name,...args)=>{
      if(typeof world?.[name]!=='function')fail(name);
      const result=world[name](actor,...args);
      if(result?.then)fail(`synchronous ${name}`);
      return result;
    };
    const node=pointer=>record(call('getRawFrameNode',pointer));
    const cell=(values,index)=>{
      if((!Array.isArray(values)&&!ArrayBuffer.isView(values))||index<0||index>=values.length)fail('indexed native vector');
      return values[index];
    };
    const missing=()=>{
      const state=record(call('getRawFrameErrorState'));
      state.parameter=String(frame);state.code=0x24;
      const error=new Error(`Native Ballz alignment: frame ${frame} was not found (0x24).`);
      error.nativeCode=state.code;error.code=state.code;error.parameter=state.parameter;
      throw error;
    };
    let cursor=receiver,steps=0;
    // Owner delegation repeats the same body and range check at the new root.
    for(;;){
      if(++steps>65536)fail('bounded frame ring');
      const current=node(cursor),first=signed(current.field158);
      if(frame>=first&&frame<((signed(current.field154)+first)|0)){
        if(cursor!==receiver){receiver=cursor;continue;}
        break;
      }
      cursor=current.field4;
      if(cursor===receiver)missing();
    }
    let current=node(receiver);
    const first=signed(current.field158),headings=nativeBallzDwords(current.field144);
    if(signed(cell(headings,(frame-first)|0))===9998){
      if(world?.acquireRawFrame===undefined)createNativeRawFrameCache(actor,world).acquire(receiver,frame);
      else call('acquireRawFrame',receiver,frame);
      cursor=receiver;
      for(;;){
        if(++steps>65536)fail('bounded release frame ring');
        current=node(cursor);
        const start=signed(current.field158);
        if(frame>=start&&frame<((signed(current.field154)+start)|0))break;
        cursor=current.field4;
        if(cursor===receiver)missing();
      }
      if(cursor!==receiver){
        if(world?.releaseRawFrame===undefined)createNativeRawFrameRelease(actor,world).release(cursor,frame);
        else call('releaseRawFrame',cursor,frame);
      }else{
        const start=signed(current.field158),headerMemory=current.field164;
        const localIndex=(frame-start)|0;
        const header=record(call('lockRawFrameMemory',headerMemory,false,false));
        const groupIndex=signed(cell(nativeBallzDwords(current.field138),localIndex));
        const group=cell(header.field496,groupIndex);
        call('unlockRawFrameMemory',group);
        call('unlockRawFrameMemory',current.field164);
      }
    }
    current=node(receiver);
    const finalFirst=signed(current.field158),finalHeadings=nativeBallzDwords(current.field144);
    const heading=signed(cell(finalHeadings,(frame-finalFirst)|0));
    return heading===9999?0:heading;
  }
  return Object.freeze({getFrameUpdateAlignment,hostServices:Object.freeze({getFrameUpdateAlignment})});
}
