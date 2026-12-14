"""Mods: Options > Mods... and the install, restart, use, save, reload, remove cycle for Case skins and Music Box tracks.

Synthetic packs only (tests/petz/mod-fixture-build.mjs): a static catalog served from this machine on its own origin
(the page reaches it through the deployment's approved origin, CSP connect-src and CORS) and local package files.
One browser profile is carried through every stage:

 1. no packs: the game starts without fetching a mods module; the window opens, tabs and the list answer the
    keyboard, search and category filter the catalog, an unsupported pack says why, a package that does not match
    its catalog hash and two hostile local packages are refused with a code and a report, and nothing is enabled;
 2. install a pack with a dependency: the plan names both packs and the download size; both are pending;
    an older version is installed, Updates finds the newer one and replaces it, the unused ones are removed;
 3. Restart Now: both packs are mounted and enabled; the Music Box lists the track by its label and plays the
    pack's file; File > File Manager... lists the pack's skin in Skinz and the Case takes it when it is ticked;
 4. the game's own close, then a fresh page: the skin and the track are still there; the pack in use cannot be
    disabled, the pack another one requires cannot be disabled;
 5. a local package is imported; after a restart its skin replaces the first, whose pack stays protected until
    the game has closed and saved the new choice, is then disabled, cannot be removed while this game still has
    it mounted, and is removed after the next start; a plain picture replaces the last pack skin and the store
    ends empty;
 6. a start that follows an unfinished one leaves mods out and the window offers the return to the previous set;
    a stored pack whose bytes were changed is left out with a notice and the game runs;
 7. the catalog host stops: installed packs are still listed, Browse shows the saved list as stale;
 8. the window at 390x844 and 844x390 with touch: inside the screen, 44-pixel controls.

Run once per runtime:
  .venv\\Scripts\\python.exe -X utf8 tests/petz/check_browser_mods.py --runtime worker --out local/mods-overnight/check-worker

The exact-engine recovery dialog needs only the checkout, Node and Playwright Chromium:
  python -m tests.petz.check_browser_mods --engine-recovery-only --browser chromium --out local/mods-upgrade
"""
import argparse
import json
import re
import subprocess
import sys
import threading
import time
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from server.petz.mods import ModsConfig
from server.shared.server import handler_for, PetzHTTPServer

SONGS = r"""R=>{const w=R.owners.world,out=new Uint8Array(320),names=[],h=w.findFirstFileA('C:\\Petz\\Resource\\Songz\\*.wav',out);if(h===-1)return names;do{names.push(String.fromCharCode(...out.subarray(44,44+out.subarray(44,304).indexOf(0))));}while(w.findNextFileA(h,out));w.findClose(h);return names.sort();}"""
SKINS = r"""R=>{const w=R.owners.world,out=new Uint8Array(320),names=[],h=w.findFirstFileA('C:\\Petz\\Skinz\\*.bmp',out);if(h===-1)return names;do{names.push(String.fromCharCode(...out.subarray(44,44+out.subarray(44,304).indexOf(0))));}while(w.findNextFileA(h,out));w.findClose(h);return names.sort();}"""
LABELS = r"""R=>Boolean(R.owners.world.nativeModTrackLabels)"""
# Sounds of the mixer that come from a pack track, and whether each is playing now.
PLAYING = r"""async R=>{const{nativeSoundCacheStorage}=await import('/petz/native-sound-cache-storage.js');const{world:w,audio}=R.owners,c=nativeSoundCacheStorage(w.getNativeSoundMixerGlobals()),rows=[];for(let i=0;i<c.count;i++){const row=c.slots[i],path=String(row.field0);if(path.toLowerCase().includes('songz\\mod_'))rows.push({path,playing:audio.inspect(row.field120).playing});}return rows;}"""
JUKEBOX = r"""async R=>{for(let i=200;i>0;i--){const s=await R.jukebox.snapshot(i);if(s.available)return s;}return null;}"""
STORE = r"""async()=>{const {openModPackBackend}=await import('/petz/browser-mod-store.js'),b=await openModPackBackend();try{const o=await b.overview();return{count:o.meta.count,bytes:o.meta.bytes,generation:o.active.generation,active:o.active.entries.map(e=>e.key),packs:o.summaries.map(s=>s.key),retained:o.retained,lock:o.active.lock??null};}finally{b.close();}}"""
TAMPER = r"""async key=>{const db=await new Promise((ok,no)=>{const q=indexedDB.open('petz-mods.packs.v1');q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error);});try{return await new Promise((ok,no)=>{const t=db.transaction('records','readwrite'),s=t.objectStore('records'),q=s.get('pack:'+key);q.onsuccess=()=>{const r=q.result;r.files[0][1][2000]^=255;s.put(r,'pack:'+key);};t.oncomplete=()=>ok(true);t.onabort=()=>no(t.error);});}finally{db.close();}}"""
# Where the saved game options name a mounted pack file: [storage key, option name or "", path].
SAVED = r"""()=>{const NAME=/[a-z]:\\[\x20-\x7e]*?\\mod_[0-9a-f]{64}\.(?:bmp|wav)/gi,found=[];
const take=(key,name,bytes)=>{if(!Array.isArray(bytes)||bytes.length>4096)return;for(const m of String.fromCharCode(...bytes).matchAll(NAME))found.push([key.slice(0,120),name,m[0]]);};
const scan=(key,v)=>{if(Array.isArray(v))take(key,'',v);else if(Array.isArray(v?.values))for(const row of v.values)take(key,String(row?.name),row?.bytes);};
for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(!key.startsWith('petz-native.application.v1:'))continue;let v;try{v=JSON.parse(localStorage.getItem(key));}catch{continue;}scan(key,v);
 for(const e of Array.isArray(v?.entries)?v.entries:[]){if(typeof e?.[1]!=='string')continue;try{scan(key+' > '+e[0],JSON.parse(e[1]));}catch{}}}
return found;}"""
LAYOUT = r"""()=>{const o=document.querySelector('[data-browser-options=mods]');if(!o)return null;const d=o.querySelector('[role=dialog]'),r=e=>{const b=e.getBoundingClientRect();return{left:b.left,top:b.top,right:b.right,bottom:b.bottom,width:b.width,height:b.height};},shown=e=>e.offsetParent!==null&&!e.hidden;
return{viewport:[innerWidth,innerHeight],dialog:r(d),close:r(d.querySelector('.nd-close')),buttons:[...d.querySelectorAll('button')].filter(shown).filter(b=>!b.classList.contains('nd-close')).map(b=>({text:b.textContent.slice(0,30),...r(b)})),fields:[...d.querySelectorAll('select,input[type=search]')].filter(shown).map(e=>({tag:e.tagName,...r(e)})),
active:document.activeElement?.closest?.('[data-browser-options=mods]')?(document.activeElement.textContent||document.activeElement.getAttribute('aria-label')||document.activeElement.tagName):'outside',overflowX:d.scrollWidth>d.clientWidth+1};}"""


