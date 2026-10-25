// ErrorMessage401380 ->401000. A yielded MessageBox preserves the original
// continuation across browser user input; it is never a synchronous fake result.
const initialized=new WeakSet(),nil=x=>x===null||x===0;
export function initializeNativeErrorMessageGlobals(world,heap){
 if(initialized.has(world))return;
 for(const name of ['global6444a8','global6448a8']){if(world[name]!==undefined)throw Error('Native error buffers already owned.');world[name]=heap.registerStaticStorage(new Uint8Array(1024));}
 for(const name of ['global6696c0','global6696c4','global6587d0','global6587ec','global6587ed'])if(world[name]===undefined)world[name]=0;
 initialized.add(world);
}
export function createNativeErrorMessage(world){
 const fail=n=>{throw Error(`Native error message requires ${n}.`);};
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...args);if(r?.then)fail(`synchronous ${n}`);return r;};
 const global=n=>{if(world[n]===undefined)fail(n);return world[n];},shell=()=>call('getShlGlobals'),ssv=()=>call('getNativeShellGlobalStorage').global668a84,app=()=>call('getNativeApplicationGlobals');
 const text=bytes=>{if(!(bytes instanceof Uint8Array))fail('ANSI bytes');const end=bytes.indexOf(0);if(end<0)fail('terminated ANSI bytes');return String.fromCharCode(...bytes.subarray(0,end));};
 const put=(bytes,s)=>{if(s.length>=bytes.length)fail('native automatic buffer bounds');for(let i=0;i<s.length;i++)bytes[i]=s.charCodeAt(i);bytes[s.length]=0;};
 function format(s,first,second){let index=0;return s.replace(/%(%|s|.)/g,(_m,code)=>{if(code==='%')return '%';if(code!=='s'||index>1)fail('recovered two-string printf format');return index++===0?first:second;});}
 function* message(titleId,prefixId,flags,clear){
  const heap=call('getNativeRuntimeMemory'),bytes=call('getNativeErrorMessageStackBytes',0xb00);
  if(!(bytes instanceof Uint8Array)||bytes.length!==0xb00)fail('0xb00 automatic bytes');
  const raw=heap.registerStackStorage(bytes);
  if(nil(shell())||!nil(shell())&&(Number(shell().flag2b)&255)||!nil(ssv())&&(Number(ssv().flag10)&255)){heap.releaseStackStorage(raw);return -1;}
  const title=heap.bytes(raw,0,0x100),detail=heap.bytes(raw,0x100,0x200),prefix=heap.bytes(raw,0x300,0x400),formatted=heap.bytes(raw,0x700,0x400);
  const firstModule=shell().field518,load=world.loadStringA;
  if(typeof load!=='function')fail('loadStringA');
  const loadString=(...args)=>{const r=load.call(world,...args);if(r?.then)fail('synchronous LoadStringA');return r;};
  loadString(firstModule,titleId,title,256);
  loadString(shell().field518,prefixId,prefix,1024);
  const errorId=(global('global6696c0')+0x15df)|0;loadString(shell().field518,errorId,detail,512);
  put(formatted,format(text(detail),text(global('global6444a8')),text(global('global6448a8'))));
  // strcat writes into the remaining automatic backing, not a new string owner.
  put(heap.bytes(raw,0x300),text(prefix)+text(formatted));
  {const s=shell();s.field550=(s.field550+1)|0;}
  world.global6587ec=0;world.global6587ed=0;
  if(!nil(app())){const a=app();a.field34=(a.field34+1)|0;}
  const result=yield Object.freeze({kind:'message-box',parent:null,title:title.slice(),message:heap.bytes(raw,0x300).slice(0,heap.bytes(raw,0x300).indexOf(0)+1),flags:(flags|0x2000)>>>0});
  if(!Number.isInteger(result))fail('MessageBox integer result');
  {const s=shell();s.field550=(s.field550-1)|0;}
  if(Number(clear)&255){const old=world.global6696c0;world.global6696c0=0;world.global6696c4=old;}
  heap.releaseStackStorage(raw);return result;
 }
 function* show(error,parameter,titleId,prefixId,flags,clear){
  world.global6696c0=error;
  const value=text(parameter);if(value.length>=0x3ff)fail('bounded parameter before original490050 overflow branch');
  put(global('global6444a8'),value);const deferred=Number(global('global6587d0'))&255;global('global6448a8')[0]=0;
  if(deferred){
   world.global658638=prefixId;world.global65863c=titleId;world.global65864c=(flags>>>0)===0x84a50000?0:flags;
   call('queueNativeApplicationError406280',global('global6587e0'),{field0:6});world.global658688=world.global6696c0;return -2;
  }
  return yield* message(titleId,prefixId,(flags>>>0)===0x84a50000?0x10:flags,clear);
 }
 // Complete4011c0..4011da: use the existing error and both parameter buffers.
 function* shutdown(){return yield* message(0x157c,0x157d,0x40010,1);}
 return{show,message,shutdown};
}
