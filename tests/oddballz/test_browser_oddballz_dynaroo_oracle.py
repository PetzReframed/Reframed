"""Acceptance of the public canvas against the Dynaroo indexed render controls."""
import unittest
import io
import traceback
import tempfile
import struct
import zlib
from hashlib import sha256
from contextlib import ExitStack, redirect_stderr, redirect_stdout
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock, patch
from tests.oddballz import check_browser_oddballz_playpen as checker

from tests.oddballz.check_browser_oddballz_playpen import capture_failure, verify_installed_eggs, verify_hatch_render, verify_pickup_waves, verify_switch_pixels, verify_walret_grub_reward, walret_grub_response, walret_offer_point, walret_ready_for_grub
from tests.oddballz.check_browser_oddballz_playpen import stock_egg_brain_resources, verify_egg_brain_delivery
from tests.oddballz.check_browser_oddballz_playpen import verify_funnel_hint, verify_info_tap, walret_touch_points
from tools.oddballz.assets.tree import TREE_ROOT


class HostedBrowserScopeTests(unittest.TestCase):
    def test_visible_walret_info_requires_the_returned_name_breed_and_age_band(self):
        checker.verify_walret_info('Walret', 'Wally', 'Just Hatched', 'Wally', 'Just Hatched')
        checker.verify_walret_info('Walret', 'Renamed', 'Baby', 'Renamed', 'Baby')
        for breed, name, age in [('Honker', 'Renamed', 'Baby'), ('Walret', 'Wally', 'Baby'),
                                 ('Walret', 'Renamed', 'Just Hatched')]:
            with self.subTest(breed=breed, name=name, age=age), self.assertRaises(AssertionError):
                checker.verify_walret_info(breed, name, age, 'Renamed', 'Baby')

    def test_reloading_a_named_active_walret_requires_the_live_visit_to_reach_the_next_session(self):
        name = 'Wally from the Playpen'
        title = f'"{name}" the Walret'
        active = dict(egg='WA', creature='430,250,510,350', states='5,14')
        empty = dict(egg='', creature='', states='28,84')
        before = dict(age=7, day=20, name=name, paint=True, brain=[3960, 716, 600], tricks=[[25, 255, 35]])
        after = dict(before, age=13)
        def check(source=active, shown=title, previous=before, home=empty, stored=after):
            checker.verify_active_walret_reload(source, shown, previous, home, 'Oddballz Playpen', stored, name)
        check()
        for change in [dict(source=dict(active, states='28,83')), dict(shown='"Walret" Breed Oddballz'),
                       dict(previous=after), dict(home=active), dict(stored=before), dict(stored=dict(after, name='Wally')),
                       dict(stored=dict(after, tricks=[[25, 255, 10]])), dict(stored=dict(after, paint=False))]:
            with self.subTest(change=change), self.assertRaises(AssertionError):
                check(**change)

    def test_phone_funnel_secondary_release_keeps_one_live_finger_until_name_relinquishes_canvas_capture(self):
        checker.verify_phone_funnel_handoff([1, True], [1, False])
        for release, prompt in (([0, False], [0, False]), ([1, False], [1, False]),
                                ([1, True], [1, True]), ([1, True], [0, False])):
            with self.subTest(release=release, prompt=prompt), self.assertRaisesRegex(AssertionError, 'finger ownership'):
                checker.verify_phone_funnel_handoff(release, prompt)

    def test_phone_zott_name_is_saved_only_to_the_returned_slot(self):
        zott = ['Phone Zott', 0, 19]
        walret = [None, 0, 18]
        checker.verify_phone_zott_name({'1/3': zott, '1/6': walret}, 'Phone Zott')
        for slots in ({'1/3': walret, '1/6': zott}, {'1/3': zott, '1/6': zott},
                      {'1/3': ['Phone Zott', 1, 19], '1/6': walret},
                      {'1/3': zott, '1/6': [None, 0, 19]}):
            with self.subTest(slots=slots), self.assertRaisesRegex(AssertionError, 'Zott first return'):
                checker.verify_phone_zott_name(slots, 'Phone Zott')

    def test_phone_zott_requires_active_petting_carry_and_no_new_egg_under_the_remaining_finger(self):
        stroke = dict(egg='AN', creature='210,200,260,270', states='6,48')
        held = dict(stroke, states='10,35')
        home = dict(egg='', creature='', states='28,84')
        proof = dict(stroke=stroke, held=held, remaining=[1, True], home=home, after=home, fingers=1)
        checker.verify_phone_zott_return(**proof)
        for change in [dict(stroke=dict(stroke, states='6,49')), dict(held=dict(held, egg='WA')),
                       dict(held=stroke), dict(remaining=[2, True]), dict(after=dict(home, egg='AN')),
                       dict(home=held), dict(fingers=0)]:
            with self.subTest(change=change), self.assertRaises(AssertionError):
                checker.verify_phone_zott_return(**(proof | change))

    def test_shelf_hit_coordinates_use_first_named_frame_and_first_base(self):
        frames = [(b'ShlfA', (10, 20, 100, 100)), (b'Camera', (30, 40, 40, 60)),
                  (b'Camera', (60, 70, 80, 80)), (b'ShlfA', (0, 0, 110, 100))]
        table = bytearray(12 + 40 * len(frames))
        struct.pack_into('<H', table, 4, len(frames))
        for index, (name, bounds) in enumerate(frames):
            struct.pack_into('<4h8x16s', table, 12 + 40 * index, *bounds, name)
        with tempfile.TemporaryDirectory() as directory:
            folder = Path(directory)
            (folder / 'manifest.json').write_text('{"files":{"filmstrips/SHLF.flh":{"file":"shelf.flh"}}}', encoding='utf-8')
            (folder / 'shelf.flh').write_bytes(table)
            self.assertEqual(checker.shelf_frame_middle(folder, 'Camera'), (25, 30))

    def test_checker_cuts_a_literal_item_out_of_its_packet_and_checks_it(self):
        from tools.petz.bundle_jxl import form
        table, other, picture = b'frame table bytes', b'another literal item', bytes(range(40))
        # The byte file: a picture's place, the table, a sound's place, the other item (bundle.py _pack).
        data = bytes(len(picture)) + table + bytes(30) + other
        places = [(0, len(picture), 'p' * 64), (len(picture) + len(table), 30, 's' * 64)]
        packed = form(data, places, {}, {'p' * 64: (0, b'PZJX stand-in package'), 's' * 64: (2, b'PZSF stand-in')})
        row = lambda offset, item: dict(packet='start', offset=offset, size=len(item), sha256=sha256(item).hexdigest())
        base = 'https://playpen.example/api/oddballz/bundle/'
        banks = {'SDB': (dict(module='eggs/JESTER/odd'), table, base + sha256(table).hexdigest() + '.bin'),
                 'RDB': (dict(module='eggs/JESTER/odx'), other, base + sha256(other).hexdigest() + '.bin')}
        tables = {'SDB': 'brain/eggs/JE/sdb', 'RDB': 'brain/eggs/JE/rdb'}
        files = {'filmstrips/SHLF.flh': row(len(picture), table), 'tips/564': row(len(data) - len(other), other),
                 'textures/A.bmp': row(0, picture), 'whole': dict(file='whole.bin'),
                 tables['SDB']: dict(row(len(picture), table), source=banks['SDB'][0]),
                 tables['RDB']: dict(row(len(data) - len(other), other), source=banks['RDB'][0])}
        manifest = dict(files=files, hatchable=[dict(code='JE', brainTables=tables)],
                        packets={'start': dict(file='packet.bin', size=len(packed), sha256=sha256(packed).hexdigest(), bytes=len(data))})
        self.assertEqual((checker.item_file(manifest, 'tips/564'), checker.item_file(manifest, 'whole')), ('packet.bin', 'whole.bin'))
        self.assertEqual(checker.packed_item(manifest, 'filmstrips/SHLF.flh', packed), table)
        self.assertEqual(checker.packed_item(manifest, 'tips/564', packed), other)
        self.assertEqual(checker.packed_item(manifest, 'whole', b'as served'), b'as served')
        at = packed.index(other)
        for key, served in [('textures/A.bmp', packed),  # a picture travels as a package: not a literal item
                            ('tips/564', packed[:at] + b'A' + packed[at + 1:]), ('tips/564', b'')]:
            with self.subTest(key=key, size=len(served)), self.assertRaises(AssertionError):
                checker.packed_item(manifest, key, served)
        # A packet that is the byte file itself.
        plain = dict(files={'tips/564': row(len(table), other)}, packets={'start': dict(file='plain.bin')})
        self.assertEqual(checker.packed_item(plain, 'tips/564', table + other), other)
        # An egg's Brain tables are read out of the packet that was served, and must be the originals.
        verify_egg_brain_delivery('JE', manifest, banks, {base + 'packet.bin': packed})
        swapped = dict(files, **{tables['SDB']: dict(files[tables['RDB']], source=banks['SDB'][0])})
        for changed, received in [(manifest, {}), (manifest, {banks['SDB'][2]: table, banks['RDB'][2]: other}),
                                  (dict(manifest, files=swapped), {base + 'packet.bin': packed})]:
            with self.assertRaises(AssertionError):
                verify_egg_brain_delivery('JE', changed, banks, received)

    def test_album_download_requires_the_stored_jxl_bytes_and_viewed_pixels(self):
        # The hosted browser supplies the storage digest and a real decoder result.
        data = b'\xff\x0aexample'
        digest = sha256(data).hexdigest()
        viewed = dict(size=[2, 2], rgbaSha256=sha256(bytes(range(16))).hexdigest())
        self.assertEqual(checker.verify_photo_download(data, digest, dict(viewed), viewed), digest)
        with self.assertRaisesRegex(AssertionError, 'must download JPEG XL'):
            checker.verify_photo_download(b'BM', digest, viewed, viewed)
        with self.assertRaisesRegex(AssertionError, 'in browser storage'):
            checker.verify_photo_download(data + b'x', digest, viewed, viewed)
        for decoded in [dict(viewed, size=[4, 1]), dict(viewed, rgbaSha256='0' * 64)]:
            with self.assertRaisesRegex(AssertionError, 'differs from gallery viewer'):
                checker.verify_photo_download(data, digest, decoded, viewed)

    def test_stage_pins_receive_the_fixed_browser_date_or_the_chooser_snapshot(self):
        chooser_time = '2026-11-19T00:00:01.000Z'
        runs = [{'sizes': [[375,300]], 'startupSeed': 0}, {'sizes': [[800,600]], 'civilTime': chooser_time, 'startupSeed': 0xffff}]
        with patch.object(checker.subprocess, 'run', return_value=SimpleNamespace(returncode=0, stdout='[]')) as replay:
            checker.pins(Path('prepared'), runs)
        passed = checker.json.loads(replay.call_args.args[0][-1])
        self.assertEqual([run['civilTime'] for run in passed], [checker.LEGACY_CIVIL_TIME, chooser_time])
        self.assertEqual([run['startupSeed'] for run in passed], [0, 0xffff])
        self.assertNotIn('civilTime', runs[0])

    def test_about_credit_oracle_preserves_order_and_spaces_between_native_endpoints(self):
        strings = {str(i): f'Credit {i}' for i in range(1400,1511)}
        strings.update({'1400':'Oddballz was Created by','1402':' ', '1410':'     André Burgoyne',
                        '1510':'*No animals were harmed in the making of this product.*'})
        rows = list(strings.values())
        self.assertEqual(checker.verify_about_credits('\n'.join(rows), strings)['rows'], 111)
        for changed in [rows[:-1], [s.strip() for s in rows], rows[:10]+[rows[11],rows[10]]+rows[12:]]:
            with self.subTest(rows=len(changed)), self.assertRaises(AssertionError):
                checker.verify_about_credits('\n'.join(changed), strings)

    def test_webkit_window_grips_retail_and_toy_copies_get_independent_outcomes_from_one_preparation(self):
        args = SimpleNamespace(touch_info=True,browser='chromium',out=None)
        retail_slots = [('DI',8),('HK',1),('LP',10),('AE',9),('QP',2),('WA',7),('AN',4)]
        manifest = {'stageContents':1,'files':{'cursors':{'file':'cursor-fixture.bin'}},
                    'eggs':[{'code':code,'tray':1,'slot':slot} for code,slot in retail_slots]}
        for fail_webkit, fail_grips, fail_retail, fail_toys in [(True,False,False,False),(False,True,False,False),(False,False,True,False),
                                                                (False,False,False,True),(True,True,True,True)]:
            with self.subTest(webkit=fail_webkit,grips=fail_grips,retail=fail_retail,toys=fail_toys), ExitStack() as stack:
                output = stack.enter_context(redirect_stdout(io.StringIO()))
                stack.enter_context(redirect_stderr(io.StringIO()))
                engines = Mock()
                webkit_error, retail_error = AssertionError('webkit failure'), RuntimeError('retail failure')
                toys_error, grips_error = ValueError('toy copies failure'), LookupError('window grips failure')
                def fail_launch(**kwargs):
                    raise webkit_error
                def fail_grub(*args):
                    raise retail_error
                def fail_copies(*args):
                    raise toys_error
                def fail_resize(*args):
                    raise grips_error
                if fail_webkit:
                    engines.webkit.launch.side_effect = fail_launch
                def mock(name, **kwargs):
                    return stack.enter_context(patch.object(checker,name,**kwargs))
                phone=mock('phone_info_tap',return_value={'closed':True,'emptyCameraNotice':True,'roboPogoFollowReload':{'saved':2,'restored':2}})
                middle = mock('shelf_frame_middle',return_value=(15,8))
                retail = mock('modern_grub',side_effect=fail_grub if fail_retail else None,return_value={})
                hatch = mock('modern_hatch',side_effect=lambda *given: {'grinnz': {}} if given[5] == 'HK' else {})
                added = mock('hatch_installed_egg',return_value={})
                # The Welcome page is a scope of its own between the taps and the hatching (stood in for here).
                welcome = mock('welcome_page',return_value={})
                # So is Local Files and backup (a scope of check_modern_browsers), stood in for too.
                local_files = mock('local_files_backup',return_value={})
                # Window grips, the scope after it, is stood in for too, and fails on its own or with the others.
                grips = mock('window_grips',side_effect=fail_resize if fail_grips else None,return_value={})
                # And several creatures out (another scope), stood in for too.
                several = mock('several_creatures',return_value={})
                # Toy copies, the last scope, is stood in for too, and fails on its own or with the others.
                copies = mock('toy_copies',side_effect=fail_copies if fail_toys else None,return_value={})
                mock('phone_walret_return',return_value={})
                mock('durable_walret',return_value={})
                # In the order the scopes run: the taps, Window grips, the retail hatching, Toy copies.
                expected = [e for failed,e in [(fail_webkit,webkit_error),(fail_grips,grips_error),
                                               (fail_retail,retail_error),(fail_toys,toys_error)] if failed]
                try:
                    checker.check_modern_browsers(engines,args,'same-origin',Path('same-export'),manifest,{})
                except Exception as raised:
                    self.assertIs(type(raised),ExceptionGroup if len(expected)>1 else type(expected[0]))
                    actual = raised.exceptions if isinstance(raised,ExceptionGroup) else [raised]
                    self.assertEqual(list(actual),expected)
                    for error in actual:
                        origin = traceback.extract_tb(error.__traceback__)[-1]
                        if error is webkit_error:
                            self.assertEqual((origin.name,origin.line),('fail_launch','raise webkit_error'))
                            self.assertIn('WebKit single tap',error.__notes__)
                        elif error is grips_error:
                            self.assertEqual((origin.name,origin.line),('fail_resize','raise grips_error'))
                            self.assertIn('Window grips',error.__notes__)
                        elif error is retail_error:
                            self.assertEqual((origin.name,origin.line),('fail_grub','raise retail_error'))
                            self.assertIn('Retail hatching and return',error.__notes__)
                        else:
                            self.assertEqual((origin.name,origin.line),('fail_copies','raise toys_error'))
                            self.assertIn('Toy copies',error.__notes__)
                else:
                    self.fail('A failed browser scope must propagate its original error')
                engines.chromium.launch.assert_called_once()
                engines.webkit.launch.assert_called_once()
                middle.assert_any_call(Path('same-export'),'Shlf_Button4A')
                self.assertEqual(phone.call_count,1 if fail_webkit else 2)
                self.assertTrue(all(call.kwargs['camera_middle']==(15,8) for call in phone.call_args_list))
                welcome.assert_called_once_with(engines.chromium.launch.return_value,'same-origin',None)
                local_files.assert_called_once_with(engines.chromium.launch.return_value,'same-origin',None)
                grips.assert_called_once_with(engines.chromium.launch.return_value,'same-origin',None)
                retail.assert_called_once_with(engines.chromium.launch.return_value,'same-origin',Path('same-export'),manifest,None)
                several.assert_called_once_with(engines.chromium.launch.return_value,'same-origin',Path('same-export'),manifest,None)
                copies.assert_called_once_with(engines.chromium.launch.return_value,'same-origin',Path('same-export'),None)
                if not fail_retail:
                    middle.assert_any_call(Path('same-export'),'EggD')
                    # Grinnz is hatched with the Honker; the other five added eggs always follow, each once.
                    self.assertEqual([call.args[5:] for call in hatch.call_args_list], [('DI', False), ('HK', True)])
                    self.assertEqual([call.args[4] for call in added.call_args_list], ['NV', 'SM', 'DA', 'PF', 'JE'])
                self.assertIn('Chromium single tap',output.getvalue())
                self.assertEqual('WebKit single tap' in output.getvalue(),not fail_webkit)
                self.assertEqual('Window grips' in output.getvalue(),not fail_grips)
                self.assertEqual('walretProfile' in output.getvalue(),not fail_retail)
                self.assertEqual('Toy copies' in output.getvalue(),not fail_toys)

    def test_cancellation_skips_remaining_scopes(self):
        cancelled = KeyboardInterrupt()
        pending = Mock()
        with self.assertRaises(KeyboardInterrupt) as raised:
            checker.run_browser_scopes([('interrupted',Mock(side_effect=cancelled)),('pending',pending)])
        self.assertIs(raised.exception,cancelled)
        pending.assert_not_called()


