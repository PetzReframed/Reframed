"""Actual pointer/menu admission shared by public persistence and close regressions.

A pet the game itself brought to the Case Door (the start-up admission) holds a slot and is
disabled in Pick A Pet, but it is only waiting behind the closed Door (states 14 and 15): it
may give up and go back into the Case, and travel puts it back. The helper therefore waits for
that pet to come out into the scene, and admits it through the menu if it went back instead."""
import time
from tests.petz.native_application_context import native,wait_native
WAITING="""(R,C,G,petId)=>{const {world,manager}=R.owners,a=manager.actors.slice(0,manager.actorCount).find(a=>{try{return a&&a.execution.field0&&(a.execution.field3694&65535)===petId&&!(a.execution.field39a8&0x200);}catch{return false;}});
 if(!a)return{present:false,out:false};const s=a.execution;return{present:true,out:s.field3b58?.fieldc===world.global66a820&&![13,14,15,16].includes(s.field3d04),state:s.field3d04};}"""
# A pet's ID in the roster, by its name (the parameter: a name tests/petz/test-pets.js gives a role, or one a check
# typed), whose ID is whatever its adoption or the loader gave it; null when no adopted pet has that name.
CAT_ID="(R,C,G,name)=>{const w=R.owners.world,text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0))),row=w.getNativePetRegistry().descriptorRows().slice(0,w.global66aa04).find(r=>text(r.field2)===name);return row?row.field0&65535:null;}"
def admit_native_case_pet(page,poll,pet_id=None):
 if pet_id is None:
  from tests.petz.built_pets import names
  pet_id=native(page,CAT_ID,names()['maleCat'])
 assert isinstance(pet_id,int) and not isinstance(pet_id,bool) and 3000<=pet_id<=3999,pet_id
 # The Case button rectangles are in room space, like the Go To button.
 slot=native(page,"""R=>{const {world,heap,windows}=R.owners,actor=world.global66ab54,s=actor.execution,shell=world.getShlGlobals(),index=[0,1].find(i=>s[i?'field3da8':'field3d98'].fieldc===null);if(index===undefined)throw Error('No empty native Case slot');const b=heap.bytes(actor,0x3c74+index*16,16),d=new DataView(b.buffer,b.byteOffset,16),client=windows.clientElement(shell.field540),r=client.getBoundingClientRect();return{index,x:r.left+((d.getInt32(0,true)+d.getInt32(8,true))/2+shell.field2bc)*r.width/client.clientWidth,y:r.top+((d.getInt32(4,true)+d.getInt32(12,true))/2+shell.field2c0)*r.height/client.clientHeight,tick:shell.field368};}""")
 page.mouse.move(slot['x'],slot['y']);page.mouse.down()
 pressed=page.evaluate("()=>entryModule.applicationSession.snapshot().application.tick")
 poll("tick=>entryModule.applicationSession.snapshot().application.tick>=tick+2",pressed)
 page.mouse.up();poll("()=>document.querySelector('[data-native-popup=true]')!==null");popup=page.locator('[data-native-popup="true"]');popup.wait_for(state='visible',timeout=60000);assert popup.is_visible(),'Native popup must be visible inside its workspace'
 command=popup.locator(f'[data-command-id="{pet_id}"]')
 if not command.is_enabled():
  existing=native(page,"R=>{const {world,manager}=R.owners,c=world.global66ab54.execution;return{pets:manager.actors.slice(0,manager.actorCount).filter(a=>a&&a.execution.field3694>=3000&&a.execution.field3694<=3999).map(a=>({id:a.execution.field3694,flags:a.execution.field39a8,state:a.execution.field3d04,info:Boolean(a.execution.field4b64)})),slots:[c.field3d98.fieldc?.execution?.field3694??null,c.field3da8.fieldc?.execution?.field3694??null]};}")
  existing['menu']=page.evaluate("()=>[...document.querySelectorAll('[data-native-popup] [data-command-id]')].map(e=>({id:e.dataset.commandId,text:e.textContent,disabled:e.disabled}))")
  assert len(existing['pets'])==1 and existing['pets'][0]['id']==pet_id and not existing['pets'][0]['flags']&0x200 and existing['pets'][0]['info'] and pet_id in existing['slots'],existing
  admission_path='native timer coordinator'
  page.keyboard.press('Escape')
  until=time.monotonic()+240
  while True:
   waiting=native(page,WAITING,pet_id)
   if waiting['out']:break
   if not waiting['present']:return admit_native_case_pet(page,poll,pet_id) # it gave up and went back into the Case
   assert time.monotonic()<until,{'petStillAtTheDoor':waiting}
   page.wait_for_timeout(200)
 else:
  admission_path='native Case menu command'
  command.click()
 wait_native(page,"(R,C,G,petId)=>R.owners.manager.actors.slice(0,R.owners.manager.actorCount).some(a=>a&&(a.execution.field3694&65535)===petId&&!(a.execution.field39a8&0x200))",pet_id)
 admitted=page.evaluate("()=>entryModule.applicationSession.snapshot()");assert not admitted.get('error'),admitted
 assert native(page,"(R,C,G,petId)=>{const {world,manager}=R.owners,p=manager.actors.slice(0,manager.actorCount).filter(a=>a&&(a.execution.field3694&65535)===petId&&!(a.execution.field39a8&0x200)),c=world.global66ab54.execution;return p.length===1&&p[0].execution.field4b64&&[c.field3d98.fieldc,c.field3da8.fieldc].includes(p[0]);}",pet_id),'Exactly one selected writable pet must own a real Case slot'
 return slot,admission_path,admitted
def admit_native_case_pet_out(page,poll,pet_id=None):
 """admit_native_case_pet, then follow the pet until it has come out through the Door into the scene. For a check
 that travels next: travel puts a pet that is still at the Door (states 13 to 16) back into the Case. A pet that
 went back by itself meanwhile is admitted again (three admissions at most)."""
 if pet_id is None:
  from tests.petz.built_pets import names
  pet_id=native(page,CAT_ID,names()['maleCat'])
 for _ in range(3):
  result=admit_native_case_pet(page,poll,pet_id);until=time.monotonic()+240
  while True:
   waiting=native(page,WAITING,pet_id)
   if waiting['out']:return result
   if not waiting['present']:break
   assert time.monotonic()<until,{'petStillAtTheDoor':waiting}
   page.wait_for_timeout(200)
 raise AssertionError({'petWentBackIntoTheCaseAfterEachAdmission':pet_id})
