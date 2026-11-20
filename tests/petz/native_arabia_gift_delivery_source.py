from pathlib import Path
from tests.petz.native_arabia_host_gift_source import sources as accepted_sources
ROOT=Path(__file__).resolve().parents[2];HERE=Path(__file__).resolve().parent

def sources():
 out=accepted_sources()
 control=out['__arabiaGift/control.mjs'];anchor='b.gift=gift;b.giftOwner=h.owner(gift);';assert control.count(anchor)==1
 control=control.replace('b.attempt.completed=true;', 'b.attempt.completed=true;startDelivery();')
 out['__arabiaGift/control.mjs']="import {bind as bindDelivery,start as startDelivery} from '/__arabiaDelivery/observer.mjs';\n"+control.replace(anchor,anchor+'bindDelivery(world,host,gift);')
 out['__arabiaDelivery/observer.mjs']=(HERE/'native-arabia-gift-delivery-observer.mjs').read_text(encoding='utf8').replace("'../../web/","'/")
 name='native-goal-batch-3.js';body=(ROOT/'web'/('shared' if (ROOT/'web'/'shared'/name).is_file() else 'petz')/name).read_text(encoding='utf8');anchor=' function hostPassThrough(input,token){';assert body.count(anchor)==1
 out[name]="import {goal as observeDeliveryGoal} from '/__arabiaDelivery/observer.mjs';\n"+body.replace(anchor," function hostPassThrough(input,token){return observeDeliveryGoal(world,input,token,()=>originalHostPassThrough(input,token));}\n function originalHostPassThrough(input,token){")
 for name,kind,args in [('native-plan-drop-zone.js','plan','input,plan'),('native-pet-state-drop-sprite.js','state','input,enter,exit')]:
  body=(ROOT/'web'/('shared' if (ROOT/'web'/'shared'/name).is_file() else 'petz')/name).read_text(encoding='utf8');anchor=' function* executeTask('+args+'){';assert body.count(anchor)==1
  token='plan' if kind=='plan' else 'null'
  point='(yield* vTask(0x678,78,0));' if kind=='plan' else 'if(s.field3068&(1<<3)){'
  assert body.count(point)==1
  body=body.replace(point,("deliveryBranch('action78',world,actor);"+point) if kind=='plan' else (point+"deliveryBranch('event3',world,actor);"))
  out[name]="import {branch as deliveryBranch,task as observeDeliveryTask} from '/__arabiaDelivery/observer.mjs';\n"+body.replace(anchor," function* executeTask("+args+"){return yield* observeDeliveryTask('"+kind+"',world,input,"+token+",()=>originalExecuteTask("+args+"));}\n function* originalExecuteTask("+args+"){")
 name='native-petting-cleanup.js';body=(ROOT/'web'/('shared' if (ROOT/'web'/'shared'/name).is_file() else 'petz')/name).read_text(encoding='utf8')
 for anchor,call in [('  function copyGoalToken(destination, source) {','deliveryReplaced(destination,source);'),('  function initializeGoal(token) {','deliveryReplaced(token);'),('  function zeroGoal(token) {','deliveryReplaced(token);')]:
  assert body.count(anchor)==1;body=body.replace(anchor,anchor+call)
 out[name]="import {replaced as deliveryReplaced} from '/__arabiaDelivery/observer.mjs';\n"+body
 return out
