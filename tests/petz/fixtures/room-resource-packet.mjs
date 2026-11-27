import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {createFixedNativeResourceProvider} from '../../../web/petz/native-fixed-resources.js';

const digest=bytes=>createHash('sha256').update(bytes).digest('hex');

// Keep resource identities and ordering. Each authored row has its own bytes and offset.
export function roomResourceFixture({room,scope=`${room}-startup-resources`,inventory,label,fromPayload,resourceBytes,useInventoryOwner=false,retailArgs=[]}) {
 const deferred={version:1,scope,modules:inventory.map(module=>({...module,
  resources:module.resources.map(resource=>({...resource,encoded:null}))}))};
 if(process.env.PETZ_VERIFY_RETAIL==='1'){
  const root=fileURLToPath(new URL('../../..',import.meta.url));
  const python=process.env.PETZ_TEST_PYTHON || process.env.PYTHON || (process.platform==='win32'?`${root}/.venv/Scripts/python.exe`:'python3');
  const stem=room.replaceAll('-','_');
  const result=spawnSync(python,['-c',`import json,sys;from server.petz.import_assets import load_project_assets;from server.petz.native_${stem}_resources import native_${stem}_resource_packet as packet;print(json.dumps(packet(load_project_assets(),*sys.argv[1:])))`,...retailArgs],{cwd:root,encoding:'utf8',maxBuffer:64*1024*1024});
  assert.equal(result.status,0,result.error?.message || result.stderr);
  return {payload:JSON.parse(result.stdout),create:fromPayload,deferred};
 }
 const modules=inventory.map(({container,resources,size,sha256},moduleIndex)=>{
  const chunks=[];
  let offset=0;
  const rows=resources.map(({name,type,language},index)=>{
   const bytes=Buffer.from(resourceBytes?.({type,name,moduleIndex}) ?? [0x41,moduleIndex,index,0x57]);
   chunks.push(bytes);
   const row={name,type,language,offset,size:bytes.length,sha256:digest(bytes),encoded:bytes.toString('base64')};
   offset+=bytes.length;
   return row;
  });
  const bytes=Buffer.concat(chunks);
  // Native Editor dispatch uses the inventory's owner identity; only the resource rows are fixtures.
  return {container,size:useInventoryOwner?size:bytes.length,sha256:useInventoryOwner?sha256:digest(bytes),resources:rows};
 });
 const expected=modules.map(module=>({...module,resources:module.resources.map(({encoded,...row})=>row)}));
 return {payload:{version:1,scope,modules},create:createFixedNativeResourceProvider({inventory:expected,scope,label}).fromPayload,deferred};
}