@contextmanager
def archive_workers(page, count):
    """Observe package decoding and termination through the real browser's worker events."""
    started, closed = set(), set()

    def observe(worker):
        if worker.url.endswith('/petz/browser-mod-archive-worker.js'):
            started.add(worker)
            worker.once('close', lambda _: closed.add(worker))

    page.on('worker', observe)
    try:
        yield
        deadline = time.monotonic() + 5
        while len(closed) < count and time.monotonic() < deadline:
            page.wait_for_timeout(25)
        assert len(started) == count and closed == started, (count, len(started), len(closed))
    finally:
        page.remove_listener('worker', observe)


class CatalogHost:
    """A static catalog on its own origin, answering cross-origin requests; it records paths and can go away."""

    def __init__(self, root):
        host = self
        root = Path(root).resolve()
        files = {'/' + p.relative_to(root).as_posix(): p.resolve() for p in root.rglob('*')
                 if p.is_file() and p.resolve().is_relative_to(root)}
        self.log, self.down = [], False

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass

            def do_GET(self):
                host.log.append(self.path)
                path = files.get(self.path)
                if host.down or path is None or not path.is_file() or not path.resolve().is_relative_to(root):
                    self.send_response(503 if host.down else 404)
                    self.send_header('Access-Control-Allow-Origin', '*')
                    self.send_header('Content-Length', '0')
                    self.end_headers()
                    return
                raw = path.read_bytes()
                self.send_response(200)
                self.send_header('Content-Type', 'application/json' if path.suffix == '.json' else 'application/octet-stream')
                self.send_header('Content-Length', str(len(raw)))
                self.send_header('Access-Control-Allow-Origin', '*')
                self.send_header('Cross-Origin-Resource-Policy', 'cross-origin')
                self.send_header('Cache-Control', 'no-cache')
                self.end_headers()
                self.wfile.write(raw)

        self.server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
        self.origin = f'http://127.0.0.1:{self.server.server_port}'
        threading.Thread(target=self.server.serve_forever, daemon=True).start()

    def close(self):
        self.server.shutdown()
        self.server.server_close()


def engine_upgrade_controls(browser, origin, fixtures):
    """Use two service lifetimes, real IndexedDB and the shipped Installed tab on an isolated page."""
    ids = ['prior.one', 'prior.two', 'needs.prior', 'still.compatible']
    keys = [value + '@1.0.0' for value in ids]
    labels = json.loads((ROOT / 'web/content/ui-en.json').read_text(encoding='utf-8'))
    context = browser.new_context()
    try:
        page = context.new_page()
        page.route(origin + '/__mods_upgrade', lambda route: route.fulfill(
            content_type='text/html', body='<main style="height:100vh"></main>'))
        def package(route):
            value = route.request.url.rsplit('/', 1)[-1]
            assert value in ids
            route.fulfill(path=str(fixtures / 'upgrade' / (value + '.petzmod')), content_type='application/octet-stream')
        page.route(origin + '/__mods_upgrade/*', package)
        page.goto(origin + '/__mods_upgrade')
        page.evaluate("""async ids=>{
          const {createBrowserModService}=await import('/petz/browser-mod-service.js');
          const {createBrowserModBoot}=await import('/petz/browser-mod-boot.js');
          const old=await createBrowserModService({config:{engineVersion:'git-'+'4'.repeat(40),localImport:true}});
          const boot=createBrowserModBoot({storage:localStorage,configuration:{mods:{enabled:true}}});
          try{
            for(const id of ids){
              const response=await fetch('/__mods_upgrade/'+id);
              if(!response.ok)throw Error('Missing recovery fixture '+id);
              await old.importLocal(new File([await response.blob()],id+'.petzmod'));
            }
            const state=await old.state();boot.setActive(state.generation,state.active.length);
            if(!boot.begin().modsActive)throw Error('Previous selection did not begin');
          }finally{old.close();boot.release();}
        }""", ids)
        page.reload()
        page.evaluate("""async()=>{
          const {createBrowserModService}=await import('/petz/browser-mod-service.js');
          const {createBrowserModsPanel}=await import('/petz/browser-mods-panel.js');
          const {createBrowserModBoot}=await import('/petz/browser-mod-boot.js');
          const boot=createBrowserModBoot({storage:localStorage,configuration:{mods:{enabled:true}}});
          if(boot.begin().modsActive||!boot.safeMode)throw Error('Expected safe mode after interrupted start');
          const service=await createBrowserModService({config:{}});
          await createBrowserModsPanel({container:document.querySelector('main'),service,boot,references:()=>boot.references()}).open();
        }""")
        panel = page.locator('[data-browser-options=mods]')
        panel.locator(f'[data-mods-row="{keys[0]}"]').click()
        button = lambda key: panel.get_by_role('button', name=labels[key], exact=True)
        before = page.evaluate(STORE)
        assert sorted(before['active']) == sorted(keys)
        button('mods.action.reviewIncompatible').click()
        # Check the plan itself; all installed names are also visible in the list above it.
        details = panel.locator('[data-mods-details]')
        incompatible = details.get_by_text(labels['mods.plan.incompatible'].split('{packs}')[0], exact=False).inner_text()
        assert all(key in incompatible for key in keys[:2]) and all(key not in incompatible for key in keys[2:])
        assert details.get_by_text(labels['mods.plan.requiredBy'].replace('{packs}', keys[2]), exact=True).is_visible()
        button('mods.action.cancel').click()
        assert not button('mods.action.disableListed').is_visible() and page.evaluate(STORE) == before
        button('mods.action.reviewIncompatible').click()
        button('mods.action.disableListed').click()
        panel.get_by_text(labels['mods.done.disabledListed'], exact=True).wait_for(state='visible')
        after = page.evaluate(STORE)
        assert after['active'] == [keys[3]] and sorted(after['packs']) == sorted(keys)
        assert after['generation'] == before['generation'] + 1
        return {'disabled': keys[:3], 'survivor': keys[3], 'generation': after['generation']}
    finally:
        context.close()


