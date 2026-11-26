"""Case presses in the browser checks: a pet over a Case button takes the press, as it takes a player's.

Sprite_Case::RunClicks (4e17a0) acts on its buttons only while s_UserStop (66a0a4) is empty or the Case; a pet's
input claims it while the pointer is on the pet's body. The photo check pressed the Case's buttons once each, so a
pet standing over one of them stopped it. press_until
(tests/petz/check_browser_native_goto.py) waits for the button to be clear and repeats a press a pet covered; a press no
pet covered must still take. Sprite_Case::SetSize (4e2b90) also does not fold the Case while a pet of its slots is
at its Door (states 13 to 16), so the camera step waits until none is and repeats a fold the Case refused. These
tests drive press_until, and the photo check's camera step, against a scripted Case, and pin the postcard arrows'
moves the photo check expects (kept)."""
import contextlib
import hashlib
import io
import os
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import tests.petz.check_browser_native_goto as goto
from tests.petz.built_pets import names

FOLD, CAMERA = 0x3cd4, 0x3c94
# The native conditions the photo check waits for, as it writes them.
FOLDED = "R=>R.owners.world.global66ab54.execution.field3c60===2"
CAMERA_TAKEN = "R=>{const d=R.owners.world.getNativeApplicationGlobals();return d.flag28!==0||d.flag29!==0;}"


class ScriptedCase:
    """The page as the checks see it: two Case buttons (client rectangles, drawn 1:1 on the page), the Case's size
    (+3c60), DlgGlobals +28/+29, and a pet whose body covers one button from `pet_from` until `pet_until` (page
    milliseconds). A press goes to the Case only when no pet covers the point at its down and its up; a `broken`
    button never acts. A pet of the Case's slots is at its Door (state 15) from `door_from` until `door_until`, and
    the Case does not fold while it is (Sprite_Case::SetSize 4e2b90)."""
    RECTS = {FOLD: [108, 442, 127, 465], CAMERA: [82, 443, 107, 466]}

    def __init__(self, pet_on=None, pet_from=0, pet_until=0, broken=(), door_from=0, door_until=0):
        self.now, self.size, self.f28, self.f29, self.point, self.down_at, self.taken = 0, 1, 0, 0, None, None, False
        self.pet_on, self.pet_from, self.pet_until, self.broken, self.presses = pet_on, pet_from, pet_until, set(broken), []
        self.door_from, self.door_until, self.mouse = door_from, door_until, self

    def button(self, point):
        return next((offset for offset, (l, t, r, b) in self.RECTS.items() if point and l <= point[0] < r and t <= point[1] < b), None)

    def pet_over(self, point):
        return self.pet_on is not None and self.pet_from <= self.now < self.pet_until and self.button(point) == self.pet_on

    def at_door(self):
        return self.door_from <= self.now < self.door_until

    # The page and its mouse.
    def wait_for_timeout(self, milliseconds): self.now += milliseconds
    def screenshot(self, **_): pass
    def move(self, x, y): self.point = (x, y)
    def down(self): self.down_at, self.taken = self.point, self.pet_over(self.point)

    def up(self):
        pressed = self.button(self.down_at); self.taken = self.taken or self.pet_over(self.point); self.presses.append((pressed, self.taken))
        if pressed is None or self.taken or pressed in self.broken or self.button(self.point) != pressed: return
        if pressed == FOLD and not (self.size in (0, 1) and self.at_door()): self.size = 2 if self.size in (0, 1) else 0
        if pressed == CAMERA: self.f29 = 1  # Shell request 5 -> DlgGlobals +29

    # The check's poll (the press holds the button down for two updates) and tick.
    def poll(self, expression, arg=None): self.now += 100
    def tick(self): return self.now // 50

    def native(self, page, source, arg=None):
        if source is goto.BUTTON:
            l, t, r, b = self.RECTS[arg[1]]; return {'x': (l + r) / 2, 'y': (t + b) / 2, 'rect': [l, t, r, b]}
        if source is goto.PETS_AT: return [names()['maleCat']] if self.pet_over(arg) else []
        if source == FOLDED: return self.size == 2
        if source == CAMERA_TAKEN: return self.f28 != 0 or self.f29 != 0
        raise AssertionError('unscripted native source: ' + source[:60])


