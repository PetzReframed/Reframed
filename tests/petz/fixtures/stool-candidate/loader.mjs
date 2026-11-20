// Test-process-only catalog overlay. Original code, resources and RNG are unchanged.
import {readFile} from 'node:fs/promises';
const row=JSON.parse(await readFile(new URL('./stool-resource-row.json',import.meta.url),'utf8'));
export async function load(url,context,nextLoad){
 const loaded=await nextLoad(url,context);
 if(!url.endsWith('/web/petz/native-family-room-toy-resource-inventory.js'))return loaded;
 let source=Buffer.from(loaded.source).toString('utf8');
 if(!source.includes(JSON.stringify(row.container))){const at=source.lastIndexOf(']');source=source.slice(0,at)+','+JSON.stringify(row)+source.slice(at);}
 return{...loaded,source};
}
