"""File Manager: File > File Manager... and the add, use, rename, replace, delete, restart, export, import cycle.

Synthetic files only (tests/petz/local-files-fixture.mjs). One browser profile is carried through the stages, then a
second, fresh profile receives the first one's backup:

 1. no local files: the game starts without fetching a File Manager module; the window opens, lists the game's own
    songs and breeds as game files, refuses to rename or delete them, and answers the keyboard;
 2. many files at once: two skins (a BMP and a PNG), three songs and sixteen files the game cannot use, each
    placed or refused with its reason; the skins are in the running game at once and ticking one in the Skinz
    folder (its box, Space, a double click) puts it on the Case; the default comes back the same way;
    offers and applies one; songs enter the running game;
 3. a song named like one of the game's asks first (Skip, then Replace); rename by F2, refusals of a taken or
    unusable name, a renamed skin in the running game, Download of the stored bytes, a file dropped on the
    window, Delete with its question (while it is open Reload game is greyed, with the reason beside it);
 4. Reload game (bottom left), pressed in Music with a row chosen: once the game is ready (the
    task of this start has ended: the window is never attached while the game area is inert) the window opens again
    by itself on that folder and row with the keyboard on that row, the list scrolled as it was and the lines about
    the files added last kept (an ordinary reload never opens it); the songs are in Songz, the game's own song is
    the player's bytes,
    the Case still has the skin, the Music Box lists and plays the songs (stereo 16-bit, mono 8-bit, the
    replacement, a romance song);
 4b. Music's check boxes: a game song and one of the player's are switched off (box, Space), a tune a toy plays
    stays on with its reason, Songz loses the two immediately and they stay out after a restart, while
    ticking them again brings them back immediately;
 5b. a breed made from the game's Calico (tests/petz/custom-breed-fixture.mjs, never a downloaded file) is added under a
     wrong name and kept under its own, with the palette it names; a cut palette and a module that is no breed are
     refused in the breed loader's words; a rename that breaks the breed's name is refused; after a restart the game
     has the breed with its palette and Pick A Pet offers it; the backup carries both files; in the fresh profile the
     restored breed is adopted; its box is refused while the pet is of it, deleting it says the pet is not lost, and
     the game starts without it;
 5. an abrupt reload keeps everything; a stored song whose header was changed behind the game's back is left out
    with a notice;
 6. a 21 MB song is added and File > Back Up... carries the local files (time and longest page stall recorded);
 7. a fresh profile restores that backup: files, the replaced song, the skin, a song played from the Music Box;
 8. deleting the replacement brings the game's own song back at once;
 9. the window at 390x844 and 844x390 with touch: inside the screen, 44-pixel controls and close box, a 44-pixel
    Reload game; Reload game by touch opens the window again on the same folder and row.

With --small-limits the server keeps 16 MB and 16 files (PETZ_LOCAL_FILES_MAX_MB, PETZ_LOCAL_FILES_MAX_FILES) and
only this runs instead: a 20 MB song stored under an earlier, larger total still enters the game and the usage line
shows it against the 16 MB; a skin is refused until it is deleted; a file larger than the whole total is refused;
the 17th file is refused; a fresh profile refuses the backup made while over the total, and stores nothing.

Run once per runtime:
  .venv\\Scripts\\python.exe -X utf8 tests/petz/check_browser_local_files.py --runtime worker --out local/local-files/check-worker
"""
import argparse
import hashlib
import io
import json
import math
import re
import struct
import subprocess
import sys
import threading
import time
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_salon_towel import activated_start as start
from tests.petz.check_browser_native_goto import AREA, travel
from tests.petz.check_browser_native_scene_soak import Session
from tests.petz.check_browser_native_garden import CASE_ROW, centre
from tests.petz.check_browser_native_flower_seeds import NAV
from tests.petz.check_browser_native_music_box_tracks import STATE as BOX
from tests.petz.check_browser_native_import_skin import STATE as SKIN
from tests.petz.check_browser_native_family_mode_upgrade import close_game
from tests.petz.check_browser_mods import SONGS, SKINS, JUKEBOX
from tests.petz.check_browser_custom_breeds import build as build_breed, build_palette, STORED_PETS
from tests.petz.built_pets import names
from tests.petz.check_browser_native_photo_formats import FREE, SLOT_TAKEN
from tests.petz.check_browser_native_pigs_bunnies import press_adoption
from tests.petz.native_application_context import wait_native
from tests.petz.native_application_context import native, application_worker
from tests.petz.backup_window_download import press_download

SONGZ = 'C:\\Petz\\Resource\\Songz\\'
DEFAULT = 'C:\\Petz\\Skinz\\Default.bmp'
FOLDER = r"""(R,C,self,path)=>{const w=R.owners.world,out=new Uint8Array(320),names=[],h=w.findFirstFileA(path+'\\*.*',out);if(h===-1)return names;do{names.push(String.fromCharCode(...out.subarray(44,44+out.subarray(44,304).indexOf(0))));}while(w.findNextFileA(h,out));w.findClose(h);return names.sort();}"""
FILE = r"""async(R,C,self,path)=>{const b=R.owners.filesystem.fileBytes(path);if(!b)return null;return{size:b.length,sha:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('')};}"""
PLAYING = r"""async R=>{const{nativeSoundCacheStorage}=await import('/petz/native-sound-cache-storage.js');const{world:w,audio}=R.owners,c=nativeSoundCacheStorage(w.getNativeSoundMixerGlobals()),rows=[];for(let i=0;i<c.count;i++){const row=c.slots[i],path=String(row.field0);if(path.toLowerCase().includes('\\songz\\')){let playing=false;try{playing=audio.inspect(row.field120).playing;}catch{}rows.push({path,playing});}}return rows;}"""
STORE = r"""async()=>{const m=await import('/petz/browser-local-files-store.js'),s=await m.openBrowserLocalFilesStore();try{return(await s.list()).map(r=>[r.folder,r.name,r.size,r.id]);}finally{s.close();}}"""
# A stored song changed behind the game's back: its channel count (byte 22 of its header) made 6, which a start finds
# in either runtime (in a worker by the header it checks, on the page by the content ID). The store keeps a Blob.
TAMPER = r"""async key=>{const db=await new Promise((ok,no)=>{const q=indexedDB.open('petz-local-files.v1');q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error);});const step=(mode,work)=>new Promise((ok,no)=>{const t=db.transaction('bytes',mode),s=t.objectStore('bytes');let value;work(s,v=>{value=v;});t.oncomplete=()=>ok(value);t.onabort=()=>no(t.error);});
try{const stored=await step('readonly',(s,done)=>{const q=s.get(key);q.onsuccess=()=>done(q.result);});const b=new Uint8Array(stored instanceof Blob?await stored.arrayBuffer():stored);b[22]=6;await step('readwrite',s=>{s.put(new Blob([b]),key);});return true;}finally{db.close();}}"""
LAYOUT = r"""()=>{const o=document.querySelector('[data-browser-options=local-files]');if(!o)return null;const d=o.querySelector('[role=dialog]'),r=e=>{const b=e.getBoundingClientRect();return{left:b.left,top:b.top,right:b.right,bottom:b.bottom,width:b.width,height:b.height};},shown=e=>e.offsetParent!==null&&!e.hidden;
return{viewport:[innerWidth,innerHeight],dialog:r(d),close:r(d.querySelector('.nd-close')),buttons:[...d.querySelectorAll('button')].filter(shown).filter(b=>!b.classList.contains('nd-close')).map(b=>({text:(b.getAttribute('aria-label')||b.textContent).slice(0,30),...r(b)})),
active:document.activeElement?.closest?.('[data-browser-options=local-files]')?(document.activeElement.textContent||document.activeElement.tagName):'outside',overflowX:d.scrollWidth>d.clientWidth+1};}"""
# What the window shows: the folder, the chosen row, how far the file list is scrolled, the lines about added files and
# the row that has the focus (compared before Reload game and once the window has opened again).
REOPENED = r"""()=>{const w=document.querySelector('[data-browser-options=local-files]');if(!w)return null;const l=w.querySelector('[data-local-files-list]'),f=w.querySelector('[data-local-files-folder][aria-selected=true]'),r=l.querySelector('[data-local-files-row][aria-selected=true]');
return{folder:f?.dataset.localFilesFolder??null,row:r?.dataset.localFilesRow??null,list:Math.round(l.scrollTop),results:[...w.querySelectorAll('[data-local-files-results] [data-result]')].map(e=>e.textContent),focused:document.activeElement?.dataset?.localFilesRow??null};}"""
# Whether the window can take input: no ancestor of it is inert (the game area is while the game is in a task of its own).
ANSWERING = "()=>{const w=document.querySelector('[data-browser-options=local-files]');return !!w&&w.closest('[inert]')===null;}"
# From each page's load (an init script): the first time the window is attached, whether it or an ancestor of it was
# inert at that moment (inert) and how many inert periods of its ancestors had ended by then (before; the game area is
# inert through the task of a start's first update when that update fetches its room); then, when the keyboard first
# reaches a row or a folder of the window (keyboard), how long after the attaching that was (ms) and how many times an
# ancestor had become inert in between (inert). It stops looking then, or thirty seconds after the window was attached.
SHOWN_WATCH = r"""(()=>{const seen=[],state=new Map(),w=window.__localFilesShown={first:null};let holder=null,at=0;
const take=records=>{for(const r of records){
 if(r.type==='attributes'){const on=r.target.inert===true;if(on!==(state.get(r.target)===true)){state.set(r.target,on);seen.push([r.target,on]);}continue;}
 if(holder)continue;holder=document.querySelector('[data-browser-options=local-files]');
 if(holder){at=performance.now();w.first={inert:holder.closest('[inert]')!==null,before:seen.filter(([e,on])=>!on&&e.contains(holder)).length,keyboard:null};seen.length=0;setTimeout(()=>watch.disconnect(),30000);}}};
const watch=new MutationObserver(take);watch.observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['inert']});
addEventListener('focusin',e=>{take(watch.takeRecords());const t=e.target;if(!holder||w.first.keyboard||!holder.contains(t)||!(t.dataset?.localFilesRow||t.dataset?.localFilesFolder))return;
 w.first.keyboard={ms:Math.round(performance.now()-at),inert:seen.filter(([el,on])=>on&&el.contains(holder)).length};watch.disconnect();},true);})()"""
# The window Reload game opened again, read as soon as it has listed its files: what SHOWN_WATCH saw when it was attached,
# whether it answers now, and whether the keyboard is on the chosen row (on the chosen folder when no row is chosen).
SHOWN = r"""()=>{const w=document.querySelector('[data-browser-options=local-files]'),row=w.querySelector('[data-local-files-row][aria-selected=true]'),folder=w.querySelector('[data-local-files-folder][aria-selected=true]'),a=document.activeElement;
return{...window.__localFilesShown.first,answering:w.closest('[inert]')===null,focused:a===(row??folder),on:a?.dataset?.localFilesRow??a?.dataset?.localFilesFolder??a?.tagName??null,tick:entryModule.applicationSession.snapshot().application.tick};}"""
# The bottom row: Reload game (left; the caption's X is the window's Close) and the reason shown beside it while Reload game is greyed.
FOOTER = r"""()=>{const d=document.querySelector('[data-browser-options=local-files] [role=dialog]'),b=d.querySelector('[data-local-files-reload]'),r=e=>{const x=e.getBoundingClientRect();return{left:x.left,top:x.top,right:x.right,bottom:x.bottom,width:x.width,height:x.height};};
return{dialog:r(d),reload:r(b),text:b.textContent,disabled:b.disabled,reason:d.querySelector('[data-local-files-reload-reason]').textContent,title:b.title};}"""
# Whether the pig and whether the bunny are adoptable, as kept (the boxes of Breeds: Pigz and Bunnyz; read at a start).
PIGS_KEYS = "()=>[localStorage.getItem('petz-port.pigs'),localStorage.getItem('petz-port.bunnies')]"
# The longest gap between two 50 ms timer turns of the page while something runs: how long the page did not answer.
WATCH = r"""()=>{window.__stall={worst:0,last:performance.now()};window.__stall.timer=setInterval(()=>{const now=performance.now(),s=window.__stall;s.worst=Math.max(s.worst,now-s.last-50);s.last=now;},50);}"""
WATCHED = r"""()=>{const s=window.__stall;clearInterval(s.timer);return Math.round(Math.max(s.worst,performance.now()-s.last-50));}"""
# A drop of one file on the window: a BMP header followed by zero pixels (a black skin); answers dispatchEvent's result.
DROP = r"""({name,bytes,fill})=>{const body=new Uint8Array(bytes.length+fill);body.set(bytes);const data=new DataTransfer();data.items.add(new File([body],name,{type:'image/bmp'}));const target=document.querySelector('[data-browser-options=local-files]');
target.dispatchEvent(new DragEvent('dragenter',{dataTransfer:data,bubbles:true,cancelable:true}));target.dispatchEvent(new DragEvent('dragover',{dataTransfer:data,bubbles:true,cancelable:true}));return target.dispatchEvent(new DragEvent('drop',{dataTransfer:data,bubbles:true,cancelable:true}));}"""
REFUSED = {'Small.bmp': 'skin-size', 'Float.wav': 'wave-compressed', 'Fast.wav': 'wave-rate', 'Broken.wav': 'wave-damaged', 'Mystery.cat': 'breed:module',
           'Ball.toy': 'toy-unsupported', 'Hat.clo': 'clothes-unsupported', 'Garden.env': 'playscene-unsupported', 'Mine.env': 'playscene-damaged', 'tool.exe': 'program',
           'pack.zip': 'archive', 'pack.petzmod': 'mod-pack', 'song.mp3': 'wave-compressed', 'notes.txt': 'unknown', 'Huge.bmp': 'too-large', 'Friend.pet': 'pet-damaged'}
