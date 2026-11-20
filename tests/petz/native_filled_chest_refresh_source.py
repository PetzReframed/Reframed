from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
HERE=Path(__file__).resolve().parent

def transformed():
 result={}
 for name,old,new in [
 ('native-host-saved-objects.js',' function load(host){'," function load(host){return observe(world,'load',host,()=>originalLoad(host));}\n function originalLoad(host){"),
 ('native-south-seas-lifecycle.js',' function initTemp(area){'," function initTemp(area){return observe(world,'initTemp',area,()=>originalInitTemp(area));}\n function originalInitTemp(area){")]:
  s=(ROOT/'web'/('shared' if (ROOT/'web'/'shared'/name).is_file() else 'petz')/name).read_text(encoding='utf-8');assert s.count(old)==1,name
  result[name]="import {observe} from '/__chest/fixture.mjs';\n"+s.replace(old,new)
 name='browser-native-application.js';s=(ROOT/'web'/('shared' if (ROOT/'web'/'shared'/name).is_file() else 'petz')/name).read_text(encoding='utf-8');old='if(result.captured)worldCheckpoint.accept();';assert s.count(old)==1
 result[name]="import {observeCheckpoint} from '/__chest/fixture.mjs';\n"+s.replace(old,old+"if(result.captured)observeCheckpoint(world,heap,manager,()=>optionStorage.getItem(storageNamespace+':world-checkpoint.v1'));")
 return result
