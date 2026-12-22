"""Compare the Red Toy Car with a supplied Babyz installation (babyz/toys.md#the-red-toy-car).

Run with `BABYZ_GAME_DIR` set: `python -m unittest tests.babyz.test_installed_toy_car`. The cases compare the bytes of
the car's module and of `Babyz.exe` at the addresses the pages cite, the module's slots, imports, tables and constants,
its catalogue, filmstrip, sound list and banner text, so a different build fails instead of passing silently, and build
the Playroom's pages in both window layouts. Nothing is written to the installation.
"""
import json
import math
import os
from pathlib import Path, PureWindowsPath
import re
import struct
import unittest
from unittest.mock import patch

import pefile

from server.petz.assets import PeFile
from server.petz.legacy_filmstrip import decode_legacy_filmstrip
from tests.babyz.room_fixture import attic_names, playroom_toy_pages
from tests.babyz.test_room_toys import toy_attributes
from tools.babyz.closet import CLOSETS, closet_entries, closet_toys
from tools.babyz.nursery_browser import filmstrip_group
from tools.babyz.nursery_preview import named_frame
from tools.babyz.room_browser import CAR_INSTRUCTIONS
from tools.babyz.room_inventory import catalogue, sound_paths
from tools.babyz.room_preview import room_module

GAME_DIR = os.environ.get("BABYZ_GAME_DIR")
MODULE = "Resource/Toyz/Red Toy Car.toy"
FILM = "AUTO_R1"
HEADINGS = ("SE", "SW", "NW", "NE")
TURNS = ("SESW", "SWNW", "NWNE", "NESE", "SENE", "NENW", "NWSW", "SWSE")
# The car's module, by virtual address at its image base 0x10000000.
MODULE_CODE = (
    # The constructor sets the main vtable and the Host part's, faces the car SW, heading 1 at field 0x4528, sets the
    # target (0x452c) and the state (0x4530) to -1, clears the speed (0x4548), the arrow countdown (0x4550), the left
    # turn (0x4554), the bump's wait (0x4558) and the engine (0x4566, 0x4568), asks for a goal (0x4544) and draws the
    # beep, field 0x4534, as (rand() >> 2) % 12.
    # GetSprite calls this constructor. It zeroes ebx, calls ToySprite's constructor and clears byte
    # 0x3dd5 with bl at 0x1000121b, so the car passes through ledges.
    (0x10003324, "e8f7ddffff"), (0x1000113e, "33db"), (0x10001196, "ff1558540010"),
    (0x1000118e, "bf01000000"),
    (0x100011c5, "c706fc550010c786503b0000c4550010"),
    (0x100011e2, "83c8ff83c404c7843130010000a455001089be284500008b3de0540010c686cd3d000001c686cc3d000001c686ce3d000001"
                 "c686d03d000001889ed53d000089862c450000898630450000ffd7c1f80299b90c000000899e48450000f7f9c68644450000"
                 "01899e4c450000899e50450000889e54450000899e58450000889e66450000899e68450000899634450000"),
    # It also clears the physics byte 0x456d and sets byte 0x456c for a quarter of cars, (rand() >> 2) % 100 below 25.
    (0x10001271, "ffd7c1f80299b964000000889e6d450000f7f98b4c2414c786083e0000690000008bc65f83fa190f9cc288966c450000"),
    # GetSpeed answers 10.0, the double at 0x10005a10.
    (0x100012b0, "dd05105a0010c3"),
    # FixAlignment: after a turn, the flag at 0x455c clears and Filmstrip::Reset(false) drops the frames to come and
    # centres the next one.
    (0x100012c0, "8a815c45000084c07415c6815c450000008b89b44400006a00ff1564540010c3"),
    # The destructor saves the beep under "%s %d's Beep" when byte 0x2d of the shell's globals is set, and deletes that
    # key otherwise.
    (0x100013cb, "6808a6001052ff15d8540010a17c54001083c4108b088a412d84c0741e8b0d745400106a038d96344500006a048d44241052"
                 "50ff1570540010eb118d4c2408518b0d74540010ff156c540010"),
    # InitToyExtraCode for a new car (slot +0x23c, SetAdjValue): adjective 2 to 1, 6 to 2, the flavor (7) to 8, the
    # size (8) and adjective 9 to 35 + (rand() >> 2) % 11, the friction (10) to 30 + % 5, the bounce (26) to 25 + % 11,
    # adjective 33 to 75 + % 11, adjective 25 to 60, 36 to 100 and 37 to 60.
    (0x100014a8, "8b066a016a02ff903c0200008b166a026a068bceff923c0200008b066a086a078bceff903c0200008b3de05400108b1effd7"
                 "c1f80299b90b000000f7f98bce83c223526a08ff933c0200008b1effd7c1f80299b90b000000f7f98bce83c223526a09ff93"
                 "3c0200008b1effd7c1f80299b905000000f7f98bce83c21e526a0aff933c0200008b1effd7c1f80299b90b000000f7f98bce"
                 "83c219526a1aff933c0200008b1effd7c1f80299b90b000000f7f98bce83c24b526a21ff933c0200008b166a3c6a198bceff"
                 "923c0200008b066a646a248bceff903c0200008b166a3c6a258bceff923c020000"),
    # A loaded car reads its beep under "%d's Beep", a key the destructor never writes. Either way it keeps the second
    # frame of each heading's Beeping group, GetCommentIndex + 1, in the words at 0x455e.
    (0x10001593, "0fbf86103e0000508d4c24146818a6001051ff15d85400108b0d7454001083c40c8d96344500008d4424106a006a036a0452"
                 "50ff1560540010"),
    (0x100015cc, "8b2d80540010bf5ca100108d9e5e4500008b0f518b8eb4440000ffd54083c70466890383c30281ff6ca100107ce35f5e5d5b"
                 "81c400010000c20800"),
    # DoPhysics: a car that GetDropped (slot +0x2a0) calls dropped sets byte 0x456d when its draw point lies outside
    # the shell's rectangle (offset 0x5c0 of g_ShlGlobals) at the sides or the bottom or above the room's smooth
    # horizon there (slot +0x80), or when its speed (0x4460) is above 0, and clears it otherwise. A still car whose
    # draw rectangle's bottom lies below that horizon clears it, and only while it is set AlpoSprite::DoPhysics runs.
    (0x10001610, "83ec18a17c5400105355568b008bf105c0050000578b288b48088b500ca18c540010895424248b168b78108d442410894c24"
                 "20508b1f8bceff5240508bcfff93800000008b168bce8bf8ff92a002000032db84c074458b068d4c2410518bce889e6d4500"
                 "00ff50408b083bcd7c263b4c24207d208b40043bc77c193b4424247d13dd8660440000dc1d185a0010dfe0f6c4417507c686"
                 "6d45000001389e6d4500007435dd8660440000dc1d185a0010dfe0f6c44074128b168bceff523839780c7e06889e6d450000"
                 "389e6d45000074088bceff1588540010"),
    # RunUpdate, the Host part's slot +0x8: AlpoSprite::RunUpdate, then for a car that the hand holds (slot +0x28c) or
    # whose host is an AlpoSprite only the beep and the engine. An arrow key held (slot +0x400) asks for a new goal
    # while no countdown runs. With frames to come the state's case of the table at 0x1000283c runs.
    (0x100016f0, "558bec83e4f883ec58535556578bf1ff15985400108b86b0c4ffff8daeb0c4ffff8bcdff908c02000085c00f85830a00008b"
                 "85f043000085c0741f6a0068b0a5001068f8a400106a0050e8c522000083c41485c00f855a0a00008b55008bcdff92000400"
                 "0084c0741b8b86000a000085c075118a86f409000084c07507c686f4090000018b86640900008b40188b88900000008b9098"
                 "0000003bca0f8e650300008b86e009000083f8050f8756030000ff24853c280010"),
    # The case of state 1: BumpLove (slot +0x3fc), then the speed moves toward SlowSpeed by the difference or 0.5,
    # whichever is less.
    (0x10001841, "8b55008bcdff92fc030000dd86f8090000dc1d70550010dfe0f6c4400f8593020000dd86f8090000dc1d70550010dfe0f6c4"
                 "41753cdd86f8090000dc2570550010c744242000000000c74424240000e03fdd542418dc1d205a0010dfe0f6c4018d442418"
                 "75048d442420dd00e934020000dd0570550010dca6f8090000c744242000000000c74424240000e03fdd542418dc1d205a00"
                 "10dfe0f6c4018d4424180f85fb0100008d442420e9f2010000"),
    # A turn takes the heading to the left under the left arrow, to the right under the right one, and otherwise by
    # (rand() >> 2) % 2, kept from 0 to 3, and every character hears event 19.
    (0x100020b8, "8b86000a000085c074168a86040a000084c08b86d8090000740348eb2840eb25ff15e0540010c1f802250100008079054883"
                 "c8fe408b8ed8090000f7d81bc083e0024803c185c07d07b803000000eb0783f804750233c08986dc0900008b0d845400106a"
                 "008b1152556a13ff159054001083c410"),
    # The beep: at a Beeping group's second frame (the filmstrip's index at +0x1e) slot 19 + beep plays and every
    # character hears event 19, or 9 for the loud beep 11 while byte 0x2b of the shell's globals is clear. The engine:
    # its wait counts down, and then a stopped car that runs it stops it with slot 17 + (rand() >> 2) % 2 and waits 16
    # updates, a moving car runs it with 15 + % 2 and waits 18, and a car that starts moving starts it with 13 + % 2,
    # waits 16 and runs it.
    (0x100021a4, "8b966409000033c98d860e0a0000668b521e663b10740b4183c00283f9047cf2eb5f8b8ee40900008b45006a006a006a6483"
                 "c1136a008d54246451528bcdff908003000083bee40900000b7519a17c5400108b0085c074078a482b84c97507b809000000"
                 "eb05b8130000008b0d845400106a008b11525550ff159054001083c4108b86180a000085c0740c488986180a0000e9dd0000"
                 "00dd86f8090000dc1d185a0010dfe08a86160a0000f6c440744c84c00f84bc0000008b7d006a006a006a646a00ff15e05400"
                 "10c1f802250100008079054883c8fe4083c0118bcd508d44246850ff9780030000c686160a000000c786180a000010000000"
                 "eb788b7d006a006a006a6484c06a007432ff15e0540010c1f802250100008079054883c8fe4083c00f8d4c246450518bcdff"
                 "9780030000c786180a000012000000eb37ff15e0540010c1f802250100008079054883c8fe4083c00d8d54246450528bcdff"
                 "9780030000c786180a000010000000c686160a000001"),
    # The motion skips a speed of 0 and a turn that asks for its next goal, and moves the draw point (slot +0x40) by the
    # speed truncated in its heading through the table at 0x1000287c.
    (0x10002318, "dd86f8090000dc1d185a0010dfe0f6c4400f85f804000083bee009000004750e8a86f409000084c00f85e10400008b45008d"
                 "4c2420518bcdff50408b38897c242c8b58048b86d809000083f803895c24307757ff24857c280010"),
    # It moves the draw rectangle's middle there and marks it dirty (slot +0x58). The room's world boundary (slot +0xb0
    # of the area) holds it, and unless it falls (slot +0x2b0) so does the floor's horizon at the new draw point (slot
    # +0x78 of the area) less half its height, checked right, bottom, left and top. A car that met an edge takes the
    # clamped rectangle (slot +0x3c), and one that drives by itself (countdown 0x4550 at 0) drops its frames.
    (0x100023c2, "8b85480100008b8d4001000003c16a01992bc28b95440100008bc88b854c01000003c2992bc2d1f8d1f92bd88b8540010000"
                 "2bf98bcd8d14078b854401000003c38995400100008985440100008b854801000003f88b854c01000003d889bd4801000089"
                 "9d4c0100008b5500ff52588b45008bcd32dbff50388b08894c24348b50088954243c8b4804894c24388b500ca18c54001089"
                 "5424408b48108d442444508b11ff92b00000008b55008bcdff92b002000084c0753ba18c5400108b55008b4810894c24148b"
                 "cdff52388b780c8b48042bf98b4c24148d54242c8b0152ff50788bc88bc7992bc2d1f82bc8894c2448eb048b4c24488b5424"
                 "3c8b44244c3bd07e148b5c24342bc203d803d0895c24348954243cb3018b7c24408b4424503bf87e148b5c24382bc703d803"
                 "f8895c2438897c2440b3018b442444394424347d148b5c24342bc303d803d0895c24348954243cb3018b4424383bc17d102b"
                 "c803c103f989442438897c2440eb0884db0f84f00200008b45008d4c2434518bcdff503c8b86000a000085c00f85d5020000"
                 "8b8e640900006a00ff1564540010"),
    # It then takes the goals 5, 2 or 1 and 4 (a beep, a drive the other way and a turn), the state -1, the speed 0, a
    # new goal and the engine off, plays slot 10 + (rand() >> 2) % 3 and shows its next frame (slot +0x2d4).
    (0x100027ca, "33c951518908c70004000000c786e0090000ffffffff898ef8090000898efc090000c686f409000001898e180a00006a6488"
                 "8e160a00008b750051ff15e0540010c1f80299b903000000f7f98bcd83c20a528d54246852ff96800300008b45008bcdff90"
                 "d40200005f5e5d5b8be55dc3"),
    # RunClicksGrabbed: ToySprite's grab with the heading's Grabbed group, the goals cleared, the speed 0, the state -1
    # and a new goal. The engine keeps running down.
    (0x10002890, "568bf18b86284500008b0c851ca10010518bceff159c54001033c089863c450000898648450000c78630450000ffffffff89"
                 "864c450000c68644450000015ec20400"),
    # RunClicksDropped: ToySprite's release with the heading's Dropped and Resting groups, then the goal 5, the speed 0,
    # the state -1, a new goal and the engine off.
    (0x100028e0, "83ec1053558be9568b8528450000c1e0028b883ca100108b902ca1001051528bcdff15a0540010"),
    (0x100029a2, "8b46048b16408946045e8d4482fc8918c70005000000899d48450000c78530450000ffffffff899d4c450000c68544450000"
                 "01899d68450000889d664500005d5b83c410c20800"),
    # GetHoldPoint: a holder at field 0x3a10 that is a pet (slot +0x20) and holds the car with the ball that
    # MapFromUBall (slot +0x154) gives for universal ball 3 holds it 30 pixels below the middle of its top. Any other
    # holder takes AlpoSprite::GetHoldPoint.
    (0x100029f0, "83ec08568bf18b8e103a000085c974598b01ff502084c074508b8e103a0000576a038b118bb9003a0000ff92540100003bf8"
                 "5f75348b068bceff50388b088b50088b70048d040a992bc28bc88d44363c992bc28b542410d1f9d1f8890a8942048bc25e83"
                 "c408c204008d4c2404518bceff1504540010"),
    # SetNewGoalList: up (0x26) gives the goal 1, down (0x28) 2, left (0x25) and right (0x27) 4 with the left turn set
    # or cleared, each with a countdown of 20, and a countdown above 0 gives the goal 0 and counts down.
    (0x10002a80, "5153568b3570520010578bd96a26ffd683c40484c074208d8b38450000c7835045000014000000e8540a00005f5ec7000100"
                 "00005b59c36a28ffd683c40484c074208d8b38450000c7835045000014000000e8290a00005f5ec700020000005b59c36a25"
                 "ffd683c40484c07427c7835045000014000000c68354450000018d8b38450000e8f70900005f5ec700040000005b59c36a27"
                 "ffd683c40484c07413c7835045000014000000c6835445000000ebcc8b835045000085c0741d488d8b384500008983504500"
                 "00e8b20900005f5ec700000000005b59c3"),
    # PlayFoleySound: a pickup (0) plays slot (rand() >> 2) % 5, a slow drop (1) the surface's contact (slot +0x388)
    # and slot 5 + % 5, a contact (4) slot 10 + % 3, and any other type goes to AlpoSprite::PlayFoleySound.
    (0x10002da0, "83ec3c568bf18b4c2444578bc183e8000f848f00000048744f83e80374168b44244c50518bceff15385000105f5e83c43cc2"
                 "08008b3e6a006a006a646a00ff15e0540010c1f80299b903000000f7f98bce83c20a528d54241c52ff97800300005f5e83c4"
                 "3cc208008b068bceff90880300008b3e6a006a006a646a00ff15e0540010c1f80299b905000000f7f903d18bce528d542430"
                 "52ff97800300005f5e83c43cc208008b3e6a006a006a646a00ff15e0540010c1f80299b905000000f7f98bce528d54244452"
                 "ff97800300005f5e83c43cc20800"),
    # RemInHostExtraCode gives ToySprite's the heading's Grabbed group for both of its groups.
    (0x10002e80, "8b81284500008b5424048b04851ca10010505052ff1534500010c20c00"),
    # BumpLove: its wait at 0x4558 counts down before anything else.
    (0x10002ee0, "8b8758450000897424483bc6740c48898758450000e93e030000"),
    # It lists the room's sprites through Host::GetHostList with Match(0) and the argument 8 (the module's routine at
    # 0x10003720) and adds the case, g_Case.
    (0x10002efa, "568d4c2420ff15205000108b0d8c540010566a088d54243c8b4910505251c644245c01e8fe07000083c4148d4c241cc64424"
                 "4800ff1550540010a1245000108d4c24348b700ce80b05000089308b178bcf"),
    # Its draw rectangle less 20 at the left, the right and the bottom and 40 at the top, ...
    (0x10002f4b, "ff52388b288b58088b48048b400c83e81483c514894424288b44243883c12883eb1433f6894c242085c00f8ebd020000"),
    # ... overlapped, edges apart, by the draw rectangle (slot +0x38) of the first sprite but the car in the room's
    # list. A toy (slot +0x30) smaller than 100 (adjective 8, slot +0x238) that nothing holds takes, unless it is rooted
    # (slot +0x334), a velocity (slot +0x378) of twice the speed at the heading's angle (table 0x10003268) plus
    # rand2(-50, 50) hundredths. The branch at 0x30aa skips 40 bytes to 0x30d4. Both paths call SetUsed
    # (slot +0x354). A car under the arrow keys skips the back-off.
    (0x10002f7b, "8b4424348b0cb03bcf74248b11ff52383b68087d1a8b4c24208b500c3bca7d0f3b187e0b8b5424288b48043bd17f0f8b4424"
                 "38463bf00f8d81020000ebc28b4424348b0cb08b11ff523084c00f84170100008b4424346a088b0cb08b11ff923802000083"
                 "f8640f8dfd0000008b4424348b0cb051ff152850001083c40485c00f85e4000000dd87484500008b8728450000dcc083f803"
                 "dd5c241c774fff248568320010dd05b8a60010dc0d485a0010dd5c2414eb46dd05b8a60010dc0d405a0010dd5c2414eb34dd"
                 "05b8a60010dc0d385a0010dd5c2414eb22dd05b8a60010dc0d305a0010dd5c2414eb10c744241400000000c7442418000000"
                 "006a326aceff152c5000108b54243c89442418db4424188b0cb283c408dc0d285a00108b01dc442414dd5c2414ff90340300"
                 "0084c075288b4424188b4c2434508b4424188b0cb1508b4424288b11508b442428508d44242c50ff92780300008b4c243457"
                 "8b0cb18b11ff92540300008b875045000085c00f851a010000"),
    # One that drives by itself takes the goals 5, 2 or 1 and 4, the state -1, the speed 0, a new goal, the engine off
    # and a wait of 20 updates. Either way it plays slot 10 + (rand() >> 2) % 3.
    (0x100031d0, "33c0c7450004000000898748450000c78730450000ffffffff89874c450000c6874445000001898768450000888766450000"
                 "c78758450000140000008b376a006a006a646a00ff15e0540010c1f80299b903000000f7f98bcf83c20a528d54243052ff96"
                 "80030000"),
    # UserGoal (slot +0x400): any of the four arrow keys held.
    (0x10003280, "568b35705200106a26ffd683c40484c075256a28ffd683c40484c0751a6a25ffd683c40484c0750f6a27ffd683c40484c075"
                 "0433c05ec3b8010000005ec3"),
    # BumpLove's list helper calls GetHostList and appends each pointer in ascending index order.
    (0x1000376f, "8b4e048b542434508d442414894c24108b4c24305250ff1508500010"),
    (0x10003809, "8b46048b5424148b4e08408b2c9a3bc1"),
    (0x1000382b, "8b4e046a0141894e048bc18b0e8d7c81fc8bce57e86c000000892f8b442418433bd87cba33db5d"),
)
# The jump tables of the update's two state cases, with and without frames to come, of the turn by heading, of the
# move by heading, of the first four goal lists and of the push angle by heading.
MODULE_TABLES = {0x1000283c: (0x100017a7, 0x10001841, 0x10001994, 0x10001a3f, 0x100018f0, 0x100017a7),
                 0x10002854: (0x10001b3d, 0x10001ff8, 0x10001ff8, 0x10001ff8, 0x10001c9c, 0x10001eba),
                 0x1000286c: (0x10001da7, 0x10001de5, 0x10001e21, 0x10001e59),
                 0x1000287c: (0x10002372, 0x10002387, 0x1000239c, 0x100023ab),
                 0x10002d8c: (0x10002b7c, 0x10002bd5, 0x10002c2e, 0x10002c60),
                 0x10003268: (0x1000301e, 0x10003030, 0x10003042, 0x10003054)}
