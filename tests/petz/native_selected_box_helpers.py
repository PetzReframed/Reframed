import time
from tests.petz import check_browser_native_scene_soak as soak
from tests.petz.native_application_context import native
OBS=r'''async R=>{const{isNativeBreedVtable}=await import('/petz/native-breed-startup-values.js');const{world:w,heap:h,manager:m}=R.owners,all=m.actors.slice(0,m.actorCount).filter(Boolean),text=b=>String.fromCharCode(...b).split('\0')[0];return{tick:w.getShlGlobals().field368,scene:text(w.global66a820.field32a),actorCount:m.actorCount,heap:h.diagnostics(),stack:h.stackDiagnostics(),pets:all.filter(a=>isNativeBreedVtable(a.execution.field0)).map(a=>{const s=a.execution;let name=null;try{name=text(h.bytes(s.field4b64.field5bbb4.field8));}catch{}return{name,id:s.field3694&65535,state:s.field3d04,newbornState:s.field4918,partnerId:s.field4900,carriedById:s.field4902,ownUpdates:s.field3e1c,action:s.field302c,nextAction:s.field3030,inArea:s.field3b58?.fieldc===w.global66a820,flags:s.field39a8,rect:[s.field140,s.field144,s.field148,s.field14c],balls:s.field3080?{base:s.field3080.field150,added:s.field3080.field10c0}:null};})};}'''
READY_LOGICAL=r"""async(R,C,G,names)=>{
 const {isNativeBreedVtable}=await import('/petz/native-breed-startup-values.js'),{createLogicalResidentObserver}=await import('/tests/petz/native-logical-residency-fixture.mjs');
 const {heap:h,manager:m}=R.owners,text=b=>String.fromCharCode(...b).split('\0')[0];
 const pets=m.actors.slice(0,m.actorCount).filter(p=>p&&isNativeBreedVtable(p.execution.field0)).map(p=>({id:p.execution.field3694&65535,name:text(h.bytes(p.execution.field4b64.field5bbb4.field8))})).filter(p=>names.includes(p.name));
 if(pets.length!==names.length||new Set(pets.map(p=>p.name)).size!==names.length)return{valid:false,pets};
 const observer=createLogicalResidentObserver(R,pets.map(p=>p.id),isNativeBreedVtable),snapshot=observer.snapshot();
 if(snapshot.valid){G.__pigLogicalObserver=observer;G.__pigLogicalExpected=pets;}
 return {...snapshot,pets};
}"""
# The roster (ID, name, newborn flag +5bbb2, a first child +5bc10, age: trait 8) and the pets in the Case's two slots:
# why a pet could not be brought out.
ROSTER=r'''async R=>{const{nativePetzInfoTraits}=await import('/petz/native-petz-info-storage.js'),{world:w,heap:h}=R.owners,s=w.global66ab54.execution,text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
 const rows=Array.from({length:w.global66aa04},(_,i)=>{const info=h.readPointer(w.global66aa10,i*16+12),b=h.bytes(w.global66aa00,i*0x430,0x102);
  return{id:b[0]|b[1]<<8,name:text(b.subarray(2)),newborn:info.flag5bbb2&255,mother:info.field5bc10!==null&&info.field5bc10!==0,age:nativePetzInfoTraits(info.field9b0.field0)[8].field4};});
 return{rows,slots:[s.field3d98.fieldc?.execution?.field3694??null,s.field3da8.fieldc?.execution?.field3694??null]};}'''
