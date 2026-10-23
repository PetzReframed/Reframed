// Complete4d6bf0..4d6f60. The native loader scales a resource bitmap to the
// system menu-check dimensions, catches native errors, and retires temporary GDI owners.
export function createNativeShellMenuBitmap(world,memory){
 const fail=name=>{throw Error(`Native shell menu bitmap requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const result=world[name].call(world,...args);if(result?.then)fail(`synchronous ${name}`);return result;};
 const capture=name=>{const fn=world[name];if(typeof fn!=='function')fail(name);return(...args)=>{const result=fn.call(world,...args);if(result?.then)fail(`synchronous ${name}`);return result;};};
 const nil=value=>value===null||value===0;
 function error(code,line,parameter){const state=call('getRawMemoryErrorState');state.parameter=String(parameter|0);state.code=code;call('reportRawMemoryDiagnostic',0x63ac58,0x649f48,line,code);throw Object.assign(Error('Native menu bitmap failure'),{nativeCode:call('getRawMemoryErrorState').code});}
 function load(module,id,_unused){
  if(!memory?.registerStackStorage)fail('shared heap');const input=call('getNativeShellMenuBitmapStackBytes',80);if(!(input instanceof Uint8Array)||input.length!==80)fail('actual80-byte scratch');const stack=memory.registerStackStorage(input),object=memory.bytes(stack,0,24),data=new DataView(object.buffer,object.byteOffset,24);
  let screen=null,sourceDC=null,destinationDC=null,source=null,result=null;
  try{
   const metric=capture('getSystemMetrics'),width=metric(0x47),height=metric(0x48);
   try{
    screen=call('getDC',null);if(nil(screen))error(11,0xe9,call('getLastError'));
    sourceDC=call('createCompatibleDC',screen);if(nil(sourceDC))error(11,0xeb,call('getLastError'));
    destinationDC=call('createCompatibleDC',screen);if(nil(destinationDC))error(11,0xed,call('getLastError'));
    source=call('loadBitmapA',module,id&65535);if(nil(source))error(5,0xf0,id);
    if(call('getObjectA',source,24,object)===0)error(11,0xf4,call('getLastError'));
    result=call('createBitmap',width,height,data.getUint16(16,true),data.getUint16(18,true),null);if(nil(result))error(5,0xf7,id);
    const select=capture('selectObject'),oldSource=select(sourceDC,source),oldDestination=select(destinationDC,result);
    call('stretchBlt',destinationDC,0,0,width,height,sourceDC,0,0,data.getInt32(4,true),data.getInt32(8,true),0xcc0020);
    select(destinationDC,oldDestination);select(sourceDC,oldSource);
   }catch(exception){if(!Number.isInteger(exception?.nativeCode))throw exception;const state=call('getRawMemoryErrorState'),previous=state.code;state.code=0;state.previousCode=previous;}
   if(!nil(source))call('deleteObject',source);
   if(!nil(destinationDC))call('deleteDC',destinationDC);
   if(!nil(sourceDC))call('deleteDC',sourceDC);
   if(!nil(screen))call('releaseDC',null,screen);
   memory.releaseStackStorage(stack);return result;
  }catch(exception){if(Number.isInteger(exception?.nativeCode))memory.releaseStackStorage(stack);throw exception;}
 }
 return{load};
}
