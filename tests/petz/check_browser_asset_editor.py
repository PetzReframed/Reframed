"""Exercise the desktop bundle with the game's browser workers in an empty profile.

Only the desktop host boundary is simulated. The normal Tools menu loads the
built editor, registers its tools and polls for requests. All game packets,
draft creation, drawing and the live Playpen use the running application.
"""
import argparse
import asyncio
import base64
import json
from pathlib import Path
import struct
import threading

from playwright.async_api import async_playwright

from server.petz.import_assets import load_project_assets
from server.shared.server import PetzHTTPServer, handler_for
from tests.petz.built_pets import names
from tests.petz.native_application_context import WORKER_SCRIPT


SAVED = """async () => {
    const {openBrowserNativePetStorage} = await import('/petz/browser-native-pet-storage.js');
    const store = await openBrowserNativePetStorage();
    try { return (await store.loadFiles()).length; } finally { store.close(); }
}"""


ROOM = """async () => {
    const {isNativeBreedVtable} = await import('/petz/native-breed-startup-values.js');
    const {world, manager} = self.nativeApplicationRuntime.owners;
    const area = world.global66a820, box = world.global66ab54;
    const text = b => String.fromCharCode(...b.subarray(0, b.indexOf(0)));
    const rows = world.getNativePetRegistry().descriptorRows().slice(0, world.global66aa04);
    const pets = [];
    for (const actor of manager.actors.slice(0, manager.actorCount)) {
        const sprite = actor?.execution;
        if (!sprite || !isNativeBreedVtable(sprite.field0) || sprite.field3b58?.fieldc !== area) continue;
        const row = rows.find(item => (item.field0 & 65535) === (sprite.field3694 & 65535));
        if (row) pets.push({name: text(row.field2), temporary: !!(sprite.field39a8 & 0x200), age: sprite.field3e44});
    }
    return {area: text(area.field32a), pets, roster: rows.length, hasCase: !!box, caseHere: box?.execution?.field3b58?.fieldc === area};
}"""


async def check_planting(page, primary, client, call, template, out):
    # Count the packet, its refill and any loose plants, including nested actors
    # that must leave the game when the trial ends.
    async def seeds():
        return await primary.evaluate("""async template => {
            const {nativeFamilyRoomToyKind} = await import('/petz/native-family-room-toy-construction.js');
            const {world, manager, heap} = self.nativeApplicationRuntime.owners;
            const {left, top, right, bottom} = world.getShlGlobals().field2ac;
            const rows = [];
            for (const actor of manager.actors.slice(0, manager.actorCount)) {
                const s = actor?.execution;
                if (s?.field0?.module?.container !== template) continue;
                const seed = nativeFamilyRoomToyKind(s.field0) === 'seed';
                const loose = seed && !!s.field3b64 && heap.token(s.field3b64) === heap.token(world.global66a820);
                const held = !!s.field3c38 && heap.token(s.field3c38) === heap.token(world.global66a338);
                // Shorten only the wait before the first normal rooting update.
                if (loose && !held && s.flag3c68 && s.field3c84 > 1) s.field3c84 = 1;
                // The packet assigns its opening as the grab rectangle of the seed inside.
                const inside = seed && !loose && !held;
                const x = inside ? (s.field3bb0+s.field3bb8)/2 : (s.field140+s.field148)/2;
                const y = inside ? (s.field3bb4+s.field3bbc)/2 : (s.field144+s.field14c)/2;
                rows.push({token: heap.token(actor), seed, loose, held, live: seed && !!s.flag3c70,
                    x: (x-left)/(right-left), y: (y-top)/(bottom-top)});
            }
            return rows;
        }""", template)

    before = await seeds()
    original = await call('inspect_asset', kind='toy', templateId=template)
    color = original['sprites'][0]['colors'][0]
    packet = await call('edit_asset', kind='toy', templateId=template,
                        colors=[{'from': color, 'to': 86 if color == 85 else 85}])
    # A roaming pet can cover the packet and intercept the press even when
    # the packet is stationary. Exercise the real pointer in a toy-only trial.
    trial = await call('pen_run', assetId=packet['assetId'], picture=(640, 400), label='seed-packet')
    assert trial == {'ready': True, 'toy': packet['assetId']}
    assert not (await primary.evaluate(ROOM))['pets']

    async def advance(ticks):
        tick = await primary.evaluate('self.nativeApplicationRuntime.currentTick()')
        await page.wait_for_function("t=>entryModule.applicationSession.snapshot().application.tick >= t", arg=tick+ticks)

    # Wait for the packet to settle. Track the extracted seed through planting
    # so its replacement in the packet cannot satisfy any of the checks.
    async with asyncio.timeout(15):
        seed = None
        while True:
            rows = await seeds()
            if seed in rows:
                break
            seed = next((row for row in rows if row['seed'] and row not in before), None)
            await advance(2)

    def at_corner(row):
        return row['token'] == seed['token'] and row['x'] < .25 and row['y'] < .25

    rect = await client.bounding_box()
    await page.mouse.move(rect['x'] + seed['x'] * rect['width'], rect['y'] + seed['y'] * rect['height'])
    await advance(2)
    await page.mouse.down()
    async with asyncio.timeout(5):
        while True:
            rows = await seeds()
            if any(row['held'] for row in rows):
                break
            await asyncio.sleep(.05)
    assert any(s['token'] == seed['token'] and s['held'] and s['loose'] for s in rows), {'seed pickup': rows}
    assert any(s['seed'] and not s['loose'] and s['token'] != seed['token'] for s in rows), {'refill': rows}
    await page.mouse.move(rect['x'] + 45, rect['y'] + 45, steps=12)
    async with asyncio.timeout(5):
        while not any(at_corner(s) and s['held'] for s in await seeds()):
            await asyncio.sleep(.05)
    await page.mouse.up()
    async with asyncio.timeout(10):
        while not any(at_corner(s) and s['loose'] and s['live'] for s in await seeds()):
            await asyncio.sleep(.1)
    if out:
        await page.screenshot(path=out / 'planting.png')
    await call('pen_end')
    after = await seeds()
    assert after == before, {'before': before, 'after': after}


async def wait_for_game(page, errors):
    await page.evaluate("async () => { window.entryModule = await import('/petz/app.js'); }")
    # A fresh desktop profile skips the intro by default. If Welcome is
    # enabled, follow the same Play controls as the packaged desktop smoke.
    async with asyncio.timeout(180):
        while True:
            state = await page.evaluate("""() => {
                const s = entryModule.applicationSession?.snapshot();
                const alert = document.querySelector('#bootstrap-status[role="alert"]');
                if (!s || s.error || alert) throw Error(s?.error?.message ?? alert?.textContent ?? 'No session');
                return {phase:s.phase,tick:s.application?.tick,loading:s.loading};
            }""")
            if errors or state['phase'] == 'failed':
                raise AssertionError((state, errors))
            if state['phase'] == 'playing' and (state['tick'] or 0) >= 20:
                return
            if state['phase'] == 'initializing':
                play = page.locator(':is([data-native-dialog-id="2006"],[data-native-dialog-id="2007"],'
                                    '[data-native-dialog-id="2000"]):visible '
                                    ':is([data-native-control-id="10002"],[data-native-control-id="10001"]):visible:enabled')
                if await play.count():
                    await play.first.click()
            await asyncio.sleep(0.2)