# Pi, the TurnSpeed, SlowSpeed and FastSpeed, GetSpeed's 10, the 0 of a stopped car, the step of 0.5, the hundredth of
# the push's draw and the quarters of pi of the push angles.
MODULE_DOUBLES = {0x10005550: math.pi, 0x10005568: 10.0, 0x10005570: 10.0, 0x10005578: 20.0, 0x10005a10: 10.0,
                  0x10005a18: 0.0, 0x10005a20: 0.5, 0x10005a28: 0.01, 0x10005a30: -0.25, 0x10005a38: -0.75,
                  0x10005a40: 0.75, 0x10005a48: 0.25}
MODULE_STRINGS = {0x1000a608: "%s %d's Beep", 0x1000a618: "%d's Beep"}
# The names of each group by heading, SE, SW, NW and NE.
GROUP_NAMES = {0x1000a11c: "Grabbed", 0x1000a12c: "Dropped", 0x1000a13c: "Resting", 0x1000a14c: "Driving",
               0x1000a15c: "Beeping"}
# The main vtable (0x100055fc) and the Host part's (0x100055c4): the car's own routines, and the ones it keeps, each a
# jump through its import.
VTABLES = {
    0x100055fc: {0x250: 0x10002890, 0x254: 0x100028e0, 0x2dc: 0x10002e80, 0x358: 0x100012b0, 0x384: 0x10002da0,
                 0x398: 0x10001610, 0x3e8: 0x10001490, 0x3f0: 0x100029f0, 0x3f4: 0x10002a80, 0x3f8: 0x100012c0,
                 0x3fc: 0x10002ea0, 0x400: 0x10003280,
                 0x20: "?GetIsPetz@XSprite@@UBE_NXZ", 0x154: "?MapFromUBall@ScriptSprite@@UAEHW4UBall@@@Z",
                 0x1fc: "?GetPhysical@AlpoSprite@@UBE_NXZ", 0x2a0: "?GetDropped@AlpoSprite@@UBE_NXZ",
                 0x30: "?GetIsToyz@ToySprite@@UBE_NXZ", 0x38: "?GetDrawRect@XSprite@@UBEABU?$XTRect@HJ@@XZ",
                 0x3c: "?SetDrawRect@AlpoSprite@@UAEABU?$XTRect@HJ@@ABU2@@Z",
                 0x40: "?GetDrawPoint@XSprite@@UBE?AU?$XTPoint@H@@XZ", 0x58: "?SetDirty@AlpoSprite@@UAE_N_N@Z",
                 0x238: "?GetAdjValue@AlpoSprite@@UBEHW4EAdj@@@Z", 0x23c: "?SetAdjValue@AlpoSprite@@UAEHW4EAdj@@H@Z",
                 0x28c: "?GetGrabbing@AlpoSprite@@UBEPAV1@XZ", 0x2b0: "?GetFalling@AlpoSprite@@UBE_NXZ",
                 0x2d4: "?UpdateFilmstripAndRect@AlpoSprite@@UAEXXZ", 0x334: "?GetRooted@AlpoSprite@@UAE_NXZ",
                 0x21c: "?GetPhysicsMode@AlpoSprite@@UBE?AW4PhysicsMode@@XZ", 0x360: "?GetAngle@AlpoSprite@@UAENXZ",
                 0x354: "?SetUsed@AlpoSprite@@UAEXPAV1@@Z", 0x370: "?SetVelocity@AlpoSprite@@UAE?AU?$XTPoint@N@@U2@@Z",
                 0x378: "?AddVelocity@AlpoSprite@@UAE?AU?$XTPoint@N@@NN@Z",
                 0x380: "?PlaySoundIndex@AlpoSprite@@UBE?AVDxSHandle@@H_NHHH@Z",
                 0x388: "?PlaySurfaceContactSound@AlpoSprite@@UAEXXZ",
                 0x39c: "?DoDefaultPhysics@AlpoSprite@@UAEX_N@Z", 0x3c8: "?InitToy@ToySprite@@UAEX_NPAVHost@@@Z"},
    0x100055c4: {0x0: "?RunClicks@AlpoSprite@@UAEXXZ", 0x4: "?RunAlways@ToySprite@@UAEXXZ", 0x8: 0x100016f0}}
