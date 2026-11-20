from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
def sources():
    name='native-back-yard-props.js'
    body=(ROOT/'web'/('shared' if (ROOT/'web'/'shared'/name).is_file() else 'petz')/name).read_text(encoding='utf8')
    changes=[
      (' function start(actor,count){', ' function start(actor,count){return blindsCall(world,actor,"start",()=>originalStart(actor,count),count);}\n function originalStart(actor,count){'),
      (' function reset(actor){', ' function reset(actor){return blindsCall(world,actor,"reset",()=>originalReset(actor));}\n function originalReset(actor){'),
      (' function propAfterUpdate(actor){', ' function propAfterUpdate(actor){return blindsCall(world,actor,"update",()=>originalPropAfterUpdate(actor));}\n function originalPropAfterUpdate(actor){'),
      (' function deleteActor(actor,flags=1){', ' function deleteActor(actor,flags=1){return blindsCall(world,actor,"delete",()=>originalDeleteActor(actor,flags));}\n function originalDeleteActor(actor,flags){')]
    for old,new in changes:
        assert body.count(old)==1,(name,old,body.count(old))
        body=body.replace(old,new)
    result={name:"import {blindsCall} from '/__blinds/observer.mjs';\n"+body}
    drawing=(ROOT/'web/petz/native-toy-drawing.js').read_text(encoding='utf8')
    old=' function drawAlpo(value,clip,bounds,destination,_flags){'
    assert drawing.count(old)==1
    drawing=drawing.replace(old,' function drawAlpo(value,clip,bounds,destination,_flags){return blindsCall(world,value,"draw",()=>originalDrawAlpo(value,clip,bounds,destination,_flags),{clip,bounds});}\n function originalDrawAlpo(value,clip,bounds,destination,_flags){')
    result['native-toy-drawing.js']="import {blindsCall} from '/__blinds/observer.mjs';\n"+drawing
    return result