def missing_skin_restore(browser, origin, runtime, backup, source_skin, fixtures):
    from tests.petz.check_browser_native_salon_towel import activated_start as start
    from tests.petz.check_browser_native_import_skin import STATE as SKIN
    from tests.petz.native_application_context import native
    from tests.petz.check_browser_file_transfer_menu import file_panel
    from tests.petz.check_browser_player_backup import STORES, PHOTO, archive
    labels = json.loads((ROOT / 'web/content/ui-en.json').read_text(encoding='utf-8'))
    _, members = archive(backup)
    lock = json.loads(members['Mods/lock.json'])
    keys = lock['order']
    assert keys == ['overnight.chime-tracks@1.0.0', 'overnight.day-bundle@1.0.0']
    target = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page, errors, poll, _ = start(target, origin, runtime)
        before = page.evaluate(STORES)
        assert before['photos'] == [] and page.evaluate(STORE)['active'] == []
        original_skin = native(page, SKIN)
        assert original_skin['frames'] and original_skin['frameCount'] > 0
        marker = 'petz-port.missing-skin-acceptance'
        page.evaluate('k=>localStorage.setItem(k,"destination")', marker)
        document = page.evaluate('performance.timeOrigin')
        confirms, decisions = [], []

        def respond(dialog):
            confirms.append((dialog.type, dialog.message))
            if decisions and decisions.pop(0):
                dialog.accept()
            else:
                dialog.dismiss()

        page.on('dialog', respond)
        panel = file_panel(page, 'restore')
        panel.locator('input[type=file]').set_input_files({'name': 'case-backup.zip', 'mimeType': 'application/zip', 'buffer': backup})
        restore = panel.get_by_role('button', name='Restore and reload', exact=True)
        picker = page.get_by_role('dialog', name=labels['transfer.modFilesTitle'], exact=True)
        def expect_picker(expected):
            picker.wait_for(state='visible', timeout=90000)
            options = picker.get_by_label(labels['transfer.modPackLabel']).locator('option').all_text_contents()
            assert sorted(options) == sorted(expected), options
            assert labels['transfer.modFilesHint'] in picker.inner_text()
        def supply(key, file):
            picker.get_by_label(labels['transfer.modPackLabel']).select_option(key)
            picker.get_by_label(labels['transfer.modFilesLabel']).set_input_files(file)
            picker.get_by_role('button', name=labels['transfer.verifyModFiles'], exact=True).click()
        def check_missing(pair):
            assert len(pair) == 2 and pair[0] == ('confirm', labels['restore.settingsConfirm']), pair
            kind, message = pair[1]
            prefix, suffix = labels['restore.missingMods'].split('{packs}')
            assert kind == 'confirm' and message.startswith(prefix) and message.endswith(suffix), pair
            lines = message[len(prefix):len(message)-len(suffix) if suffix else None].splitlines()
            summary = labels['restore.modIssue.missing']['other'].replace('{count}', str(len(keys)))
            assert lines[0] == summary and sorted(lines[1:]) == sorted(keys), lines
        can_supply = page.evaluate("async()=>(await (await fetch('/api/runtime-config')).json()).mods.localImport")
        decisions.extend([True] if can_supply else [True, False])
        restore.click()
        if can_supply:
            expect_picker(keys)
            picker.get_by_role('button', name=labels['transfer.cancel'], exact=True).click()
        panel.wait_for(state='visible', timeout=60000)
        if can_supply:
            assert confirms == [('confirm', labels['restore.settingsConfirm'])]
        else:
            check_missing(confirms)
        assert not decisions
        assert page.evaluate('performance.timeOrigin') == document
        assert page.evaluate('entryModule.applicationSession.snapshot().phase') == 'playing'
        assert page.evaluate(STORES) == before
        assert page.evaluate('k=>localStorage.getItem(k)', marker) == 'destination'

        confirms.clear()
        decisions.extend([True] if can_supply else [True, True])
        restore.click()
        if can_supply:
            expect_picker(keys)
            picker.get_by_role('button', name=labels['transfer.filesOnly'], exact=True).click()
        yes = page.get_by_role('alertdialog').get_by_role('button', name='Yes', exact=True)
        yes.wait_for(state='visible', timeout=90000)
        if can_supply:
            assert confirms == [('confirm', labels['restore.settingsConfirm'])]
        else:
            check_missing(confirms)
        assert not decisions
        with page.expect_navigation(wait_until='domcontentloaded', timeout=240000):
            yes.click()
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        assert page.evaluate('performance.timeOrigin') != document
        assert page.evaluate('k=>localStorage.getItem(k)', marker) == 'destination'
        photos = page.evaluate(STORES)['photos']
        assert any(row['name'] == 'petz0.bmp' and bytes(row['bytes']) == PHOTO for row in photos)
        restored_skin = native(page, SKIN)
        for field in ['path', 'frames', 'frameCount', 'sample']:
            assert restored_skin[field] == original_skin[field], field
        assert page.evaluate(STORE)['active'] == [] and not errors, errors
        outcomes = {'declineKeptGame': True, 'filesOnlyKeptSettings': True, 'restoredPhotoBytes': len(PHOTO)}
        if not can_supply:
            return {**outcomes, 'supplyDisabled': True}
        archives = {row['key']: fixtures / 'catalog' / 'v1' / 'packages' / (row['packageSha256']+'.petzmod') for row in lock['packs']}
        staged_before = page.evaluate(STORE)
        assert staged_before['packs'] == [] and staged_before['active'] == []
        panel = file_panel(page, 'restore')
        panel.locator('input[type=file]').set_input_files({'name': 'case-backup.zip', 'mimeType': 'application/zip', 'buffer': backup})
        confirms.clear()
        decisions.extend([True, True])
        panel.get_by_role('button', name='Restore and reload', exact=True).click()
        expect_picker(keys)
        # Keep the length, ID label and filename. Only the original archive digest differs.
        wrong = bytearray(archives[keys[1]].read_bytes())
        wrong[-1] ^= 1
        supply(keys[1], {'name': archives[keys[1]].name, 'mimeType': 'application/octet-stream', 'buffer': bytes(wrong)})
        expect_picker(keys)
        assert labels['transfer.modFileFailed'].split('{message}')[0] in picker.inner_text()
        assert page.evaluate(STORE) == staged_before
        # Supply the dependent first. Its correct bytes are staged, but the
        # selection must remain empty until the required Chime pack is supplied.
        with archive_workers(page, 1):
            supply(keys[1], str(archives[keys[1]]))
            expect_picker(keys[:1])
        partial = page.evaluate(STORE)
        assert partial['packs'] == [keys[1]] and partial['active'] == [] and partial['generation'] == staged_before['generation']
        supply(keys[0], str(archives[keys[0]]))
        yes = page.get_by_role('alertdialog').get_by_role('button', name='Yes', exact=True)
        yes.wait_for(state='visible', timeout=90000)
        expected = [('confirm', labels['restore.settingsConfirm']), ('confirm', labels['restore.selectMods'].replace('{packs}', '\n'.join(keys)))]
        assert confirms == expected and not decisions, confirms
        installed = page.evaluate(STORE)
        assert sorted(installed['packs']) == sorted(keys) and installed['active'] == [] and installed['generation'] == staged_before['generation']
        # Native No cancels shutdown: the user-approved stage survives while
        # the saved settings and active selection remain the destination's.
        current_document = page.evaluate('performance.timeOrigin')
        page.get_by_role('alertdialog').get_by_role('button', name='No', exact=True).click()
        panel.wait_for(state='visible', timeout=90000)
        assert page.evaluate('entryModule.applicationSession.snapshot().phase') == 'playing'
        assert page.evaluate('performance.timeOrigin') == current_document and page.evaluate(STORE) == installed
        assert page.evaluate('k=>localStorage.getItem(k)', marker) == 'destination'
        confirms.clear()
        decisions.extend([True, True])
        panel.get_by_role('button', name='Restore and reload', exact=True).click()
        yes.wait_for(state='visible', timeout=90000)
        assert confirms == expected and not decisions
        assert not picker.is_visible()
        with page.expect_navigation(wait_until='domcontentloaded', timeout=240000):
            yes.click()
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        selected = page.evaluate(STORE)
        assert selected['lock']['order'] == keys and sorted(selected['active']) == sorted(keys), selected
        found_skin = native(page, SKIN)
        for field in ['path','frames','frameCount','sample']:
            assert found_skin[field] == source_skin[field], field
        assert page.evaluate('k=>localStorage.getItem(k)', marker) is None and not errors, errors
        return {**outcomes, 'rejectedWrongArchive': True, 'nativeCancelKeptStaged': True, 'suppliedAndEnabled': keys}
    finally:
        target.close()