async def check_imported_items(page, manager, workers, errors, out):
    """Upload two copies with their own IDs but unchanged internal names."""
    from tools.petz.assets.pe import read_pe
    from tools.petz.assets.source import game_file
    items = [
        ('Toy Closet', 'Toyz/Auto-Rolling Ball.toy', 'Test Roller.toy', 14999),
        ('Clothes Closet', 'Clothes/Antlers.clo', 'Test Antlers.clo', 30001),
    ]
    uploads = []
    game_file().source.warm(['Resource/' + path for _, path, _, _ in items])
    for _, path, name, identifier in items:
        module = read_pe(game_file('Resource/' + path).read_bytes())
        record, = (e for e in module.entries if e.type == 10 and e.name == 1003)
        section = module.sections[module.resource_section]
        data = bytearray(module.data)
        struct.pack_into('<i', data, section.offset + record.rva - section.rva + 68, identifier)
        uploads.append({'name': name, 'mimeType': 'application/octet-stream', 'buffer': bytes(data)})
    async def catalog(worker):
        return await worker.evaluate("""async identifiers => {
            const {nativeLoadInfoRows} = await import('/petz/native-breed-load-info.js');
            const {world} = self.nativeApplicationRuntime.owners;
            const rows = nativeLoadInfoRows(world.global66a348);
            return Array.from({length:world.global66a34c}, (_, i) => rows[i].field0)
                .filter(id => identifiers.includes(id)).sort((a,b) => a-b);
        }""", [item[3] for item in items])

    worker = workers()[-1]
    assert await catalog(worker) == []
    await manager.locator('[data-local-files-folder=toyz]').click()
    await manager.locator('input[type=file]:not([webkitdirectory])').set_input_files(uploads)
    for _, path, name, _ in items:
        result = manager.locator(f'[data-local-files-results] [data-name="{name}"]')
        await result.wait_for(state='attached')
        assert await result.get_attribute('data-result') == 'added', await result.inner_text()
        assert await result.get_attribute('data-folder') == path.split('/')[0].lower()
        assert await result.get_attribute('data-ready') == 'true', await result.inner_text()
    assert await catalog(worker) == [item[3] for item in items]
    await manager.get_by_role('button', name='Close', exact=True).click()
    await manager.wait_for(state='detached')
    # Both closets are available together in the restored room set.
    await page.set_viewport_size({'width': 1280, 'height': 920})
    await page.add_init_script("if (self === top) localStorage.setItem('petz-port.room-set', 'restored')")
    await page.reload(wait_until='domcontentloaded', timeout=60000)
    await wait_for_game(page, errors)
    assert await page.evaluate("entryModule.applicationSession.snapshot().roomSet") == 'restored'
    worker = workers()[-1]

    async def go(room):
        # The worker knows the button rectangle in game coordinates.
        # The page owns the actual canvas offset, including the menu bar.
        current = await worker.evaluate(ROOM)
        if current['area'] == room:
            return
        point = await worker.evaluate("""adoption => {
            const {world, heap} = self.nativeApplicationRuntime.owners, shell = world.getShlGlobals();
            const b = adoption ? heap.bytes(world.global66aacc, 0x3c90, 16) : heap.bytes(world.global66ab54, 0x3ca4, 16);
            const d = new DataView(b.buffer, b.byteOffset, 16);
            const [l, t, r, btm] = [0, 4, 8, 12].map(i => d.getInt32(i, true));
            return [(l + r) / 2 + shell.field2bc, (t + btm) / 2 + shell.field2c0];
        }""", current['area'] == 'Adoption Center')
        x, y = await page.locator('[data-petz-main-window] [data-desktop-client]').first.evaluate(
            """(c, [x,y]) => {
                const r = c.getBoundingClientRect();
                return [r.left + x*r.width/c.clientWidth, r.top + y*r.height/c.clientHeight];
            }""", point)
        await page.mouse.move(x, y)
        await page.mouse.down()
        tick = await worker.evaluate('self.nativeApplicationRuntime.currentTick()')
        await page.wait_for_function("t=>entryModule.applicationSession.snapshot().application.tick >= t", arg=tick+2)
        await page.mouse.up()
        popup = page.locator('[data-native-track-popup=true]')
        await popup.wait_for(timeout=10000)
        labels = await popup.get_by_role('menuitem').all_text_contents()
        assert room in labels, (room, labels)
        await popup.get_by_role('menuitem', name=room, exact=True).click()

    # Change the clock while the Test Pen owns the client. Only the Family Room
    # can install its lit window, and its Case must still open both closets.
    await go('Family Room')
    room = page.locator('[data-wide-room-presented-key^="p4-familyroom"]')
    await room.wait_for(state='attached')
    night = await room.get_attribute('data-wide-room-presented-key') == 'p4-familyroomn'
    await page.get_by_role('menubar').get_by_role('menuitem', name='Tools', exact=True).click()
    await page.get_by_role('menuitem', name='AI Asset Editor...', exact=True).click()
    dialog = page.locator('dialog[data-asset-trial="true"]:not([inert])')
    await dialog.wait_for()
    assert (await worker.evaluate(ROOM))['area'] == 'Test Pen'
    tick = await worker.evaluate("""night => {
        const app = self.nativeApplicationRuntime, shell = app.owners.world.getShlGlobals();
        shell.field4fc = night ? 0 : 3;
        return app.currentTick();
    }""", night)
    await page.wait_for_function("t=>entryModule.applicationSession.snapshot().application.tick >= t", arg=tick+3)
    assert await worker.evaluate("!self.nativeApplicationRuntime.owners.world.holdWideRoomFrame()")
    await dialog.get_by_role('button', name='Close', exact=True).last.click()
    await page.locator('dialog[data-asset-trial="true"]').wait_for(state='detached')
    key = 'p4-familyroom' if night else 'p4-familyroomn'
    await page.locator(f'[data-wide-room-presented-key="{key}"]').wait_for(state='attached')
    assert await worker.evaluate("""() => {
        const {world} = self.nativeApplicationRuntime.owners, renderer = world.global668e30;
        return world.wideRoomBackground()?.field14 === 1920 && world.getShlGlobals().field2bc === 448 &&
            world.global663500.fieldc === 448 && renderer.field8.fieldc === 448 &&
            renderer.fieldc.fieldc === 448 + world.global668e20;
    }""")
    if out:
        await page.screenshot(path=out / 'family-room-return.png')

    for room, path, name, identifier in items:
        await go(room)
        label = 'Find a toy in the closet' if room == 'Toy Closet' else 'Find clothes in the closet'
        await page.get_by_role('textbox', name=label).fill(name[:-4])
        async with asyncio.timeout(10):
            while True:
                shelf = await worker.evaluate("""async ([room, query, stock]) => {
                    const {nativeLoadInfoRows} = await import('/petz/native-breed-load-info.js');
                    const {world, heap} = self.nativeApplicationRuntime.owners;
                    const filter = room === 'Toy Closet' ? world.nativeToyClosetFilter : world.nativeClothesClosetFilter;
                    if (filter.text() !== query) return null;
                    const actor = world.restoredClosets.get(room), s = actor.execution;
                    const rows = nativeLoadInfoRows(s.field3ca4.field0);
                    const text = b => String.fromCharCode(...b.subarray(0, b.indexOf(0)));
                    const names = Array.from({length:s.field3ca4.field4}, (_, i) => text(rows[i].field102));
                    const shown = filter.view(actor).rows.map(i =>
                        [names[i], rows[i].field0, !!heap.readPointer(s.field3cbc.field0, i*4)?.fieldc]);
                    return {stock:names.includes(stock), shown};
                }""", [room, name[:-4], Path(path).stem])
                if shelf is not None:
                    break
                await asyncio.sleep(0.1)
        assert shelf == {'stock': True, 'shown': [[name[:-4], identifier, True]]}, (room, shelf)
        if out:
            await page.screenshot(path=out / ('imported-' + Path(name).suffix[1:] + '.png'))

    # Remove both items in the same worker that loaded them at startup.
    await page.get_by_role('menubar').get_by_role('menuitem', name='File', exact=True).click()
    await page.get_by_role('menuitem', name='File Manager...', exact=True).click()
    for _, path, name, _ in items:
        folder = path.split('/')[0].lower()
        await manager.locator(f'[data-local-files-folder={folder}]').click()
        row = manager.locator('[data-local-files-row]').filter(has_text=name)
        await row.click()
        await row.press('Delete')
        await manager.get_by_role('button', name='Delete', exact=True).last.click()
        await row.wait_for(state='detached')
    assert await catalog(worker) == []
    await manager.locator('[data-local-files-folder=recycle]').click()
    for _, _, name, _ in items:
        await manager.locator('[data-local-files-row]').filter(has_text=name).wait_for()
    if out:
        await page.screenshot(path=out / 'file-recycle-bin.png')
    await manager.get_by_role('button', name='Close', exact=True).click()
    await manager.wait_for(state='detached')


async def check_native_pose(call, pen, asset_id, clips):
    clip = clips[143]
    assert clip['firstGlobalFrame'] == 4724 and clip['frames'] == 16
    pose = dict(actorRotation=dict(yaw=-58, pitch=0, roll=-7, tilt=0),
                headRotation=[50, 0, 0], gaze=dict(mode=2),
                eyelids=dict(leftClosure=45, rightClosure=45, leftSlant=40, rightSlant=40))
    request = dict(assetId=asset_id, animation=143, frame=6, globalFrame=4730,
                   angleUnits='1/256 turn', pose=pose, depthOrder=True, shading=True)
    await call('pen_play', assetId=asset_id, animation=143, frame=6, speed=0,
               picture=(640, 400), label='dog-plain')
    plain = await pen.evaluate('c => c.toDataURL()')
    await call('pen_play', **{**request, 'globalFrame': 4731}, speed=0,
               expected_error='requires globalFrame 4730')
    assert await pen.evaluate('c => c.toDataURL()') == plain
    held = await call('pen_play', **request, speed=0, picture=(640, 400), label='dog-pose')
    assert all(held[key] == value for key, value in request.items()) and not held['playing']
    posed = await pen.evaluate('c => c.toDataURL()')
    assert posed != plain
    for label, change in [('head', dict(pose={**pose, 'headRotation': [0, 0, 0]})),
                          ('eyes', dict(pose={**pose, 'eyelids': dict(leftClosure=0, rightClosure=100,
                                                                    leftSlant=0, rightSlant=-10)})),
                          ('shading', dict(shading=False))]:
        await call('pen_play', **{**request, **change}, speed=0, picture=(640, 400), label='dog-change-' + label)
        assert await pen.evaluate('c => c.toDataURL()') != posed, label
    measured = await call('pet_measure', **request, label='dog-native')
    assert measured['globalFrame'] == 4730
    await call('pen_place', **request, picture=(640, 400), label='dog-still')
    await call('pen_place', assetId=asset_id, frame=7)
    position = next(row['position'] for row in await call('pen_view') if row['assetId'] == asset_id)
    assert position['globalFrame'] == 4731 and position['pose'] == pose
    await call('pen_play', **request, loop=False, speed=2)
    async with asyncio.timeout(15):
        while True:
            position = next(row['position'] for row in await call('pen_view') if row['assetId'] == asset_id)
            assert position['globalFrame'] == 4724 + position['frame'] and position['pose'] == pose
            if not position['playing']:
                break
            await asyncio.sleep(.15)
    assert position['frame'] == 15
    child = await call('pen_stage', assetId=asset_id, stage='juvenile')
    assert child['globalFrame'] == 4739 and child['pose'] == pose and not child['playing']
    await call('pen_clear')


