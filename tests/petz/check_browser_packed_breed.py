"""Private acceptance for the opt-in local breed adapter on a prepared, running deployment."""
import argparse
import hashlib
import io
import json
import shutil
import subprocess
import tempfile
from pathlib import Path
from typing import NamedTuple
from urllib.parse import urlsplit
from urllib.request import urlopen
from zipfile import ZIP_STORED, ZipFile, ZipInfo

from tests.petz.built_pets import names

ROOT = Path(__file__).resolve().parents[2]
NOTICE = 'notices/ORIGINAL.txt'

class Breed(NamedTuple):
    source: str
    source_sha: str
    name: str
    folder: str
    number: int
    pet_role: str

    @property
    def pet(self):
        """The name of the pet adopted from the breed: its role's (tests/petz/test-pets.js ADOPTION_NAMES)."""
        return names()[self.pet_role]

    @property
    def file(self):
        return self.name + Path(self.source).suffix

    @property
    def native_path(self):
        return rf'\Resource\{self.folder}\{self.file}'

    @property
    def pack_id(self):
        return 'fixture.' + self.name.lower()


CAT = Breed('Calico.cat', 'c7f1e52fb3a67a7388667b59614c87ebb804228fddd84609f7f8f4f09a763d30', 'Hexcat', 'Catz', 21001, 'adopted')
DOG = Breed('Poodle.dog', '64e12d29f447ba25ee199153a0070f09e15d91bb1616cb83aaf66253583e5727', 'Dexdog', 'Dogz', 21002, 'adopted')


def package(breed, spec=CAT):
    member = 'assets/breeds/' + spec.file
    notice = b'Private test fixture derived from the local Petz 5 installation. Do not distribute.\n'
    rows = [dict(path=path, type=kind, bytes=len(data), sha256=hashlib.sha256(data).hexdigest())
            for path, kind, data in ((member, 'breeds', breed), (NOTICE, 'notice', notice))]
    rows[0]['target'] = spec.pack_id + ':' + spec.name.lower()
    manifest = dict(manifestVersion=1, id=spec.pack_id, version='1.0.0', name={'en': 'Private ' + spec.name},
                    description={'en': 'Local original-compatible adoption fixture.'}, authors=[{'name': 'Fixture'}],
                    license='LicenseRef-PrivateFixture', notices=[NOTICE], categories=['breeds'],
                    compatibility=dict(engine='*', assetApi=1, capabilities=[]), dependencies=[], conflicts=[],
                    overrides=[], files=rows)
    buffer = io.BytesIO()
    with ZipFile(buffer, 'w', ZIP_STORED) as archive:
        for path, data in [('manifest.json', (json.dumps(manifest, sort_keys=True, separators=(',', ':'))+'\n').encode()),
                           (member, breed), (NOTICE, notice)]:
            archive.writestr(ZipInfo(path), data)
    return buffer.getvalue()


def check_player_backup(data, packed, pet, spec=CAT, engine_commit=None):
    with ZipFile(io.BytesIO(data)) as archive:
        manifest = json.loads(archive.read('backup.json'))
        assert [row['path'] for row in manifest['pets']] == ['Adopted Petz\\' + pet + '.pet']
        saved = archive.read('Pets/' + pet + '.pet')
        assert hashlib.sha256(saved).hexdigest() == manifest['pets'][0]['id']
        assert saved[0x202:0x306].split(b'\x00', 1)[0] == spec.native_path.encode('ascii')
        lock_bytes = archive.read('Mods/lock.json')
        assert manifest['mods']['id'] == hashlib.sha256(lock_bytes).hexdigest()
        lock = json.loads(lock_bytes)
        if engine_commit is not None:
            assert lock['engineVersion'] == 'git-' + engine_commit, lock['engineVersion']
        key = spec.pack_id + '@1.0.0'
        assert lock['order'] == [key] and len(lock['packs']) == 1
        row = lock['packs'][0]
        assert (row['key'], row['source'], row['packageSha256'], row['packageBytes']) == (
            key, 'local', hashlib.sha256(packed).hexdigest(), len(packed))
        assert all(not n.lower().endswith(('.cat', '.dog', '.petzmod')) for n in archive.namelist())
        return 'settings' in manifest