class PlaypenClockTests(unittest.TestCase):
    def test_pausing_a_busy_runner_uses_the_current_virtual_time_after_a_late_request(self):
        page = Mock()
        # ISO strings: Playwright's Python clock reads a number as Unix seconds, not the page's milliseconds.
        times = ['2026-11-18T12:05:01.001Z', '2026-11-18T12:05:01.008Z']
        page.evaluate.side_effect = times
        page.clock.pause_at.side_effect = [RuntimeError('Clock.pause_at: Cannot fast-forward to the past'), None]
        checker.paused(page)
        self.assertEqual([call.args[0] for call in page.clock.pause_at.call_args_list], times)

    def test_unrelated_clock_failure_is_preserved(self):
        page = Mock()
        page.evaluate.return_value = '2026-11-18T12:05:01.001Z'
        problem = RuntimeError('Target page closed')
        page.clock.pause_at.side_effect = problem
        with self.assertRaises(RuntimeError) as caught:
            checker.paused(page)
        self.assertIs(caught.exception, problem)
        page.clock.pause_at.assert_called_once_with('2026-11-18T12:05:01.001Z')


class PhoneWalretInputTests(unittest.TestCase):
    def test_second_hatch_requires_the_returned_profile_and_visible_walret(self):
        stored = dict(age=1, day=18, firstTime=0, name=None, brain=[3960, 716, 600])
        home = dict(states='28,84', egg=None, creature=None)
        held = dict(home, egg='WA')
        hatching = dict(held, states='28,83')
        active = dict(hatching, states='5,14', creature='110,120,180,200', visiblePoint=[130, 145])
        saved = dict(stored, age=7, day=19)
        rows = [stored, home, held, hatching, active, saved]
        checker.verify_phone_walret_second_hatch(*rows)
        for index, changes in [(0, {'age': None}), (0, {'firstTime': 1}), (0, {'brain': None}),
                               (1, {'egg': 'WA'}), (2, {'egg': 'HK'}), (3, {'states': '28,84'}),
                               (4, {'creature': ''}), (4, {'visiblePoint': None}), (4, {'states': '28,83'}), (4, {'egg': 'HK'}),
                               (5, {'age': 1}), (5, {'day': 18}), (5, {'name': 'unexpected'})]:
            with self.subTest(index=index, changes=changes), self.assertRaises(AssertionError):
                altered = rows.copy()
                altered[index] = dict(rows[index], **changes)
                checker.verify_phone_walret_second_hatch(*altered)

    def test_single_touch_opens_the_full_crate_book_between_native_updates(self):
        events = [['pointerdown','touch',True,17],['pointerup','touch',True,17]]
        book = dict(open=True,ready=True,identityHidden=True,title='Info on:  All Oddballz',breed='All Oddballz')
        verify_info_tap(17,events,17,book)
        for edges, after, shown in [
            (events,18,book), (events[:1],17,book), ([events[0],['pointerup','mouse',True,17]],17,book),
            (events,17,{**book,'open':False}), (events,17,{**book,'identityHidden':False}),
            (events,17,{**book,'breed':'Walret'}), (events,17,{**book,'title':'Info on:  How to Collect'}),
        ]:
            with self.subTest(edges=edges,after=after,shown=shown), self.assertRaises(AssertionError):
                verify_info_tap(17,edges,after,shown)

    def test_two_finger_coordinates_follow_scaled_canvas_and_fit_at_either_edge(self):
        look = dict(size=[400, 600], rect=[12, 32, 300, 450])
        for x, y in [(0, 0), (399, 599), (82, 477)]:
            with self.subTest(x=x, y=y):
                primary, nearby = walret_touch_points(look, (x, y))
                self.assertEqual([primary['id'], nearby['id']], [1, 2])
                self.assertEqual((int((primary['x']-12)/.75), int((primary['y']-32)/.75)), (x, y))
                self.assertEqual(primary['y'], nearby['y'])
                self.assertEqual(abs(primary['x'] - nearby['x']), 20)
                self.assertTrue(12 <= nearby['x'] < 312)


