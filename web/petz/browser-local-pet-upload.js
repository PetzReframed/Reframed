// Prepare preselected Local Files uploads for the native importer's file chooser.
import {canStageBrowserFilename,nativeStorageName} from '../shared/browser-storage-filename.js';

export function prepareLocalPetImportFiles(given){
 if(given==null)return null;
 if(!Array.isArray(given)||given.length<1||given.length>3)return undefined;
 const files=[];
 for(const file of given){
  const name=file?.name;
  if(!canStageBrowserFilename(name)||name.length>200)return undefined;
  if(!(file.bytes instanceof Uint8Array)||!file.bytes.length||file.bytes.length>16777216)return undefined;
  files.push({name:nativeStorageName(name),bytes:file.bytes,mtime:Number.isFinite(file.mtime)?file.mtime:Date.now()});
 }
 return files;
}
