from pathlib import Path
from tests.petz.native_arabia_host_gift_source import sources as base_sources
ROOT=Path(__file__).resolve().parents[2];HERE=Path(__file__).resolve().parent
GIFTS=('Ruby','Diamond','Emerald','Sapphire','DoubloonA','DoubloonB','DoubloonC')
def lifecycle(text):
 def change(old,new):
  nonlocal text
  assert text.count(old)==1,old
  text=text.replace(old,new)
 change(' function makeHost(area){',' function makeHost(area){return giftObserve(world,area,()=>makeHostOriginal(area));}\n function makeHostOriginal(area){')
 change('  if(rand()%100>=50)return;let toy=null;',"  const goalRoll=rand()%100;if(!giftGate(world,'goal',goalRoll,goalRoll<50))return;let toy=null;")
 change('  if(rand()%100<10)toy=giveGift(host,GIFTS[(rand()>>>0)%7]);',"  const giftRoll=rand()%100;if(giftGate(world,'gift',giftRoll,giftRoll<10)){const draw=rand()>>>0;toy=giveGift(host,GIFTS[giftChoice(world,draw,draw%7)]);}")
 change('createNativeGoalInsertion(host,world).addGoal(manager,goal); //GoalManager +10',"giftGoal(world,goal,toy);createNativeGoalInsertion(host,world).addGoal(manager,goal); //GoalManager +10")
 change('createNativeToyUpdateVirtuals(world)(toy,toy.execution.field0,0x274,host);return toy;',"createNativeToyUpdateVirtuals(world)(toy,toy.execution.field0,0x274,host);giftAttachment(world,host,toy,ball);return toy;")
 change('if(slot===0x7c){createWideSouthSeasWaveContact(world).retire(area);invoke(area,area.field0,0x13c);return createNativeFamilyRoomLifecycle(world).exit(area);}', 'if(slot===0x7c)return giftExit(world,area,()=>{createWideSouthSeasWaveContact(world).retire(area);invoke(area,area.field0,0x13c);return createNativeFamilyRoomLifecycle(world).exit(area);});')
 return "import {observe as giftObserve,gate as giftGate,choice as giftChoice,goal as giftGoal,attachment as giftAttachment,exit as giftExit} from '/__arabiaGift/control.mjs';\n"+text

def sources():
 result=base_sources();del result['native-arabia-lifecycle.js']
 result['native-south-seas-lifecycle.js']=lifecycle((ROOT/'web/petz/native-south-seas-lifecycle.js').read_text(encoding='utf8'))
 original="['Ruby','Diamond','Emerald','Sapphire','ScarabA','ScarabB']"
 assert result['__arabiaGift/control.mjs'].count(original)==1
 result['__arabiaGift/control.mjs']=result['__arabiaGift/control.mjs'].replace(original,repr(list(GIFTS)))
 return result