ADDED = {'Sunset.bmp': ('skinz', 'true'), 'Meadow.bmp': ('skinz', 'true'), 'Rain Song.wav': ('songz', 'true'), 'Stereo Tune.wav': ('songz', 'true'), 'LoveLocal.wav': ('songz', 'true')}
sha = lambda data: hashlib.sha256(data).hexdigest()


class Game:
    """One browser profile with a running game and the helpers every stage uses."""

    def __init__(self, browser, origin, runtime, out, name, **options):
        self.out, self.runtime, self.name = out, runtime, name
        self.context = browser.new_context(viewport={'width': 1200, 'height': 900}, has_touch=True, service_workers='block', accept_downloads=True, **options)
        self.context.add_init_script(SHOWN_WATCH)
        self.page, self.errors, self.poll, self.tick = start(self.context, origin, runtime)
        page = self.page
        assert ('worker' if application_worker(page) else 'main') == runtime
        self.session = Session.__new__(Session)
        s = self.session
        s.page, s.context, s.errors, s.notices, s.dialogs = page, self.context, self.errors, [], []
        s.log, s.limited, s.runtime = print, True, runtime
        self.panel = page.locator('[data-browser-options=local-files]')
        if native(page, AREA) == 'Adoption Center':
            travel(page, self.poll, self.tick, 'global66aacc', 0x3c90, 'Family Room')
        self.wait(20)

    def wait(self, n):
        self.poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', self.tick() + n, timeout=120)

    flag = lambda self: self.page.evaluate("()=>localStorage.getItem('petz-local-files.active')")
    store = lambda self: self.page.evaluate(STORE)
    songs = lambda self: native(self.page, SONGS)
    skins = lambda self: native(self.page, SKINS)
    skin = lambda self: native(self.page, SKIN)
    file = lambda self, path: native(self.page, FILE, path)
    status = lambda self: self.panel.locator('[data-local-files-status]').inner_text()
    code = lambda self: self.panel.locator('[data-local-files-status]').get_attribute('data-code')
    banner = lambda self: self.panel.locator('[data-local-files-banner]').inner_text() if self.panel.locator('[data-local-files-banner]').is_visible() else ''
    button = lambda self, name: self.panel.get_by_role('button', name=name, exact=True)
    notice = lambda self: self.page.evaluate("()=>{const s=document.querySelector('[data-game-status]');return s&&!s.hidden?s.textContent:'';}")

    def settle(self, timeout=120000):
        self.page.wait_for_function("()=>{const d=document.querySelector('[data-browser-options=local-files] [role=dialog]');return d&&d.getAttribute('aria-busy')==='false';}", timeout=timeout)
        self.page.wait_for_timeout(150)

    def open(self, tap=False):
        if self.panel.count() and self.panel.is_visible():
            return
        menu, item = self.page.get_by_role('menubar').get_by_role('menuitem', name='File', exact=True), self.page.get_by_role('menuitem', name='File Manager...', exact=True)
        (menu.tap if tap else menu.click)()
        (item.tap if tap else item.click)()
        self.panel.wait_for(state='visible', timeout=30000)
        self.page.wait_for_function("()=>!document.querySelector('[data-browser-options=local-files] [data-local-files-list]').textContent.includes('Reading')", timeout=30000)
        self.settle()

    def close(self):
        if self.panel.count():
            self.page.keyboard.press('Escape')
            if self.panel.count():
                self.page.keyboard.press('Escape')
        assert self.panel.count() == 0

    def folder(self, key, tap=False):
        toggle = self.panel.locator('[data-file-toggle=folders]')
        if toggle.is_visible() and toggle.get_attribute('aria-expanded') == 'false':
            (toggle.tap if tap else toggle.click)()
        target = self.panel.locator(f'[data-local-files-folder={key}]')
        (target.tap if tap else target.click)()
        self.page.wait_for_timeout(150)

    def base(self, key=None, tap=False):
        if key:
            self.folder(key, tap=tap)
        directory = self.panel.locator('[data-file-directory=base]')
        if tap:
            directory.tap()
            directory.tap()
        else:
            directory.dblclick()
        directory.wait_for(state='detached')

    def rows(self):
        return self.page.evaluate("()=>[...document.querySelectorAll('[data-browser-options=local-files] [data-local-files-row]:not([data-file-directory])')].map(r=>({name:r.dataset.localFilesRow,status:r.dataset.status,waiting:r.dataset.waiting,failed:r.dataset.failed??null,current:r.dataset.current,off:r.dataset.off,grey:getComputedStyle(r).color==='rgb(128, 128, 128)',ticked:r.querySelector('[data-local-files-check]')?.dataset.localFilesCheck??null,title:r.title,cells:[...r.children].filter(c=>c.dataset.column!=='check').map(c=>c.textContent)}))")

    def geometry(self):
        """The window's rectangle and its Reload game button's, whole pixels: they must not depend on what is shown."""
        return self.page.evaluate("()=>{const d=document.querySelector('[data-browser-options=local-files] [role=dialog]'),c=d.querySelector('[data-local-files-reload]'),r=e=>{const b=e.getBoundingClientRect();return[b.left,b.top,b.width,b.height].map(v=>Math.round(v*2)/2);};return{window:r(d),reload:r(c)};}")

    def lines(self):
        """Row heights of the shown folder and whether a game file's name is cut: every row is one line."""
        return self.page.evaluate("()=>{const rows=[...document.querySelectorAll('[data-browser-options=local-files] [data-local-files-row]')];return{heights:[...new Set(rows.map(r=>Math.round(r.getBoundingClientRect().height*2)/2))],cut:rows.filter(r=>{const n=r.querySelector('[data-column=name]');return n.scrollWidth>n.clientWidth+1;}).map(r=>[r.dataset.localFilesRow,r.dataset.status]),wrapped:rows.filter(r=>[...r.children].some(c=>c.getClientRects().length>1||c.getBoundingClientRect().height>r.getBoundingClientRect().height+1)).map(r=>r.dataset.localFilesRow),header:[...document.querySelectorAll('[data-browser-options=local-files] [data-local-files-header] [data-column]')].map(c=>Math.round(c.getBoundingClientRect().left)),first:rows.length?[...rows[0].children].map(c=>Math.round(c.getBoundingClientRect().left)):null};}")

    def wear(self, name, how='box', tap=False):
        """Puts a skin on the Case from the Skinz folder; answers the status line."""
        self.open(tap=tap)
        self.folder('skinz', tap=tap)
        if not self.row(name).count():
            self.base(tap=tap)
        row = self.row(name)
        if how == 'box':
            check = row.locator('[data-column=check]')
            (check.tap if tap else check.click)()
        elif how == 'double':
            row.dblclick()
        else:
            (row.tap if tap else row.click)()
            self.page.wait_for_timeout(150)
            self.page.keyboard.press('Space')
        self.page.wait_for_timeout(100)
        self.settle()
        return self.status()

    def ticked(self):
        return [r['name'] for r in self.rows() if r['ticked'] == 'true']

    def row(self, name):
        return self.panel.locator('[data-local-files-row]').filter(has=self.page.locator('[data-column=name]', has_text=re.compile('^' + re.escape(name) + '$')))

    def results(self):
        return {r['name']: r for r in self.page.evaluate("()=>[...document.querySelectorAll('[data-browser-options=local-files] [data-local-files-results] [data-result]')].map(r=>({name:r.dataset.name,kind:r.dataset.result,code:r.dataset.code??null,folder:r.dataset.folder??null,ready:r.dataset.ready??null,text:r.textContent}))")}

    def upload(self, paths, timeout=180000):
        self.panel.locator('input[type=file]').set_input_files([str(p) for p in paths])
        self.page.wait_for_function("()=>document.querySelector('[data-browser-options=local-files] [data-local-files-results]').children.length>0||document.querySelector('[data-browser-options=local-files] [data-local-files-confirm]').style.display!=='none'", timeout=timeout)
        self.settle(timeout)
        return self.results()

    def question(self):
        q = self.panel.locator('[data-local-files-confirm]')
        return q.inner_text() if q.is_visible() else ''

    def restart(self, click=True, notice=False, tap=False, scroll=None):
        """Reload game (or a plain reload), then wait for the new game. After Reload game the window opens again by
        itself once the game is ready: how it was shown is kept in self.shown (SHOWN) and asserted, what it shows then
        is kept in self.reopened (REOPENED) and it is closed; scroll: the list's scroll before, which the window takes
        again (waited for up to five seconds)."""
        page = self.page
        if click:
            reload = self.button('Reload game')
            (reload.tap if tap else reload.click)()
            yes = page.get_by_role('alertdialog').get_by_role('button', name='Yes', exact=True)
            yes.wait_for(state='visible', timeout=60000)
            with page.expect_navigation(timeout=180000):
                (yes.tap if tap else yes.click)()
        else:
            page.reload(wait_until='domcontentloaded')
        self.playing(notice, reopened=click, scroll=scroll)

    def playing(self, notice=False, reopened=False, scroll=None):
        self.page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        self.poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        self.reopened = self.shown = None
        if reopened:
            self.panel.wait_for(state='visible', timeout=60000)
            self.page.wait_for_function("()=>!document.querySelector('[data-browser-options=local-files] [data-local-files-list]').textContent.includes('Reading')", timeout=30000)
            # A start without a pet out builds its first scene, the Adoption Center, in a task of the game's own that takes
            # some seconds (the room's files are fetched in the first update), and the game area, with every window in it,
            # takes no input meanwhile (browser-native-save-boundary.js); a start in the saved room has no such task. The
            # window opens only once an update has run with the game area answering: it was not attached while the game
            # area was inert, and the keyboard reached the chosen row and is there. (How many inert periods had ended
            # when it was attached is in self.shown['before'], and how many began before the keyboard reached the row
            # in self.shown['keyboard']['inert']: stage 4 asserts both for its start.)
            self.shown = self.page.evaluate(SHOWN)
            assert self.shown['inert'] is False and self.shown['tick'] >= 1, ('the reopened window waits for the game to be ready', self.shown)
            assert self.shown['focused'] and self.shown['answering'] and self.shown['keyboard'], ('the reopened window has the keyboard when it is shown', self.shown)
            self.settle()
            # A later task of the game's (an autosave) makes the game area inert again for its time. What the window
            # shows is read while the game area answers, which the window's closing on Escape right after shows; a read
            # such a task overtook is made again once it has ended.
            for _ in range(4):
                self.page.wait_for_function(ANSWERING, timeout=120000)
                self.page.wait_for_timeout(300)  # the lists take their place again two frames after a drawing
                if scroll is not None:  # a phone layout sizes the rows once it has laid out the game area
                    try:
                        self.page.wait_for_function("t=>{const l=document.querySelector('[data-browser-options=local-files] [data-local-files-list]');return !!l&&Math.abs(l.scrollTop-t)<=1;}", arg=scroll, timeout=5000)
                    except Exception:
                        pass  # the assertion reports where it is
                self.reopened = self.page.evaluate(REOPENED)
                self.page.keyboard.press('Escape')
                if self.panel.count() == 0:
                    break
            assert self.panel.count() == 0, ('the reopened window closes on Escape', self.reopened)
        # A notice of the start stays for twelve seconds: it is read now, before the walk to the Family Room.
        self.started_notice = ''
        for _ in range(40 if notice else 0):
            self.started_notice = self.notice()
            if self.started_notice:
                break
            self.page.wait_for_timeout(250)
        self.wait(10)
        assert reopened or self.panel.count() == 0, 'only Reload game opens the window again, an ordinary reload does not'
        # A game without pets out starts at the Adoption Center; the Music Box is used in the Family Room.
        if native(self.page, AREA) == 'Adoption Center':
            travel(self.page, self.poll, self.tick, 'global66aacc', 0x3c90, 'Family Room')
            self.wait(20)

    def take_box(self):
        page, session = self.page, self.session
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

    def click(self, rect):
        self.session.move(*centre(rect), ticks=0)
        self.page.mouse.down()
        self.page.wait_for_timeout(150)
        self.page.mouse.up()

    def jukebox(self):
        """The Jukebox panel of the Music Box in the room (taken from the Case when it is not out)."""
        page = self.page
        panel = page.locator('[data-jukebox]')
        if panel.count() and panel.is_visible():
            return panel
        if not (native(page, BOX) or {}).get('inArea'):
            self.take_box()
        if not native(page, BOX)['open']:
            self.click(native(page, BOX)['lid'])
            self.session.wait(12)
        self.click(native(page, BOX)['button'])
        panel.wait_for(state='visible', timeout=15000)
        return panel

    def play(self, track):
        """Chooses a track in the Jukebox and waits until the mixer plays its file; answers what was observed."""
        page, panel = self.page, self.jukebox()
        names = [o.strip() for o in panel.locator('[role=option]').all_inner_texts()]
        assert track in names, (track, names)
        page.evaluate(WATCH)
        began = time.monotonic()
        panel.get_by_role('option', name=track, exact=True).click()
        wanted, deadline, playing = (SONGZ + track + '.wav').lower(), time.monotonic() + 40, []
        while time.monotonic() < deadline:
            playing = native(page, PLAYING)
            if any(r['playing'] and r['path'].lower() == wanted for r in playing):
                break
            page.wait_for_timeout(250)
        seconds, stall = round(time.monotonic() - began, 2), page.evaluate(WATCHED)
        snapshot, box = native(page, JUKEBOX), native(page, BOX)
        assert any(r['playing'] and r['path'].lower() == wanted for r in playing), (track, playing, snapshot)
        assert snapshot['tracks'][snapshot['index']] == track, snapshot
        return {'track': track, 'tracks': names, 'love': box['love'], 'path': box['paths'][box['index']], 'secondsToPlay': seconds, 'pageStallMs': stall}

    def end(self):
        self.context.close()


