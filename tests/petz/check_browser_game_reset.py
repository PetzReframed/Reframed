"""Production reset UI in isolated contexts; keep genuine saved/imported PET bytes.

The retained copy of the test male cat (built for the run) is staged through the real validated library/native
storage APIs and archived outside the live adopted roster. This tests exact
storage retention, not pet admission or gameplay after reset. No user profile
or original installation file is modified.
"""
import argparse
import base64
import hashlib
import json
import os
import sys
from pathlib import Path
import threading
import time

from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_options import start, menu, open_general, control, DIALOG
from tests.petz.native_application_context import native, application_worker, wait_native
from tests.petz.built_pets import names, pet_files

ROOT=Path(__file__).parents[2]
SOUND='R=>R.soundOptions.snapshot()'
DEBUG='R=>R.debugOptions.status()'
PORT=DIALOG+' [data-port-general-options]'
# The last one is Local Files' on/off choices (one song switched off): Reset removes it, so everything is on again.
MARKERS={'reset-acceptance-unrelated':'keep','petz-native.application.v10:keep':'unrelated-prefix','petz-native.application.v1:reset-fixture':'remove','petz-native.application.v1-files:reset-fixture':'[1,2,3]','petz-port.local-files-off':'{"version":1,"off":["songz\\\\pop.wav"]}'}
SEED=(r"""async data=>{
 const bytes=Uint8Array.from(atob(data.pet),c=>c.charCodeAt(0)),{openBrowserFileLibrary}=await import('/petz/browser-file-library.js'),{openBrowserNativePetStorage}=await import('/petz/browser-native-pet-storage.js');
 const library=await openBrowserFileLibrary(),store=await openBrowserNativePetStorage();
 try{const breed=await library.importFile(new File([Uint8Array.from(atob(data.breed),c=>c.charCodeAt(0))],'Calico.cat'));const imported=await library.importFile(new File([bytes],'"""+names()['maleCat']+r""".pet'));const head=await store.commit({name:'"""+names()['maleCat']+""".pet',bytes,stat:{ctime:1700000000,mtime:1700000000},expectedId:null});const archived=await store.move({source:head.path,target:'C:\\\\Petz\\\\RunAway Petz\\\\"""+names()['maleCat']+r""".pet',expectedId:head.id});return{importedId:imported.entry.id,breedId:breed.entry.id,nativeId:archived.id,path:archived.path};}finally{store.close();library.close();}
}""")
PETS=r"""async id=>{
 const {openBrowserFileLibrary}=await import('/petz/browser-file-library.js'),{openBrowserNativePetStorage}=await import('/petz/browser-native-pet-storage.js'),library=await openBrowserFileLibrary(),store=await openBrowserNativePetStorage();
 const encode=b=>btoa(Array.from(b,c=>String.fromCharCode(c)).join(''));
 try{const imported=new Uint8Array(await(await library.getFile(id)).arrayBuffer()),files=await store.loadFiles();return{imported:encode(imported),files:files.map(f=>({...f,bytes:encode(f.bytes)}))};}finally{store.close();library.close();}
}"""


AFTER_ALL=r"""async breedId=>{
 const {openBrowserFileLibrary}=await import('/petz/browser-file-library.js'),{openBrowserNativePetStorage}=await import('/petz/browser-native-pet-storage.js');
 const library=await openBrowserFileLibrary(),blobs=await openBrowserFileLibrary({name:'petz-native.pet-heads.v1.blobs'}),store=await openBrowserNativePetStorage();
 try{const breed=new Uint8Array(await(await library.getFile(breedId)).arrayBuffer());return{imports:await library.listFiles(),nativeFiles:(await store.loadFiles()).length,nativeBlobs:(await blobs.listFiles()).length,breed:btoa(Array.from(breed,c=>String.fromCharCode(c)).join(''))};}finally{store.close();blobs.close();library.close();}
}"""


