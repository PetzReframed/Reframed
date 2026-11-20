from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
HERE=Path(__file__).resolve().parent

def transformed():
 name='native-toy-update-virtuals.js';s=(ROOT/'web'/('shared' if (ROOT/'web'/'shared'/name).is_file() else 'petz')/name).read_text(encoding='utf8')
 old='if(slot===0x19c){createNativeSimpleClock(world).dropped(actor,...args);const b=nativeRuntimeMemoryFor(actor).bytes(actor);new DataView(b.buffer,b.byteOffset,b.length).setInt16(0x3c7c,0,true);return;}'
 assert s.count(old)==1
 body=old[len('if(slot===0x19c){'):-1]
 s=s.replace(old,'if(slot===0x19c){return observeDrop(world,actor,()=>{'+body+'});}')
 result={name:"import {observeDrop} from '/__cuckoo/fixture.mjs';\n"+s}
 name='browser-native-application.js';s=(ROOT/'web'/('shared' if (ROOT/'web'/'shared'/name).is_file() else 'petz')/name).read_text(encoding='utf8');old='if(result.captured)worldCheckpoint.accept();';assert s.count(old)==1
 result[name]="import {observeCheckpoint} from '/__cuckoo/fixture.mjs';\n"+s.replace(old,old+"if(result.captured)observeCheckpoint(world,heap,manager,()=>optionStorage.getItem(storageNamespace+':world-checkpoint.v1'));")
 return result
