from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
OLD="function killTemp(area){const link=area.fieldc98,toy=link.fieldc;if(nil(toy))return;if(toy.execution.field3b64!==area)return;toyVirtual(toy,0x6c,1);clear(link);}"
def sources():
    path=ROOT/'web/petz/native-arabia-lifecycle.js';text=path.read_text()
    # Petz 4 Arabia has no entry toy. Keep its early return outside the observer
    # and require the complete original Petz 5 body to match after that guard.
    signature='function killTemp(area){'
    guard='if(world.restoredRoomSet?.Arabia)return;'
    guarded=OLD.replace(signature,signature+guard,1)
    assert text.count(guarded)==1,'Exact original KillTemp source or restored-room guard changed'
    replacement=OLD.replace(signature,'function killTempOriginal(area){',1)+'\n '+signature+guard+'return observeArabiaKillTemp(area,()=>killTempOriginal(area));}'
    result={'native-arabia-lifecycle.js':"import {observe as observeArabiaKillTemp} from '/__arabia/observer.mjs';\n"+text.replace(guarded,replacement)}

    lifecycle=result['native-arabia-lifecycle.js']
    prefix=' function initTemp(area){';assert lifecycle.count(prefix)==1
    lifecycle=lifecycle.replace(prefix,' function initTemp(area){return observeArabiaInit(world,area,()=>initTempOriginal(area));}\n function initTempOriginal(area){')
    selection='const drawn=(rand()>>>0)%5,index=TOYS.includes(world.forceNativeArabiaThemedToy)?TOYS.indexOf(world.forceNativeArabiaThemedToy):drawn;'
    assert lifecycle.count(selection)==1
    lifecycle=lifecycle.replace(selection,selection+'observeArabiaDraw(world,area,drawn,index);')
    result['native-arabia-lifecycle.js']="import {observe as observeArabiaInit,draw as observeArabiaDraw} from '/__arabia/control.mjs';\n"+lifecycle
    result['__arabia/genie-handle.mjs']=(Path(__file__).parent/'native-arabia-contained-genie-handle.mjs').read_text(encoding='utf8')
    result['__arabia/control.mjs']=(Path(__file__).parent/'native-arabia-contained-control.mjs').read_text(encoding='utf8')
    result['__arabia/persistence.mjs']=(Path(__file__).parent/'native-arabia-contained-persistence.mjs').read_text(encoding='utf8')
    name='browser-native-application.js';body=(ROOT/'web'/('shared' if (ROOT/'web'/'shared'/name).is_file() else 'petz')/name).read_text(encoding='utf8');anchor='if(result.captured)worldCheckpoint.accept();';assert body.count(anchor)==1
    result[name]="import {checkpoint as arabiaCheckpoint} from '/__arabia/persistence.mjs';\n"+body.replace(anchor,anchor+"if(result.captured)arabiaCheckpoint(world,()=>optionStorage.getItem(storageNamespace+':world-checkpoint.v1'));")
    name='native-host-saved-objects.js';body=(ROOT/'web'/('shared' if (ROOT/'web'/'shared'/name).is_file() else 'petz')/name).read_text(encoding='utf8')
    pairs=[(' function load(host){'," function load(host){return arabiaLoad(world,host,()=>({heap:nativeRuntimeMemoryFor(host),namespace:nativeSavedHostReadName(host)??text(host.field9)}),()=>arabiaOriginalLoad(host));}\n function arabiaOriginalLoad(host){"),('actor.execution.field3694=savedIdentity.id;','actor.execution.field3694=savedIdentity.id;arabiaRow(world,heap,host,actor,savedRow,i);'),("use('ensureNativeHostLoadedAlpoId',a=>createNativeAlpoInitialization(a,world).ensureUniqueId(),actor);","use('ensureNativeHostLoadedAlpoId',a=>createNativeAlpoInitialization(a,world).ensureUniqueId(),actor);arabiaStage(actor,'resolved');"),('const receiver=views.record(12,4).field0;',"const receiver=views.record(12,4).field0;arabiaStage(actor,'beforeInit');"),('}));parent(receiver,actor);','}));arabiaParent(world,heap,receiver,actor,()=>parent(receiver,actor));')]
    for old,new in pairs:
        assert body.count(old)==1,(name,old);body=body.replace(old,new)
    result[name]="import {observeLoad as arabiaLoad,beginRow as arabiaRow,stage as arabiaStage,observeParent as arabiaParent} from '/__arabia/persistence.mjs';\n"+body
    name='native-alpo-initialization.js';body=(ROOT/'web'/('shared' if (ROOT/'web'/'shared'/name).is_file() else 'petz')/name).read_text(encoding='utf8')
    # Observe the completed collision scan before any ID reassignment decision.
    old='    if (collision ||';assert body.count(old)==1
    body=body.replace(old,"    arabiaIdentity(actor,collision,actor.execution.field3694,registry.minimumId);\n"+old)
    old='      state().field3694 = word(use("getUniqueAlpoInitializationId", ids.getUniqueId, start));';assert body.count(old)==1
    body=body.replace(old,old+'arabiaAssigned(actor,start,actor.execution.field3694);')
    result[name]="import {identity as arabiaIdentity,assigned as arabiaAssigned} from '/__arabia/persistence.mjs';\n"+body
    return result
