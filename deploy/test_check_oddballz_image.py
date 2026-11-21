import hashlib
import json
import unittest
from unittest.mock import Mock, call, patch

from deploy import check_oddballz_image as probe


class OddballzImageTests(unittest.TestCase):
    def test_cli_parses_stock_named_and_unspecified_optional_egg_rosters(self):
        origin = 'http://127.0.0.1:18080'
        command = ['check_oddballz_image', '--url', origin, '--mode', 'enabled', '--browser']
        for tail, expected in [(['--expect-optional-eggs'], []),
                               (['--expect-optional-eggs', 'NV', 'GZ'], ['NV', 'GZ']), ([], None)]:
            with self.subTest(tail=tail), patch('sys.argv', command + tail), \
                    patch.object(probe, 'check') as check, patch.object(probe, 'check_browser') as browser:
                probe.main()
                check.assert_called_once()
                self.assertEqual(check.call_args.args[0], 'enabled')
                self.assertEqual(check.call_args.kwargs, {'expected_optional': expected})
                browser.assert_called_once_with(origin)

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
        help_bytes = b'fixture manual'
        help_sha = hashlib.sha256(help_bytes).hexdigest()
        help_key = 'help/ODDZHELP.HLP'
        help_row = dict(file=help_sha+'.bin', size=len(help_bytes), sha256=help_sha, source={'disk':'ODDZHELP.HLP'})
        optional = [{'code': code, 'tray': tray, 'slot': slot} for code, (tray, slot) in probe.OPTIONAL.items()]
        installed = [dict(code=code, tray=1, slot=slot) for code, slot in
                     [('HK', 1), ('QP', 2), ('AN', 4), ('WA', 7), ('DI', 8), ('AE', 9), ('LP', 10)]]
        installed += optional[:1]
        manifest = dict(format='oddballz-bundle-v1', stageContents=1, eggs=installed,
                        downloads=optional[1:], hatchable=list(installed),
                        files={'creature/header': dict(file=digest+'.bin', size=len(payload), sha256=digest), help_key: help_row})
        for code in [*probe.RETAIL, *probe.OPTIONAL]:
            manifest['files'][f'cat-waves/{code}/voice'] = dict(file=digest+'.bin', size=len(payload), sha256=digest,
                                                                 voice={'waves': 1, 'size': 1})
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
        with patch.multiple(probe, HEADER_SHA=digest, HEADER_SIZE=len(payload), HELP_SHA=help_sha,
                            HELP_SIZE=len(help_bytes), GRUB_SHA=grub_sha, GRUB_SIZE=len(grub_bytes),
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
            # Norvil is genuinely installed in all three catalogs. A custom image
            # can serve it, but it is absent from the standard first-start crate.
            probe.check('enabled', get, expected_optional=['NV'])
            with self.assertRaisesRegex(ValueError, 'Expected optional eggs'):
                probe.check('enabled', get, expected_optional=[])
            # Switch the same valid fixture from Norvil to tray-two Grinnz, then
            # to the standard retail crate. Each expected roster is independent.
            retail = installed[:-1]
            grinnz = next(row for row in optional if row['code'] == 'GZ')
            swapped = dict(manifest, eggs=retail+[grinnz], hatchable=retail+[grinnz],
                           downloads=[row for row in optional if row != grinnz])
            probe.verify_manifest(swapped, ['GZ'])
            with self.assertRaisesRegex(ValueError, 'Expected optional eggs'):
                probe.verify_manifest(swapped, ['NV'])
            probe.verify_manifest(dict(manifest, eggs=retail, hatchable=retail, downloads=optional), [])
            del manifest['files'][help_key]
            with self.assertRaisesRegex(ValueError, 'ODDZHELP.HLP'):
                probe.check('enabled', get)
            manifest['files'][help_key] = {**help_row, 'source': {'disk':'another.hlp'}}
            with self.assertRaisesRegex(ValueError, 'ODDZHELP.HLP'):
                probe.check('enabled', get)
            manifest['files'][help_key] = help_row
            routes[probe.BUNDLE+help_sha+'.bin'] = ('application/octet-stream', help_bytes[::-1])
            with self.assertRaisesRegex(ValueError, 'ODDZHELP.HLP'):
                probe.check('enabled', get)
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
            # A download that is not installed needs no voice in this bundle: its pack brings it.
            probe.verify_manifest({**manifest, 'files': {key: row for key, row in manifest['files'].items() if key != 'cat-waves/GZ/voice'}})
            manifest['downloads'].append(optional[0])
            with self.assertRaisesRegex(ValueError, 'creatures disagree'):
                probe.verify_manifest(manifest)
            manifest['downloads'].pop()
            manifest['eggs'] = installed[1:]
            with self.assertRaisesRegex(ValueError, 'creatures disagree'):
                probe.verify_manifest(manifest)

    def test_disabled_requires_404_including_the_known_real_blob(self):
        paths = []

        def absent(path, limit):
            paths.append(path)
            return 404, 'application/json', b'{}'

        probe.check('disabled', absent)
        self.assertEqual(paths, ['/games/', '/oddballz/', probe.BUNDLE+'manifest.json',
                                 probe.BUNDLE+probe.HEADER_SHA+'.bin', probe.BUNDLE+probe.HELP_SHA+'.bin',
                                 probe.BUNDLE+probe.GRUB_SHA+'.bin', probe.BUNDLE+probe.BRAIN_SHA+'.bin'])
        for status in (200, 302, 403, 500):
            with self.subTest(status=status), self.assertRaisesRegex(ValueError, 'expected 404'):
                probe.check('disabled', lambda path, limit: (status if path == paths[-1] else 404, 'text/html', b''))
