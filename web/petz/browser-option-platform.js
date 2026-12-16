// Explicit Web Storage-backed registry namespace. No machine registry access.
// Callers select the Storage object and namespace; persisted bytes/types survive
// adapter reconstruction. Handles are owned leases, separate from stored values.
export function createBrowserOptionPlatform({storage,namespace}){
 if(typeof storage?.getItem!=='function'||typeof storage?.setItem!=='function'||typeof namespace!=='string'||!namespace)throw TypeError('Browser options require explicit Storage and namespace.');
 const handles=new WeakMap(),live=new Set(),INVALID=87,ACCESS=5,NOT_FOUND=2;
 const pathKey=(root,path)=>`${namespace}:${(root>>>0).toString(16)}:${path.toUpperCase()}`;
 const valueKey=name=>(name===null||name===0?'':name).toUpperCase();
 const status=error=>error?.name==='SecurityError'?ACCESS:error?.name==='QuotaExceededError'?112:null;
 // Parsed records are kept per key with the exact stored text they came from
 // and reused while getItem returns that text. A kept record is never changed:
 // writers build a new one and keep it once setItem has stored its text. The
 // reference implementation is tests/petz/browser-option-platform-reference.js.
 const parsed=new Map();
 function entry(key){const raw=storage.getItem(key);if(raw===null)return null;const kept=parsed.get(key);if(kept!==undefined&&kept.raw===raw)return kept;parsed.delete(key);const data=JSON.parse(raw);if(!data||data.version!==1||!Array.isArray(data.values))throw Error('Invalid browser option storage record.');const fresh={raw,data,canonical:null};if(typeof raw==='string')parsed.set(key,fresh);return fresh;}
 function read(key){return entry(key)?.data??null;}
 function store(key,data){const text=JSON.stringify(data);storage.setItem(key,text);parsed.set(key,{raw:text,data,canonical:true});}
 // True when replacing a by b leaves JSON.stringify of the record unchanged.
 const canonical=e=>e.canonical??=JSON.stringify(e.data)===e.raw;
 function sameRow(a,b){if(a===null||typeof a!=='object'||Object.getPrototypeOf(a)!==Object.prototype)return false;const k=Object.keys(a);if(k.length!==3||k[0]!=='name'||k[1]!=='type'||k[2]!=='bytes'||a.name!==b.name||a.type!==b.type||!Array.isArray(a.bytes)||a.bytes.length!==b.bytes.length)return false;for(let i=0;i<b.bytes.length;i++)if(a.bytes[i]!==b.bytes[i])return false;return true;}
 // Physics looks up gravity for each moving actor. Normalize a string
 // once per query, including when the setting is absent.
 function findValue(values,name){
  if(typeof name!=='string')return values.find(v=>v.name===valueKey(name));
  const key=valueKey(name);
  return values.find(v=>v.name===key);
 }
 function keyHandle(handle){const h=handles.get(handle);return h&&!h.closed?h:null;}
 function output(out,value){if(!out||!('field0'in out))throw Error('Browser options require native handle output cell.');out.field0=value;}
 function acquire(root,path,access,out,create,disposition){
  if((root>>>0)!==0x80000002||typeof path!=='string'||!Number.isInteger(access))return INVALID;
  const key=pathKey(root,path);try{let data=read(key),created=false;if(!data){if(!create)return NOT_FOUND;data={version:1,values:[]};store(key,data);created=true;}const handle=Object.freeze({});handles.set(handle,{key,access,closed:false});live.add(handle);output(out,handle);if(disposition&&disposition!==0)disposition[0]=created?1:2;return 0;}catch(error){const code=status(error);if(code===null)throw error;return code;}
 }
 const services={
  regCreateKeyExA(root,path,reserved,kind,options,access,security,out,disposition){if(reserved!==0||kind!==null||options!==0||security!==null)return INVALID;return acquire(root,path,access,out,true,disposition);},
  regOpenKeyExA(root,path,options,access,out){if(options!==0)return INVALID;return acquire(root,path,access,out,false,null);},
  regSetValueExA(handle,name,reserved,type,source,size){const h=keyHandle(handle);if(!h)return 6;if(!(h.access&2))return ACCESS;if(reserved!==0||!Number.isInteger(type)||type<0||!Number.isInteger(size)||size<0||!(source instanceof Uint8Array)||size>source.length||(name!==null&&name!==0&&typeof name!=='string'))return INVALID;
   try{const e=entry(h.key);if(!e)return NOT_FOUND;const data=e.data,key=valueKey(name),row={name:key,type:type>>>0,bytes:Array.from(source.subarray(0,size))},index=data.values.findIndex(v=>v.name===key);if(index>=0&&sameRow(data.values[index],row)&&canonical(e)){storage.setItem(h.key,e.raw);return 0;}const values=data.values.slice();if(index<0)values.push(row);else values[index]=row;store(h.key,{...data,values});return 0;}catch(error){const code=status(error);if(code===null)throw error;return code;}
  },
  regQueryValueExA(handle,name,reserved,typeOut,destination,count){const h=keyHandle(handle);if(!h)return 6;if(!(h.access&1))return ACCESS;if(reserved!==null&&reserved!==0)return INVALID;if(!count||!Number.isInteger(count[0]))return INVALID;
   try{const data=read(h.key),row=data&&findValue(data.values,name);if(!row)return NOT_FOUND;if(!Number.isInteger(row.type)||!Array.isArray(row.bytes)||row.bytes.some(v=>!Number.isInteger(v)||v<0||v>255))throw Error('Invalid browser option value.');const capacity=count[0]>>>0;count[0]=row.bytes.length;if(typeOut&&typeOut!==0)typeOut[0]=row.type;if(destination===null||destination===0)return 0;if(!(destination instanceof Uint8Array)||capacity>destination.length)return INVALID;if(capacity<row.bytes.length)return 234;destination.set(row.bytes);return 0;}catch(error){const code=status(error);if(code===null)throw error;return code;}
  },
  // RegDeleteValueA: case-insensitive name, KEY_SET_VALUE, NULL/default name.
  // https://learn.microsoft.com/en-us/windows/win32/api/winreg/nf-winreg-regdeletevaluea
  regDeleteValueA(handle,name){const h=keyHandle(handle);if(!h)return 6;if(!(h.access&2))return ACCESS;if(name!==null&&name!==0&&typeof name!=='string')return INVALID;
   try{const data=read(h.key);if(!data)return NOT_FOUND;const key=valueKey(name),index=data.values.findIndex(v=>v.name===key);if(index<0)return NOT_FOUND;const values=data.values.slice();values.splice(index,1);store(h.key,{...data,values});return 0;}catch(error){const code=status(error);if(code===null)throw error;return code;}
  },
  regCloseKey(handle){const h=keyHandle(handle);if(!h)return 6;h.closed=true;live.delete(handle);return 0;},
 };
 return {hostServices:services,diagnostics:()=>({openKeys:live.size})};
}