def pick_a_pet(game, choose=None):
    """Pick A Pet in a free slot of the Adoption Center: its rows as [command ID, text, disabled]. The menu is closed
    again, or the row whose text is `choose` is clicked; answers the rows (and the slot, with choose)."""
    page, poll, tick = game.page, game.poll, game.tick
    for attempt in range(6):
        while page.locator('[role=alertdialog] button').count():
            page.locator('[role=alertdialog] button').first.click()
            page.wait_for_timeout(300)
        free = native(page, FREE)
        assert free >= 0
        press_adoption(page, poll, tick, free)
        try:
            poll("()=>document.querySelector('[data-native-popup=true]')!==null", timeout=20)
            break
        except AssertionError:
            if attempt == 5:
                raise
            game.wait(20)
    rows = page.evaluate("()=>[...document.querySelectorAll('[data-native-popup=true] [data-command-id]')].map(e=>[Number(e.dataset.commandId),e.textContent.trim(),e.disabled])")
    if choose is None:
        page.keyboard.press('Escape')
    else:
        page.locator(f'[data-native-popup="true"] [data-command-id="{next(r[0] for r in rows if r[1] == choose)}"]').click()
    poll("()=>document.querySelector('[data-native-popup=true]')===null")
    game.wait(6)
    return rows if choose is None else (rows, free)


def adopt_breed(game, breed, name):
    """Pick A Pet's row `breed`, then Adopt Now through the original naming dialogs (as tests/petz/check_browser_native_photo_formats.py adopt)."""
    page, poll, tick = game.page, game.poll, game.tick
    _, free = pick_a_pet(game, breed)
    wait_native(page, SLOT_TAKEN, free)
    game.wait(40)
    while page.locator('[role=alertdialog] button').count():
        page.locator('[role=alertdialog] button').first.click()
        page.wait_for_timeout(300)
    press_adoption(page, poll, tick, 2)
    until, named = time.monotonic() + 180, 0
    while native(page, AREA) != 'Family Room':
        assert time.monotonic() < until, native(page, AREA)
        dialog = page.locator('[role=dialog][data-native-dialog-id]')
        identity = dialog.last.get_attribute('data-native-dialog-id') if dialog.count() else None
        if identity == '163':
            field = page.locator('[role=dialog] [data-native-control-id="1102"]').last
            field.focus()
            page.keyboard.press('Control+A')
            page.keyboard.press('Delete')
            page.keyboard.type(name + (str(named) if named else ''))
            page.locator('[role=dialog] [data-native-control-id="1"]').last.click()
            page.locator('[role=dialog][data-native-dialog-id="164"]').wait_for(timeout=30000)
            page.locator('[role=dialog][data-native-dialog-id="164"] [data-native-control-id="1"]').click()
            named += 1
        elif identity == '177':
            page.locator('[role=dialog][data-native-dialog-id="177"] [data-native-control-id="1"]').click()
        elif identity not in (None, '164'):
            raise AssertionError('Unexpected dialog ' + identity)
        page.wait_for_timeout(100)
    game.wait(30)
    while page.locator('[role=alertdialog] button').count():
        page.locator('[role=alertdialog] button').first.click()
        page.wait_for_timeout(300)
    return named


