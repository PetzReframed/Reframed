import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {python} from './game-files.mjs';

// Rebuild the shipped modules once, in memory. Only the startup and binding
// checks need complete shared rows. Keep the two hosted species separate.
const script=`
import copy, json
from server.petz.import_assets import load_project_assets
from server.petz.native_texture_resources import native_startup_resource_packet

store = load_project_assets()
store.root.source.warm([path.as_posix() for _, path in store.breeds.values()])
modules, packets, startup, hosted = {}, [], [], []
for breed, (_, path) in store.breeds.items():
    packet = native_startup_resource_packet(store, breed)
    if path.name in ('Calico.cat', 'Tabby.cat'):
        startup.append(copy.deepcopy(packet))
    if path.name in ('Pig.dog', 'Bunny.cat'):
        hosted.append(copy.deepcopy(packet))
    modules[path.name] = packet['breedModule'].pop('encoded')
    for index, module in enumerate(packet['modules']):
        for row in module['resources']:
            if not (index and row['type'] == 'LNZ'):
                del row['encoded']
    for key in ('restored', 'port'):
        for row in packet.get(key, []):
            del row['encoded']
    packets.append(packet)
print(json.dumps(dict(modules=modules, packets=packets, startup=startup, hosted=hosted)))
`;

let reference, setupFailure;
function converted(){
 if(setupFailure)throw setupFailure;
 if(!reference){
  try{
   const result=spawnSync(python,['-c',script],{cwd:new URL('../..',import.meta.url),encoding:'utf8',maxBuffer:256*1024*1024});
   assert.equal(result.status,0,result.stderr||String(result.error));
   reference=JSON.parse(result.stdout);
  }catch(error){setupFailure=error;throw error;}
 }
 return reference;
}
export const stock=name=>new Uint8Array(Buffer.from(converted().modules[name],'base64'));
export const serverPackets=()=>converted().packets;
export const startupPackets=()=>converted().startup;
export const hostedPackets=()=>converted().hosted;
