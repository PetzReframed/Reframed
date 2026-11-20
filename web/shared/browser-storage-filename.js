// Filenames use the browser's exact Windows-1252 mapping. Each store applies its own
// filename rules before writing native paths. ASCII paths need no conversion table.
let decoder,encoded;
function filenameDecoder(){
 return decoder??=new TextDecoder('windows-1252');
}
function filenameBytes(){
 if(!encoded){
  const characters=filenameDecoder().decode(Uint8Array.from({length:256},(_,i)=>i));
  encoded=new Map(Array.from(characters,(character,i)=>[character,i]));
 }
 return encoded;
}

const nonAscii=/[^\x00-\x7f]/;
export function canEncodeStorageName(name){
 if(!nonAscii.test(name))return true;
 const bytes=filenameBytes();
 for(const character of name)if(!bytes.has(character))return false;
 return true;
}
// A single browser-selected filename that can pass losslessly to a native Open dialog.
export function canStageBrowserFilename(name){
 return typeof name==='string'&&name.length>0&&name!=='.'&&name!=='..'
  &&!/[\\/:*?"<>|\x00-\x1f\x7f-\x9f]/.test(name)&&canEncodeStorageName(name);
}
export function nativeStorageName(name){
 if(!nonAscii.test(name))return name;
 const bytes=filenameBytes();
 return Array.from(name,c=>String.fromCharCode(bytes.get(c))).join('');
}
export function browserStorageName(native){
 if(!nonAscii.test(native))return native;
 return filenameDecoder().decode(Uint8Array.from(native,c=>c.charCodeAt(0)));
}
