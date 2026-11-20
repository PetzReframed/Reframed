"""Read-only original evidence that WM_TIMER 1003 keeps updating the world during a modal loop.

A modal loop (DialogBoxParamA, MessageBoxA) dispatches the thread's messages,
WM_TIMER included. The Shell procedure's WM_TIMER case (403a00..403a43) runs
404310 for timer 1003 on Shell +544 while Shell +540 is visible. 404310 lets the
DlgGlobals +34 countdown that a dialog adds use up one tick, then runs
PetzApp::DoDrawFrame 402f30, whose PetzApp +10 guard skips the update only when
the dialog was opened inside it. HandleShlRequests 402fb0 copies the request
list and clears its count (4063f0, 406460) before running any request, so a
reentrant pass does not run the request again. PetModule::DoDrawFrame 4f3550
increments Shell +368 and runs Oberon. Port: browser-message-platform.js
(enterModal), browser-native-task-driver.js, native-shell-timer.js."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest
from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class ModalTimerReentryEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        assert sha256(cls.pe.data).hexdigest() == "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"

    def read(self, a, n):
        o = self.pe.rva_offset(a - 0x400000, n)
        return self.pe.data[o:o + n]

    def call(self, a, target):
        self.assertEqual(self.read(a, 5), b"\xe8" + struct.pack("<i", target - a - 5))

    def test_wm_timer_case_runs_404310_while_the_main_window_is_visible(self):
        # hwnd == Shell+544 (4783f0 is Get_ShlGlobals), IsWindowVisible(Shell+540) (import 5a753c),
        # wParam (ebx) == 0x3eb, then 404310 with the application in ecx; no modal or reentrancy test.
        self.call(0x403A00, 0x4783F0)
        self.assertEqual(self.read(0x403A05, 11), bytes.fromhex("8b4d08" "8b9044050000" "3bca"))
        self.call(0x403A16, 0x4783F0)
        self.assertEqual(self.read(0x403A1B, 13), bytes.fromhex("8b9040050000" "52" "ff153c755a00"))
        self.assertEqual(self.read(0x403A30, 6), bytes.fromhex("81fbeb030000"))
        self.assertEqual(self.read(0x403A3C, 2), bytes.fromhex("8bce"))
        self.call(0x403A3E, 0x404310)

    def test_404310_counts_down_then_draws_runs_members_and_requests(self):
        self.assertEqual(sha256(self.read(0x404310, 307)).hexdigest(), "54f8d558ba7f502d2dd9024153c07a74d169b263e0a3167f829c77e23907f6f1")
        # DlgGlobals (478410) +34: zero continues; positive is decremented and returns.
        self.assertEqual(self.read(0x404341, 7), bytes.fromhex("8b4834" "85c9" "743b"))
        self.assertEqual(self.read(0x404375, 10), bytes.fromhex("8b4834" "83c034" "49" "5e" "8908"))
        # 402f30, then the member listeners, then 402fb0 when PetzApp +24 > 0.
        self.call(0x4043C7, 0x402F30)
        self.assertEqual(self.read(0x4043DC, 2), bytes.fromhex("ff10"))
        self.assertEqual(self.read(0x4043E6, 3), bytes.fromhex("8b4624"))
        self.call(0x4043F0, 0x402FB0)

    def test_402f30_skips_only_while_its_own_flag_is_set(self):
        self.assertEqual(self.read(0x402F55, 3), bytes.fromhex("8a4610"))
        self.assertEqual(self.read(0x402F5B, 4), bytes.fromhex("3ac3" "7523"))
        self.assertEqual(self.read(0x402F69, 4), bytes.fromhex("c6461001"))
        self.call(0x402F75, 0x4F3550)
        self.assertEqual(self.read(0x402F7F, 3), bytes.fromhex("885e10"))

    def test_402fb0_copies_then_clears_the_request_list(self):
        self.assertEqual(self.read(0x402FD2, 4), bytes.fromhex("8d7720" "56"))
        self.call(0x402FD6, 0x4063F0)
        self.assertEqual(self.read(0x402FDD, 2), bytes.fromhex("8bce"))
        self.call(0x402FE3, 0x406460)
        self.assertEqual(self.read(0x406460, 10), bytes.fromhex("8bc1" "c7400400000000" "c3"))
        # Request 12 calls 40a750 (the Happy Pet Certificate) from this copy.
        self.call(0x40313A, 0x40A750)

    def test_4f3550_counts_the_update_and_runs_oberon(self):
        self.assertEqual(self.read(0x4F35B3, 13), bytes.fromhex("8b8868030000" "41" "898868030000"))
        self.assertEqual(self.read(0x4F35D2, 5), bytes.fromhex("b910a86600"))
        self.call(0x4F35D7, 0x4CDB10)
