"""Actual pointer/menu admission shared by public persistence and close regressions."""
from tests.native_application_context import native,wait_native
def admit_native_case_pet(page,poll,pet_id=3004):
 assert isinstance(pet_id,int) and not isinstance(pet_id,bool) and 3000<=pet_id<=3999,pet_id
 slot=native(page,"""R=>{const {world,heap,windows}=R.owners,actor=world.global66ab54,s=actor.execution,shell=world.getShlGlobals(),index=[0,1].find(i=>s[i?'field3da8':'field3d98'].fieldc===null);if(index===undefined)throw Error('No empty native Case slot');const b=heap.bytes(actor,0x3c74+index*16,16),d=new DataView(b.buffer,b.byteOffset,16),client=windows.clientElement(shell.field540),r=client.getBoundingClientRect();return{index,x:r.left+(d.getInt32(0,true)+d.getInt32(8,true))/2*r.width/client.clientWidth,y:r.top+(d.getInt32(4,true)+d.getInt32(12,true))/2*r.height/client.clientHeight,tick:shell.field368};}""")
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
 else:
  admission_path='native Case menu command'
  command.click()
 wait_native(page,"(R,C,G,petId)=>R.owners.manager.actors.slice(0,R.owners.manager.actorCount).some(a=>a&&(a.execution.field3694&65535)===petId&&!(a.execution.field39a8&0x200))",pet_id)
 admitted=page.evaluate("()=>entryModule.applicationSession.snapshot()");assert not admitted.get('error'),admitted
 assert native(page,"(R,C,G,petId)=>{const {world,manager}=R.owners,p=manager.actors.slice(0,manager.actorCount).filter(a=>a&&(a.execution.field3694&65535)===petId&&!(a.execution.field39a8&0x200)),c=world.global66ab54.execution;return p.length===1&&p[0].execution.field4b64&&[c.field3d98.fieldc,c.field3da8.fieldc].includes(p[0]);}",pet_id),'Exactly one selected writable pet must own a real Case slot'
 return slot,admission_path,admitted
