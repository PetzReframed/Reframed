from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
HERE=Path(__file__).resolve().parent
ANCHORS={
 'native-south-seas-lifecycle.js':(' function killTemp(area){'," function killTemp(...args){return observe(world,'kill',args[0],args,()=>originalKillTemp(...args));}\n function originalKillTemp(area){"),
 'native-adoption-toy-destruction.js':(' function deleteActor(actor,flags,table=actor.execution.field0){'," function deleteActor(...args){return observe(world,'delete',args[0],args,()=>originalDeleteActor(...args));}\n function originalDeleteActor(actor,flags,table=actor.execution.field0){"),
 'native-family-room-toy-destruction.js':(' function deleteActor(actor,flags,table=actor.execution.field0){'," function deleteActor(...args){return observe(world,'delete',args[0],args,()=>originalDeleteActor(...args));}\n function originalDeleteActor(actor,flags,table=actor.execution.field0){"),
 'native-host-object-saving.js':(' function save(host,persist,selection=null){'," function save(...args){return observe(world,'save',args[0],args,()=>originalSave(...args));}\n function originalSave(host,persist,selection=null){"),
 'native-actor-removal.js':(' function removeAlpo(actor,value){'," function removeAlpo(...args){return observe(world,'remove',args[0],args,()=>originalRemoveAlpo(...args));}\n function originalRemoveAlpo(actor,value){"),
}
def transformed():
 result={}
 for name,(old,new)in ANCHORS.items():
  s=(ROOT/'web'/('shared' if (ROOT/'web'/'shared'/name).is_file() else 'petz')/name).read_text(encoding='utf8');assert s.count(old)==1,name
  if name=='native-host-object-saving.js':
   oldRemove=" const remove=name=>(caseOptions??=createNativeCaseOptions(world)).removeOption(world.global6658d0,name);"
   newRemove=" const remove=name=>observeOption(world,name,()=>(caseOptions??=createNativeCaseOptions(world)).removeOption(world.global6658d0,name));"
   assert s.count(oldRemove)==1;s=s.replace(oldRemove,newRemove)
  result[name]="import {observe,observeOption} from '/__chest/observer.mjs';\n"+s.replace(old,new)
 return result
