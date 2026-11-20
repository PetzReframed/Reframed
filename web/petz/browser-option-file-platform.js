// Browser-owned Resource/Keys/*.lkv files for native477ab0 large options.
// Only the explicit mounted Keys directory is writable. Original saves and
// other files remain with the caller's read-only FILE provider.
export function createBrowserOptionFilePlatform({storage,namespace,keysDirectory,fallback={}}){
 if(typeof storage?.getItem!=='function'||typeof storage?.setItem!=='function'||!namespace)throw TypeError('Browser option files require Storage and namespace.');
 const text=x=>typeof x==='string'?x.split('\0')[0]:x instanceof Uint8Array&&x.indexOf(0)>=0?String.fromCharCode(...x.subarray(0,x.indexOf(0))):(()=>{throw Error('Browser option files require ANSI paths.');})();
 const normalize=x=>{const s=text(x).replaceAll('/','\\');if(s.length>=260||[...s].some(c=>c.charCodeAt(0)>255))throw Error('Browser option files require bounded ANSI paths.');return s.toLowerCase();},root=normalize(keysDirectory).replace(/\\+$/,'');
 if(!root||root.split('\\').some(x=>x==='.'||x==='..'))throw Error('Browser option files require an explicit Keys directory.');
 const handles=new WeakMap(),live=new Set(),key=p=>namespace+':lkv:'+p;
 const ownsPath=p=>{const n=normalize(p),tail=n.slice(root.length+1);return n.startsWith(root+'\\')&&tail.length>4&&!tail.includes('\\')&&tail.endsWith('.lkv');};
 const delegate=(n,...a)=>{if(typeof fallback[n]!=='function')throw Error(`Browser option files require fallback ${n}.`);return fallback[n](...a);};
 const known=h=>handles.get(h),handle=h=>{const x=known(h);return x&&!x.closed?x:null;};
 const persisted=p=>{const value=storage.getItem(key(p));if(value===null)return null;const a=JSON.parse(value);if(!Array.isArray(a)||a.some(n=>!Number.isInteger(n)||n<0||n>255))throw Error('Invalid stored option file bytes.');return Uint8Array.from(a);};
 const quota=e=>['QuotaExceededError','SecurityError'].includes(e?.name);
 const span=(size,count)=>{if(!Number.isInteger(size)||!Number.isInteger(count)||size<0||count<0||size*count>0x1000000)throw Error('Browser option files require bounded FILE byte counts.');return size*count;};
 const api={
  createDirectoryA(path,attributes){if(normalize(path)!==root)return delegate('createDirectoryA',path,attributes);if(attributes!==null&&attributes!==0)throw Error('Browser option directory requires null security attributes.');const k=namespace+':directory:'+root;try{if(storage.getItem(k)!==null)return false;storage.setItem(k,'1');return true;}catch(e){if(quota(e))return false;throw e;}},
  fopen(path,mode){if(!ownsPath(path))return delegate('fopen',path,mode);const p=normalize(path),m=text(mode);if(!['rb','wb'].includes(m))throw Error('Browser option files support binary read/write modes only.');let bytes;try{if(m==='wb'){storage.setItem(key(p),'[]');bytes=new Uint8Array(0);}else bytes=persisted(p);}catch(e){if(quota(e))return null;throw e;}if(bytes===null)return null;const h=Object.freeze({});handles.set(h,{path:p,mode:m,bytes,position:0,closed:false});live.add(h);return h;},
  fread(destination,size,count,h){if(!known(h))return delegate('fread',destination,size,count,h);const f=handle(h),length=span(size,count);if(!f||f.mode!=='rb')return 0;if(!(destination instanceof Uint8Array)||destination.length<length)throw Error('Browser option fread requires actual output storage.');const n=Math.min(length,Math.max(0,f.bytes.length-f.position));destination.set(f.bytes.subarray(f.position,f.position+n));f.position+=n;return size?Math.floor(n/size):0;},
  fwrite(source,size,count,h){if(!known(h))return delegate('fwrite',source,size,count,h);const f=handle(h),length=span(size,count);if(!f||f.mode!=='wb'||length===0)return 0;if(!(source instanceof Uint8Array)||source.length<length)throw Error('Browser option fwrite requires actual input storage.');if(f.position+length>0x1000000)throw Error('Browser option file exceeds bounded storage.');if(f.position+length>f.bytes.length){const bytes=new Uint8Array(f.position+length);bytes.set(f.bytes);f.bytes=bytes;}f.bytes.set(source.subarray(0,length),f.position);f.position+=length;return count;},
  fseek(h,offset,origin){if(!known(h))return delegate('fseek',h,offset,origin);const f=handle(h);if(!f||!Number.isInteger(offset)||![0,1,2].includes(origin))return -1;const n=(origin===0?0:origin===1?f.position:f.bytes.length)+offset;if(n<0||n>0x1000000)return -1;f.position=n;return 0;},
  ftell(h){if(!known(h))return delegate('ftell',h);return handle(h)?.position??-1;},
  fgetc(h){if(!known(h))return delegate('fgetc',h);const f=handle(h);if(!f||f.mode!=='rb'||f.position>=f.bytes.length)return -1;return f.bytes[f.position++];},
  // The stored text is JSON.stringify([...f.bytes]); joining the Uint8Array gives
  // the same text without the intermediate array.
  fclose(h){if(!known(h))return delegate('fclose',h);const f=handle(h);if(!f)return -1;f.closed=true;live.delete(h);if(f.mode==='wb')try{storage.setItem(key(f.path),'['+f.bytes.join(',')+']');}catch(e){if(quota(e))return -1;throw e;}return 0;},
 };
 return{hostServices:api,ownsPath,ownsHandle:h=>handles.has(h),diagnostics:()=>({openFiles:live.size})};
}