def run(browser,origin,runtime):
    context=browser.new_context(viewport={'width':1200,'height':900})
    original_path=pet_files('maleCat')['maleCat']
    original=original_path.read_bytes();encoded=base64.b64encode(original).decode();digest=hashlib.sha256(original).hexdigest()
    # The breed file comes from the original installation; the built pets' folder holds only pet files.
    breed_path=Path(os.environ.get('PETZ_GAME_DIR') or sys.exit('Set PETZ_GAME_DIR to the original Petz 5 folder.'))/'Resource/Catz/Calico.cat';breed=breed_path.read_bytes();breed_encoded=base64.b64encode(breed).decode()
    try:
        page,errors,poll,tick=start(context,origin,runtime)
        page.on('console',lambda message:print('BROWSER_ERROR '+message.text,flush=True) if message.type=='error' else None)
        assert ('worker' if application_worker(page) else 'main')==runtime
        initial=native(page,SOUND)
        retained=page.evaluate(SEED,{'pet':encoded,'breed':breed_encoded})
        pet_before=page.evaluate(PETS,retained['importedId'])
        assert pet_before['imported']==encoded and len(pet_before['files'])==1
        assert pet_before['files'][0]['bytes']==encoded and retained['nativeId']==digest
        page.evaluate('markers=>{for(const [k,v]of Object.entries(markers))localStorage.setItem(k,v);}',MARKERS)

        def settled(kind):
            poll("kind=>document.querySelector(`[data-browser-options=${kind}] [role=dialog]`)?.getAttribute('aria-busy')==='false'",kind)
            assert page.locator(f'[data-browser-options="{kind}"] [role=alert]').inner_text()==''

        def panel(kind):
            menu(page,'^'+kind.title()+' Options')
            node=page.locator(f'[data-browser-options="{kind}"]');node.wait_for(state='visible',timeout=60000);settled(kind);return node

        def confirm_close_reload(alert):
            with page.expect_navigation(wait_until='domcontentloaded',timeout=120000):
                alert.get_by_role('button',name='Yes',exact=True).click()
                deadline=time.monotonic()+120
                while time.monotonic()<deadline:
                    try:
                        progress=page.evaluate("""()=>{const s=window.entryModule?.applicationSession?.snapshot();return s?{phase:s.phase,error:s.error?.stack??s.error?.message??null,alerts:[...document.querySelectorAll('[role=alert]')].map(e=>e.textContent)}:null;}""")
                    except Exception as error:
                        if 'Execution context was destroyed' in str(error):break
                        raise
                    if progress is None:break
                    assert progress['phase']!='failed' and not progress['error'],progress
                    assert not any('Game reset did not finish' in a for a in progress['alerts']),progress
                    page.wait_for_timeout(100)
                else:raise AssertionError('Reset did not reload: '+json.dumps(progress))

        def intact():
            assert page.evaluate(PETS,retained['importedId'])==pet_before,'Reset must preserve exact immutable bytes, native head and timestamps'
            for key,value in MARKERS.items():assert page.evaluate('k=>localStorage.getItem(k)',key)==value,key
            assert native(page,SOUND)==changed
            assert page.evaluate('()=>localStorage.getItem("petz-port.frame-rate")')==chosen_fps

        sound=panel('sound');volume=sound.get_by_label('Master volume',exact=True);volume.focus();volume.press('Home')
        for _ in range(37):volume.press('ArrowRight')
        sound.get_by_label('Mute',exact=True).check();sound.get_by_label('Mute when the game is in the background',exact=True).check()
        # Sound Options has no Apply button: every change is live at once (in the worker the write follows a moment
        # later) and the title-bar X keeps them, as Escape does, where Cancel would restore the opening values. The window
        # has no Close button.
        assert sound.get_by_role('button',name='Apply',exact=True).count()==0;settled('sound')
        wait_native(page,'R=>{const s=R.soundOptions.snapshot();return s.volume===37&&s.muted===true;}');changed=native(page,SOUND)
        assert changed['volume']==37 and changed['muted'] and page.evaluate('()=>localStorage.getItem("petz-port.background-mute")')=='true'
        assert sound.get_by_role('button',name='Close',exact=True).count()==0
        sound.get_by_role('button',name='Close window',exact=True).click();sound.wait_for(state='detached');assert native(page,SOUND)==changed,'the title-bar X keeps the changes'
        # General Options applies a Presentation FPS choice at once; the title-bar X keeps it (the window has no OK), Cancel
        # would restore the opening value.
        open_general(page);fps=page.locator(PORT).get_by_label('Presentation FPS',exact=True);default_fps=fps.input_value();chosen_fps='20' if default_fps!='20' else '40';fps.select_option(chosen_fps)
        poll('f=>localStorage.getItem("petz-port.frame-rate")===f',chosen_fps);page.locator(DIALOG).get_by_label('Close window',exact=True).click();page.locator(DIALOG).wait_for(state='detached',timeout=60000)
        assert page.evaluate('()=>localStorage.getItem("petz-port.frame-rate")')==chosen_fps,'the title-bar X keeps the Presentation FPS choice'
        debug=panel('debug')
        debug.get_by_role('button',name='Pause',exact=True).click();settled('debug');paused=native(page,DEBUG)
        assert paused['paused'] and paused['canResume'];page.wait_for_timeout(500);assert native(page,DEBUG)['runtime']['tick']==paused['runtime']['tick']
        reset=debug.get_by_role('button',name='Reset game',exact=True);assert reset.is_disabled();debug.get_by_label('Reset scope',exact=True).select_option('rooms')
        confirmations=[]
        def confirmation(dialog,accept,all_pets=False):
            confirmations.append(dialog.message)
            assert ('Permanently delete ALL saved and imported pets' if all_pets else 'Saved and imported pets will be kept') in dialog.message
            if all_pets:assert 'This cannot be undone' in dialog.message
            dialog.accept() if accept else dialog.dismiss()
        page.once('dialog',lambda d:confirmation(d,False));reset.click();settled('debug');intact();assert native(page,DEBUG)['paused']
        print(json.dumps({'stage':'reset-confirmation-cancelled','runtime':runtime,'tick':paused['runtime']['tick']}),flush=True)

        page.once('dialog',lambda d:confirmation(d,True));reset.click()
        alert=page.get_by_role('alertdialog');alert.wait_for(state='visible',timeout=60000);alert.get_by_role('button',name='No',exact=True).click();alert.wait_for(state='detached',timeout=60000)
        poll("()=>entryModule.applicationSession.snapshot().phase==='playing'");intact();after_no=native(page,DEBUG);assert after_no['paused'] and after_no['canResume'],after_no
        debug=panel('debug');debug.get_by_role('button',name='Resume',exact=True).click();settled('debug');poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',after_no['runtime']['tick']+3)
        debug.get_by_role('button',name='Pause',exact=True).click();settled('debug');assert native(page,DEBUG)['paused']
        print(json.dumps({'stage':'reset-native-close-cancelled','runtime':runtime,'continuedTick':tick()}),flush=True)

        debug.get_by_label('Reset scope',exact=True).select_option('rooms');page.once('dialog',lambda d:confirmation(d,True));debug.get_by_role('button',name='Reset game',exact=True).click()
        alert=page.get_by_role('alertdialog');alert.wait_for(state='visible',timeout=60000)
        confirm_close_reload(alert)
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        restored=native(page,SOUND);assert restored==initial,(initial,restored)
        assert page.evaluate(PETS,retained['importedId'])==pet_before
        for key,value in MARKERS.items():assert page.evaluate('k=>localStorage.getItem(k)',key)==(value if key in ['reset-acceptance-unrelated','petz-native.application.v10:keep'] else None),key
        assert page.evaluate('()=>localStorage.getItem("petz-port.frame-rate")') is None
        assert page.evaluate('()=>localStorage.getItem("petz-port.background-mute")') is None
        open_general(page);assert page.locator(PORT).get_by_label('Presentation FPS',exact=True).input_value()==default_fps;control(page,2).click();page.locator(DIALOG).wait_for(state='detached',timeout=60000)
        assert native(page,DEBUG)['running'] and not errors,errors
        print(json.dumps({'stage':'rooms-reset-accepted','runtime':runtime,'freshTick':tick(),'petBytes':len(original)}),flush=True)
        # User-authorized destructive scope is selected separately; no default
        # choice or room-only reset can reach pet deletion.
        debug=panel('debug');debug.get_by_role('button',name='Pause',exact=True).click();settled('debug')
        scope=debug.get_by_label('Reset scope',exact=True);assert scope.input_value()=='';assert debug.get_by_role('button',name='Reset game',exact=True).is_disabled();scope.select_option('all')
        page.once('dialog',lambda d:confirmation(d,False,True));debug.get_by_role('button',name='Reset game',exact=True).click();settled('debug');assert page.evaluate(PETS,retained['importedId'])==pet_before
        print(json.dumps({'stage':'all-reset-confirmation-cancelled','runtime':runtime,'paused':native(page,DEBUG)['paused']}),flush=True)
        page.once('dialog',lambda d:confirmation(d,True,True));debug.get_by_role('button',name='Reset game',exact=True).click()
        alert=page.get_by_role('alertdialog');alert.wait_for(state='visible',timeout=60000)
        confirm_close_reload(alert)
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        cleared=page.evaluate(AFTER_ALL,retained['breedId']);assert cleared['nativeFiles']==0 and cleared['nativeBlobs']==0,cleared
        assert len(cleared['imports'])==1 and cleared['imports'][0]['kind']=='cat' and cleared['imports'][0]['id']==retained['breedId'],cleared['imports']
        assert cleared['breed']==breed_encoded,'All-pet reset must keep imported breed bytes'
        for key in ['reset-acceptance-unrelated','petz-native.application.v10:keep']:assert page.evaluate('k=>localStorage.getItem(k)',key)==MARKERS[key]
        assert native(page,SOUND)==initial and native(page,DEBUG)['running'] and not errors,errors
        assert breed_path.read_bytes()==breed,'Original breed must remain unchanged'
        assert original_path.read_bytes()==original,'Original installation must remain unchanged'
        image=ROOT/f'local/game-reset-{runtime}.png';page.screenshot(path=str(image))
        result={'runtime':runtime,'confirmationCancelPreserved':True,'nativeCloseCancelPreserved':True,'pausedCloseReset':True,'petStorage':('real '+names()['maleCat']+' imported blob and native RunAway archive head; no live admission'),'petBytes':len(original),'petSha256':digest,'nativePath':retained['path'],'headAndTimesUnchangedAfterRoomsReset':True,'explicitAllRemovedPetHeadsBlobsImports':True,'importedBreedRetainedBytes':len(breed),'unrelatedStoragePreserved':True,'scopeMarkersRemoved':True,'initialSound':initial,'resetSound':restored,'defaultFps':default_fps,'tick':tick(),'confirmations':len(confirmations),'screenshot':str(image)}
        print(json.dumps({'stage':'game-reset-accepted','result':result}),flush=True);return result
    except Exception:
        try:
            evidence=page.evaluate("""async()=>{const s=window.entryModule?.applicationSession?.snapshot();return{phase:s?.phase,error:s?.error?{message:s.error.message,stack:s.error.stack}:null,application:s?.application,alerts:[...document.querySelectorAll('[role=alert],[role=alertdialog],[role=status]')].map(e=>({role:e.getAttribute('role'),text:e.textContent})),databases:await indexedDB.databases(),keys:Object.keys(localStorage).sort()};}""")
            evidence['pageErrors']=errors
            artifact=ROOT/f'local/game-reset-{runtime}-failure.json';artifact.write_text(json.dumps(evidence,indent=2),encoding='utf-8')
            page.screenshot(path=str(ROOT/f'local/game-reset-{runtime}-failure.png'))
            print(json.dumps({'stage':'reset-failure-diagnostics','evidence':evidence,'artifact':str(artifact)}),flush=True)
        except Exception as diagnostic_error:print('Reset diagnostics failed: '+str(diagnostic_error),flush=True)
        raise
    finally:context.close()


def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');args=parser.parse_args()
    base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
    class Handler(base):
        def log_message(self,*args):pass
    server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True)
            try:run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime)
            finally:browser.close()
    finally:server.shutdown();server.server_close()


if __name__=='__main__':main()
