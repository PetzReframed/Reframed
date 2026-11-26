"""Local natural-pair observation core. No biological or scheduler overrides."""
import time
from pathlib import Path
from tests.petz.native_application_context import native, answer_certificates
from tests.petz.check_browser_native_scene_soak import CASE_SLOT
from tests.petz.built_pets import build_pets, pet_id

FAMILY = '/__natural/family.mjs'
# The pair by role (tests/petz/test-pets.js): the male dog and the female dog.
PAIR = ('maleDog', 'femaleDog')
# Only stored fields; no goal/filter, RNG, projection or clock queries.
ACTORS = """async R=>{const{isNativeBreedVtable}=await import('/petz/native-breed-startup-values.js');const{world:w,manager:m,windows}=R.owners,s=w.getShlGlobals(),client=windows.clientElement(s.field540),b=client.getBoundingClientRect();return{tick:s.field368,doorLocked:!!s.flag3f2,pets:m.actors.slice(0,m.actorCount).filter(a=>a&&isNativeBreedVtable(a.execution.field0)&&!(a.execution.field39a8&512)).map(a=>{const x=a.execution,g=x.field3d50?.field14?.[0];return{id:x.field3694&65535,state:x.field3d04,inArea:x.field3b58?.fieldc===w.global66a820,inactive:x.flag1c8&255,goal:g?.field4??null,ownUpdates:x.field3e1c};}),slots:[w.global66ab54.execution.field3d98.fieldc?.execution?.field3694??null,w.global66ab54.execution.field3da8.fieldc?.execution?.field3694??null],transform:{left:b.left,top:b.top,sx:b.width/client.clientWidth,sy:b.height/client.clientHeight,width:client.clientWidth}};}"""
# Use existing native info readback but omit inspectFamily's nextUnixTime query.
# Final runner should serve an exact local read-only projection based on infoState,
# or prove nextUnixTime is observational before using inspectFamily repeatedly.
class Incomplete(Exception): pass

def built_inputs(out, reuse=True):
 """The pair, built through the port's adoption (tests/petz/built_pets.py) under out/pets: the watchdog parent builds
 it, the child takes the build again. {name: {'path', 'id', 'sha256', 'role'}}, the male dog first.
 The two have lived together (lived: the saves of one world in which they shared the Family Room for 2,000 updates,
 tests/petz/native-lived-in-pet-fixture.js), as a player's pair has: newly built dogs that had never met did not court
 within the observation window."""
 rows = build_pets(Path(out) / 'pets', *({'role': role, 'lived': True} for role in PAIR), reuse=reuse)
 return {r['name']: {'path': str(r['file']), 'id': pet_id(r['file']), 'sha256': r['sha256'], 'role': r['role']} for r in rows}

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
   # A built dog (age 51) earns the Happy Pet Certificate on its first update outside the Adoption Center; its modal
   # dialog is answered as a player answers it before the room takes input again.
   record({'stage':'admitted','id':pet_id,'path':path,'state':state,'certificates':answer_certificates(page,3000)}); return state
  page.wait_for_timeout(100)
 record({'stage':'admission-bound','id':pet_id,'state':state})
 raise Incomplete('Pair member did not reach genuine resident readiness within 30 seconds')

# The natural window. Built dogs that had never met, and then the pair that had lived together for 2,000 updates, ran
# 12,000 updates (600 seconds) without a Mate goal (56) in any sample; the saved dogs this check first read had
# conceived after 6,241 and 6,917 updates. The window is three times that first one; the wall bound allows the worker's
# slower rate (about 18 updates a second in those runs).
WINDOW_UPDATES=36000
WINDOW_SECONDS=2100

def observe(page, check, family_snapshot, record, ids, mother):
 """One natural WINDOW_UPDATES / WINDOW_SECONDS window; cursor motion only every600 updates."""
 initial=native(page,ACTORS); start=initial['tick']; deadline=time.monotonic()+WINDOW_SECONDS; next_move=600
 expected=set(ids)
 while True:
  check(); state=native(page,ACTORS); elapsed=state['tick']-start
  if elapsed>WINDOW_UPDATES or time.monotonic()>deadline:
   raise Incomplete(f'Natural conception observation bound reached: {elapsed} updates, no pregnancy')
  # Both pets stay out of the Case (in its slots) and active. Where one is, on the floor, on a toy or carried by the
  # other (then its host is not the Area), does not matter: the Door is locked and the check presses no button.
  resident={p['id'] for p in state['pets'] if p['id'] in state['slots'] and not p['inactive']}
  if resident!=expected: record({'stage':'residency-changed','state':state}); raise Incomplete('Pair residency changed; no readmission/reroll')
  family=family_snapshot()
  if time.monotonic()>deadline or native(page,ACTORS)['tick']-start>WINDOW_UPDATES: raise Incomplete('Observation completed beyond bound')
  record({'stage':'natural-observation','elapsedUpdates':elapsed,'actors':state,'family':family})
  pregnant=[r for r in family['rows'] if r['pregnant']]
  if pregnant:
   if len(pregnant)!=1 or pregnant[0]['name']!=mother: raise AssertionError(pregnant)
   return {'initial':initial,'state':state,'family':family,'elapsedUpdates':elapsed}
  if elapsed>=next_move:
   t=state['transform']; x=t['width']//2+(8 if (next_move//600)%2 else 0)
   page.mouse.move(t['left']+x*t['sx'],t['top']+40*t['sy'])
   record({'stage':'public-cursor-move','elapsedUpdates':elapsed,'nativePoint':[x,40]})
   next_move=(elapsed//600+1)*600
  page.wait_for_timeout(250)