def ready(s,name,seconds=90):
 end=time.monotonic()+seconds;last=None;attempts=0;lastAttempt=0;timeline=[];seen=None
 while time.monotonic()<end:
  last=native(s.page,OBS);target=next((p for p in last['pets']if p['name']==name),None)
  # Each change of the room or of a pet's state, place or mother, for the record of a timeout.
  now=[last['scene'],[[p['id'],p['name'],p['state'],p['inArea'],p['carriedById']]for p in last['pets']]]
  if now!=seen:seen=now;timeline.append({'tick':last['tick'],'scene':now[0],'pets':now[1]})
  if target and target['inArea']and target['state']not in(13,15,16):return last
  # Pick A Pet only while the pet is not out. Once she is out, on her way in or in another room, the list greys her
  # row (4e3420 greys every pet out), and a press over the Case can reach a pet standing in front of it (the game
  # may take her out by itself at start, 4f2a30). In the Nursery the slot buttons give a message instead of the
  # list (Case input 4e17a0), so the loop waits there too.
  if target is None and last['scene']!='Nursery' and time.monotonic()-lastAttempt>=5:
   lastAttempt=time.monotonic()
   slot=native(s.page,soak.CASE_SLOT)
   if slot:
    timeline.append({'tick':last['tick'],'press':slot})
    s.page.mouse.move(slot['x'],slot['y']);s.page.mouse.down();s.wait(2);s.page.mouse.up()
    # Without a popup (something in front of the slot button took the press), the loop waits and presses again later.
    try:s.poll("()=>document.querySelector('[data-native-popup=true]')!==null",timeout=15)
    except AssertionError:s.rest();continue
    rows=s.page.locator('[data-native-popup=true] [data-command-id]').filter(has_text=name)
    if rows.count()==1 and rows.is_enabled():rows.click();attempts+=1
    else:s.page.keyboard.press('Escape')
    s.rest()
  s.page.wait_for_timeout(200)
 try:case=native(s.page,ROSTER)
 except Exception as error:case={'captureError':str(error)}
 raise AssertionError({'admissionTimeout':name,'last':last,'attempts':attempts,'case':case,'notices':s.notices[-10:],
  'timeline':timeline if len(timeline)<=80 else timeline[:40]+timeline[-40:]})
def ready_group(s,names,seconds=60):
 end=time.monotonic()+seconds;last=None;expected=set(names)
 while time.monotonic()<end:
  s.check();last=native(s.page,READY_LOGICAL,sorted(expected))
  if last['valid']:
   result=native(s.page,OBS);result['logical']=last;return result
  s.page.wait_for_timeout(100)
 raise AssertionError({'wholeLogicalGroupReadinessTimeout':names,'expectedNames':sorted(expected),'last':last})

"""Local diagnostic capture; never masks the primary runtime failure."""
SESSION=r"""()=>{const s=entryModule.applicationSession.snapshot(),e=s.error;return{...s,error:e?{name:e.name,message:e.message??String(e),stack:e.stack??null,code:e.code??null}:null};}"""
NATIVE=r"""async(R)=>{const {isNativeBreedVtable}=await import("/petz/native-breed-startup-values.js");const {world:w,heap:h,manager:m}=R.owners;const token=p=>p===null||p===0?0:h.token(p);return{tick:R.snapshot().tick,actors:m.actors.slice(0,m.actorCount).filter(p=>p&&isNativeBreedVtable(p.execution.field0)).map(p=>{try{const s=p.execution;return{id:s.field3694&65535,state:s.field3d04,action:s.field302c,nextAction:s.field3030,target:token(s.field4b1c),carriedTarget:token(s.field3ee8.fieldc),carrierTarget:token(s.field3ed8.fieldc),host:token(s.field3b64),flags4b88:s.flag4b88};}catch(e){return{error:e.message};}})};}"""
def capture_failure(session,out,native):
 result={'pageErrors':[str(e) for e in session.errors]}
 for key,action in (
  ('session',lambda:session.page.evaluate(SESSION)),
  ('native',lambda:native(session.page,NATIVE)),
  ('screenshot',lambda:session.page.screenshot(path=str(out/'failure.png')) and 'failure.png')):
  try:result[key]=action()
  except Exception as error:result[key+'CaptureError']=str(error)
 return result


def acceptance_status(matched,healthy_updates,trace,seconds,updates):
 assert not trace['overflow'] and not trace['error'],trace
 if not matched or healthy_updates<40 or seconds>60 or updates>1200:return 'incomplete'
 return 'passed'
