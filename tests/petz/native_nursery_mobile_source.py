from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]

def sources():
    changes={
      'native-nursery-prop-phases.js':[
        (' function virtual(actor,table,slot,...args){', ' function virtual(actor,table,slot,...args){return mobileSound(world,actor,slot,args,()=>originalVirtual(actor,table,slot,...args));}\n function originalVirtual(actor,table,slot,...args){'),
        (' function* updateTask(actor,kind,module=actor.execution.field0.module){', ' function* updateTask(actor,kind,module=actor.execution.field0.module){return yield* mobileUpdate(world,actor,kind,()=>originalUpdateTask(actor,kind,module));}\n function* originalUpdateTask(actor,kind,module){'),
        (' function clicks(actor,kind){',' function clicks(actor,kind){return mobileCall(world,actor,kind,"click",()=>originalClicks(actor,kind));}\n function originalClicks(actor,kind){'),
        ('createNativeDownloadAreaSound(world).stop(s);','mobileCall(world,actor,kind,"stop",()=>createNativeDownloadAreaSound(world).stop(s));'),
        ("if(mode===2){playback.selectNamed(film,'TurnA');", "if(mode===2){mobileGroup(world,actor,'TurnA',()=>playback.selectNamed(film,'TurnA'));"),
        ("if(mode===1){playback.selectNamed(film,'TurnA');", "if(mode===1){mobileGroup(world,actor,'TurnA',()=>playback.selectNamed(film,'TurnA'));"),
        ("playback.selectNamed(s.field3c24,'StartA');", "mobileGroup(world,actor,'StartA',()=>playback.selectNamed(s.field3c24,'StartA'));"),
        ("playback.selectNamed(s.field3c24,'EndA');", "mobileGroup(world,actor,'EndA',()=>playback.selectNamed(s.field3c24,'EndA'));")],
      'native-nursery-props.js':[
        (' function destroyActor(actor,flags=1){',' function destroyActor(actor,flags=1){return mobileDestroy(world,actor,()=>originalDestroyActor(actor,flags));}\n function originalDestroyActor(actor,flags){')],
      'native-alpo-event-sound.js':[
        ("call('invokeNativeSoundBuffer',buffer,buffer.field0,0x48)","mobileBuffer(world,buffer,0x48,()=>call('invokeNativeSoundBuffer',buffer,buffer.field0,0x48))"),
        ("call('invokeNativeSoundBuffer',current,current.field0,0x34,0);","mobileBuffer(world,current,0x34,()=>call('invokeNativeSoundBuffer',current,current.field0,0x34,0));")],
    }
    result={}
    for name,pairs in changes.items():
        body=(ROOT/'web'/('shared' if (ROOT/'web'/'shared'/name).is_file() else 'petz')/name).read_text(encoding='utf8')
        for old,new in pairs:
            assert body.count(old)==1,(name,old,body.count(old))
            body=body.replace(old,new)
        result[name]="import {mobileSound,mobileUpdate,mobileCall,mobileDestroy,mobileGroup,mobileBuffer} from '/__nursery-mobile/observer.mjs';\n"+body
    return result
