"""Compare the Watering Can and the Tulip, Daisy and Rose Seeds with a supplied Babyz installation
(babyz/toys.md#the-watering-can, babyz/toys.md#the-seed-boxes-and-their-seeds).

Run with `BABYZ_GAME_DIR` set: `python -m unittest tests.babyz.test_installed_garden`. The cases compare the bytes of
`Babyz.exe`, of the four toy modules and of the Back Yard's module at the addresses the page cites, the modules' slots,
catalogues, filmstrips and sound lists and the saved Back Yard's can and seed box, so a different build fails instead of
passing silently, and build the Back Yard's pages in both window layouts and the Attic's page. Nothing is written to
the installation.
"""
import json
import os
from pathlib import Path, PureWindowsPath
import re
import struct
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import pefile

from server.petz.assets import PeFile
from server.petz.legacy_filmstrip import decode_legacy_filmstrip
from server.petz.textures import indexed_bitmap
from tests.babyz.room_fixture import attic_names, room_records
from tests.babyz.test_room_toys import toy_attributes
from tools.babyz.chest import CHEST_FOLDER, CHESTS
from tools.babyz.closet import CLOSETS, TOY_KINDS, closet_toys
from tools.babyz.nursery_browser import SEED_GROUPS, SEEDS, filmstrip_group, movable_toy_view, saved_toy_placements
from tools.babyz.nursery_preview import centering_offset, named_frame
from tools.babyz.petz_shared_toys import PETZ_TOYS_DIR
from tools.babyz.room_browser import (CAN_INSTRUCTIONS, NO_GROUND_INSTRUCTIONS, SEED_BOX_INSTRUCTIONS, SEED_GROUND,
                                      SEED_INSTRUCTIONS, write_room_page)
from tools.babyz.room_inventory import catalogue, sound_paths
from tools.babyz.room_preview import ROOMS, room_module

