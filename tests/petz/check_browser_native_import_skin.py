"""The Case's skin from a picture file: leaving without a choice, an invalid BMP, real pixels, Case input and Close/reload.

The skin is chosen in File > File Manager... (Skinz): the picture is added there and its row ticked, which runs the
original Select Skinz command with that file. Only deterministic BMP fixture bytes are supplied.
Native state is read passively; the selected SkinName persists through native Close.
A second pass runs with File Manager hidden by the deployment: File > Select Skinz... is then still in the menu, and
its picker cancels, shows the original's warning for a bitmap the Case refuses, and applies a chosen picture.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import struct
import threading
import time

import pefile
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_options import start
from tests.petz.check_browser_native_goto import AREA, BUTTON, travel
from tests.petz.check_browser_native_family_mode_upgrade import close_game
from tests.petz.native_application_context import native, application_worker
from tests.petz.native_checkpoint_options import checkpoint_option
from tools.petz.assets.source import game_file

ROOT=Path(__file__).parents[2]
DEFAULT=game_file('Skinz/Default.bmp')
ORIGINAL=Path(os.environ.get('PETZ_GAME_DIR',''))/'Petz 5.exe'
COLOR=[131,203,17]  # Native BGR, deliberately nontransparent.
STATE=r"""async R=>{
 const{world:w,heap:h}=R.owners,a=w.global66ab54,s=a.execution,f=s.field3c24,shared=f.field148;
 const bytes=p=>p instanceof Uint8Array?p:h.bytes(p),text=p=>String.fromCharCode(...bytes(p)).split('\0')[0];
 const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
 const rows=Array.from({length:shared.field88},(_,i)=>Array.isArray(shared.field84)?shared.field84[i]:h.readPointer(shared.field84,i*4));
 const frames=[];let sample=null;
 for(const row of rows){const name=text(row.field10),payload=bytes(row.field8).subarray(0,row.field4),headers=bytes(row.field18).subarray(0,row.field1c*24);
  frames.push({name,count:row.field1c,pixels:await hash(payload),headers:await hash(headers)});
  if(name==='SizeBA'){
   const d=new DataView(headers.buffer,headers.byteOffset,headers.byteLength),width=d.getUint16(10,true),height=d.getUint16(8,true),offset=d.getUint32(12,true),pd=new DataView(payload.buffer,payload.byteOffset,payload.byteLength),limit=offset+pd.getUint32(offset,true),target=(87-64)*width+(285-275);let at=offset+4,pixel=0;
   if(width!==307||height!==232)throw Error('Unexpected original SizeBA crop');
   while(at<limit){const op=payload[at++],count=(op&127)||128;for(let n=0;n<count;n++,pixel++){const color=op&128?null:Array.from(payload.subarray(at,at+3));if(!(op&128))at+=3;if(pixel===target)sample=color;}}
   if(pixel!==width*height)throw Error('Malformed native skin pixels');
  }
 }
 const rect=[s.field140,s.field144,s.field148,s.field14c];return{tick:w.getShlGlobals().field368,path:text(h.bytes(a,0x3e48,260)),film:h.token(f),size:s.field3c60,rect,center:[Math.trunc((rect[0]+rect[2])/2),Math.trunc((rect[1]+rect[3])/2)],frames,sample,frameCount:rows.reduce((n,r)=>n+r.field1c,0),modal:w.getShlGlobals().field550,stack:h.stackDiagnostics()};
}"""
STORED=r"""async()=>{const{openBrowserNativeUploadStorage}=await import('/petz/browser-native-upload-storage.js'),s=await openBrowserNativeUploadStorage();try{return(await s.loadFiles()).map(f=>({path:f.path,size:f.bytes.length}));}finally{s.close();}}"""


def fixture_bmps():
    good=bytearray(DEFAULT.read_bytes())
    assert good[:2]==b'BM' and struct.unpack_from('<iiHHI',good,18)==(800,600,1,24,0)
    offset=struct.unpack_from('<I',good,10)[0]
    for y in range(84,92):
        for x in range(282,290):
            at=offset+((599-y)*800+x)*3
            good[at:at+3]=bytes(COLOR)
    width,height=8,8
    pixels=bytes(COLOR)*(width*height)
    bad=bytearray(54)
    struct.pack_into('<2sI',bad,0,b'BM',54+len(pixels))
    struct.pack_into('<I',bad,10,54)
    struct.pack_into('<IiiHHII',bad,14,40,width,height,1,24,0,len(pixels))
    return bytes(good),bytes(bad)+pixels


def original_warning():
    pe=pefile.PE(str(ORIGINAL))
    try:
        strings=next(e for e in pe.DIRECTORY_ENTRY_RESOURCE.entries if e.id==6)
        block=next(e for e in strings.directory.entries if e.id==0x20a4//16+1)
        entry=block.directory.entries[0].data.struct
        data=pe.get_data(entry.OffsetToData,entry.Size);at=0
        for index in range(16):
            length=struct.unpack_from('<H',data,at)[0];at+=2
            value=data[at:at+2*length].decode('utf-16le');at+=2*length
            if index==0x20a4%16:return value
    finally:
        pe.close()


LOCAL=r"""async()=>{const m=await import('/petz/browser-local-files-store.js'),s=await m.openBrowserLocalFilesStore();try{return(await s.list()).map(r=>({path:'C:\\Petz\\Skinz\\'+r.name,folder:r.folder,size:r.size}));}finally{s.close();}}"""


def run(browser,origin,runtime,out,fallback=False):
    context=browser.new_context(viewport={'width':1200,'height':900},service_workers='block')
    result={'runtime':runtime,'status':'running','stages':[],'persistence':'native Close, then fresh page','path':'File > Select Skinz... (File Manager hidden)' if fallback else 'File > File Manager..., Skinz'}
    def save(stage,**values):
        result['stages'].append({'stage':stage,**values})
        (out/'evidence.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
        print(json.dumps({'stage':stage,'runtime':runtime}),flush=True)
    try:
        page,errors,poll,tick=start(context,origin,runtime)
        assert ('worker' if application_worker(page) else 'main')==runtime
        if native(page,AREA)=='Adoption Center':travel(page,poll,tick,'global66ab54', 0x3ca4,'Family Room')
        wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n,timeout=90)
        state=lambda:native(page,STATE)
        wait(20);baseline=state();save('baseline',state=baseline)
        # Non-default skins add twelve fitted toolbar frames to the original 47.
        assert baseline['frameCount']==47 and baseline['size']==1
        def picker():
            page.get_by_role('menubar').get_by_role('menuitem',name='File',exact=True).click()
            page.get_by_role('menuitem',name=re.compile(r'^Select Skinz',re.I)).click()
            dialog=page.locator('dialog[open][data-native-open-file=true]')
            dialog.wait_for(state='visible',timeout=30000)
            return dialog
        def choose(data,name):
            dialog=picker()
            dialog.locator('input[type=file]').set_input_files({'name':name,'mimeType':'image/bmp','buffer':data})
            use=dialog.get_by_role('button',name='Open',exact=True)
            use.wait_for(state='visible');poll("()=>{const d=document.querySelector('dialog[open]');return d&&[...d.querySelectorAll('button')].some(b=>b.textContent==='Open'&&!b.disabled);}")
            use.click()
        def preserved(current):
            for key in ['path','film','size','center','frames','sample']:
                assert current[key]==baseline[key],(key,baseline,current)
        files=page.locator('[data-browser-options=local-files]')
        def idle():
            page.wait_for_function("()=>{const o=document.querySelector('[data-browser-options=local-files]'),d=o?.querySelector('[role=dialog]');return d&&d.getAttribute('aria-busy')==='false'&&!o.querySelector('[data-local-files-list]').textContent.includes('Reading');}",timeout=60000);page.wait_for_timeout(200)
        def window():
            page.get_by_role('menubar').get_by_role('menuitem',name='File',exact=True).click()
            page.get_by_role('menuitem',name='File Manager...',exact=True).click();files.wait_for(state='visible',timeout=30000);idle()
            files.locator('[data-local-files-folder=skinz]').click();page.wait_for_timeout(150)
        def add(data,name):
            files.locator('input[type=file]').set_input_files({'name':name,'mimeType':'image/bmp','buffer':data})
            page.wait_for_function("n=>[...document.querySelectorAll('[data-browser-options=local-files] [data-local-files-results] [data-result]')].some(r=>r.dataset.name===n)",arg=name,timeout=60000);idle()
            return page.evaluate("n=>{const r=[...document.querySelectorAll('[data-browser-options=local-files] [data-local-files-results] [data-result]')].find(r=>r.dataset.name===n);return{kind:r.dataset.result,code:r.dataset.code??null,text:r.textContent};}",name)
        if fallback:
            assert page.get_by_role('menuitem',name='File Manager...',exact=True).count()==0
            picker().get_by_role('button',name='Cancel',exact=True).click();wait(4)
            cancelled=state();preserved(cancelled);save('cancelled',state=cancelled)
            assert page.evaluate(STORED)==[]
            good,bad=fixture_bmps()
            for name,data in [('invalid-small-skin.bmp',bad),('malformed-skin.bmp',b'BMbroken')]:
                choose(data,name)
                warning=page.get_by_role('alertdialog');warning.wait_for(state='visible',timeout=30000)
                expected=original_warning();actual=warning.inner_text()
                assert ' '.join(expected.split()) in ' '.join(actual.split()),(expected,actual)
                warning.get_by_role('button',name='OK',exact=True).click();wait(4)
                invalid=state();preserved(invalid);save('invalid-rejected',filename=name,warning=actual,state=invalid)
            choose(good,'distinctive-skin.bmp');wait(5)
            selected=state();save('selected',state=selected)
            assert selected['path'].lower()=='c:\\uploads\\distinctive-skin.bmp' and selected['sample']==COLOR and selected['frames']!=baseline['frames'] and selected['frameCount']==59
            # The upload is stored once it is packed (browser-native-upload-storage.js), a moment after the game has it.
            until=time.monotonic()+120
            while not any(r['path']==selected['path'] and r['size']==len(good) for r in page.evaluate(STORED)):assert time.monotonic()<until,page.evaluate(STORED);page.wait_for_timeout(200)
            closed=close_game(page,poll);assert not errors,errors
            result['status']='passed';save('accepted',closed=closed);return
        # The menu has File Manager... in Select Skinz...'s place. Opening the window and leaving it changes nothing.
        page.get_by_role('menubar').get_by_role('menuitem',name='File',exact=True).click()
        assert page.get_by_role('menuitem',name=re.compile(r'^Select Skinz',re.I)).count()==0 and page.get_by_role('menuitem',name='File Manager...',exact=True).count()==1
        page.keyboard.press('Escape')
        window();files.locator('[data-file-directory=base]').dblclick()
        assert [t.strip() for t in files.locator('[data-local-files-row][data-current=true] [data-column=name]').all_inner_texts()]==['Default.bmp']
        page.keyboard.press('Escape');assert files.count()==0;wait(4)
        cancelled=state();preserved(cancelled);save('cancelled',state=cancelled)
        assert page.evaluate(STORED)==[] and page.evaluate(LOCAL)==[]
        good,bad=fixture_bmps()
        # A bitmap the Case would refuse does not reach it: the window refuses it with a sentence and stores nothing.
        window()
        for name,data,code in [('invalid-small-skin.bmp',bad,'skin-size'),('malformed-skin.bmp',b'BMbroken','skin-format')]:
            refused=add(data,name)
            assert refused['kind']=='refused' and refused['code']==code and page.get_by_role('alertdialog').count()==0,refused
            wait(4);invalid=state();preserved(invalid);save('invalid-rejected',filename=name,refusal=refused['text'],state=invalid)
        assert page.evaluate(LOCAL)==[]
        added=add(good,'distinctive-skin.bmp');assert added['kind']=='added',added
        files.locator('[data-local-files-row]').filter(has=page.locator('[data-column=name]',has_text=re.compile(r'^distinctive-skin\.bmp$'))).locator('[data-column=check]').click()
        page.wait_for_timeout(150);idle();said=files.locator('[data-local-files-status]').inner_text()
        assert 'The Case now wears distinctive-skin.bmp.' in said,said
        assert [t.strip() for t in files.locator('[data-local-files-row][data-current=true] [data-column=name]').all_inner_texts()]==['distinctive-skin.bmp']
        page.keyboard.press('Escape');wait(5)
        selected=state();save('selected',state=selected)
        assert selected['path']!=baseline['path'] and selected['path']=='C:\\Petz\\Skinz\\distinctive-skin.bmp'
        assert selected['sample']==COLOR and selected['sample']!=baseline['sample']
        assert selected['frames']!=baseline['frames'] and selected['film']!=baseline['film']
        assert selected['frameCount']==59 and selected['center']==baseline['center'] and selected['size']==baseline['size']
        assert selected['stack']=={'frames':0,'bytes':0} and not selected['modal']
        assert any(r['path']==selected['path'] and r['size']==len(good) and r['folder']=='skinz' for r in page.evaluate(LOCAL)) and page.evaluate(STORED)==[]
        page.screenshot(path=str(out/'selected.png'))
        # The skin's original size button must still receive public native input.
        p=native(page,BUTTON,['global66ab54',0x3cc4]);page.mouse.move(p['x'],p['y']);page.mouse.down();wait(2);page.mouse.up();wait(6)
        changed=state();assert changed['size']!=selected['size'],changed;save('public-size-button',state=changed)
        closed=close_game(page,poll);save('first-close',closed=closed)
        checkpoint=page.evaluate("localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')")
        assert checkpoint
        (out/'checkpoint.json').write_text(checkpoint,encoding='utf-8')
        path=checkpoint_option(checkpoint,'Case SkinName')
        assert path is not None and path.split(b'\0',1)[0].decode('latin1')==selected['path']
        page.reload(wait_until='domcontentloaded');page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        if native(page,AREA)=='Adoption Center':travel(page,poll,tick,'global66ab54', 0x3ca4,'Family Room')
        wait(5);restored=state();save('restored-after-close',state=restored)
        assert restored['path']==selected['path'] and restored['sample']==COLOR and restored['frames']==selected['frames']
        assert restored['size']==changed['size'] and restored['center']==changed['center']
        closed=close_game(page,poll);assert not errors,errors
        result['status']='passed';save('accepted',closed=closed)
    except Exception as error:
        result['status']='failed'
        save('failed',error=str(error))
        if 'page' in locals():
            try:page.screenshot(path=str(out/'failure.png'))
            except Exception:pass
        raise
    finally:
        context.close()


def main():
    if not os.environ.get('PETZ_GAME_DIR'):raise SystemExit('Set PETZ_GAME_DIR to the original Petz 5 folder.')
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime',choices=['main','worker'],default='worker')
    parser.add_argument('--evidence-prefix',required=True)
    args=parser.parse_args();out=ROOT/args.evidence_prefix;out.mkdir(parents=True,exist_ok=False)
    helpers=['check_browser_native_options.py','check_browser_native_goto.py','check_browser_native_family_mode_upgrade.py','native_application_context.py','native_checkpoint_options.py']
    paths=list((ROOT/'web').rglob('*.js'))+[Path(__file__),DEFAULT,ORIGINAL,ROOT/'server/shared/server.py']+[ROOT/'tests'/'petz'/name for name in helpers]
    hashes=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}
    proof={'before':hashes()};(out/'provenance.json').write_text(json.dumps(proof,indent=2))
    assets=load_project_assets();servers=[]
    for hidden in ([],['menu.file.local_files']):  # the second server: a deployment that hides File Manager
        base=handler_for(assets,runtime_config={'hidden':hidden,'disabled':[],'skipPregame':True})
        class Handler(base):
            def log_message(self,*args):pass
        servers.append(PetzHTTPServer(('127.0.0.1',0),Handler));threading.Thread(target=servers[-1].serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True)
            try:
                run(browser,f'http://127.0.0.1:{servers[0].server_port}',args.runtime,out)
                (out/'fallback').mkdir();run(browser,f'http://127.0.0.1:{servers[1].server_port}',args.runtime,out/'fallback',fallback=True)
                assert hashes()==proof['before']
            finally:browser.close()
    finally:
        for server in servers:server.shutdown();server.server_close()
        proof['after']=hashes();proof['changedSource']=[k for k,v in proof['before'].items() if proof['after'].get(k)!=v]
        (out/'provenance.json').write_text(json.dumps(proof,indent=2))
if __name__=='__main__':main()