class FunnelHintTests(unittest.TestCase):
    def test_pickup_must_reveal_the_nonblank_authored_hint(self):
        before = dict(ink=137, mismatches=219)
        held = dict(ink=137, mismatches=0)
        verify_funnel_hint(before, held)
        for old, new in [(held, held), (before, dict(held, mismatches=1)),
                         (dict(before, ink=0), dict(held, ink=0))]:
            with self.subTest(before=old, held=new), self.assertRaises(AssertionError):
                verify_funnel_hint(old, new)


class DownloadInstallationTests(unittest.TestCase):
    @unittest.skipUnless((TREE_ROOT / 'index.json').is_file(), 'requires original egg Brain resources')
    def test_browser_egg_brain_delivery_rejects_another_egg_and_swapped_editions(self):
        banks = stock_egg_brain_resources('https://playpen.example', 'JE')
        tables = {'SDB': 'brain/eggs/JE/sdb', 'RDB': 'brain/eggs/JE/rdb'}
        files, received = {}, {}
        for kind, (source, original, url) in banks.items():
            files[tables[kind]] = dict(source=source, file=url.rsplit('/', 1)[1])
            received[url] = original
        manifest = dict(hatchable=[dict(code='JE', brainTables=tables)], files=files)
        verify_egg_brain_delivery('JE', manifest, banks, received)

        wrong_egg = (TREE_ROOT / 'eggs/GRINNZ/odx/text/GZ.rdb').read_bytes()
        with self.assertRaises(AssertionError):
            verify_egg_brain_delivery('JE', manifest, banks, {**received, banks['RDB'][2]: wrong_egg})
        swapped = {'SDB': tables['RDB'], 'RDB': tables['SDB']}
        with self.assertRaises(AssertionError):
            verify_egg_brain_delivery('JE', dict(manifest, hatchable=[dict(code='JE', brainTables=swapped)]), banks, received)

    def test_the_served_crate_is_all_thirteen_with_the_six_added_eggs_in_their_own_slots(self):
        retail = [{'code': code} for code in ('HK', 'QP', 'AN', 'WA', 'DI', 'AE', 'LP')]
        added = [dict(code=code, name=name, tray=tray, slot=slot) for code, (name, tray, slot) in checker.DOWNLOAD_SLOTS.items()]
        self.assertEqual(len(added), 6)
        rows = retail + added
        manifest = dict(eggs=rows, hatchable=rows)
        verify_installed_eggs(manifest)
        for change in (dict(downloads=[]), dict(eggs=rows[:-1]), dict(hatchable=rows[:-1]), dict(eggs=rows+[rows[0]]),
                       dict(eggs=retail), dict(eggs=rows[:-1]+[dict(rows[-1], tray=1)]),
                       dict(eggs=retail+[dict(added[0], slot=6)]+added[1:]), dict(eggs=rows+[{'code': 'ZZ'}])):
            with self.subTest(change=change), self.assertRaises(AssertionError):
                verify_installed_eggs({**manifest, **change})