def run(browser, origin, runtime, out, fixtures, served):
    result = {'runtime': runtime, 'status': 'running', 'stages': []}
    data = {p.name: p.read_bytes() for p in fixtures.iterdir()}

    def save(stage, **values):
        result['stages'].append({'stage': stage, **values})
        (out / 'evidence.json').write_text(json.dumps(result, indent=1, default=str), encoding='utf-8')
        print(json.dumps({'stage': stage, 'runtime': runtime}), flush=True)

    local_modules = lambda: sorted({p.split('?')[0] for p in served if '/browser-local-files' in p})
    g = other = None
    try:
        g = Game(browser, origin, runtime, out, 'first')
        page, panel = g.page, g.panel

        # 1. No local files.
        baseline = {'skin': g.skin(), 'songs': g.songs(), 'skins': g.skins(), 'blinky': g.file(SONGZ + 'Blinky.wav'), 'default': g.file(DEFAULT)}
        assert local_modules() == [] and g.flag() is None, (local_modules(), g.flag())
        assert 'Blinky.wav' in baseline['songs'] and 'Pop.wav' in baseline['songs'] and baseline['blinky']['sha'] != sha(data['Blinky.wav'])
        save('no-local-files', served=local_modules(), songs=len(baseline['songs']), skins=baseline['skins'], skinPath=baseline['skin']['path'])

        g.open()
        folders = [t.strip() for t in panel.locator('[data-local-files-folder]').all_inner_texts()]
        assert folders == ['Petz', 'Returned Petz', 'Skinz', 'Songz', 'Sounds', 'Breeds: Catz', 'Breeds: Dogz', 'Breeds: Pigz', 'Breeds: Bunnyz', 'Palettes', 'Textures', 'Toyz', 'Clothes', 'Playscenes', 'Hosts', 'Voice Commands Engine'], folders
        g.close()
        page.get_by_role('menubar').get_by_role('menuitem', name='File', exact=True).click()
        file_rows = [t.strip() for t in page.get_by_role('menubar').get_by_role('menu').get_by_role('menuitem').all_inner_texts()]
        page.keyboard.press('Escape')
        assert 'File Manager...' in file_rows and not any(t.startswith('Select Skinz') for t in file_rows), ('File Manager... has the place of Select Skinz...', file_rows)
        g.open()
        assert panel.locator('[data-local-files-folder][aria-selected=true]').get_attribute('data-local-files-folder') == 'petz' and g.rows() == [], 'the window opens on Petz, its first folder (no pets here)'
        g.base('skinz')
        assert g.ticked() == ['Default.bmp'], (g.rows(), 'the Case wears the default skin')
        colors = panel.get_by_role('button', name='Button Colors...', exact=True)
        colors.click()
        picker = panel.locator('dialog[data-classic-flow].case-color-dialog')
        assert picker.locator('.nd-caption').inner_text().strip() == 'Case Button Colors'
        assert picker.locator('.case-color-actions button').all_text_contents() == ['Default', 'OK', 'Cancel', 'Help']
        assert picker.locator('.nd-edit').count() == 7
        picker.get_by_role('button', name='Help', exact=True).click()
        assert picker.get_by_text('Default resets the selected part.', exact=False).is_visible()
        picker.locator('.nd-close').click()
        picker.wait_for(state='detached')
        assert colors.evaluate('button => document.activeElement === button')
        bundled = ('Travel.bmp', 'Mythos Case.bmp', 'Default.bmp')
        assert set(bundled) <= {r['name'] for r in g.rows() if r['status'] == 'original'}, g.rows()
        for name in bundled:
            said = g.wear(name)
            assert f'The Case now wears {name}.' in said and g.ticked() == [name], (said, g.rows())
            worn = g.skin()
            assert worn['path'] == 'C:\\Petz\\Skinz\\' + name, worn['path']
            assert worn['frameCount'] == (47 if name == 'Default.bmp' else 59), worn['frameCount']
        assert g.panel.get_by_role('button', name='Use for the Case').count() == 0, 'the box chooses the skin: there is no button for it'
        assert sorted(r['name'] for r in g.rows()) == sorted(baseline['skins']) and 'Skins for the Case' in panel.locator('[data-local-files-note]').inner_text()
        g.base('songz')
        listed = g.rows()
        assert sorted(r['name'] for r in listed) == sorted(baseline['songs']) and all(r['status'] == 'original' and r['cells'][3] == 'Game file' and r['cells'][1] == 'Song' for r in listed), listed
        assert g.button('Download').is_disabled() and g.button('Rename').is_disabled() and g.button('Delete').is_disabled()
        g.row('Blinky.wav').click()
        assert g.button('Delete').is_disabled(), 'a game file cannot be deleted'
        for key in ['Delete', 'F2', 'Enter']:
            page.keyboard.press(key)
            assert 'cannot be renamed, deleted or downloaded' in g.status() and g.question() == '' and not panel.locator('[data-local-files-rename]').is_visible(), (key, g.status())
        page.screenshot(path=str(out / 'desktop-game-files.png'))
        unsupported, shapes, rowsOf = {}, {'songz with a status line': g.geometry()}, {}
        for key, word in [('catz', 'breed'), ('dogz', 'breed'), ('pigz', 'breed'), ('bunnyz', 'breed'), ('toyz', 'toy'), ('clothes', 'clothes')]:
            g.base(key)
            note = panel.locator('[data-local-files-note]')
            # Cat and dog breeds can be added; pig and bunny breeds, toys and clothes cannot. Every one of them has its box.
            if key in ('catz', 'dogz'):
                assert note.get_attribute('data-supported') == 'true' and note.inner_text().startswith(('Cat breeds', 'Dog breeds')) and 'stop the Adoption Center offering it' in note.inner_text(), note.inner_text()
            else:
                assert note.get_attribute('data-supported') == 'false' and 'cannot be added yet' in note.inner_text() and word in note.inner_text().lower(), note.inner_text()
            unsupported[key] = len(g.rows())
            # Every row has its box; the pig's and the bunny's is the adoptable pigs and bunnies choice, off here.
            assert all(r['status'] == 'original' and r['ticked'] == ('false' if key in ('pigz', 'bunnyz') else 'true') for r in g.rows()), g.rows()
            shapes[key], rowsOf[key] = g.geometry(), g.lines()
        assert unsupported['catz'] > 0 and unsupported['dogz'] > 0 and unsupported['toyz'] > 0 and unsupported['clothes'] > 0, unsupported
        # With pigs and bunnies off (the default here) the game keeps the pig as Dogz\Pig.dog and the bunny as Catz\Bunny.cat;
        # the window lists them in Breeds: Pigz and Breeds: Bunnyz all the same, one row each, and not in Dogz or Catz.
        assert unsupported['pigz'] == 1 and unsupported['bunnyz'] == 1 and {'Pig.dog', 'Bunny.cat'} <= set(native(page, FOLDER, 'C:\\Petz\\Resource\\Dogz') + native(page, FOLDER, 'C:\\Petz\\Resource\\Catz')), unsupported
        g.base('dogz')
        assert g.row('Pig.dog').count() == 0
        g.base('catz')
        assert g.row('Bunny.cat').count() == 0
        g.base('pigz')
        assert [(r['name'], r['ticked'], r['cells'][3]) for r in g.rows()] == [('Pig.pig', 'false', 'Game file')] and 'while you have a pig' in panel.locator('[data-local-files-note]').inner_text(), g.rows()
        # Each animal has its own box, applied immediately: ticking the pig leaves the bunny as it is; the bunny is
        # ticked with Space and unticked again, then the pig.
        g.row('Pig.pig').locator('[data-column=check]').click()
        page.wait_for_timeout(250)
        assert 'Pigs are adoptable.' in g.status() and g.rows()[0]['cells'][3] == 'Game file' and g.banner() == '' and page.evaluate(PIGS_KEYS) == ['true', None], (g.status(), g.rows())
        g.base('bunnyz')
        assert [(r['name'], r['ticked'], r['cells'][3]) for r in g.rows()] == [('Bunny.bunny', 'false', 'Game file')] and 'while you have a bunny' in panel.locator('[data-local-files-note]').inner_text(), g.rows()
        g.row('Bunny.bunny').click()
        page.keyboard.press('Space')
        page.wait_for_timeout(250)
        assert 'Bunnies are adoptable.' in g.status() and g.rows()[0]['cells'][3] == 'Game file' and page.evaluate(PIGS_KEYS) == ['true', 'true'], (g.status(), g.rows())
        page.keyboard.press('Space')
        page.wait_for_timeout(250)
        assert 'Bunnies are no longer adoptable.' in g.status() and g.rows()[0]['cells'][3] == 'Game file', (g.status(), g.rows())
        g.base('pigz')
        g.row('Pig.pig').locator('[data-column=check]').click()
        page.wait_for_timeout(250)
        assert 'Pigs are no longer adoptable.' in g.status() and g.rows()[0]['cells'][3] == 'Game file' and g.banner() == '' and page.evaluate(PIGS_KEYS) == ['false', 'false'], (g.status(), g.rows())
        # Playscenes made in the Editor can be added (tests/petz/check_browser_local_files_playscenes.py); the game's own are listed.
        g.base('area')
        note = panel.locator('[data-local-files-note]')
        assert note.get_attribute('data-supported') == 'true' and 'Go To > Custom Scenes at once' in note.inner_text(), note.inner_text()
        unsupported['area'] = len(g.rows())
        shapes['area'], rowsOf['area'] = g.geometry(), g.lines()
        for key in ['songz', 'skinz', 'textures', 'palettes']:
            (g.folder if key in ('palettes', 'textures') else g.base)(key)
            shapes[key], rowsOf[key] = g.geometry(), g.lines()
        assert panel.locator('[data-local-files-note]').inner_text().startswith('Colour palettes') and g.rows() == []
        # One window size whichever folder is shown; every row one line, the game's names uncut, the header over its columns.
        assert len({json.dumps(v, sort_keys=True) for v in shapes.values()}) == 1 and len(shapes) == 12, shapes
        for key, seen in rowsOf.items():
            assert len(seen['heights']) <= 1 and (not seen['heights'] or seen['heights'][0] <= 16) and not seen['cut'] and not seen['wrapped'], (key, seen)
            assert seen['first'] is None or seen['header'] == seen['first'], (key, seen)
        g.base('area')
        assert unsupported['area'] >= 16 and all(r['status'] == 'original' and r['cells'][1] == 'Playscene' for r in g.rows()), g.rows()
        # Keyboard: the folder list and the file list with the arrow keys, Tab inside the window, Escape closes.
        panel.locator('[data-local-files-folder=skinz]').click()
        page.keyboard.press('ArrowDown')
        assert panel.locator('[data-local-files-folder=songz]').get_attribute('aria-selected') == 'true'
        page.keyboard.press('ArrowRight')
        assert panel.locator('[data-file-directory=base]').get_attribute('aria-selected') == 'true'
        page.keyboard.press('Enter')
        page.keyboard.press('Home')
        page.keyboard.press('ArrowDown')
        page.keyboard.press('ArrowDown')
        chosen = panel.locator('[data-local-files-list] [aria-selected=true]')
        assert chosen.count() == 1 and chosen.get_attribute('data-local-files-row') == sorted(baseline['songs'], key=str.lower)[2], chosen.get_attribute('data-local-files-row')
        page.keyboard.press('End')
        assert panel.locator('[data-local-files-list] [aria-selected=true]').get_attribute('data-local-files-row') == sorted(baseline['songs'], key=str.lower)[-1]
        page.keyboard.press('ArrowLeft')
        assert page.evaluate("()=>document.activeElement.dataset.localFilesFolder") == 'songz'
        for _ in range(40):
            page.keyboard.press('Tab')
        assert page.evaluate(LAYOUT)['active'] != 'outside', 'Tab stays inside the window'
        page.keyboard.press('Escape')
        assert panel.count() == 0 and g.flag() is None and g.store() == []
        save('window-and-game-files', folders=folders, gameFiles=unsupported, served=local_modules(), window=shapes['skinz'], rowHeights={k: v['heights'] for k, v in rowsOf.items()})

        # 2. Many files at once.
        g.open()
        batch = ['Sunset.bmp', 'Meadow.png', 'Rain Song.wav', 'Stereo Tune.wav', 'LoveLocal.wav', 'Small.bmp', 'Float.wav', 'Fast.wav', 'Broken.wav', 'Mystery.cat', 'Ball.toy', 'Hat.clo', 'Garden.env',
                 'Mine.env', 'tool.exe', 'pack.zip', 'pack.petzmod', 'song.mp3', 'notes.txt', 'Huge.bmp', 'Friend.pet']
        results = g.upload([fixtures / name for name in batch])
        assert sorted(results) == sorted([*ADDED, *REFUSED]), sorted(results)
        for name, (folder, ready) in ADDED.items():
            assert (results[name]['kind'], results[name]['folder'], results[name]['ready']) == ('added', folder, ready), results[name]
        for name, code in REFUSED.items():
            assert results[name]['code'] == code and results[name]['kind'] == 'refused', results[name]
        assert 'converted to a BMP' in results['Meadow.bmp']['text'] and 'saved in a form the game can play' in results['Rain Song.wav']['text'] and 'saved in a form the game can play' not in results['Stereo Tune.wav']['text']
        assert '64 x 64' in results['Small.bmp']['text'] and '96000 Hz' in results['Fast.wav']['text'] and 'larger than 32 MB' in results['Huge.bmp']['text'] and 'pet file that is damaged' in results['Friend.pet']['text']
        stored = g.store()
        assert sorted((f, n) for f, n, _, _ in stored) == sorted((folder, name) for name, (folder, _) in ADDED.items()) and g.flag() == '5', stored
        sizes = {n: (size, ident) for _, n, size, ident in stored}
        assert sizes['Sunset.bmp'] == (len(data['Sunset.bmp']), sha(data['Sunset.bmp'])) and sizes['Stereo Tune.wav'][1] == sha(data['Stereo Tune.wav']) and sizes['Rain Song.wav'][0] == len(data['Rain Song.wav']) - 18
        assert g.banner() == ''
        assert sorted(g.skins()) == sorted(baseline['skins'] + ['Meadow.bmp', 'Sunset.bmp']), g.skins()
        assert sorted(g.songs()) == sorted(baseline['songs'] + [name for name, (folder, _) in ADDED.items() if folder == 'songz'])
        g.folder('songz')
        mine = [(r['name'], r['status'], r['waiting']) for r in g.rows() if r['status'] != 'original']
        assert mine == [('LoveLocal.wav', 'own', 'false'), ('Rain Song.wav', 'own', 'false'), ('Stereo Tune.wav', 'own', 'false')], mine
        assert not any('after reload' in r['cells'][3] for r in g.rows())
        g.folder('skinz')
        assert [(r['name'], r['status'], r['waiting']) for r in g.rows() if r['status'] != 'original'] == [('Meadow.bmp', 'own', 'false'), ('Sunset.bmp', 'own', 'false')], g.rows()
        assert '5 files' in panel.locator('[data-local-files-usage]').inner_text()
        page.screenshot(path=str(out / 'desktop-uploaded.png'))