GAME_DIR = os.environ.get("BABYZ_GAME_DIR")
# Babyz.exe, by virtual address: each routine whole.
EXE_CODE = (
    # Sprite_Seed's constructor draws the variety, (rand() >> 2) % 3, into field 0x4528, makes the sprite a seed, byte
    # 0x452c, that is not live, byte 0x452d, sets the stage count and the stage, 0x4530 and 0x4534, to 5, clears the
    # rush, 0x453c, draws the wait, 0x4540, as 0x70 + (rand() >> 2) % 0x380 and sets bytes 0x3dd1 and 0x3dd2, which
    # let a seed box and a treat box take it.
    (0x6a8718, "558bec6aff68fd716c0064a100000000506489250000000083ec0c894de8c745f000000000837d080074598b45e8c7803001"
               "00004cf06e008b4de8c781543b000044f06e008b55e881c2484500008955ec8b45ecc70014886c008b4dec8b55ec8951088b"
               "45ec8b4dec8948048b55ecc70204886c008b45f00c018945f0c745fc000000006a008b4de8e8b205fdff8b4de8c70144ec6e"
               "008b55e8c782503b00000cec6e008b45e8c780883d0000fceb6e008b4de88b91300100008b42048b4de8c7840130010000ec"
               "eb6e008b55e8c682ce3d0000018b45e8c680d13d0000018b4de8c681d23d0000018b55e8c682e03d0000008b45e8c680cd3d"
               "0000008b4de8c781e43d000004000000ff152c846c00c1f80299b903000000f7f98b45e88990284500008b4de8c6812c4500"
               "00018b55e8c6822d450000008b45e8c78030450000050000008b4de8c78134450000050000008b55e8c78238450000010000"
               "008b45e8c7803c45000000000000ff152c846c00c1f80299b980030000f7f983c2708b45e88990404500008b4de8c7814445"
               "00000a000000c745fcffffffff8b45e88b4df464890d000000008be55dc20400"),
    # InitToyExtraCode(false) on a loaded flower calls SetLive, sets stage 1,
    # draws a new wait of 896 to 1007 updates and uses the growth table.
    (0x6a88d9, "85c00f85c7000000"),
    (0x6a88e9, "ff92f4030000"),
    (0x6a88f2, "c7803445000001000000"),
    (0x6a893b, "b970000000"),
    (0x6a8942, "81c280030000"),
    (0x6a894b, "899040450000"),
    (0x6a8968, "8b148d48587b00"),
    # Sprite_Seed::RunAlways, on the Host part, which lies 0x3b50 into the seed. A seed (0x9dc) whose host (0x8a0) is
    # an Area and which nothing grabs (slot +0x28c) counts its wait (0x9f0) down to 0. At 0, when its draw point (slot
    # +0x40) lies in a rectangle of the Area's region row 2 (slot +0x54 of the Area at 0x7c7420, helper 0x658170), it
    # calls SetLive (slot +0x3f4), sets the stage (0x9e4) to the stage count (0x9e0), draws the wait as 0x380 +
    # (rand() >> 2) % 0x70 and pushes the group that the table at 0x7b5848 names for the stage and the variety
    # (0x9d8). A live plant (0x9dd) counts its wait down the same way. At 0 with a stage above 0 it steps the stage
    # down, draws the wait as 0x380 + (rand() >> 2) % 0x70, or as 0xe0 + (rand() >> 2) % 0x38 while its rush (0x9ec)
    # is not 0, counts the rush down and pushes the stage's group. It then calls slot +0x298 with whether the stage
    # is 0, and a sprite that nothing grabs gets the depth offset -10000 while it is live.
    (0x6a89ae, "558bec81ec98000000894d888b4d88e8bd11fdff8b458833c98a88dc09000085c90f84a70200008b558881ea503b00008955"
               "cc8b45cc8b88f0430000894dd4837dd400742b8b55cc8b82f04300008945d06a0068d0b877006848b777006a008b4dd051e8"
               "c8c5000083c414894584eb07c7458400000000837d84000f844d0200008b4d8881e9503b00008b55888b82b0c4ffffff908c"
               "02000085c00f852d0200008b4d888b91f009000083ea018955fcc745f8000000008b45f83b45fc7e088d4df8894d80eb068d"
               "55fc8955808b45808945c88b4d888b55c88b028981f00900008b4d8883b9f0090000000f85dd0100008b1520747c008955c4"
               "8d45f0508b4d8881e9503b00008b55888b82b0c4ffffff50408945b06a028b4dc4898d7cffffff8b957cffffff8b028b8d7c"
               "ffffffff50548945b48b4db483c11c894dbc8b55b08b45bc8b0a3b087c358b55b08b45bc8b0a3b48087d288b55b08b45bc8b"
               "4a043b48047c1a8b55b08b45bc8b4a043b480c7d0cc78578ffffff01000000eb0ac78578ffffff000000008b9578ffffff81"
               "e2ff00000085d2744ac745c000000000eb098b45c083c0018945c08b4db48b51048955b88b45c03b45b87d278b4db0518b55"
               "c0c1e2048b45b48b0803cae8f0f5faff25ff00000085c07406c645ac01eb06ebbfc645ac008b4dac81e1ff00000085c90f84"
               "d60000008b4d8881e9503b00008b55888b82b0c4ffffff90f40300008b4d888b55888b82e00900008981e40900008b4d888b"
               "55888b81e00900002b82e40900006bc0648b4d8899f7b9e00900008b55888982e80900008b4588c780ec09000000000000ff"
               "152c846c00c1f80299b970000000f7f981c2800300008b45888990f00900008b4d888b91d80900006bd2068b45888b88e409"
               "000003ca8b148d48587b008955a48b45888b8864090000894da88b55a4528b4da8e81524e0ff0fbfc085c07c176a008b4da4"
               "518b4da8e80024e0ff508b4da8e81b26e0ff8b558833c08a82dd09000085c00f84f90100008b4d888b91f009000083ea0189"
               "55ecc745e8000000008b45e83b45ec7e0b8d4de8898d74ffffffeb098d55ec899574ffffff8b8574ffffff8945a08b4d888b"
               "55a08b028981f00900008b4d8883b9e4090000000f84780100008b558883baf0090000000f85680100008b45888b88e40900"
               "0083e901894de4c745e0000000008b55e03b55e47e0b8d45e0898570ffffffeb098d4de4898d70ffffff8b9570ffffff8955"
               "9c8b45888b4d9c8b118990e40900008b45888b4d888b80e00900002b81e40900006bc0648b4d8899f7b9e00900008b558889"
               "82e80900008b458883b8ec09000000741fff152c846c00c1f80299b938000000f7f981c2e000000089956cffffffeb1dff15"
               "2c846c00c1f80299b970000000f7f981c28003000089956cffffff8b55888b856cffffff8982f00900008b4d888b91ec0900"
               "0083ea018955dcc745d8000000008b45d83b45dc7e0b8d4dd8898d68ffffffeb098d55dc899568ffffff8b8568ffffff8945"
               "988b4d888b55988b028981ec0900008b4d888b91d80900006bd2068b45888b88e409000003ca8b148d48587b008955908b45"
               "888b8864090000894d948b5590528b4d94e83122e0ff0fbfc085c07c176a008b4d90518b4d94e81c22e0ff508b4d94e83724"
               "e0ff8b558833c083bae4090000000f94c0508b4d8881e9503b00008b55888b82b0c4ffffff90980200008b4d8881e9503b00"
               "008b55888b82b0c4ffffff908c02000085c075248b4d8833d28a91dd090000f7da1bd281e2f0d8ffff89558c8b45888b4d8c"
               "8988a80800008be55dc3"),
    # Sprite_Seed::RunClicksGrabbed: a sprite that is no seed calls SetDead (slot +0x3f8) and shows GrabbedB through
    # ToySprite's routine, and a seed GrabbedA.
    (0x6a8ecc, "558bec51894dfc8b45fc33c98a882c45000085c9740f68185d7b008b4dfce8df0dfdffeb1b8b55fc8b028b4dfcff90f80300"
               "0068245d7b008b4dfce8c20dfdff8be55dc20400"),
    # Sprite_Seed::RunClicksDropped: a seed draws its wait as 0x380 + (rand() >> 2) % 0x70 and shows DroppedA and
    # RestingA through ToySprite's routine, and another sprite DroppedB and RestingB.
    (0x6a8f12, "558bec51894dfc8b45fc33c98a882c45000085c97434ff152c846c00c1f80299b970000000f7f981c2800300008b45fc8990"
               "4045000068305d7b00683c5d7b008b4dfce8670efdffeb1268485d7b0068545d7b008b4dfce8530efdff8be55dc20800"),
    # Sprite_Seed::SetUsed checks live (+0x452d) and the filmstrip's pending frames. It pushes Used, then Planted,
    # each indexed by variety * 6 + stage and skipped for a negative comment index. Otherwise it plays foley 1.
    (0x6a8f74, "558bec83ec18894de88b45e833c98a882d45000085c90f84e40000008b55e88b82b44400008b4818894dfc8b55fc8b45fc8b"
               "8a9000000033d23b88980000000f9ec281e2ff00000085d20f84b00000008b45e88b88284500006bc9068b55e88b82344500"
               "0003c18b0c8500587b00894df48b55e88b82b44400008945f88b4df4518b4df8e87620e0ff0fbfd085d27c176a008b45f450"
               "8b4df8e86120e0ff508b4df8e87c22e0ff8b4de88b91284500006bd2068b45e88b883445000003ca8b148d90587b008955ec"
               "8b45e88b88b4440000894df08b55ec528b4df0e81f20e0ff0fbfc085c07c176a008b4dec518b4df0e80a20e0ff508b4df0e8"
               "2522e0ffeb126aff6a018b55e88b028b4de8ff90840300008be55dc20400"),
    # Sprite_Seed::SetLive clears bytes 0x3dd1 and 0x3dd2, so no box takes the plant, and makes it live and no seed.
    (0x6a91f5, "558bec51894dfc8b45fcc680ce3d0000008b4dfcc681d13d0000008b55fcc682d23d0000008b45fcc680cc3d0000018b4dfc"
               "c681cd3d0000018b55fcc682ce3d0000018b45fcc680d03d0000018b4dfcc681e03d0000018b55fcc682db3d0000008b45fc"
               "c680dd3d0000008b4dfcc781e43d0000050000008b55fcc6822c450000008b45fcc6802d450000018be55dc3"),
    # Sprite_Seed::SetDead clears the live byte, 0x452d.
    (0x6a9285, "558bec51894dfc8b45fcc680e03d0000008b4dfcc681db3d0000018b55fcc6822d450000008be55dc3"),
    # Sprite_SBox::InitToyHostStuff makes the box a host and calls GetNewSeed, slot +0x3f0.
    (0x6a96e1, "558bec51894dfc6a006a006a018b4dfc81c1503b0000e8179cf3ff8b45fc8b108b4dfcff92f00300008be55dc3"),
    # Sprite_SBox::GetDropTest answers 2 for a sprite whose draw point lies in the box's band when its byte 0x3dd1 is
    # set and the box has room, and otherwise 1 when the box is in an Area.
    (0x6a970e, "558bec83ec24894de48d45f8508b4d088b118b4d08ff52408945f08b45e405284500008945f48b4df08b55f48b013b027c32"
               "8b4df08b55f48b013b42087d258b4df08b55f48b41043b42047c178b4df08b55f48b41043b420c7d09c745e001000000eb07"
               "c745e0000000008b4de081e1ff00000085c90f84860000008b55088b028b4d08ff90d801000025ff00000085c0741e8b4de4"
               "8b118b4de4ff926402000025ff00000085c07407b802000000eb538b45e48b88f0430000894dec837dec00742b8b55e48b82"
               "f04300008945e86a0068d0b877006848b777006a008b4de851e8eab7000083c4148945dceb07c745dc00000000837ddc0074"
               "07b801000000eb0233c08be55dc20400"),
    # Sprite_SBox::MoveAlpoInside marks a sprite of type 52 (adjective 2, slot +0x238) that another sprite brings, as
    # the cursor does, for deletion (slot +0x7c), and puts any other inside as a host does.
    (0x6a9818, "558bec83ec28894dd86a028b45088b108b4d08ff923802000083f834751a837d0c0074146a018b45088b108b4d08ff527cb0"
               "01e9880000008b45d805d80900008945dc8b4ddc8b410c8b55dc034204992bc2d1f88945e08b45dc8b40088b4ddc0301992b"
               "c2d1f88945e48b55e48955e88b45e08945ec8b4de8894df88b55ec8955fc8b45fc508b4df8518d55f0528b45088b108b4d08"
               "ff52448b45d805d8090000508b4d088b118b4d08ff92000300008b450c508b4d08518b4dd8e8a8c6f3ff8be55dc20800"),
    # Sprite_SBox::RemAlpoExtraCode makes the next seed when one leaves the box.
    (0x6a98de, "558bec51894dfc6a008b4dfce8711dd6ff85c075188b4dfc81e9503b00008b45fc8b90b0c4ffffff92f00300008b4508508b"
               "4dfce8c582f9ff8be55dc20400"),
    # Sprite_SBox::FixRects makes the band the draw rectangle's top 20 rows, or 15 while the cursor holds the box.
    (0x6a991d, "558bec6aff6840726c0064a100000000506489250000000081ec90000000898d74ffffffc745e400000000c745e800000000"
               "c745ec000000008b45ec8945cc8b4dccc1e10251e83c73dfff83c4048945d08b55d08955e4c745fc000000008d4db8e81dc2"
               "d5ffc745b8e8876c00c745c4000000006a008d45b8898570ffffffc645fc018b8d70ffffff518d55e4528b8d74ffffff81c1"
               "503b0000e8e3a0f3ff8945c8c645fc008d4db8e835bfd5ff8b8574ffffff8b108b8d74ffffffff920c03000025ff00000085"
               "c075108b450825ff00000085c00f84a00100006a008b8d74ffffff8b118b8d74ffffffff92100300008b8574ffffff8b108b"
               "8d74ffffffff52388945b08b8574ffffff05284500008945b48b4db48b55b08b0289018b4db48b55b08b42088941088b4db4"
               "8b55b08b42048941048b4db48b55b08b420c89410c8b8d74ffffff8b91f04300008955ac837dac0074318b8574ffffff8b88"
               "f0430000894da86a0068a8b777006848b777006a008b55a852e845b5000083c41489856cffffffeb0ac7856cffffff000000"
               "00a15c907c008945a48b8d6cffffff3b4da4751d8b9574ffffff8b822c45000083c00f8b8d74ffffff898134450000eb1b8b"
               "9574ffffff8b822c45000083c0148b8d74ffffff898134450000c745f000000000eb098b55f083c2018955f08b45e88945a0"
               "8b4df03b4da07d7f8b9574ffffff81c22845000089558c8b458c8b400c8b4d8c034104992bc2d1f88945908b558c8b42088b"
               "4d8c0301992bc2d1f88945948b55948955988b459089459c8b4d98894ddc8b559c8955e08b45e0508b4ddc518d55d4528b45"
               "f08b4de48b1481899568ffffff8b8568ffffff8b108b8d68ffffffff5244e96affffff8b45e8894588837d880074318b8d74"
               "ffffff81c128450000518b55e88b45e48b4c90fc898d64ffffff8b9564ffffff8b028b8d64ffffffff9000030000c745fcff"
               "ffffff8b4de8898d78ffffff8b9578ffffff8955808b45e4894584eb098b4d8483c104894d848b55808b458083e801894580"
               "85d27402ebe5837de400741f8b4de4898d7cffffff8b957cffffff52e88970dfff83c404c745e4000000008b4df464890d00"
               "0000008be55dc20400"),
    # Sprite_SBox::GetNewSeed makes a seed through the box's slot +0x3f4, puts it inside the box and plays no sound.
    (0x6a9c46, "558bec83ec08894df88b45f88b108b4df8ff92f40300008945fc837dfc00742d6a006a018b45fc8b108b4dfcff92c8030000"
               "6a008b45fc508b4df881c1503b00008b55f88b82503b0000ff50188be55dc3"),
    # Sprite_WCan::RunUpdate. The can pours only while the cursor holds it: over the sprites of its Area that overlap
    # the left quarter of its draw rectangle's lower half, or the left half once it pours, it pushes PourA, sets the
    # pouring byte and plays foley type 7, and while it pours it pushes PourB when its filmstrip has no frame to come.
    # A baby the chest leaves exposed gets event 14 and is kept in field 0x4540. A toy gets adjective 14 set to 1 and no
    # other call. With no frame to come and the pouring byte set it pushes PourC, clears the byte, stops the loop and
    # plays foley type 6, as does a can that the cursor does not hold.
    (0x6aa9a8, "558bec6aff68fc726c0064a100000000506489250000000081ec18010000898d24ffffffc745cc00000000c745d000000000"
               "c745d4000000008b45d48945948b4d94c1e10251e8b162dfff83c4048945988b55988955ccc745fc000000008b8524ffffff"
               "c780f0090000000000008b8d24ffffffe87366f9ff8b8d24ffffff81e9503b00008b9524ffffff8b82b0c4ffffff908c0200"
               "0085c00f84790900008b8d24ffffff81e9503b00008b9524ffffff8b82b0c4ffffff908c0200003b05a0717c0074198b8d24"
               "ffffff8b91c0feffff895590837d90000f843a0900008b8d24ffffff81e9503b00008b8524ffffff8b90b0c4ffffff523889"
               "458c8b458c8b08894de48b558c8b42088945ec8b4d8c8b51048955e88b458c8b480c894df08b9524ffffff33c08a82d80900"
               "008bc8f7d91bc983e1fe83c1048b45ec2b45e499f7f98b55e403d08955ec8b45f02b45e8992bc2d1f88b4de803c8894de88d"
               "8d78ffffffe890b0d5ffc78578ffffffe8876c00c74584000000008d9578ffffff899520ffffffc645fc01a120747c008985"
               "74ffffff6a006a008b8d20ffffff518d55cc528b8574ffffff50e8e9b5e5ff83c414894588c645fc008d8d78ffffffe894ad"
               "d5ffc745e000000000eb098b4de083c101894de08b55d0899570ffffff8b45e03b8570ffffff0f8d240700008b8d24ffffff"
               "81e9503b00008b55e08b45cc390c900f84040700008b4de08b55cc8b048a89851cffffff8b8d1cffffff8b118b8d1cffffff"
               "ff521825ff00000085c0752d8b45e08b4dcc8b1481899518ffffff8b8518ffffff8b108b8d18ffffffff523025ff00000085"
               "c00f84ae0600008b45e08b4dcc8b1481899514ffffff8b8514ffffff8b108b8d14ffffffff523889856cffffff8b856cffff"
               "ff8b083b4dec7d368b956cffffff8b42043b45f07d288b8d6cffffff8b51083b55e47e1a8b856cffffff8b480c3b4de87e0c"
               "c78510ffffff00000000eb0ac78510ffffff0100000033d283bd10ffffff000f94c281e2ff00000085d20f84210600008b85"
               "24ffffff33c98a88d809000085c90f84930500008b9524ffffff8b82640900008b4818898d68ffffff8b9568ffffff8b8568"
               "ffffff8b8a9000000033d23b88980000000f9ec281e2ff00000085d274478b8524ffffff8b8864090000898d64ffffff6870"
               "647b008b8d64ffffffe86b03e0ff0fbfd085d27c1e6a006870647b008b8d64ffffffe85203e0ff508b8d64ffffffe86a05e0"
               "ff8b45e08b4dcc8b148189950cffffff8b850cffffff8b108b8d0cffffffff521825ff00000085c00f840e0300008b45e08b"
               "4dcc8b1481899560ffffff8b8560ffffff8945d8c645dc018b0d5c907c00898d5cffffff8b955cffffff528b45d88b108b4d"
               "d8ff927402000025ff00000085c00f84d70100008b45d88b108b4dd8ff52388b08894db48b50048955b88b4808894dbc8b50"
               "0c8955c08b45d88b108b4dd8ff52388b08894da48b50048955a88b4808894dac8b500c8955b08b8558ffffff898508ffffff"
               "8b0d5c907c00898d08ffffff8b9508ffffff8b028b8d08ffffffff5038898554ffffff8b8d54ffffff8b55a43b51087d358b"
               "8554ffffff8b4da83b480c7d278b9554ffffff8b45ac3b027e1a8b8d54ffffff8b55b03b51047e0cc78504ffffff00000000"
               "eb0ac78504ffffff0100000033c083bd04ffffff000f94c025ff00000085c00f84c40000008b8d54ffffff8b113b55a47e10"
               "8b8554ffffff8b08898d00ffffffeb098b55a4899500ffffff8b8500ffffff8945a48b8d54ffffff8b51043b55a87e118b85"
               "54ffffff8b4804898dfcfeffffeb098b55a88995fcfeffff8b85fcfeffff8945a88b8d54ffffff8b51083b55ac7d118b8554"
               "ffffff8b4808898df8feffffeb098b55ac8995f8feffff8b85f8feffff8945ac8b8d54ffffff8b510c3b55b07d118b8554ff"
               "ffff8b480c898df4feffffeb098b55b08995f4feffff8b85f4feffff8945b0eb088d4da4e8174bddff8b4dbc2b4db48b55ac"
               "2b55a42bca894da08b45c02b45b88b4db02b4da82bc189459c837da0327d0a837d9c327d04c645dc008b55d88b028b4dd8ff"
               "5038898550ffffff8b8d50ffffff8b55e43b51087d358b8550ffffff8b4de83b480c7d278b9550ffffff8b45ec3b027e1a8b"
               "8d50ffffff8b55f03b51047e0cc785f0feffff00000000eb0ac785f0feffff0100000033c083bdf0feffff000f94c025ff00"
               "000085c074758b4ddc81e1ff00000085c974688b55d88b028b4dd8ff501c25ff00000085c074548b8d24ffffff8b91900900"
               "0089954cffffff8b854cffffff508b8d24ffffff81e9503b0000516a0e8b55d88995ecfeffff8b85ecfeffff8b108b8decfe"
               "ffffff92100400008b8524ffffff8b4dd88988f0090000e9d30100008b55e08b45cc8b0c90898de8feffff8b95e8feffff8b"
               "028b8de8feffffff502c25ff00000085c00f84e00000008b4de08b55cc8b048a8945c48b4dc48b118b4dc4ff5238898548ff"
               "ffff8b8548ffffff8b4de43b48087d358b9548ffffff8b45e83b420c7d278b8d48ffffff8b55ec3b117e1a8b8548ffffff8b"
               "4df03b48047e0cc785e4feffff00000000eb0ac785e4feffff0100000033d283bde4feffff000f94c281e2ff00000085d274"
               "5b8b4dc481c1b04500008b45c48b90b0450000ff520883f80174416a64b8010000006bc02c8b4dc48b91fc45000003d08995"
               "e0feffff8b85e0feffff8b108b8de0feffffff5210689a0200006aff8b45c48b108b4dc4ff92a8040000e9c60000008b45e0"
               "8b4dcc8b14818955c88b45c88b108b4dc8ff5238898544ffffff8b8544ffffff8b4de43b48087d358b9544ffffff8b45e83b"
               "420c7d278b8d44ffffff8b55ec3b117e1a8b8544ffffff8b4df03b48047e0cc785dcfeffff00000000eb0ac785dcfeffff01"
               "00000033d283bddcfeffff000f94c281e2ff00000085d274466a0e8b45c88b108b4dc8ff923802000085c075126a016a0e8b"
               "45c88b108b4dc8ff923c0200006a028b45c88b108b4dc8ff92380200006a028b45c88b108b4dc8ff9238020000eb788b8524"
               "ffffff8b8864090000898d40ffffff6878647b008b8d40ffffffe814fedfff0fbfd085d27c1e6a006878647b008b8d40ffff"
               "ffe8fbfddfff508b8d40ffffffe81300e0ff8b8524ffffffc680d8090000016aff6a078b8d24ffffff81e9503b00008b9524"
               "ffffff8b82b0c4ffffff9084030000eb05e9bbf8ffff8b8d24ffffff8b91640900008b421889853cffffff8b8d3cffffff8b"
               "953cffffff8b819000000033c93b82980000000f9ec181e1ff00000085c90f84c40000008b9524ffffff33c08a82d8090000"
               "85c00f84ae0000008b8d24ffffff8b9164090000899538ffffff6880647b008b8d38ffffffe841fddfff0fbfc085c07c1e6a"
               "006880647b008b8d38ffffffe828fddfff508b8d38ffffffe840ffdfff8b8d24ffffffc681d8090000008b8d24ffffff81c1"
               "dc090000e8bb93daff25ff00000085c074408b9524ffffff81c2dc090000528b8d24ffffff81e9503b0000e8f17de4ff6aff"
               "6a068b8d24ffffff81e9503b00008b8524ffffff8b90b0c4ffffff9284030000eb798b8524ffffff33c98a88d809000085c9"
               "745a8b8d24ffffff81c1dc090000e84d93daff25ff00000085c074408b9524ffffff81c2dc090000528b8d24ffffff81e950"
               "3b0000e8837de4ff6aff6a068b8d24ffffff81e9503b00008b8524ffffff8b90b0c4ffffff92840300008b8524ffffffc680"
               "d8090000008b8d24ffffff81e9503b00008b9524ffffff8b82b0c4ffffff90d4020000c745fcffffffff8b4dd0898d28ffff"
               "ff8b9528ffffff899530ffffff8b45cc898534ffffffeb0f8b8d34ffffff83c104898d34ffffff8b9530ffffff8b8530ffff"
               "ff83e801898530ffffff85d27402ebd6837dcc00741f8b4dcc898d2cffffff8b952cffffff52e8f257dfff83c404c745cc00"
               "0000008b4df464890d000000008be55dc3"),
    # Sprite_WCan::AddInHostExtraCode: a can that pours, byte 0x4528, stops the loop of the water, whose handle is at
    # 0x452c, plays foley type 6 and clears the byte.
    (0x6ab4db, "558bec51894dfc8b45fc33c98a882845000085c9743b8b4dfc81c12c450000e83192daff25ff00000085c074248b55fc81c2"
               "2c450000528b4dfce8737ce4ff6aff6a068b45fc8b108b4dfcff92840300008b45fcc68028450000008b4d08518b4dfce8e7"
               "ebfcff8be55dc20400"),
    # Sprite_WCan::IsPouringOnTopOfHead answers whether field 0x4540 is the given character.
    (0x6ab548, "558bec51894dfc8b45fc8b884045000033c03b4d080f94c08be55dc20400"),
)
# The 18 names of each of Sprite_Seed's group tables, six for each variety: SetUsed, SetRush and Eat read the first,
# InitToyExtraCode and RunAlways the second, and SetUsed and RemInHostExtraCode the third, whose fifth and sixth names
# no seed filmstrip holds (babyz/bugs/original/two-planted-groups-of-the-first-variety-are-misnamed.md).
EXE_TABLES = {
    0x7b5800: [f"Used{variety}{stage}" for variety in "ABC" for stage in "ABCDEF"],
    0x7b5848: [("Bloom" if stage == "A" else "Used") + variety + stage for variety in "ABC" for stage in "ABCDEF"],
    0x7b5890: ["PlantedAA", "PlantedAB", "PlantedAC", "PlantedAD", "PlantedDE", "PlantedDF",
               *(f"Planted{variety}{stage}" for variety in "BC" for stage in "ABCDEF")],
}
# The Watering Can's module, by virtual address: its main vtable's foley and InitToyExtraCode.
CAN_SLOTS = {0x100025a0: {0x384: 0x100011d0, 0x3e8: 0x10001120}}
CAN_CODE = (
    # InitToyExtraCode, for a new toy: type 58, adjective 6 at 10, flavor 13, size 100, mass 90 + (rand() >> 2) % 11,
    # friction 28 + (rand() >> 2) % 5 and bounce 15 + (rand() >> 2) % 11.
    (0x10001120, "8a4424045684c08bf10f84970000008b0653576a3a6a02ff903c0200008b166a0a6a068bceff923c0200008b066a0d6a078b"
                 "ceff903c0200008b166a646a088bceff923c0200008b3d882400108b1effd7c1f80299b90b000000f7f98bce83c25a526a09"
                 "ff933c0200008b1effd7c1f80299b905000000f7f98bce83c21c526a0aff933c0200008b1effd7c1f80299b90b000000f7f9"
                 "8bce83c20f526a1aff933c0200005f5b5ec20800"),
    # PlayFoleySound and its table of eight types: type 0 plays slot 3 + (rand() >> 2) % 3, types 1 and 4 the ground's
    # contact (slot +0x388) and slot (rand() >> 2) % 3, type 5 slot (rand() >> 2) % 3, type 7 slot 6 as a loop whose
    # handle it keeps at 0x452c, type 6 slot 7, and types 2 and 3 go to AlpoSprite's.
    (0x100011d0, "8b44240483ec5083f80756578bf10f87c6000000ff2485c01200108b3e6a006a006a646a00ff1588240010c1f80299b90300"
                 "0000f7f903d18bce528d54241c52ff97800300005f5e83c450c208008b068bceff90880300008b3e6a006a006a646a00ff15"
                 "88240010c1f80299b903000000f7f98bce528d54243052ff97800300005f5e83c450c208008b066a006a006a646a018d4c24"
                 "406a06518bceff90800300008dbe2c450000b9050000008bf0f3a55f5e83c450c208008b166a006a006a646a008d4424546a"
                 "07508bceff92800300005f5e83c450c208008b4c246051508bceff15282000105f5e83c450c20800eb1100101e120010aa12"
                 "0010aa1200101e120010281200108912001059120010"),
)
# A seed module, by virtual address: the seed's vtable with its InitToyExtraCode, and the box's with its foley, its
# InitToyExtraCode and the routine that makes its seed.
SEED_SLOTS = {0x1000364c: {0x3e8: 0x10001250}, 0x10003ab8: {0x384: 0x10001440, 0x3e8: 0x10001350, 0x3f4: 0x100016c0}}
SEED_CODE = (
    # The seed's InitToyExtraCode, for a new toy: type 52, adjective 6 at 3, flavor 27, size 10 + (rand() >> 2) % 11,
    # mass 10 + (rand() >> 2) % 11, friction 28 + (rand() >> 2) % 11, tasty 25 + (rand() >> 2) % 11, bounce 15 +
    # (rand() >> 2) % 11 and pretty 100, and then Sprite_Seed::InitToyExtraCode.
    (0x10001250, "538b5c2408568bf184db0f84d00000008b0655576a346a02ff903c0200008b166a036a068bceff923c0200008b066a1b6a07"
                 "8bceff903c0200008b3d0c3500108b2effd7c1f80299b90b000000f7f98bce83c20a526a08ff953c0200008b2effd7c1f802"
                 "99b90b000000f7f98bce83c20a526a09ff953c0200008b2effd7c1f80299b90b000000f7f98bce83c21c526a0aff953c0200"
                 "008b2effd7c1f80299b90b000000f7f983c21952518bceff953c0200008b2effd7c1f80299b90b000000f7f98bce83c20f52"
                 "6a1aff953c0200008b166a646a1c8bceff923c0200005f5d8b4424108bce5053ff15603000105e5bc20800"),
    # The box's InitToyExtraCode, for a new toy: type 51, adjective 6 at 9, flavor 27, size 100, mass 55 +
    # (rand() >> 2) % 11, friction 28 + (rand() >> 2) % 5, tasty 10 + (rand() >> 2) % 11, chew 15 + (rand() >> 2) % 11
    # and bounce 5 + (rand() >> 2) % 11.
    (0x10001350, "8a4424045684c08bf10f84d00000008b0653576a336a02ff903c0200008b166a096a068bceff923c0200008b066a1b6a078b"
                 "ceff903c0200008b166a646a088bceff923c0200008b3d0c3500108b1effd7c1f80299b90b000000f7f98bce83c237526a09"
                 "ff933c0200008b1effd7c1f80299b905000000f7f98bce83c21c526a0aff933c0200008b1effd7c1f80299b90b000000f7f9"
                 "83c20a52518bceff933c0200008b1effd7c1f80299b90b000000f7f98bce83c20f526a13ff933c0200008b1effd7c1f80299"
                 "b90b000000f7f98bce83c205526a1aff933c0200005f5b5ec20800"),
    # The box's PlayFoleySound: type 0 plays slot 4 + (rand() >> 2) % 2, types 1 and 4 the ground's contact (slot
    # +0x388) and slot (rand() >> 2) % 4, and the others go to AlpoSprite's.
    (0x10001440, "83ec28568bf18b4c2430578bc183e800745d48741b83e80374168b44243850518bceff15643000105f5e83c428c208008b16"
                 "8bceff92880300008b3e6a006a006a646a00ff150c350010c1f802250300008079054883c8fc40508d44241c508bceff9780"
                 "0300005f5e83c428c208008b3e6a006a006a646a00ff150c350010c1f802250100008079054883c8fe4083c0048d4c242c50"
                 "518bceff97800300005f5e83c428c20800"),
    # The box's slot +0x3f4, which makes a sprite of the module's seed class.
    (0x100016c0, "6a00681085001068388300106a006a0168688500106a02ff151830001083c40c50e89201000083c414c3"),
)
# Each seed module: its box's and its seed's class with their ids, and the letter of its filmstrips.
FLOWERS = {"Tulip": ("Sprite_SBox_T1", 10068, "Sprite_Seed_T1", 10069),
           "Daisy": ("Sprite_SBox_D1", 10064, "Sprite_Seed_D1", 10065),
           "Rose": ("Sprite_SBox_R1", 10066, "Sprite_Seed_R1", 10067)}
