from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
def sources():
 changes={
  'native-enchanted-box-input.js':[
   (' function* runClicksTask(actor){',' function* runClicksTask(actor){return yield* boxTask(world,actor,"input",()=>originalClicksTask(actor));}\n function* originalClicksTask(actor){')],
  'native-enchanted-box-phases.js':[
   (' function* updateTask(actor){',' function* updateTask(actor){return yield* boxTask(world,actor,"update",()=>originalUpdateTask(actor));}\n function* originalUpdateTask(actor){'),
   (' function invoke(actor,table,slot,...args){',' function invoke(actor,table,slot,...args){return boxSound(world,actor,slot,args,()=>originalInvoke(actor,table,slot,...args));}\n function originalInvoke(actor,table,slot,...args){'),
   ('films.selectNamed(s.field3c24,selectedGroup);','boxGroup(world,actor,selectedGroup,()=>films.selectNamed(s.field3c24,selectedGroup));'),
   ("films.selectNamed(film,s.flag3c91!==0?'SpinA':'RestA');", "boxGroup(world,actor,s.flag3c91!==0?'SpinA':'RestA',()=>films.selectNamed(film,s.flag3c91!==0?'SpinA':'RestA'));")],
  'native-sound-named-playback.js':[
   (' function play(actor,out,name,fx,owner){',' function play(actor,out,name,fx,owner){return boxNamed(world,actor,name,fx,()=>originalPlay(actor,out,name,fx,owner));}\n function originalPlay(actor,out,name,fx,owner){')],
  'native-enchanted-box-destruction.js':[
   (' function stopMine(actor){',' function stopMine(actor){return boxCall(world,actor,"stop",()=>originalStopMine(actor));}\n function originalStopMine(actor){'),
   ("call('invokeNativeSoundBuffer',buffer,buffer.field0,0x48)","boxBuffer(world,buffer,0x48,()=>call('invokeNativeSoundBuffer',buffer,buffer.field0,0x48))"),
   ("call('invokeNativeSoundBuffer',live,live.field0,0x34,0);","boxBuffer(world,live,0x34,()=>call('invokeNativeSoundBuffer',live,live.field0,0x34,0));")],
 }
 out={}
 for name,pairs in changes.items():
  body=(ROOT/'web'/('shared' if (ROOT/'web'/'shared'/name).is_file() else 'petz')/name).read_text(encoding='utf8')
  for old,new in pairs:
   assert body.count(old)==1,(name,old,body.count(old));body=body.replace(old,new)
  out[name]="import {boxTask,boxSound,boxGroup,boxNamed,boxCall,boxBuffer} from '/__nursery-box/observer.mjs';\n"+body
 return out