# The window's size with results and the restart notice showing is the size it had empty.
        assert g.geometry() == shapes['skinz'], (g.geometry(), shapes['skinz'])
        # The Case's skin is the ticked row: the box, then the ticked one itself, Space on the default, a double click, the box again.
        said = g.wear('Sunset.bmp', 'box')
        chosen_skin = g.skin()
        assert 'The Case now wears Sunset.bmp.' in said and g.ticked() == ['Sunset.bmp'], (said, g.rows())
        assert chosen_skin['path'] == 'C:\\Petz\\Skinz\\Sunset.bmp' and chosen_skin['frames'] != baseline['skin']['frames'] and chosen_skin['frameCount'] == 59, chosen_skin['path']
        worn = next(r for r in g.rows() if r['name'] == 'Sunset.bmp')
        assert (worn['ticked'], worn['cells'][3]) == ('true', 'Yours'), ('the box shows the skin the Case wears; the row does not repeat it', worn)
        assert 'always wears one skin' in g.wear('Sunset.bmp', 'box') and g.ticked() == ['Sunset.bmp'] and g.skin()['frames'] == chosen_skin['frames'], 'the ticked skin cannot be unticked'
        assert 'The Case now wears Default.bmp.' in g.wear('Default.bmp', 'space') and g.ticked() == ['Default.bmp']
        default_again = g.skin()
        assert default_again['frames'] == baseline['skin']['frames'] and default_again['path'].lower() == 'c:\\petz\\skinz\\default.bmp', ('back to the default skin', default_again['path'])
        assert 'The Case now wears Meadow.bmp.' in g.wear('Meadow.bmp', 'double') and g.ticked() == ['Meadow.bmp'] and g.skin()['path'] == 'C:\\Petz\\Skinz\\Meadow.bmp'
        assert 'The Case now wears Sunset.bmp.' in g.wear('Sunset.bmp', 'box') and g.ticked() == ['Sunset.bmp'] and g.skin()['frames'] == chosen_skin['frames']
        assert g.geometry() == shapes['skinz']
        page.screenshot(path=str(out / 'desktop-skin-ticked.png'))
        g.close()
        page.screenshot(path=str(out / 'case-local-skin.png'))
        save('uploaded', results={n: [r['kind'], r['code'] or r['folder']] for n, r in results.items()}, texts={n: results[n]['text'] for n in ['Meadow.bmp', 'Rain Song.wav', 'Small.bmp', 'Mystery.cat', 'Friend.pet', 'Huge.bmp']}, skinPath=chosen_skin['path'], served=local_modules())

        # 3. Replace with the warning, rename, download, delete.
        g.open()
        g.upload([fixtures / 'Blinky.wav'])
        asked = g.question()
        assert "one of the game's own files: Blinky.wav" in asked and 'not lost' in asked and len(g.store()) == 5, asked
        page.screenshot(path=str(out / 'desktop-replace-question.png'))
        g.button('Skip').click()
        g.settle()
        assert g.results()['Blinky.wav']['kind'] == 'skipped' and len(g.store()) == 5
        g.upload([fixtures / 'Blinky.wav'])
        page.keyboard.press('Enter')  # the question's first button, Replace, has the focus
        g.settle()
        assert g.results()['Blinky.wav']['kind'] == 'replaced' and g.question() == '', g.results()
        blinky = next(r for r in g.rows() if r['name'] == 'Blinky.wav')
        assert (blinky['status'], blinky['waiting']) == ('replaced', 'false') and "replaces the game's" in blinky['cells'][3], blinky
        assert sum(r['name'].lower() == 'blinky.wav' for r in g.rows()) == 1 and g.file(SONGZ + 'Blinky.wav')['sha'] == sha(data['Blinky.wav'])
        g.upload([fixtures / 'Sunset.bmp'])
        assert 'You already have a file with this name: Sunset.bmp' in g.question(), g.question()
        g.button('Replace').click()
        g.settle()
        assert g.results()['Sunset.bmp']['kind'] == 'replaced' and len(g.store()) == 6
        # The Case's own default skin file can be replaced like a song.
        g.upload([fixtures / 'Default.bmp'])
        assert "one of the game's own files: Default.bmp" in g.question(), g.question()
        g.button('Replace').click()
        g.settle()
        assert g.results()['Default.bmp']['ready'] == 'true' and g.file(DEFAULT)['sha'] == sha(data['Default.bmp'])
        # Rename with F2 and Enter; refusals.
        g.folder('songz')
        g.row('Rain Song.wav').click()
        page.keyboard.press('F2')
        box = panel.locator('[data-local-files-rename] input')
        assert box.input_value() == 'Rain Song' and page.evaluate("()=>document.activeElement.tagName") == 'INPUT'
        box.fill('Rainy Day')
        page.keyboard.press('Enter')
        g.settle()
        assert 'Rain Song.wav is now Rainy Day.wav' in g.status() and g.row('Rainy Day.wav').count() == 1 and g.row('Rain Song.wav').count() == 0, g.status()
        assert g.row('Rainy Day.wav').get_attribute('aria-selected') == 'true'
        for typed, code in [('Pop', 'original-name'), ('bad:name', 'name'), ('Stereo Tune', 'exists'), ('mod_x', 'name')]:
            g.row('Rainy Day.wav').click()
            g.button('Rename').click()
            box.fill(typed)
            g.button('OK').click()
            g.settle()
            assert g.code() == code and g.row('Rainy Day.wav').count() == 1, (typed, g.code(), g.status())
        g.row('Rainy Day.wav').click()
        page.keyboard.press('F2')
        page.keyboard.press('Escape')
        assert not panel.locator('[data-local-files-rename]').is_visible() and panel.count() == 1, 'Escape leaves the rename box, not the window'
        g.folder('skinz')
        g.row('Meadow.bmp').click()
        g.button('Rename').click()
        box.fill('Green Field.bmp')
        g.button('OK').click()
        g.settle()
        assert sorted(g.skins()) == sorted(baseline['skins'] + ['Green Field.bmp', 'Sunset.bmp']), ('a renamed skin is renamed in the running game', g.skins())
        # Download: Enter on a chosen file gives the stored bytes.
        g.folder('songz')
        g.row('Rainy Day.wav').click()
        with page.expect_download(timeout=30000) as pending:
            page.keyboard.press('Enter')
        cleaned = Path(pending.value.path()).read_bytes()
        assert pending.value.suggested_filename == 'Rainy Day.wav' and cleaned[:4] == b'RIFF' and cleaned[12:16] == b'fmt ' and cleaned[36:40] == b'data' and len(cleaned) == len(data['Rain Song.wav']) - 18 and cleaned[44:] == data['Rain Song.wav'][62:], len(cleaned)
        g.settle()
        g.folder('skinz')
        g.row('Sunset.bmp').click()
        with page.expect_download(timeout=30000) as pending:
            g.button('Download').click()
        assert Path(pending.value.path()).read_bytes() == data['Sunset.bmp']
        g.settle()
        # The game a download is made for, at the first line's right end: Reframed unless chosen. Under it, at the
        # toolbar's right end, "Ignore errors", greyed unless the game is Petz 4. With Petz 4 a skin, which Petz 4 has
        # no form of, is refused with the reason; with the box ticked it is downloaded as it is, and the status line
        # says so. With Petz 5 the box is greyed again. The choice is then put back.
        choice = panel.locator('[data-local-files-top] label[data-export-target] select')
        assert choice.evaluate('s=>[s.value,[...s.options].map(o=>o.textContent),s.closest("label")===s.closest("[data-local-files-top]").lastElementChild]') == ['reframed', ['Reframed', 'Petz 5', 'Petz 4'], True]
        ignore = panel.locator('[data-local-files-toolbar] label[data-export-force] input')
        placed = ignore.evaluate('''b=>{const l=b.closest("label"),s=document.querySelector("[data-local-files-top] label[data-export-target]").getBoundingClientRect(),r=l.getBoundingClientRect();
          return [l===l.closest("[data-local-files-toolbar]").lastElementChild,l.textContent,b.checked,b.disabled,r.top>=s.bottom-1,Math.abs(r.right-s.right)<=2]}''')
        assert placed == [True, 'Ignore errors', False, True, True, True], placed
        choice.select_option('petz4'); assert ignore.is_enabled()
        g.button('Download').click(); g.settle()
        refusal = panel.locator('[data-local-files-status]')
        assert refusal.get_attribute('data-code') == 'petz4-kind' and 'Petz 4 has no file of this kind' in refusal.inner_text(), (refusal.get_attribute('data-code'), refusal.inner_text())
        ignore.check()
        with page.expect_download(timeout=30000) as pending:
            g.button('Download').click()
        assert Path(pending.value.path()).read_bytes() == data['Sunset.bmp']
        g.settle()
        said = panel.locator('[data-local-files-status]')
        assert said.get_attribute('data-code') is None and 'errors ignored' in said.inner_text() and 'Petz 4 has no file of this kind' in said.inner_text(), said.inner_text()
        ignore.uncheck()
        choice.select_option('petz5'); assert ignore.is_disabled() and page.evaluate("()=>localStorage.getItem('petz-port.export-target')") == 'petz5'
        # For the original Petz 5 a local file is the file as it is: the skin, byte for byte.
        with page.expect_download(timeout=30000) as pending:
            g.button('Download').click()
        assert Path(pending.value.path()).read_bytes() == data['Sunset.bmp']
        g.settle()
        choice.select_option('reframed'); assert ignore.is_disabled() and page.evaluate("()=>localStorage.getItem('petz-port.export-target')") is None
        g.settle()
        # A file dropped on the window is added like an uploaded one.
        assert page.evaluate(DROP, {'name': 'Dropped Skin.bmp', 'bytes': list(data['Sunset.bmp'][:54]), 'fill': len(data['Sunset.bmp']) - 54}) is False, 'the drop is taken by the window'
        page.wait_for_function("()=>[...document.querySelectorAll('[data-browser-options=local-files] [data-local-files-results] [data-result]')].some(r=>r.dataset.name==='Dropped Skin.bmp')", timeout=60000)
        g.settle()
        dropped = g.results()['Dropped Skin.bmp']
        assert (dropped['kind'], dropped['folder'], dropped['ready']) == ('added', 'skinz', 'true') and 'Dropped Skin.bmp' in g.skins(), dropped
        g.row('Dropped Skin.bmp').click()
        g.button('Delete').click()
        g.button('Delete').last.click()
        g.settle()
        assert 'Dropped Skin.bmp' not in g.skins() and g.row('Dropped Skin.bmp').count() == 0
        # Delete: the key asks, Escape keeps the file and the window, Delete then removes it from the store and the game.
        g.row('Green Field.bmp').click()
        page.keyboard.press('Delete')
        assert 'Delete Green Field.bmp?' in g.question()
        waiting = page.evaluate(FOOTER)
        assert waiting['disabled'] and waiting['reason'] == 'Answer the question above first.' and waiting['title'] == waiting['reason'], waiting
        page.keyboard.press('Escape')
        assert g.question() == '' and panel.count() == 1 and g.row('Green Field.bmp').count() == 1
        page.keyboard.press('Delete')
        page.keyboard.press('Enter')
        g.settle()
        assert 'Green Field.bmp was deleted.' in g.status() and g.row('Green Field.bmp').count() == 0, g.status()
        assert sorted(g.skins()) == sorted(baseline['skins'] + ['Sunset.bmp']) and g.flag() == '6'
        stored = sorted((f, n) for f, n, _, _ in g.store())
        assert stored == [('skinz', 'Default.bmp'), ('skinz', 'Sunset.bmp'), ('songz', 'Blinky.wav'), ('songz', 'LoveLocal.wav'), ('songz', 'Rainy Day.wav'), ('songz', 'Stereo Tune.wav')], stored
        save('replaced-renamed-deleted', question=asked, stored=stored)

        # 4. Reload game: used. Pressed in Music (not the first folder) with a row chosen, the line about the file
        #    dropped above still listed: once the game is back the window opens again as it was.
        del served[:]
        g.base('songz')
        last_song = g.rows()[-1]['name']
        g.row(last_song).click()
        page.wait_for_timeout(300)
        footer, before_reload = page.evaluate(FOOTER), page.evaluate(REOPENED)
        assert footer['text'] == 'Reload game' and not footer['disabled'] and footer['reason'] == '' and footer['reload']['left'] - footer['dialog']['left'] < 30, footer
        assert before_reload['folder'] == 'songz' and before_reload['row'] == last_song and before_reload['list'] > 0 and before_reload['results'] and before_reload['focused'] == last_song, before_reload
        g.restart()
        assert g.reopened == before_reload, (g.reopened, before_reload)
        # No pet is out: this start built the Adoption Center in its task, which had ended when the window was attached,
        # and the game area did not become inert again before the keyboard was on the row.
        assert g.shown['on'] == last_song and g.shown['before'] >= 1 and g.shown['keyboard']['inert'] == 0, g.shown
        # The start fetches the three start-up modules; the window that opens again brings its own.
        # The reopened window lists the Petz folder too: its game side (browser-local-files-pets.js) loads with it.
        assert local_modules() == ['/petz/browser-local-files-panel.js', '/petz/browser-local-files-pets.js', '/petz/browser-local-files-runtime.js', '/petz/browser-local-files-store.js', '/petz/browser-local-files-types.js', '/shared/browser-local-files-core.js', '/shared/browser-local-files-store-core.js', '/shared/browser-local-files-window.js'], local_modules()
        expected_songs = sorted(baseline['songs'] + ['LoveLocal.wav', 'Rainy Day.wav', 'Stereo Tune.wav'])
        assert sorted(g.songs()) == expected_songs, g.songs()
        assert g.file(SONGZ + 'Blinky.wav') == {'size': len(data['Blinky.wav']), 'sha': sha(data['Blinky.wav'])}, "the game's own song is the player's file"
        assert g.file(SONGZ + 'Pop.wav')['size'] > 0 and g.notice() == ''
        assert g.file(DEFAULT) == {'size': len(data['Default.bmp']), 'sha': sha(data['Default.bmp'])} != baseline['default'], "the Case's default skin file is the player's"
        again = g.skin()
        assert again['path'] == 'C:\\Petz\\Skinz\\Sunset.bmp' and again['frames'] == chosen_skin['frames'], again['path']
        played = [g.play(track) for track in ['Stereo Tune', 'Rainy Day', 'Blinky', 'LoveLocal']]
        assert [p['love'] for p in played] == [0, 0, 0, 1], played
        page.screenshot(path=str(out / 'jukebox-local-songs.png'))
        page.keyboard.press('Escape')
        g.open()
        g.folder('songz')
        mine = [(r['name'], r['status'], r['waiting']) for r in g.rows() if r['status'] != 'original']
        assert mine == [('Blinky.wav', 'replaced', 'false'), ('LoveLocal.wav', 'own', 'false'), ('Rainy Day.wav', 'own', 'false'), ('Stereo Tune.wav', 'own', 'false')] and g.banner() == '', (mine, g.banner())
        page.screenshot(path=str(out / 'desktop-after-restart.png'))
        g.close()
        save('restarted-and-used', songs=expected_songs, played=played, skinPath=again['path'], served=local_modules(), shown=g.shown)

        # 4b. Music's check boxes.
        OFF_KEY = "()=>localStorage.getItem('petz-port.local-files-off')"
        g.open()
        g.folder('songz')
        shape = g.geometry()
        personal = g.rows()
        g.base()
        assert all(r['ticked'] == 'true' and r['off'] == 'false' and not r['grey'] for r in personal + g.rows()) and page.evaluate(OFF_KEY) is None, 'everything starts on'
        g.row('Pop.wav').locator('[data-column=check]').click()
        page.wait_for_timeout(250)
        assert 'Pop.wav is off' in g.status() and 'The file is kept' in g.status(), g.status()
        g.folder('songz')
        g.row('Rainy Day.wav').click()
        page.keyboard.press('Space')
        page.wait_for_timeout(250)
        assert 'Rainy Day.wav is off' in g.status(), g.status()
        personal = g.rows()
        g.base()
        g.row('TYhbox_tune.wav').locator('[data-column=check]').click()
        page.wait_for_timeout(250)
        assert 'TYhbox_tune.wav stays on' in g.status() and 'toys plays this tune' in g.status() and g.code() == 'kept', g.status()
        switched = {r['name']: r for r in personal + g.rows()}
        for name, whose in [('Pop.wav', 'Game file'), ('Rainy Day.wav', 'Yours')]:
            assert (switched[name]['off'], switched[name]['ticked'], switched[name]['waiting'], switched[name]['cells'][3]) == ('true', 'false', 'false', whose), switched[name]
        assert switched['Pop.wav']['grey'] and (switched['TYhbox_tune.wav']['off'], switched['TYhbox_tune.wav']['ticked']) == ('false', 'true') and not switched['Blinky.wav']['grey']
        assert json.loads(page.evaluate(OFF_KEY)) == {'version': 1, 'off': ['songz\\pop.wav', 'songz\\rainy day.wav']}
        assert g.banner() == '' and g.geometry() == shape and sorted(g.songs()) == sorted(n for n in expected_songs if n not in ('Pop.wav', 'Rainy Day.wav'))
        assert len(g.store()) == 6, 'nothing is deleted'
        page.screenshot(path=str(out / 'desktop-songs-off.png'))
        g.restart()
        without = sorted(g.songs())
        assert without == sorted(n for n in expected_songs if n not in ('Pop.wav', 'Rainy Day.wav')) and g.file(SONGZ + 'Pop.wav') is None and g.notice() == '', without
        listed = [o.strip() for o in g.jukebox().locator('[role=option]').all_inner_texts()]
        assert 'Pop' not in listed and 'Rainy Day' not in listed and 'Blinky' in listed and 'Stereo Tune' in listed and len(listed) == len(without), listed
        page.keyboard.press('Escape')
        g.open()
        g.folder('songz')
        personal = g.rows()
        g.base()
        switched = {r['name']: r for r in personal + g.rows()}
        assert (switched['Pop.wav']['off'], switched['Pop.wav']['waiting'], switched['Pop.wav']['cells'][3]) == ('true', 'false', 'Game file') and switched['Rainy Day.wav']['cells'][3] == 'Yours' and g.banner() == '', (switched['Pop.wav'], switched['Rainy Day.wav'])
        # On again: the box for one, Space for the other.
        g.row('Pop.wav').locator('[data-column=check]').click()
        page.wait_for_timeout(250)
        originals = g.rows()
        g.folder('songz')
        g.row('Rainy Day.wav').click()
        page.keyboard.press('Space')
        page.wait_for_timeout(250)
        switched = {r['name']: r for r in originals + g.rows()}
        assert 'Rainy Day.wav is on again' in g.status() and page.evaluate(OFF_KEY) is None, (g.status(), page.evaluate(OFF_KEY))
        assert switched['Pop.wav']['cells'][3] == 'Game file' and switched['Rainy Day.wav']['cells'][3] == 'Yours' and not switched['Pop.wav']['grey'] and g.banner() == '', (switched['Pop.wav'], switched['Rainy Day.wav'])
        g.close()
        save('songs-switched-off', without=without, jukebox=listed)

        # 5. An abrupt reload; a stored file changed behind the game's back.
        g.restart(click=False)
        assert sorted(g.songs()) == expected_songs and g.file(SONGZ + 'Blinky.wav')['sha'] == sha(data['Blinky.wav']) and g.skin()['path'] == again['path']
        assert page.evaluate(TAMPER, 'songz\\stereo tune.wav')
        close_game(page, g.poll)
        g.restart(click=False, notice=True)
        left_out = g.started_notice
        assert 'left out' in left_out, left_out
        assert 'Stereo Tune.wav' not in g.songs() and 'Rainy Day.wav' in g.songs(), g.songs()
        g.open()
        g.folder('songz')
        damaged = next(r for r in g.rows() if r['name'] == 'Stereo Tune.wav')
        assert damaged['failed'] == 'stored' and 'left out (code stored)' in damaged['cells'][3] and g.banner() == '', damaged
        page.screenshot(path=str(out / 'desktop-left-out.png'))
        g.row('Stereo Tune.wav').click()
        g.button('Delete').click()
        g.button('Delete').last.click()
        g.settle()
        assert g.row('Stereo Tune.wav').count() == 0 and len(g.store()) == 5
        save('reloaded-and-damaged', notice=left_out)

        # 5b. A breed and its palette.
        hexcat, colours = build_breed(fixtures, 'Hexcat', 21001, 'HexPal'), build_palette(fixtures)
        (fixtures / 'Greeny.cat').write_bytes(hexcat)
        (fixtures / 'Cut.bmp').write_bytes(colours[:900])
        added = g.upload([fixtures / 'Greeny.cat', fixtures / 'Cut.bmp', fixtures / 'Mystery.cat'])
        breed = added['Hexcat.cat']
        assert (breed['kind'], breed['folder'], breed['ready']) == ('added', 'catz', 'true') and "kept under the breed's own name, Hexcat.cat" in breed['text'] and 'a breed made from Calico, breed number 21001' in breed['text'] and 'asks for the palette HexPal' in breed['text'] and 'Available in this game' in breed['text'] and 'restart' not in breed['text'], breed
        assert added['Cut.bmp']['code'] == 'breed:palette-size' and 'A palette file holds 256 colours' in added['Cut.bmp']['text'] and added['Mystery.cat']['code'] == 'breed:module' and 'not a Petz breed file' in added['Mystery.cat']['text'], added
        again_breed = g.upload([fixtures / 'HexPal.bmp'])
        assert (again_breed['HexPal.bmp']['kind'], again_breed['HexPal.bmp']['folder']) == ('added', 'palettes'), again_breed
        g.folder('catz')
        row = next(r for r in g.rows() if r['name'] == 'Hexcat.cat')
        assert (row['status'], row['waiting'], row['ticked'], row['cells'][1], row['cells'][3]) == ('own', 'false', 'true', 'Cat breed', 'Yours, palette HexPal') and g.banner() == '' and g.geometry() == shapes['skinz'], row
        g.row('Hexcat.cat').click()
        g.button('Rename').click()
        box = panel.locator('[data-local-files-rename] input')
        box.fill('Greeny')
        page.keyboard.press('Enter')
        g.settle()
        assert g.code() == 'breed:name-mismatch' and 'This breed calls itself Hexcat' in g.status() and g.row('Hexcat.cat').count() == 1, (g.code(), g.status())
        g.folder('palettes')
        assert [(r['name'], r['status'], r['ticked'], r['cells'][1], r['cells'][3]) for r in g.rows()] == [('HexPal.bmp', 'own', 'true', 'Palette', 'Yours')] and g.geometry() == shapes['skinz'], g.rows()
        assert page.evaluate("()=>localStorage.getItem('petz-custom-breeds.active')") == '2' and g.flag() == '7'
        page.screenshot(path=str(out / 'desktop-breed-added.png'))
        g.restart()
        held = native(page, "async R=>(await R.localFiles.snapshot()).breeds")
        assert [(d['fileName'], d['palette'], d['paletteFound']) for d in held['mounted']] == [('Hexcat.cat', 'HexPal', True)] and held['failed'] == [] and held['palettes'] == ['HexPal'] and g.notice() == '', held
        g.open()
        g.folder('catz')
        row = next(r for r in g.rows() if r['name'] == 'Hexcat.cat')
        assert (row['status'], row['waiting'], row['cells'][3]) == ('own', 'false', 'Yours, palette HexPal') and g.banner() == '' and len([r for r in g.rows() if r['name'].lower() == 'hexcat.cat']) == 1, row
        page.screenshot(path=str(out / 'desktop-breed-loaded.png'))
        g.close()
        travel(page, g.poll, g.tick, 'global66ab54', 0x3ca4, 'Adoption Center')
        g.wait(30)
        offered = pick_a_pet(g)
        assert 'Hexcat' in [r[1] for r in offered] and 'Calico' in [r[1] for r in offered], offered
        travel(page, g.poll, g.tick, 'global66aacc', 0x3c90, 'Family Room')
        g.wait(20)
        g.open()
        save('breed-added', result=breed['text'], refused={n: added[n]['text'] for n in ['Cut.bmp', 'Mystery.cat']}, held=held, offered=len(offered))

        # 6. A long song, then the backup.
        began = time.monotonic()
        page.evaluate(WATCH)
        long_result = g.upload([fixtures / 'Long Song.wav'])
        upload_stall, upload_seconds = page.evaluate(WATCHED), round(time.monotonic() - began, 2)
        megabytes = len(data['Long Song.wav']) / 1048576
        assert long_result['Long Song.wav']['kind'] == 'added' and megabytes > 19, long_result
        g.base('songz')
        g.row('Calypso.wav').locator('[data-column=check]').click()
        page.wait_for_timeout(250)
        assert 'Calypso.wav is off' in g.status()
        usage = panel.locator('[data-local-files-usage]').inner_text()
        assert '8 files' in usage and f'{(sum(s for _, _, s, _ in g.store()) / 1048576):.1f} MB of the 1024 MB' in usage, usage
        g.close()
        page.get_by_role('menubar').get_by_role('menuitem', name='File', exact=True).click()
        page.locator('[data-port-command="backup"]').click()
        transfer = page.locator('[data-player-transfer="backup"]')
        transfer.wait_for(state='visible')
        began = time.monotonic()
        page.evaluate(WATCH)
        made, _ = press_download(page, transfer, timeout=180000)
        archive_bytes = Path(made.path()).read_bytes()
        backup_stall, backup_seconds = page.evaluate(WATCHED), round(time.monotonic() - began, 2)
        said = g.notice()
        transfer.get_by_role('button', name='Close', exact=True).click()
        with zipfile.ZipFile(io.BytesIO(archive_bytes)) as archive:
            members, manifest = archive.namelist(), json.loads(archive.read('backup.json'))
            carried = {name: archive.read(name) for name in members if name.startswith('Local Files/')}
        assert sorted(carried) == ['Local Files/Catz/Hexcat.cat', 'Local Files/Skinz/Default.bmp', 'Local Files/Skinz/Sunset.bmp', 'Local Files/Songz/Blinky.wav', 'Local Files/Songz/Long Song.wav', 'Local Files/Songz/LoveLocal.wav', 'Local Files/Songz/Rainy Day.wav', 'Local Files/palettes/HexPal.bmp'], sorted(carried)
        assert carried['Local Files/Catz/Hexcat.cat'] == hexcat and carried['Local Files/palettes/HexPal.bmp'] == colours and carried['Local Files/Songz/Long Song.wav'] == data['Long Song.wav'] and carried['Local Files/Skinz/Sunset.bmp'] == data['Sunset.bmp'] and carried['Local Files/Songz/Rainy Day.wav'] == cleaned
        assert sorted(e['path'] for e in manifest['localFiles']) == ['Resource\\Catz\\Hexcat.cat', 'Resource\\Songz\\Blinky.wav', 'Resource\\Songz\\Long Song.wav', 'Resource\\Songz\\LoveLocal.wav', 'Resource\\Songz\\Rainy Day.wav', 'Resource\\palettes\\HexPal.bmp', 'Skinz\\Default.bmp', 'Skinz\\Sunset.bmp'], manifest['localFiles']
        total = sum(len(b) for b in carried.values())
        assert f'8 local files ({total / 1048576:.1f} MB)' in said, said
        assert backup_stall < 5000 and upload_stall < 5000, (backup_stall, upload_stall)
        first_settings = page.evaluate("()=>Object.keys(localStorage).filter(k=>k.startsWith('petz-local-files')).map(k=>[k,localStorage.getItem(k)])")
        save('backed-up', megabytes=round(megabytes, 1), uploadSeconds=upload_seconds, uploadStallMs=upload_stall, backupSeconds=backup_seconds, backupStallMs=backup_stall, archiveMegabytes=round(len(archive_bytes) / 1048576, 1), said=said, members=members, flag=first_settings)
        close_game(page, g.poll)
        assert not g.errors, g.errors
        g.end()
        g = None

        # 7. A fresh profile restores the backup.
        del served[:]
        other = Game(browser, origin, runtime, out, 'second')
        page, panel = other.page, other.panel
        assert other.flag() is None and local_modules() == [] and other.songs() == baseline['songs'] and other.file(SONGZ + 'Blinky.wav') == baseline['blinky']
        asked = []
        page.on('dialog', lambda d: (asked.append(d.message), d.accept()))
        page.get_by_role('menubar').get_by_role('menuitem', name='File', exact=True).click()
        page.locator('[data-port-command="restore"]').click()
        transfer = page.locator('[data-player-transfer="restore"]')
        transfer.wait_for(state='visible')
        transfer.locator('input[type=file]').set_input_files({'name': 'backup.zip', 'mimeType': 'application/zip', 'buffer': archive_bytes})
        began = time.monotonic()
        with page.expect_navigation(wait_until='domcontentloaded', timeout=300000):
            transfer.get_by_role('button', name='Restore and reload', exact=True).click()
            yes = page.get_by_role('alertdialog').get_by_role('button', name='Yes', exact=True)
            yes.wait_for(state='visible', timeout=200000)
            yes.click()
        page.wait_for_load_state('load')
        other.playing()
        restore_seconds = round(time.monotonic() - began, 2)
        assert len(asked) == 1 and other.flag() == '8' and page.evaluate("()=>localStorage.getItem('petz-custom-breeds.active')") == '2', (asked, other.flag())
        restored = sorted((f, n, s, i) for f, n, s, i in other.store())
        assert [(f, n) for f, n, _, _ in restored] == [('catz', 'Hexcat.cat'), ('palettes', 'HexPal.bmp'), ('skinz', 'Default.bmp'), ('skinz', 'Sunset.bmp'), ('songz', 'Blinky.wav'), ('songz', 'Long Song.wav'), ('songz', 'LoveLocal.wav'), ('songz', 'Rainy Day.wav')], restored
        assert {n: i for _, n, _, i in restored}['Long Song.wav'] == sha(data['Long Song.wav'])
        assert json.loads(page.evaluate("()=>localStorage.getItem('petz-port.local-files-off')")) == {'version': 1, 'off': ['songz\\calypso.wav']}, 'the switched-off list came with the backup'
        assert sorted(other.songs()) == sorted([n for n in baseline['songs'] if n != 'Calypso.wav'] + ['Long Song.wav', 'LoveLocal.wav', 'Rainy Day.wav']), other.songs()
        assert other.file(SONGZ + 'Blinky.wav')['sha'] == sha(data['Blinky.wav']) and other.file(SONGZ + 'Long Song.wav')['sha'] == sha(data['Long Song.wav']) and other.file(DEFAULT)['sha'] == sha(data['Default.bmp'])
        there = other.skin()
        assert there['path'] == 'C:\\Petz\\Skinz\\Sunset.bmp' and there['frames'] == chosen_skin['frames'], ('the restored settings name the skin and the restored file is there', there['path'])
        played = [other.play(track) for track in ['Long Song', 'Rainy Day']]
        page.screenshot(path=str(out / 'second-profile-jukebox.png'))
        page.keyboard.press('Escape')
        other.open()
        other.folder('songz')
        mine = [(r['name'], r['status'], r['waiting']) for r in other.rows() if r['status'] != 'original']
        assert mine == [('Blinky.wav', 'replaced', 'false'), ('Long Song.wav', 'own', 'false'), ('LoveLocal.wav', 'own', 'false'), ('Rainy Day.wav', 'own', 'false')] and other.banner() == '', mine
        page.screenshot(path=str(out / 'second-profile-window.png'))
        save('restored-in-fresh-profile', restoreSeconds=restore_seconds, stored=[r[:3] for r in restored], played=played, skinPath=there['path'])

        # 8. Deleting the replacement brings the game's own song back.
        other.base()
        assert next(r for r in other.rows() if r['name'] == 'Calypso.wav')['cells'][3] == 'Game file'
        other.row('Calypso.wav').locator('[data-column=check]').click()
        page.wait_for_timeout(250)
        other.folder('songz')
        other.row('Blinky.wav').click()
        page.keyboard.press('Delete')
        asked_delete = other.question()
        assert "The game's own Blinky.wav comes back" in asked_delete, asked_delete
        other.button('Delete').last.click()
        other.settle()
        assert 'own file is back' in other.status() and other.banner() == ''
        other.base()
        back = next(r for r in other.rows() if r['name'] == 'Blinky.wav')
        assert back['status'] == 'original' and other.file(SONGZ + 'Blinky.wav') == baseline['blinky']
        other.folder('skinz')
        other.row('Default.bmp').click()
        other.button('Delete').click()
        other.button('Delete').last.click()
        other.settle()
        other.restart()
        assert other.file(DEFAULT) == baseline['default'], "the Case's own default skin file is back"
        assert other.file(SONGZ + 'Blinky.wav') == baseline['blinky'] and sorted(other.songs()) == sorted(baseline['songs'] + ['Long Song.wav', 'LoveLocal.wav', 'Rainy Day.wav'])
        save('original-restored', question=asked_delete, blinky=other.file(SONGZ + 'Blinky.wav'))

        # 8b. The restored breed: adopted, kept on while the pet is of it, deleted with a word about the pet.
        held = native(page, "async R=>(await R.localFiles.snapshot()).breeds")
        assert [(d['fileName'], d['paletteFound']) for d in held['mounted']] == [('Hexcat.cat', True)] and held['failed'] == [], held
        travel(page, other.poll, other.tick, 'global66ab54', 0x3ca4, 'Adoption Center')
        other.wait(30)
        adopt_breed(other, 'Hexcat', names()['adopted'])
        assert native(page, AREA) == 'Family Room' and len(page.evaluate(STORED_PETS)) == 1
        other.open()
        other.folder('catz')
        other.row('Hexcat.cat').locator('[data-column=check]').click()
        page.wait_for_timeout(250)
        other.settle()
        assert other.code() == 'off-breed-pet' and 'One of your pets is of this breed' in other.status(), (other.code(), other.status())
        other.row('Hexcat.cat').click()
        page.keyboard.press('Delete')
        page.wait_for_function("()=>document.querySelector('[data-browser-options=local-files] [data-local-files-confirm]').style.display!=='none'", timeout=30000)
        asked_breed = other.question()
        assert 'One of your pets is of this breed' in asked_breed and 'The pet is not lost' in asked_breed and 'comes back when you add the file again' in asked_breed, asked_breed
        page.screenshot(path=str(out / 'desktop-breed-delete.png'))
        other.button('Delete').last.click()
        other.settle()
        assert 'Hexcat.cat was deleted' in other.status() and other.row('Hexcat.cat').count() == 0 and page.evaluate("()=>localStorage.getItem('petz-custom-breeds.active')") == '1', other.status()
        other.restart()
        gone = native(page, "async R=>(await R.localFiles.snapshot()).breeds")
        assert gone['mounted'] == [] and gone['palettes'] == ['HexPal'] and len(page.evaluate(STORED_PETS)) == 1 and not other.errors, (gone, other.errors)
        save('breed-restored-adopted-deleted', question=asked_breed, afterDelete=gone)

        # 9. Phone sizes, with touch.
        phone = {}
        for name, size in [('portrait', (390, 844)), ('landscape', (844, 390))]:
            other.close()
            page.set_viewport_size({'width': size[0], 'height': size[1]})
            page.wait_for_timeout(800)
            other.open(tap=True)
            visible = panel.locator('[data-local-files-list]').evaluate(
                "(list) => list.closest('[role=dialog] > .nd-scroll').getBoundingClientRect().bottom - list.getBoundingClientRect().top"
            )
            assert visible >= 44, (name, visible)
            other.folder('songz', tap=True)
            other.row('Rainy Day.wav').tap()
            page.wait_for_timeout(600)
            layout = page.evaluate(LAYOUT)
            phone[name] = layout
            page.screenshot(path=str(out / f'phone-{name}.png'))
            d = layout['dialog']
            assert d['left'] >= -0.5 and d['top'] >= -0.5 and d['right'] <= size[0] + 0.5 and d['bottom'] <= size[1] + 0.5, layout
            assert not layout['overflowX'] and layout['close']['width'] >= 43.5 and layout['close']['height'] >= 43.5, layout
            small = [b for b in layout['buttons'] if b['height'] < 43.5 or b['width'] < 43.5]
            assert not small, small
            assert panel.locator('[role=dialog] > .nd-scroll').evaluate(
                "(body) => getComputedStyle(body.lastElementChild).position !== 'sticky'"
            ), 'storage information must scroll away so it does not cover files'
            footer = page.evaluate(FOOTER)
            assert not footer['disabled'] and footer['reload']['height'] >= 43.5 and footer['reload']['width'] >= 43.5, ('Reload game, 44 pixels', footer)
            # Reload game by touch: the window opens again on Music with the same row chosen.
            before_reload = page.evaluate(REOPENED)
            other.restart(tap=True, scroll=before_reload['list'])
            assert (other.reopened['folder'], other.reopened['row'], other.reopened['results']) == ('songz', 'Rainy Day.wav', before_reload['results']) and abs(other.reopened['list'] - before_reload['list']) <= 1, (other.reopened, before_reload)
            phone[name + ' reopened'] = {'before': before_reload, 'after': other.reopened, 'footer': footer}
            other.open(tap=True)
            other.folder('songz', tap=True)
            other.row('Rainy Day.wav').tap()
            page.wait_for_timeout(600)
            assert other.row('Rainy Day.wav').get_attribute('aria-selected') == 'true'
            seen = page.evaluate("()=>{const l=document.querySelector('[data-browser-options=local-files] [data-local-files-list]'),r=l.querySelector('[aria-selected=true]').getBoundingClientRect(),h=l.querySelector('[data-local-files-header]').getBoundingClientRect(),b=l.getBoundingClientRect();return{top:r.top,bottom:r.bottom,from:h.bottom,to:b.bottom};}")
            assert seen['top'] >= seen['from'] - 1 and seen['bottom'] <= seen['to'] + 1, ('the chosen row is in view in its list', seen)
            panel.locator('[data-file-toggle=actions]').tap()
            assert other.button('Delete').is_enabled()
            other.button('Rename').tap()
            page.wait_for_timeout(500)
            field = page.evaluate("()=>{const i=document.querySelector('[data-browser-options=local-files] [data-local-files-rename] input'),b=i.getBoundingClientRect();return{height:b.height,left:b.left,right:b.right,top:b.top,bottom:b.bottom,shown:i.offsetParent!==null,focused:document.activeElement===i};}")
            assert field['shown'] and field['focused'] and field['height'] >= 43.5 and field['left'] >= 0 and field['right'] <= size[0] and field['top'] >= 0 and field['bottom'] <= size[1], ('the rename box is in view without scrolling', field)
            page.screenshot(path=str(out / f'phone-{name}-rename.png'))
            other.button('Cancel').tap()
            # One window size whichever folder is shown, every row one line (44 pixels here), also while a skin is ticked.
            page.wait_for_timeout(300)
            sizes, heights = {}, {}
            for key in ['skinz', 'songz', 'catz', 'dogz', 'pigz', 'bunnyz', 'palettes', 'textures', 'toyz', 'clothes', 'area']:
                (other.folder if key in ('palettes', 'textures') else other.base)(key, tap=True)
                page.wait_for_timeout(250)
                sizes[key], seen = other.geometry(), other.lines()
                heights[key] = seen['heights']
                assert len(seen['heights']) <= 1 and not seen['wrapped'] and all(43.5 <= h <= 45 for h in seen['heights']), (name, key, seen)
            assert len({json.dumps(v, sort_keys=True) for v in sizes.values()}) == 1, (name, sizes)
            wanted = 'Default.bmp' if name == 'portrait' else 'Sunset.bmp'
            said = other.wear(wanted, 'box', tap=True)
            page.wait_for_timeout(300)
            assert f'The Case now wears {wanted}.' in said and other.ticked() == [wanted] and other.geometry() == sizes['skinz'], (name, said, other.ticked(), other.geometry())
            page.screenshot(path=str(out / f'phone-{name}-skinz.png'))
            phone[name + ' sizes'] = {'window': sizes['skinz'], 'rowHeights': heights}
        other.close()
        page.set_viewport_size({'width': 1200, 'height': 900})
        save('phone', layout=phone)

        # Moving a breed in the Explorer must keep its sound choice and native filename.
        clips = out / 'Clips'
        clips.mkdir(exist_ok=True)
        (clips / 'call.wav').write_bytes(tiny_wav(1))
        other.open()
        other.folder('sounds')
        with page.expect_file_chooser() as prompt:
            other.button('Import Sound Folder...').click()
        prompt.value.set_files(clips.resolve())
        panel.locator('[data-local-files-row="Clips.pzsound"]').wait_for()
        other.settle()
        assert other.upload([fixtures / 'Greeny.cat'])['Hexcat.cat']['kind'] == 'added'
        other.folder('catz')
        breed = panel.locator('[data-local-files-row="Hexcat.cat"]')
        choice = panel.locator('[data-sound-folder=breeds]')
        breed.click()
        choice.select_option('Clips.pzsound')
        other.settle()
        panel.locator('[data-local-files-folder=catz]').focus()
        page.keyboard.press('Control+Shift+n')
        panel.locator('[data-local-files-rename] input').fill('Favorites')
        page.keyboard.press('Enter')
        favorites = panel.locator('[data-local-files-row="Favorites"]')
        breed.drag_to(favorites)
        breed.wait_for(state='detached')
        other.close()
        other.open()
        other.folder('catz')
        assert breed.count() == 0
        favorites.dblclick()
        breed.click()
        assert choice.input_value() == 'Clips.pzsound'
        other.close()
        save('breed-sound-folder')
        close_game(page, other.poll)
        assert not other.errors, other.errors
        result['status'] = 'passed'
        save('accepted')
    except BaseException as failure:
        result['status'] = 'failed'
        save('failed', error=repr(failure)[:4000])
        for game in (g, other):
            if game is not None:
                try:
                    game.page.screenshot(path=str(out / f'failure-{game.name}.png'))
                except Exception:
                    pass
        raise
    finally:
        for game in (g, other):
            if game is not None:
                game.end()


