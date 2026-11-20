import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

// Packets that hold the Family Room toy packet (63,234,456 bytes of JSON and
// growing) are written by the child to a temporary file, so no stdout
// maxBuffer can truncate them. source is Python that binds `packet`.
export function loadNativePythonPacket(source){
 const root=fileURLToPath(new URL('../..',import.meta.url)),dir=mkdtempSync(join(tmpdir(),'petz-packet-')),file=join(dir,'packet.json');
 try{
  const result=spawnSync(`${root}/.venv/Scripts/python.exe`,['-c',`${source}\nimport json,sys,pathlib;pathlib.Path(sys.argv[1]).write_text(json.dumps(packet))`,file],{cwd:root,encoding:'utf8'});
  assert.equal(result.status,0,result.stderr||String(result.error));
  return JSON.parse(readFileSync(file,'utf8'));
 }finally{rmSync(dir,{recursive:true,force:true});}
}

export function loadNativeFamilyRoomToyPacket(){
 return loadNativePythonPacket('from server.petz.import_assets import load_project_assets;from server.petz.native_family_room_toy_resources import native_family_room_toy_resource_packet;packet=native_family_room_toy_resource_packet(load_project_assets())');
}
