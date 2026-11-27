import hashlib
import json
from pathlib import Path
import unittest
from unittest.mock import Mock, call, patch

from deploy import check_oddballz_image as probe


class OddballzImageTests(unittest.TestCase):
    def test_cli_names_the_browser_to_open_and_chromium_is_the_default(self):
        origin = 'http://127.0.0.1:18080'
        command = ['check_oddballz_image', '--url', origin, '--mode', 'enabled', '--browser']
        for tail, expected in [([], ('chromium', None)), (['--browser-name', 'chromium'], ('chromium', None)),
                               (['--browser-name', 'firefox'], ('firefox', None)),
                               (['--browser-name', 'firefox', '--out', '/out/oddballz-firefox'],
                                ('firefox', Path('/out/oddballz-firefox')))]:
            with self.subTest(tail=tail), patch('sys.argv', command + tail), \
                    patch.object(probe, 'check') as check, patch.object(probe, 'check_browser') as browser:
                probe.main()
                check.assert_called_once()
                self.assertEqual(check.call_args.args[0], 'enabled')
                self.assertEqual(check.call_args.kwargs, {})
                browser.assert_called_once_with(origin, *expected)
        # Without --browser no browser is opened, whatever is named; an unknown browser and the removed roster option
        # are refused before anything is asked of the image.
        with patch('sys.argv', command[:-1] + ['--browser-name', 'firefox']), \
                patch.object(probe, 'check'), patch.object(probe, 'check_browser') as browser:
            probe.main()
            browser.assert_not_called()
        for tail in (['--browser-name', 'webkit'], ['--expect-optional-eggs', 'NV']):
            with self.subTest(tail=tail), patch('sys.argv', command + tail), patch('sys.stderr'), \
                    patch.object(probe, 'check') as check, self.assertRaises(SystemExit):
                probe.main()
            check.assert_not_called()

    def test_browser_only_uses_existing_http_verification_and_propagates_gameplay_failure(self):
        origin = 'http://127.0.0.1:18080'
        command = ['probe', '--url', origin, '--browser-only', '--browser-name', 'firefox']
        with patch('sys.argv', command + ['--mode', 'enabled']), patch.object(probe, 'check') as integrity, \
                patch.object(probe, 'check_browser', side_effect=RuntimeError('gameplay failed')) as gameplay:
            with self.assertRaisesRegex(RuntimeError, 'gameplay failed'):
                probe.main()
            integrity.assert_not_called()
            gameplay.assert_called_once_with(origin, 'firefox', None)
        with patch('sys.argv', command), patch('sys.stderr'), patch.object(probe, 'check_browser') as gameplay:
            with self.assertRaises(SystemExit):
                probe.main()
            gameplay.assert_not_called()

    def test_each_browser_is_launched_by_its_own_name_and_only_chromium_gets_chromium_switches(self):
        playwright = Mock()
        self.assertIs(probe.launch_browser(playwright, 'chromium', 15000), playwright.chromium.launch.return_value)
        playwright.chromium.launch.assert_called_once_with(headless=True, timeout=15000, args=['--disable-gpu'])
        playwright.firefox.launch.assert_not_called()
        self.assertIs(probe.launch_browser(playwright, 'firefox', 9000), playwright.firefox.launch.return_value)
        playwright.firefox.launch.assert_called_once_with(headless=True, timeout=9000)
        playwright.chromium.launch.assert_called_once()
        with self.assertRaisesRegex(ValueError, 'Unsupported browser: webkit'):
            probe.launch_browser(playwright, 'webkit', 1000)
        playwright.webkit.launch.assert_not_called()

    def test_a_failed_start_reports_what_the_program_saw_and_what_the_page_recorded(self):
        seen = {'page errors': ['TypeError: x is not a function\n    at draw (app.js:1:2)'],
                'answers of 400 and over': ['404 http://127.0.0.1:18080/oddballz/missing.js'], 'workers': []}
        state = {'userAgent': 'Mozilla/5.0 Firefox/155.0', 'crossOriginIsolated': True, 'readyState': 'complete',
                 'game': {'storage': 'ready'}, 'canvas': {'hidden': True}, 'note': 'The playpen could not be drawn.',
                 'alerts': ['oddballz-playpen-note: The playpen could not be drawn.'], 'status': [],
                 'record': ['worker error: /shared/browser-picture-keep-worker.js (module): no message',
                            'console.error: Error: Cannot rebuild\n    at unpack (keep.js:3:4)']}
        text = probe.failure_report('Firefox', 'http://127.0.0.1:18080/oddballz/', TimeoutError('Timeout 85000ms exceeded'),
                                    seen, state, '/out/oddballz-firefox/failure.png')
        for line in ['--- Oddballz Firefox failure: TimeoutError: Timeout 85000ms exceeded',
                     'page address: http://127.0.0.1:18080/oddballz/', 'page errors (1):',
                     '  TypeError: x is not a function', 'answers of 400 and over (1):',
                     '  404 http://127.0.0.1:18080/oddballz/missing.js', 'workers (0):',
                     'userAgent: "Mozilla/5.0 Firefox/155.0"', 'note: "The playpen could not be drawn."',
                     'failure window and alerts (1):', '  oddballz-playpen-note: The playpen could not be drawn.',
                     "the page's own record (2):",
                     '  worker error: /shared/browser-picture-keep-worker.js (module): no message',
                     '  console.error: Error: Cannot rebuild\n        at unpack (keep.js:3:4)',
                     'picture: /out/oddballz-firefox/failure.png']:
            self.assertIn(line, text)
        # A page that no longer answers still leaves what the checking program saw.
        unread = probe.failure_report('Firefox', 'about:blank', RuntimeError('closed'), seen, None, 'not kept (no --out)')
        self.assertIn('page state: could not be read', unread)
        self.assertIn('  404 http://127.0.0.1:18080/oddballz/missing.js', unread)

    def test_first_walret_visit_requires_a_new_committed_profile_even_when_the_hatch_succeeded(self):
        first = dict(date=[None]*3, navigationDate=[30, 11, 126], sampleDate=[1, 12, 126], alert=None)
        for opening_date in (first['navigationDate'], first['sampleDate']):
            probe.verify_first_visit_saved(first, dict(first, date=opening_date))
        for pre, post in [
            (first, first),  # no write, or a write to another egg
            (first, dict(first, date=[1, 12, None])),
            (first, dict(first, date=[29, 11, 126])),
            (dict(first, date=first['sampleDate']), dict(first, date=first['sampleDate'])),
            (first, dict(first, date=first['sampleDate'], alert='Saved progress is unavailable.')),
        ]:
            with self.subTest(pre=pre, post=post), self.assertRaisesRegex(ValueError, 'Walret'):
                probe.verify_first_visit_saved(pre, post)

    def test_browser_walret_hatch_requires_ordered_grip_release_and_visible_post_birth_frame(self):
        initial = dict(size=[900, 600], updates=2)
        picked = dict(updates=5, egg='WA', cursor='1000', creature='')
        carried = dict(picked, updates=28, cursor='1005')
        released = dict(picked, updates=29)
        hatched = dict(released, updates=160, states='9,32', frame='2406', creature='-5,60,40,110')
        phases = [picked, carried, released, hatched]
        probe.verify_hatch(initial, *phases)
        for index, change in [(0, dict(egg='HK')), (1, dict(cursor='1000')),
                              (2, dict(updates=28)), (2, dict(cursor='1005')),
                              (1, dict(creature='0,0,5,5')), (3, dict(states='28,83')),
                              (3, dict(frame='')), (3, dict(creature='901,60,905,110')),
                              (3, dict(creature='20,20,20,40'))]:
            bad = phases.copy()
            bad[index] = {**bad[index], **change}
            with self.subTest(index=index, change=change), self.assertRaises(ValueError):
                probe.verify_hatch(initial, *bad)

    def test_release_can_already_show_walret_emerging_or_fully_hatched(self):
        initial = dict(size=[1280, 757], updates=8)
        picked = dict(updates=13, egg='WA', cursor='1040', states='28,84', frame='', creature='')
        carried = dict(picked, updates=39, cursor='1005')
        emerging = dict(carried, updates=44, cursor='1000', states='28,83',
                        frame='126', creature='494,406,536,448')
        hatched = dict(emerging, updates=52, states='9,32', frame='134', creature='466,424,554,529')
        probe.verify_hatch(initial, picked, carried, emerging, hatched)
        probe.verify_hatch(initial, picked, carried, hatched, hatched)
        with self.assertRaises(ValueError):
            probe.verify_hatch(initial, picked, carried, emerging, dict(hatched, updates=44))
        with self.assertRaises(ValueError):
            probe.verify_hatch(initial, picked, carried, emerging, emerging)

    def test_carried_walret_pixels_follow_the_grip_in_both_directions(self):
        for origin, target in ((200, 600), (600, 200)):
            with self.subTest(origin=origin):
                bounds = f'{target-30},250,{target+30},350'
                probe.verify_visible_carry([origin, 300], target, [target+3, 320], '12,35', bounds)
                for point, states, rect in [(None, '12,35', bounds), ([origin+1, 300], '12,35', bounds),
                                            ([target, 320], '9,32', bounds), ([target, 350], '12,35', bounds),
                                            ([target, 320], '12,35', '20,270,100,350')]:
                    with self.subTest(point=point, states=states, rect=rect), self.assertRaisesRegex(ValueError, 'follow'):
                        probe.verify_visible_carry([origin, 300], target, point, states, rect)

    def test_right_grip_retries_a_missed_pixel_and_releases_on_measurement_failure(self):
        for moved in ([602, 310], None):
            with self.subTest(moved=moved):
                page, canvas, move = Mock(), Mock(), Mock()
                page.evaluate.side_effect = [[205, 310], [210, 310]]
                canvas.evaluate.side_effect = [[moved, '2,35', '580,280,640,350'], ['WA', '7,23', [600, 320]]]
                states = iter(['9,32', '2,35'])
                attrs = {'data-updates': '120', 'data-shelf': '800,240', 'height': '600'}
                canvas.get_attribute.side_effect = lambda key, **_: next(states) if key == 'data-states' else attrs[key]
                if moved:
                    result = probe.carry_visible_walret(page, canvas, move, lambda: 1000)
                    self.assertEqual(result, {'pickedPixel': [210, 310], 'carriedPixel': moved, 'releasedPixel': [600, 320]})
                else:
                    with self.assertRaisesRegex(ValueError, 'follow'):
                        probe.carry_visible_walret(page, canvas, move, lambda: 1000)
                self.assertEqual(page.mouse.method_calls, [call.down(button='right'), call.up(button='right')] * 2)
                self.assertEqual(move.call_args_list, [call(205, 310), call(210, 310), call(600, 300)])

    def test_floor_release_rejects_a_missing_or_still_held_walret_after_visible_carry(self):
        for released in (['WA', '7,23', None], ['WA', '2,35', [603, 311]],
                         ['HK', '7,23', [603, 311]], ['WA', '', [603, 311]]):
            page, canvas = Mock(), Mock()
            page.evaluate.return_value = [210, 310]
            canvas.evaluate.side_effect = [[[602, 310], '2,35', '580,280,640,350'], released]
            attrs = {'data-updates': '120', 'data-states': '2,35', 'data-shelf': '800,240', 'height': '600'}
            canvas.get_attribute.side_effect = lambda key, **_: attrs[key]
            with self.subTest(released=released), self.assertRaisesRegex(ValueError, 'floor release'):
                probe.carry_visible_walret(page, canvas, Mock(), lambda: 1000)
            self.assertEqual(page.mouse.method_calls, [call.down(button='right'), call.up(button='right')])

    def test_welcome_page_is_closed_with_play_or_was_skipped(self):
        for state, clicks in (('open', 1), ('skipped', 0)):
            page = Mock()
            page.wait_for_function.return_value.json_value.return_value = state
            page.locator.return_value.count.return_value = 2
            with self.subTest(state=state):
                self.assertEqual(probe.pass_welcome(page, lambda: 1000), state)
                self.assertEqual(page.locator.call_args_list,
                                 [call('#oddballz-welcome-dialog [data-intro-entry]'), call('#oddballz-welcome-play')] * clicks)
                self.assertEqual(page.locator.return_value.click.call_count, clicks)
                self.assertEqual(page.wait_for_function.call_count, 1 + clicks)
        # An open page without Oddballz's changelog: the image lacks the dated files or their address.
        page = Mock()
        page.wait_for_function.return_value.json_value.return_value = 'open'
        page.locator.return_value.count.return_value = 0
        with self.assertRaisesRegex(ValueError, 'no changelog'):
            probe.pass_welcome(page, lambda: 1000)
        page.locator.return_value.click.assert_not_called()
        page = Mock()
        page.wait_for_function.return_value.json_value.return_value = 'closed'
        with self.assertRaisesRegex(ValueError, 'Welcome page state'):
            probe.pass_welcome(page, lambda: 1000)

    def test_browser_stage_requires_painted_tray_after_updates_with_no_egg_out(self):
        sample = dict(updates=2, stage='720x480', size=[720, 480], shelf='410,185',
                      inBounds=True, colours=24, canvasReceivesPointer=True, note='', egg='', creature='', frame='')
        probe.verify_stage(sample)
        for change in [dict(updates=1), dict(stage='375x300'), dict(inBounds=False),
                       dict(colours=0), dict(colours=1), dict(canvasReceivesPointer=False), dict(egg='WA'), dict(frame='0'),
                       dict(creature='1,2,3,4'), dict(note='Loading')]:
            with self.subTest(change=change), self.assertRaisesRegex(ValueError, 'initial Oddballz stage'):
                probe.verify_stage({**sample, **change})

    def test_legacy_crate_is_identified_before_examining_eggs(self):
        with self.assertRaisesRegex(ValueError, 'modern Oddballz playpen'):
            probe.verify_manifest({'format': 'oddballz-bundle-v1'})

    def test_enabled_checks_resource_bytes_and_egg_ownership(self):
        payload = b'fixture header'
        digest = hashlib.sha256(payload).hexdigest()
        converted = {'format': 'petz-help-v1', 'source': {'hlp': {'name': 'ODDZHELP.HLP', 'size': probe.HELP_SIZE, 'sha256': probe.HELP_SHA}},
                     'topics': [{'title': 'Oddballz Online Help'}], 'bitmaps': [{'name': 'bm0', 'jxl': 'UFpKWA=='}]}
        help_bytes = json.dumps(converted).encode()
        help_sha = hashlib.sha256(help_bytes).hexdigest()
        help_key = probe.HELP_ITEM
        help_row = dict(file=help_sha+'.bin', size=len(help_bytes), sha256=help_sha, source={'disk':'ODDZHELP.HLP'})
        installed = [{'code': code, 'tray': tray, 'slot': slot} for code, (tray, slot) in probe.EGGS.items()]
        self.assertEqual(len(installed), 13)
        manifest = dict(format='oddballz-bundle-v1', stageContents=1, eggs=installed, hatchable=list(installed),
                        files={'creature/header': dict(file=digest+'.bin', size=len(payload), sha256=digest), help_key: help_row})
        for code in probe.EGGS:
            manifest['files'][f'cat-waves/{code}/voice'] = dict(file=digest+'.bin', size=len(payload), sha256=digest,
                                                                 voice={'waves': 1, 'size': 1})
        for key, number in probe.PHOTO_PICTURES:
            manifest['files'][key] = dict(file=digest+'.bin', size=len(payload), sha256=digest, picture={'size': 1, 'sha256': digest},
                                          source={'game': 'petz', 'module': 'program', 'type': 2, 'name': number, 'path': f'bitmaps/{number}.jxl'})
        routes = {'/games/': ('text/html', b'<a data-game="oddballz">'),
                  '/oddballz/': ('text/html', b'<canvas id="oddballz-playpen">'),
                  probe.BUNDLE+digest+'.bin': ('application/octet-stream', payload),
                  probe.BUNDLE+help_sha+'.bin': ('application/octet-stream', help_bytes)}

        def get(path, limit):
            mime, body = (('application/json', json.dumps(manifest).encode())
                          if path == probe.BUNDLE+'manifest.json' else routes[path])
            self.assertLessEqual(len(body), limit)
            return 200, mime, body

        brain_bytes = b'fixture brain defaults'
        brain_sha = hashlib.sha256(brain_bytes).hexdigest()
        brain_key = 'brain/defaults'
        manifest['brain'] = {'file': brain_key}
        manifest['files'][brain_key] = dict(file=brain_sha+'.bin', size=len(brain_bytes), sha256=brain_sha)
        routes[probe.BUNDLE+brain_sha+'.bin'] = ('application/octet-stream', brain_bytes)
        grub_bytes = b'fixture food script'
        grub_sha = hashlib.sha256(grub_bytes).hexdigest()
        with patch.multiple(probe, HEADER_SHA=digest, HEADER_SIZE=len(payload), GRUB_SHA=grub_sha, GRUB_SIZE=len(grub_bytes),
                            BRAIN_SHA=brain_sha, BRAIN_SIZE=len(brain_bytes)):
            with self.assertRaisesRegex(ValueError, 'food catalog'):
                probe.check('enabled', get)
            foods = [dict(type=n, model=model, sound=sound, textures=[]) for n, model, sound in (
                (9, 'GRUB1', 'GR_SND'), (10, 'GRUB2', 'GR_SND'), (11, 'GRUB3', 'GR_SND'),
                (12, 'EYE', 'EY_SND'), (13, 'EYE', 'EY_SND'))]
            manifest['foods'] = foods[::-1]
            with self.assertRaisesRegex(ValueError, 'food catalog'):
                probe.check('enabled', get)
            manifest['foods'] = foods
            with self.assertRaisesRegex(ValueError, 'GRUB.scp'):
                probe.check('enabled', get)
            grub_row = dict(file=grub_sha+'.bin', size=len(grub_bytes), sha256=grub_sha,
                            resource=dict(size=len(grub_bytes), sha256=grub_sha),
                            source=dict(module='common/base', type='SCP', name='GRUB', path='scripts/GRUB.scp'))
            manifest['files']['food/scripts'] = {**grub_row, 'source': {}}
            with self.assertRaisesRegex(ValueError, 'GRUB.scp'):
                probe.check('enabled', get)
            manifest['files']['food/scripts'] = grub_row
            routes[probe.BUNDLE+grub_sha+'.bin'] = ('application/octet-stream', grub_bytes[::-1])
            with self.assertRaisesRegex(ValueError, 'GRUB.scp'):
                probe.check('enabled', get)
            routes[probe.BUNDLE+grub_sha+'.bin'] = ('application/octet-stream', grub_bytes)
            probe.check('enabled', get)
            for name in [None, {'file': 'food/scripts'}]:
                with self.subTest(brain=name), self.assertRaisesRegex(ValueError, 'brain'):
                    probe.verify_manifest({**manifest, 'brain': name})
            routes[probe.BUNDLE+brain_sha+'.bin'] = ('application/octet-stream', brain_bytes[::-1])
            with self.assertRaisesRegex(ValueError, 'brain'):
                probe.check('enabled', get)
            routes[probe.BUNDLE+brain_sha+'.bin'] = ('application/octet-stream', brain_bytes)
            # Every image ships all thirteen: a crate without one of the six added eggs, an egg that is listed and
            # does not hatch, an unknown egg and the removed catalog of eggs to install are all refused.
            grinnz = next(row for row in installed if row['code'] == 'GZ')
            without = [row for row in installed if row is not grinnz]
            for change in [dict(eggs=without, hatchable=without), dict(hatchable=without), dict(eggs=without),
                           dict(eggs=installed[:7], hatchable=installed[:7]),
                           dict(eggs=installed+[dict(code='ZZ', tray=2, slot=2)], hatchable=installed+[dict(code='ZZ')])]:
                with self.subTest(change=sorted(change)), self.assertRaisesRegex(ValueError, 'all thirteen eggs'):
                    probe.verify_manifest({**manifest, **change})
            with self.assertRaisesRegex(ValueError, 'removed catalog'):
                probe.verify_manifest({**manifest, 'downloads': []})
            with self.assertRaisesRegex(ValueError, 'Duplicate eggs entry'):
                probe.verify_manifest({**manifest, 'eggs': installed+[grinnz]})
            del manifest['files'][help_key]
            with self.assertRaisesRegex(ValueError, 'ODDZHELP.HLP'):
                probe.check('enabled', get)
            manifest['files'][help_key] = {**help_row, 'source': {'disk':'another.hlp'}}
            with self.assertRaisesRegex(ValueError, 'ODDZHELP.HLP'):
                probe.check('enabled', get)
            manifest['files'][help_key] = {**help_row, 'packet': 'start'}
            with self.assertRaisesRegex(ValueError, 'ODDZHELP.HLP'):
                probe.check('enabled', get)
            manifest['files'][help_key] = help_row
            routes[probe.BUNDLE+help_sha+'.bin'] = ('application/octet-stream', help_bytes[::-1])
            with self.assertRaisesRegex(ValueError, 'Served Help'):
                probe.check('enabled', get)
            # The served Help names the disk's file and carries no bitmap, only JPEG XL packages.
            for change in [{'source': {'hlp': {**converted['source']['hlp'], 'size': 1}}}, {'bitmaps': [{'name': 'bm0', 'data': 'Qk0='}]}, {'topics': []}]:
                changed = json.dumps({**converted, **change}).encode()
                changed_sha = hashlib.sha256(changed).hexdigest()
                manifest['files'][help_key] = {**help_row, 'file': changed_sha+'.bin', 'size': len(changed), 'sha256': changed_sha}
                routes[probe.BUNDLE+changed_sha+'.bin'] = ('application/octet-stream', changed)
                with self.subTest(change=change), self.assertRaisesRegex(ValueError, 'converted with its pictures'):
                    probe.check('enabled', get)
            manifest['files'][help_key] = help_row
            routes[probe.BUNDLE+help_sha+'.bin'] = ('application/octet-stream', help_bytes)
            for replacement in [('application/octet-stream', payload[::-1]), ('text/html', payload)]:
                routes[probe.BUNDLE+digest+'.bin'] = replacement
                with self.subTest(replacement=replacement), self.assertRaises(ValueError):
                    probe.check('enabled', get)
            for change in [dict(slot=1), dict(tray=2)]:
                with self.subTest(change=change), self.assertRaisesRegex(ValueError, 'Incorrect slot for QP'):
                    probe.verify_manifest({**manifest, 'eggs': [installed[0], {**installed[1], **change}, *installed[2:]]})
            for voice in [None, {}, {'waves': 0, 'size': 0}, {'waves': True, 'size': 1}]:
                files = {**manifest['files'], 'cat-waves/WA/voice': {**manifest['files']['cat-waves/WA/voice'], 'voice': voice}}
                with self.subTest(voice=voice), self.assertRaisesRegex(ValueError, 'Missing creature voice for WA'):
                    probe.verify_manifest({**manifest, 'files': files})
            # Each of the six added eggs needs its voice as the retail seven do.
            with self.assertRaisesRegex(ValueError, 'Missing creature voice for GZ'):
                probe.verify_manifest({**manifest, 'files': {key: row for key, row in manifest['files'].items() if key != 'cat-waves/GZ/voice'}})
            # The Photo window's six pictures: each an item of its own (not in a packet) naming its Petz 5 program bitmap.
            camera = manifest['files']['photo/camera']
            for change in [None, {**camera, 'packet': 'start'}, {key: value for key, value in camera.items() if key != 'picture'},
                           {**camera, 'source': {**camera['source'], 'name': 233}}]:
                files = {key: row for key, row in manifest['files'].items() if key != 'photo/camera'}
                if change is not None:
                    files['photo/camera'] = change
                with self.subTest(camera=change), self.assertRaisesRegex(ValueError, 'Missing Photo window picture photo/camera'):
                    probe.verify_manifest({**manifest, 'files': files})
            with self.assertRaisesRegex(ValueError, 'Missing Photo window picture photo/postcards/4'):
                probe.verify_manifest({**manifest, 'files': {key: row for key, row in manifest['files'].items() if key != 'photo/postcards/4'}})

    def test_image_page_must_start_the_compiled_oddballz_release_served_immutable_with_brotli(self):
        entry = '/releases/' + 'a' * 64 + '/oddballz-app.js'
        page = f'<link rel="stylesheet" href="/releases/{"a" * 64}/oddballz-style.css"><script type="module" src="{entry}"></script>'.encode()
        good = {'Content-Encoding': 'br', 'Cache-Control': 'public, max-age=31536000, immutable'}
        asked = []

        def request(path, limit, headers):
            asked.append((path, headers))
            return 200, good, b'compiled'

        probe.verify_release_page(page, request)
        self.assertEqual(asked, [(entry, {'Accept-Encoding': 'br'})])
        for source in (b'<script type="module" src="/oddballz/app.js"></script>',
                       page + b'<script type="module" src="/oddballz/app.js"></script>',
                       page + b'<link rel="stylesheet" href="/oddballz/style.css">'):
            with self.subTest(page=source), self.assertRaisesRegex(ValueError, 'does not start the compiled'):
                probe.verify_release_page(source, request)
        for status, headers, body in ((404, good, b'x'), (200, {**good, 'Cache-Control': 'no-cache'}, b'x'),
                                      (200, {'Cache-Control': good['Cache-Control']}, b'x'), (200, good, b'')):
            with self.subTest(status=status, headers=headers, body=body), self.assertRaisesRegex(ValueError, 'immutable release file'):
                probe.verify_release_page(page, lambda path, limit, asked: (status, headers, body))

    def test_disabled_requires_404_including_the_known_real_blob(self):
        paths = []

        def absent(path, limit):
            paths.append(path)
            return 404, 'application/json', b'{}'

        probe.check('disabled', absent)
        self.assertEqual(paths, ['/games/', '/oddballz/', probe.BUNDLE+'manifest.json',
                                 probe.BUNDLE+probe.HEADER_SHA+'.bin',
                                 probe.BUNDLE+probe.GRUB_SHA+'.bin', probe.BUNDLE+probe.BRAIN_SHA+'.bin'])
        for status in (200, 302, 403, 500):
            with self.subTest(status=status), self.assertRaisesRegex(ValueError, 'expected 404'):
                probe.check('disabled', lambda path, limit: (status if path == paths[-1] else 404, 'text/html', b''))
