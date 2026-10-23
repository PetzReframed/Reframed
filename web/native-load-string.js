// Win32 LoadStringA adapter over original RT_STRING blocks (numeric type6).
// Positive-capacity calls clear the first byte even for missing/empty strings;
// successful copies truncate to capacity-1 ANSI bytes and terminate. IDs use
// the low WORD of their UINT argument. Non-ASCII requires the
// caller's code-page encoder, never implicit UTF-8 conversion.
export function createNativeLoadStringA(world) {
  const fail=name=>{throw new Error(`Native LoadStringA requires ${name}.`);};
  const nil=value=>value===null||value===0;
  const backing=value=>{if(!(value instanceof Uint8Array))fail('byte backing');return value;};
  const call=(name,...args)=>{if(typeof world?.[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
  function loadString(module,id,destination,capacity){
    if(!Number.isInteger(id)||id< -0x80000000||id>0xffffffff)fail('UINT string ID');
    if(!Number.isInteger(capacity)||capacity< -0x80000000||capacity>0x7fffffff||!(destination instanceof Uint8Array)||capacity>destination.length)fail('bounded ANSI destination');
    id&=65535;
    if(capacity>0)destination[0]=0;
    const resource=call('findResource',module,(id>>>4)+1,6);if(nil(resource))return 0;
    const lease=call('loadResource',module,resource);if(nil(lease))return 0;
    // This is the platform LoadStringA adapter, not a native XMemory load.
    try{
      const bytes=backing(call('lockResource',lease)),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
      let offset=0,text='';
      for(let index=0;index<=(id&15);index++){
        if(offset+2>bytes.length)fail('bounded RT_STRING length');const size=data.getUint16(offset,true);offset+=2;
        if(offset+size*2>bytes.length)fail('bounded RT_STRING content');
        if(index===(id&15))for(let j=0;j<size;j++)text+=String.fromCharCode(data.getUint16(offset+j*2,true));
        offset+=size*2;
      }
      if(!text.length)return 0;
      if(capacity<=0)return (capacity-1)|0;
      const encoded=[...text].every(char=>char.charCodeAt(0)<128)?Uint8Array.from([...text].map(char=>char.charCodeAt(0))):backing(call('encodeNativeLoadStringAnsi',text));
      const count=Math.min(encoded.length,capacity-1);for(let i=0;i<count;i++)destination[i]=encoded[i];destination[count]=0;return count;
    }finally{call('freeResource',lease);}
  }
  return {loadStringA:loadString};
}