CAN_GROUPS = {"RestingA": 1, "GrabbedA": 1, "DroppedA": 7, "PourA": 4, "PourB": 10, "PourC": 4}
BOX_GROUPS = {"RestingA": 1, "GrabbedA": 1, "DroppedA": 11}
# The Tulip seed's groups: a seed's, a picked plant's, twelve frames for each stage of each variety and one for each
# bloom and each Planted group.
TULIP_GROUPS = {"RestingA": 1, "GrabbedA": 1, "DroppedA": 9, "RestingB": 1, "GrabbedB": 1, "DroppedB": 11,
                **{f"Used{variety}{stage}": 12 for variety in "ABC" for stage in "ABCDEF"},
                **{f"Bloom{variety}A": 1 for variety in "ABC"},
                **{f"Planted{variety}{stage}": 1 for variety in "ABC" for stage in "ABCDEF"}}
CAN_SOUNDS = ["ty_wateringcandrop04.wav", "ty_wateringcandrop06.wav", "ty_wateringcandrop07.wav",
              "ty_wateringcanpickup00.wav", "ty_wateringcanpickup02.wav", "ty_wateringcanpickup03.wav", "waterpour.wav",
              "waterpourend.wav"]
BOX_SOUNDS = ["ty_dropbox01.wav", "ty_dropbox02.wav", "ty_dropbox03.wav", "ty_dropbox04.wav", "ty_pickbox01.wav",
              "ty_pickbox02.wav"]