MODULE_IMPORTS = {0x10005270: "?NonTestingKeyIsPressed@XSystem@@SA_NH@Z",
                  0x10005008: "?GetHostList@Host@@QAEHAAV?$pfvector@PAVAlpoSprite@@PBD@@ABVMatch@@H@Z",
                  0x10005020: "??0Match@@QAE@W4EMatch@@@Z", 0x10005024: "?g_Case@@3V?$XTSmartPtr@PAVSprite_Case@@@@A",
                  0x10005404: "?GetHoldPoint@AlpoSprite@@UBE?AU?$XTPoint@H@@XZ",
                  0x10005458: "??0ToySprite@@QAE@XZ", 0x10005488: "?DoPhysics@AlpoSprite@@UAEXXZ",
                  0x10005028: "?GetSpriteHoldingThis@@YAPAVAlpoSprite@@PAV1@@Z", 0x1000502c: "?rand2@@YAHHH@Z",
                  0x10005034: "?RemInHostExtraCode@ToySprite@@UAEXAAVHost@@PBD1@Z",
                  0x10005038: "?PlayFoleySound@AlpoSprite@@UAEXW4EFoleySound@@W4EFlavor@@@Z",
                  0x10005460: "?GetInstData@CDataFile@@QBE_NPBDPAXKK_N@Z", 0x10005464: "?Reset@Filmstrip@@QAEX_N@Z",
                  0x1000546c: "?DelInstData@CDataFile@@QBEXPBD@Z", 0x10005470: "?SetInstData@CDataFile@@QBEXPBDPBXKK@Z",
                  0x10005474: "?g_DataFile@@3VCDataFile@@B", 0x1000547c: "?g_ShlGlobals@@3PAVCShlGlobals@@A",
                  0x10005480: "?GetCommentIndex@Filmstrip@@QBEFPBD@Z", 0x10005484: "?g_EmptySprite@@3PAVSprite_Util@@A",
                  0x1000548c: "?g_Oberon@@3VOberon@@A",
                  0x10005490: "?PushEventToAllChrz@@YAXW4EventName@@PAVAlpoSprite@@11@Z",
                  0x10005498: "?RunUpdate@AlpoSprite@@UAEXXZ", 0x1000549c: "?RunClicksGrabbed@ToySprite@@UAEXPBD@Z",
                  0x100054a0: "?RunClicksDropped@ToySprite@@UAEXPBD0@Z", 0x100054d8: "sprintf", 0x100054e0: "rand"}