class PickupWaveTests(unittest.TestCase):
    def test_accepts_either_selected_voice_followed_by_the_shelf_pull(self):
        voices = [[22050, 'egg-a'], [22050, 'egg-b']]
        pull = [22050, 'pull']
        for voice in voices:
            verify_pickup_waves([voice, pull], voices, pull)
        for heard in ([pull], [voices[0]], [pull, voices[1]], [[11025, 'egg-a'], pull],
                      [[22050, 'another egg'], pull], [voices[1], pull, pull]):
            with self.subTest(heard=heard), self.assertRaises(AssertionError):
                verify_pickup_waves(heard, voices, pull)


class WalretGrubRewardTests(unittest.TestCase):
    def setUp(self):
        self.stock = [[25, 256, 10], [25, 255, 10], [25, 254, 10],
                      [30, 253, 10], [30, 252, 10], [30, 260, 10],
                      [35, 258, 10], [35, 259, 10], [35, 257, 10]]

    def test_source_agrees_with_the_first_retained_grub_rows(self):
        from server.oddballz.tables import brain_table
        from tools.oddballz.assets.tree import TREE_ROOT
        source = TREE_ROOT / 'eggs/WALRET/odx/text/WA.rdb'
        if not source.is_file():
            self.skipTest('needs the original Walret retail table')
        rows = [[row[0], row[i], row[i + 1]] for row in brain_table(source.read_bytes())[0]
                if row[0] in (25, 30, 35) for i in (2, 5, 8)]
        self.assertEqual(sorted(rows), sorted(self.stock))

    def test_accepts_one_five_point_gain_in_either_training_row(self):
        for index in (2, 4):
            with self.subTest(index=index):
                saved = [row.copy() for row in self.stock]
                event, response, _ = saved[index]
                saved[index][2] = 15
                self.assertEqual(verify_walret_grub_reward(self.stock, saved),
                                 dict(event=event, response=response, before=10, after=15))

    def test_rejects_missing_multiple_favorite_or_reassigned_rewards(self):
        for edits in ([], [(0, 2, 15), (1, 2, 15)], [(6, 2, 15)], [(0, 1, 253)], [(0, 2, 20)]):
            with self.subTest(edits=edits), self.assertRaises(AssertionError):
                saved = [row.copy() for row in self.stock]
                for row, field, value in edits:
                    saved[row][field] = value
                verify_walret_grub_reward(self.stock, saved)

    def test_next_grub_waits_for_navigation_after_a_favorite(self):
        paint = dict(creature='1005,344,1107,500', states='5,14')
        for state in ('14,27', '7,23', '27,81', '28,83', '41,24', '34,92'):
            with self.subTest(state=state):
                self.assertFalse(walret_ready_for_grub(dict(paint, states=state)))
        self.assertFalse(walret_ready_for_grub(dict(paint, creature='')))
        self.assertTrue(walret_ready_for_grub(paint))

    def test_jar_waits_on_the_floor_if_walret_follows_the_hand(self):
        jar, moves = (1184, 695), []

        def until(predicate, description):
            states = ['14,24', '14,25', '5,14', '14,25', '7,23', '5,14', '5,14', '5,14']
            for tick, state in enumerate(states):
                data = dict(creature='820,594,921,731', states=state, updates=str(tick))
                if predicate(data):
                    return data
                if tick < 2:
                    self.assertFalse(moves)
            self.fail(description)

        result = checker.approach_walret_jar(lambda x, y: moves.append((x, y)), jar, until)
        self.assertEqual(result['updates'], '7')
        self.assertEqual(moves, [jar, (500, 360), jar])

    def test_grub_offer_counts_the_start_of_the_walk_after_a_skid(self):
        # The Jar wait samples 320 updates. The new walk starts at 370, but the
        # first locomotion frame is too late to start another 160-update wait.
        def until(predicate, description):
            path = [(259, '14,24'), (289, '14,25'), (308, '14,27'), (369, '7,23'),
                    (370, '14,24'), (469, '14,25'), (529, '14,25'), (530, '14,25')]
            for tick, state in path:
                data = dict(creature='1024,685,1134,803', states=state, cursor='1000', updates=str(tick))
                if predicate(data):
                    self.assertEqual(tick, 530)
                    return data
            self.fail(description)

        def move(x, y):
            self.fail('The hand must stay on the floor while Walret follows it.')

        self.assertIsNone(checker.approach_walret_jar(move, (1184, 695), until))

    def test_sustained_walk_returns_walret_before_offering_a_grub(self):
        moves = []

        def until(predicate, description):
            for tick in [290, 350, 449, 450]:
                data = dict(creature='673,539,756,693', states='14,25', cursor='1000', updates=str(tick))
                if predicate(data):
                    self.assertEqual(tick, 450)
                    return data
            self.fail(description)

        self.assertIsNone(checker.approach_walret_jar(lambda *point: moves.append(point), (1184, 695), until))
        self.assertEqual(moves, [])

    def test_favorite_grub_greeting_counts_toward_returning_walret_before_offering_a_grub(self):
        # Reaching a favorite Grub transitions 14,25 -> 14,53 -> 15,24 -> 14,24.
        # Both arrival before 160 updates and a one-update 15,24 bounce must still exit for funnel return.
        for path, expected_tick, expected_moves in [
            ([(403, '14,24'), (446, '14,25'), (542, '14,53'), (562, '14,53'), (563, '14,53')], 563, []),
            ([(550, '14,24'), (570, '14,53'), (703, '15,24'), (704, '14,24'), (709, '14,25'), (710, '14,25')],
             710, [(1184, 695), (500, 360)]),
        ]:
            with self.subTest(expected_tick=expected_tick):
                moves = []

                def until(predicate, description):
                    for tick, state in path:
                        data = dict(creature='776,590,866,701', states=state, cursor='1000', updates=str(tick))
                        if predicate(data):
                            self.assertEqual(tick, expected_tick)
                            return data
                    self.fail(description)

                self.assertIsNone(checker.approach_walret_jar(lambda *point: moves.append(point), (1184, 695), until))
                self.assertEqual(moves, expected_moves)

    def test_only_a_walk_interrupting_a_funnel_drop_requires_another_pickup(self):
        def replay(rows):
            def until(predicate, description):
                for tick, state, cursor in rows:
                    out = state != '28,84'
                    data = dict(updates=str(tick), states=state, cursor=cursor,
                                egg='WA' if out else '', creature='1100,550,1160,620' if out else '')
                    if predicate(data):
                        return data
                raise TimeoutError(description)

            return checker.walret_return_interrupted(until)

        drop = [(246, '1,35', '1161'), (248, '1,37', '1001'), (252, '1,37', '1000')]
        walk = [(254, '14,24', '1000'), (352, '14,25', '1000')]
        self.assertTrue(replay(drop + walk))
        self.assertFalse(replay(drop + [(262, '28,84', '1000')]))
        for missed in (walk, drop, drop + [(254, '14,24', '1004')], drop + [(253, '5,21', '1000')] + walk):
            with self.assertRaises(TimeoutError):
                replay(missed)

    def test_walret_can_switch_to_a_favorite_during_the_approach(self):
        def settled(state, cursor='1004'):
            paint = dict(updates='19', cursor=cursor, states=state, creature='120,30,200,70', frame='0')
            return walret_grub_response(paint, 18, 320, 200, settled=True)

        self.assertFalse(settled('41,24'))
        self.assertFalse(settled('41,25'))
        self.assertTrue(settled('14,24'))
        self.assertTrue(settled('41,99'))
        self.assertFalse(settled('41,99', '1000'))

    def test_holding_hand_precedes_move_and_grub_response_requires_a_later_paint(self):
        paint = dict(updates='18', cursor='1004', states='5,0', creature='270,30,350,70', frame='0')
        self.assertEqual(walret_offer_point(paint, 17, 320, 200), (319, 50))
        self.assertFalse(walret_grub_response(dict(paint, updates='19'), 18, 320, 200))
        for state in ('14,53', '41,24'):
            self.assertFalse(walret_grub_response(dict(paint, states=state), 18, 320, 200))
            self.assertTrue(walret_grub_response(dict(paint, states=state, updates='19'), 18, 320, 200))
        for changed in (dict(updates='17'), dict(states='28,84'), dict(cursor='1000'),
                        dict(creature=''), dict(frame=''), dict(creature='-50,20,-1,70'), dict(creature='10,30,10,70')):
            with self.subTest(changed=changed):
                self.assertIsNone(walret_offer_point(dict(paint, **changed), 17, 320, 200))