# The saved Back Yard's adjectives of its first-fill can and seed box: type, adjective 6, flavor, size, mass, friction
# and bounce, and for the box tasty and chew as well.
SAVED = {"Watering Can": {2: 58, 6: 10, 7: 13, 8: 100, 9: 100, 10: 28, 26: 18},
         "Tulip Seeds": {2: 51, 6: 9, 7: 27, 8: 100, 9: 62, 10: 29, 11: 13, 19: 23, 26: 14}}
# Area_BackYard::SetAdjRegion, Back Yard RVA 0x19e0: its first four rectangles, each built from its bottom, right, top
# and left and appended to the row 0x58 into the region table, row 2 of rows of 0x2c bytes.
YARD_CODE = (
    (0x19e0, "83ec10565768ff0200008bf168ff03000068d00100006a008d4c2418e8bf0f00008b8e9c0700008b3d8c4100108d44240883"
             "c15850ffd768cf0100006a7168110100006a008d4c2418e8920f00008d4c2408518b8e9c07000083c158ffd768cf01000068"
             "16030000684601000068a70100008d4c2418e8650f00008b8e9c0700008d5424085283c158ffd768cf01000068ff03000068"
             "4901000068aa0300008d4c2418e8380f00008b8e9c0700008d4424085083c158ffd7"),
)


