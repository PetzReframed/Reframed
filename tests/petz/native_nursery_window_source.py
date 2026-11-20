from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
def source():
 s=(ROOT/'web/petz/native-nursery-prop-phases.js').read_text(encoding='utf8')
 changes=[
 (' function virtual(actor,table,slot,...args){'," function virtual(actor,table,slot,...args){return nurserySound(world,actor,slot,args,()=>originalVirtual(actor,table,slot,...args));}\n function originalVirtual(actor,table,slot,...args){"),
 (" function* updateTask(actor,kind,module=actor.execution.field0.module){", " function* updateTask(actor,kind,module=actor.execution.field0.module){return yield* nurseryUpdate(world,actor,kind,row=>originalUpdateTask(actor,kind,module,row));}\n function* originalUpdateTask(actor,kind,module,observedRow){"),
 ('selected=s.field3c24;selected.field112=index;', 'selected=s.field3c24;nurseryGroup(world,actor,observedRow,name,index);selected.field112=index;'),
 (' function clicks(actor,kind){', ' function clicks(actor,kind){return nurseryClick(world,actor,kind,()=>originalClicks(actor,kind));}\n function originalClicks(actor,kind){'),
 ("if(world.notifyNativeNurseryPropEvent===undefined)createNativeAlpoDestruction(world).notify(event,actor,empty,0);else call('notifyNativeNurseryPropEvent',event,actor,empty,0);", "nurseryNotify(world,actor,event,empty,()=>{if(world.notifyNativeNurseryPropEvent===undefined)return createNativeAlpoDestruction(world).notify(event,actor,empty,0);return call('notifyNativeNurseryPropEvent',event,actor,empty,0);});")]
 for a,b in changes:
  assert s.count(a)==1,(a,s.count(a));s=s.replace(a,b)
 return "import {nurserySound,nurseryUpdate,nurseryGroup,nurseryClick,nurseryNotify} from '/__nursery-window/observer.mjs';\n"+s

def persistence_sources():
 out={}
 name='browser-native-application.js';s=(ROOT/'web'/('shared' if (ROOT/'web'/'shared'/name).is_file() else 'petz')/name).read_text(encoding='utf8');old='if(result.captured)worldCheckpoint.accept();';assert s.count(old)==1
 out[name]="import {observeCheckpoint} from '/__nursery-window/persistence.mjs';\n"+s.replace(old,old+"if(result.captured)observeCheckpoint(world,heap,manager,()=>optionStorage.getItem(storageNamespace+':world-checkpoint.v1'));")
 name='native-host-saved-objects.js';s=(ROOT/'web'/('shared' if (ROOT/'web'/'shared'/name).is_file() else 'petz')/name).read_text(encoding='utf8')
 old=' function load(host){';assert s.count(old)==1;s=s.replace(old,' function load(host){return hostLoad(world,host,nativeRuntimeMemoryFor(host),record=>originalLoad(host,record));}\n function originalLoad(host,observedLoad){')
 old='}));parent(receiver,actor);';assert s.count(old)==1;s=s.replace(old,old+'loaded(world,host,heap,actor,observedLoad);')
 out[name]="import {hostLoad,loaded} from '/__nursery-window/persistence.mjs';\n"+s
 return out