async def check_pet_scale_and_playback(call, asset_id, clip):
    await call('pen_clear')
    before = await call('pet_traits', assetId=asset_id)
    scaled = await call('pet_scale', assetId=asset_id, percent=150)
    assert scaled['assetId'] != asset_id
    after = await call('pet_traits', assetId=scaled['assetId'])
    for stage in ('adult', 'juvenile'):
        for factor in ('bodyScale', 'ballScale'):
            assert after[stage][factor] == (3 * before[stage][factor] + 1) // 2

    original = await call('pet_measure', assetId=asset_id, label='pet-original')
    target = 330
    taller = await call('pet_scale', assetId=asset_id, height=target)
    assert taller['assetId'] not in (asset_id, scaled['assetId'])
    assert taller['targetHeight'] == target
    measured = await call('pet_measure', assetId=taller['assetId'], label='pet-taller')
    assert measured['height'] == taller['height'] > original['height']
    assert measured['width'] == taller['width']
    print('Native pet height', original['height'], 'target', target, 'measured', measured['height'])

    async def position(**options):
        rows = await call('pen_view', **options)
        return next(row for row in rows if row['assetId'] == scaled['assetId']).get('position')

    first = await call('pen_play', assetId=scaled['assetId'], animation=clip['animation'],
                       speed=2, loop=False, picture=(640, 400), label='pet-play-start')
    assert first['assetId'] == scaled['assetId'] and first['animation'] == clip['animation']
    assert first['frames'] == clip['frames'] and first['frame'] == 0
    assert first['playing'] and not first['loop'] and first['speed'] == 2
    async with asyncio.timeout(45):
        while (await position())['playing']:
            await asyncio.sleep(.2)
    last = await position(picture=(640, 400), label='pet-play-end')
    assert not last['playing'] and first['frame'] < last['frame'] == clip['frames'] - 1

    held = await call('pen_stage', assetId=scaled['assetId'], stage='juvenile')
    assert held['frame'] == last['frame'] and not held['playing'] and held['animation'] == last['animation']
    replay = await call('pen_play', assetId=scaled['assetId'], animation=clip['animation'], speed=.5, yaw=35)
    assert replay['playing'] and replay['loop'] and replay['speed'] == .5
    switched = await call('pen_stage', assetId=scaled['assetId'], stage='adult')
    assert switched['playing'] and switched['loop'] and switched['speed'] == .5
    assert switched['yaw'] == 35 and switched['animation'] == clip['animation']
    await call('pen_end')
    stopped = await position()
    assert not stopped['playing'] and 0 <= stopped['frame'] < clip['frames']
    await call('pen_clear', assetId=scaled['assetId'])
    assert await position() is None