def fulfill_closed_breed_intake(route):
    response = route.fetch()
    body = response.json()
    assert body['mods']['allowBreedPacks'] is True
    body['mods']['allowBreedPacks'] = False
    # Let Playwright calculate the length and encoding of this replacement JSON.
    route.fulfill(status=response.status, content_type='application/json', json=body)


def run(args):
    from playwright.sync_api import sync_playwright
    from deploy.check_browser import request_close
    from tests.petz.check_browser_custom_breeds import Game, PETS, SLOTS, STORED_PETS, native
    from tests.petz.check_browser_player_backup import back_up, file_panel
    from tests.petz.packed_breed_scene import check_named_scene

    origin = urlsplit(args.url)
    if origin.scheme != 'http' or origin.hostname not in {'127.0.0.1','::1','localhost'} or origin.username or origin.password or origin.path not in {'','/'} or origin.query or origin.fragment:
        raise ValueError('The private acceptance requires a loopback runtime origin')
    with urlopen(args.url.rstrip('/')+'/api/runtime-config',timeout=10) as response:
        config = json.load(response)
    assert all(config.get('mods',{}).get(option) is True for option in ('enabled','localImport','allowBreedPacks')), 'Local breed-pack admission is disabled'
    spec = DOG if args.poodle else CAT
    path = spec.native_path
    with tempfile.TemporaryDirectory(prefix='petz-private-breed-') as tmp, sync_playwright() as playwright:
        temp = Path(tmp)
        original = (args.poodle or args.calico).resolve(strict=True)
        if original.name.lower() != spec.source.lower() or hashlib.sha256(original.read_bytes()).hexdigest() != spec.source_sha:
            raise ValueError('Expected the original ' + spec.source)
        subprocess.run([args.node, ROOT/'tests/petz/custom-breed-fixture.mjs', original, temp/spec.file,
                        spec.name, str(spec.number), *(['145'] if spec == CAT else [])], check=True, timeout=45)
        breed = (temp/spec.file).read_bytes()
        digest = hashlib.sha256(breed).hexdigest()
        packed = package(breed, spec)

        def context(profile='profile'):
            return playwright.chromium.launch_persistent_context(temp/profile, headless=True,
                channel=None if args.browser == 'chromium' else args.browser,
                viewport={'width':1200,'height':900}, locale='en-US')

        def check_mount(page):
            seen = native(page, """async(R,C,G,path)=>{const b=R.owners.filesystem.fileBytes(path);
              return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');}""",
                          'C:/Petz' + path.replace('\\', '/'))
            assert seen == digest, (seen, digest)
            assert not page.evaluate("()=>localStorage.getItem('petz-custom-breeds.active')")

        def check_pet(game):
            pets = native(game.page, PETS)
            assert pets['rows'] == 1 and any(p and (p['name'],p['breed'],p['id'],p['path']) == (spec.pet,spec.name,spec.number,path)
                                               for p in pets['caseSlots'] or []), pets
            game.poll("async()=>("+STORED_PETS+")().then(rows=>rows.length===1)", timeout=45)
            saved = game.page.evaluate(STORED_PETS)
            assert [(p['name'],p['breed'],p['path']) for p in saved] == [(spec.pet+'.pet',spec.name,path)], saved

        def install(game):
            page = game.page
            assert not page.evaluate(STORED_PETS), 'Expected a fresh browser profile'
            page.get_by_role('menubar').get_by_role('menuitem',name='Options',exact=True).click()
            page.get_by_role('menuitem',name='Mods...',exact=True).click()
            panel = page.locator('[data-browser-options=mods]')
            panel.get_by_role('tab',name='Installed',exact=True).click()
            panel.locator('input[type=file]').set_input_files(dict(name=spec.name+'.petzmod',mimeType='application/octet-stream',buffer=packed))
            game.poll("()=>document.querySelector('[data-mods-status]')?.textContent.includes('imported and enabled')",timeout=90)
            panel.get_by_role('button',name='Restart Now',exact=True).click()
            yes = page.get_by_role('alertdialog').get_by_role('button',name='Yes',exact=True)
            with page.expect_navigation(timeout=180000):
                yes.click(timeout=60000)
            game.ready()
            check_mount(page)

        with context() as first:
            game = Game(first, args.url.rstrip('/'), args.runtime, temp)
            page = game.start()
            install(game)
            slot, rows, seen = game.pick(spec.name,'pack-offer.png',spec == CAT)
            assert [label for _,label in rows].count(spec.name) == 1
            assert seen['changed'] > 0, seen
            if spec == CAT:
                assert seen['ramp'] > 800, seen
            assert native(page,SLOTS)[slot] == dict(breed=spec.name,id=spec.number,path=path)
            assert game.adopt(spec.name, spec.pet)['pledge']
            check_pet(game)
            request_close(page)
            page.wait_for_function("""()=>entryModule.applicationSession.snapshot().phase==='closed'||
                [...document.querySelectorAll('[role=alertdialog] button')].some(b=>b.offsetWidth&&b.textContent.trim()==='Yes')""",timeout=60000)
            if page.evaluate("()=>entryModule.applicationSession.snapshot().phase!=='closed'"):
                page.get_by_role('alertdialog').get_by_role('button',name='Yes',exact=True).click(timeout=30000)
            page.wait_for_function("()=>entryModule.applicationSession.snapshot().phase==='closed'", timeout=60000)

        with context() as second:
            # Same origin, on-disk profile and packaged engine. Vary only the
            # deployment's intake preference for this cold boot of the saved pet.
            policy_reads = []
            def close_intake(route):
                fulfill_closed_breed_intake(route)
                policy_reads.append(True)
            second.route('**/api/runtime-config', close_intake)
            game = Game(second, args.url.rstrip('/'), args.runtime, temp)
            page = game.start()
            assert policy_reads, 'Cold start did not read the changed deployment preference'
            game.ticks(40)
            check_mount(page)
            check_pet(game)
            check_named_scene(game, spec)
            _, backup = back_up(page)
            with_settings = check_player_backup(backup, packed, spec.pet, spec, args.engine_commit)

        with context('restore-profile') as fresh:
            game = Game(fresh, args.url.rstrip('/'), args.runtime, temp)
            page = game.start()
            install(game)
            assert not page.evaluate(STORED_PETS)
            panel = file_panel(page, 'restore')
            panel.locator('input[type=file]').set_input_files(dict(name='player.zip', mimeType='application/zip', buffer=backup))
            dialogs = []
            def answer(dialog):
                dialogs.append((dialog.type, dialog.message))
                dialog.accept()
            page.on('dialog', answer)
            panel.get_by_role('button', name='Restore and reload', exact=True).click()
            yes = page.get_by_role('alertdialog').get_by_role('button', name='Yes', exact=True)
            yes.wait_for(timeout=90000)
            english = json.loads((ROOT/'web/content/ui-en.json').read_text(encoding='utf-8'))
            assert dialogs == ([('confirm', english['restore.settingsConfirm'])] if with_settings else []), dialogs
            with page.expect_navigation(wait_until='domcontentloaded', timeout=180000):
                yes.click()
            game.ready()
            check_mount(page)
            check_pet(game)
            check_named_scene(game, spec)
        print(f'Verified {spec.name} adoption, cold reopen, and File > Back Up/Restore into a separate profile with the exact pack installed.')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--url', required=True)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument('--calico', type=Path)
    source.add_argument('--poodle', type=Path)
    parser.add_argument('--engine-commit', help='Expected source revision recorded by the packaged installer')
    parser.add_argument('--runtime', choices=['worker','main'], default='worker')
    parser.add_argument('--browser', choices=['chromium','msedge'], default='chromium')
    parser.add_argument('--node', default=shutil.which('node') or 'node')
    run(parser.parse_args())


if __name__ == '__main__':
    main()
