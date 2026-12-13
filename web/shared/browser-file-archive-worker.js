// Only the import worker loads the decoder. No archive path becomes a filesystem path.
import libarchive from '../vendor/libarchive.js';
import {importPath,IMPORT_LIMITS} from './browser-file-import.js';

export async function unpackArchive(bytes,fileBytes,remaining,wasmBinary){
 const lib=await libarchive({wasmBinary,locateFile:()=>new URL('../vendor/libarchive.wasm',import.meta.url).href});
 const string=name=>lib.cwrap('archive_'+name,'string',['number']);
 const error=string('error_string'),path=string('entry_pathname_utf8');
 const archive=lib._archive_read_new(),source=lib._malloc(bytes.length),buffer=lib._malloc(65536);
 const files=[],seen=new Set();
 try{
  if(!source||!buffer||!archive)throw Error('limit');
  lib.HEAPU8.set(bytes,source);
  lib._archive_read_support_filter_all(archive);
  lib._archive_read_support_format_all(archive);
  if(lib._archive_read_open_memory(archive,source,bytes.length))throw Error('archive');
  for(let count=0;;count++){
   const entry=lib._archive_read_next_entry(archive);
   if(!entry){if(error(archive)||!files.length)throw Error('archive');break;}
   if(count>=IMPORT_LIMITS.entries)throw Error('limit');
   if(lib._archive_entry_is_encrypted(entry))throw Error('encrypted');
   const name=path(entry);
   if(!name)throw Error('archive');
   const type=lib._archive_entry_filetype(entry);
   if(type!==0o100000&&type!==0o040000||lib._archive_entry_hardlink_utf8(entry))throw Error('path');
   if(type===0o040000){
    if(name!=='./')importPath(name.replace(/\/$/,'')+'/file');
    continue;
   }
   const parts=importPath(name),key=parts.join('/').toLowerCase();
   if(seen.has(key))throw Error('path');
   seen.add(key);
   const size=Number(lib._archive_entry_size(entry));
   if(size<0||size>fileBytes||size>remaining.bytes||files.length>=remaining.files)throw Error('limit');
   remaining.bytes-=size;
   const data=new Uint8Array(size);
   let used=0;
   for(;;){
    const n=lib._archive_read_data(archive,buffer,65536);
    if(n<0||used+n>size)throw Error('archive');
    if(!n)break;
    data.set(lib.HEAPU8.subarray(buffer,buffer+n),used);
    used+=n;
   }
   if(used!==size)throw Error('archive');
   files.push({parts,data});
  }
  return files;
 }finally{
  lib._archive_read_free(archive);lib._free(buffer);lib._free(source);
 }
}

if(typeof WorkerGlobalScope!=='undefined')self.onmessage=async({data:{file,fileBytes,remaining}})=>{
 try{
  const files=await unpackArchive(new Uint8Array(await file.arrayBuffer()),fileBytes,remaining);
  self.postMessage({files},files.map(row=>row.data.buffer));
 }catch(error){self.postMessage({error:error.message});}
};