# Babyz.exe, by virtual address.
EXE_CODE = (
    # Sprite_Block_X1::RunUpdate asks the room, then checks speed, holder, physics mode and full draw
    # rectangle. Mode 1 must match the base row. The push reads GetSpeed and GetAngle independently.
    (0x616d4b, "6a00"), (0x616d6e, "e82ccdfcff"), (0x616e9a, "ff9058030000dc1de8ae6c00"),
    (0x616ecc, "ff928c02000085c0"), (0x616ef8, "ff921c02000083f803"), (0x616f25, "ff5238"),
    (0x616fb3, "ff921c02000083e801f7d81bc040"), (0x616fd5, "3bc17405e965feffff"),
    (0x617035, "ff9258030000"), (0x617061, "ff9260030000"), (0x617096, "ff9078030000"),
    # The car inherits mode (+0x44a0) and angle (+0x4468). It starts in mode 1 at angle zero.
    # The end of a roll clears speed (+0x4460) and skips ahead to the motion remainders.
    (0x40f07a, "8b80a0440000"), (0x4111ea, "dd8068440000"), (0x63f839, "c781a044000001000000"),
    (0x63f76e, "c7826844000000000000c7826c44000000000000"), (0x642e0c, "c782a044000001000000"),
    (0x6485f8, "c7826044000000000000c78264440000000000008b85ccf9ffffc7807844000000000000"),
    # MoveCase puts g_Case in the current room through MoveAlpoToHere and AddAlpo. Its size adjective
    # is 100, so BumpLove can stop on the chest but cannot push it or call SetUsed on it.
    (0x5f3d12, "a15c907c008945f46aff8b4df4518b4de4e84bfdffff"),
    (0x5f3c06, "8b55a08b42108945b48b4d0c518b5508528b4db4e87d2affff"),
    (0x68133e, "6a646a088b8548ffffff8b108b8d48ffffffff923c020000"),
    # RealInitArea passes 3 to InitHost. SetSize writes host mode 0 or 2 for the closed or open chest.
    (0x6863aa, "6a006a006a038b4dfce85bcff5ff"), (0x5e33c9, "8b4d0889880c010000"),
    (0x6832cc, "8b55e88b8244450000f7d81bc083e0028945f88b4de881c1503b0000894dfc"),
    (0x683321, "8b4dfc8b55f889910c010000"),
    # GetHostList(8) walks only mode 3. It starts at zero in the +0x110 array written by FixZOrder,
    # screens each sprite, appends it, then recurses with the same flags. The chest's contents stay out.
    (0x5e3f88, "8b551083e20885d20f8456010000"), (0x5e3f9c, "83b80c010000030f853e010000c745f800000000"),
    (0x5e3fb2, "8b4df883c101894df8"), (0x5e3ff5, "8b82100100008b4df88b1488528b450c8b108b4d0cff520c85c0747b"),
    (0x5e4088, "8b028901"), (0x5e40b9, "8b4d10518b550c528b4508508b8d08ffffff8b91100100008b45f88b0c8281c1503b0000"
                                       "e8bdf9ffffe9cbfeffff"),
    (0x5e63be, "8b82100100008b4dec8b55ec8b75dc8b1496891488"),
    # Like the modules, the executable sets size 100 on the player and on each record.
    (0x639de8, "6a646a088b45fc8b108b4dfcff923c020000"), (0x63bf2e, "6a646a088b45fc8b108b4dfcff923c020000"),
    # AlpoSprite::SetUsed: a toy whose filmstrip names UsedA pushes UsedA and RestingA when no frame is to come (the
    # stack's count at +0x90 no more than its read position at +0x98), plays foley type 1 (slot +0x384) and returns.
    (0x642f94, "6818447a008b4dd88b89b4440000e8cc80e6ff0fbfd085d20f8cb60000008b45d88b88b44400008b51188955f88b45f88b4df8"
               "8b909000000033c03b91980000000f9ec025ff00000085c074708b4dd88b91b44400008955f46820447a008b4df4e87980e6ff"
               "0fbfc085c07c186a006820447a008b4df4e86380e6ff508b4df4e87e82e6ff8b4dd88b91b44400008955f06828447a008b4df0"
               "e84180e6ff0fbfc085c07c186a006828447a008b4df0e82b80e6ff508b4df0e84682e6ff6aff6a018b4dd88b118b4dd8ff9284"
               "030000e96d010000"),
    # Sprite_Seed::GetRooted reads the same live flag as SetUsed.
    (0x6a94e7, "558bec51894dfc8b45fc8a802d4500008be55dc3"),
    (0x6a8f74, "558bec83ec18894de88b45e833c98a882d45000085c90f84e4000000"),
    # BumpLove calls AddVelocity before SetUsed. The old heading and speed (+0x4468, +0x4460)
    # give the first vector. Add the push's components with the same cos and sin and pass the
    # sum to SetVelocity (+0x370), which writes the speed and heading and clears both remainders.
    (0x643645, "8b45cc8b8868440000894dd08b906c4400008955d48b45cc8b8860440000894dd88b90644400008955dc"),
    (0x64366f, "8b45d4508b4dd051e8881a070083c408dc4dd8dc45f0dd5df0"),
    (0x643688, "8b55d4528b45d050e8631a070083c408dc4dd88d4df8dc018d55f8dd1a"),
    (0x6436a5, "8b4518508b4d1451e8521a070083c408dc4d0cdc45f0dd5df0"),
    (0x6436be, "8b5518528b451450e82d1a070083c408dc4d0c8d4df8dc018d55f8dd1a"),
    (0x6436db, "83ec108bc48b4df089088b55f48950048b4df88948088b55fc89500c8d45e0508b4dcc8b118b4dccff9270030000"),
    (0x6b5104, "ff25b4836c00"), (0x6b50f8, "ff25bc836c00"),
    (0x6433b2, "8b4de8dd9960440000"),
    (0x64340b, "d945f08b4de8dd99684400008b55e881c2704400008955ec8b45ecc70000000000c74004000000008b4decc7410800000000"
               "c7410c00000000"),
    # Without UsedA, a toy in an Area plays foley type 1 only at a speed (field 0x4460) of 30.0 (0x6daa08) or more.
    (0x6431a0, "8b4dd8dd8160440000dc1d08aa6d00dfe0f6c401740d8b55fc81e2ff00000085d275126aff6a018b45d88b108b4dd8ff928403"
               "00008be55dc20400"),
    # Filmstrip::Update keeps a new frame's offset through MoveFrameRect while byte 0x1c is set, and otherwise centres
    # it on the draw rectangle's middle. Then it sets the byte, and an update with no frame to come sets it too.
    (0x4ab60e, "33d28a511c85d274278b858cfeffff668b481e51668b95fcfeffff528b4508508b8d8cfeffffe885030000e9d2010000"),
    (0x4ab810, "8b858cfeffff668b8dfcfeffff6689481e8b958cfeffffc6421c018d8500ffffff508b8d8cfeffff668b511e528b8d8cfeffff"
               "e8f8f8ffff0fbe8500ffffff85c074198d8d00ffffff518b958cfeffff83c22052e85797200083c408b001eb0c8b858cfeffff"
               "c6401c0132c05f8be55dc20400"),
    # AlpoSprite::UpdateFilmstripAndRect advances the filmstrip once after byte 0x4428 is set, and takes the new draw
    # rectangle (slot +0x3c).
    (0x641de3, "8b45dc33c98a882844000085c90f84fc0000008b55dcc68228440000008b45dc83b8b4440000000f84d20000008d4df0518b55"
               "dc8b8ab4440000e87596e6ff25ff00000085c00f84b30000008d45f0508b4ddc8b118b4ddcff523c"),
    # Oberon::Run calls the room's RunClicks, RunAlways and RunUpdate in that order. Host calls the sprite's
    # RunClicks before its RunUpdate, leaving the previous holder in place for the release update.
    (0x5f32b4, "ff128b45d08945b08b4db88b51108955b08b45b08b108b4db0ff52048b45cc8945ac8b4db88b51108955ac8b45ac8b108b4d"
               "acff5208"),
    (0x5e3919, "ff10"), (0x5e3a87, "ff5008"),
    # GetSmoothHorizonAt uses SurfaceMap::ComputeSmoothHorizon, the sum divided by the column count.
    (0x416898, "837a04ff75088b4dfce8db351f008b45fc8b4804"),
    (0x609e81, "558bec83ec0c894df4c745f800000000c745fc00000000eb098b45fc83c0018945fc8b4df48b55fc3b511073148b45f48b48"
               "188b55fc8b45f80304918945f8ebd88b4df48b45f833d2f771108b55f48942048be55dc3"),
    # AlpoSprite::RunUpdate runs the physics, slot +0x398, of a sprite that nothing grabs (field 0x990 of its Host
    # part), that is physical (slot +0x1fc) and whose host is an Area.
    (0x641120, "c745fc000000008b4dec8b919009000033c03b55fc0f94c025ff00000085c00f848f0000008b4dec81e9503b00008b55ec8b82"
               "b0c4ffffff90fc01000025ff00000085c0746e8b4dec81e9503b0000894df08b55f08b82f04300008945f8837df800742b8b4d"
               "f08b91f04300008955f46a0068d0b877006848b777006a008b45f450e8373e070083c4148945e8eb07c745e800000000837de8"
               "0074188b4dec81e9503b00008b55ec8b82b0c4ffffff9098030000"),
    # ToySprite calls AlpoSprite's constructor, which initially allows landings on ledges. Once the
    # car clears the flag, DoDefaultPhysics skips the ledge checks on release and during a fall.
    (0x678de1, "e8765efcff"), (0x63f866, "c681d53d000001"),
    (0x645741, "8a91d53d000085d20f84ff010000"), (0x64642f, "8a82d53d000085c00f846b010000"),
    # A reload restores the 39 adjectives through SetAdjValue and calls InitToy(false, host).
    # Its call to InitToyExtraCode does not repeat construction or set the ledge flag.
    (0x5e2d6e, "837dfc277d228b55fc8b45f48b8c9020020000518b55fc528b45088b108b4d08ff923c020000ebcf"),
    (0x5e52be, "e857daffff8b854cfeffff506a008b4dc88b118b4dc8ff92c8030000"), (0x679158, "ff90e8030000"),
    # AlpoSprite::DoPhysics hands the sprite to the room's slot +0xb8, Area::DoPhysics, which runs the sprite's default
    # physics, slot +0x39c.
    (0x6440df, "558bec83ec0c894df8a120747c008945fc8b4df8518b55fc8955f48b45f48b108b4df4ff92b80000008be55dc3"),
    (0x414d90, "558bec51894dfc6a008b45088b108b4d08ff929c0300008be55dc20400"),
    # AlpoSprite::GetDropped answers yes only for a sprite that nothing grabs while field 0x44f0 is set.
    (0x4100a0, "558bec83ec0c894df88b45f88b108b4df8ff928c020000f7d81bc04025ff00000085c0741b8b45f88b88f0440000894dfc837d"
               "fc007409c745f401000000eb07c745f4000000008a45f48be55dc3"),
)
EXE_STRINGS = {0x7a4418: "UsedA", 0x7a4420: "UsedA", 0x7a4428: "RestingA", 0x7a4434: "DroppedA",
               0x7a4440: "DroppedA", 0x7a444c: "RestingA"}
