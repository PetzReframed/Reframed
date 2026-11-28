"""Uploads kept in this browser (web/petz/browser-native-upload-storage.js) against real IndexedDB, in either runtime.

1. A fresh profile keeps a bitmap for C:\\Uploads and two .wav files for <root>\\Resource\\Playscene Editor (one of
   them named like a shipped sound) in the uploads store, as the page file picker's files are kept. Run: the bitmap
   and the new sound are in their folders with their exact bytes, and the shipped sound keeps its own bytes.
2. DeleteFileA of a kept upload removes it from the store too, so after a reload it is still gone (the original
   behaviour for a deleted file); the other upload is still there.
3. Back up (during play) downloads a ZIP whose Uploads/<name> and Playscene Editor/<name> members hold the exact
   bytes, listed in backup.json's uploads section. The notice names the uploads and the game settings the backup
   also holds (interface/backup-and-restore.md, Backing up and restoring).
4. A second fresh profile, before Run, restores that ZIP, asked once whether to replace its game settings (it keeps
   its own): the uploads store then holds both files with their exact bytes and file times.

The Editor's own flows (Load Bitmap kept across a reload, Add Sound Files kept across a reload) are in
tests/petz/check_browser_native_editor_media.py and tests/petz/check_browser_native_editor_sounds.py.

  .venv\\Scripts\\python.exe -m tests.petz.check_browser_native_uploads --runtime worker
"""
import argparse
import json
import math
import os
import struct
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_editor_save import session
from tests.petz.check_browser_player_backup import play, back_up, restore, archive, wait_status

GAME = Path(os.environ.get('PETZ_GAME_DIR', ''))
SOUNDS = 'C:\\Petz\\Resource\\Playscene Editor'


def bmp(width, height):
    row = (width * 3 + 3) & ~3
    pixels = b''.join(bytes((x * 7 & 255, y * 9 & 255, 128) * 1)[:3] for y in range(height) for x in range(width))
    body = b''.join(pixels[y * width * 3:(y + 1) * width * 3] + bytes(row - width * 3) for y in range(height))
    header = struct.pack('<IiiHHIIiiII', 40, width, height, 1, 24, 0, len(body), 2835, 2835, 0, 0)
    return b'BM' + struct.pack('<IHHI', 14 + 40 + len(body), 0, 0, 54) + header + body


def wav(n, rate=11025):
    data = bytes(int(128 + 90 * math.sin(i * 2 * math.pi * 440 / rate)) & 255 for i in range(n))
    fmt = struct.pack('<HHIIHH', 1, 1, rate, rate, 1, 8)
    body = b'WAVE' + b'fmt ' + struct.pack('<I', len(fmt)) + fmt + b'data' + struct.pack('<I', len(data)) + data
    return b'RIFF' + struct.pack('<I', len(body)) + body


FILES = {('Uploads', 'kept.bmp'): bmp(20, 10), ('Uploads', 'gone.bmp'): bmp(8, 8), ('Playscene Editor', 'tone.wav'): wav(900),
         ('Playscene Editor', 'Bird1.wav'): wav(300)}
KEEP = r"""async rows=>{const m=await import('/petz/browser-native-upload-storage.js'),s=await m.openBrowserNativeUploadStorage();try{for(const [folder,name,bytes,ctime,mtime]of rows)await s.commit({folder,name,bytes:Uint8Array.from(bytes),stat:{ctime,mtime},expectedId:null});return(await s.loadFiles()).length;}finally{s.close();}}"""
LIST = r"""async()=>{const m=await import('/petz/browser-native-upload-storage.js'),s=await m.openBrowserNativeUploadStorage();try{return(await s.loadFiles()).map(f=>({folder:f.folder,name:f.name,path:f.path,stat:f.stat,bytes:Array.from(f.bytes)}));}finally{s.close();}}"""
BYTES = r"""(R,C,G,path)=>{const b=R.owners.filesystem.fileBytes(path);return b?Array.from(b):null;}"""
DELETE = r"""(R,C,G,path)=>R.owners.world.deleteFileA(Uint8Array.from(path+'\0',c=>c.charCodeAt(0)))"""
SETTLED = r"""async(R)=>{await new Promise(r=>setTimeout(r,500));return true;}"""


def path(folder, name):
    return ('C:\\Uploads' if folder == 'Uploads' else SOUNDS) + '\\' + name