async def check(page, origin, bundle_path, out):
    calls, replies = asyncio.Queue(), asyncio.Queue()
    tools, errors = set(), []
    stopped = asyncio.Event()
    fail_start = False
    session = 'test-session'

    async def desktop(route):
        request = route.request
        endpoint = request.url.rsplit('/', 1)[-1]
        if endpoint == 'editor.js' and request.method == 'GET':
            await route.fulfill(path=bundle_path, content_type='text/javascript')
            return
        if request.method != 'POST' or request.headers.get('x-reframed-editor') != '1':
            await route.fulfill(status=403)
            return
        data = request.post_data_json
        answer = {}
        if endpoint == 'start':
            if fail_start:
                await route.fulfill(status=503)
                return
            tools.clear()
            tools.update(tool['name'] for tool in data['tools'])
            answer = {'session': session, 'token': 'test-token', 'url': origin + '/mcp'}
        elif data.get('session') != session:
            await route.fulfill(status=403)
            return
        elif endpoint == 'pending':
            answer = {'active': True}
        elif endpoint == 'next':
            answer = await calls.get()
        elif endpoint == 'reply':
            replies.put_nowait(data)
        elif endpoint == 'stop':
            stopped.set()
            calls.put_nowait({})  # Release the outstanding long poll.
        else:
            await route.fulfill(status=404)
            return
        await route.fulfill(json=answer)

    async def call(tool, *, picture=None, images=1, label=None, expected_error=None, **arguments):
        assert tool in tools, (tool, tools)
        calls.put_nowait({'id': tool, 'name': tool, 'arguments': arguments})
        try:
            reply = await asyncio.wait_for(replies.get(), timeout=80)
        except TimeoutError as error:
            raise AssertionError((tool, errors, await dialog.get_by_role('status').inner_text())) from error
        assert reply['id'] == tool
        result = reply['result']
        if expected_error:
            assert result.get('isError') and expected_error in result['content'][0]['text'], tool
            return
        assert not result.get('isError'), (tool, result['content'][0]['text'])
        content = result['content']
        data = json.loads(content[0]['text'])
        if tool == 'pet_measure':
            picture = (data['width'], data['height'])
            assert min(picture) > 0
        if picture:
            frames = [part for part in content if part['type'] == 'image']
            assert len(frames) == images
            for i, image in enumerate(frames):
                png = base64.b64decode(image['data'], validate=True)
                assert image['mimeType'] == 'image/png' and png.startswith(b'\x89PNG\r\n\x1a\n')
                assert struct.unpack_from('>II', png, 16) == picture
                if out:
                    suffix = f'-{i}' if images > 1 else ''
                    (out / ((label or tool) + suffix + '.png')).write_bytes(png)
        return data

    started = []
    page.on('worker', lambda worker: started.append(worker))

    def workers():
        return [w for w in started if w.url.split('?')[0].endswith('/' + WORKER_SCRIPT)]

    page.on('pageerror', lambda exc: errors.append(str(exc)))
    await page.route(origin + '/__desktop_editor/**', desktop)
    # File Manager also asks the desktop service for the installed speech engines.
    await page.route(origin + '/__desktop/voice', lambda route: route.fulfill(
        json={'files': 0, 'bytes': 0, 'engines': {}}))
    await page.add_init_script("""if (self === top) {
        window.__REFRAMED_DESKTOP__ = true;
        window.__REFRAMED_DESKTOP_ASSET_EDITOR__ = true;
    }""")
    await page.goto(origin + '/petz/', wait_until='domcontentloaded', timeout=60000)
    await wait_for_game(page, errors)
    primary, = workers()
    home = await primary.evaluate(ROOM)
    await primary.evaluate("""() => {
        const {world, manager} = self.nativeApplicationRuntime.owners;
        const box = world.global66ab54;
        self.originalRoom = {area: world.global66a820, box, host: box.execution.field3b58.fieldc, count: manager.field38};
    }""")
    assert home['area'] != 'Test Pen' and not home['pets'], home
    assert await page.evaluate(SAVED) == 0
    menu = page.locator('[data-petz-main-window] [data-desktop-menu]')
    await page.get_by_role('menubar').get_by_role('menuitem', name='Tools', exact=True).click()
    await page.get_by_role('menuitem', name='AI Asset Editor...', exact=True).click()
    dialog = page.locator('dialog[aria-label="AI Asset Editor"]')
    pen = dialog.locator('canvas[aria-label="Test Pen"]')
    await page.locator('dialog[data-asset-trial="true"]:not([inert])').wait_for()
    assert await dialog.evaluate("dialog => !dialog.matches(':modal') && dialog.getBoundingClientRect().left > innerWidth / 2")
    await menu.wait_for(state='hidden')

    async def pen_edges():
        return await menu.evaluate("""bar => {
            const frame = bar.closest('[data-petz-main-window]');
            const page = frame.closest('[data-game-view]').parentElement;
            return [getComputedStyle(frame).borderRightColor, getComputedStyle(page).backgroundColor];
        }""")

    original_edges = await pen_edges()
    empty = await primary.evaluate(ROOM)
    assert empty['area'] == 'Test Pen' and not empty['pets'] and not empty['caseHere'], empty
    if out:
        await page.screenshot(path=out / 'empty.png')
    help_button = dialog.get_by_role('button', name='Help', exact=True)
    viewer = page.locator('[data-help-viewer=true][data-help-open=true]')
    help_text = viewer.locator('[data-help-region=body]')
    await help_button.click()
    await help_text.wait_for(timeout=60000)
    assert 'AI Asset Editor' in await viewer.locator('[data-help-region=nonScroll]').inner_text()
    assert 'Copy Config' in await help_text.inner_text()
    assert await help_text.evaluate("""body => {
        const {left, top, width, height} = body.getBoundingClientRect();
        return body.contains(document.elementFromPoint(left + width / 2, top + height / 2)) &&
            body.scrollWidth <= body.clientWidth + 1;
    }""")
    if out:
        await page.screenshot(path=out / 'editor-help.png')
    await viewer.get_by_role('button', name='Help Topics').click()
    await viewer.locator('[data-help-row="AI Asset Editor"]').dblclick()
    await viewer.locator('[data-help-topics=true]').wait_for(state='hidden')
    await viewer.get_by_label('Close', exact=True).click()
    await viewer.wait_for(state='hidden')
    assert await primary.evaluate(ROOM) == empty
    blank = await pen.evaluate('canvas => canvas.toDataURL()')
    target = dialog.get_by_role('combobox', name='Build for')
    assert await target.input_value() == 'reframed'
    start = dialog.get_by_role('button', name='Start MCP', exact=True)
    terms = dialog.get_by_role('dialog', name='Before you start MCP')
    agree = terms.get_by_role('checkbox', name='I have read')
    remember = terms.get_by_role('checkbox', name="Don't show")
    confirm = terms.get_by_role('button', name='Start MCP')
    await start.click()
    await terms.wait_for()
    assert 'explicit permission' in await terms.inner_text()
    assert await terms.evaluate("""dialog => {
        const caption = dialog.querySelector('header');
        const close = caption.querySelector('button').getBoundingClientRect();
        const bar = caption.getBoundingClientRect();
        return getComputedStyle(caption).backgroundImage !== 'none' &&
            bar.right - close.right >= 0 && bar.right - close.right <= 4 &&
            close.top >= bar.top && close.bottom <= bar.bottom &&
            dialog.scrollWidth === dialog.clientWidth;
    }""")
    assert not await agree.is_checked() and await confirm.is_disabled()
    assert await remember.is_disabled() and not tools
    if out:
        await page.screenshot(path=out / 'mcp-terms.png')
    await page.keyboard.press('Escape')
    await terms.wait_for(state='detached')
    assert await dialog.is_visible() and not tools
    await start.click()
    await terms.get_by_role('button', name='Close').click()
    await terms.wait_for(state='detached')
    assert not tools
    await start.click()
    await agree.check()
    await remember.check()
    await terms.get_by_role('button', name='Cancel').click()
    await terms.wait_for(state='detached')
    assert not tools
    await start.click()
    assert not await remember.is_checked() and await confirm.is_disabled()
    await agree.check()
    await remember.check()
    fail_start = True
    await confirm.click()
    await dialog.get_by_role('status').filter(has_text='HTTP 503').wait_for()
    fail_start = False
    await start.click()
    assert await confirm.is_disabled() and not await remember.is_checked()
    await agree.check()
    await confirm.click()
    stop = dialog.get_by_role('button', name='Stop MCP', exact=True)
    await stop.wait_for()
    assert await target.is_disabled()
    assert (await call('editor_target'))['target'] == 'reframed'
    config = await dialog.get_by_role('button', name='Copy Config').bounding_box()
    url = await dialog.get_by_role('button', name='Copy URL').bounding_box()
    assert config['y'] == (await stop.bounding_box())['y'] < url['y']

    async def draft_layout():
        return await dialog.locator('.panel').evaluate("""panel => [
            '.actions', '[data-file-sidebar]', '.draft-title', '.file-actions', '.drafts', '.status', '.footer'
        ].map(selector => {
            const r = panel.querySelector(selector).getBoundingClientRect();
            return [r.x, r.y, r.width, r.height];
        })""")

    empty_layout = await draft_layout()
    for upper, lower in zip(empty_layout, empty_layout[1:]):
        assert upper[1] + upper[3] <= lower[1] + 0.5, (upper, lower)
    assert empty_layout[3][1] - (empty_layout[2][1] + empty_layout[2][3]) <= 4.5, empty_layout
    assert empty_layout[4][1] - (empty_layout[3][1] + empty_layout[3][3]) <= 4.5, empty_layout
    breeds = (await call('pet_breeds'))['breeds']
    breed = next(row for row in breeds if row['name'] == 'Calico')
    name = names()['adopted']
    pet = await call('pet_create', breed=breed['index'], age=30, sex='female', name=name)
    assert pet['kind'] == 'pet' and pet['name'] == name + '.pet'
    draft = pet['assetId']
    async def changed(previous):
        async with asyncio.timeout(15):
            while (image := await pen.evaluate('canvas => canvas.toDataURL()')) == previous:
                await asyncio.sleep(0.1)
        return image

    front = await changed(blank)
    # The same pose must retain every pixel across a resize. Only the margin changes.
    async def subject():
        return await pen.evaluate("""async canvas => {
            await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            const {width, height, clientWidth, clientHeight} = canvas;
            if (width !== clientWidth || height !== clientHeight) throw Error("Stretched Test Pen");
            const data = canvas.getContext('2d').getImageData(0, 0, width, height).data;
            const pixels = new Uint32Array(data.buffer);
            let l = width, t = height, r = 0, b = 0;
            for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
                if (pixels[y * width + x] === pixels[0]) continue;
                l = Math.min(l, x); r = Math.max(r, x);
                t = Math.min(t, y); b = Math.max(b, y);
            }
            if (r <= l || b <= t) throw Error("No pet in Rotate View");
            const crop = document.createElement("canvas");
            crop.width = r - l + 1;
            crop.height = b - t + 1;
            crop.getContext('2d').drawImage(canvas, -l, -t);
            return [crop.width, crop.height, crop.toDataURL()];
        }""")

    actual = dialog.get_by_role('button', name='Actual size', exact=True)
    assert await actual.inner_text() == '100%'
    native = await subject()
    assert await draft_layout() == empty_layout
    assert 50 < max(native[:2]) < 200
    child = dialog.get_by_role('button', name='Child', exact=True)
    adult = dialog.get_by_role('button', name='Adult', exact=True)
    saved = dialog.get_by_role('button', name='Saved Age', exact=True)

    async def active_stage(button):
        async with asyncio.timeout(20):
            while await button.get_attribute('aria-pressed') != 'true':
                await asyncio.sleep(.1)
        assert await draft_layout() == empty_layout

    await active_stage(saved)
    await child.click()
    await active_stage(child)
    young = await subject()
    assert (await call('pen_view'))[0]['position']['stage'] == 'juvenile'
    if out:
        await page.screenshot(path=out / 'stage-child.png')
    trial_canvas = dialog.locator('canvas[data-trial-ready=true]')
    await dialog.get_by_role('button', name='Run in Game', exact=True).click()
    await trial_canvas.wait_for(state='attached')
    await active_stage(child)
    assert (await primary.evaluate(ROOM))['pets'] == [{'name': name, 'temporary': True, 'age': 12}]
    if out:
        await page.screenshot(path=out / 'trial-child.png')
    await dialog.get_by_role('button', name='Rotate View', exact=True).click()
    await trial_canvas.wait_for(state='detached')
    await active_stage(child)
    await changed(blank)
    assert await subject() == young
    await adult.click()
    await active_stage(adult)
    grown = await subject()
    assert young != grown
    if out:
        await page.screenshot(path=out / 'stage-adult.png')
    await call('pen_run', assetId=draft)
    assert (await primary.evaluate(ROOM))['pets'] == [{'name': name, 'temporary': True, 'age': 100}]
    await call('pen_watch', picture=(640, 400), label='trial-adult-transparent')
    assert await trial_canvas.evaluate("""canvas => {
        const pixels = canvas.getContext('2d').getImageData(0, 0, 640, 400).data;
        let clear = 0, opaque = 0;
        for (let i = 3; i < pixels.length; i += 4) {
            if (pixels[i] === 0) clear++;
            else if (pixels[i] === 255) opaque++;
        }
        return clear > 640 * 400 * 0.7 && opaque > 350;
    }"""), 'Expected default transparent background with an opaque subject in live pen_watch.'
    if out:
        await page.screenshot(path=out / 'trial-adult.png')
    await call('pen_end')
    await call('pen_run', assetId=draft, stage='saved')
    assert (await primary.evaluate(ROOM))['pets'] == [{'name': name, 'temporary': True, 'age': 30}]
    await call('pen_end')
    assert (await call('pet_inspect', assetId=draft, limit=1))['age'] == 30
    await saved.click()
    await active_stage(saved)
    assert await subject() == native
    assert await pen.evaluate("""canvas => [1, 136, 399].every(y =>
        canvas.getContext('2d').getImageData(1, y, 1, 1).data.join() === '0,0,0,0')""")
    for stage, button, expected in [('juvenile', child, young), ('adult', adult, grown), ('saved', saved, native)]:
        result = await call('pen_stage', assetId=draft, stage=stage, picture=(640, 400), label='stage-' + stage + '-mcp')
        assert result['stage'] == stage and result['assetId'] == draft
        await active_stage(button)
        assert await subject() == expected
    assert (await call('pet_inspect', assetId=draft, limit=1))['age'] == 30
    if out:
        await page.screenshot(path=out / 'preview.png')
    await page.set_viewport_size({'width': 1620, 'height': 994})
    assert await subject() == native
    await dialog.get_by_role('button', name='Zoom in', exact=True).click()
    assert (await subject())[:2] == [2 * side for side in native[:2]]
    if out:
        await page.screenshot(path=out / 'zoom.png')
    await call('pen_view', picture=(640, 400))
    await actual.click()
    assert await subject() == native
    await page.set_viewport_size({'width': 1280, 'height': 920})
    assert await subject() == native
    area = await pen.bounding_box()
    x, y = area['x'] + area['width'] / 2, area['y'] + area['height'] / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + area['width'] / 4, y + area['height'] / 8, steps=4)
    await page.mouse.up()
    await changed(front)
    await dialog.get_by_role('button', name='Reset View', exact=True).click()
    await dialog.get_by_role('button', name='Background…', exact=True).click()
    colors = page.get_by_role('dialog', name='Test Pen Background')
    transparent_box = colors.get_by_role('checkbox', name='Transparent')
    assert await transparent_box.is_checked()
    await colors.locator('.case-color-fields input[type=text]').fill('314B63')
    assert not await transparent_box.is_checked()
    await colors.get_by_role('button', name='Default', exact=True).click()
    assert await transparent_box.is_checked()
    await colors.locator('.case-color-fields input[type=text]').fill('314B63')
    await colors.locator('button.nd-default').click()
    await colors.wait_for(state='detached')
    assert await pen.evaluate("""canvas => [1, 136, 399].every(y =>
        canvas.getContext('2d').getImageData(1, y, 1, 1).data.join() === '49,75,99,255')""")
    edits = {stage: {'color': 224} for stage in ('adult', 'juvenile')}
    edited = await call('pet_edit', assetId=draft, eyelids=edits)
    draft = edited['assetId']
    assert (await call('pet_inspect', assetId=draft))['eyelids']['effectiveColor'] == 224
    await call('pen_place', assetId=draft, eyeClosure=100, picture=(640, 400))
    closed = await pen.evaluate('canvas => canvas.toDataURL()')
    await call('pen_place', assetId=draft, eyeClosure=0, picture=(640, 400))
    assert await pen.evaluate('canvas => canvas.toDataURL()') != closed
    assert await page.evaluate(SAVED) == 0

    # Build both life stages using the active editor connection. Group membership
    # comes from the staged definition, so the attachment points follow that pet.
    palette = await call('create_palette', name='Ocean', ramps=[
        {'start': 120, 'end': 129, 'from': '#345988', 'to': '#0D2349'},
        {'start': 130, 'end': 139, 'from': '#F0FCFF', 'to': '#8DC5E5'},
        {'start': 140, 'end': 149, 'from': '#82edea', 'to': '#144768'}])
    table = await call('inspect_palette', paletteId=palette['assetId'])
    assert len(table['colors']) == 256 and table['colors'][140].lower() == '#82edea'
    texture = await call('create_texture', name='Fin', paletteId=palette['assetId'],
                         colors={'a': table['colors'][143]}, rows=['.aa.', 'aaaa'], transparent='.')
    assert texture['transparentIndex'] == 253
    original_palette = (await call('inspect_palette'))['colors']

    def marine_color(index):
        rgb = bytes.fromhex(original_palette[index][1:])
        brightness = sum(rgb) / 3
        band = 120 if brightness < 85 else 130 if brightness > 175 else 140
        return band + 9 - int(brightness * 9 / 255)

    source = await call('validate_asset', assetId=draft)
    current = draft
    for stage in ('adult', 'juvenile'):
        info = await call('pet_inspect', assetId=current, stage=stage, section='anatomy')
        coat = await call('pet_inspect', assetId=current, stage=stage, section='colors')
        groups = info['anatomy']
        spec = {'stage': stage, 'irises': {'left': 142, 'right': 142},
                'remap': [{'from': c, 'to': marine_color(c)} for c in coat['colors'] if 0 <= c <= 255],
                'textures': [{'assetId': texture['assetId'], 'mode': 0}],
                'addBalls': [], 'lines': []}
        for group, x, y in (('body', 0, -45), ('right arm', 31, -4),
                            ('left arm', -31, -4), ('tail', 0, -21)):
            parent = groups[group][-1 if group == 'tail' else 0]
            tip = info['total'] + len(spec['addBalls'])
            spec['addBalls'].append({'parent': parent, 'x': x, 'y': y, 'size': 13, 'color': 143,
                                     'texture': len(info['textures'])})
            spec['lines'].append({'start': parent, 'end': tip, 'color': 143})
        irises = [{'stage': stage, 'ball': eye['iris'], 'field': 'texture', 'value': len(info['textures'])}
                  for eye in info['eyes'].values()]
        current = (await call('pet_edit', assetId=current, appearance=spec, changes=irises))['assetId']
        for iris in irises:
            eye = await call('pet_inspect', assetId=current, stage=stage, offset=iris['ball'], limit=1)
            assert eye['balls'][0]['texture'] == iris['value']
        edited = await call('pet_inspect', assetId=current, stage=stage, section='colors')
        assert edited['total'] == info['total'] + 4
        assert edited['eyes']['right']['color'] == edited['eyes']['left']['color'] == 142
        await call('pet_views', assetId=current, angles=[0, 45, 90], stage=stage,
                   paletteId=palette['assetId'], picture=(256, 256), images=3, label=stage)
    async def clips(asset_id):
        page = await call('pet_poses', assetId=asset_id, limit=128)
        result = list(page['poses'])
        while 'nextOffset' in page:
            assert page['nextOffset'] == len(result) and page['poses']
            page = await call('pet_poses', assetId=asset_id, offset=page['nextOffset'], limit=128)
            result.extend(page['poses'])
        assert [p['animation'] for p in result] == list(range(page['total']))
        return result

    cat_clips = await clips(current)
    assert len(cat_clips) == 493
    clip = min((p for p in cat_clips if p['animation'] and p['frames'] > 1),
               key=lambda p: abs(p['frames'] - 12))
    portrait = await call('pet_portrait', assetId=current, regenerate=True, yaw=45,
                          paletteId=palette['assetId'], picture=(108, 80))
    current = portrait['assetId']
    data = await call('export_asset', assetId=current)
    assert data['nextOffset'] is None
    copy = await call('import_asset', kind='pet', data=data['data'])
    assert (await call('validate_asset', assetId=copy['assetId']))['sha256'] == data['sha256']
    assert (await call('validate_asset', assetId=draft))['sha256'] == source['sha256']
    assert (await call('request_install', assetId=current))['status'] == 'Awaiting player approval'
    skin = await call('inspect_skin')
    changed_skin = await call('create_skin', name='Ocean', colors=[
        {'from': skin['colors'][0]['color'], 'to': '#036d85'}])
    assert changed_skin['info']['width'] == 800
    song = await call('create_music', name='Chime', notes=[{'pitch': 69, 'beats': 0.25}])
    rest = await call('create_music', name='Quiet', notes=[{'pitch': -1, 'beats': 0.125}])
    catalog = (await call('list_asset_templates', kind='cat'))['templates']
    base = next(item['id'] for item in catalog if item['name'] == 'Calico.cat')
    layout = await call('inspect_voice_template', kind='cat', templateId=base, search='greet')
    greetings = [entry['row'] for entry in layout['actions']]
    assert greetings
    voice = await call('create_sound_pack', name='Call', species='cat', actionCount=layout['actionCount'],
                       clips=[{'name': 'rest.wav', 'musicId': rest['assetId']},
                              {'name': 'chirp.wav', 'musicId': song['assetId'], 'rows': greetings}])
    actions = (await call('inspect_sound_pack', assetId=voice['assetId']))['actions']
    assert len(actions) == layout['actionCount'] and actions[greetings[0]] == 'chirp.wav'
    scene = await call('create_playscene', name='Lagoon', backdrop={'textureId': texture['assetId']},
                       floor={'growable': True}, ambience=[{'sounds': [song['assetId']], 'rate': 40}])
    assert (await call('validate_asset', assetId=scene['assetId']))['kind'] == 'playscene'
    current = (await call('pet_set_traits', assetId=current, adult={'ears': 112}, juvenile={'head': 110},
                          soundId=voice['assetId'], paletteId=palette['assetId']))['assetId']
    traits = await call('pet_traits', assetId=current)
    assert traits['adult']['ears'] == 112 and traits['juvenile']['head'] == 110
    assert traits['soundId'] == voice['assetId'] and traits['paletteId'] == palette['assetId']
    wardrobe = (await call('list_asset_templates', kind='clothes'))['templates']
    sweater = next(row for row in wardrobe if row['name'] == 'Black Sweater.clo')
    garment = await call('edit_asset', kind='clothes', templateId=sweater['id'], colors=[{'from': 35, 'to': 145}])
    assert garment['name'] != 'Black Sweater.clo' and garment['itemId'] >= 17000
    exported = await call('export_asset', assetId=garment['assetId'])
    assert exported['nextOffset'] is None
    upload = await call('upload_chunk', size=exported['size'], data=exported['data'])
    garment = await call('import_appearance', name=exported['name'], uploadId=upload['uploadId'])
    await call('discard_upload', uploadId=upload['uploadId'])
    assert (await call('validate_asset', assetId=garment['assetId']))['sha256'] == exported['sha256']
    slots = (await call('pet_outfit', assetId=current, clothesId=garment['assetId']))['slots']
    dressed = await call('pet_dress', assetId=current, slot=slots[0], clothesId=garment['assetId'])
    assert (await call('export_bundle', assetIds=[dressed['assetId']]))['size'] > data['size']
    deps = (await call('validate_asset', assetId=dressed['assetId']))['dependencies']
    assert {item['kind'] for item in deps} == {'texture', 'palette', 'sound', 'clothes'}
    await dialog.get_by_role('button', name='Export…', exact=True).click()
    bundle = dialog.get_by_role('dialog').filter(has_text='Include these linked files')
    assert 'Ocean.bmp' in await bundle.inner_text()
    await bundle.get_by_role('button', name='Cancel').click()
    await bundle.wait_for(state='detached')
    await dialog.get_by_role('button', name='Save Draft', exact=True).click()
    await dialog.get_by_role('status').filter(has_text='in File Manager → Petz → Editor').wait_for()
    assert await page.evaluate(SAVED) == 0
    # Combine a flat layer, a worn Addballz garment and a stock toy. Neither
    # of the trial-only palette assignments belongs to the saved pet.
    hat = next(row['id'] for row in wardrobe if row['name'] == 'Mohawk.clo')
    accessory = await call('edit_asset', kind='clothes', templateId=hat, colors=[{'from': 115, 'to': 145}])
    outfit = await call('pet_dress', assetId=dressed['assetId'], slot='Hat', clothesId=accessory['assetId'])
    coral = await call('create_palette', name='Coral', ramps=[
        {'start': 140, 'end': 149, 'from': '#ffe1a8', 'to': '#b71f56'}])
    toys = (await call('list_asset_templates', kind='toy'))['templates']
    tug = next(t['id'] for t in toys if t['name'] == 'Tug Toy.toy' and t['liveTrial'])
    trial = await call('pen_run', assetId=outfit['assetId'], toyTemplateId=tug, lockInput=True,
                       hexOptions={'texturedIrises': True}, itemPalettes=[
        {'templateId': sweater['id'], 'paletteId': palette['assetId']},
        {'templateId': hat, 'paletteId': 'original', 'addballzId': coral['assetId']},
        {'templateId': tug, 'paletteId': palette['assetId'], 'addballzId': 'original'}])
    assert trial['hexOptions'] == {'texturedIrises': True, 'enablePaletteSwaps': True, 'enableTransparency': True}
    unlock = dialog.get_by_role('button', name='Unlock Pen')
    await unlock.wait_for()
    await call('pen_watch', picture=(640, 400), label='outfit-close', zoom=0)
    await unlock.click()
    await unlock.wait_for(state='hidden')
    await call('pen_watch', picture=(640, 400), label='outfit')
    if out:
        await page.screenshot(path=out / 'outfit-live.png')
    await call('pen_end')
    assert await primary.evaluate(ROOM) == empty
    assert await page.evaluate(SAVED) == 0

    # Generate a pet from a new breed and verify that neither its template
    # nor the live trial leaves a breed in the regular adoption catalog.
    custom = await call('edit_asset', kind='cat', templateId=base, breedName='Midnight Dapple', breedId=22010,
                        breedDisplayName='Midnight Dapple Cat', breedPicture={'petAssetId': current, 'stage': 'adult'},
                        colors=[{'from': 15, 'to': 145}])
    summary = await call('inspect_asset', kind='cat', assetId=custom['assetId'])
    assert summary['breedDisplayName'] == 'Midnight Dapple Cat' and summary['breedId'] == 22010
    assert (summary['breedPicture']['width'], summary['breedPicture']['height']) == (105, 89)
    layers = await call('pen_place', assetId=custom['assetId'], picture=(640, 400), label='breed-picture')
    assert next(row for row in layers if row['assetId'] == custom['assetId'])['position']['source'] == 'portrait'
    await call('pen_clear', assetId=custom['assetId'])
    generated = await call('pet_create', breedAssetId=custom['assetId'], age=30, sex='female', name=name)
    generated_id = generated['assetId']
    staged = next(row for row in await call('list_drafts', folder='petz') if row['assetId'] == generated_id)
    assert staged['breedAssetId'] == custom['assetId']
    cats = await call('list_drafts', folder='catz')
    assert cats == await call('list_drafts', folder='breeds')
    assert [row['assetId'] for row in cats] == [staged['breedAssetId']]
    saved_breed = await call('save_draft', assetId=staged['breedAssetId'])
    assert saved_breed['folder'] == 'catz'
    assert saved_breed['location'] == 'File Manager → Breeds → Catz → Editor'
    assert saved_breed['savedName'].startswith(cats[0]['name'] + ' (')
    assert (await call('pet_inspect', assetId=generated_id))['breed'] == 'Midnight Dapple'
    assert (await call('pet_breeds'))['breeds'] == breeds
    await call('pet_views', assetId=generated_id, angles=[45], picture=(256, 256), label='custom')
    changed_pet = await call('pet_edit', assetId=generated_id, eyelids=edits)
    links = (await call('validate_asset', assetId=changed_pet['assetId']))['dependencies']
    assert [row['assetId'] for row in links] == [custom['assetId']]
    await call('pen_run', assetId=changed_pet['assetId'])
    await call('pen_watch', picture=(640, 400), label='custom-live')
    # Check the worker while the breed is mounted. Asking MCP for a fresh
    # catalog would first end the trial and remove the temporary provider.
    previews = await primary.evaluate('() => self.nativeApplicationRuntime.petEditor.preview().breeds')
    assert any(row['name'] == 'Calico' for row in previews)
    assert all(row['name'] != 'Midnight Dapple' for row in previews)
    await call('pen_end')
    assert (await call('pet_breeds'))['breeds'] == breeds
    assert await primary.evaluate(ROOM) == empty
    assert await page.evaluate(SAVED) == 0

    template = next(t['id'] for t in toys if t['name'] == 'Tennis Ball.toy' and t['liveTrial'])
    original = await call('inspect_asset', kind='toy', templateId=template)
    color = original['sprites'][0]['colors'][0]
    toy = await call('edit_asset', kind='toy', templateId=template,
                     colors=[{'from': color, 'to': 86 if color == 85 else 85}])
    # A trial of the actual room actor must not require a placeholder pet.
    trial = await call('pen_run', assetId=toy['assetId'], picture=(640, 400), label='toy-only')
    assert trial == {'ready': True, 'toy': toy['assetId']}
    assert await primary.evaluate(ROOM) == empty
    assert await primary.evaluate("""template => {
        const {world, manager} = self.nativeApplicationRuntime.owners;
        return manager.actors.slice(0, manager.actorCount).some(actor => {
            const s = actor?.execution;
            return s?.field0?.module?.container === template && s.field3b64 === world.global66a820 &&
                s.field148 > s.field140 && s.field14c > s.field144;
        });
    }""", template)
    trial_layout = await draft_layout()
    await dialog.get_by_role('button', name='Case Picture').click()
    await pen.wait_for()
    assert await pen_edges() == original_edges
    assert await draft_layout() == trial_layout
    await dialog.get_by_role('button', name='Run in Game', exact=True).click()
    await dialog.locator('canvas[data-trial-ready=true]').wait_for(state='attached')
    assert await draft_layout() == trial_layout
    await call('pen_watch', picture=(640, 400), label='toy-replay')
    await call('pen_end')
    assert await primary.evaluate(ROOM) == empty
    await call('pen_place', assetId=toy['assetId'], x=140, picture=(640, 400))
    pattern = await call('create_texture', name='Stripe', colors={'a': '#dd3322', 'b': '#ffffff'}, rows=['ab', 'ba'])
    trial = await call('pen_run', assetId=draft, toyId=toy['assetId'], supportIds=[pattern['assetId']])
    assert trial['ready'] and trial['pet'] == draft and trial['toy'] == toy['assetId']
    frame = dialog.locator('canvas[data-trial-ready="true"]')
    await frame.wait_for(state='attached')
    assert not await frame.is_visible() and not await pen.is_visible()
    client = page.locator('[data-petz-main-window] [data-desktop-client] > canvas:not([data-name-tags])')
    await client.wait_for()
    assert await dialog.evaluate("dialog => !dialog.matches(':modal')")
    assert await dialog.get_by_role('button', name='End Trial').is_visible()
    assert await dialog.locator('iframe').count() == 0
    assert workers() == [primary]
    assert await page.evaluate("entryModule.applicationSession.snapshot().application.assetTrial")
    room = await primary.evaluate(ROOM)
    assert room['area'] == 'Test Pen' and room['hasCase'] and not room['caseHere'], room
    assert room['pets'] == [{'name': name, 'temporary': True, 'age': 30}], room
    assert await primary.evaluate("""() => {
        const {world, manager} = self.nativeApplicationRuntime.owners;
        const {area, box, host, count} = self.originalRoom;
        return manager.field38 === count && world.global66a820 !== area &&
            world.global66ab54 === box && box.execution.field3b58.fieldc === host;
    }"""), 'Keep the Case on its original host and the Test Pen out of Go To.'

    async def check_layout(width, height):
        async with asyncio.timeout(10):
            while True:
                sidebar = await dialog.bounding_box()
                game = await client.bounding_box()
                if (game and sidebar and abs(sidebar['x'] + sidebar['width'] - width) <= 1
                        and 0 <= sidebar['x'] - game['x'] - game['width'] < 8
                        and game['x'] < 6 and game['y'] == 0 and height - 3 <= game['height'] <= height):
                    break
                await asyncio.sleep(0.1)
        assert abs(sidebar['width'] - min(640, width * 0.35)) <= 1
        color = await pen.evaluate("canvas => getComputedStyle(canvas.parentElement).backgroundColor")
        assert await pen_edges() == [color, color]
        assert not await menu.is_visible()
        await client.click(position={'x': 70, 'y': 5}, timeout=3000)

    await check_layout(1280, 920)
    pause = dialog.get_by_role('button', name='Pause Test Pen', exact=True)
    resume = dialog.get_by_role('button', name='Resume Test Pen', exact=True)
    mute = dialog.get_by_role('button', name='Mute sound', exact=True)
    await mute.click()
    assert await page.evaluate("entryModule.applicationSession.backgroundMute.gain") == 0
    await pause.click()
    await resume.wait_for()
    assert await resume.get_attribute('aria-pressed') == 'true'
    frozen = await primary.evaluate("self.nativeApplicationRuntime.currentTick()")
    await call('pen_watch', picture=(640, 400), label='paused')
    await asyncio.sleep(0.25)
    assert await primary.evaluate("self.nativeApplicationRuntime.currentTick()") == frozen
    await resume.click()
    await pause.wait_for()
    async with asyncio.timeout(5):
        while await primary.evaluate("self.nativeApplicationRuntime.currentTick()") == frozen:
            await asyncio.sleep(0.05)
    watch = await call('pen_watch', picture=(640, 400))
    assert watch['tick'] > 0, watch
    assert await frame.evaluate("""canvas => {
        if (canvas.width !== 640 || canvas.height !== 400) return false;
        const pixels = canvas.getContext('2d').getImageData(0, 0, 640, 400).data;
        let background = 0;
        for (let i = 0; i < pixels.length; i += 4) {
            if (pixels[i] === 49 && pixels[i+1] === 75 && pixels[i+2] === 99 && pixels[i+3] === 255) background++;
        }
        // The tennis ball alone occupies fewer than 100 pixels at this scale.
        return background > 640 * 400 * 0.93 && background < 640 * 400 - 350;
    }"""), 'Expected the chosen background and a visible subject in the live pen.'
    if out:
        await page.screenshot(path=out / 'workbench.png')
    # A fractional sidebar width leaves space between the native frame and the editor.
    await page.set_viewport_size({'width': 1278, 'height': 920})
    await check_layout(1278, 920)
    await page.set_viewport_size({'width': 960, 'height': 640})
    await check_layout(960, 640)
    if out:
        await page.screenshot(path=out / 'resized.png')
    # The highlight must leave all three labels in place, including their neighbors.
    actions = dialog.get_by_role('group', name='Draft actions').get_by_role('button')
    positions = """buttons => buttons.map(button => {
        const text = document.createRange();
        text.selectNodeContents(button);
        return [button.offsetLeft, button.offsetWidth, text.getBoundingClientRect().x];
    })"""
    before_hover = await actions.evaluate_all(positions)
    assert len(before_hover) == 3
    for action in await actions.all():
        await action.hover()
        assert await actions.evaluate_all(positions) == before_hover
    assert await page.evaluate(SAVED) == 0
    await pause.click()
    await resume.wait_for()
    await call('pen_end')
    await frame.wait_for(state='detached')
    assert await pause.is_disabled()
    assert await primary.evaluate("self.nativeApplicationRuntime.snapshot().loop.running")
    await dialog.get_by_role('button', name='Unmute sound', exact=True).click()
    assert await page.evaluate("entryModule.applicationSession.backgroundMute.gain") == 1
    assert await pen.is_visible() and await dialog.evaluate("dialog => !dialog.matches(':modal')")
    assert await primary.evaluate(ROOM) == empty
    for group_selector in ('.connection', '.actions', '.zoom', '.footer'):
        group_buttons = dialog.locator(f'{group_selector} button:visible')
        group_before = await group_buttons.evaluate_all(positions)
        assert len(group_before) >= 2, group_selector
        for item in await group_buttons.all():
            await item.hover()
            assert await group_buttons.evaluate_all(positions) == group_before, group_selector
    select_toggle = dialog.locator('button.draft-select-toggle')
    move_button = dialog.locator('button.draft-move')
    assert await page.evaluate("""() => !document.body.dispatchEvent(
        new MouseEvent('contextmenu', {bubbles: true, cancelable: true, composed: true}))""")
    assert await select_toggle.evaluate("""btn => !btn.dispatchEvent(
        new MouseEvent('contextmenu', {bubbles: true, cancelable: true, composed: true}))""")
    toggle_metrics = "b => [b.offsetLeft, b.offsetTop, b.offsetWidth, b.offsetHeight, getComputedStyle(b).fontSize]"
    assert await move_button.inner_text() == 'Move…'
    assert not await move_button.is_disabled()
    move_before = await move_button.evaluate(toggle_metrics)
    assert await select_toggle.inner_text() == 'Select All'
    toggle_before = await select_toggle.evaluate(toggle_metrics)
    await select_toggle.hover()
    assert await select_toggle.evaluate(toggle_metrics) == toggle_before
    await select_toggle.click()
    assert await select_toggle.inner_text() == 'Clear'
    assert await select_toggle.evaluate(toggle_metrics) == toggle_before
    assert not await move_button.is_disabled()
    assert await move_button.evaluate(toggle_metrics) == move_before
    await move_button.hover()
    assert await move_button.evaluate(toggle_metrics) == move_before
    assert await dialog.locator('.drafts [data-asset-id]:not([hidden])').evaluate_all(
        "rows => rows.length > 1 && rows.every(r => r.getAttribute('aria-selected') === 'true')")
    await select_toggle.click()
    assert await select_toggle.inner_text() == 'Select All'
    assert await select_toggle.evaluate(toggle_metrics) == toggle_before
    assert await move_button.is_disabled()
    assert await move_button.evaluate(toggle_metrics) == move_before
    assert await dialog.locator('.drafts [data-asset-id][aria-selected=true]').count() == 0
    # Older seed packs ship as FLH/FLM strips. Edit one visible index,
    # preview the edited frame and load the converted appearance in play.
    seed = next(t['id'] for t in toys if t['name'] == 'Sunflower Seeds.toy' and t['liveTrial'])
    strips = (await call('inspect_filmstrip', templateId=seed))['resources']
    resource = strips[0]['resource']
    poses = (await call('inspect_filmstrip', templateId=seed, resource=resource))['frames']
    index = next(row['frame'] for row in poses if row['width'] and row['height'])
    art = await call('inspect_filmstrip', templateId=seed, resource=resource, frame=index)
    color = next(c for c in base64.b64decode(art['pixels']) if c != 253)
    edited = await call('edit_filmstrip', templateId=seed, resource=resource, frame=index,
                        colors=[{'from': color, 'to': 85 if color != 85 else 15}])
    await call('pen_place', assetId=edited['assetId'], resource=resource, frame=index, picture=(640, 400))
    await call('pen_run', assetId=draft, toyId=edited['assetId'])
    await call('pen_watch', picture=(640, 400), label='filmstrip-live')
    await call('pen_end')
    assert await primary.evaluate(ROOM) == empty
    await call('discard_draft', assetId=edited['assetId'])
    await dialog.locator('[data-local-files-folder=recycle]').click()
    discarded = dialog.locator('[data-recycle-id]')
    await discarded.click()
    restore = dialog.get_by_role('button', name='Restore', exact=True)
    if out:
        await page.screenshot(path=out / 'draft-recycle-bin.png')
    await restore.click()
    await dialog.get_by_role('status').filter(has_text='Restored ').wait_for()
    await discarded.wait_for(state='detached')
    await dialog.get_by_role('button', name='Discard', exact=True).click()
    await dialog.get_by_role('status').filter(has_text='Moved to Recycle Bin').wait_for()
    first_session_id = (await call('list_sessions'))['activeSessionId']
    await dialog.locator('[data-local-files-folder=recycle]').click()
    await discarded.click()
    await move_button.click()
    move_modal = dialog.locator('dialog.move-dialog')
    await move_modal.wait_for()
    await move_modal.get_by_label('New session name').fill('Seed Archive')
    await move_modal.get_by_role('button', name='Move', exact=True).click()
    await dialog.get_by_role('status').filter(has_text='Seed Archive (Recycle Bin)').wait_for()
    await discarded.wait_for(state='detached')
    listed_sessions = (await call('list_sessions'))['sessions']
    archive_id = next(s['sessionId'] for s in listed_sessions if s['title'] == 'Seed Archive')
    archived_bin = await call('list_recycle_bin', sessionId=archive_id)
    assert len(archived_bin) == 1
    await call('move_drafts', sessionId=archive_id, recycleId=archived_bin[0]['recycleId'], toSessionId=first_session_id, switchTo=True)
    assert len(await call('list_recycle_bin')) == 1
    await call('delete_session', sessionId=archive_id)
    await dialog.locator('[data-local-files-folder=recycle]').click()
    packet = next(t['id'] for t in toys if t['name'] == 'Daisy Seeds.toy' and t['liveTrial'])
    await check_planting(page, primary, client, call, packet, out)
    assert await primary.evaluate(ROOM) == empty
    folders = dialog.get_by_role('listbox', name='Folders')
    await folders.locator('[data-local-files-folder=petz]').click()
    selection = dialog.get_by_role('listbox', name='Drafts')
    rows = selection.get_by_role('option')
    selected = selection.locator('[aria-selected=true]')
    assert await selection.locator('[data-local-files-header] [data-column]').all_text_contents() == ['Name', 'Type', 'Size']
    await selection.locator(f'[data-asset-id="{pet["assetId"]}"]').click()
    assert await selected.locator('[data-column=type]').inner_text() == 'Pet'
    assert await selected.locator('[data-column=size]').inner_text()
    assert await selected.get_attribute('data-asset-id') == pet['assetId']
    assert set(await rows.locator('[data-column=type]').all_inner_texts()) == {'Pet'}
    await folders.locator('[data-file-home]').click()
    assert await selected.get_attribute('data-asset-id') == pet['assetId']
    await frame.wait_for(state='attached')
    await check_layout(960, 640)
    assert (await primary.evaluate(ROOM))['pets'] == room['pets']
    if out:
        await page.screenshot(path=out / 'selected.png')
    # Escape in Help must leave the pet and the connection alone.
    before = await selected.get_attribute('data-asset-id')
    await help_button.click()
    await help_text.wait_for()
    if out:
        await page.screenshot(path=out / 'editor-help-live.png')
    await page.keyboard.press('Escape')
    await viewer.wait_for(state='hidden')
    assert await selected.get_attribute('data-asset-id') == before and await stop.is_visible()
    assert await help_button.evaluate("el => el.matches(':focus')")
    assert (await primary.evaluate(ROOM))['pets'] == room['pets']
    await page.keyboard.press('Escape')
    # Capture stops immediately. The preview and the worker snapshot follow
    # once the draft is unloaded and the next update reaches the page.
    await frame.wait_for(state='detached')
    await pen.wait_for(state='visible', timeout=5000)
    await page.wait_for_function(
        "() => entryModule.applicationSession.snapshot().application.assetTrial === false", timeout=5000)
    assert await primary.evaluate(ROOM) == empty
    assert workers() == [primary]
    await stop.click()
    await asyncio.wait_for(stopped.wait(), timeout=10)
    for game in ('petz4', 'petz5'):
        stopped.clear()
        await target.select_option(game)
        async with page.expect_file_chooser() as opening:
            await dialog.get_by_role('button', name='Open File…').click()
        picker = await opening.value
        extensions = (await picker.element.get_attribute('accept')).split(',')
        assert {'.pet', '.cat', '.dog', '.clo', '.toy', '.bmp', '.wav', '.pzsound'} <= set(extensions)
        assert ('.env' in extensions) == (game == 'petz5')
        await picker.set_files([])
        await start.click()
        if game == 'petz4':
            # The first start was for one session. Remember agreement across
            # the next target change and reopening a draft from File Manager.
            await terms.wait_for()
            assert await confirm.is_disabled()
            await agree.check()
            await remember.check()
            await confirm.click()
        await stop.wait_for()
        assert (await call('editor_target'))['target'] == game
        assert ('create_skin' in tools) == (game == 'petz5')
        assert 'inspect_filmstrip' in tools and 'edit_filmstrip' in tools and 'inspect_toy_sprites' in tools
        if game == 'petz4':
            assert len((await call('list_asset_templates', kind='clothes'))['templates']) == 133
        assert (await call('export_asset', assetId=pet['assetId']))['target'] == game
        await stop.click()
        await asyncio.wait_for(stopped.wait(), timeout=10)
    await target.select_option('reframed')
    await selection.locator(f'[data-asset-id="{garment["assetId"]}"]').click()
    assert await selected.locator('[data-column=type]').inner_text() == 'Clothes'
    await dialog.get_by_role('button', name='Install…', exact=True).click()
    await dialog.get_by_role('button', name='Install', exact=True).click()
    await dialog.get_by_role('status').filter(has_text='Added to File Manager').wait_for()
    close_editor = dialog.get_by_role('button', name='Close', exact=True).last
    await mute.click()
    await close_editor.click()
    await dialog.wait_for(state='detached')
    assert await page.evaluate("entryModule.applicationSession.backgroundMute.gain") == 1
    await menu.wait_for(state='visible')
    assert await primary.evaluate(ROOM) == home
    assert await primary.evaluate("""() => {
        const {world, manager} = self.nativeApplicationRuntime.owners;
        const {area, box, host, count} = self.originalRoom;
        return world.global66a820 === area && world.global66ab54 === box &&
            box.execution.field3b58.fieldc === host && manager.field38 === count;
    }""")
    assert await page.evaluate(SAVED) == 0
    assert await page.evaluate("entryModule.applicationSession.snapshot().phase") == 'playing'
    # Reopen the selected pet with just its linked files and a stopped listener.
    manager = page.locator('[data-browser-options="local-files"]')
    async def editor_folder(category):
        await menu.get_by_role('menuitem', name='File', exact=True).click()
        await page.get_by_role('menuitem', name='File Manager...', exact=True).click()
        window = manager.locator('[data-file-manager]')
        if category == 'catz':
            await manager.locator('[data-local-files-folder=breeds]').click()
        await manager.locator(f'[data-local-files-folder={category}]').click()
        assert not await manager.locator('[data-local-files-folder=editor]').count()
        before = await window.bounding_box()
        await manager.locator('[data-local-files-row=Editor][data-status=folder]').dblclick()
        assert await manager.locator('[data-file-crumb]').last.inner_text() == 'Editor'
        assert await window.bounding_box() == before
        for axis, size in [('x', 'width'), ('y', 'height')]:
            assert 0 <= before[axis] and before[axis] + before[size] <= page.viewport_size[size], before
        assert await manager.locator('[data-file-upload]').is_disabled()
        assert not await page.locator('[data-recovered-error=true]').count()

    await editor_folder('petz')
    saved = manager.locator('[data-local-files-row][data-status=savedDraft]')
    installed = manager.locator('[data-local-files-row][data-status=installed]')
    assert name + '.pet' in await saved.inner_text()
    assert not await installed.count()
    await saved.click()
    if out:
        await page.screenshot(path=out / 'editor-folder.png')
    await manager.get_by_role('button', name='Open in Editor').click()
    await manager.wait_for(state='detached')
    await start.wait_for()
    assert await target.input_value() == 'reframed'
    assert await folders.locator('[data-local-files-folder=petz]').get_attribute('aria-selected') == 'true'
    await folders.locator('[data-file-home]').click()
    assert await rows.count() == 1 + len(deps)
    assert name + '.pet' in await selected.inner_text()
    await frame.wait_for(state='attached')
    if out:
        await page.screenshot(path=out / 'reopened.png')
    stopped.clear()
    await start.click()
    await stop.wait_for()
    restored = await call('list_drafts')
    assert {item['kind'] for item in restored} == {'pet', 'texture', 'palette', 'sound', 'clothes'}
    reopened = restored[-1]['assetId']
    checked = await call('validate_asset', assetId=reopened)
    assert {item['name'] for item in checked['dependencies']} == {item['name'] for item in deps}
    await check_pet_scale_and_playback(call, reopened, clip)
    dog_breed = next(row for row in breeds if row['name'] == 'Poodle')
    dog = await call('pet_create', breed=dog_breed['index'], age=100, sex='male', name=name)
    dog_clips = await clips(dog['assetId'])
    assert len(dog_clips) == 445
    await check_native_pose(call, pen, dog['assetId'], dog_clips)
    for asset_id, catalog in ((reopened, cat_clips), (dog['assetId'], dog_clips)):
        end = next(p for p in reversed(catalog) if p['frames'])
        held = await call('pen_play', assetId=asset_id, animation=end['animation'],
                          frame=end['frames'] - 1, speed=0, picture=(640, 400))
        assert not held['playing'] and held['frame'] == held['frames'] - 1
        await call('pen_clear')
    assert (await call('validate_asset', assetId=reopened))['sha256'] == checked['sha256']
    await stop.click()
    await asyncio.wait_for(stopped.wait(), timeout=10)
    await close_editor.click()
    await dialog.wait_for(state='detached')
    await editor_folder('catz')
    assert await saved.get_attribute('data-local-files-row') == saved_breed['savedName']
    await saved.dblclick()
    await manager.wait_for(state='detached')
    await start.wait_for()
    assert await folders.locator('[data-local-files-folder=catz]').get_attribute('aria-selected') == 'true'
    assert await selected.get_attribute('data-local-files-row') == cats[0]['name']
    await close_editor.click()
    await dialog.wait_for(state='detached')
    await editor_folder('clothes')
    assert not await saved.count()
    assert garment['name'] in await installed.inner_text()
    await installed.dblclick()
    await manager.wait_for(state='detached')
    await start.wait_for()
    assert await rows.count() == 1
    assert garment['name'] in await selected.inner_text()
    assert not await dialog.get_by_role('button', name='Restore Original').is_visible()
    await close_editor.click()
    await dialog.wait_for(state='detached')
    assert await primary.evaluate(ROOM) == home
    assert await page.evaluate(SAVED) == 0
    await editor_folder('petz')
    await check_imported_items(page, manager, workers, errors, out)
    assert not errors, errors
    return {'tools': len(tools), 'breeds': len(breeds), 'trialTick': watch['tick'], 'savedPets': 0}