EXE_EXPORTS = {"?RunUpdate@AlpoSprite@@UAEXXZ": 0x641094, "?UpdateFilmstripAndRect@AlpoSprite@@UAEXXZ": 0x641db8,
               "?GetDropped@AlpoSprite@@UBE_NXZ": 0x4100a0, "?DoPhysics@AlpoSprite@@UAEXXZ": 0x6440df,
               "?DoPhysics@Area@@UBEXPAVAlpoSprite@@@Z": 0x414d90,
               "?GetSmoothHorizonAt@DownloadArea@@UBEHABU?$XTPoint@H@@@Z": 0x416880,
               "?GetIsPetz@BabySprite@@UBE_NXZ": 0x419810,
               "?GetHostList@Host@@QAEHAAV?$pfvector@PAVAlpoSprite@@PBD@@ABVMatch@@H@Z": 0x5e3a9f,
               "?FixZOrder@Host@@QAEX_N@Z": 0x5e6015, "?AddAlpo@Host@@QAEAAVAlpoSprite@@AAV2@H@Z": 0x5e669c,
               "?SetSize@Sprite_Case@@QAE?AW4ECaseSize@@W42@@Z": 0x68329f,
               "?SetUsed@AlpoSprite@@UAEXPAV1@@Z": 0x642f7b,
               "?AddVelocity@AlpoSprite@@UAE?AU?$XTPoint@N@@NN@Z": 0x643620,
               "?SetVelocity@AlpoSprite@@UAE?AU?$XTPoint@N@@U2@@Z": 0x643379,
               "?PlayFoleySound@AlpoSprite@@UAEXW4EFoleySound@@W4EFlavor@@@Z": 0x643791,
               "?GetWorldBoundary@Area@@UBEXAAU?$XTRect@HJ@@@Z": 0x68722e,
               "?GetHorizonAt@DownloadArea@@UBEHABU?$XTPoint@H@@@Z": 0x416420,
               "?NonTestingKeyIsPressed@XSystem@@SA_NH@Z": 0x47d940,
               "?Update@Filmstrip@@QAE_NAAU?$XTRect@HJ@@@Z": 0x4ab497,
               "?MoveFrameRect@Filmstrip@@QBEAAU?$XTRect@HJ@@AAU2@FF@Z": 0x4ab9be,
               "?Reset@Filmstrip@@QAEX_N@Z": 0x4ab41f, "?PushGroup@Filmstrip@@QAEXF_N@Z": 0x4ab297,
               "?GetSpriteHoldingThis@@YAPAVAlpoSprite@@PAV1@@Z": 0x649b88, "?rand2@@YAHHH@Z": 0x4f9165,
               "?PushEventToAllChrz@@YAXW4EventName@@PAVAlpoSprite@@11@Z": 0x5f4c66,
               "?GetInstData@CDataFile@@QBE_NPBDPAXKK_N@Z": 0x4c9d77,
               "?SetInstData@CDataFile@@QBEXPBDPBXKK@Z": 0x4c9a37,
               "?DelInstData@CDataFile@@QBEXPBD@Z": 0x4c9f14, "?RunClicksGrabbed@ToySprite@@UAEXPBD@Z": 0x679cce,
               "?RunClicksDropped@ToySprite@@UAEXPBD0@Z": 0x679dc1,
               "?RemInHostExtraCode@ToySprite@@UAEXAAVHost@@PBD1@Z": 0x67a1a9}
