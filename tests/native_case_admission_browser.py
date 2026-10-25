"""Actual pointer/menu admission shared by public persistence and close regressions."""
def admit_native_case_pet(page,poll):
 slot=page.evaluate("""()=>{const {world,heap,windows}=entryModule.applicationSession.runtime.owners,actor=world.global66ab54,s=actor.execution,shell=world.getShlGlobals(),index=[0,1].find(i=>s[i?'field3da8':'field3d98'].fieldc===null);if(index===undefined)throw Error('No empty native Case slot');const b=heap.bytes(actor,0x3c74+index*16,16),d=new DataView(b.buffer,b.byteOffset,16),client=windows.clientElement(shell.field540),r=client.getBoundingClientRect();return{index,x:r.left+(d.getInt32(0,true)+d.getInt32(8,true))/2*r.width/client.clientWidth,y:r.top+(d.getInt32(4,true)+d.getInt32(12,true))/2*r.height/client.clientHeight,tick:shell.field368};}""")
 page.mouse.move(slot['x'],slot['y']);page.mouse.down()
 pressed=page.evaluate("()=>entryModule.applicationSession.snapshot().application.tick")
 poll("tick=>entryModule.applicationSession.snapshot().application.tick>=tick+2",pressed)
 page.mouse.up();poll("()=>document.querySelector('[data-native-popup=true]')!==null");popup=page.locator('[data-native-popup="true"]');assert popup.is_visible(),'Native popup must be visible inside its workspace'
 command=popup.locator('[data-command-id="3004"]')
 if not command.is_enabled():
  existing=page.evaluate("()=>{const {world,manager}=entryModule.applicationSession.runtime.owners,c=world.global66ab54.execution;return{pets:manager.actors.slice(0,manager.actorCount).filter(a=>a&&a.execution.field3694>=3000&&a.execution.field3694<=3999).map(a=>({id:a.execution.field3694,flags:a.execution.field39a8,state:a.execution.field3d04,info:Boolean(a.execution.field4b64)})),slots:[c.field3d98.fieldc?.execution?.field3694??null,c.field3da8.fieldc?.execution?.field3694??null],menu:[...document.querySelectorAll('[data-native-popup] [data-command-id]')].map(e=>({id:e.dataset.commandId,text:e.textContent,disabled:e.disabled}))};}")
  assert len(existing['pets'])==1 and existing['pets'][0]['id']==3004 and not existing['pets'][0]['flags']&0x200 and existing['pets'][0]['info'] and 3004 in existing['slots'],existing
  admission_path='native timer coordinator'
  page.keyboard.press('Escape')
 else:
  admission_path='native Case menu command'
  command.click()
 poll("()=>entryModule.applicationSession.runtime.owners.manager.actors.slice(0,entryModule.applicationSession.runtime.owners.manager.actorCount).some(a=>a&&(a.execution.field3694&65535)===3004&&!(a.execution.field39a8&0x200))")
 admitted=page.evaluate("()=>entryModule.applicationSession.snapshot()");assert not admitted.get('error'),admitted
 assert page.evaluate("()=>{const {world,manager}=entryModule.applicationSession.runtime.owners,p=manager.actors.slice(0,manager.actorCount).filter(a=>a&&(a.execution.field3694&65535)===3004&&!(a.execution.field39a8&0x200)),c=world.global66ab54.execution;return p.length===1&&p[0].execution.field4b64&&[c.field3d98.fieldc,c.field3da8.fieldc].includes(p[0]);}"),'Exactly one writable Pouncer must own a real Case slot'
 return slot,admission_path,admitted
