"""Local natural-pair observation core. No biological or scheduler overrides."""
import hashlib
import time
from pathlib import Path
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_scene_soak import CASE_SLOT

ROOT = Path(__file__).resolve().parents[2]
FAMILY = '/__natural/family.mjs'
INPUTS = {
 'Chip': (3000, 'a53d3dc3ce25401611ce9082a05a3eaf1e5c9039ae991ec55fdb7519c3145874'),
 'Lass': (3003, '8f1583e32279f04711316a406d752038dbefc5f9e739e0fd12bcb3ed274d71ec'),
}
# Only stored fields; no goal/filter, RNG, projection or clock queries.
ACTORS = """async R=>{const{isNativeBreedVtable}=await import('/petz/native-breed-startup-values.js');const{world:w,manager:m,windows}=R.owners,s=w.getShlGlobals(),client=windows.clientElement(s.field540),b=client.getBoundingClientRect();return{tick:s.field368,doorLocked:!!s.flag3f2,pets:m.actors.slice(0,m.actorCount).filter(a=>a&&isNativeBreedVtable(a.execution.field0)&&!(a.execution.field39a8&512)).map(a=>{const x=a.execution,g=x.field3d50?.field14?.[0];return{id:x.field3694&65535,state:x.field3d04,inArea:x.field3b58?.fieldc===w.global66a820,inactive:x.flag1c8&255,goal:g?.field4??null,ownUpdates:x.field3e1c};}),slots:[w.global66ab54.execution.field3d98.fieldc?.execution?.field3694??null,w.global66ab54.execution.field3da8.fieldc?.execution?.field3694??null],transform:{left:b.left,top:b.top,sx:b.width/client.clientWidth,sy:b.height/client.clientHeight,width:client.clientWidth}};}"""
# Use existing native info readback but omit inspectFamily's nextUnixTime query.
# Final runner should serve an exact local read-only projection based on infoState,
# or prove nextUnixTime is observational before using inspectFamily repeatedly.
class Incomplete(Exception): pass

def pinned_inputs():
 result = {}
 for name, (pet_id, digest) in INPUTS.items():
  path = ROOT / 'local/fixture-pets/2026-11-01' / (name + '.pet')
  assert hashlib.sha256(path.read_bytes()).hexdigest() == digest, name
  result[name] = {'path': str(path), 'id': pet_id, 'sha256': digest}
 return result

def admit_pair_member(page, poll, tick, pet_id, record):
 """Normal enabled Case menu only; no singleton disabled-command fallback."""
 before = native(page, ACTORS)
 record({'stage': 'before-admission', 'id': pet_id, 'state': before})
 if pet_id in before['slots']:
  # Startup coordinator may already have selected this exact saved pet.
  # Readiness below still requires the real actor and slot, never a synthetic command.
  path = 'already selected by native startup'
 else:
  slot = native(page, CASE_SLOT)
  if slot is None: raise Incomplete('No empty real Case slot for requested pair member')
  page.mouse.move(slot['x'], slot['y'])
  page.mouse.down()
  try: poll('t=>entryModule.applicationSession.snapshot().application.tick>=t+2', tick(), timeout=10)
  finally: page.mouse.up()
  popup = page.locator('[data-native-popup="true"]')
  popup.wait_for(state='visible', timeout=10000)
  command = popup.locator(f'[data-command-id="{pet_id}"]')
  if command.count()!=1 or not command.is_enabled():
   record({'stage':'disabled-admission-command','id':pet_id,'state':native(page,ACTORS)})
   page.keyboard.press('Escape')
   raise Incomplete('Requested normal Case command was unavailable; no fallback/retry')
  command.click(); path = 'public enabled Case command'
 deadline = time.monotonic()+30
 while time.monotonic()<deadline:
  state = native(page, ACTORS)
  pets = [p for p in state['pets'] if p['id']==pet_id]
  if len(pets)==1 and pet_id in state['slots'] and pets[0]['inArea'] and not pets[0]['inactive'] and pets[0]['state'] not in (13,14,15,16):
   record({'stage':'admitted','id':pet_id,'path':path,'state':state}); return state
  page.wait_for_timeout(100)
 record({'stage':'admission-bound','id':pet_id,'state':state})
 raise Incomplete('Pair member did not reach genuine resident readiness within 30 seconds')

def observe(page, check, family_snapshot, record):
 """One natural 12000-update / 600-second window; cursor motion only every600 updates."""
 initial=native(page,ACTORS); start=initial['tick']; deadline=time.monotonic()+600; next_move=600
 expected={v[0] for v in INPUTS.values()}
 while True:
  check(); state=native(page,ACTORS); elapsed=state['tick']-start
  if elapsed>12000 or time.monotonic()>deadline:
   raise Incomplete('Natural conception observation bound reached')
  resident={p['id'] for p in state['pets'] if p['inArea'] and not p['inactive']}
  if resident!=expected: record({'stage':'residency-changed','state':state}); raise Incomplete('Pair residency changed; no readmission/reroll')
  family=family_snapshot()
  if time.monotonic()>deadline or native(page,ACTORS)['tick']-start>12000: raise Incomplete('Observation completed beyond bound')
  record({'stage':'natural-observation','elapsedUpdates':elapsed,'actors':state,'family':family})
  pregnant=[r for r in family['rows'] if r['pregnant']]
  if pregnant:
   if len(pregnant)!=1 or pregnant[0]['name']!='Lass': raise AssertionError(pregnant)
   return {'initial':initial,'state':state,'family':family,'elapsedUpdates':elapsed}
  if elapsed>=next_move:
   t=state['transform']; x=t['width']//2+(8 if (next_move//600)%2 else 0)
   page.mouse.move(t['left']+x*t['sx'],t['top']+40*t['sy'])
   record({'stage':'public-cursor-move','elapsedUpdates':elapsed,'nativePoint':[x,40]})
   next_move=(elapsed//600+1)*600
  page.wait_for_timeout(250)
