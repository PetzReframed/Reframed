"""Public filename-derived mother/child collision, original Growing Up187 and durable rename.

The input is the unchanged native family exported by the ordinary birth check.
Only its public import filename and the platform calendar differ. No live pet
field, goal, randomness or native decision is supplied by this test.
"""
from tests.petz.native_manual_save import save_petz
import hashlib
import json
import time
from pathlib import Path
from tests.petz.native_application_context import native,application_worker
from tests.petz.check_browser_native_goto import AREA,SNAPSHOT,travel

ROOT=Path(__file__).parents[2]
FIXTURE='/tests/petz/native-browser-family-fixture.js'
STATE='(R,C)=>C.inspectFamily(R)'

def run_duplicate(browser,origin,runtime,clock,metadata):
 # The family's own names (family.json): the mother, the built female cat, and her newborns, whose first name is
 # the import's file name, so the mother loads under it as well.
 mother=metadata['pet']['name'];kits=[c['name'] for c in metadata['pet']['children']]
 from tests.petz.check_browser_native_family import family_input
 payload=family_input('native-family.pet').read_bytes()
 assert hashlib.sha256(payload).hexdigest()==metadata['id']
 context=browser.new_context(viewport={'width':1200,'height':900});out={'runtime':runtime,'initial':metadata,'importName':kits[0]+'.pet','importSHA256':hashlib.sha256(payload).hexdigest(),'calendar':[],'validation':[]}
 try:
  page=context.new_page();errors=[];dialogs=[];rename_stage=[0]
  page.on('pageerror',lambda e:errors.append(getattr(e,'stack',None) or str(e)))
  page.on('console',lambda m:errors.append(m.text) if m.type=='error' and not m.text.startswith('Failed to load resource:') else None)
  page.on('requestfailed',lambda r:errors.append(r.url+': '+str(r.failure)))
  page.on('response',lambda r:errors.append(f'HTTP {r.status}: {r.url}') if r.status>=400 and not r.url.endswith('/favicon.ico') else None)
  page.on('worker',lambda w:w.on('console',lambda m:errors.append(m.text) if m.type=='error' else None))
  nat=lambda expression,arg=None:native(page,expression,arg,fixtures=FIXTURE)
  def check():
   s=page.evaluate(SNAPSHOT)
   if s['error'] or errors:
    print(json.dumps({'stage':'duplicate-family-failure','snapshot':s,'errors':errors,'state':nat(STATE)}),flush=True)
    raise RuntimeError(s['error'] or str(errors))
  def respond():
   alert=page.locator('dialog[role=alertdialog][open]')
   if alert.count():
    assert rename_stage[0] in (1,3),{'stage':rename_stage[0],'text':alert.inner_text()}
    row={'attempt':'empty' if rename_stage[0]==1 else 'duplicate','text':alert.inner_text(),'state':nat(STATE),'files':nat('(R,C)=>C.durableFamily(R)')}
    # A commit of the rename would retire or rename a file that was there; the world, which runs on behind the dialog,
    # may save the same files meanwhile and also the file of a newborn that grew up without a name conflict. So every
    # file is compared by name and path: its content (id) may change with such a save.
    ident=lambda files:{(f['name'],f['path']) for f in files}
    assert ident(out['beforeRenameFiles'])<=ident(row['files']),('invalid name must not commit or retire the family',[(f['name'],f['id'],f['bytes'],f['stat']) for f in out['beforeRenameFiles']],[(f['name'],f['id'],f['bytes'],f['stat']) for f in row['files']])
    assert row['state']['stack']['frames']>out['renameDialogState']['stack']['frames']
    out['validation'].append(row);print(json.dumps({'stage':'duplicate-family-validation',**row}),flush=True)
    alert.get_by_role('button',name='OK',exact=True).click();rename_stage[0]+=1;return True
   nodes=page.locator('[role=dialog][data-native-dialog-id]')
   if not nodes.count():return False
   node=nodes.last;identity=node.get_attribute('data-native-dialog-id')
   if identity=='187':
    if rename_stage[0] in (1,3,5):return False
    if rename_stage[0]==0:
     dialogs.append(identity);out['renameDialogState']=nat(STATE);out['beforeRenameFiles']=nat('(R,C)=>C.durableFamily(R)');out['renameDialogText']=node.inner_text()
     print(json.dumps({'stage':'duplicate-family-dialog','text':out['renameDialogText'],'state':out['renameDialogState']}),flush=True)
    # Empty, then the first newborn's name (taken), then the mother's own name with trailing spaces, which the game trims.
    value={0:'',2:kits[0],4:mother+'   '}[rename_stage[0]]
    node.locator('[data-native-control-id="1196"]').fill(value);rename_stage[0]+=1;node.locator('[data-native-control-id="1"]').click();return True
   assert identity in ('2006','2007'),{'dialog':identity,'text':node.inner_text()}
   dialogs.append(identity)
   for key in ('10001','10002'):
    button=node.locator(f'[data-native-control-id="{key}"]')
    if button.count() and button.is_enabled():button.click();return True
   return False
  def poll(expression,arg=None,where='page',timeout=120):
   until=time.monotonic()+timeout
   while time.monotonic()<until:
    check();respond()
    if (nat(expression,arg) if where=='native' else page.evaluate(expression,arg)):return
    page.wait_for_timeout(50)
   raise AssertionError({'timeout':expression,'state':nat(STATE),'snapshot':page.evaluate(SNAPSHOT)})
  def start():
   page.get_by_role('button',name='Run',exact=True).click();poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=30;}",timeout=240)
  def save_stop():
   save_petz(page);poll("()=>[...document.querySelectorAll('[role=status]')].some(n=>/^Saved [0-9]+ pets? in this browser\\.$/.test(n.textContent))")
   page.evaluate('()=>entryModule.applicationSession.stop()');poll('()=>entryModule.applicationSession.snapshot().application.loop.running===false')
  def reload():
   page.reload();page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}");start()
  def admit(name):
   state=nat(STATE);row=next(r for r in state['rows'] if r['name']==name)
   if not any(a['name']==name and not a['preview'] for a in state['actors']):
    slot=nat("""R=>{const{world,heap,windows}=R.owners,a=world.global66ab54,s=a.execution,i=[0,1].find(i=>s[i?'field3da8':'field3d98'].fieldc===null);if(i===undefined)throw Error('No empty Case slot');const b=heap.bytes(a,0x3c74+i*16,16),d=new DataView(b.buffer,b.byteOffset,16),c=windows.clientElement(world.getShlGlobals().field540),r=c.getBoundingClientRect();return{x:r.left+(d.getInt32(0,true)+d.getInt32(8,true))/2*r.width/c.clientWidth,y:r.top+(d.getInt32(4,true)+d.getInt32(12,true))/2*r.height/c.clientHeight};}""")
    page.mouse.move(slot['x'],slot['y']);page.mouse.down();poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',page.evaluate(SNAPSHOT)['tick']+2);page.mouse.up();poll("()=>document.querySelector('[data-native-popup=true]')!==null")
    command=page.locator(f'[data-native-popup=true] [data-command-id="{row["id"]}"]');assert command.is_enabled();command.click()
   poll('(R,C,G,name)=>C.inspectFamily(R).actors.some(a=>a.name===name&&!a.preview)',name,where='native')
  page.goto(origin+('/petz/?runtime=main' if runtime=='main' else '/petz/'));page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
  page.locator('input[type=file]').set_input_files({'name':kits[0]+'.pet','mimeType':'application/octet-stream','buffer':payload})
  page.get_by_role('status').filter(has_text='Pet imported.').wait_for(timeout=30000);start();assert ('worker' if application_worker(page) else 'main')==runtime
  out['initialLoaded']=nat(STATE);print(json.dumps({'stage':'duplicate-family-import','state':out['initialLoaded']}),flush=True)
  assert sum(r['name']==kits[0] for r in out['initialLoaded']['rows'])==2,out
  child_ids={tuple(r['guid']) for r in out['initialLoaded']['rows'] if r['dependent']};assert len(child_ids)==len(kits),out
  for day in range(1,5):
   save_stop();clock[0]+=86400000;reload();state=nat(STATE);out['calendar'].append({'day':day,'clock':clock[0],'state':state})
   print(json.dumps({'stage':'duplicate-family-calendar','day':day,'state':state}),flush=True)
   children=[r for r in state['rows'] if tuple(r['guid']) in child_ids];assert len(children)==len(kits) and all(r['age']==day*3 and r['dependent']==(1 if day<4 else 0) for r in children),out
   if '187' in dialogs:break
  assert '187' in dialogs and rename_stage[0]==5 and len(out['validation'])==2,out
  assert out['validation'][0]['text']!=out['validation'][1]['text'],out
  poll("(R,C,G,name)=>{const s=C.inspectFamily(R);return s.rows.some(r=>r.name===name)&&!s.actors.some(a=>!a.preview);}",mother,where='native')
  out['renamed']=nat(STATE);out['retiredFiles']=nat('(R,C)=>C.durableFamily(R)')
  assert {f['name'] for f in out['retiredFiles']}=={mother+'.pet',*(k+'.pet' for k in kits)},out
  assert all(f['pet']['dependent']==0 and not f['pet']['children'] for f in out['retiredFiles']),out
  renamed_row=next(r for r in out['renamed']['rows'] if r['name']==mother);assert renamed_row['guid']==metadata['pet']['guid'],out
  if native(page,AREA)!='Family Room':travel(page,poll,lambda:page.evaluate(SNAPSHOT)['tick'],'global66ab54',0x3ca4,'Family Room')
  admit(mother);admit(kits[0]);baseline=nat(STATE);poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',baseline['tick']+20)
  save_stop();out['saved']=nat('(R,C)=>C.durableFamily(R)');reload();out['reloadedFiles']=nat('(R,C)=>C.durableFamily(R)');assert out['reloadedFiles']==out['saved'],out
  admit(mother);baseline=nat(STATE);poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',baseline['tick']+20);out['reloaded']=nat(STATE)
  reloaded_row=next(r for r in out['reloaded']['rows'] if r['name']==mother);assert reloaded_row['guid']==metadata['pet']['guid'] and not reloaded_row['children'],out
  initial_children={tuple(r['guid']):r for r in out['initialLoaded']['rows'] if r['dependent']}
  for file in out['reloadedFiles']:
   pet=file['pet'];key=tuple(pet['guid'])
   if key in initial_children:assert pet['ancestryTail']==initial_children[key]['ancestryTail'] and pet['age']==12 and pet['dependent']==0,out
  assert {tuple(f['pet']['guid']) for f in out['reloadedFiles']}=={tuple(metadata['pet']['guid']),*child_ids},out
  assert out['reloaded']['stack']=={'frames':0,'bytes':0},out
  assert (ROOT/'local/browser-family-input/native-family.pet').read_bytes()==payload
  out['originalsUnchanged']=True;out['dialogs']=dialogs;print(json.dumps({'stage':'duplicate-family-persistence','state':out['reloaded'],'files':out['reloadedFiles']}),flush=True);return out
 finally:context.close()