# Each group's first frame and frame count: eighteen frames for each heading, then the turns.
GROUPS = {**{group + heading: (18 * index + start, count) for index, heading in enumerate(HEADINGS)
             for group, start, count in (("Grabbed", 0, 1), ("Dropped", 1, 1), ("Resting", 2, 1), ("Driving", 3, 10),
                                         ("Beeping", 13, 5))},
          "TurningSESW": (72, 9), "TurningSWNW": (81, 13), "TurningNWNE": (94, 9), "TurningNESE": (103, 13),
          "TurningSENE": (116, 13), "TurningNENW": (129, 9), "TurningNWSW": (138, 13), "TurningSWSE": (151, 9)}
RESTING = {"SE": (99, 65, 176, 141), "SW": (80, 64, 157, 140), "NW": (85, 62, 161, 138), "NE": (94, 63, 170, 139)}
# SOUNDS_AUTO_R1: five pickups, five drops, three crashes, the engine's two starts, two runs and two stops, and twelve
# beeps, the last the loud one.
SOUNDS = [*(f"CAR_PIKUP{n:02}" for n in (0, 4, 6, 9, 10)), *(f"CAR_DROP{n:02}" for n in range(5)),
          *(f"CAR_BUMPWALL{n:02}" for n in (1, 2, 11)), "CAR_ACCEL00", "CAR_ACCEL01", "CAR_ENGINE00", "CAR_ENGINE03",
          "CAR_DECELL00", "CAR_DECELL01", *(f"CAR_BEEP{n:02}" for n in (0, 1, 3, 4, 5, 6, 7, 9, 10, 11, 12)),
          "CAR_BEEPLOUD2"]
# The page's actions of the car's bank, each its list's slots, which are also its clips.
CAR_ACTIONS = {"pickup": list(range(5)), "drop": list(range(5, 10)), "crash": [10, 11, 12], "start": [13, 14],
               "run": [15, 16], "stop": [17, 18], "beep": list(range(19, 31))}