class PressUntilTests(unittest.TestCase):
    def press(self, case, offset, done):
        with mock.patch.object(goto, 'native', case.native):
            return goto.press_until(case, case.poll, case.tick, 'global66ab54', offset, done)

    def test_waits_until_the_pet_has_left_the_button(self):
        case = ScriptedCase(pet_on=FOLD, pet_until=3000)
        self.assertEqual(self.press(case, FOLD, lambda: case.size == 2), 1)
        self.assertEqual(case.presses, [(FOLD, False)]); self.assertGreaterEqual(case.now, 3000)

    def test_repeats_a_press_a_pet_came_over(self):
        case = ScriptedCase(pet_on=FOLD, pet_from=50, pet_until=1000)  # over the button while it is down
        self.assertEqual(self.press(case, FOLD, lambda: case.size == 2), 2)
        self.assertEqual(case.presses, [(FOLD, True), (FOLD, False)])

    def test_a_press_no_pet_covered_must_take(self):
        case = ScriptedCase(broken=[FOLD])
        with self.assertRaises(AssertionError) as caught: self.press(case, FOLD, lambda: case.size == 2)
        self.assertEqual(caught.exception.args[0]['reason'], 'the press did not take and no pet was over the button')
        self.assertEqual(len(case.presses), 1)

    def test_a_pet_that_never_leaves_fails_after_eight_presses(self):
        case = ScriptedCase(pet_on=FOLD, pet_until=10 ** 9)
        with self.assertRaises(AssertionError) as caught: self.press(case, FOLD, lambda: case.size == 2)
        self.assertEqual(caught.exception.args[0]['pets'], [names()['maleCat']]); self.assertEqual(len(case.presses), 8)


class PostcardFrameTests(unittest.TestCase):
    def test_middle_choice_without_install(self):
        from tests.petz.check_browser_native_photo import matches_middle_postcard

        with tempfile.TemporaryDirectory() as empty, mock.patch.dict(os.environ, {'PETZ_GAME_DIR': empty}):
            card = {'first': [255, 0, 0, 255, 0, 0]}
            self.assertTrue(matches_middle_postcard({'file': 0, 'card': card}))
            self.assertFalse(matches_middle_postcard({'file': 1, 'card': card}))
            self.assertFalse(matches_middle_postcard({'file': 0, 'card': {'first': [255, 0, 0, 0, 0, 0]}}))

    @unittest.skipUnless(os.environ.get('PETZ_VERIFY_RETAIL') == '1', 'optional retail comparison')
    def test_reference_matches_original_postcard(self):
        from tests.petz.check_browser_native_photo import postcard_reference

        with (Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe').open('rb') as source:
            source.seek(6631688)
            dib = source.read(396618)
        reference = postcard_reference()
        self.assertEqual(hashlib.sha256(dib).hexdigest(), reference['dibSha256'])
        self.assertEqual(list(dib[40:46]), reference['firstTwoPixelsBgr'])


class PhotoCameraTests(unittest.TestCase):
    def camera(self, case):
        import tests.petz.check_browser_native_photo as photo
        answers = {photo.SIZE: lambda: case.size, photo.RECTS: lambda: [[0, 0, 0, 0]] * 10, photo.ENABLED: lambda: [0, 0, 1, 0, 1, 0, 1, 0, 0, 0],
                   photo.FLAGS: lambda: {'f28': case.f28, 'f29': case.f29, 'dialog': None, 'photo': False},
                   photo.SLOT_STATES: lambda: [1, 15] if case.at_door() else [1, 1]}

        def native(page, source, arg=None):
            return answers[source]() if source in answers else case.native(page, source, arg)

        def wait_native(page, source, arg=None):
            for _ in range(900):
                if native(page, source, arg): return
                case.wait_for_timeout(100)
            raise AssertionError('Native condition did not complete: ' + source)
        with mock.patch.object(goto, 'native', native), mock.patch.object(photo, 'native', native), mock.patch.object(photo, 'wait_native', wait_native), contextlib.redirect_stdout(io.StringIO()):
            photo.camera(case, case.poll, case.tick, 'scripted')
        self.assertEqual((case.size, case.f29), (2, 1))
        self.assertEqual(case.presses[-1], (CAMERA, False))

    def test_camera_folds_the_case_and_presses_the_camera_past_a_pet(self):
        self.camera(ScriptedCase(pet_on=FOLD, pet_until=2000))  # a pet stands over the fold button as the step begins

    def test_camera_folds_the_case_once_no_pet_is_at_its_door(self):
        case = ScriptedCase(door_until=5000)  # the pet the game brought to the Case's Door waits there five seconds
        self.camera(case)
        self.assertEqual(case.presses, [(FOLD, False), (CAMERA, False)])

    def test_camera_repeats_a_fold_refused_for_a_pet_that_came_to_the_door(self):
        case = ScriptedCase(door_from=50, door_until=3000)  # it comes to the Door while the fold button is down
        self.camera(case)
        self.assertEqual(case.presses, [(FOLD, False), (FOLD, False), (CAMERA, False)])

    def test_postcard_arrows_keep_the_photo_inside(self):
        """417010 keeps the photo inside the 432 by 306 postcard: a 427-pixel-wide Circus photo goes to -1, not 4."""
        import tests.petz.check_browser_native_photo as photo
        self.assertEqual([photo.kept(4, int(width / 2), 0xd4) for width in (121, 417, 418, 427)], [4, 4, 3, -1])
        self.assertEqual([photo.kept(4, int(height / 2), 0x95) for height in (265, 291, 292)], [4, 4, 3])


if __name__ == '__main__':
    unittest.main()
