// Explicit test-process inventory only; all runtime behavior remains unchanged.
import {readFile} from 'node:fs/promises';
const marker='export const NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY = ';
const rows=JSON.parse(await readFile(new URL('./inventory.json',import.meta.url),'utf8'));
export async function load(url,context,nextLoad){
 const loaded=await nextLoad(url,context);
 if(!url.endsWith('/web/petz/native-family-room-toy-resource-inventory.js'))return loaded;
 const source=Buffer.from(loaded.source).toString('utf8'),index=source.indexOf(marker);
 if(index<0)throw Error('Candidate requires the explicit family inventory export');
 const base=JSON.parse(source.slice(index+marker.length).trim().replace(/;$/,''));
 for(const row of rows){const old=base.find(r=>r.container===row.container);if(old){if(JSON.stringify(old)!==JSON.stringify(row))throw Error('Candidate conflicts with published metadata');}else base.push(row);}
 return{...loaded,source:source.slice(0,index)+marker+JSON.stringify(base)+';'};
}