def run(browser, origin, runtime, out, fixtures, host, served, restore_skin_only=False):
    from tests.petz.check_browser_native_salon_towel import activated_start as start
    from tests.petz.check_browser_native_goto import AREA, travel
    from tests.petz.check_browser_native_scene_soak import Session
    from tests.petz.check_browser_native_garden import CASE_ROW, centre
    from tests.petz.check_browser_native_flower_seeds import NAV
    from tests.petz.check_browser_native_music_box_tracks import STATE as BOX
    from tests.petz.check_browser_native_import_skin import STATE as SKIN
    from tests.petz.check_browser_native_family_mode_upgrade import close_game
    from tests.petz.native_application_context import native, application_worker
    packs = json.loads((fixtures / 'fixtures.json').read_text(encoding='utf-8'))['packs']
    context = browser.new_context(viewport={'width': 1200, 'height': 900}, has_touch=True, service_workers='block')
    result = {'runtime': runtime, 'status': 'running', 'stages': []}

    def save(stage, **values):
        result['stages'].append({'stage': stage, **values})
        (out / 'evidence.json').write_text(json.dumps(result, indent=1, default=str), encoding='utf-8')
        print(json.dumps({'stage': stage, 'runtime': runtime}), flush=True)

    page = None
    try:
        save('engine-upgrade', **engine_upgrade_controls(browser, origin, fixtures))
        served.clear()  # that stage opened the Mods window on this server; step 1 counts what this start alone loads
        page, errors, poll, tick = start(context, origin, runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime
        session = Session.__new__(Session)
        session.page, session.context, session.errors, session.notices, session.dialogs = page, context, errors, [], []
        session.log, session.limited, session.runtime = print, True, runtime
        wait = lambda n: poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', tick() + n, timeout=120)
        flag = lambda: page.evaluate("()=>[localStorage.getItem('petz-mods.active'),localStorage.getItem('petz-mods.boot')]")
        store = lambda: page.evaluate(STORE)
        panel = page.locator('[data-browser-options=mods]')
        status = lambda: panel.locator('[data-mods-status]').inner_text()
        error = lambda: panel.locator('[data-mods-error]').inner_text()
        rows = lambda: [r.strip() for r in panel.locator('[data-mods-list] [role=option]').all_inner_texts()]
        banner = lambda: panel.locator('[data-mods-banner]').inner_text() if panel.locator('[data-mods-banner]').is_visible() else ''
        button = lambda name: panel.get_by_role('button', name=name, exact=True)

        def settle(timeout=60000):
            page.wait_for_function("()=>{const d=document.querySelector('[data-browser-options=mods] [role=dialog]');return d&&d.getAttribute('aria-busy')==='false';}", timeout=timeout)
            page.wait_for_timeout(150)

        def open_mods():
            if panel.count() and panel.is_visible():
                return
            page.get_by_role('menubar').get_by_role('menuitem', name='Options', exact=True).click()
            page.get_by_role('menuitem', name='Mods...', exact=True).click()
            panel.wait_for(state='visible', timeout=30000)
            settle()

        def tab(name):
            panel.get_by_role('tab', name=name, exact=True).click()
            settle()

        def choose(text):
            panel.locator('[data-mods-list] [role=option]').filter(has_text=text).first.click()
            page.wait_for_timeout(200)

        def browse(text):
            tab('Browse')
            page.wait_for_function("()=>document.querySelectorAll('[data-browser-options=mods] [data-mods-list] [role=option]').length>0", timeout=30000)
            choose(text)
            page.wait_for_function("()=>!document.querySelector('[data-browser-options=mods] [data-mods-details]').textContent.includes('Reading details')", timeout=30000)

        def install(text, version=None):
            browse(text)
            if version:
                panel.locator('[data-mods-details] select').select_option(version)
            button('Install').click()
            settle()
            plan = panel.locator('[data-mods-plan]').inner_text() if panel.locator('[data-mods-plan]').count() else ''
            if plan:
                button('Install Now').click()
                settle(120000)
            return plan

        def restart_game(click=True):
            """Restart Now (or a plain reload of a closed game), then wait for the new game."""
            if click:
                button('Restart Now').click()
                # The game asks its own question before it quits; the page starts again once it has closed.
                yes = page.get_by_role('alertdialog').get_by_role('button', name='Yes', exact=True)
                yes.wait_for(state='visible', timeout=60000)
                with page.expect_navigation(timeout=180000):
                    yes.click()
            else:
                page.reload(wait_until='domcontentloaded')
            page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
            poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
            wait(10)

        def start_after_interruption(generation):
            """Reproduce a prior start that exited before it reached the first game updates."""
            page.evaluate("g=>localStorage.setItem('petz-mods.boot',JSON.stringify({generation:g,state:'starting'}))", generation)
            restart_game(click=False)

        def game_notice():
            return page.evaluate("()=>{const s=document.querySelector('[data-game-status]');return s&&!s.hidden?s.textContent:'';}")

        def pick_skin(label=None, upload=None):
            """The Case's skin in File > File Manager..., Skinz: answers the enabled packs' skins listed there; ticks
            the one named, or a picture from this device after adding it."""
            assert page.get_by_role('menuitem', name=re.compile(r'^Select Skinz', re.I)).count() == 0
            page.get_by_role('menubar').get_by_role('menuitem', name='File', exact=True).click()
            page.get_by_role('menuitem', name='File Manager...', exact=True).click()
            files = page.locator('[data-browser-options=local-files]')
            files.wait_for(state='visible', timeout=30000)

            def idle():
                page.wait_for_function("()=>{const o=document.querySelector('[data-browser-options=local-files]'),d=o?.querySelector('[role=dialog]');return d&&d.getAttribute('aria-busy')==='false'&&!o.querySelector('[data-local-files-list]').textContent.includes('Reading');}", timeout=60000)
                page.wait_for_timeout(200)

            idle()
            files.locator('[data-local-files-folder=skinz]').click()
            offered = [t.strip() for t in files.locator('[data-local-files-row][data-status=mod] [data-column=name]').all_inner_texts()]
            assert all(t.strip() == 'From a mod' for t in files.locator('[data-local-files-row][data-status=mod] [data-column=status]').all_inner_texts())
            name = label
            if upload is not None:
                files.locator('input[type=file]').set_input_files({'name': 'plain-skin.bmp', 'mimeType': 'image/bmp', 'buffer': upload})
                page.wait_for_function("()=>[...document.querySelectorAll('[data-browser-options=local-files] [data-local-files-results] [data-result]')].some(r=>r.dataset.name==='plain-skin.bmp')", timeout=60000)
                idle()
                name = 'plain-skin.bmp'
            if name is not None:
                files.locator('[data-local-files-row]').filter(has=page.locator('[data-column=name]', has_text=re.compile('^' + re.escape(name) + '$'))).locator('[data-column=check]').click()
                page.wait_for_timeout(150)
                idle()
                said = files.locator('[data-local-files-status]').inner_text()
                assert f'The Case now wears {name}.' in said, said
                ticked = [t.strip() for t in files.locator('[data-local-files-row][data-current=true] [data-column=name]').all_inner_texts()]
                assert ticked == [name], ticked
            page.keyboard.press('Escape')
            assert files.count() == 0
            wait(8)
            return offered

        skin = lambda: native(page, SKIN)
        key = {name: packs[name]['key'] for name in packs}
        path = lambda name, index=0: packs[name]['files'][index]['path']
        file_name = lambda name, index=0: path(name, index).rsplit('\\', 1)[1]

        # 1. No packs.
        if native(page, AREA) == 'Adoption Center':
            travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room')
        wait(20)
        baseline = {'skin': skin(), 'songs': native(page, SONGS), 'skins': native(page, SKINS)}
        mods_modules = sorted({p.split('?')[0] for p in served if re.search(r'/browser-mods?-', p)})
        assert mods_modules == ['/petz/browser-mod-boot.js'], mods_modules
        assert flag() == [None, None] and not native(page, LABELS) and not host.log, (flag(), host.log)
        assert not any(n.lower().startswith('mod_') for n in baseline['songs'] + baseline['skins'])
        save('no-packs', served=mods_modules, songs=len(baseline['songs']), skinPath=baseline['skin']['path'])

        open_mods()
        page.wait_for_function("()=>document.querySelectorAll('[data-browser-options=mods] [data-mods-list] [role=option]').length>=5", timeout=30000)
        listed = rows()
        assert listed == ['Night Case', 'Chime Tracks', 'Day Bundle', 'Toy Box', 'Broken Download'], listed
        assert store()['count'] == 0 and flag()[0] is None
        page.screenshot(path=str(out / 'desktop-browse.png'))
        # Keyboard: the tabs with the arrow keys, the list with Down, Escape closes and focus returns.
        panel.get_by_role('tab', name='Browse', exact=True).focus()
        page.keyboard.press('ArrowRight')
        assert panel.get_by_role('tab', name='Installed', exact=True).get_attribute('aria-selected') == 'true'
        assert panel.locator('[role=status]').filter(has_text='No mods are installed.').count() == 1
        page.keyboard.press('ArrowRight')
        assert panel.get_by_role('tab', name='Updates', exact=True).get_attribute('aria-selected') == 'true'
        page.keyboard.press('ArrowRight')
        assert panel.get_by_role('tab', name='Browse', exact=True).get_attribute('aria-selected') == 'true'
        panel.locator('[data-mods-list] [role=option]').first.focus()
        page.keyboard.press('ArrowDown')
        page.keyboard.press('ArrowDown')
        page.wait_for_timeout(300)
        assert panel.locator('[data-mods-list] [aria-selected=true]').inner_text().strip() == 'Day Bundle'
        for _ in range(40):
            page.keyboard.press('Tab')
        assert page.evaluate(LAYOUT)['active'] != 'outside', 'Tab stays inside the window'
        page.keyboard.press('Escape')
        assert panel.count() == 0
        open_mods()
        # Search and category.
        panel.get_by_role('searchbox', name='Search').fill('chime')
        assert rows() == ['Chime Tracks']
        panel.get_by_role('searchbox', name='Search').fill('')
        panel.get_by_role('combobox', name='Category').select_option('skins')
        assert rows() == ['Night Case', 'Day Bundle', 'Broken Download'], rows()
        panel.get_by_role('combobox', name='Category').select_option('toyz')
        assert rows() == ['Toy Box']
        # An unsupported pack says why and offers no install.
        browse('Toy Box')
        assert panel.locator('[data-mods-unsupported=not-installable]').count() == 1 and button('Install').count() == 0
        panel.get_by_role('combobox', name='Category').select_option('')
        # A package that is not what the catalog published.
        plan = install('Broken Download')
        assert 'Broken Download' in plan and 'archive-hash' in error(), (plan, error())
        report = panel.get_by_role('textbox', name='Report').input_value()
        assert 'code: archive-hash' in report and 'overnight.broken@1.0.0' in report and ':\\' not in report, report
        assert store()['count'] == 0 and flag()[0] is None
        page.screenshot(path=str(out / 'desktop-error.png'))
        # Hostile local packages.
        tab('Installed')
        for name, code in [('traversal.petzmod', 'code archive'), ('swapped.petzmod', 'file-hash')]:
            with archive_workers(page, 1):
                panel.locator('input[type=file]').set_input_files(str(fixtures / 'local' / name))
                page.wait_for_function("c=>document.querySelector('[data-browser-options=mods] [data-mods-error]').textContent.includes(c)", arg=code, timeout=30000)
            settle()
        assert store()['count'] == 0 and rows() == []
        save('window-and-refusals', listed=listed, report=report)

        # 2. Install with a dependency; update; remove unused versions.
        with archive_workers(page, 2):
            plan = install('Day Bundle')
        assert 'Chime Tracks' in plan and 'Day Bundle' in plan and re.search(r'downloads 1\.[0-9] MB', plan), plan
        assert 'is installed and enabled' in status(), status()
        state = store()
        assert state['active'] == [key['chime'], key['day']] and state['generation'] == 1, state
        assert [p['key'] for p in state['lock']['packs']] == state['active'] and state['lock']['packs'][1]['dependencies'] == [key['chime']]
        assert state['lock']['packs'][0]['catalog'] == host.origin + '/catalog/v1/index.json' and state['lock']['order'] == state['active']
        assert json.loads(flag()[0]) == {'generation': 1, 'count': 2}
        assert 'next time the game starts' in banner()
        tab('Installed')
        assert rows() == ['Chime Tracks 1.0.0 — Pending restart', 'Day Bundle 1.0.0 — Pending restart'], rows()
        choose('Day Bundle')
        page.screenshot(path=str(out / 'desktop-installed-pending.png'))
        assert native(page, SONGS) == baseline['songs'], 'the running game is not changed'
        plan = install('Night Case', '1.0.0')
        assert store()['active'] == [key['chime'], key['day'], key['night']]
        tab('Updates')
        before = len(host.log)
        button('Check for Updates').click()
        settle()
        asked = [p for p in host.log[before:]]
        assert rows() == ['Night Case: 1.0.0 to 1.1.0 (1.4 MB)'], rows()
        assert not any('toy-box' in p or 'broken' in p for p in asked), asked
        page.screenshot(path=str(out / 'desktop-updates.png'))
        choose('Night Case')
        update_plan = panel.locator('[data-mods-plan]').inner_text()
        assert 'Night Case' in update_plan and key['night2'] in update_plan, update_plan
        assert key['night'] in panel.inner_text() and key['night'] in store()['active']
        button('Update').click()
        settle(120000)
        state = store()
        assert state['active'] == [key['chime'], key['day'], key['night2']] and key['night'] in state['packs'], state
        tab('Installed')
        for name in ['Night Case 1.0.0', 'Night Case 1.1.0']:
            choose(name)
            if button('Disable').count():
                button('Disable').click()
                settle()
                choose(name)
            button('Remove').click()
            settle()
        state = store()
        assert state['active'] == [key['chime'], key['day']] and sorted(state['packs']) == state['active'] and state['retained'] == state['active'], state
        save('installed-updated', plan=plan, store=state)

        # 3. Restart: mounted, used.
        restart_game()
        songs, skins = native(page, SONGS), native(page, SKINS)
        assert sorted(songs) == sorted(baseline['songs'] + [file_name('chime')]) and sorted(skins) == sorted(baseline['skins'] + [file_name('day')]), (songs, skins)
        assert native(page, LABELS) and json.loads(flag()[1]) == {'generation': state['generation'], 'state': 'ok'}, flag()
        assert game_notice() == ''
        open_mods()
        tab('Installed')
        assert rows() == ['Chime Tracks 1.0.0 — Enabled', 'Day Bundle 1.0.0 — Enabled'] and banner() == '', (rows(), banner())
        page.screenshot(path=str(out / 'desktop-installed-enabled.png'))
        page.keyboard.press('Escape')
        # The Music Box: taken from the Case with the mouse, lid opened, its button pressed.
        if native(page, AREA) == 'Adoption Center':
            travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room')

        def take_box():
            row = native(page, CASE_ROW, 'Music Box.toy')
            for _ in range(4):
                if row:
                    break
                nav = native(page, NAV, 'Music Box.toy')
                assert nav['index'] >= 0, nav
                session.move(*centre(nav['knob']))
                page.mouse.down()
                session.wait(3)
                for _ in range(6):
                    nav = native(page, NAV, 'Music Box.toy')
                    target = min(nav['max'] - .1, nav['index'] // nav['columns'] + .5)
                    session.move(nav['start'] + (nav['end'] - nav['start']) * target / nav['max'], centre(nav['knob'])[1], 1)
                    if native(page, CASE_ROW, 'Music Box.toy'):
                        break
                page.mouse.up()
                session.wait(5)
                row = native(page, CASE_ROW, 'Music Box.toy')
            assert row
            session.move(row['x'], row['y'])
            page.mouse.down()
            session.wait(3)
            session.move(750, 500, steps=12, ticks=6)
            page.mouse.up()
            session.wait(30)
            session.rest()
            assert native(page, BOX)['inArea']

        def click(rect):
            session.move(*centre(rect), ticks=0)
            page.mouse.down()
            page.wait_for_timeout(150)
            page.mouse.up()

        def play_pack_track():
            if not (native(page, BOX) or {}).get('inArea'):
                take_box()
            box = native(page, BOX)
            assert path('chime') in box['paths'], box['paths']
            if not box['open']:
                click(box['lid'])
                session.wait(12)
            click(native(page, BOX)['button'])
            jukebox = page.locator('[data-jukebox]')
            jukebox.wait_for(state='visible', timeout=15000)
            names = [o.strip() for o in jukebox.locator('[role=option]').all_inner_texts()]
            assert 'chime' in names and not any(n.startswith('mod_') for n in names), names
            jukebox.get_by_role('option', name='chime', exact=True).click()
            deadline = time.monotonic() + 20
            while time.monotonic() < deadline:
                playing = native(page, PLAYING)
                if any(r['playing'] for r in playing):
                    break
                page.wait_for_timeout(250)
            snapshot = native(page, JUKEBOX)
            assert any(r['playing'] and r['path'].lower() == path('chime').lower() for r in playing), (playing, snapshot)
            assert snapshot['tracks'][snapshot['index']] == 'chime' and native(page, BOX)['love'] == 0, snapshot
            page.screenshot(path=str(out / 'jukebox-pack-track.png'))
            page.keyboard.press('Escape')
            return names

        tracks = play_pack_track()
        # The Case skin.
        offered = pick_skin(label='day')
        chosen = skin()
        assert offered == ['day'], offered
        assert chosen['path'] == path('day') and chosen['frames'] != baseline['skin']['frames'] and chosen['frameCount'] == 47, chosen['path']
        page.screenshot(path=str(out / 'case-pack-skin.png'))
        save('used', tracks=tracks, skinPath=chosen['path'])

        # 4. The game's own save and close, then a fresh page.
        open_mods()
        tab('Installed')
        choose('Day Bundle')
        button('Disable').click()
        settle()
        assert 'in-use' in error() and store()['active'] == [key['chime'], key['day']], error()
        page.keyboard.press('Escape')
        closed = close_game(page, poll)
        restart_game(click=False)
        again = skin()
        assert again['path'] == path('day') and again['frames'] == chosen['frames'], again['path']
        assert file_name('chime') in native(page, SONGS)
        from tests.petz.check_browser_player_backup import PHOTO, STORE_PHOTO, back_up, archive
        page.evaluate(STORE_PHOTO, list(PHOTO))
        _, saved_backup = back_up(page)
        _, members = archive(saved_backup)
        assert members['Photos/petz0.bmp'] == PHOTO
        entries = dict(json.loads(members['Settings/storage.json'])['entries'])
        checkpoint = json.loads(entries['petz-native.application.v1:world-checkpoint.v1'])
        registry = 'petz-native.application.v1:80000002:SOFTWARE\\STUDIOMYTHOS\\PETZ 5\\4.00.00'
        values = json.loads(dict(checkpoint['entries'])[registry])['values']
        saved_path = bytes(next(row['bytes'] for row in values if row['name'] == 'CASE SKINNAME')).split(b'\0')[0]
        assert saved_path.decode('ascii').lower() == again['path'].lower()
        if restore_skin_only:
            page.close()
            save('missing-skin-restore', **missing_skin_restore(browser, origin, runtime, saved_backup, again, fixtures))
            result['status'] = 'passed'
            save('accepted')
            return
        open_mods()
        tab('Installed')
        choose('Day Bundle')
        button('Disable').click()
        settle()
        assert 'in-use' in error(), error()
        choose('Chime Tracks')
        button('Disable').click()
        settle()
        assert 'required-by' in error() and store()['active'] == [key['chime'], key['day']], error()
        page.screenshot(path=str(out / 'desktop-in-use.png'))
        save('saved-reloaded', closed=closed, skinPath=again['path'])

        # 5. A local package; the first skin leaves.
        panel.locator('input[type=file]').set_input_files(str(fixtures / 'local' / 'friend.local-skin-1.0.0.petzmod'))
        page.wait_for_function("()=>document.querySelector('[data-browser-options=mods] [data-mods-status]').textContent.includes('imported and enabled')", timeout=60000)
        settle()
        assert 'Friend Skin 1.0.0 — Pending restart' in rows(), rows()
        restart_game()
        assert sorted(pick_skin(label='friend')) == ['day', 'friend']
        assert skin()['path'] == path('friend')
        open_mods()
        tab('Installed')
        choose('Friend Skin')
        button('Disable').click()
        settle()
        assert 'in-use' in error(), ('a skin chosen in this game counts before the game has saved it', error())
        choose('Day Bundle')
        button('Disable').click()
        settle()
        assert 'in-use' in error(), ('the saved options name the first skin until the game closes', error())
        page.keyboard.press('Escape')
        close_game(page, poll)
        saved_skin = path('friend')
        assert any(row[2] == saved_skin for row in page.evaluate(SAVED))
        before_recovery = store()
        start_after_interruption(before_recovery['generation'])
        open_mods()
        assert button('Return to Previous Set').is_visible(), banner()
        button('Return to Previous Set').click()
        settle()
        assert 'in-use' in error() and store() == before_recovery, (error(), store())
        assert button('Try Again').is_visible() and 'did not finish' in banner(), banner()
        button('Try Again').click()
        settle()
        # Reload the retried selection without saving the temporary unmodded game's options over it.
        restart_game(click=False)
        assert skin()['path'] == saved_skin
        save('rollback-protects-saved-skin', generation=before_recovery['generation'], skinPath=saved_skin)
        open_mods()
        tab('Installed')
        choose('Day Bundle')
        button('Disable').click()
        settle()
        assert error() == '' and store()['active'] == [key['friend'], key['chime']], (error(), store())
        choose('Day Bundle')
        assert 'Day Bundle 1.0.0 — Pending restart' in rows(), rows()
        button('Remove').click()
        settle()
        assert 'in-use-running' in error() and key['day'] in store()['packs'], error()
        choose('Chime Tracks')
        button('Disable').click()
        settle()
        assert error() == '', error()
        restart_game()
        assert native(page, SONGS) == baseline['songs'] and sorted(native(page, SKINS)) == sorted(baseline['skins'] + [file_name('friend')])
        assert skin()['path'] == path('friend')
        open_mods()
        tab('Installed')
        for name in ['Day Bundle', 'Chime Tracks']:
            choose(name)
            button('Remove').click()
            settle()
            assert error() == '', error()
        assert store()['packs'] == [key['friend']] and rows() == ['Friend Skin 1.0.0 — Enabled'], (store(), rows())
        page.keyboard.press('Escape')
        plain = (fixtures / 'local' / 'plain-skin.bmp').read_bytes()
        pick_skin(upload=plain)
        assert skin()['path'].lower() == 'c:\\petz\\skinz\\plain-skin.bmp', skin()['path']
        saved = page.evaluate(SAVED)
        assert saved and all(row[1] == 'CASE SKINNAME' and row[2] == path('friend') for row in saved), ('the saved options name the pack skin until the game closes', saved)
        close_game(page, poll)
        restart_game(click=False)
        assert skin()['path'].lower() == 'c:\\petz\\skinz\\plain-skin.bmp' and page.evaluate(SAVED) == [], (skin()['path'], page.evaluate(SAVED))
        open_mods()
        tab('Installed')
        choose('Friend Skin')
        button('Disable').click()
        settle()
        assert error() == '' and store()['active'] == [] and flag()[0] is None, (error(), store(), flag())
        choose('Friend Skin')
        button('Remove').click()
        settle()
        assert 'in-use-running' in error(), error()
        restart_game()
        assert sorted(native(page, SKINS)) == sorted(baseline['skins'] + ['plain-skin.bmp']) and native(page, SONGS) == baseline['songs'] and not native(page, LABELS)
        assert skin()['path'].lower() == 'c:\\petz\\skinz\\plain-skin.bmp'
        open_mods()
        tab('Installed')
        choose('Friend Skin')
        button('Remove').click()
        settle()
        final = store()
        assert final['count'] == 0 and final['bytes'] == 0 and final['packs'] == [] and final['retained'] == [] and rows() == [], final
        save('removed', store=final)

        # 6. An unfinished start; a damaged stored pack.
        install('Night Case', '1.1.0')
        install('Chime Tracks')
        restart_game()
        assert file_name('night2') in native(page, SKINS) and file_name('chime') in native(page, SONGS)
        open_mods()
        tab('Installed')
        choose('Night Case')
        button('Disable').click()
        settle()
        generation = store()['generation']
        assert store()['active'] == [key['chime']], store()
        page.keyboard.press('Escape')
        close_game(page, poll)
        start_after_interruption(generation)
        unfinished = game_notice()
        assert 'last start with them did not finish' in unfinished, unfinished
        assert native(page, SONGS) == baseline['songs'] and sorted(native(page, SKINS)) == sorted(baseline['skins'] + ['plain-skin.bmp']) and not native(page, LABELS)
        open_mods()
        assert 'did not finish' in banner() and button('Return to Previous Set').is_visible() and button('Try Again').is_visible(), banner()
        tab('Installed')
        assert rows() == ['Chime Tracks 1.0.0 — Pending restart', 'Night Case 1.1.0 — Downloaded'], rows()
        page.screenshot(path=str(out / 'desktop-unfinished-start.png'))
        button('Return to Previous Set').click()
        settle()
        state = store()
        assert error() == '' and state['active'] == [key['chime'], key['night2']] and state['generation'] == generation + 1, (error(), state)
        assert 'next time the game starts' in banner() and not button('Try Again').is_visible(), banner()
        restart_game()
        assert file_name('night2') in native(page, SKINS) and file_name('chime') in native(page, SONGS) and game_notice() == ''
        # One byte of the stored skin changes behind the game's back.
        assert page.evaluate(TAMPER, key['night2'])
        close_game(page, poll)
        restart_game(click=False)
        notice = game_notice()
        assert 'left out of this game' in notice and key['night2'] in notice, notice
        assert file_name('night2') not in native(page, SKINS) and file_name('chime') in native(page, SONGS)
        open_mods()
        tab('Installed')
        assert rows() == ['Chime Tracks 1.0.0 — Enabled', 'Night Case 1.1.0 — Failed validation'], rows()
        choose('Night Case')
        assert 'file-hash' in panel.locator('[data-mods-details]').inner_text()
        page.screenshot(path=str(out / 'desktop-failed-validation.png'))
        button('Disable').click()
        settle()
        assert error() == '' and store()['active'] == [key['chime']], (error(), store())
        choose('Night Case')
        button('Remove').click()
        settle()
        assert error() == '' and store()['packs'] == [key['chime']], (error(), store())
        restart_game()
        assert file_name('chime') in native(page, SONGS) and game_notice() == ''
        save('unfinished-and-damaged', unfinished=unfinished, notice=notice, store=store())

        # 7. The catalog host is gone.
        host.down = True
        page.get_by_role('menubar').get_by_role('menuitem', name='Help', exact=True).click()
        page.get_by_role('menuitem', name='Licence...', exact=True).click()
        licence = page.locator('[data-licence=true]')
        licence.get_by_label('Installed mod credits').select_option(key['chime'])
        licence.get_by_text('By Test author', exact=True).wait_for()
        licence.get_by_label('Notice', exact=True).select_option(label='notices/LICENSE.txt')
        licence.get_by_text('Authored synthetic test data for Petz Reframed checks. MIT.', exact=True).wait_for()
        licence.get_by_role('button', name='OK', exact=True).click()
        licence.wait_for(state='detached')
        open_mods()
        tab('Installed')
        assert rows()[0] == 'Chime Tracks 1.0.0 — Enabled', rows()
        tab('Browse')
        button('Refresh').click()
        page.wait_for_function("()=>document.querySelector('[data-browser-options=mods]').textContent.includes('could not be reached')", timeout=60000)
        assert len(rows()) == 5, rows()
        page.screenshot(path=str(out / 'desktop-offline.png'))
        host.down = False
        save('offline', rows=rows())

        # 8. Phone sizes, with touch.
        phone = {}
        for name, size in [('portrait', (390, 844)), ('landscape', (844, 390))]:
            page.keyboard.press('Escape')
            page.set_viewport_size({'width': size[0], 'height': size[1]})
            page.wait_for_timeout(800)
            page.get_by_role('menubar').get_by_role('menuitem', name='Options', exact=True).tap()
            page.get_by_role('menuitem', name='Mods...', exact=True).tap()
            panel.wait_for(state='visible', timeout=30000)
            settle()
            panel.get_by_role('tab', name='Installed', exact=True).tap()
            settle()
            panel.locator('[data-mods-list] [role=option]').first.tap()
            page.wait_for_timeout(600)
            layout = page.evaluate(LAYOUT)
            phone[name] = layout
            page.screenshot(path=str(out / f'phone-{name}.png'))
            d = layout['dialog']
            assert d['left'] >= -0.5 and d['top'] >= -0.5 and d['right'] <= size[0] + 0.5 and d['bottom'] <= size[1] + 0.5, layout
            assert not layout['overflowX'] and layout['close']['width'] >= 43.5 and layout['close']['height'] >= 43.5, layout
            small = [b for b in layout['buttons'] if b['height'] < 43.5 or b['width'] < 43.5]
            assert not small and all(f['height'] >= 43.5 for f in layout['fields']), small
        page.keyboard.press('Escape')
        page.set_viewport_size({'width': 1200, 'height': 900})
        save('phone', layout=phone)
        close_game(page, poll)
        assert not errors, errors
        page.close()
        save('missing-skin-restore', **missing_skin_restore(browser, origin, runtime, saved_backup, again, fixtures))
        result['status'] = 'passed'
        save('accepted')
    except BaseException as failure:
        result['status'] = 'failed'
        save('failed', error=repr(failure)[:4000])
        if page is not None:
            try:
                page.screenshot(path=str(out / 'failure.png'))
            except Exception:
                pass
        raise
    finally:
        context.close()


def verify_room_disable_error(message, room):
    if not message.endswith(f'(code in-use: {room})'):
        raise AssertionError(('expected the Mods panel to name the room in use', room, message))


def checker_store(recovery_only):
    if recovery_only:
        from tests.petz.test_server import TestStore
        return TestStore()
    from server.petz.import_assets import load_project_assets
    return load_project_assets()


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--runtime', choices=['main', 'worker'], default='worker')
    parser.add_argument('--browser', choices=['chromium', 'msedge'], default='msedge',
                        help='Use Playwright’s bundled Chromium or the installed Microsoft Edge (default).')
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--restore-skin-only', action='store_true', help='Finish after the first saved pack skin and its two Restore choices in a fresh browser context.')
    parser.add_argument('--engine-recovery-only', action='store_true', help='Exercise the installed-pack upgrade review, cancellation and confirmation without launching gameplay.')
    args = parser.parse_args()
    out = (ROOT / args.out).resolve()
    out.mkdir(parents=True, exist_ok=False)
    fixtures = out / 'fixtures'
    fixture_command = ['node', str(ROOT / 'tests' / 'petz' / 'mod-fixture-build.mjs'), str(fixtures)]
    if args.engine_recovery_only:
        fixture_command.append('--engine-recovery-only')
    subprocess.run(fixture_command, check=True, cwd=ROOT, stdout=subprocess.DEVNULL)
    host = None if args.engine_recovery_only else CatalogHost(fixtures)
    served = []
    mods = ModsConfig(enabled=True, local_import=True) if host is None else ModsConfig(
        enabled=True, catalog_url=host.origin + '/catalog/v1/index.json', allowed_origins=(host.origin,), local_import=True)
    base = handler_for(checker_store(args.engine_recovery_only), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True}, mods_config=mods)

    class Handler(base):
        def log_message(self, *args):
            pass

        def do_GET(self):
            served.append(self.path)
            super().do_GET()

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        from playwright.sync_api import sync_playwright
        with sync_playwright() as p:
            channel = {'channel': 'msedge'} if args.browser == 'msedge' else {}
            browser = p.chromium.launch(**channel, headless=True, args=['--disable-gpu'])
            try:
                origin = f'http://127.0.0.1:{server.server_port}'
                if args.engine_recovery_only:
                    evidence = engine_upgrade_controls(browser, origin, fixtures)
                    (out / 'evidence.json').write_text(json.dumps(evidence, indent=2), encoding='utf-8')
                else:
                    run(browser, origin, args.runtime, out, fixtures, host, served, args.restore_skin_only)
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()
        if host is not None:
            host.close()


if __name__ == '__main__':
    main()
