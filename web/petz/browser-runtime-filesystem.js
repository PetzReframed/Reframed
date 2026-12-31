import {shareVerifiedEnvironmentResourceSnapshots,shareVerifiedPublishedResourceSnapshots} from './native-texture-resources.js';
import {createBrowserReadonlyFilePlatform} from './browser-readonly-file-platform.js';
import {playsceneLookupKeys} from './browser-playscene-file.js';
import {NATIVE_PLAYPEN_NAME} from './native-playpen-area-tables.js';
import {NATIVE_ANSI_CHARACTERS} from './native-ansi-text.js';
import {createNativePetSaveInput} from './native-pet-save-input.js';
// Resource directories retain their recorded order. The adopted-pet folder models NTFS.
// Default filebuf::openprot is420 from the inspected x86 MSVCIRT export;
// callers can explicitly supply another runtime profile.
// lastError is the thread's one Win32 last-error slot, shared with every
// platform that sets it (browser-native-application.js passes the same one).
// Only this module can authenticate its private, never-mutated file snapshots.
const filesystemSnapshots=new WeakMap(),ownedSnapshots=new WeakSet(),uint8Prototype=Uint8Array.prototype;
const plainBytes=bytes=>bytes instanceof Uint8Array&&Object.getPrototypeOf(bytes)===uint8Prototype&&!Object.hasOwn(bytes,'constructor')&&!Object.hasOwn(bytes,'slice')&&!Object.hasOwn(bytes,'subarray');
const copySnapshot=bytes=>{const copy=new Uint8Array(bytes);ownedSnapshots.add(copy);return copy;};
// A start-up file record marked owned:true gives its array away: the caller holds no other reference to it and never
// touches it again, so it is kept as the snapshot without a second copy (a start mounts some 290 MB of files).
const keepSnapshot=bytes=>ownedSnapshots.has(bytes)?bytes:plainBytes(bytes)?(ownedSnapshots.add(bytes),bytes):copySnapshot(bytes);
const emptySnapshot=keepSnapshot(new Uint8Array(0));
export const isRuntimeFilesystemSnapshot=bytes=>ownedSnapshots.has(bytes);
// No raw bytes escape: a foreign injected filesystem simply keeps its old path.
export async function shareNativeEnvironmentResourceSnapshots(filesystem,registry,resourceRoot){return shareResourceSnapshots(filesystem,registry,resourceRoot,false);}
export async function shareNativePublishedResourceSnapshots(filesystem,registry,resourceRoot){return shareResourceSnapshots(filesystem,registry,resourceRoot,true);}
async function shareResourceSnapshots(filesystem,registry,resourceRoot,published){
 const mounted=filesystemSnapshots.get(filesystem);
 if(!mounted)return{modules:0,resources:0,bytes:0};
 const root=filesystem.normalizePath(resourceRoot).toLowerCase()+'\\';
 const snapshots=[];
 for(const [path,record] of mounted)if(path.startsWith(root)&&(path.endsWith('.env')||(published&&/\.(toy|clo)$/.test(path)))&&record.bytes)snapshots.push({container:path.slice(root.length).replaceAll('\\','/'),bytes:record.bytes});
 return (published?shareVerifiedPublishedResourceSnapshots:shareVerifiedEnvironmentResourceSnapshots)(registry,snapshots);
}
// NTFS compares single uppercased characters. Names in the virtual filesystem
// hold Windows-1252 bytes, including the extended characters between 0x80 and 0x9f.
const petFileSortUnits=NATIVE_ANSI_CHARACTERS.map(character=>{
 const upper=character.toUpperCase();
 return (upper.length===1?upper:character).charCodeAt(0);
});
function comparePetFileNames(left,right){
 const a=left.name,b=right.name,commonLength=Math.min(a.length,b.length);
 for(let i=0;i<commonLength;i++){
  const difference=petFileSortUnits[a.charCodeAt(i)]-petFileSortUnits[b.charCodeAt(i)];
  if(difference)return difference;
 }
 return a.length-b.length;
}
export function createBrowserRuntimeFilesystem({files,directories=[],currentDirectory,openProtection=0x1a4,onOutputClose=null,lastError={value:0}}){
 const fail=n=>{throw Error(`Browser runtime filesystem requires ${n}.`);},text=x=>{if(typeof x==='string'){const nul=x.indexOf('\0');return nul<0?x:x.slice(0,nul);}const end=x instanceof Uint8Array?x.indexOf(0):-1;if(end<0)fail('terminated ANSI path');let out='';for(let i=0;i<end;i++)out+=String.fromCharCode(x[i]);return out;};
 const hasNonAnsi=s=>{for(let i=0;i<s.length;i++)if(s.charCodeAt(i)>255)return true;return false;};
 const normalize=x=>{let raw=text(x);if(raw.indexOf('/')>=0)raw=raw.replaceAll('/','\\');const original=raw.indexOf('\\.')<0?raw:raw.split('\\').filter((p,i)=>i===0||p!=='.').join('\\') /*Win32 drops "." components (the photo folder "%s\PetzPix\.")*/,s=original.length>=4&&original.charCodeAt(original.length-1)!==92?original:/^[a-z]:\\?$/i.test(original)?original.slice(0,2)+'\\':original.replace(/\\+$/,''),drive=s.length>=3?(s.charCodeAt(0)|32):0;if(drive<97||drive>122||s.charCodeAt(1)!==58||s.charCodeAt(2)!==92||(s.indexOf('\\.')>=0&&s.split('\\').some(p=>p==='.'||p==='..'))||hasNonAnsi(s))fail('absolute bounded ANSI namespace path');return s;},key=x=>normalize(x).toLowerCase();
 const mounted=new Map(),folders=new Map(),children=new Map(),listeners=new Set();
 function ensureFolder(display,k){if(folders.has(k))return k;folders.set(k,display);children.set(k,[]);const split=display.lastIndexOf('\\');if(split>2){const pk=parentFolder(display,k,split);children.get(pk).push({name:display.slice(split+1),attributes:16,size:0});}return k;}
 function parentFolder(display,k,split){if(split===2)return ensureFolder(display.slice(0,3),k.slice(0,3));if(display.charCodeAt(split-1)!==92){const pk=k.slice(0,split);return folders.has(pk)?pk:ensureFolder(display.slice(0,split),pk);}return folder(display.slice(0,split));}
 function folder(path){const display=normalize(path);return ensureFolder(display,display.toLowerCase());}
 for(const directory of directories)folder(directory);
 // A deferred file ({path,size,bytes:null}: a scene module whose packet is
 // fetched on first entry) is listed with its size; supplyFile adds its bytes
 // without a change notification. Opening it before then fails.
 // A file mounted later with load ({path,size,load}: a player's Local File, browser-local-files-runtime.js) is listed
 // the same way and read when it is first opened or read: load() answers its bytes, kept without a copy, or null, and
 // the file is then gone, as a missing file is.
 // Load on demand (native-asset-store.js). A room file that is not loaded has no bytes here, only its head, so no
 // service can produce them: fopen and fileBytes refuse it and its ifstream input stops past the head. guard
 // (shadow mode, every file loaded): {head(key) -> the bytes a rooms session could read of that file, or null;
 // beyond(key,service)}, told of each open or read a rooms session could not have served.
 let guard=null;
 const readable=[],deferred=new Set(),loaders=new Map(),deferredFile=file=>file.bytes===null&&Number.isSafeInteger(file.size)&&file.size>=0;
 if(!Array.isArray(files))fail('explicit ordered file records');for(const file of files){const display=normalize(file.path),k=display.toLowerCase();if(mounted.has(k)||!(file.bytes instanceof Uint8Array||deferredFile(file)))fail('unique original byte files');const split=display.lastIndexOf('\\'),parentKey=parentFolder(display,k,split);const record={name:display.slice(split+1),attributes:file.attributes??0x80,size:file.bytes?.length??file.size,bytes:file.bytes?(file.owned===true?keepSnapshot(file.bytes):copySnapshot(file.bytes)):null,head:!file.bytes&&file.head instanceof Uint8Array?file.head.slice():null /*load on demand: the first bytes of a room file that is not loaded*/,stat:file.stat?{...file.stat}:null};if(!record.bytes)deferred.add(k);else readable.push({path:file.path,bytes:record.bytes});mounted.set(k,record);children.get(parentKey).push(record);}
 let cwd=normalize(currentDirectory);if(!folders.has(cwd.toLowerCase()))fail('mounted current directory');const crt=createBrowserReadonlyFilePlatform({files:readable,owned:true}) /*the records' own copies, not a second one*/,searches=new WeakMap(),inputs=new WeakMap(),descriptors=new Map();let activeSearches=0,openInputs=0,nextDescriptor=3;
 const write=(out,s)=>{if(!(out instanceof Uint8Array)||s.length+1>out.length)fail('bounded ANSI output');for(let i=0;i<s.length;i++)out[i]=s.charCodeAt(i);out[s.length]=0;};
 const fill=(record,out)=>{if(!(out instanceof Uint8Array)||out.length<320)fail('WIN32_FIND_DATAA output');out.fill(0);const d=new DataView(out.buffer,out.byteOffset,out.length);d.setUint32(0,record.attributes,true);d.setUint32(28,Math.floor(record.size/0x100000000),true);d.setUint32(32,record.size>>>0,true);write(out.subarray(44,304),record.name);};
 function loadLazy(k){const lazy=loaders.get(k);if(!lazy)return;loaders.delete(k);deferred.delete(k);const record=mounted.get(k),bytes=lazy.load();if(!(bytes instanceof Uint8Array)||bytes.length!==record.size){removeFile(lazy.path);return;}record.bytes=keepSnapshot(bytes);crt.mountFile({path:lazy.path,bytes:record.bytes},true);}
 const lazyKey=name=>{if(!loaders.size)return null;try{const k=key(name);return loaders.has(k)?k:null;}catch{return null;}};
 const hostServices={...crt.hostServices,fopen(name,mode){const lazy=lazyKey(name);if(lazy)loadLazy(lazy);if(guard!==null){const k=text(name).replaceAll('/','\\').toLowerCase();if(guard.head(k)!==null)guard.beyond(k,'fopen');}if(deferred.size&&deferred.has(text(name).replaceAll('/','\\').toLowerCase()))fail(`its deferred file ${text(name)} to be loaded`);if(text(mode)==='wb')return openOutput(name);return crt.hostServices.fopen(name,mode);},fwrite(source,size,count,file){const state=written.get(file);if(!state||state.closed)fail('a live CRT output FILE');if(!Number.isInteger(size)||!Number.isInteger(count)||size<0||count<0||!(source instanceof Uint8Array)||source.length<size*count)fail('bounded fwrite input');state.chunks.push(source.slice(0,size*count));return count;},fclose(file){const state=written.get(file);if(!state)return crt.hostServices.fclose(file);if(state.closed)return -1;state.closed=true;const size=state.chunks.reduce((n,c)=>n+c.length,0),data=new Uint8Array(size);let at=0;for(const c of state.chunks){data.set(c,at);at+=c.length;}mountFile({path:state.path,bytes:data,stat:mounted.get(key(state.path))?.stat??null});if(onOutputClose)onOutputClose({path:state.path,bytes:data});return 0;},getCurrentDirectoryA(capacity,out){if(capacity<=cwd.length)return cwd.length+1;write(out.subarray(0,capacity),cwd);return cwd.length;},setCurrentDirectoryA(path){const k=key(path);if(!folders.has(k))return 0;cwd=folders.get(k);return 1;},findFirstFileA(pattern,out){const full=text(pattern).replaceAll('/','\\'),split=full.lastIndexOf('\\'),value=full.slice(split+1),directory=split<0?cwd:normalize(full.slice(0,split)),directoryKey=directory.toLowerCase(); /*an absolute pattern searches its own directory*/if(!folders.has(directoryKey))return-1;const all=children.get(directoryKey);let rows;if(value==='*.*'||value==='*'){rows=[];for(let i=0;i<all.length;i++){const r=all[i],n=r.name;if(n.indexOf('\n')<0&&n.indexOf('\r')<0)rows.push(r);}}else{const expression=new RegExp('^'+value.replace(/[.+^${}()|[\]\\]/g,'\\$&').replaceAll('*','.*').replaceAll('?','.')+'$','i');rows=all.filter(record=>expression.test(record.name));}
 if(directoryKey.endsWith('\\adopted petz'))rows.sort(comparePetFileNames);
 if(!rows.length)return-1;const handle={};searches.set(handle,{rows,index:0,closed:false});activeSearches++;fill(rows[0],out);return handle;},findNextFileA(handle,out){const state=searches.get(handle);if(!state||state.closed) return 0;if(++state.index>=state.rows.length)return 0;fill(state.rows[state.index],out);return 1;},findClose(handle){const state=searches.get(handle);if(!state||state.closed)return 0;state.closed=true;activeSearches--;return 1;},getNativePetSaveFileOpenProtection:()=>openProtection,
 nativePetSaveFstat(descriptor,out){
  const record=descriptors.get(descriptor);if(!record)return -1;
  if(!(out instanceof Uint8Array)||out.length<36)fail('x86 fstat timestamp output');
  const times=record.stat;if(!times||![times.mtime,times.ctime].every(n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff))fail('explicit original signed32-bit mtime/ctime');
  const data=new DataView(out.buffer,out.byteOffset,out.length);data.setInt32(28,times.mtime,true);data.setInt32(32,times.ctime,true);return 0;
 },
 constructNativePetSaveFileInput(path,mode,protection,virtual){if(![0x81,0xa1].includes(mode)||protection!==openProtection||virtual!==1)fail('recovered binary ifstream ABI');const k=key(path);if(loaders.has(k)&&!mounted.get(k)?.head)loadLazy(k);let record=mounted.get(k);if(record&&!record.bytes&&!record.head)fail(`its deferred file ${text(path)} to be loaded`);let input=createNativePetSaveInput(record?(record.bytes??record.head):new Uint8Array());if(!record)input.setFailed();const wrapper=Object.create(input);let limit=record&&!record.bytes?record.head.length:record&&guard!==null?guard.head(k):null;if(limit!==null){const materialize=()=>{if(!record.bytes&&loaders.has(k)){const pos=input.position;loadLazy(k);record=mounted.get(k);if(record?.bytes){const full=createNativePetSaveInput(record.bytes);if(pos>0)full.read(new Uint8Array(pos),pos);input=full;limit=guard!==null?guard.head(k):null;return true;}}return false;};const past=()=>{if(materialize()&&(limit===null||input.position<=limit))return;if(!record?.bytes)fail(`its deferred file ${text(path)} to be loaded`);guard.beyond(k,'ifstream');};Object.defineProperties(wrapper,{position:{get:()=>input.position},failed:{get:()=>input.failed},eof:{get:()=>input.eof},read:{value(destination,length){if(limit!==null&&input.position+length>limit){if(!materialize())past();else if(limit!==null&&input.position+length>limit)past();}return input.read(destination,length);}},peek:{value(destination,length){if(limit!==null&&input.position+length>limit){if(!materialize())past();else if(limit!==null&&input.position+length>limit)past();}return input.peek(destination,length);}},get:{value(){if(limit!==null&&input.position>=limit){if(!materialize())past();else if(limit!==null&&input.position>=limit)past();}return input.get();}},getInto:{value(write,delimiter){if(limit!==null&&!record.bytes&&loaders.has(k))materialize();const result=input.getInto(write,delimiter);if(limit!==null&&(input.position>limit||(input.position===limit&&input.failed)))past();return result;}},length:{get:()=>record.size},copyOriginal:{value(){if(limit!==null&&!materialize())past();return input.copyOriginal();}},copyRemaining:{value(){if(limit!==null&&!materialize())past();return input.copyRemaining();}}});}Object.defineProperty(wrapper,'fileDescriptor',{value:record?nextDescriptor++:-1});inputs.set(wrapper,{closed:false,exists:!!record});if(record){descriptors.set(wrapper.fileDescriptor,record);openInputs++;}return wrapper;},readNativePetSaveStream(input,out,length){const state=inputs.get(input);if(!state||state.closed)fail('live owned input stream');input.read(out,length);},peekNativePetSaveStream(input,out,length){const state=inputs.get(input);if(!state||state.closed)fail('live owned input stream');return input.peek(out,length);},closeNativePetSaveFileInput(input){const state=inputs.get(input);if(!state)fail('owned input stream');if(!state.closed){state.closed=true;if(state.exists){descriptors.delete(input.fileDescriptor);openInputs--;}}},destroyNativePetSaveFileInput(input){hostServices.closeNativePetSaveFileInput(input);}};
 function notify(path,kind,action){const split=path.lastIndexOf('\\'),event=Object.freeze({path,parent:path.slice(0,split),kind,action});for(const listener of [...listeners])listener(event);}
 function createDirectory(path){const display=normalize(path),k=display.toLowerCase();if(folders.has(k)||mounted.has(k)){lastError.value=183;return 0;}const parent=display.slice(0,display.lastIndexOf('\\'));if(!folders.has(key(parent))){lastError.value=3;return 0;}ensureFolder(display,k);notify(display,'directory','add');return 1;}
 // owned:true keeps the given bytes as the snapshot without a copy; load: see loaders above.
 const readOnlyFiles=new Set();
 const isReadOnlyFile=path=>readOnlyFiles.has(key(path));
 // The port's Playpen (native-playpen-area.js) is a room of the game without a file: a playscene cannot take its name
 // (in any letter case, nor its "Trn" one), as it cannot take a shipped room's, so its toys and Go To stay its own.
 const playpenPath=path=>{const full=text(path).replaceAll('/','\\').toLowerCase(),split=full.lastIndexOf('\\')+1;return full.slice(0,split).endsWith('\\resource\\area\\')&&full.endsWith('.env')&&playsceneLookupKeys(full.slice(split)).includes(NATIVE_PLAYPEN_NAME.toLowerCase());};
 function isReadOnlyPlayscenePath(path){
  if(playpenPath(path))return true;
  if(!readOnlyFiles.size)return false;
  const full=key(path);
  if(readOnlyFiles.has(full))return true;
  const split=full.lastIndexOf('\\')+1,folder=full.slice(0,split);
  if(!folder.endsWith('\\resource\\area\\')||!full.endsWith('.env'))return false;
  const names=playsceneLookupKeys(full.slice(split));
  for(const mounted of readOnlyFiles){
   if(!mounted.startsWith(folder)||!mounted.endsWith('.env')||mounted.lastIndexOf('\\')+1!==split)continue;
   if(playsceneLookupKeys(mounted.slice(split)).some(name=>names.includes(name)))return true;
  }
  return false;
 }
 function mountFile(file){
  if(isReadOnlyFile(file.path))fail('a writable destination');
  publishFile(file);
 }
 // Only the installer retains the rollback capability until the entire pack has mounted.
 function mountReadOnlyFile(file){
  const path=normalize(file.path),k=path.toLowerCase();
  if(mounted.has(k)||folders.has(k)||readOnlyFiles.has(k))fail('an unused read-only destination');
  readOnlyFiles.add(k);
  let active=true;
  function rollback(){if(active){active=false;readOnlyFiles.delete(k);if(mounted.has(k))removeFile(path);}}
  try{publishFile(file);}catch(error){rollback();throw error;}
  return rollback;
 }
 function publishFile(file){const display=normalize(file.path),k=display.toLowerCase(),parentKey=key(display.slice(0,display.lastIndexOf('\\'))),lazy=typeof file.load==='function'&&file.bytes==null&&Number.isSafeInteger(file.size)&&file.size>=0;if(!(lazy||file.bytes instanceof Uint8Array)||!folders.has(parentKey)||folders.has(k))fail('file bytes in an existing virtual directory');const previous=mounted.get(k),record={name:display.slice(display.lastIndexOf('\\')+1),attributes:file.attributes??0x80,size:lazy?file.size:file.bytes.length,bytes:lazy?null:file.owned===true?keepSnapshot(file.bytes):copySnapshot(file.bytes),head:lazy&&file.head instanceof Uint8Array?file.head.slice():null,stat:file.stat?{...file.stat}:null},rows=children.get(parentKey);mounted.set(k,record);if(previous)rows[rows.indexOf(previous)]=record;else rows.push(record);loaders.delete(k);if(lazy){deferred.add(k);loaders.set(k,{path:display,load:file.load});crt.removeFile(display);}else{deferred.delete(k);crt.mountFile({path:display,bytes:record.bytes},true);}notify(display,'file',previous?'modify':'add');}
 function removeFile(path){const display=normalize(path),k=display.toLowerCase(),record=mounted.get(k);if(readOnlyFiles.has(k)){lastError.value=5;return 0;}if(!record){lastError.value=2;return 0;}const parent=display.slice(0,display.lastIndexOf('\\')),rows=children.get(key(parent));rows.splice(rows.indexOf(record),1);mounted.delete(k);if(loaders.delete(k))deferred.delete(k);crt.removeFile(display);notify(display,'file','remove');return 1;}
 // Publish a committed Profile Rename before either directory event can be observed.
 function replacePetFile(source,{path,bytes,stat,owned=false}){
  const from=normalize(source),to=normalize(path),fromKey=from.toLowerCase(),toKey=to.toLowerCase();
  const directory=fromKey.slice(0,fromKey.lastIndexOf('\\')),basename=to.lastIndexOf('\\')+1;
  const previous=mounted.get(fromKey),rows=children.get(directory);
  if(!previous||readOnlyFiles.has(fromKey))fail('a writable mounted source pet');
  if(toKey.slice(0,basename-1)!==directory||readOnlyFiles.has(toKey)||folders.has(toKey)||(fromKey!==toKey&&mounted.has(toKey)))fail('an available replacement pet path in the source directory');
  if(!(bytes instanceof Uint8Array)||!stat)fail('committed replacement pet bytes and file times');
  const replacement={name:to.slice(basename),attributes:previous.attributes,size:bytes.length,bytes:owned===true?keepSnapshot(bytes):copySnapshot(bytes),stat:{...stat}};
  if(fromKey!==toKey){mounted.delete(fromKey);crt.removeFile(from);}
  deferred.delete(fromKey);loaders.delete(fromKey);
  rows[rows.indexOf(previous)]=replacement;
  mounted.set(toKey,replacement);crt.mountFile({path:to,bytes:replacement.bytes},true);
  if(fromKey!==toKey)notify(from,'file','remove');
  notify(to,'file',fromKey===toKey?'modify':'add');
  return 1;
 }
 // Reached _stat projection: only mode is observed by441770. Other stat
 // fields deliberately retain caller storage rather than invented timestamps.
 function statNativeFileMode(path,out){const k=key(path),record=mounted.get(k),directory=folders.has(k);if(!record&&!directory){lastError.value=2;return -1;}if(!(out instanceof Uint8Array)||out.length<8)fail('x86 stat mode output');new DataView(out.buffer,out.byteOffset,out.length).setUint16(6,directory?0x4000:0x8000,true);return 0;}
 function fileMoveError(source,target){const from=key(source),to=normalize(target);if(readOnlyFiles.has(from))return 5;if(!mounted.has(from)){if(folders.has(from))fail('file-only MoveFileA');return 2;}if(mounted.has(key(to))||folders.has(key(to)))return 183;return folders.has(key(to.slice(0,to.lastIndexOf('\\'))))?0:3;}
 function moveFile(source,target,committedStat){const lazy=lazyKey(source);if(lazy)loadLazy(lazy);const error=fileMoveError(source,target);if(error){lastError.value=error;return 0;}const from=normalize(source),to=normalize(target),a=key(from),b=key(to),record=mounted.get(a),parent=to.slice(0,to.lastIndexOf('\\'));const oldRows=children.get(key(from.slice(0,from.lastIndexOf('\\')))),next={...record,name:to.slice(to.lastIndexOf('\\')+1),stat:committedStat?{...committedStat}:record.stat};oldRows.splice(oldRows.indexOf(record),1);mounted.delete(a);crt.removeFile(from);mounted.set(b,next);children.get(key(parent)).push(next);crt.mountFile({path:to,bytes:next.bytes},true);notify(from,'file','remove');notify(to,'file','add');return 1;}
 Object.assign(hostServices,{isReadOnlyFile,isReadOnlyPlayscenePath,getLastError:()=>lastError.value,setLastError:value=>{lastError.value=value>>>0;},statNativeFileMode,deleteFileA:removeFile,moveFileA:moveFile,createDirectoryA:(path,security)=>{if(security!==null&&security!==0)fail('NULL directory security');return createDirectory(path);}});
 // The namespace is one fixed drive, C: (3). _chdrive keeps the one current
 // directory; other drives fail; GetDriveTypeA(NULL) is DRIVE_FIXED (Import From's Auto Search, 4c516d).
 Object.assign(hostServices,{getdrive:()=>3,chdrive:drive=>drive===3?0:-1,getDriveTypeA:root=>{if(root!==null&&root!==0&&!/^c:\\$/i.test(text(root)))fail('the current-drive GetDriveTypeA(NULL) or C:\\');return 3;}});
 // GetDiskFreeSpaceA("C:\") for the photo save (417920). Browser storage space
 // cannot be read synchronously: the port reports 65536 free clusters of 8
 // 512-byte sectors (256 MiB), so the original low-space check (under 0x200
 // free clusters and 512 KB) passes.
 Object.assign(hostServices,{getDiskFreeSpaceA(root,sectors,bytes,free,total){if(!/^c:\\$/i.test(text(root)))fail('GetDiskFreeSpaceA of C:\\');for(const [out,value] of [[sectors,8],[bytes,512],[free,0x10000],[total,0x10000]])out.field0=value;return 1;}});
 // MSVCIRT binary ofstream(path,0x82,openprot): the open truncates or creates
 // the file and close publishes its bytes, each with a change notification.
 // A missing directory or deferred file opens with descriptor -1. Bytes stay in
 // this session's namespace; onOutputClose receives each closed file's path and
 // bytes for durable storage (browser-native-playscene-storage.js).
 const outputs=new WeakMap();
 // CRT fopen(path,"wb") (WriteDIB 43cd10, the photo files): a missing directory
 // or a directory/deferred path fails with ERROR_PATH_NOT_FOUND (3) or
 // ERROR_ACCESS_DENIED (5); fclose publishes the bytes and calls onOutputClose.
 const written=new WeakMap();
 function openOutput(name){const display=normalize(name),k=display.toLowerCase(),parent=display.slice(0,display.lastIndexOf('\\'));if(!folders.has(key(parent))){lastError.value=3;return null;}if(loaders.delete(k))deferred.delete(k);if(folders.has(k)||deferred.has(k)||readOnlyFiles.has(k)){lastError.value=5;return null;}const file={flagc:0};written.set(file,{path:display,chunks:[],closed:false});mountFile({path:display,bytes:emptySnapshot,owned:true,stat:mounted.get(k)?.stat??null});return file;}
 Object.assign(hostServices,{
  constructNativeEditorFileOutput(path,mode,protection,virtual){if(mode!==0x82||protection!==openProtection||virtual!==1)fail('recovered binary ofstream ABI');const display=normalize(path),k=display.toLowerCase(),parent=display.slice(0,display.lastIndexOf('\\'));if(loaders.delete(k))deferred.delete(k);const wrapper=Object.create(null);const open=folders.has(key(parent))&&!folders.has(k)&&!deferred.has(k)&&!isReadOnlyPlayscenePath(display);Object.defineProperty(wrapper,'fileDescriptor',{value:open?nextDescriptor++:-1});outputs.set(wrapper,{path:display,chunks:[],closed:!open});if(open){const previous=mounted.get(k);mountFile({path:display,bytes:emptySnapshot,owned:true,stat:previous?.stat??null});}return wrapper;},
  writeNativeEditorFileOutput(output,bytes,count){const state=outputs.get(output);if(!state||state.closed)fail('live owned output stream');if(!(bytes instanceof Uint8Array)||!Number.isInteger(count)||count<0||count>bytes.length)fail('bounded ostream write');state.chunks.push(bytes.slice(0,count));},
  closeNativeEditorFileOutput(output){const state=outputs.get(output);if(!state)fail('owned output stream');if(state.closed)return;state.closed=true;const size=state.chunks.reduce((n,c)=>n+c.length,0),data=new Uint8Array(size);let at=0;for(const c of state.chunks){data.set(c,at);at+=c.length;}mountFile({path:state.path,bytes:data,stat:mounted.get(key(state.path))?.stat??null});if(onOutputClose)onOutputClose({path:state.path,bytes:data});},
  destroyNativeEditorFileOutput(output){hostServices.closeNativeEditorFileOutput(output);outputs.delete(output);}
 });
 // Measured local Windows FormatMessageA file-operation errors only. The
 // native caller supplies FORMAT_MESSAGE_FROM_SYSTEM and default-language400.
 function formatMessageA(flags,source,code,language,out,capacity,args){
  if(flags!==0x1000||(source!==null&&source!==0)||language!==0x400||(args!==null&&args!==0)||!(out instanceof Uint8Array)||!Number.isInteger(capacity)||capacity<0||capacity>out.length)fail('recovered file-error FormatMessageA ABI');
  const message=({2:'The system cannot find the file specified.\r\n',3:'The system cannot find the path specified.\r\n',5:'Access is denied.\r\n',32:'The process cannot access the file because it is being used by another process.\r\n',112:'There is not enough space on the disk.\r\n',183:'Cannot create a file when that file already exists.\r\n'})[code];if(message===undefined)fail('recovered file-error FormatMessageA code');
  if(capacity<=message.length){lastError.value=122;return 0;}write(out.subarray(0,capacity),message);return message.length;
 }
 hostServices.formatMessageA=formatMessageA;
 function supplyFile({path,bytes,owned=false}){const display=normalize(path),k=display.toLowerCase(),record=mounted.get(k);if(!deferred.has(k)||!(bytes instanceof Uint8Array)||bytes.length!==record.size)fail('deferred file bytes of its listed size');record.bytes=owned===true?keepSnapshot(bytes):copySnapshot(bytes);deferred.delete(k);crt.mountFile({path:display,bytes:record.bytes},true);}
 function subscribeDirectoryChanges(listener){if(typeof listener!=='function')fail('directory change listener');listeners.add(listener);return()=>listeners.delete(listener);}
 function readableBytes(path){
  const k=key(path);
  if(loaders.has(k))loadLazy(k);
  const record=mounted.get(k);
  if(record&&deferred.has(k))fail(`its deferred file ${path} to be loaded`);
  if(record&&guard!==null&&guard.head(k)!==null)guard.beyond(k,'fileBytes');
  return record?.bytes??null;
 }
 function fileMatches(path,expected){
  const bytes=readableBytes(path);
  if(!bytes||!(expected instanceof Uint8Array)||bytes.length!==expected.length)return false;
  for(let i=0;i<bytes.length;i++)if(bytes[i]!==expected[i])return false;
  return true;
 }
 const filesystem={hostServices,isReadOnlyPlayscenePath,fileBytes:path=>readableBytes(path)?.slice()??null,fileMatches,guardAssetFiles(value){if(value!==null&&(typeof value?.head!=='function'||typeof value.beyond!=='function'))fail('an asset guard with head and beyond');guard=value;},listFileNames:directory=>(children.get(key(directory))??[]).filter(row=>(row.attributes&16)===0).map(row=>row.name),createDirectory,mountFile,mountReadOnlyFile,removeFile,replacePetFile,moveFile,fileMoveError,fileExists:path=>mounted.has(key(path)),setLastError:value=>{lastError.value=value>>>0;},supplyFile,subscribeDirectoryChanges,directoryExists:path=>folders.has(key(path)),normalizePath:normalize,lastError,getLastError:()=>lastError.value,diagnostics:()=>({...crt.diagnostics(),openInputs,activeSearches,currentDirectory:cwd})};
 filesystemSnapshots.set(filesystem,mounted);return filesystem;
}