# A song kept while the deployment allowed more: put through the store with its default bounds, in the form the store
# keeps (a 44-byte header, then plain 16-bit stereo PCM). Answers the stored rows.
SEED = r"""async({name,seconds})=>{const m=await import('/petz/browser-local-files-store.js'),rate=44100,frames=Math.round(rate*seconds),size=frames*4,b=new Uint8Array(44+size),d=new DataView(b.buffer),text=(at,s)=>{for(let i=0;i<4;i++)b[at+i]=s.charCodeAt(i);};
text(0,'RIFF');d.setUint32(4,36+size,true);text(8,'WAVE');text(12,'fmt ');d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,2,true);d.setUint32(24,rate,true);d.setUint32(28,rate*4,true);d.setUint16(32,4,true);d.setUint16(34,16,true);text(36,'data');d.setUint32(40,size,true);
for(let i=0;i<frames;i++){const v=Math.round(Math.sin(2*Math.PI*220*i/rate)*9830);d.setInt16(44+i*4,v,true);d.setInt16(46+i*4,v,true);}
const s=await m.openBrowserLocalFilesStore(),now=Math.trunc(Date.now()/1000);try{await s.put({folder:'songz',name,bytes:b,stat:{mtime:now,ctime:now}});const rows=await s.list();m.setBrowserLocalFilesActive(localStorage,rows.length);return rows.map(r=>[r.name,r.size]);}finally{s.close();}}"""