def sound_rows(toy: PeFile, name: str) -> list[str]:
    own = next(r for r in toy.resources if (r.kind, r.name) == ("TXT", name))
    return [PureWindowsPath(row.strip()).name.lower() for row in sound_paths(toy, own)[1]]


def group_counts(toy: PeFile, film: str, groups) -> dict:
    frames = decode_legacy_filmstrip(toy.get("FLH", film), toy.get("FLM", film))["frames"]
    return {group: len(filmstrip_group(frames, named_frame(frames, film, group))) for group in groups}


def rest_rect(toy: PeFile, film: str, group: str = "RestingA") -> tuple:
    frames = decode_legacy_filmstrip(toy.get("FLH", film), toy.get("FLM", film))["frames"]
    rest = frames[named_frame(frames, film, group)]
    return rest["left"], rest["top"], rest["right"], rest["bottom"]


def view(html: str, toy_id: str) -> str:
    """The element of a toy with the start of the view that holds it."""
    start = html.index(f'<g id="{toy_id}" ')
    return html[html.rindex("<svg", 0, start):html.index("</svg>", start)]


@unittest.skipUnless(GAME_DIR and (Path(GAME_DIR) / "Babyz.exe").is_file(),
                     "Set BABYZ_GAME_DIR to a Babyz installation with Babyz.exe.")