class FailureEvidenceTests(unittest.TestCase):
    def test_only_an_open_public_page_is_captured_with_a_bounded_timeout(self):
        page = Mock()
        page.is_closed.return_value = False
        out = Path('captures')
        error = AssertionError('missing texture')
        capture_failure(page, out, 'dynaroo', error)
        page.screenshot.assert_called_once_with(path=str(out / 'dynaroo-failure.png'), timeout=5000)
        page.is_closed.return_value = True
        capture_failure(page, out, 'dynaroo', error)
        capture_failure(page, None, 'dynaroo', error)
        self.assertEqual(page.screenshot.call_count, 1)

    def test_a_screenshot_failure_preserves_the_original_render_error(self):
        page = Mock()
        page.is_closed.return_value = False
        page.screenshot.side_effect = RuntimeError('browser exited')
        error = AssertionError('missing texture')
        capture_failure(page, Path('captures'), 'dynaroo', error)
        self.assertIn('browser exited', error.__notes__[0])


class LightSwitchPixelTests(unittest.TestCase):
    def test_transparency_shows_shelf_when_lit_and_black_when_dark(self):
        mask = [None, 0x527693, 0]
        verify_switch_pixels(mask, dict(background=0x897655, pixels=[0x656022, 0x527693, 0]), 0x897655)
        verify_switch_pixels(mask, dict(background=0, pixels=[0, 0x527693, 0]), 0, dark=0)

    def test_rejects_a_missing_switch_a_shelf_pixel_in_darkness_and_a_stale_tile(self):
        mask = [None, 0x527693, 0]
        for background, pixels in [(0, [0, 0, 0]), (0, [0x656022, 0x527693, 0]),
                                   (0x897655, [0, 0x527693, 0])]:
            with self.subTest(background=background, pixels=pixels), self.assertRaises(AssertionError):
                verify_switch_pixels(mask, dict(background=background, pixels=pixels), 0, dark=0)


