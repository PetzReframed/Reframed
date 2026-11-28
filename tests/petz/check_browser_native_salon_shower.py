"""Real shower start sound and active-state refresh; no audible-output claim."""
import argparse
import hashlib
import json
import threading
import time
from pathlib import Path

from tests.petz.check_browser_native_room_inventory import (
    ROOT, ORIGINAL, OBSERVE, STATE, AREA, SNAPSHOT, POINT, TOYS,
    assert_inventory, native, application_worker, travel, checkpoint_option,
    close_game, handler_for, load_project_assets, PetzHTTPServer, sync_playwright,
)

SOUND = "const sound=(actor,index)=>scratch(actor,20,(h,raw,v)=>invoke(actor,actor.execution.field0,0x2a4,v.record(0,20),index,0,100,0,0));"
OBSERVED_SOUND = "const sound=(actor,index)=>scratch(actor,20,(h,raw,v)=>{const out=v.record(0,20),result=invoke(actor,actor.execution.field0,0x2a4,out,index,0,100,0,0);world.observeSalonShowerSound?.(actor,out,index,0,100,0,0);return result;});"
INSTALL = """async(R,C,G)=>{
 const {createNativeSoundCache}=await import('/petz/native-sound-cache.js');
 const {world,heap}=R.owners;G.showerSounds=[];
 world.observeSalonShowerSound=(actor,out,index,loop,volume,pan,frequency)=>{
  const area=world.global66a820,sh=area.fieldc90;
  if(!sh||actor!==sh.fieldc)return;
  const bytes=heap.bytes(out,0,20),d=new DataView(bytes.buffer,bytes.byteOffset,20);
  const handle=Array.from({length:5},(_,i)=>d.getInt32(i*4,true));
  const valid=createNativeSoundCache(actor,world).isValid(handle.slice());
  G.showerSounds.push({tick:R.snapshot().tick,head:heap.token(actor),stage:sh.field8,
   index,loop,volume,pan,frequency,handle,valid});
 };return true;
}"""


def run(browser, origin, runtime, evidence):
    evidence.mkdir(parents=True, exist_ok=False)
    def write(name, value):
        (evidence/name).write_text(json.dumps(value, indent=2), encoding='utf-8')
    def hashes():
        paths = list((ROOT/'web').rglob('*.js')) + [Path(__file__), ROOT/'tests/petz/check_browser_native_room_inventory.py', ORIGINAL]
        return {str(p): hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}
    before = hashes()
    source = (ROOT/'web/petz/native-salon-props.js').read_bytes()
    assert source.count(SOUND.encode()) == 1
    observed = source.replace(SOUND.encode(), OBSERVED_SOUND.encode())
    proof = {'runtime': runtime, 'before': before, 'servedObserverSha256': hashlib.sha256(observed).hexdigest(), 'requests': 0}
    write('provenance.json', proof)
    context = browser.new_context(viewport={'width':1200,'height':900}, service_workers='block')
    result = {}
    try:
        def route(request):
            proof['requests'] += 1
            request.fulfill(status=200, content_type='text/javascript', body=observed)
        context.route('**/native-salon-props.js', route)
        page = context.new_page()
        errors=[]
        page.on('pageerror', lambda e: errors.append(str(e)))
        def poll(expression, arg=None, timeout=180, where='page'):
            until=time.monotonic()+timeout
            while time.monotonic()<until:
                status=page.evaluate(SNAPSHOT)
                assert not status['error'] and not errors, (status,errors)
                if (native(page,expression,arg) if where=='native' else page.evaluate(expression,arg)):return
                page.wait_for_timeout(75)
            raise AssertionError({'timeout':expression,'status':status})
        def ready():
            page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
            poll("()=>entryModule.applicationSession.snapshot().phase==='playing'&&entryModule.applicationSession.snapshot().application.tick>=20")
            native(page,OBSERVE)
            native(page,INSTALL)
        tick=lambda:page.evaluate(SNAPSHOT)['tick']
        def enter():
            area=native(page,AREA)
            if area!='Salon':
                travel(page,poll,tick,'global66aacc' if area=='Adoption Center' else 'global66ab54',0x3c90 if area=='Adoption Center' else 0x3ca4,'Salon')
        page.goto(origin+('/petz/?runtime=main' if runtime=='main' else '/petz/'))
        ready()
        assert ('worker' if application_worker(page) else 'main')==runtime
        enter()
        result['before']=native(page,STATE);write('evidence.json',result)
        assert_inventory(result['before'])
        assert result['before']['shower']=={'on':0,'stage':0}
        point=native(page,POINT,[150,150])
        page.mouse.move(point['x'],point['y']);page.mouse.down()
        poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+2)
        page.mouse.up()
        poll('(R)=>{const s=R.owners.world.global66a820.fieldc90;return s.flag4===1&&s.field8===4;}',where='native')
        result['active']=native(page,STATE)
        result['sounds']=native(page,'(R,C,G)=>G.showerSounds')
        write('evidence.json',result)
        assert_inventory(result['active'])
        head=result['active']['parts'][0]['token']
        assert result['sounds'] and all(s['head']==head and [s[k] for k in ['index','loop','volume','pan','frequency']]==[2,0,100,0,0] for s in result['sounds'])
        assert any(s['valid'] for s in result['sounds']),result['sounds']
        page.screenshot(path=str(evidence/'active.png'))
        stored=page.evaluate("()=>localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')")
        (evidence/'active-checkpoint.json').write_text(stored,encoding='utf-8')
        saved=checkpoint_option(stored,"Host Salon's AlpoInfo")
        assert saved is not None and len(saved)%0x2b4==0
        result['savedModules']=['Toyz/'+saved[o:o+260].split(b'\0')[0].decode('latin1').split('\\')[-1] for o in range(0,len(saved),0x2b4)]
        write('evidence.json',result)
        assert result['savedModules']==[TOYS[2]],result
        assert native(page,'R=>R.owners.world.global66a820.fieldc90.field8')==4
        page.reload(wait_until='domcontentloaded');ready();enter()
        result['restored']=native(page,STATE);write('evidence.json',result)
        assert_inventory(result['restored'])
        assert result['restored']['shower']=={'on':0,'stage':0}
        assert native(page,'(R,C,G)=>G.showerSounds')==[]
        old=next(r for r in result['active']['toys'] if r['module']==TOYS[2])
        new=next(r for r in result['restored']['toys'] if r['module']==TOYS[2])
        for key in ['id','selector','properties','rect']:assert old[key]==new[key],(key,old,new)
        result['closed']=close_game(page,poll)
        assert not errors
        assert proof['requests']>=2,proof
        print(json.dumps({'stage':'salon-shower-accepted','runtime':runtime,'sounds':result['sounds'],'reset':result['restored']['shower'],'evidence':str(evidence)}),flush=True)
    except BaseException as error:
        result['failure']=repr(error)
        raise
    finally:
        write('evidence.json',result)
        proof['after']=hashes();proof['changed']=[p for p,h in before.items() if proof['after'][p]!=h]
        write('provenance.json',proof)
        context.close()
        assert not proof['changed'],proof['changed']


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime',choices=['worker','main'],required=True)
    parser.add_argument('--evidence',type=Path,required=True)
    args=parser.parse_args()
    base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
    class Handler(base):
        def log_message(self,*args):pass
    server=PetzHTTPServer(('127.0.0.1',0),Handler)
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True)
            try:run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,args.evidence)
            finally:browser.close()
    finally:server.shutdown();server.server_close()


if __name__=='__main__':main()