CAR_EVENTS = (("pickup", "pickup"), ("drop", "drop"), ("crash", "crash"), ("start", "start"), ("run", "run"),
              ("stop", "stop"))


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to the Babyz installation to compare the Red Toy Car.")
class InstalledToyCarTests(unittest.TestCase):
    def test_red_toy_car_code_of_babyz_exe(self):
        exe = pefile.PE(str(Path(GAME_DIR) / "Babyz.exe"))
        base = exe.OPTIONAL_HEADER.ImageBase
        for address, expected in EXE_CODE:
            self.assertEqual(exe.get_data(address - base, len(expected) // 2).hex(), expected, hex(address))
        for address, text in EXE_STRINGS.items():
            self.assertEqual(exe.get_data(address - base, len(text) + 1), text.encode("ascii") + b"\0", hex(address))
        self.assertEqual(struct.unpack("<d", exe.get_data(0x6caee8 - base, 8)), (1.0,))
        self.assertEqual(struct.unpack("<d", exe.get_data(0x6daa08 - base, 8)), (30.0,))
        imports = {item.address: item.name for entry in exe.DIRECTORY_ENTRY_IMPORT for item in entry.imports}
        self.assertEqual((imports[0x6c83b4], imports[0x6c83bc]), (b"cos", b"sin"))
        exports = {symbol.name.decode(): base + symbol.address for symbol in exe.DIRECTORY_ENTRY_EXPORT.symbols
                   if symbol.name}
        self.assertEqual({name: exports.get(name) for name in EXE_EXPORTS}, EXE_EXPORTS)


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to rebuilt Babyz files or an installation.")
@patch("tools.babyz.closet.closet_names", attic_names)
class RebuiltToyCarTests(unittest.TestCase):
    def test_car_impact_uses_the_hit_toys_own_action(self):
        toys = Path(GAME_DIR) / "Resource/Toyz"
        # The four cracker classes and the cookie all draw size 5 to 10. The Rubber
        # Ducky and Stuffed Man draw 35 to 45. Only the seed overrides GetRooted.
        for name, tables, action in (("Cracker Box", (0x5314, 0x4eb8, 0x4a5c, 0x4600), "AlpoSprite"),
                                     ("Cookie Jar", (0x3a90,), "AlpoSprite"),
                                     ("Rubber Ducky", (0x2590,), "Sprite_Chew"),
                                     ("Stuffed Man", (0x25a0,), "Sprite_Chew"),
                                     ("Tulip Seeds", (0x364c,), "Sprite_Seed")):
            module = pefile.PE(str(toys / f"{name}.toy"))
            base = module.OPTIONAL_HEADER.ImageBase
            imports = {item.address: item.name for entry in module.DIRECTORY_ENTRY_IMPORT for item in entry.imports}
            rooted = "Sprite_Seed" if action == "Sprite_Seed" else "AlpoSprite"
            for table in tables:
                for slot, method in ((0x334, f"GetRooted@{rooted}"), (0x378, "AddVelocity@AlpoSprite"),
                                     (0x354, f"SetUsed@{action}")):
                    thunk = module.get_dword_at_rva(table + slot) - base
                    self.assertEqual(module.get_data(thunk, 2), b"\xff\x25", name)
                    self.assertTrue(imports[module.get_dword_at_rva(thunk + 2)].startswith(f"?{method}@@".encode()), name)
                init = module.get_dword_at_rva(table + 0x3e8) - base
                if action == "AlpoSprite":
                    self.assertEqual(module.get_data(init + 0x4d, 27).hex(),
                                     "ffd6c1f80299b906000000f7f98bcd83c205526a08ff973c020000", name)
                elif action == "Sprite_Chew":
                    self.assertEqual(module.get_data(init + 0x41, 27).hex(),
                                     "ffd7c1f80299b90b000000f7f98bce83c223526a08ff933c020000", name)

    def test_chair_and_bathtub_block_the_car_before_their_contents(self):
        toys = Path(GAME_DIR) / "Resource/Toyz"
        # GetHostList(8) visits a mode 3 host first, then its contents. Both toys use
        # the current draw rectangle and set adjective 8 to 100, outside the push range.
        for name, table, init, size, host, code in (
                ("High Chair", 0x4600, 0x13c0, 0x1497, 0x2230, "6a006a006a0381c1503b0000ff15c8400010"),
                ("BathTub", 0x5ad4, 0x1850, 0x1965, 0x25d0, "568bf1576a008dbe503b00006a006a038bcfff15d8540010")):
            module = pefile.PE(str(toys / f"{name}.toy"))
            base = module.OPTIONAL_HEADER.ImageBase
            imports = {item.address: item.name for entry in module.DIRECTORY_ENTRY_IMPORT for item in entry.imports}
            for slot, method in ((0x30, b"?GetIsToyz@ToySprite@@"), (0x38, b"?GetDrawRect@XSprite@@")):
                thunk = module.get_dword_at_rva(table + slot) - base
                self.assertEqual(module.get_data(thunk, 2), b"\xff\x25", name)
                self.assertTrue(imports[module.get_dword_at_rva(thunk + 2)].startswith(method), name)
            self.assertEqual(module.get_dword_at_rva(table + 0x3e8), base + init, name)
            self.assertEqual(module.get_data(size, 12).hex(), "6a646a088bceff923c020000", name)
            self.assertEqual(module.get_dword_at_rva(table + 0x3ec), base + host, name)
            length = len(code) // 2
            self.assertEqual(module.get_data(host, length).hex(), code, name)
            self.assertEqual(imports[module.get_dword_at_rva(host + length - 4)], b"?InitHost@Host@@QAEXW4EOpen@@_NH@Z", name)

    def test_only_the_spoon_is_small_enough_for_a_push_among_meals_and_records(self):
        toys = Path(GAME_DIR) / "Resource/Toyz"
        spoon = pefile.PE(str(toys / "Spoon.toy"))
        base = spoon.OPTIONAL_HEADER.ImageBase
        # BumpLove asks for size below 100, then GetRooted, AddVelocity and SetUsed. A Spoon
        # draws 55 + (rand() >> 2) % 11 and inherits the same methods as the Milk Bottle.
        self.assertEqual(spoon.get_dword_at_rva(0x2600 + 0x3e8), base + 0x1120)
        self.assertEqual(spoon.get_data(0x1187, 35).hex(),
                         "8b3de82400108b1effd7c1f80299b90b000000f7f98bce83c237526a08ff933c020000")
        imports = {item.address: item.name for entry in spoon.DIRECTORY_ENTRY_IMPORT for item in entry.imports}
        for slot, method in ((0x334, "GetRooted"), (0x378, "AddVelocity"), (0x354, "SetUsed"), (0x398, "DoPhysics")):
            thunk = spoon.get_dword_at_rva(0x2600 + slot) - base
            self.assertEqual(spoon.get_data(thunk, 2), b"\xff\x25")
            self.assertTrue(imports[spoon.get_dword_at_rva(thunk + 2)].startswith(f"?{method}@AlpoSprite@@".encode()))

        # InitToyExtraCode in each jar, bowl, record and player pushes 100, then adjective 8.
        for name in ("Banana Food Jar", "Carrot Food Jar", "Peas Food Jar", "Bowl of Meat With Gravy",
                     "Oatmeal Food Bowl", "Veggies Food Bowl"):
            module = pefile.PE(str(toys / f"{name}.toy"))
            self.assertEqual(module.get_dword_at_rva(0x35c0 + 0x3e8), module.OPTIONAL_HEADER.ImageBase + 0x1120, name)
            self.assertEqual(module.get_data(0x116b + int("Jar" in name), 12).hex(), "6a646a088bcbff923c020000", name)
        for name, table, init in (("Record", 0x3664, 0x2020), ("Record Player", 0x4aa4, 0x2250)):
            module = pefile.PE(str(toys / f"{name}.toy"))
            self.assertEqual(module.get_dword_at_rva(table + 0x3e8), module.OPTIONAL_HEADER.ImageBase + init, name)
            self.assertEqual(module.get_data(init + 0x39, 12).hex(), "6a646a088bceff923c020000", name)
            if name == "Record Player":
                # The player initializes a mode 3 host and adds the needle at +0x4554 to it.
                self.assertEqual(module.get_dword_at_rva(table + 0x3ec), module.OPTIONAL_HEADER.ImageBase + 0x19a0)
                self.assertEqual(module.get_data(0x19a0, 18).hex(), "6a006a006a0381c1503b0000ff15d4440010")
                self.assertEqual(module.get_string_at_rva(module.get_dword_at_rva(0x44d4) + 2),
                                 b"?InitHost@Host@@QAEXW4EOpen@@_NH@Z")
                self.assertEqual(module.get_data(0x23d6, 24).hex(), "8b87544500008b97503b00008d8f503b00006a0050ff5218")

    def test_playroom_pages_carry_the_red_toy_car_from_the_closet(self):
        game = Path(GAME_DIR)
        driver = (Path(__file__).resolve().parents[2] / "web/babyz/toy-car.mjs").read_text(encoding="utf-8")
        # The model shows each group of each heading, SW first, then the turns, with RestingSW alone shown.
        expected = [group + heading for heading in ("SW", "SE", "NW", "NE")
                    for group in ("Resting", "Grabbed", "Dropped", "Driving", "Beeping")
                    for _ in range(GROUPS[group + heading][1])]
        expected += ["Turning" + turn for turn in TURNS for _ in range(GROUPS["Turning" + turn][1])]
        for layout, html in playroom_toy_pages(game):
            with self.subTest(layout=layout):
                start = html.index('id="playroom-toy-car"')
                element = html[start:html.index("</svg>", start)]
                # No first fill places a car, so the element is the hidden model of the closet's copies, and each copy
                # draws its size.
                frame, car = toy_attributes(html[html.rindex("<svg", 0, start):html.index(">", start) + 1])
                self.assertEqual(frame["display"], "none")
                self.assertEqual(car["data-toy-kind"], "toy-car")
                self.assertEqual((car["role"], car["tabindex"], car["aria-pressed"]), ("button", "0", "false"))
                self.assertEqual(car["aria-label"], "Red Toy Car")
                self.assertEqual(car["data-room"], "Playroom")
                self.assertTrue(car["transform"].startswith("translate("))
                self.assertEqual(re.findall(r'data-toy-frame="([^"]+)"', element), expected)
                self.assertEqual(element.count('display="none"'), len(expected) - 1)
                self.assertRegex(html, 'data-closet-item="red-toy-car"[^>]*data-takes="toy-car"')
                self.assertRegex(html, r' data-keeps="[^"]*\btoy-car\b')
                sounds = json.loads(re.search(r'id="playroom-toy-audio">(.*?)</script>', html)[1])
                self.assertEqual(len(sounds["toyCar"]["clips"]), 31)
                self.assertEqual({action: sounds["toyCar"][action] for action in CAR_ACTIONS}, CAR_ACTIONS)
                for event, action in CAR_EVENTS:
                    self.assertIn(f'toyScene.addEventListener("babyz-toy-car-{event}", () => '
                                  f'playFoley(toySounds.toyCar, "{action}"));', html)
                for beep in range(12):
                    self.assertIn(f'toyScene.addEventListener("babyz-toy-car-beep{beep}", () => '
                                  f'playFoley(toySounds.toyCar, "beep", {beep}));', html)
                # The driver follows the movable toy module, both written into the page as they are.
                self.assertLess(html.index("export function bindNurseryToy"),
                                html.index(f'<script type="module">{driver}</script>'))
                self.assertEqual(html.count("export function bindToyCars"), 1)
                self.assertIn(CAR_INSTRUCTIONS, html)
                self.assertRegex(html, r"Drag [^.]*\bthe red toy car\b[^.]* out of the closet to take one\.")

    def test_red_toy_car_module(self):
        module = pefile.PE(str(Path(GAME_DIR) / MODULE))
        base = module.OPTIONAL_HEADER.ImageBase
        self.assertEqual(base, 0x10000000)

        def data(address: int, size: int) -> bytes:
            return module.get_data(address - base, size)

        for address, expected in MODULE_CODE:
            self.assertEqual(data(address, len(expected) // 2).hex(), expected, hex(address))
        for table, targets in MODULE_TABLES.items():
            self.assertEqual(struct.unpack(f"<{len(targets)}I", data(table, 4 * len(targets))), targets, hex(table))
        for address, value in MODULE_DOUBLES.items():
            self.assertEqual(struct.unpack("<d", data(address, 8)), (value,), hex(address))
        for address, text in MODULE_STRINGS.items():
            self.assertEqual(data(address, len(text) + 1), text.encode("ascii") + b"\0", hex(address))
        for table, group in GROUP_NAMES.items():
            names = [data(pointer, 16).partition(b"\0")[0].decode("ascii")
                     for pointer in struct.unpack("<4I", data(table, 16))]
            self.assertEqual(names, [group + heading for heading in HEADINGS], hex(table))
        # No displacement of the module's code names field 0x44f0, which GetDropped reads, or its link at 0x44e4, from
        # the main object or from its Host part, 0x3b50 into it. Byte 0x456c is named once, by the constructor, and
        # byte 0x456d only there and in DoPhysics.
        code = next(section for section in module.sections if section.Name.rstrip(b"\0") == b".text")
        text = code.get_data()

        def named(value: int) -> list[int]:
            return [base + code.VirtualAddress + match.start()
                    for match in re.finditer(re.escape(struct.pack("<I", value)), text)]

        for value in (0x44f0, 0x44e4, 0x44f0 - 0x3b50, 0x44e4 - 0x3b50):
            self.assertEqual(named(value), [], hex(value))
        # Only the constructor names the ledge flag, including from the Host part.
        self.assertEqual(named(0x3dd5), [0x1000121d])
        self.assertEqual(named(0x3dd5 - 0x3b50), [])
        self.assertEqual(named(0x456c), [0x1000129d])
        self.assertEqual(named(0x456d), [0x1000127e, 0x10001671, 0x100016a6, 0x100016ad, 0x100016d4, 0x100016da])
        imports = {item.address: item.name.decode() for entry in module.DIRECTORY_ENTRY_IMPORT
                   for item in entry.imports if item.name}
        self.assertEqual({address: imports.get(address) for address in MODULE_IMPORTS}, MODULE_IMPORTS)
        for table, slots in VTABLES.items():
            for slot, expected in slots.items():
                target, = struct.unpack("<I", data(table + slot, 4))
                if isinstance(expected, str):
                    jump = data(target, 6)
                    self.assertEqual(jump[:2], b"\xff\x25", f"{table:#x}+{slot:#x}")
                    target = imports.get(struct.unpack("<I", jump[2:])[0])
                self.assertEqual(target, expected, f"{table:#x}+{slot:#x}")

    def test_red_toy_car_catalogue_filmstrip_sounds_and_banner(self):
        game = Path(GAME_DIR)
        toy = PeFile(game / MODULE)
        # Its LoadInfo flags hold the Playroom closet's category, 0x1000, and the closet lists it.
        record, = catalogue(toy)
        self.assertEqual((record["name"], record["id"], record["flags"]), ("Sprite_Auto_R1", 10000, 0x1083))
        self.assertEqual(record["flags"] & CLOSETS["playroom-closet"].category, 0x1000)
        self.assertIn("Red Toy Car", [entry.path.stem for entry in closet_entries(game, CLOSETS["playroom-closet"])])
        self.assertIn("Red Toy Car", closet_toys(game, "Playroom", room_module(game, "Playroom")))
        frames = decode_legacy_filmstrip(toy.get("FLH", FILM), toy.get("FLM", FILM))["frames"]
        self.assertEqual(len(frames), 160)
        self.assertEqual({group: (named_frame(frames, FILM, group),
                                  len(filmstrip_group(frames, named_frame(frames, FILM, group)))) for group in GROUPS},
                         GROUPS)
        for heading, rect in RESTING.items():
            rest = frames[named_frame(frames, FILM, "Resting" + heading)]
            self.assertEqual((rest["left"], rest["top"], rest["right"], rest["bottom"]), rect, heading)
        listing = next(r for r in toy.resources if (r.kind, r.name) == ("TXT", f"SOUNDS_{FILM}"))
        self.assertEqual([PureWindowsPath(path.strip()).stem.upper() for path in sound_paths(toy, listing)[1]], SOUNDS)
        self.assertEqual(sorted(r.name for r in toy.resources if r.kind == "WAV"), sorted(SOUNDS))
        # The banner the original shows for the car.
        self.assertTrue(toy.get("TXT", f"BEVENT_{FILM}").startswith(
            b"Drive the Red Toy Car by using the arrow keys on your keyboard!\t"))


if __name__ == "__main__":
    unittest.main()