def tiny_wav(n):
    """A 0.05-second 8-bit mono tone of its own pitch, in the form the store keeps."""
    samples = bytes(128 + round(60 * math.sin(2 * math.pi * (300 + 20 * n) * i / 22050)) for i in range(1100))
    return b'RIFF' + struct.pack('<I', 36 + len(samples)) + b'WAVEfmt ' + struct.pack('<IHHIIHH', 16, 1, 1, 22050, 22050, 1, 8) + b'data' + struct.pack('<I', len(samples)) + samples


def run_small_limits(browser, origin, runtime, out, fixtures):
    """--small-limits: the server keeps 16 MB and 16 files (see the module's description)."""
    result = {'runtime': runtime, 'limits': SMALL_LIMITS, 'status': 'running', 'stages': []}

    def save(stage, **values):
        result['stages'].append({'stage': stage, **values})
        (out / 'evidence.json').write_text(json.dumps(result, indent=1, default=str), encoding='utf-8')
        print(json.dumps({'stage': stage, 'runtime': runtime}), flush=True)

    usage = lambda game: game.panel.locator('[data-local-files-usage]').inner_text()
    g = other = None
    try:
        g = Game(browser, origin, runtime, out, 'first')
        page = g.page
        g.open()
        assert usage(g).startswith('Yours: 0 files, 0.0 MB of the 16 MB you can keep here.'), usage(g)
        g.close()

        # 1. A 20 MB song kept under a larger total: the next game has it, and the window shows it against the 16 MB.
        seeded = page.evaluate(SEED, {'name': 'Long Song.wav', 'seconds': 119})
        size = seeded[0][1]
        assert seeded == [['Long Song.wav', size]] and size > 20 * 1048576, seeded
        g.restart(click=False)
        mounted = g.file(SONGZ + 'Long Song.wav')
        assert mounted and mounted['size'] == size, mounted
        g.open()
        g.folder('songz')
        row = next(r for r in g.rows() if r['name'] == 'Long Song.wav')
        over = usage(g)
        assert (row['status'], row['failed'], row['waiting']) == ('own', None, 'false'), row
        assert over.startswith(f'Yours: 1 file, {size / 1048576:.1f} MB of the 16 MB you can keep here.'), over
        page.screenshot(path=str(out / 'small-over.png'))

        # 2. Nothing is added while the files take more than the total.
        refused = g.upload([fixtures / 'Sunset.bmp'])['Sunset.bmp']
        assert (refused['kind'], refused['code']) == ('refused', 'store-over'), refused
        assert 'Your files take more than the 16 MB you can keep here. They all still work, but nothing more can be added until you delete some.' in refused['text'], refused
        assert [n for _, n, _, _ in g.store()] == ['Long Song.wav']
        page.screenshot(path=str(out / 'small-refused.png'))
        save('over-the-total', stored=seeded, mounted=mounted, usage=over, refused=refused['text'])
        g.close()

        # 3. File > Back Up... carries the song: the backup is not bounded by the total.
        page.get_by_role('menubar').get_by_role('menuitem', name='File', exact=True).click()
        page.locator('[data-port-command="backup"]').click()
        transfer = page.locator('[data-player-transfer="backup"]')
        transfer.wait_for(state='visible')
        made, _ = press_download(page, transfer, timeout=180000)
        archive_bytes = Path(made.path()).read_bytes()
        transfer.get_by_role('button', name='Close', exact=True).click()
        with zipfile.ZipFile(io.BytesIO(archive_bytes)) as archive:
            assert len(archive.read('Local Files/Songz/Long Song.wav')) == size

        # 4. Deleted, the files are under the total; a file larger than the whole total is still refused.
        g.open()
        g.folder('songz')
        g.row('Long Song.wav').click()
        page.keyboard.press('Delete')
        g.button('Delete').last.click()
        g.settle()
        assert 'Long Song.wav was deleted' in g.status() and usage(g).startswith('Yours: 0 files, 0.0 MB of the 16 MB'), (g.status(), usage(g))
        big = g.upload([fixtures / 'Long Song.wav'])['Long Song.wav']
        assert (big['kind'], big['code']) == ('refused', 'too-large') and big['text'].endswith('It is larger than 16 MB.'), big

        # 5. Sixteen files fit; the seventeenth is refused.
        tiny = []
        for n in range(16):
            tiny.append(fixtures / f'Tiny {n:02}.wav')
            tiny[-1].write_bytes(tiny_wav(n))
        added = g.upload([fixtures / 'Sunset.bmp'] + tiny[:15])
        assert len(added) == 16 and all(r['kind'] == 'added' for r in added.values()), added
        last = g.upload([tiny[15]])['Tiny 15.wav']
        assert (last['kind'], last['code']) == ('refused', 'store-count') and last['text'].endswith('You already have 16 files. Delete one first.'), last
        full = usage(g)
        assert full.startswith(f'Yours: 16 files, {sum(s for _, _, s, _ in g.store()) / 1048576:.1f} MB of the 16 MB'), full
        page.screenshot(path=str(out / 'small-count.png'))
        save('under-the-total', deleted=True, tooLarge=big['text'], seventeenth=last['text'], usage=full)
        g.close()
        close_game(page, g.poll)

        # 5b. With the game closed, the page's own File menu opens Local Files: the store alone, said so, and a file can
        # be deleted (a player whose files keep the game from starting needs no game for that).
        g.open()
        idle = usage(g)
        assert idle.startswith('Yours: 16 files,') and 'The game is not running: your changes are used when it starts.' in idle, idle
        assert g.panel.locator('[data-local-files-reload-reason]').inner_text() == 'The game is not running.' and g.button('Reload game').is_disabled()
        g.folder('songz')
        g.row('Tiny 00.wav').click()
        page.keyboard.press('Delete')
        g.button('Delete').last.click()
        g.settle()
        assert 'Tiny 00.wav was deleted' in g.status() and len(g.store()) == 15 and usage(g).startswith('Yours: 15 files,'), (g.status(), usage(g))
        page.screenshot(path=str(out / 'small-no-game.png'))
        save('without-a-game', usage=idle)
        g.close()
        assert not g.errors, g.errors
        g.end()
        g = None

        # 6. A fresh profile under the same deployment refuses the backup made while over the total, and stores nothing.
        other = Game(browser, origin, runtime, out, 'second')
        page = other.page
        page.get_by_role('menubar').get_by_role('menuitem', name='File', exact=True).click()
        page.locator('[data-port-command="restore"]').click()
        transfer = page.locator('[data-player-transfer="restore"]')
        transfer.wait_for(state='visible')
        transfer.locator('input[type=file]').set_input_files({'name': 'backup.zip', 'mimeType': 'application/zip', 'buffer': archive_bytes})
        transfer.get_by_role('button', name='Restore and reload', exact=True).click()
        page.wait_for_function("()=>{const d=document.querySelector('[data-player-transfer=restore]');return !!d&&d.open&&d.textContent.includes('this game keeps');}", timeout=120000)
        reason, notice = transfer.inner_text(), other.notice()
        why = f'Its local files take {size / 1048576:.1f} MB together, and this game keeps at most 16 MB of them.'
        assert why in reason and notice == f'This backup could not be restored: {why} Stored pets, playscenes and photos were not replaced.', (reason, notice)
        assert other.store() == [] and other.flag() is None and page.evaluate("()=>entryModule.applicationSession.snapshot().phase") == 'playing'
        page.screenshot(path=str(out / 'small-restore-refused.png'))
        transfer.get_by_role('button', name='Close', exact=True).click()
        save('backup-refused', reason=reason, notice=notice)
        close_game(page, other.poll)
        assert not other.errors, other.errors
        result['status'] = 'passed'
        save('accepted')
    except BaseException as failure:
        result['status'] = 'failed'
        save('failed', error=repr(failure)[:4000])
        for game in (g, other):
            if game is not None:
                try:
                    game.page.screenshot(path=str(out / f'failure-{game.name}.png'))
                except Exception:
                    pass
        raise
    finally:
        for game in (g, other):
            if game is not None:
                game.end()


SMALL_LIMITS = {'localFilesMaxMb': 16, 'localFilesMaxFiles': 16}


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--runtime', choices=['main', 'worker'], default='worker')
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--small-limits', action='store_true', help='a server that keeps 16 MB and 16 files; runs only that check')
    args = parser.parse_args()
    out = (ROOT / args.out).resolve()
    out.mkdir(parents=True, exist_ok=False)
    fixtures = out / 'fixtures'
    subprocess.run(['node', str(ROOT / 'tests' / 'petz' / 'local-files-fixture.mjs'), str(fixtures)], check=True, cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    served = []
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True, **(SMALL_LIMITS if args.small_limits else {})})

    class Handler(base):
        def log_message(self, *args):
            pass

        def do_GET(self):
            served.append(self.path)
            super().do_GET()

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True, args=['--disable-gpu'])
            try:
                if args.small_limits:
                    run_small_limits(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, out, fixtures)
                else:
                    run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, out, fixtures, served)
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
