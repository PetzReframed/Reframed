// Browser-owned immutable byte files backing the reached CRT binary-read ABI.
// Paths are explicitly mounted; this never accesses or overwrites native saves.
// owned: the caller hands over private copies it never changes (the runtime filesystem's own
// records), so they are kept as they are instead of copied again.
export function createBrowserReadonlyFilePlatform({files,owned=false}){
 const mounted=new Map(),handles=new WeakMap();let open=0;
 const text=value=>{
  if(typeof value==='string')return value.split('\0')[0];
  if(!(value instanceof Uint8Array)||value.indexOf(0)<0)throw new Error('Readonly file platform requires terminated ANSI bytes.');
  return String.fromCharCode(...value.subarray(0,value.indexOf(0)));
 };
 const path=value=>text(value).replaceAll('/','\\').toLowerCase();
 if(!Array.isArray(files))throw new Error('Readonly file platform requires explicit files.');
 for(const file of files){
  const key=path(file.path);
  if(!key||mounted.has(key)||!(file.bytes instanceof Uint8Array))throw new Error('Readonly file platform requires unique paths and bytes.');
  mounted.set(key,owned?file.bytes:file.bytes.slice());
 }
 const state=file=>{const s=handles.get(file);if(!s)throw new Error('Readonly file platform received foreign FILE.');return s;};
 function fopen(name,mode){
  const modeText=text(mode);if(!['rb','rt'].includes(modeText))throw new Error('Readonly file platform supports rb/rt read modes only.');
  const bytes=mounted.get(path(name));if(!bytes)return null;
  const file={flagc:0};handles.set(file,{bytes,position:0,closed:false,textMode:modeText==='rt',textEnd:false});open++;return file;
 }
 function fseek(file,offset,origin){
  const s=state(file);if(s.closed)return -1;
  if(!Number.isInteger(offset)||offset< -0x80000000||offset>0x7fffffff||![0,1,2].includes(origin))return -1;
  if(s.textMode&&(offset!==0||![0,2].includes(origin)))throw Error('Readonly text FILE supports the reached rewind/end seeks only.');
  s.textEnd=false;const next=(origin===0?0:origin===1?s.position:s.bytes.length)+offset;
  if(next<0||next>0x7fffffff)return -1;
  s.position=next;file.flagc&=~0x10;return 0;
 }
 function ftell(file){const s=state(file);return s.closed?-1:s.position;}
 function fread(destination,size,count,file){
  const s=state(file);if(s.closed)return 0;
  if(!Number.isInteger(size)||size<0||!Number.isInteger(count)||count<0||!Number.isSafeInteger(size*count))throw new Error('Readonly file platform requires bounded fread counts.');
  if(size===0||count===0)return 0;
  if(!(destination instanceof Uint8Array)||destination.length<size*count)throw new Error('Readonly file platform requires writable fread destination.');
  const requested=size*count;if(s.textMode){let read=0;while(read<requested&&!s.textEnd&&s.position<s.bytes.length){let value=s.bytes[s.position++];if(value===26){s.textEnd=true;break;}if(value===13&&s.bytes[s.position]===10){s.position++;value=10;}destination[read++]=value;}if(read<requested)file.flagc|=0x10;return Math.floor(read/size);}
  const read=Math.min(requested,Math.max(0,s.bytes.length-s.position));
  destination.set(s.bytes.subarray(s.position,s.position+read));s.position+=read;
  if(read<requested)file.flagc|=0x10;
  return Math.floor(read/size);
 }
 function fgets(destination,count,file){
  const s=state(file);if(s.closed||count<=0)return null;if(!(destination instanceof Uint8Array)||!Number.isInteger(count)||count>destination.length)throw Error('Readonly fgets requires bounded writable bytes');let length=0;
  while(length<count-1){const byte=new Uint8Array(1);if(fread(byte,1,1,file)!==1)break;destination[length++]=byte[0];if(byte[0]===10)break;}
  if(length===0&&count!==1)return null;destination[length]=0;return destination;
 }
 function fclose(file){const s=state(file);if(s.closed)return -1;s.closed=true;open--;return 0;}
 function mountFile(file,kept=owned){if(!file||!(file.bytes instanceof Uint8Array))throw Error('Readonly file platform requires mounted bytes.');const key=path(file.path);if(!key)throw Error('Readonly file platform requires mounted path.');mounted.set(key,kept?file.bytes:file.bytes.slice());}
 function removeFile(name){return mounted.delete(path(name));}
 return Object.freeze({mountFile,removeFile,hostServices:Object.freeze({fopen,fseek,ftell,fread,fgets,fclose}),diagnostics:()=>({files:mounted.size,openFiles:open})});
}
