from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
HERE=Path(__file__).resolve().parent

def transformed():
 s=(ROOT/'web/petz/native-bird-feeder.js').read_text(encoding='utf8')
 for old,new in [
  (' function grabbed(actor,name){'," function grabbed(actor,name){return observe(world,'pickup',actor,()=>originalGrabbed(actor,name));}\n function originalGrabbed(actor,name){"),
  (' function dropped(actor,first,second,module=actor.execution.field0.module){'," function dropped(...args){return observe(world,'drop',args[0],()=>originalDropped(...args));}\n function originalDropped(actor,first,second,module=actor.execution.field0.module){"),
  (' function deleteActor(actor,flags=1,table=actor.execution.field0){'," function deleteActor(...args){return observe(world,'delete',args[0],()=>originalDeleteActor(...args));}\n function originalDeleteActor(actor,flags=1,table=actor.execution.field0){")]:
  assert s.count(old)==1,old
  s=s.replace(old,new)
 return "import {observe} from '/__feeder/observer.mjs';\n"+s
