"""Public Cleanup repairs a copied legacy Salon checkpoint in an isolated profile.
One invocation per runtime; no native actor/RNG writes or production overrides.
Historical checkpoint is test-only setup, never the user's browser profile.
"""
import argparse,hashlib,json,re,threading,time,traceback
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.check_browser_native_cleanup import confirm_cleanup
from tests.petz.check_browser_native_scene_soak import Session
from tests.petz.check_browser_native_back_yard_hole_checkpoint import start_reloaded_session
from tests.petz.check_browser_native_family_mode_upgrade import close_game
from tests.petz.check_browser_native_south_seas_contained_theme import saved_rows
from tests.petz.native_application_context import native,application_worker
from tests.petz.check_browser_native_goto import AREA,travel
ROOT=Path(__file__).resolve().parents[2]
LEGACY_SHA='d03540547e2705c4fc989b70d614604508c34033c9c1c21afb0dac8e8a4e43fe'
KEY='petz-native.application.v1:world-checkpoint.v1'
MODULES=['Toyz/Sponge.toy','Toyz/Towel.toy']
STATE="""async R=>{const{world:w,heap:h,manager:m}=R.owners,a=w.global66a820;
const{isNativeSalonAreaTable}=await import('/petz/native-salon-construction.js');
const live=m.actors.slice(0,m.actorCount).filter(Boolean),row=p=>({token:h.token(p),id:p.execution.field3694&65535,module:p.execution.field0?.module?.container,deleted:p.execution.flag1c8,direct:p.execution.field3b64===a});
return{tick:R.snapshot().tick,salon:isNativeSalonAreaTable(a.field0),canonical:[a.fieldc6c,a.fieldc70].filter(Boolean).map(row),tools:live.filter(p=>['Toyz/Sponge.toy','Toyz/Towel.toy'].includes(p.execution.field0?.module?.container)).map(row),allTokens:live.map(p=>h.token(p))};}"""
def one_pair(row):
    assert row['salon'],row
    assert sorted(p['module'] for p in row['tools'])==MODULES,row
    assert {p['token'] for p in row['tools']}=={p['token'] for p in row['canonical']},row
    assert all(p['direct'] and not p['deleted'] for p in row['tools']),row

def run(browser,origin,runtime,out,legacy):
    result={'status':'running','runtime':runtime,'setup':'Copied pinned pre-fix checkpoint into fresh isolated localStorage; empty pet storage.','stages':[]};s=None;closed=False
    def save(stage,**values):
        result['stages'].append({'stage':stage,**values});(out/'evidence.json').write_text(json.dumps(result,indent=2),encoding='utf-8');print(json.dumps({'stage':stage,'runtime':runtime}),flush=True)
    class SeededBrowser:
        def new_context(self,**kwargs):
            context=browser.new_context(**kwargs)
            script="if(!localStorage.getItem('__salonLegacySeeded')){localStorage.setItem('__salonLegacySeeded','1');localStorage.setItem("+json.dumps(KEY)+","+json.dumps(legacy)+");}"
            context.add_init_script(script);return context
    def state():return native(s.page,STATE)
    def go(destination):
        current=native(s.page,AREA)
        if current!=destination:travel(s.page,s.poll,s.tick,'global66aacc' if current=='Adoption Center' else 'global66ab54',0x3c90 if current=='Adoption Center' else 0x3ca4,destination)
    def strict_close():
        row=close_game(s.page,s.poll);assert row['input']['windows']==0 and not row['input']['captured'],row;return row
    def checkpoint(label):
        raw=s.page.evaluate('(key)=>localStorage.getItem(key)',KEY);assert raw
        rows=saved_rows(raw,'Salon');save(label,rows=rows);(out/(label+'.json')).write_text(raw,encoding='utf-8');assert rows==[],rows
    try:
        s=Session(SeededBrowser(),origin,runtime,[],lambda line:print(line,flush=True));assert s.runtime==runtime
        go('Salon');s.wait(20);before=state();save('duplicates',state=before,actualRuntime=s.runtime)
        assert before['salon'] and sorted(p['module'] for p in before['tools'])==sorted(MODULES*2),before
        canonical={p['token'] for p in before['canonical']};extras={p['token'] for p in before['tools']}-canonical;assert len(canonical)==len(extras)==2
        s.page.get_by_role('menubar').get_by_role('menuitem',name='Options',exact=True).click()
        s.page.get_by_role('menuitem',name=re.compile(r'^Clean',re.I)).click()
        confirm_cleanup(s.page)
        s.wait(30);after=state();save('after-cleanup',state=after);one_pair(after)
        assert {p['token'] for p in after['canonical']}==canonical
        assert extras.isdisjoint(after['allTokens']),'Extra owners must actually retire, not just become unavailable'
        go('Family Room');s.wait(10);checkpoint('after-exit-checkpoint')
        go('Salon');s.wait(20);returned=state();save('reentry',state=returned);one_pair(returned)
        save('first-close',closed=strict_close());closed=True;checkpoint('after-close-checkpoint')
        s.page.reload(wait_until='domcontentloaded');s.page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}");closed=False
        start_reloaded_session(s);actual='worker' if application_worker(s.page) else 'main';assert actual==runtime
        go('Salon');s.wait(20);restored=state();save('reload',state=restored,actualRuntime=actual);one_pair(restored)
        save('final-close',closed=strict_close());closed=True;checkpoint('final-checkpoint')
        assert not s.errors,s.errors;result['status']='passed';save('accepted')
    except Exception as error:
        result['status']='failed';save('failed',error=str(error),traceback=traceback.format_exc())
        if s and not closed:
            try:save('failure-close',closed=strict_close())
            except Exception as cleanup:save('failure-close-error',error=str(cleanup))
        raise
    finally:
        if s:s.close()

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--runtime',choices=['main','worker'],required=True);p.add_argument('--evidence-prefix',required=True);p.add_argument('--legacy-checkpoint',default='local/salon-inventory-main-before-fix-checkpoint.json');args=p.parse_args()
    fixture=ROOT/args.legacy_checkpoint;raw=fixture.read_bytes();assert hashlib.sha256(raw).hexdigest()==LEGACY_SHA
    legacy=raw.decode('utf-8');assert sorted((r['module'],r['id']) for r in saved_rows(legacy,'Salon'))==[('Toyz/Sponge.toy',131),('Toyz/Towel.toy',132),('Toyz/Wood Cat Brush.toy',126)]
    out=ROOT/args.evidence_prefix;out.mkdir(parents=True,exist_ok=False)
    paths=sorted(set([fixture]+list((ROOT/'web').rglob('*'))+list((ROOT/'build/resources/petz/native-application').rglob('*'))+list((ROOT/'tests').rglob('*.py'))+list((ROOT/'server').rglob('*.py'))))
    paths=[p for p in paths if p.is_file()];hashes=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}
    proof={'before':hashes(),'legacySha256':LEGACY_SHA};(out/'provenance.json').write_text(json.dumps(proof,indent=2))
    base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[]})
    class Handler(base):
        def log_message(self,*args):pass
    server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True)
            try:run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,out,legacy)
            finally:browser.close()
    finally:
        server.shutdown();server.server_close();proof['after']=hashes();proof['changedSource']=[k for k,v in proof['before'].items() if proof['after'].get(k)!=v];(out/'provenance.json').write_text(json.dumps(proof,indent=2));assert not proof['changedSource'],proof['changedSource']
if __name__=='__main__':main()
