from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]

def source_path(name):
 """The file a patched module of sources() is made from: web/shared/<name> or web/petz/<name>, which the page imports as
 /shared/<name> or /petz/<name>. Its relative imports resolve from that folder."""
 shared=ROOT/'web'/'shared'/name
 return shared if shared.is_file() else ROOT/'web'/'petz'/name

def sources():
 out={}
 def patch(name,imports,changes):
  s=source_path(name).read_text(encoding='utf8')
  for old,new in changes:
   assert s.count(old)==1,(name,old,s.count(old));s=s.replace(old,new)
  out[name]="import {"+imports+"} from '/__snow-slide/observer.mjs';\n"+s
 patch('native-snow-scene-run-and-slide.js','filterProbe,goalProbe,planProbe,stateProbe,virtualProbe,ownerTaskProbe,exitValue,exitTask,scriptPop,scriptPlanAction',[
  ('task=(a,t,s,...args)=>resolveNativeTaskResultTask(invoke(a,t,s,...args));','task=(a,t,s,...args)=>ownerTaskProbe(world,a,s,args,resolveNativeTaskResultTask(invoke(a,t,s,...args)));'),
  (' function filter(d,owner,context,event,priority,first,second){',' function filter(...args){return filterProbe(world,args,()=>originalFilter(...args));}\n function originalFilter(d,owner,context,event,priority,first,second){'),
  (' function* invokePlanActionTask(d,slot,a,action,flag,target,other){', ' function* invokePlanActionTask(...args){return yield* scriptPlanAction(world,args,()=>originalInvokePlanActionTask(...args));}\n function* originalInvokePlanActionTask(d,slot,a,action,flag,target,other){'),
  (' function executeGoal(d,_owner,token){',' function executeGoal(...args){return goalProbe(world,args,()=>originalExecuteGoal(...args));}\n function originalExecuteGoal(d,_owner,token){'),
  (' function* executePlanTask(d,owner,plan){',' function* executePlanTask(...args){return yield* planProbe(world,args,()=>originalExecutePlanTask(...args));}\n function* originalExecutePlanTask(d,owner,plan){'),
  (' function* executeStateTask(d,owner,enter,exit){',' function* executeStateTask(...args){return yield* stateProbe(world,args,()=>originalExecuteStateTask(...args));}\n function* originalExecuteStateTask(d,owner,enter,exit){'),
  ('if(low(v(a,0x4a0,status)))',"if(low(exitValue(world,a,'update-return',scriptPop(world,a,status,()=>v(a,0x4a0,status)))))"),
  ('if(cue(27)&&!s.flag4b89)',"if(exitValue(world,a,'cue27',cue(27))&&!s.flag4b89)"),
  ('if(low(v(a,0x350)))',"if(low(exitValue(world,a,'case-present',v(a,0x350))))"),
  ('if(hit)yield* manager(a,0x5c,3);',"if(exitValue(world,a,'case-hit',hit))yield* exitTask(world,a,'case',manager(a,0x5c,3));"),
  ('if(((point.field4-floor(point))|0)<s.field3e04)yield* manager(a,0x5c,3);',"const exitY=point.field4,exitFloor=floor(point),exitDelta=(exitY-exitFloor)|0,exitThreshold=s.field3e04;if(exitValue(world,a,'floor-test',exitDelta<exitThreshold,{y:exitY,floor:exitFloor,delta:exitDelta,threshold:exitThreshold}))yield* exitTask(world,a,'floor',manager(a,0x5c,3));"),
  ('if((status.field0&1)&&!s.flag4b89)yield* manager(a,0x5c,3);',"if(exitValue(world,a,'script-test',(status.field0&1)&&!s.flag4b89))yield* exitTask(world,a,'script',manager(a,0x5c,3));"),
  (' function* manager(a,slot,...args){'," function* manager(a,slot,...args){return yield* virtualProbe(world,a,'manager',slot,args,()=>originalManager(a,slot,...args));}\n function* originalManager(a,slot,...args){")])
 patch('native-snow-scene-lifecycle.js','eventProbe',[
  (' function event(area,key){',' function event(area,key){return eventProbe(world,area,key,()=>originalEvent(area,key));}\n function originalEvent(area,key){')])

 patch('native-pet-event-insertion.js','appendProbe',[
  (' function append(actor,event){',' function append(actor,event){return appendProbe(world,actor,event,()=>originalAppend(actor,event));}\n function originalAppend(actor,event){')])
 patch('native-pet-event-dispatch.js','dispatchProbe,resetEventProbe,destroyEventProbe',[
  (' function reset(row){',' function reset(row){return resetEventProbe(world,row,()=>originalReset(row));}\n function originalReset(row){'),
  (' function destroy(a,storage,index){',' function destroy(a,storage,index){return destroyEventProbe(world,a,storage,index,()=>originalDestroy(a,storage,index));}\n function originalDestroy(a,storage,index){'),
  ('(yield* managerTask(actor,0x3c,0,id,first,secondWorking,local.fieldc));','(yield* dispatchProbe(world,actor,id,first,secondWorking,()=>managerTask(actor,0x3c,0,id,first,secondWorking,local.fieldc)));')])
 patch('native-goal-manager-request.js','requestProbe,candidateRows',[
  (' function* requestTask(manager,mode,priority,first,second,flag){',' function* requestTask(...args){return yield* requestProbe(world,args,()=>originalRequestTask(...args));}\n function* originalRequestTask(manager,mode,priority,first,second,flag){'),
  ('   invoke(actor,manager,manager.field0,0x40,mode,priority,first,second);','   invoke(actor,manager,manager.field0,0x40,mode,priority,first,second);\n   candidateRows(world,manager);')])
 patch('native-goal-manager-selection.js','choiceProbe,selectionBoundary',[
  (' function* chooseTask(manager,_flag){',' function* chooseTask(manager,flag){return yield* choiceProbe(world,manager,()=>originalChooseTask(manager,flag));}\n function* originalChooseTask(manager,_flag){'),
  ('   const table=manager.field0;','   selectionBoundary(world,manager,token,false);\n   const table=manager.field0;'),
  ('   constructed=false;cleanup.destroyGoal(token);','   selectionBoundary(world,manager,token,true);\n   constructed=false;cleanup.destroyGoal(token);')])
 patch('native-goal-insertion.js','insertionBoundary,insertedGoal',[
  ('        managerVirtual(gm, 0x24, index, false);','        insertionBoundary(world,gm,index,"duplicate removal");\n        managerVirtual(gm, 0x24, index, false);'),
  ('    managerVirtual(gm, 0x1c, index);','    insertionBoundary(world,gm,index,"slot reinitialization");\n    managerVirtual(gm, 0x1c, index);'),
  ('    managerVirtual(gm, 0x38, 50, 2);','    insertedGoal(world,gm,index,input);\n    managerVirtual(gm, 0x38, 50, 2);')])
 patch('native-petting-cleanup.js','deletionBoundary,deletionComplete',[
  ('  function deleteGoal(gm, index, print, dispatch) {','  function deleteGoal(gm,index,print,dispatch){deletionBoundary(world,gm,index);const result=originalDeleteGoal(gm,index,print,dispatch);deletionComplete(world,gm);return result;}\n  function originalDeleteGoal(gm, index, print, dispatch) {')])
 patch('native-pet-action-mapping.js','scriptMapping',[
  ('return child(actor,0xac,action,-1,0);', 'return scriptMapping(world,actor,args[0],action,()=>child(actor,0xac,action,-1,0));')])
 patch('native-pet-state-ledge-entry.js','scriptDirect',[
  ('return child(actor,s.field0,0xac,action,-1,0);','return scriptDirect(world,actor,slot,args[0],action,()=>child(actor,s.field0,0xac,action,-1,0));')])
 patch('native-stored-actions.js','storedSelection,storedPush',[
  ('  function pushStoredAction(action, baseFrame, flag) {', '  function pushStoredAction(...args){return storedPush(world,actor,args,()=>originalPushStoredAction(...args));}\n  function originalPushStoredAction(action, baseFrame, flag) {'),
  ('    call("pushTransitionToNeutralPos", integer(actionRecord(action).field8, "action.field8"));', '    storedSelection(world,actor,action,reference,source===own,baseFrame,count,variant,offset);\n    call("pushTransitionToNeutralPos", integer(actionRecord(action).field8, "action.field8"));')])
 # Exact-source test graph bridges; served bytes are unchanged for these modules.
 for name in ['native-alpo-destruction.js','native-goal-manager-candidates.js','native-goal-candidate-filters.js']:
  out[name]=(ROOT/'web'/('shared' if (ROOT/'web'/'shared'/name).is_file() else 'petz')/name).read_text(encoding='utf8')
 return out