class DynarooRenderOracleTests(unittest.TestCase):
    @unittest.skipUnless((TREE_ROOT / 'common/retail/animations/ODD2.bdt').is_file(), 'needs original Oddballz resources')
    def test_source_frame_attribution_across_original_base_and_retail_banks(self):
        moments = [dict(update=1, frame=121), dict(update=2, frame=122)]
        observed = [
            dict(frame=121, sourceRecord=dict(bank=1, local=23, offset=10033, size=418,
                 frameSha256='d9e562acbd572de04c62c1c15c819f8e74e12f049bdfbc7a0e99c6c7f0ad733b')),
            dict(frame=122, sourceRecord=dict(bank=2, local=0, offset=79, size=670,
                 frameSha256='8cc54e56aa289c8add31b68411e69535cd27e4ce183683f4b413a869e43cabf5')),
        ]
        refs = checker.verify_hatch_frame_sources(TREE_ROOT, moments, observed)
        self.assertEqual([r['clip'] for r in refs], ['common/base/animations/ODD1.bdt', 'common/retail/animations/ODD2.bdt'])
        for key, wrong in [('local', 1), ('bank', 1), ('frameSha256', observed[0]['sourceRecord']['frameSha256'])]:
            corrupt = {**observed[1], 'sourceRecord': {**observed[1]['sourceRecord'], key: wrong}}
            with self.subTest(key=key), self.assertRaisesRegex(ValueError, 'ODD2.bdt frame 0 differs'):
                checker.verify_hatch_frame_sources(TREE_ROOT, moments, [observed[0], corrupt])

    def setUp(self):
        self.moments = [
            dict(update=170, frame=1902, stage=[100, 100], rect='33,45,43,53', crop=[33, 45, 10, 8], hash='first'),
            dict(update=174, frame=1906, stage=[100, 100], rect='35,46,45,55', crop=[35, 46, 10, 9], hash='second'),
        ]
        self.observed = [
            dict(update=170, frame=1902, hash='first', addedPixels=0, texturePixels=16),
            dict(update=174, frame=1906, hash='second', addedPixels=4, texturePixels=8),
        ]

    def test_pose_png_contains_the_public_canvas_pixels_in_stage_order(self):
        pixels = bytes(range(24))
        moment = dict(update=174, frame=1906, crop=[35, 46, 3, 2], hash=sha256(pixels).hexdigest())
        with tempfile.TemporaryDirectory() as folder:
            out = Path(folder)
            name = checker.write_hatch_crop(out, 'dynaroo', moment, pixels)
            self.assertEqual(name, 'dynaroo-update-174-frame-1906.png')
            data = (out / name).read_bytes()
            self.assertEqual(data[:8], b'\x89PNG\r\n\x1a\n')
            self.assertEqual(struct.unpack_from('>IIBB', data, 16), (3, 2, 8, 6))
            self.assertEqual(data[37:41], b'IDAT')
            size = struct.unpack_from('>I', data, 33)[0]
            self.assertEqual(zlib.decompress(data[41:41+size]), b'\0' + pixels[:12] + b'\0' + pixels[12:])
            for invalid in [pixels[::-1], pixels[:-4]]:
                with self.subTest(size=len(invalid)), self.assertRaises(ValueError):
                    checker.write_hatch_crop(out, 'dynaroo', {**moment, 'update':175}, invalid)
            self.assertEqual(list(out.iterdir()), [out / name])

    def test_visible_contributions_can_appear_on_different_poses(self):
        self.assertEqual(verify_hatch_render(self.moments, self.observed, 'addedPixels'), (4, 16))

    def test_matching_digests_cannot_hide_a_shifted_stage_edge_crop(self):
        moments = [dict(self.moments[0], rect='-2,92,10,105', crop=[0, 92, 10, 8]),
                   dict(self.moments[1], rect='90,-2,104,9', crop=[90, 0, 10, 9])]
        self.assertEqual(verify_hatch_render(moments, self.observed, 'addedPixels'), (4, 16))
        moments[1]['crop'][0] -= 1
        with self.assertRaisesRegex(AssertionError, 'incorrect clipped hatch crop'):
            verify_hatch_render(moments, self.observed, 'addedPixels')

    def test_advancing_frame_labels_cannot_hide_a_frozen_public_hatch_image(self):
        # The crop moves by two pixels while the same sprite image is republished.
        moments = [dict(row, rect=f'{33+i*2},45,{43+i*2},53', crop=[33+i*2, 45, 10, 8], hash='stale')
                   for i, row in enumerate(self.moments)]
        replay = [dict(row, hash='stale') for row in self.observed]
        with self.assertRaisesRegex(AssertionError, 'pixels stayed frozen'):
            verify_hatch_render(moments, replay, 'addedPixels')

    def test_honker_requires_a_visible_body_and_visible_authored_texture(self):
        rows = [dict(row, bodyPixels=45) for row in self.observed]
        self.assertEqual(verify_hatch_render(self.moments, rows, 'bodyPixels'), (45, 16))
        for key in ('bodyPixels', 'texturePixels'):
            with self.subTest(key=key), self.assertRaises(AssertionError):
                verify_hatch_render(self.moments, [dict(row, **{key: 0}) for row in rows], 'bodyPixels')

    def test_render_requires_each_public_crop_and_both_material_controls(self):
        for key, value in [('hash', 'wrong image'), ('texturePixels', 0), ('addedPixels', 0), ('addedPixels', 91)]:
            rows = [dict(row, **{key: value}) for row in self.observed]
            with self.subTest(key=key, value=value), self.assertRaises(AssertionError):
                verify_hatch_render(self.moments, rows, 'addedPixels')

    def test_replay_labels_must_match_even_when_the_canvas_pixels_are_identical(self):
        for key in ['frame', 'update']:
            rows = [dict(self.observed[0]), dict(self.observed[1], **{key: self.observed[0][key]})]
            with self.subTest(key=key), self.assertRaisesRegex(AssertionError, 'replay pose'):
                verify_hatch_render(self.moments, rows, 'addedPixels')

    def test_render_requires_separate_updates_and_moving_animation(self):
        for key in ['frame', 'update']:
            frozen = [dict(moment, **{key: self.moments[0][key]}) for moment in self.moments]
            with self.subTest(key=key), self.assertRaises(AssertionError):
                verify_hatch_render(frozen, self.observed, 'addedPixels')