def run(browser, origin, idle_origin, runtime):
    out = {'runtime': runtime}
    context = browser.new_context(viewport={'width': 1200, 'height': 900}, accept_downloads=True)
    try:
        page, errors, poll = session(context)
        page.goto(origin + '/petz/browser-native-upload-storage.js')
        out['kept'] = page.evaluate(KEEP, [[f, n, list(b), 100 + i, 200 + i] for i, ((f, n), b) in enumerate(FILES.items())])
        assert out['kept'] == 4, out
        play(page, poll, runtime, origin)
        shipped = (GAME / 'Resource' / 'Playscene Editor' / 'Bird1.wav').read_bytes()
        out['mounted'] = {f'{f}/{n}': bytes(native(page, BYTES, path(f, n)) or b'') == (shipped if n == 'Bird1.wav' else b) for (f, n), b in FILES.items()}
        assert all(out['mounted'].values()), out
        # DeleteFileA of a kept upload: the store forgets it too.
        assert native(page, DELETE, path('Uploads', 'gone.bmp')) == 1 and native(page, BYTES, path('Uploads', 'gone.bmp')) is None
        native(page, SETTLED)
        name, data = back_up(page); out['backupStatus'] = wait_status(page, 'Backed up')
        assert out['backupStatus'].startswith('Backed up 0 pets, 0 playscenes, 0 photos, 3 uploaded files and game settings, room contents and Case toys.'), out
        manifest, members = archive(data)
        out['members'] = sorted(k for k in members if k != 'backup.json')
        assert out['members'] == ['Playscene Editor/Bird1.wav', 'Playscene Editor/tone.wav', 'Settings/storage.json', 'Uploads/kept.bmp'], out
        assert members['Uploads/kept.bmp'] == FILES[('Uploads', 'kept.bmp')] and members['Playscene Editor/tone.wav'] == FILES[('Playscene Editor', 'tone.wav')], out
        assert sorted(e['path'] for e in manifest['uploads']) == ['Resource\\Playscene Editor\\Bird1.wav', 'Resource\\Playscene Editor\\tone.wav', 'Uploads\\kept.bmp'], manifest
        # Reload: the kept bitmap and sound return; the deleted one stays gone.
        page.close(); page, errors, poll = session(context); play(page, poll, runtime, origin)
        out['reloaded'] = {p: native(page, BYTES, p) is not None for p in (path('Uploads', 'kept.bmp'), path('Uploads', 'gone.bmp'), path('Playscene Editor', 'tone.wav'))}
        assert list(out['reloaded'].values()) == [True, False, True] and not errors, (out, errors)
    finally:
        context.close()
    # A second fresh profile restores the ZIP before Run.
    context = browser.new_context(viewport={'width': 1200, 'height': 900}, accept_downloads=True)
    try:
        page, errors, poll = session(context)
        page.goto(idle_origin + ('/petz/?runtime=main' if runtime == 'main' else '/petz/')); page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        page.get_by_role('button', name='Run', exact=True).wait_for()
        asked = []; page.on('dialog', lambda d: (asked.append([d.type, d.message]), d.dismiss()))
        restore(page, data); out['restoreReloaded'] = page.evaluate("entryModule.applicationSession.snapshot().phase") == 'idle'
        assert out['restoreReloaded'] and len(asked) == 1 and asked[0][0] == 'confirm', (out, asked)
        page.goto(idle_origin + '/petz/browser-native-upload-storage.js'); rows = page.evaluate(LIST)
        out['restored'] = sorted((r['folder'], r['name'], r['stat']['ctime'], r['stat']['mtime']) for r in rows)
        assert out['restored'] == [('Playscene Editor', 'Bird1.wav', 103, 203), ('Playscene Editor', 'tone.wav', 102, 202), ('Uploads', 'kept.bmp', 100, 200)], out
        assert all(bytes(r['bytes']) == FILES[(r['folder'], r['name'])] for r in rows) and not errors, (out, errors)
    finally:
        context.close()
    return out


def main():
    if not os.environ.get('PETZ_GAME_DIR'):
        raise SystemExit('Set PETZ_GAME_DIR to the original Petz 5 folder.')
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    args = parser.parse_args()
    assets = load_project_assets(); servers = []
    for skip in (True, False):
        base = handler_for(assets, runtime_config={'hidden': [], 'disabled': [], 'skipPregame': skip})

        class Handler(base):
            def log_message(self, *args):
                pass
        server = PetzHTTPServer(('127.0.0.1', 0), Handler); threading.Thread(target=server.serve_forever, daemon=True).start(); servers.append(server)
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                origins = [f'http://127.0.0.1:{s.server_port}' for s in servers]
                print(json.dumps({'stage': 'uploads-accepted', 'result': run(browser, origins[0], origins[1], args.runtime)}), flush=True)
            finally:
                browser.close()
    finally:
        for s in servers:
            s.shutdown(); s.server_close()


if __name__ == '__main__':
    main()