async def run(args):
    if args.out:
        args.out.mkdir(exist_ok=True, parents=True)
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': False})

    class Handler(base):
        def log_message(self, *args):
            pass

    with PetzHTTPServer(('127.0.0.1', 0), Handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            async with async_playwright() as p:
                browser = await p.chromium.launch(channel='msedge' if args.browser == 'msedge' else None)
                try:
                    page = await browser.new_page(viewport={'width': 1280, 'height': 920})
                    return await check(page, f'http://127.0.0.1:{server.server_port}', args.bundle, args.out)
                except Exception:
                    if args.out:
                        await page.screenshot(path=args.out / 'failed.png')
                    print(await page.evaluate("""() => {
                        const s = window.entryModule?.applicationSession?.snapshot();
                        const editor = document.querySelector('dialog[aria-label="AI Asset Editor"] > div')?.shadowRoot;
                        return {phase:s?.phase,loading:s?.loading,error:s?.error?.message,tick:s?.application?.tick,
                            editor:editor?.querySelector('[role=status]')?.textContent,
                            dialogs:[...document.querySelectorAll('[data-native-dialog-id]')].map(d=>d.dataset.nativeDialogId)};
                    }"""), flush=True)
                    raise
                finally:
                    await browser.close()
        finally:
            server.shutdown()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--bundle', required=True, type=Path)
    parser.add_argument('--out', type=Path)
    parser.add_argument('--browser', choices=['chromium', 'msedge'], default='chromium')
    print(json.dumps(asyncio.run(run(parser.parse_args()))), flush=True)
