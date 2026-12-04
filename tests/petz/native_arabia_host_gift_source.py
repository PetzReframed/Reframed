from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];HERE=Path(__file__).resolve().parent

def lifecycle(text):
    def change(old,new):
        nonlocal text
        assert text.count(old)==1,old
        text=text.replace(old,new)
    change(' function makeHost(area){',' function makeHost(area){return giftObserve(world,area,()=>makeHostOriginal(area));}\n function makeHostOriginal(area){')
    change('  if(rand()%100>=5)return;let toy=null;',"  const goalRoll=rand()%100;if(!giftGate(world,'goal',goalRoll,goalRoll<5))return;let toy=null;")
    change('  if(rand()%100<100)toy=giveGem(host,GEMS[(rand()>>>0)%6]);',"  const gemRoll=rand()%100;if(giftGate(world,'gift',gemRoll,gemRoll<100)){const draw=rand()>>>0;toy=giveGem(host,GEMS[giftChoice(world,draw,draw%6)]);}")
    change('createNativeGoalInsertion(host,world).addGoal(manager,goal); //GoalManager +10',"giftGoal(world,goal,toy);createNativeGoalInsertion(host,world).addGoal(manager,goal); //GoalManager +10")
    change('createNativeToyUpdateVirtuals(world)(toy,toy.execution.field0,0x274,host);return toy;',"createNativeToyUpdateVirtuals(world)(toy,toy.execution.field0,0x274,host);giftAttachment(world,host,toy,ball);return toy;")
    change(' function exit(area){'," function exit(area){return giftExit(world,area,()=>exitOriginal(area));}\n function exitOriginal(area){")
    return "import {observe as giftObserve,gate as giftGate,choice as giftChoice,goal as giftGoal,attachment as giftAttachment,exit as giftExit} from '/__arabiaGift/control.mjs';\n"+text

def sources():
    result={'native-arabia-lifecycle.js':lifecycle((ROOT/'web/petz/native-arabia-lifecycle.js').read_text(encoding='utf8')),'__arabiaGift/control.mjs':(HERE/'native-arabia-host-gift-control.mjs').read_text(encoding='utf8').replace("'../../web/","'/"),'__arabiaGift/persistence.mjs':(HERE/'native-arabia-host-gift-persistence.mjs').read_text(encoding='utf8')}
    name='browser-native-application.js';body=(ROOT/'web'/('shared' if (ROOT/'web'/'shared'/name).is_file() else 'petz')/name).read_text(encoding='utf8');anchor='if(result.captured)worldCheckpoint.accept();';assert body.count(anchor)==1
    result[name]="import {checkpoint as arabiaCheckpoint} from '/__arabiaGift/persistence.mjs';\n"+body.replace(anchor,anchor+"if(result.captured)arabiaCheckpoint(world,()=>optionStorage.getItem(storageNamespace+':world-checkpoint.v1'));")
    name='native-host-saved-objects.js';body=(ROOT/'web'/('shared' if (ROOT/'web'/'shared'/name).is_file() else 'petz')/name).read_text(encoding='utf8')
    pairs=[(' function load(host){'," function load(host){return arabiaLoad(world,host,()=>({heap:nativeRuntimeMemoryFor(host),namespace:nativeSavedHostReadName(host)??text(host.field9)}),()=>arabiaOriginalLoad(host));}\n function arabiaOriginalLoad(host){"),('actor.execution.field3694=savedIdentity.id;','actor.execution.field3694=savedIdentity.id;arabiaRow(world,heap,host,actor,savedRow,i);'),("use('ensureNativeHostLoadedAlpoId',a=>createNativeAlpoInitialization(a,world).ensureUniqueId(),actor);","use('ensureNativeHostLoadedAlpoId',a=>createNativeAlpoInitialization(a,world).ensureUniqueId(),actor);arabiaStage(actor,'resolved');"),('const receiver=views.record(12,4).field0;',"const receiver=views.record(12,4).field0;arabiaStage(actor,'beforeInit');"),('}));parent(receiver,actor);','}));arabiaParent(world,heap,receiver,actor,()=>parent(receiver,actor));')]
    for old,new in pairs:
        assert body.count(old)==1,(name,old);body=body.replace(old,new)
    result[name]="import {observeLoad as arabiaLoad,beginRow as arabiaRow,stage as arabiaStage,observeParent as arabiaParent} from '/__arabiaGift/persistence.mjs';\n"+body
    name='native-alpo-initialization.js';body=(ROOT/'web'/('shared' if (ROOT/'web'/'shared'/name).is_file() else 'petz')/name).read_text(encoding='utf8')
    # Observe the completed collision scan before any ID reassignment decision.
    old='    if (collision ||';assert body.count(old)==1
    body=body.replace(old,"    arabiaIdentity(actor,collision,actor.execution.field3694,registry.minimumId);\n"+old)
    old='      state().field3694 = word(use("getUniqueAlpoInitializationId", ids.getUniqueId, start));';assert body.count(old)==1
    body=body.replace(old,old+'arabiaAssigned(actor,start,actor.execution.field3694);')
    result[name]="import {identity as arabiaIdentity,assigned as arabiaAssigned} from '/__arabiaGift/persistence.mjs';\n"+body
    return result