class InstalledGardenTests(unittest.TestCase):
    def test_seed_box_and_can_code_of_babyz_exe(self):
        exe = pefile.PE(str(Path(GAME_DIR) / "Babyz.exe"))
        base = exe.OPTIONAL_HEADER.ImageBase
        for address, expected in EXE_CODE:
            self.assertEqual(exe.get_data(address - base, len(expected) // 2).hex(), expected, hex(address))
        for table, names in EXE_TABLES.items():
            pointers = struct.unpack("<18I", exe.get_data(table - base, 72))
            self.assertEqual([exe.get_data(pointer - base, 12).partition(b"\0")[0].decode("ascii")
                              for pointer in pointers], names, hex(table))
        # The table RunAlways reads names each variety's bloom and then the stages' own groups, B to F.
        self.assertEqual(EXE_TABLES[0x7b5848][:6], ["BloomAA", "UsedAB", "UsedAC", "UsedAD", "UsedAE", "UsedAF"])

        # A seed under the water takes the toy branch (+0x30 only). SetUsed and SetRush are different slots.
        for slot, address in ((0x18, 0x419810), (0x2c, 0x419810), (0x30, 0x67e920),
                              (0x354, 0x6a8f74), (0x3f4, 0x6a91f5), (0x3fc, 0x6a908c)):
            self.assertEqual(exe.get_dword_at_rva(0x6eec44 + slot - base), address)
        self.assertEqual(exe.get_data(0x419817 - base, 2).hex(), "32c0")
        self.assertEqual(exe.get_data(0x67e927 - base, 2).hex(), "b001")
        # GetCommentIndex returns the signed short -1 after exhausting the comments. The two misspelled
        # Planted names never reach PushGroup.
        self.assertEqual(exe.get_data(0x4ab117 - base, 6).hex(), "66c745e4ffff")
        self.assertEqual(exe.get_data(0x4ab12c - base, 4).hex(), "668b45e4")
        self.assertEqual(set(SEED_GROUPS[6:]), set().union(*EXE_TABLES.values()) - {"PlantedDE", "PlantedDF"})

    def test_seed_and_treat_boxes_keep_the_other_kind_on_top_of_their_own_supply(self):
        with pefile.PE(str(Path(GAME_DIR) / "Babyz.exe"), fast_load=True) as exe:
            base = exe.OPTIONAL_HEADER.ImageBase
            for addresses, code in (
                # Both constructors set both flags. SetLive clears them when a seed sprouts.
                ((0x6a87f0, 0x6a9ee0), "c680d13d0000018b4de8c681d23d000001"),
                ((0x6a9206,), "8b4dfcc681d13d0000008b55fcc682d23d000000"),
                ((0x40e640,), "558bec51894dfc8b45fc8a80d13d00008be55dc3"),
                ((0x40e660,), "558bec51894dfc8b45fc8a80d23d00008be55dc3"),
                # Each initializes a mode 1 host with no fixed slots. MoveAlpoInside deletes one type only.
                ((0x6a96e1, 0x6aa062), "558bec51894dfc6a006a006a018b4dfc81c1503b0000"),
                ((0x6a9831,), "83f834751a837d0c0074146a018b45088b108b4d08ff527c"),
                ((0x6aa1b2,), "83f837751a837d0c0074146a018b45088b108b4d08ff527c"),
                # Otherwise set the grab rectangle and call Host::MoveAlpoInside (0x5e5f80).
                ((0x6a98c2,), "ff92000300008b450c508b4d08518b4dd8e8a8c6f3ff"),
                ((0x6aa243,), "ff92000300008b450c508b4d08518b4dd8e827bdf3ff"),
                # Give the last child the grab band. RunClicks starts with the last child.
                ((0x6a9b92, 0x6aa513), "44e96affffff8b45e8894588837d880074318b8d74ffffff81c128450000518b55e8"
                                       "8b45e48b4c90fc898d64ffffff8b9564ffffff8b028b8d64ffffffff9000030000"),
                ((0x5e38db,), "83e8018945fc837dfc007c448b4df08b91100100008b45fc833c82007430"),
                # RemAlpoExtraCode draws a replacement at +0x3f0 only when the size reached zero.
                ((0x6a98ef, 0x6aa270), "85c075188b4dfc81e9503b00008b45fc8b90b0c4ffffff92f0030000"),
                # Host::~Host marks each remaining child for deletion.
                ((0x5e31b2,), "8b85a4feffff8b108b8da4feffffff527c"),
            ):
                for address in addresses:
                    self.assertEqual(exe.get_data(address - base, len(code) // 2).hex(), code, hex(address))

        # All three seed varieties, the cookie and all four crackers use both AlpoSprite getters.
        for name, tables in [
            *((f"{flower} Seeds", (0x364c,)) for flower in FLOWERS),
            ("Cookie Jar", (0x3a90,)), ("Cracker Box", (0x4600, 0x4a5c, 0x4eb8, 0x5314)),
        ]:
            with self.subTest(toy=name), pefile.PE(str(Path(GAME_DIR) / "Resource/Toyz" / f"{name}.toy")) as module:
                imports = {item.address: item.name for entry in module.DIRECTORY_ENTRY_IMPORT for item in entry.imports}
                for table in tables:
                    for slot, expected in ((0x1d8, b"?GetSBoxable@AlpoSprite@@UBE_NXZ"),
                                           (0x1dc, b"?GetTBoxable@AlpoSprite@@UBE_NXZ")):
                        routine = module.get_dword_at_rva(table + slot) - module.OPTIONAL_HEADER.ImageBase
                        self.assertEqual(module.get_data(routine, 2), b"\xff\x25")
                        self.assertEqual(imports[module.get_dword_at_rva(routine + 2)], expected)

    def test_watering_can_checks_the_baby_behind_the_chest_in_room_draw_order(self):
        exe = pefile.PE(str(Path(GAME_DIR) / "Babyz.exe"))
        base = exe.OPTIONAL_HEADER.ImageBase
        exports = {item.name: item.address + base for item in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        self.assertEqual(exports[b"?GetIsBehind@AlpoSprite@@UBE_NABV1@@Z"], 0x641523)
        self.assertEqual(exe.get_dword_at_rva(0x6ce744 + 0x274 - base), 0x641523)
        self.assertEqual(exe.get_dword_at_rva(0x6ce744 + 0x410 - base), 0x52fe98)  # BabySprite::PushEvent
        for address, code in (
            # A fresh pour jumps straight to PourA. During a pour call baby.GetIsBehind(g_Case).
            (0x6aaca4, "0f8493050000"), (0x6aad76, "8b0d5c907c00"), (0x6aad91, "ff927402000025ff00000085c00f84d7010000"),
            # GetIsBehind requests flag 2 from the current room. GetHostList walks the same +0x110 array
            # FixZOrder writes, from index zero. Look for the other sprite strictly after this sprite.
            (0x64159b, "8b0d20747c00894dbc6a006a028b558c528d45e4508b4dbc51e8874becff"),
            (0x5061f8, "8b4d08e89fd80d00"), (0x5e3c45, "83e00285c00f84ec000000c745f800000000"),
            (0x5e3c5c, "83c101"), (0x5e3c83, "8b82100100008b4df8833c8800"),
            (0x5e63be, "8b82100100008b4dec8b55ec8b75dc8b1496891488"),
            (0x6415f8, "3b4d900f85930000008b55f083c2018955f0"), (0x64162c, "3b5508755ec645e001"),
            (0x641699, "c645dc00"),
            # Intersect the two draw rectangles, with zero width and height when apart or just touching.
            (0x6aadac, "ff5238"), (0x6aae0e, "ff5038"), (0x6aae20, "3b51087d35"), (0x6aae2e, "3b480c7d27"),
            (0x6aae3c, "3b027e1a"), (0x6aae49, "3b51047e0c"), (0x6aaf41, "8d4da4e8174bddff"),
            (0x47fa6a, "c700000000008b4dfcc74104000000008b55fcc74208000000008b45fcc7400c00000000"),
            # Subtract the intersection's width and height from the baby's. Either difference reaching 50
            # keeps event 14 and the write to field 0x4540 (0x9f0 relative to the can's Host).
            (0x6aaf49, "8b4dbc2b4db48b55ac2b55a42bca894da08b45c02b45b88b4db02b4da82bc189459c"),
            (0x6aaf6b, "837da0327d0a837d9c327d04c645dc00"), (0x6aaff7, "85c97468"), (0x6ab035, "6a0e"),
            (0x6ab04e, "ff92100400008b8524ffffff8b4dd88988f0090000"),
        ):
            self.assertEqual(exe.get_data(address - base, len(code) // 2).hex(), code, hex(address))

    def test_each_chest_is_a_direct_toy_target_for_the_watering_can(self):
        exe = pefile.PE(str(Path(GAME_DIR) / "Babyz.exe"))
        base = exe.OPTIONAL_HEADER.ImageBase
        # Match::ScreenAlpo skips a sprite marked for deletion. Its default Match::Test accepts every other sprite.
        self.assertEqual(exe.get_dword_at_rva(0x6c87e8 + 0xc - base), 0x5ebf18)
        self.assertEqual(exe.get_dword_at_rva(0x6c87e8 + 0x14 - base), 0x4024d0)
        for address, code in (
            # RunUpdate uses Match with flags zero. GetHostList visits the chest without descending into it.
            (0x6aab10, "c78578ffffffe8876c00c7458400000000"), (0x6aab31, "a120747c00898574ffffff6a006a00"),
            (0x6aab52, "e8e9b5e5ff"), (0x5e41ef, "c745f800000000"), (0x5e4228, "8b88100100008b55f88b049150"),
            (0x5e423d, "ff520c85c00f848d010000"), (0x5e43cb, "8b8d28ffffff8b118910e91efeffff"),
            (0x5ebf2d, "ff527825ff00000085c07549"), (0x5ebf71, "ff501425ff000000f7d81bc0234508"),
            (0x4024d7, "b001"), (0x6aabf7, "ff523025ff00000085c00f84ae060000"), (0x6aac24, "ff5238"),
        ):
            self.assertEqual(exe.get_data(address - base, len(code) // 2).hex(), code, hex(address))
        # Each chest's main table imports ToySprite's true answer to GetIsToyz and XSprite's rectangle.
        toy = b"?GetIsToyz@ToySprite@@UBE_NXZ"
        self.assertEqual(next(item.address for item in exe.DIRECTORY_ENTRY_EXPORT.symbols if item.name == toy) + base,
                         0x67e920)
        self.assertEqual(exe.get_data(0x67e927 - base, 2).hex(), "b001")
        for name in CHESTS:
            module = pefile.PE(str(Path(GAME_DIR) / CHEST_FOLDER / f"{name}.chest"))
            imports = {item.address: item.name for entry in module.DIRECTORY_ENTRY_IMPORT for item in entry.imports}
            for slot, expected in ((0x30, toy), (0x38, b"?GetDrawRect@XSprite@@UBEABU?$XTRect@HJ@@XZ")):
                routine = module.get_dword_at_rva(0x25c4 + slot) - module.OPTIONAL_HEADER.ImageBase
                self.assertEqual(module.get_data(routine, 2), b"\xff\x25", name)
                self.assertEqual(imports[module.get_dword_at_rva(routine + 2)], expected, name)

    def test_watering_can_checks_the_room_before_direct_contact_with_a_seated_baby(self):
        exe = pefile.PE(str(Path(GAME_DIR) / "Babyz.exe"))
        base = exe.OPTIONAL_HEADER.ImageBase
        for address, code in (
            # The chair and bathtub move the baby into their own Host. The can lists the
            # room with flags zero, which visits the furniture without descending into it.
            (0x62d6c4, "e8b788fbff"), (0x5e5fa0, "e8f0dc0000"),
            (0x6aab31, "a120747c00898574ffffff6a006a00"), (0x6aab52, "e8e9b5e5ff"), (0x5061fb, "e89fd80d00"),
            # CheckForScrubbingOrTickling asks IsPouringOnTopOfHead, a comparison with
            # the can's one target. WhichBallBeingPet can still find direct cursor contact.
            (0x5cb1d0, "83f83a7528"), (0x5cb1e7, "ff90f0030000"), (0x6ab552, "8b884045000033c03b4d080f94c0"),
            (0x5cb28c, "ff9220070000"), (0x5ce732, "ff90f0030000"), (0x5ce8a7, "e849b7ebff"),
        ):
            self.assertEqual(exe.get_data(address - base, len(code) // 2).hex(), code, hex(address))
        tub = pefile.PE(str(Path(GAME_DIR) / "Resource/Toyz/BathTub.toy"))
        imports = {item.address: item.name for entry in tub.DIRECTORY_ENTRY_IMPORT for item in entry.imports}
        self.assertEqual(tub.get_data(0x22dd, 9).hex(), "8bcf8b07ff501c84c0")
        self.assertEqual(tub.get_data(0x25ba, 6).hex(), "ff1568500010")
        self.assertEqual(imports[0x10005068], b"?MoveAlpoInside@Host@@UAE_NAAVAlpoSprite@@PAV2@@Z")

    def test_spoon_meals_and_music_player_answer_the_watering_cans_toy_test(self):
        # GetSprite installs the table for the actual toy. The player's needle has a separate table.
        for name, constructor, table in (
            ("Spoon", 0x1381, 0x2600), ("Record", 0x244d, 0x3664), ("Record Player", 0x2a2c, 0x4aa4),
            ("High Chair", 0x2b9d, 0x4600), ("BathTub", 0x164a, 0x5ad4),
            ("Banana Food Jar", 0x162b, 0x35c0), ("Carrot Food Jar", 0x162b, 0x35c0),
            ("Peas Food Jar", 0x162b, 0x35c0), ("Bowl of Meat With Gravy", 0x162b, 0x35c0),
            ("Oatmeal Food Bowl", 0x162b, 0x35c0), ("Veggies Food Bowl", 0x162b, 0x35c0),
        ):
            module = pefile.PE(str(Path(GAME_DIR) / "Resource/Toyz" / f"{name}.toy"))
            base = module.OPTIONAL_HEADER.ImageBase
            self.assertEqual(module.get_dword_at_rva(constructor), base + table, name)
            imports = {item.address: item.name for entry in module.DIRECTORY_ENTRY_IMPORT for item in entry.imports}
            for slot, expected in ((0x30, b"?GetIsToyz@ToySprite@@UBE_NXZ"),
                                   (0x38, b"?GetDrawRect@XSprite@@UBEABU?$XTRect@HJ@@XZ")):
                routine = module.get_dword_at_rva(table + slot) - base
                self.assertEqual(module.get_data(routine, 2), b"\xff\x25", name)
                self.assertEqual(imports[module.get_dword_at_rva(routine + 2)], expected, name)

    def test_garden_updates_follow_the_room_timer(self):
        exe = pefile.PE(str(Path(GAME_DIR) / "Babyz.exe"))
        base = exe.OPTIONAL_HEADER.ImageBase
        imports = {item.address: item.name for entry in exe.DIRECTORY_ENTRY_IMPORT for item in entry.imports}
        self.assertEqual(imports[0x6c86d4], b"SetTimer")
        self.assertEqual(imports[0x6c860c], b"PeekMessageA")
        self.assertEqual(imports[0x6c86cc], b"PostMessageA")
        self.assertEqual(exe.get_string_at_rva(0x784ac8 - base), b"Hyper Mode")
        for address, code in (
            # PetzApp::Run requests 30 ms for timer 0x3eb. DoWndProc routes it to DoWM_TIMER and the two
            # DoDrawFrame routines run the frame, increment the frame counter and call Oberon::Run.
            (0x50a9a9, "6a006a1e68eb030000a158487c008b88f407000051ff15d4866c00"),
            (0x50b2b7, "817d10eb030000750f8b4da8e877070000"), (0x50bb2f, "e806efffff"),
            (0x50aa8c, "e8a86b1000"), (0x6116c7, "8b827c06000083c0018b0d58487c0089817c060000"),
            (0x6117ae, "e8d41afeff"),
            # The skip count, a draw in progress and a room transition can suppress an update.
            (0x50ba76, "8b0d60487c0083793000743e"), (0x50bac0, "8b55d833c08a420485c07405"),
            (0x6116a2, "b910747c00e83618feff8845848b4d8481e1ff00000085c97405e9a2030000"),
            # Hyper Mode defaults to off. Only with it on and the queue empty does DoWM_TIMER
            # post another WM_TIMER for 0x3eb after the draw.
            (0x4cacef, "c6400900"), (0x4cc811, "6a016a0068c84a7800b990167c00e84ed7ffff8b4df4884109"),
            (0x50bb54, "8b1558487c0033c08a420985c07435"),
            (0x50bb6f, "ff150c866c0085c0751f6a0068eb03000068130100008b1558487c008b82f407000050ff15cc866c00"),
            # GetSecondsSinceFrame divides elapsed frames from +0x67c by 14. BabySprite::RunUpdate
            # checks the same counter modulo 14 for one decrement, then continues to HandleBiorhythms.
            (0x5d69f7, "a158487c008b807c0600002b450899b90e000000f7f9"),
            (0x58770c, "8b0d58487c008b817c06000099b90e000000f7f985d2753a"), (0x58814c, "ff9294060000"),
            # The room's RunAlways and RunUpdate, then Host's calls to those two slots of its sprites.
            (0x5f32cd, "ff5204"), (0x5f32e7, "ff5208"), (0x5e39cf, "ff5204"), (0x5e3a87, "ff5008"),
        ):
            self.assertEqual(exe.get_data(address - base, len(code) // 2).hex(), code, hex(address))
        self.assertEqual(exe.get_dword_at_rva(0x6eec0c + 4 - base), 0x6a89ae)  # Sprite_Seed::RunAlways
        self.assertEqual(exe.get_dword_at_rva(0x6efddc + 8 - base), 0x6aa9a8)  # Sprite_WCan::RunUpdate


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to rebuilt Babyz files or an installation.")
@patch("tools.babyz.closet.closet_names", attic_names)
class RebuiltGardenTests(unittest.TestCase):
    def test_watering_can_module(self):
        game = Path(GAME_DIR)
        path = game / "Resource/Toyz/Watering Can.toy"
        module = pefile.PE(str(path))
        base = module.OPTIONAL_HEADER.ImageBase
        self.assertEqual(base, 0x10000000)
        for table, slots in CAN_SLOTS.items():
            for slot, routine in slots.items():
                self.assertEqual(struct.unpack("<I", module.get_data(table - base + slot, 4))[0], routine,
                                 f"{table:#x}+{slot:#x}")
        for address, expected in CAN_CODE:
            self.assertEqual(module.get_data(address - base, len(expected) // 2).hex(), expected, hex(address))

    def test_seed_modules(self):
        game = Path(GAME_DIR)
        texts = []
        for flower in FLOWERS:
            with self.subTest(flower=flower):
                path = game / "Resource/Toyz" / f"{flower} Seeds.toy"
                module = pefile.PE(str(path))
                base = module.OPTIONAL_HEADER.ImageBase
                self.assertEqual(base, 0x10000000)
                for table, slots in SEED_SLOTS.items():
                    for slot, routine in slots.items():
                        self.assertEqual(struct.unpack("<I", module.get_data(table - base + slot, 4))[0], routine,
                                         f"{table:#x}+{slot:#x}")
                # Each module hands the load flag to the base seed initializer.
                imports = {item.address: item.name for entry in module.DIRECTORY_ENTRY_IMPORT for item in entry.imports}
                self.assertEqual(imports[0x10003060], b"?InitToyExtraCode@Sprite_Seed@@UAEX_NPAVHost@@@Z")
                # The three modules share the code the page cites.
                for address, expected in SEED_CODE:
                    self.assertEqual(module.get_data(address - base, len(expected) // 2).hex(), expected, hex(address))
                texts.append(module.get_data(0x1000, 0x1000))
        self.assertEqual(len(set(texts)), 1)

    def test_back_yard_ground(self):
        game = Path(GAME_DIR)
        yard = pefile.PE(str(game / "Resource/Area/Back Yard.env"))
        (address, expected), = YARD_CODE
        self.assertEqual(yard.get_data(address, len(expected) // 2).hex(), expected, hex(address))
        code = bytes.fromhex(expected)

        def push(value: int) -> bytes:
            return bytes([0x6a, value]) if value < 128 else b"\x68" + struct.pack("<i", value)

        # Each rectangle's bottom, right, top and left are pushed in that order. The first is split by the instruction
        # that keeps the Area.
        for number, (left, top, right, bottom) in enumerate(SEED_GROUND["Back Yard"]):
            pushes = push(bottom) + (b"\x8b\xf1" if number == 0 else b"") + push(right) + push(top) + push(left)
            self.assertIn(pushes + b"\x8d\x4c\x24\x18\xe8", code, number)
        # All four go to the row at 0x58, row 2.
        self.assertEqual(code.count(b"\x83\xc1\x58"), 4)

    def test_back_yard_pages_carry_the_can_and_the_seed_box(self):
        game = Path(GAME_DIR)
        can = PeFile(game / "Resource/Toyz/Watering Can.toy")
        tulip = PeFile(game / "Resource/Toyz/Tulip Seeds.toy")
        rests = {"Watering Can": rest_rect(can, "WCAN_X1"), "Tulip Seeds": rest_rect(tulip, "SBOX_T1")}
        seed_frames = [group for group in SEED_GROUPS for _ in range(TULIP_GROUPS[group])]
        if (PETZ_TOYS_DIR / "Tulip Seeds/sprites/SEED_T1.spr").is_file():
            seed_frames += ["PlantedAE", "PlantedAF"]
        for smaller in (False, True):
            with self.subTest(smaller=smaller), TemporaryDirectory() as temp:
                page = Path(temp) / "back-yard.html"
                write_room_page(game, "Back Yard", page, smaller_layout=smaller, pose_view="")
                html = page.read_text(encoding="utf-8")
                points = dict(ROOMS["Back Yard"].smaller if smaller else ROOMS["Back Yard"].larger)
                for toy_id, name, groups in (("back-yard-watering-can", "Watering Can", CAN_GROUPS),
                                             ("back-yard-tulip-seeds", "Tulip Seeds", BOX_GROUPS)):
                    left, top, right, bottom = rests[name]
                    dx, dy = centering_offset({"left": left, "top": top, "right": right, "bottom": bottom},
                                              points[name])
                    element = view(html, toy_id)
                    frame, toy = toy_attributes(element)
                    self.assertEqual(frame, {"class": "movable-toy", "viewbox": "0 0 1024 768"})
                    self.assertEqual(toy["id"], toy_id)
                    self.assertEqual(toy["data-toy-kind"], TOY_KINDS[name])
                    self.assertEqual((toy["role"], toy["tabindex"], toy["aria-pressed"]), ("button", "0", "false"))
                    self.assertEqual(toy["aria-label"], name)
                    self.assertEqual(toy["data-room"], "Back Yard")
                    self.assertEqual(toy["data-toy-size"], "100")
                    self.assertEqual(toy["transform"], f"translate({dx} {dy})")
                    self.assertEqual(re.findall(r'data-toy-frame="([^"]+)"', element),
                                     [group for group, count in groups.items() for _ in range(count)])
                # The seed's hidden model names no size and holds the groups a plant shows.
                element = view(html, "back-yard-tulip-seed")
                frame, toy = toy_attributes(element)
                self.assertEqual(frame, {"class": "movable-toy", "display": "none", "viewbox": "0 0 1024 768"})
                self.assertEqual(toy["id"], "back-yard-tulip-seed")
                self.assertEqual(toy["data-toy-kind"], "tulip-seed")
                self.assertEqual((toy["role"], toy["tabindex"], toy["aria-pressed"]), ("button", "0", "false"))
                self.assertEqual(toy["aria-label"], "Tulip")
                self.assertEqual(toy["data-room"], "Back Yard")
                self.assertNotIn("data-toy-size", toy)
                self.assertTrue(toy["transform"].startswith("translate("))
                self.assertEqual(re.findall(r'data-toy-frame="([^"]+)"', element), seed_frames)
                self.assertIn('<div class="scene" data-room="Back Yard" '
                              'data-seed-ground="0,464,1023,767;0,273,113,463;423,326,790,463;938,329,1023,463">', html)
                self.assertIn("Press the watering can, the beach ball or the duo ball and drag to carry it.", html)
                self.assertIn(CAN_INSTRUCTIONS + SEED_BOX_INSTRUCTIONS + SEED_INSTRUCTIONS, html)
                sounds = json.loads(re.search(r'id="back-yard-toy-audio">(.*?)</script>', html)[1])
                self.assertEqual({bank: {key: value for key, value in sounds[bank].items() if key != "clips"}
                                  for bank in ("wateringCan", "tulipSeeds")},
                                 {"wateringCan": {"drop": [0, 1, 2], "pickup": [3, 4, 5], "pour": [6], "pourEnd": [7]},
                                  "tulipSeeds": {"drop": [0, 1, 2, 3], "pickup": [4, 5]}})
                self.assertEqual({bank: len(sounds[bank]["clips"]) for bank in ("wateringCan", "tulipSeeds")},
                                 {"wateringCan": 8, "tulipSeeds": 6})
                for event in ("watering-can-pour", "watering-can-pour-end", "tulip-seeds-pickup", "tulip-seed-drop"):
                    self.assertIn(f'toyScene.addEventListener("babyz-{event}", () => ', html)

    def test_attic_closet_gives_the_can_and_the_three_seed_boxes(self):
        game = Path(GAME_DIR)
        kinds = ["watering-can", "tulip-seeds", "daisy-seeds", "rose-seeds"]
        # The Attic's closet holds the four after the pillows and the picture frames, and the Cuckoo Clock after them.
        self.assertEqual(closet_toys(game, "Attic", room_module(game, "Attic"))[5:9],
                         ["Watering Can", "Tulip Seeds", "Daisy Seeds", "Rose Seeds"])
        with TemporaryDirectory() as temp:
            page = Path(temp) / "attic.html"
            write_room_page(game, "Attic", page, pose_view="")
            html = page.read_text(encoding="utf-8")
        for kind in kinds:
            with self.subTest(kind=kind):
                # No first fill places it, so it is the hidden model of the closet's copies.
                self.assertTrue(view(html, f"attic-{kind}").startswith('<svg class="movable-toy" display="none" '))
                self.assertRegex(html, f'data-closet-item="{kind}"[^>]*data-takes="{kind}"')
                self.assertRegex(html, f' data-keeps="[^"]*\\b{kind}\\b')
        for flower in FLOWERS:
            with self.subTest(flower=flower):
                self.assertTrue(view(html, f"attic-{flower.lower()}-seed").startswith(
                    '<svg class="movable-toy" display="none" '))
        # The Attic fills no region row 2, so its page names no ground and says so.
        self.assertRegex(html, r'<div class="scene" data-room="Attic"(?![^>]*data-seed-ground)')
        self.assertIn(CAN_INSTRUCTIONS + SEED_BOX_INSTRUCTIONS + NO_GROUND_INSTRUCTIONS, html)
        self.assertNotIn(SEED_INSTRUCTIONS, html)
        self.assertIn("the blue picture frame, the watering can, the box of tulip seeds, the box of daisy seeds, the "
                      "box of rose seeds, the cuckoo clock or the bowl of flowers out of the closet to take one.", html)
        sounds = json.loads(re.search(r'id="attic-toy-audio">(.*?)</script>', html)[1])
        clips = {"wateringCan": 8, "tulipSeeds": 6, "daisySeeds": 6, "roseSeeds": 6}
        self.assertEqual({bank: len(sounds[bank]["clips"]) for bank in clips}, clips)

    def test_watering_can_and_seed_resources(self):
        game = Path(GAME_DIR)
        path = game / "Resource/Toyz/Watering Can.toy"
        toy = PeFile(path)
        # Its LoadInfo flags hold the Attic closet's category, 0x40000.
        record, = catalogue(toy)
        self.assertEqual((record["name"], record["id"], record["flags"]), ("Sprite_WCan_X1", 10076, 0x40003))
        self.assertEqual(record["flags"] & CLOSETS["attic-closet"].category, 0x40000)
        self.assertEqual(group_counts(toy, "WCAN_X1", CAN_GROUPS), CAN_GROUPS)
        self.assertEqual(rest_rect(toy, "WCAN_X1"), (57, 89, 164, 179))
        self.assertEqual(sound_rows(toy, "SOUNDS_WCAN_X1"), CAN_SOUNDS)
        for flower, (box_class, box_id, seed_class, seed_id) in FLOWERS.items():
            with self.subTest(flower=flower):
                path = game / "Resource/Toyz" / f"{flower} Seeds.toy"
                toy = PeFile(path)
                # The box's LoadInfo flags hold the Attic closet's category, and the seed's hold no closet's.
                self.assertEqual({(record["name"], record["id"], record["flags"]) for record in catalogue(toy)},
                                 {(box_class, box_id, 0x40003), (seed_class, seed_id, 1)})
                letter = flower[0]
                self.assertEqual(SEEDS[flower], (f"{flower} Seeds", f"{flower.lower()}-seed"))
                # Every seed filmstrip holds the groups the pages show and the 18 Planted groups, and none holds the
                # two names the executable's table misspells.
                names = {frame["name"] for frame in decode_legacy_filmstrip(
                    toy.get("FLH", f"SEED_{letter}1"), toy.get("FLM", f"SEED_{letter}1"))["frames"]}
                self.assertLessEqual({*SEED_GROUPS, *TULIP_GROUPS}, names)
                self.assertFalse({"PlantedDE", "PlantedDF"} & names)
                self.assertLessEqual(set(BOX_GROUPS), {frame["name"] for frame in decode_legacy_filmstrip(
                    toy.get("FLH", f"SBOX_{letter}1"), toy.get("FLM", f"SBOX_{letter}1"))["frames"]})
                self.assertEqual(sound_rows(toy, f"SOUNDS_SBOX_{letter}1"), BOX_SOUNDS)
        tulip = PeFile(game / "Resource/Toyz/Tulip Seeds.toy")
        self.assertEqual(group_counts(tulip, "SBOX_T1", BOX_GROUPS), BOX_GROUPS)
        self.assertEqual((rest_rect(tulip, "SBOX_T1"), rest_rect(tulip, "SBOX_T1", "GrabbedA")),
                         ((106, 68, 152, 117), (102, 60, 149, 112)))
        self.assertEqual(group_counts(tulip, "SEED_T1", TULIP_GROUPS), TULIP_GROUPS)
        self.assertEqual((rest_rect(tulip, "SEED_T1"), rest_rect(tulip, "SEED_T1", "RestingB")),
                         ((125, 91, 134, 98), (81, 89, 135, 111)))

    def test_back_yard_restores_the_can_and_seed_box_before_the_first_frame(self):
        # The size comes from the stock first fill, independently of these saved draws.
        draws = {name: {i: value for i, value in fields.items() if i != 8} for name, fields in SAVED.items()}
        data = room_records("Back Yard", adjectives=draws)
        records = saved_toy_placements(data, SAVED, "Back Yard")
        points = dict(ROOMS["Back Yard"].larger)
        game = Path(GAME_DIR)
        colors = indexed_bitmap(room_module(game, "Back Yard").get("BMP", "BACKYARD"))[3]
        for toy, expected in SAVED.items():
            with self.subTest(toy=toy):
                record, = records[toy]
                self.assertEqual(record.rect, points[toy] * 2)
                fields = struct.unpack_from("<39i", data, record.record * 736 + 0x220)
                self.assertEqual({number: fields[number] for number in expected}, expected)
                self.assertEqual((record.size, record.friction, record.elasticity),
                                 (expected[8], expected[10], expected[26]))
                view = movable_toy_view(game, 1024, 768, colors, toy, record, room="Back Yard")
                self.assertIn(f'data-toy-size="{expected[8]}"', view)
                self.assertIn(f'data-friction="{expected[10]}" data-elasticity="{expected[26]}"', view)
                film = "WCAN_X1" if toy == "Watering Can" else "SBOX_T1"
                left, top, right, bottom = rest_rect(PeFile(game / "Resource/Toyz" / f"{toy}.toy"), film)
                dx = points[toy][0] - (left + right) // 2
                dy = points[toy][1] - (top + bottom) // 2
                self.assertIn(f'transform="translate({dx} {dy})"', view)


if __name__ == "__main__":
    unittest.main()
