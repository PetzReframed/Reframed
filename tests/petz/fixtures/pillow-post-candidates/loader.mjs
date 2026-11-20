// Explicit test-process-only resource inventory, not a runtime behavior override.
import {readFile} from 'node:fs/promises';
const rows=JSON.parse(await readFile(new URL('./inventory.json',import.meta.url),'utf8'));
const inventoryText=await readFile(new URL('../../../../web/petz/native-family-room-toy-resource-inventory.js',import.meta.url),'utf8');
const base=JSON.parse(inventoryText.split('export const NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY = ')[1].trim().replace(/;$/,''));
const all=[...base,...rows.filter(r=>!base.some(b=>b.container===r.container))],limit=all.reduce((n,m)=>n+m.resources.reduce((n,r)=>n+r.size,0),8076),count=all.reduce((n,m)=>n+m.resources.length,1);
export async function load(url,context,nextLoad){const loaded=await nextLoad(url,context);if(!['/web/petz/native-family-room-toy-resources.js','/web/petz/native-fixed-resources.js','/web/petz/native-family-room-toy-resource-inventory.js'].some(suffix=>url.endsWith(suffix)))return loaded;let source=Buffer.from(loaded.source).toString('utf8');
 if(url.endsWith('/web/petz/native-family-room-toy-resources.js'))return{...loaded,source:source.replace("scope:'family-room-toy-resources'","maxTotalBytes:"+limit+",scope:'family-room-toy-resources'")};
 if(url.endsWith('/web/petz/native-fixed-resources.js'))return{...loaded,source:source.replace('count>768','count>'+Math.max(768,count))};
 if(url.endsWith('/web/petz/native-family-room-toy-resource-inventory.js'))return{...loaded,source:inventoryText.slice(0,inventoryText.indexOf('export const NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY = '))+'export const NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY = '+JSON.stringify(all)+';'};
 return loaded;
}
