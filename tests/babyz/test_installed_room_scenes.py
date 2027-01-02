"""Compare the prepared Attic, Back Yard, Clothes Closet, Family Room and Playroom with a supplied Babyz installation
(babyz/rooms.md), the butterflies at their windows (babyz/toys.md#the-flowers-and-the-butterflies) and the Back
Yard's outdoor recordings and the sound settings (babyz/rooms.md#sound-settings).
The module, layout, generated toy placement and hosted page checks also run against rebuilt files.
"""

from hashlib import sha256
import json
import os
from pathlib import Path, PureWindowsPath
import re
import shutil
import struct
import subprocess
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
import xml.etree.ElementTree as ET

import pefile

from server.petz.assets import PeFile
from server.petz.textures import indexed_bitmap
from tests.babyz.room_fixture import attic_names, room_records, write_room_keys
from tests.babyz.test_installed_rooms import FINGERPRINTS as ROOM_FINGERPRINTS
from tests.babyz.test_kitchen_magnets import magnet
from tools.babyz.back_yard import SOUND_LIST as YARD_SOUND_LIST, SOUNDS as YARD_SOUNDS
from tools.babyz.butterflies import GROUPS as FLIGHT_GROUPS, KINDS as BUTTERFLY_KINDS, WINDOWS as BUTTERFLY_WINDOWS
from tools.babyz.closet import closet_toys
from tools.babyz.kitchen_browser import magnet_view
from tools.babyz.kitchen_feeding import carried_bottle
from tools.babyz.kitchen_fridge import frames_of
from tools.babyz.kitchen_preview import first_fill_magnets, first_fill_points as kitchen_fill, kitchen_layers
from tools.babyz.nursery_browser import (filmstrip_group, larger_layout_toys, movable_toy_view, room_toys,
                                         saved_center, saved_toy_placements)
from tools.babyz.nursery_preview import RESTING_3D_TOYS, first_fill_points as nursery_fill, named_frame, resting_3d_toy
from tools.babyz.petz_shared_toys import PETZ_TOYS_DIR
from tools.babyz.pose_preview import entry_pose_view
from tools.babyz.room_browser import BUTTERFLY_INSTRUCTIONS, write_room_page
from tools.babyz.room_inventory import saved_keys, sound_paths
from tools.babyz.room_preview import (MIRROR_STRIP, RESTING_FILMSTRIPS, ROOMS, room_layers, room_module, toy_layer,
                                     write_preview)
from tools.petz.assets.kinds import dialogs
from tools.petz.assets.kinds.surface_maps import decode as decode_surface_map

GAME = Path(os.environ.get("BABYZ_GAME_DIR", ""))
EXE = "Babyz.exe"
ATTIC, BACK_YARD, CLOSET, FAMILY, PLAYROOM = (f"Resource/Area/{room}.env" for room in
                                              ("Attic", "Back Yard", "Clothes Closet", "Family Room", "Playroom"))
TUB, PLAYER = "Resource/Toyz/BathTub.toy", "Resource/Toyz/Record Player.toy"
FLOWERS = "Resource/Toyz/Flowers.toy"
TOYS = {
    "BathTub": "6b1db303f9fe1a7715cea8f806d886155f597e74d704ea7efe6ac02d602dc9ac",
    "Beach Ball": "f0e1c07cf45dd89a268bb37c228c9e9ad048d29b0d3c9ad45b8fbc40db01c8b3",
    "Big Teddy Bear": "1aa80dd213ef5132f3210f37f1799acc219113ddcb5499d12788450cb14793d4",
    "Blue Brush": "036c3a6a91fe672f5b245f0a00b7fb1af0cfd43a296df0d4218f26d86012f5ea",
    "Blue Pillow": "b7a0158031913cafb66a1c662c8350a4690b46e51dd626c413f4a60ad067dcab",
    "Brown Rag Doll": "f06cc8fbe383e56f04de36d7ad0210c0eff22c2c03633aef60e43fbe6e18536a",
    "Cuckoo Clock": "dc3e7724c3ff67f982b3755d427962769aec58ed71a3c53b00af08e67566a1b8",
    "Drum": "40b3745f5b9736d185e7019ff67e8b9e717d9b4497bd45fb5e458d6b87eb9110",
    "Firetruck": "767a5c4fd809676d9f997545c6a1e311f8570c13d5615691a97d85fc66cdbdf7",
    "Floor Piano": "c70d4676094f765c11c5d408ec440886fd84aebcce2885816693b5fb45be24f4",
    "Flowers": "1184c6b49abf4ca4f50eee59e27c51d4bb93230d9903eaafde7575d0fca159f5",
    "Plane": "ab1abab3427d2e3661c707af2a75d5cd45af1e6af758b43f863dd3ba0b36fdf8",
    "Rag": "2bd1af3e12d812ac3b0f30107035a548a088c95b1ec87ff2a08f4712c4f6e2f2",
    "Rattle": "211885fa454e8c55435f17bb6967e94bf1ff2087071074b7e1d32f9069f26291",
    "Record Player": "5b61a80237918509b51e4770e54a7db504e01f115cee7c2ac4fbfca305baf79d",
    "Rubber Ducky": "1640e65db082681b88daaa7cea1d95513df437e98a7236ebb7e4666a5ef6c6c0",
    "Rubber Duo Ball": "961c21274557f7b29b4c2bb272f2707fbf5f34709a0da7f73b563e95b55ec929",
    "Rubber Star Ball": "b6b960e4eac40dd6e136d2fb24c0fe72de5abee5c5564a2f8153b6678f04b4ca",
    "Stuffed Man": "b098dae9416f0a57a4ff58f68a016fc7d5a5da99c5066af592d4066e20b734d8",
    "Tall Green Plant": "74793490f0abe3cfdd7bbdeb9cc6e00188c01c6f62bcb0000f20f38142ba8f12",
    "Teddy Bear": "4dd1c58c0d7dbcaeabfeeab660e582fee360aa98182058f40466b01a71210a60",
    "Towel": "0d825ee240fbfc24285a3e8d733bce9579a8aec6aa2e608f26cd03da7827492f",
    "Train": "8a671d984ef78be66a812e5fe312acb0bdc08a5ada673ab8f7cfdaa56d29af6f",
    "Tulip Seeds": "b9c72df8377c62a6401ac29556b8683a010d3cb3a30d59948de8eb9ccfc229f2",
    "Watering Can": "bdbed9f216945d4d2bac7c3dec6f19f8bde9afd8aaa908e1653b156a3b5ffb20",
    "White Pillow": "2f8125a348f0865f89a3c702a824f04c78be002955756fb79a2163747ff2f76c",
}
CODE = (
    # Sprite_Dumb_Alpo::Init and Sprite_Smart_Alpo_Prop::Init give -50,000, jump to the frame their name or group
    # argument names and take its bounds as the draw rectangle. AlpoSprite::Draw draws the current frame there.
    (EXE, 0x667a41, "c781f8430000b03cffff"),
    (EXE, 0x667b2f, "8b8d84f9ffff81c108450000898d9cf9ffff8b9584f9ffff8b82b44400008985a0f9ffff8b8d9cf9ffff518b8da0f9ffffe8"
                    "0e35e4ff0fbfd085d27c1e8b859cf9ffff508b8da0f9ffffe8f534e4ff508b8da0f9ffffe8d038e4ff8b8d84f9ffff8b91b444"
                    "0000899588f9ffff8b8584f9ffff0508450000508b8d88f9ffffe8c034e4ff508d8d8cf9ffff518b8d88f9ffffe83132e4ff8b"
                    "108995a4f9ffff8b4804898da8f9ffff8b50088995acf9ffff8b400c8985b0f9ffff8d8da4f9ffff518b9584f9ffff8b028b8d"
                    "84f9ffffff503c"),
    (EXE, 0x6768f7, "c781f8430000b03cffff"),
    (EXE, 0x676a0d, "8b5514528b8da0f9ffffe85746e3ff508b8da0f9ffffe8324ae3ff8b8588f9ffff8b88b4440000898d8cf9ffff8b5514528b8d"
                    "8cf9ffffe82a46e3ff508d8590f9ffff508b8d8cf9ffffe89b43e3ff8b08898da4f9ffff8b50048995a8f9ffff8b4808898dac"
                    "f9ffff8b500c8995b0f9ffff8d85a4f9ffff508b8d88f9ffff8b118b8d88f9ffffff523c"),
    (EXE, 0x649942, "558bec83ec08894df88b45f883b8b444000000742f8b4df88b91b44400008955fc6a0068fd0000008b4508508b4d0c518b5510"
                    "528b45fc668b481e518b4dfce80323e6ff8be55dc21000"),
    # SpriteCloset::Draw: without a door, or with an open one, EntireArea draws only when byte 0x4791 is set. The
    # closet constructor stores its fifteenth argument there.
    (EXE, 0x6626f0, "8b8df0feffff83b9804500000074298b95f0feffff8b8a804500008b85f0feffff8b90804500008b02ff90d403000083f801"
                    "0f85190800008b8df0feffff33d28a919147000085d2747a"),
    (EXE, 0x65fd72, "8a4540888291470000"),
    # Each closet constructor pushes that flag, its justification, its buttons flag and no door, except the medicine
    # cabinet, which passes its doors.
    (EXE, 0x67d866, "6a006a016a016a00"), (EXE, 0x6800a6, "6a006a016a016a00"), (EXE, 0x67df66, "6a016a006a016a00"),
    (EXE, 0x67dbe6, "6a016a006a006a00"), (EXE, 0x67ef46, "6a006a016a006a00"), (EXE, 0x67e2e6, "6a006a016a016a00"),
    (EXE, 0x67e836, "6a016a016a018b551852"), (EXE, 0x67ebc9, "6a006a016a016a00"), (EXE, 0x6752c0, "6a006a016a016a00"),
    # A tri-state button starts in state 0 and draws only in states 1 and 2.
    (EXE, 0x676f67, "c7802c45000000000000"),
    (EXE, 0x677c9d, "8b85fcfeffff8b882c450000898df8feffff83bdf8feffff01740e83bdf8feffff027466e9c0000000"),
    # Sprite_Cloc: the constructor clears the physical flag. A clock that is not physical pushes HangingA with the depth
    # offset -40,000 and rests in HangingA.
    (EXE, 0x6977eb, "c681df3d000000"),
    (EXE, 0x697ad8, "8a91df3d000085d275648b85f4feffff8b88b4440000898df8feffff686c217b008b8df8feffffe86f35e1ff0fbfd085d27c1e"
                    "6a00686c217b008b8df8feffffe85635e1ff508b8df8feffffe86e37e1ff8b85f4feffffc780f8430000c063ffff8b8df4fe"
                    "ffffc6810444000001"),
    (EXE, 0x69833d, "558bec83ec0c894dfc8b45fc8b108b4dfcff92fc01000025ff00000085c07409c745f89c217b00eb07c745f8a8217b008b45fc"
                    "8b108b4dfcff92fc01000025ff00000085c07409c745f4b4217b00eb07c745f4c0217b008b45f8508b4df4518b5508528b4d"
                    "fce8011efeff"),
    # Sprite_Record_Player_X1 rests the player and its needle in RestingA, and its Draw puts the needle's top-right
    # corner at the player's draw point plus (54, -35).
    (EXE, 0x63a478, "c745e87c377a00"),
    (EXE, 0x63a4bd, "ff92f403000025ff00000085c0753e8b45e08b88544500008b91b44400008955e46888377a008b4de4e8880be7ff0fbfc085c0"
                    "7c186a006888377a008b"),
    (EXE, 0x63a637, "ff52408b088b5004894de08955e48b45e083c0368945e08b4de483e923894de48b55e08955f08b45e48945ec8b4dd82b4dd08b"
                    "55f02bd18955e88b45dc2b45d48b4dec03c8894df48d55e8528b45a48b88544500008b55a48b82544500008b10"),
    # XSprite::GetDrawPoint is the middle of the draw rectangle, truncated.
    (EXE, 0x42c6e0, "558bec83ec20894de08b45e005400100008945e48b4de48b410c8b55e4034204992bc2d1f88945e88b45e4"),
    # Oberon::Run copies the screen's strip into every Reflective sprite's port after drawing. XCopyBitsMask copies
    # where the mask holds 0xfd and reads the source backwards when flipped. GetReflectInfo answers the port at 0x44bc
    # and the strip at 0x44c4.
    (EXE, 0x5f3347, "6a268b55b88b424c8b4dfc8b14888955a88b45a88b108b4da8ff923802000083f8640f85920000008d45e8508d4df8518b55b8"
                    "8b424c8b4dfc8b14888955a48b45a48b108b4da4ff92b80300008b45e88945d88b4df0894de08b55ec8955dc8b45f48945e48b"
                    "4de02b4dd8894de0c745d8000000008b55e42b55dc8955e4c745dc000000006a008d45d8508d4de8518b55f8528b0d08f27b00"
                    "e8f36ee8ff"),
    (EXE, 0x47a185, "8b4dcc33d28a118b45cc83c0018945cc81fafd000000751e8b4de88b55c88a0288018b4de883c101894de88b55c883ea018955"
                    "c8eb128b45c883e8018945c88b4de883c101894de8eba7"),
    (EXE, 0x411480, "558bec83ec08894df88b45088b4df88b91bc44000089108b45f805c44400008945fc8b4d0c8b55fc8b0289018b4d0c8b55fc8b"
                    "42088941088b4d0c8b55fc8b42048941048b4d0c8b55fc8b420c89410c8be55dc20800"),
    # The fireplace starts in FireNormal. RunUpdate pushes the burning groups only while byte 0x45c8 is set, which the
    # constructor clears and the switch's callback sets.
    (FAMILY, 0x10002a1d, "686cd70010684cd700105168e8030000ff15285000108b8e580a000083c40450ff97c8030000"),
    (FAMILY, 0x1000140e, "8a83780a000084c00f8427010000"),
    (FAMILY, 0x100011ed, "889ec8450000"), (FAMILY, 0x100017a7, "c686c845000001"),
    # Mirror::Init: a dumb prop named EntireArea, Reflective (38) at 100 and its frame drawn whole into the mask port.
    # Mirror::Draw: the frame, the strip 215 (0xd7) pixels to its left, then its port flipped through the mask.
    (CLOSET, 0x1000124e, "ff1588540010"), (CLOSET, 0x1000128e, "8b16556a646a268bceff923c020000"),
    (CLOSET, 0x1000138c, "8b8eb44400006870f40010ff1584540010538d4c24106aff518b8ec04400008d5424180fbfc052518b8eb444000050ff1570"
                         "540010"),
    (CLOSET, 0x10001410, "83ec205355568bf1578b06ff50388b088b6c243c894c24108b5004895424148b4808894c24188b4c24388b500c8b442440"
                         "8954241c8b542434505551528bceff15945400108d86c44400008bd08b3a8b5a048b4a082bcf8b7c24108b520c03cf2bd38b"
                         "5c241403d3894c2428893889480889580489500c8b48088954242c8bd781c129ffffff81c229ffffff894808897c242089"
                         "108b78048bca8b50088b400c2bd12bc733c98944241c894c2410894c2414518b8ec04400008d4424148954241c6a01508d"
                         "54242c518b8ebc4400008d442420525055895c2440ff15905400105f5e5d5b83c420c21000"),
    # DiaperGenie::Init jumps to Genie_State1 in state 1 and to Closed otherwise. Its Draw draws the current frame.
    (CLOSET, 0x100019d5, "8b8610450000bd08f5001083f8017405bde4f400108bbeb44400008b1d84540010558bcfffd36685c07c0e558bcfffd350"
                         "8bcfff1580540010"),
    (CLOSET, 0x100017f0, "83ec108b4424188b10895424008b5004895424048b5008895424088b5424208b400c52894424108b442420508d5424088d44"
                         "24085250ff159454001083c410c21000"),
    # Medicine_Cabinet_Doors::Draw returns at once.
    (CLOSET, 0x10001e40, "c21000"),
    # Sprite_BathTub_X1: _Back and _Front filmstrips, the front in SloshSmall, Back as the resting group, the slosh
    # counter stopped and the state cleared, then Draw: the tub, its toys and the front 15 pixels lower.
    (TUB, 0x10001a81, "6824b60010"), (TUB, 0x10001b66, "68f0b50010"),
    (TUB, 0x10001bec, "68e4b5001066c7401e00008bbe284500008bcfffd36685c05d7c1268e4b500108bcfffd3508bcfff1580540010"),
    (TUB, 0x100027fe, "85db7505bbf8b500108bbeb4440000558b2d84540010538bcfffd56685c07c106a00538bcfffd5508bcfff157c540010"),
    (TUB, 0x10001854, "33db"), (TUB, 0x100018ee, "c7868c450000ffffffff899e90450000"),
    (TUB, 0x10002f44, "ff15a4540010"),
    (TUB, 0x10002f8c, "8b44241433ff3bc57e1a8b44241055538b0cb88b11ff92800000008b442414473bf87ce6"),
    (TUB, 0x10002fb0, "8b869045000083f80175238b8e284500008b2d845400106870b60010ffd58bbe284500006870b600100fbfd8eb4983f80275"
                      "238b8e284500008b2d845400106864b60010ffd58bbe284500006864b600100fbfd8eb218b8e284500008b2d8454001068e4"
                      "b50010ffd58bbe2845000068e4b500100fbfd88bcfffd5508bcfff15245000108b8e8c4500008bd385c9895424787c1903d9"
                      "413bc8898e8c4500007e0cc7868c450000ffffffff8bda8b068bceff50388bc8538b11895424208b41048944242483c00f8b"
                      "5108895424288b490c8944242483c10f8d442440"),
    (TUB, 0x100030fa, "8b4c242c8b5424282be88b442424f7df03c703cf894424248b442430f7dd03c503d589442430894c242c8d442424895424288b"
                      "54247c8d4c242450518b8e284500005253ff1528500010"),
    # The Record Player module builds Babyz.exe's class, jumps its needle to RestingA and moves the needle inside the
    # player through the player's Host.
    (PLAYER, 0x1000155b, "8b15b4440010"),
    (PLAYER, 0x100013ab, "6870a400108bcfffd36685c07c126870a400108bcfffd3508bcfff1580440010"),
    (PLAYER, 0x100023dc, "8b97503b00008d8f503b00006a0050ff5218"),
    # Area::RealGoToArea sorts the room's sprites with Host::FixZOrder(true) and Oberon::Run with FixZOrder(false) in
    # every run, which compares two neighbours only where one of them has byte 0x4404 set or their rectangles do not
    # overlap. AlpoSprite::SetZNow sets that byte, and each sort clears it.
    (EXE, 0x687c15, "6a018b8d64ffffffe8f3e3f5ff"), (EXE, 0x5f32f3, "6a008b4dc8e8182dffff"),
    (EXE, 0x5e6131, "8b450825ff00000085c00f85bb0000008b4dd08a91044400008855b08b45b025ff00000085c00f859f0000008b4df08a9104"
                    "4400008855ac8b45ac25ff00000085c00f85830000008b4df08b118b4df0ff92c40200008945a48b45d08b108b4dd0ff92c4"
                    "0200008945a88b45a88b4da48b103b51087d358b45a88b4da48b50043b510c7d278b45a88b4da48b50083b117e1a8b45a88b"
                    "4da48b500c3b51047e0cc78520ffffff00000000eb0ac78520ffffff0100000033c083bd20ffffff000f94c025ff00000085"
                    "c07571"),
    (EXE, 0x40fb90, "558bec51894dfc8b45fc8a4d08888804440000"), (EXE, 0x5e6437, "c6810444000000"),
    # DroppedAtFoodBowl and FoodFight write mode 3 and the mark to the landing and play targets respectively.
    (EXE, 0x532f9c, "c7850cfeffff03000000eb0ac7850cfeffffffffffff8b8d40feffff8b950cfeffff899118440000"
                    "8b45ec8b88b8470000898d3cfeffff8b953cfeffffc6820444000001"),
    (EXE, 0x53376a, "c785dcfdffff03000000eb0ac785dcfdffffffffffff8b8de4feffff8b95dcfdffff899118440000"
                    "8b45e88b880c540000898de0feffff8b95e0feffffc6820444000001"),
    # DroppedAtBlocks skips the mark for adjective 2 equal to 6 (a block). The bucket gets mode 3.
    (EXE, 0x5bef72, "6a028b959cfcffff8b028b8d9cfcffffff903802000033c983f8060f94c1884dec"),
    (EXE, 0x5bf240, "8b55ec81e2ff00000085d2756e8b45e88b88b8470000"),
    (EXE, 0x5bf277, "c78594fcffff03000000eb0ac78594fcffffffffffff8b85b8fcffff8b8d94fcffff898818440000"
                    "8b55e88b82b84700008985b4fcffff8b8db4fcffffc6810444000001"),
    # PlayBlocks marks the base at +0x541c with mode 0 and the bucket at +0x7668 with mode 3.
    (EXE, 0x5bdb7a, "c78534ffffff00000000eb0ac78534ffffffffffffff8b8574ffffff8b8d34ffffff898818440000"
                    "8b55f48b821c540000898568ffffff8b8d68ffffffc6810444000001"),
    (EXE, 0x5bdc7d, "c78530ffffff03000000eb0ac78530ffffffffffffff8b8d60ffffff8b9530ffffff899118440000"
                    "8b45f48b8868760000898d54ffffff8b9554ffffffc6820444000001"),
    # Host::FixZFixes switches on +0x4418. Mode 0 skips a toy already behind, mode 3 one already in front.
    (EXE, 0x5e6c4b, "8b82184400008945c4837dc4030f870c0300008b4dc4ff248d706f5e00"),
    (EXE, 0x5e6f70, "526f5e002a6e5e00686c5e00936d5e00"),
    (EXE, 0x5e6f52, "8b45083b45fc7e108b4dfc518b5508528b4d0ce816000000"),
    (EXE, 0x5e6d93, "8b45083b45fc0f8d860000008b4d083b4dfc747e8b550c8b028b4d088b14888955d8"),
)
# Babyz.exe string literals the code above pushes.
LITERALS = {0x7b216c: "HangingA", 0x7b219c: "RestingA", 0x7b21a8: "HangingA", 0x7b21b4: "GrabbedA", 0x7b21c0: "MountedA",
            0x7a377c: "RestingA", 0x7a3788: "RestingA", 0x7a6bb8: "EntireArea"}
# Module literals: the text each pushes.
MODULE_LITERALS = [(FAMILY, 0x1000d76c, "FireNormal"), (FAMILY, 0x1000d74c, r"Familyroom\FamilyRoom_Fire.flm"),
                   (CLOSET, 0x1000f470, "EntireArea"), (CLOSET, 0x1000f508, "Genie_State1"), (CLOSET, 0x1000f4e4, "Closed"),
                   (TUB, 0x1000b624, "_Back"), (TUB, 0x1000b5f0, "_Front"), (TUB, 0x1000b5e4, "SloshSmall"),
                   (TUB, 0x1000b5f8, "Back"), (TUB, 0x1000b670, "SloshInMid"), (TUB, 0x1000b664, "SloshBig"),
                   (PLAYER, 0x1000a470, "RestingA")]
# The props each room builds and draws, or draws nothing with: module, constructor call, constructor, name push and
# name, filmstrip push and filmstrip.
PROPS = [
    (ATTIC, 0x10001694, "??0Sprite_Window@@", 0x1000168d, "Window", 0x100016da, r"Attic\Attic_Window.flm"),
    (BACK_YARD, 0x10002323, "??0Sprite_Dumb_Alpo@@", 0x1000231c, "Dino", 0x10002363, r"Backyard\Backyard_Dino.flm"),
    (CLOSET, 0x10002bf4, "??0Sprite_Dumb_Alpo@@", 0x10002be5, "EntireArea", 0x10002c50,
     r"ClothesCloset\ChangeRoom_Mirror.flm"),
    (FAMILY, 0x100026a5, "??0Sprite_Dumb_Alpo@@", 0x10002696, "Mask", 0x100026f9, r"Familyroom\Record_Closet_Mask.flm"),
    (FAMILY, 0x10002761, "??0Sprite_Window@@", 0x1000275a, "Window", 0x100027a3, r"Familyroom\FamilyRoom_Wind.flm"),
    (FAMILY, 0x10002959, "??0Sprite_Bi_State_Alpo@@", 0x1000294a, "Key", 0x1000299c,
     r"Familyroom\FamilyRoom_Fireplace_Key.flm"),
    (PLAYROOM, 0x10001654, "??0Sprite_Window@@", 0x1000164d, "Window", 0x1000169a, r"Playroom\Playroom_Wind.flm"),
    (PLAYROOM, 0x1000182f, "??0Sprite_Dumb_Alpo@@", 0x10001828, "Static_Wind", 0x1000186d,
     r"Playroom\Playroom_Static_Window.flm"),
]
DRAW = "?Draw@{}@@UAEXPAU?$XTRect@HJ@@0PAVXDrawPort@@W4EStackDraw@@@Z"
# Babyz.exe vtables, slot by slot: the exported routine each slot holds.
EXE_VTABLES = {
    "??_7Sprite_Dumb_Alpo@@6BXSound@@@": {0x84: DRAW.format("Sprite_Dumb_Alpo"),
                                          0x3c8: "?Init@Sprite_Dumb_Alpo@@UAEXFPBVXLibraryList@@PBD@Z"},
    "??_7Sprite_Smart_Alpo_Prop@@6BXSound@@@": {0x84: DRAW.format("Sprite_Smart_Alpo_Prop"),
                                                0x3c8: "?Init@Sprite_Smart_Alpo_Prop@@UAEXFPBVXLibraryList@@PBD1@Z"},
    **{f"??_7{closet}@@6BXSound@@@": {0x84: DRAW.format("SpriteCloset")} for closet in (
        "SpriteAtticStorageCloset", "SpritePlayroomToyCloset", "SpriteChangeroomClothesCloset",
        "SpriteChangeroomBottomClothesCloset", "SpriteChangeroomSocksCloset", "SpriteChangeroomDiaperCloset",
        "SpriteChangeRoomMedicineCabinet", "SpriteChangeroomMiscCloset")},
    "??_7SpriteFamilyRoomRecordCabinet@@6BXSound@@@": {0x84: DRAW.format("SpriteRecordCloset")},
    "??_7Sprite_Tri_State_Button@@6BXSound@@@": {0x84: DRAW.format("Sprite_Tri_State_Button")},
    "??_7Sprite_Cloc@@6BXSound@@@": {0x84: DRAW.format("Sprite_Cloc"),
                                     0x2dc: "?RemInHostExtraCode@Sprite_Cloc@@UAEXAAVHost@@PBD1@Z",
                                     0x3f0: "?DrawFace@Sprite_Cloc@@UAEXAAVXDrawPort@@@Z"},
    "??_7Sprite_Record_Player_X1@@6BXSound@@@": {
        0x84: "?Draw@Sprite_Record_Player_X1@@MAEXPAU?$XTRect@HJ@@0PAVXDrawPort@@W4EStackDraw@@@Z",
        0x2dc: "?RemInHostExtraCode@Sprite_Record_Player_X1@@UAEXAAVHost@@PBD1@Z"},
    "??_7ToySprite@@6BXSound@@@": {0x2dc: "?RemInHostExtraCode@ToySprite@@UAEXAAVHost@@PBD1@Z",
                                   0x3b8: "?GetReflectInfo@AlpoSprite@@UAEXAAPAVXDrawPort@@AAU?$XTRect@HJ@@@Z"},
}
# Module vtables: a Babyz.exe import, or the module's own code.
MODULE_VTABLES = {
    (FAMILY, 0x10005bc0): {0x84: DRAW.format("Sprite_Dumb_Alpo"), 0x3c8: "?Init@Sprite_Dumb_Alpo@@UAEXFPBVXLibraryList@@PBD@Z"},
    (FAMILY, 0x10005784): {0x84: DRAW.format("Sprite_Smart_Alpo_Prop"),
                           0x3c8: "?Init@Sprite_Smart_Alpo_Prop@@UAEXFPBVXLibraryList@@PBD1@Z"},
    (CLOSET, 0x10005824): {0x84: 0x10001410, 0x3c8: 0x10001220},
    (CLOSET, 0x10005c88): {0x84: 0x100017f0, 0x3c8: 0x10001890},
    (CLOSET, 0x100060f8): {0x84: 0x10001e40},
}
# The drawn rectangles of each room's first visit, in draw order.
LAYERS = {
    ("Attic", True): [("ATTIC_WINDOW", (374, 0, 658, 239)), ("Brown Rag Doll", (518, 405, 607, 512)),
                      ("Blue Pillow", (568, 541, 714, 589)), ("Stuffed Man", (772, 585, 815, 630)),
                      ("White Pillow", (209, 597, 328, 635))],
    ("Attic", False): [("ATTIC_WINDOW", (374, 0, 658, 239)), ("Brown Rag Doll", (429, 395, 518, 502))],
    ("Back Yard", True): [("BACKYARD_DINO", (123, 184, 342, 461)), ("Tulip Seeds", (799, 429, 845, 478)),
                          ("Watering Can", (880, 391, 987, 481)), ("Beach Ball", (561, 572, 630, 640)),
                          ("Rubber Duo Ball", (470, 614, 503, 646))],
    ("Back Yard", False): [("BACKYARD_DINO", (123, 184, 342, 461)), ("Watering Can", (641, 251, 748, 341)),
                           ("Tulip Seeds", (582, 306, 628, 355)), ("Beach Ball", (422, 306, 491, 374)),
                           ("Rubber Duo Ball", (545, 349, 578, 381))],
    ("Clothes Closet", True): [("CHANGEROOM_CLOTHESCLOS", (259, 0, 577, 127)),
                               ("CHANGEROOM_CLOTHESCLOS_BOTTOM", (261, 131, 577, 286)),
                               ("CHANGEROOM_MEDCAB", (37, 249, 265, 327)), ("CHANGEROOM_DIAPER_GENIE", (6, 314, 48, 338)),
                               ("CHANGEROOM_MIRROR", (936, 66, 1006, 371)), ("Blue Brush", (680, 570, 730, 591)),
                               ("Rag", (304, 613, 376, 639)), ("Rubber Ducky", (635, 597, 680, 641)),
                               ("Towel", (673, 596, 797, 645)), ("BathTub", (381, 545, 619, 655))],
    ("Clothes Closet", False): [("CHANGEROOM_CLOTHESCLOS", (259, 0, 577, 127)),
                                ("CHANGEROOM_CLOTHESCLOS_BOTTOM", (261, 131, 577, 286)),
                                ("CHANGEROOM_MEDCAB", (37, 249, 265, 327)),
                                ("CHANGEROOM_DIAPER_GENIE", (6, 314, 48, 338)),
                                ("CHANGEROOM_MIRROR", (936, 66, 1006, 371)), ("Blue Brush", (614, 381, 664, 402)),
                                ("Rubber Ducky", (553, 368, 598, 412)), ("Rag", (565, 419, 637, 445)),
                                ("BathTub", (283, 410, 521, 520))],
    ("Family Room", True): [("RECORD_CLOSET_MASK", (378, 0, 401, 183)), ("FAMILYROOM_WIND", (0, 0, 125, 240)),
                            ("FAMILYROOM_FIRE", (542, 125, 732, 240)), ("Cuckoo Clock", (899, 13, 962, 84)),
                            ("Tall Green Plant", (873, 136, 1005, 421)), ("Teddy Bear", (185, 341, 266, 443)),
                            ("Plane", (837, 411, 904, 464)), ("Record Player", (550, 444, 709, 536)),
                            ("Train", (892, 474, 994, 552))],
    ("Family Room", False): [("RECORD_CLOSET_MASK", (378, 0, 401, 183)), ("FAMILYROOM_WIND", (0, 0, 125, 240)),
                             ("FAMILYROOM_FIRE", (542, 125, 732, 240)), ("Teddy Bear", (185, 341, 266, 443)),
                             ("Record Player", (366, 393, 525, 485))],
    ("Playroom", True): [("PLAYROOM_STATIC_WINDOW", (0, 0, 300, 240)), ("PLAYROOM_WIND", (874, 0, 1024, 250)),
                         ("Big Teddy Bear", (725, 179, 875, 371)), ("Floor Piano", (807, 495, 970, 539)),
                         ("Drum", (672, 493, 738, 555)), ("Rubber Star Ball", (199, 582, 235, 618)),
                         ("Firetruck", (542, 586, 631, 644)), ("Rattle", (340, 617, 430, 663))],
    ("Playroom", False): [("PLAYROOM_STATIC_WINDOW", (0, 0, 300, 240)), ("PLAYROOM_WIND", (874, 0, 1024, 250)),
                          ("Drum", (67, 376, 133, 438)), ("Rubber Star Ball", (197, 444, 233, 480)),
                          ("Rattle", (508, 459, 598, 505))],
}
# Where the baby enters, x 487 to 537: each room's horizon there.
ENTRY_FLOORS = {"Attic": {408, 416, 424}, "Back Yard": {304}, "Clothes Closet": {360}, "Family Room": {368},
                "Playroom": {336, 344}}
# The butterflies at the windows (babyz/toys.md#the-flowers-and-the-butterflies). Flowers.toy, by virtual
# address at its image base 0x10000000.
FLOWERS_CODE = (
    # GetSprite builds the bowl, Sprite_Bowl_F1, for sprite 0 and a butterfly, Sprite_BFly_X1, for sprite 1: its jump
    # table and the two constructors' calls.
    (0x1000330c, "6e3200108d320010"), (0x10003280, "6a018bc8e867f9ffff"), (0x1000329f, "6a018bc8e878deffff"),
    # The butterfly's constructor sets its main vtable, 0x10005684, and its Host part's, 0x1000564c at 0x3b50.
    (0x100011b6, "c70684560010c786503b00004c560010"),
    # It draws its kind, (rand() >> 2) % 2 at 0x4540, the updates it lives, 1680 + % 840 at 0x4544, and the updates
    # it waits, 210 + % 210 at 0x4548.
    (0x1000120e, "ffd5c1f802250100008079054883c8fe40898640450000ffd5c1f80299b948030000f7f981c290060000899644450000ffd5"
                 "c1f80299b9d20000005df7f903d1899648450000"),
    # InitToyResources loads BFly_Y1.flm for kind 1 and BFly_O1.flm for kind 0, then pushes FlyA or FlyB by
    # (rand() >> 2) % 2 from the table at 0x1000b124.
    (0x10001446, "6808b60010eb0568e0b50010ff1584540010"),
    (0x10001464, "ff1578550010c1f802250100008079054883c8fe408b3c8524b100108bb6b44400008b1d80540010578bceffd36685c07c10"
                 "6a00578bceffd3508bceff157c540010"),
    # A new butterfly's InitToyExtraCode gives it the toy type 5, adjective 2, which DownloadArea::RunUpdate counts.
    (0x10001544, "8b066a056a028bceff903c020000"),
    # ChooseWindow: the window is (rand() >> 2) % the room's windows, at 0x4528, and the point % that window's points,
    # at 0x452c, or the window is -1 in a room without one.
    (0x10002960, "a1c45400105356578bf98b48108bb13c02000085f67e428b1d78550010ffd3c1f80299f7fe899728450000a1c45400108d"
                 "14528b4810c1e2048b81380200008b74101885f67e12ffd3c1f80299f7fe89972c4500005f5e5bc3c78728450000ffffffff"
                 "5f5e5bc3"),
    # A butterfly outside starts without a window. A chance of 50 chooses a vertical edge, with a horizontal
    # edge otherwise. PickFrom2 takes the corresponding far edge + 10 or -10. The other coordinate is a draw
    # modulo the height or width of the shell.
    (0x10001781, "8b11ff524084c0750cc78628450000ffffffffeb0a"),
    (0x10001818, "8b066a328bceff909403000084c0743e"),
    (0x1000182e, "6af68b118b82c805000083c00a50ff15a8540010"),
    (0x10001855, "ff1578550010c1f80299f77d0c"),
    (0x10001874, "ff1578550010c1f80299f77f08a1a05400106af68b088bfa8b91cc05000083c20a52ff15a8540010"),
    # RunUpdate decrements a positive life on each active frame. Only the test for event 19 divides
    # the shell's frame count by 56. A nonzero remainder skips the event.
    (0x10001c7e, "8b86f40900003bc57e07488986f4090000"),
    (0x10001cfd, "8b0da05400108b39b9380000008b877c06000099f7f985d27559"),
    (0x10001d65, "6a13ff15e0540010"),
    # The butterfly asks the current area for its direct sprites. It compares GetSpeed with
    # zero, then accepts g_CursorSprite, GetIsPetz or GetIsToyz. A hand is also a startle
    # target at a distance below 50 on every fifth update.
    (0x10001dcc, "8b0dc4540010558d54242c558b41108d4c244c525150c644246c02e8941b0000"),
    (0x100039e5, "ff1508500010"),
    (0x10001e23, "ff9058030000dc1d105b0010dfe0f6c4400f8448010000"),
    (0x10001e3e, "8b15d45400108b0cb98b023bc8741d8b01ff502084c07514"),
    (0x10001e5f, "ff523084c00f8418010000"),
    (0x100020fc, "8b15a0540010b90500000033ff8b028b807c06000099f7f985d27514"),
    (0x10002124, "ff9200040000"),
    (0x10002b87, "8b1dd45400108b14be8bc22b03f7d81bc0259600000083c0323bc87d0e"),
    # When life ends with no window to choose, byte 0x455c is set. A departing butterfly goes once its
    # rectangle lies fully outside the shell.
    (0x10001c9f, "a1c45400108b401039a83c0200007e128b96b0c4ffff8d8eb0c4ffffff92fc03000039aed80900007c0a8a86180a000084"
                 "c0742ac6860d0a000000c6860c0a0000018a86180a000084c0"),
    (0x1000257d, "a1a05400108b0005c00500003b50087d123b480c7d0d3b287e093b58047e0433c0eb05b80100000085c0"),
    # InitToyExtraCode gives a butterfly at a window the depth -55,000.
    (0x10001809, "c786f84300002829ffff"),
    # RunUpdate (this is the Host part, 0x3b50 into the sprite): while the wait at 0x4548 is above 0 it takes 1 from
    # it, and otherwise goes to 0x100024a2.
    (0x1000224c, "8b86f809000085c00f8e48020000488986f8090000"),
    # A butterfly rests only near its point at a window whose record, 0x30 bytes in the Area's vector at 0x238, has
    # byte 0x10 set: at a shut window it never rests.
    (0x100022d1, "8b86d809000085c07c228b0dc45400108d1440c1e2048b4910c6442413018b81380200008a4c021084c97405c644241300"
                 "8a44241284c00f84d70000008a44241384c00f85cb000000"),
    # After Flutter (slot +0x3f4) its pull at 0x4560 grows by 0.1 while it is below 4.0, and it moves by the pull
    # along the angle to its point, the float 0.0 when it is there.
    (0x100023f9, "dd86100a0000dc1d005b0010dfe0f6c4017412dd86100a0000dc05305b0010dd9e100a0000"),
    (0x1000243c, "d905f85a0010"),
    # Near its point at a shut window, percentChance(10) ends its life.
    (0x10002475, "8a44241284c074788a44241384c074708b45006a0a8bcdff909403000084c0745fc786f409000000000000"),
    # Its wait spent, it waits 70 + (rand() >> 2) % 70 updates and loses its pull.
    (0x100024a2, "ff1578550010c1f80299b946000000f7f98d86fc09000003d18996f8090000"),
    (0x100024e9, "8996100a00008996140a0000"),
    # The bowl's constructor sets the level at 0x4530 to 2 and byte 0x4534, and the bowl's own RunUpdate leaves out
    # its butterfly branch at level 2 or more. The branch waits 420 + (rand() >> 2) % 840 updates, goes on only
    # where the room's slot +0x40 answers 0, out of doors, and calls a butterfly while fewer than five sprites of
    # toy type 5 are in the room.
    (0x10002c97, "c7862845000064000000c7863045000002000000c7862c45000062000000c6863445000001"),
    (0x10002ef1, "83bee0090000020f8d30020000"),
    (0x10002f14, "8b2d78550010ffd5c1f80299b948030000f7f981c2a40100008996080a0000"),
    (0x10002f33, "8b15c45400108b4a108b01ff504084c00f85e5010000"),
    (0x10002f88, "6a05894c2420566a02"), (0x10002fc1, "83f8050f9cc3"),
    # The bowl's InitToyExtraCode gives a new bowl the toy type 8, adjective 2.
    (0x10002d9f, "8b0653576a086a02ff903c020000"),
)
# The module's routines that babyz/toys.md describes in full, each by its first address, its length and its
# SHA-256: InitToyResources, the placement part of InitToyExtraCode, RunUpdate, Flutter, TakeOff and GetSprite.
FLOWERS_ROUTINES = (
    (0x100013d0, 232, "e72dda531575df997d9f8af7b694e87f435456a7956e38c4cc071811bb50d658"),
    (0x10001779, 308, "02925da8c9c0edaa7fba1167d563b10bb760cd576649b8842a95eae84a90c14a"),
    (0x100019b0, 3375, "0e180f7cc9e0664b820a100b15be9e5cf5682af90057aaa206741bc8efb45938"),
    (0x100026e0, 384, "32b5c01e405c2444df9613db8fa51be592d33ad6d3f241c709be4f01db513e85"),
    (0x10002860, 208, "69e0c60be17c53707aaef1c8844fa84511c77107615d8ff2bad7e87a96689c14"),
    (0x10003250, 188, "e981238ea87fb340c6b43b34d1aeabaeab5e6bd84f70a096344be6f64c95f743"),
)
# The module's doubles: the pull's limit and step, the distance that is near, the speeds' limits and the steps of the
# wind and of a butterfly's own walk.
FLOWERS_DOUBLES = {0x10005b00: 4.0, 0x10005b08: 15.0, 0x10005b10: 0.0, 0x10005b18: 0.5, 0x10005b20: 3.0, 0x10005b28: -0.1,
                   0x10005b30: 0.1, 0x10005b38: -0.2, 0x10005b40: 0.2}
# The texts the module pushes, and its tables of group names: the resting, the flying and the bowl's away groups.
FLOWERS_TEXT = {0x1000b5e0: r"\Art\Sprites\Toyz\Bowl_F1\BFly_O1.flm",
                0x1000b608: r"\Art\Sprites\Toyz\Bowl_F1\BFly_Y1.flm"}
FLOWERS_TABLES = {0x1000b11c: ("RestingA", "RestingB"), 0x1000b124: ("FlyA", "FlyB"), 0x1000b12c: ("AwayB", "AwayB")}
# The butterfly's vtables: the main one's slots and the Host part's update.
FLOWERS_VTABLES = {0x10005684: {0x3e4: 0x100013d0, 0x3e8: 0x100014e0, 0x3f4: 0x100026e0, 0x3f8: 0x10002860,
                                0x3fc: 0x10002960, 0x400: 0x100029d0},
                   0x1000564c: {0x8: 0x100019b0}}
# Babyz.exe, by virtual address at its image base 0x400000.
BUTTERFLY_EXE_CODE = (
    # RealGoToArea moves the cursor into the room. DoDrawFrame puts it at the hand's point
    # through SetDrawPointForSpriteOnly (+0x3c8). The cursor's speed starts at zero.
    (0x687ada, "8b15a0717c0052b910747c00e8aac1f6ff"),
    (0x61166a, "8b0d58487c008b940118060000528b840114060000508d4dd4518b0da0717c008b15a0717c008b02ff90c8030000"),
    (0x6d0714, "20d55d00"), (0x5dd538, "e8614a0600"),
    (0x63f754, "c7816044000000000000c7816444000000000000"),
    # GetSpeed (+0x358) on the cursor, player and loose disc. Both music sprites answer
    # GetIsToyz (+0x30) with true.
    (0x6d06a4, "90114100"), (0x6d9ea0, "90114100"), (0x6da3bc, "90114100"),
    (0x411190, "558bec51894dfc8b45fcdd8060440000"),
    (0x6d9b78, "20e96700"), (0x6da094, "20e96700"), (0x67e920, "558bec51894dfcb001"),
    # DownloadArea calls Area and Host runs the sprites' slot +8 before the room tests the frame count.
    (0x689cde, "e8efc6ffff"), (0x6863de, "e802d6f5ff"), (0x5e3a82, "8b028b4decff5008ebba"),
    # GetSecondsSinceFrame subtracts the saved count from the shell's and divides by 14.
    (0x5d6a02, "2b450899b90e000000f7f9"),
    # DownloadArea::RunUpdate looks on every 14th update of the game, once the update its last look chose, at 0xa4c,
    # has passed, and chooses the next 14 * rand2(30, 200) updates later.
    (0x689ce3, "a158487c008b807c06000099b90e000000f7f985d20f85a1030000"),
    (0x689d04, "a158487c008b8a4c0a00003b887c0600000f8d8403000068c80000006a1ee83ef4e6ff83c4086bc00e8b1558487c008b8a7c06"
               "000003c88b956cffffff898a4c0a0000"),
    # It goes on out of doors, where slot +0x40 answers 0, or in a room with a window, a count at 0x23c above 0.
    (0x689d55, "ff524025ff00000085c074218b856cffffff8b883c020000894db0837db0007f0cc78568ffffff00000000eb0ac78568ffffff"
               "010000008a9568ffffff8855ec8b45ec25ff00000085c00f84fa020000"),
    # An indoor room sends for no butterfly while the shell's right edge, 0x5c8 of the shell's globals, is at most
    # 950.
    (0x689da5, "8b0d58487c0081b9c8050000b60300007f1e8b956cffffff8b028b8d6cffffffff504025ff00000085c00f85ca020000"),
    # Then five times in a hundred, while the room's sprites of toy type 5 are fewer than rand2(2, 3), it loads sprite
    # 1 of \Resource\Toyz\Flowers.toy through XDownload::DLLNew and starts it in the room (InitToy(1, 0) and
    # MoveAlpoToHere(-1)).
    (0x689dd5, "ff152c846c00c1f80299b964000000f7f933c083fa050f9cc025ff00000085c00f84a4020000"),
    (0x689eca, "6a056a006a028d4db4"), (0x689f05, "6a036a02e857f2e6ff83c40833c93bf00f9cc1"),
    (0x68a04c, "6a006898b877006820b877006a006a0168c0e87a006a02e83a5de1ff"),
    (0x68a07d, "6a006a018b55f08b028b4df0ff90c80300006aff8b4df051b910747c00e8d499f6ff"),
    # DownloadArea::RealInitArea puts the next look 840 updates after the player's entry.
    (0x68930a, "a158487c008b887c06000081c1480300008b95acfdffff898a4c0a0000"),
    # rand2(a, b) is a + (rand() >> 2) % (b - a + 1), or a when b - a is not above 0.
    (0x4f9165, "558bec83ec08568b450c2b450885c07f088b4d08894df8eb1b8b750c2b750883c601ff152c846c00c1f80299f7fe03550889"
               "55f88b55f88955fc8b45fc5e8be55dc3"),
    # PickFrom2(a, b) is b when (rand() >> 2) % 2 is 1, and a otherwise.
    (0x4f8f5f, "558bec51ff152c846c00c1f802250100008079054883c8fe408945fc837dfc007408837dfc017407eb0a8b4508eb088b450c"
               "eb038b45088be55dc3"),
    # XSprite's constructor leaves the draw rectangle at 0x140 empty.
    (0x4f37c6, "8b45c005400100008945d48b4dd4c701000000008b55d4c74204000000008b45d4c74008000000008b4dd4c7410c00000000"),
    # Sprite_Bowl::AddInHostExtraCode sets a bowl's size to 100 and its level to 0 only while byte 0x4534 is clear.
    (0x696905, "8b45f833c98a883445000085c9751a8b55f8c7822c450000640000008b45f8c7803045000000000000"),
    # Sprite_Bowl's own constructor sets the level to 0, before the Flowers' constructor sets 2.
    (0x6963d2, "8b45e8c7803045000000000000"),
    # Host::save_contained_sprites keeps a toy's type, adjective 2, and Host::load_contained_sprites writes offset
    # 0x4530 of a toy it loads only for the toy type 33.
    (0x5e5995, "6a028b45e48b8da0feffff8b1481899504f8ffff8b8504f8ffff8b108b8d04f8ffffff923802000089857cfeffff8b857cfe"
               "ffff898500f8ffff83bd00f8ffff217405e983000000c7857cfeffff21000000"),
    (0x5e4f1d, "8b45cc8b88bc020000898d48feffff83bd48feffff1d0f84a001000083bd48feffff217405"),
    (0x5e50ad, "8b55d08b45d8898230450000"),
    # A press on a two-state prop whose index at 0x4508 names one of the room's windows writes its new state into
    # byte 0x10 of that window's record.
    (0x659089, "83b9b8090000007c488b1520747c008955d88b45d88b883c020000894df88b55d08b82b80900003b45f87d258b0d20747c00"
               "894dd48b55d08b82b80900006bc0308b4dd48b91380200008a4dfc884c0210"),
)
# The routines of Babyz.exe that babyz/toys.md describes in full: DownloadArea::RunUpdate and RealInitArea,
# AlpoSprite::UpdateFilmstripAndRect and SetDrawPoint, Filmstrip::Update and MoveFrameRect, and
# AlpoSprite::SmoothPolarOffset.
BUTTERFLY_EXE_ROUTINES = (
    (0x689cb3, 1019, "ad4ed965e2c4be0a4e4c06152dd06d35c3689b27e3967c71d766a8f36f2e6245"),
    (0x688fa0, 929, "ffaf95e269e76656f69d89055504267eb02d7859a0aca61c99fa3b73fe908cc5"),
    (0x641db8, 318, "4e758043b7ec8c34c606c992087576df7dcd4e2150b39ab900c3770228623a8f"),
    (0x641f9e, 418, "d2263d69e2ce49c5323557d25d181fcead18e0e4443640b0c2742bad89de3cd3"),
    (0x4ab497, 1004, "4225d8e98df3452e41c4b99db7612478c87ea32a0607bfc6d615847408573a03"),
    (0x4ab9be, 213, "abe77afa43d7eadee5abd461af846d57964eda6400224ca0e71664223859995f"),
    (0x648fd4, 590, "cf07317ea6093e56eee65716de4715e438a6ac22745ad439d50e707271203709"),
)
# The Attic's module, by virtual address at its image base 0x10000000.
ATTIC_WINDOW_CODE = (
    # InitTempAlpo builds the window's record: its first rectangle, 395 to 631 by 18 to 180, the window shut (byte
    # 0x10 clear), a second rectangle, 432 to 584 by 18 to 180, and the points of its sill, x 465, 512 and 565 at
    # y 176. It appends the record to the Area's vector at 0x238 and gives the window sprite its index at 0x4508.
    (0x10001737, "b912000000b8b4000000894c2414894c24348b4c2428c78424dc0000000100000041c644242000518d4c2428c74424148b"
                 "010000c744241c7702000089442420c7442434b0010000c744243c4802000089442440bfd1010000bbb0000000"),
    (0x100017c5, "bf00020000"), (0x100017fa, "bf35020000"), (0x10001888, "884710"), (0x100018aa, "898108450000"),
)
ATTIC_WINDOW_RECORD = (0x10001737, 377, "59e6a2bc62c78307eabf8da029d60fa971bb0819cb639c118ce175169daa3914")
# Each kind's filmstrip: the first frame and the count of each group, and the rectangles of its first RestingA, FlyA
# and FlyB frames.
_PETZ_BUTTERFLIES = (PETZ_TOYS_DIR / "Flowers/sprites/BFLY_O1.spr").is_file()
BUTTERFLY_FILM_GROUPS = {"RestingA": (0, 20), "RestingB": (20, 20), "FlyA": (40, 20), "FlyB": (60, 20)}
BUTTERFLY_FILM_RECTS = {
    "BFLY_O1": {"RestingA": (121, 64, 139, 97), "FlyA": (110, 71, 149, 98 if _PETZ_BUTTERFLIES else 99),
                "FlyB": (102, 80, 159, 94)},
    "BFLY_Y1": {"RestingA": (120, 60, 140, 97), "FlyA": (108, 68, 152, 99 if _PETZ_BUTTERFLIES else 100),
                "FlyB": (99, 78, 164, 95)},
}
# Area_BackYard's update and setup, by virtual address at the Back Yard module's image base 0x10000000, as capstone
# decodes them (babyz/rooms.md#the-outdoor-recordings).
YARD_CODE = (
    # RunUpdate first runs DownloadArea's, then looks on every 14th update of the shell's count. On every 140th, at a
    # chance of 5 and with no bunny out, it sends for the bunny through Host slot 0x134, CreateBunnySprite.
    (0x10001429, "call dword ptr [0x10004188]"), (0x1000142f, "mov eax, dword ptr [0x10004178]"),
    (0x10001434, "mov edi, 0xe"),
    (0x1000143b, "mov ecx, dword ptr [ecx + 0x67c]"), (0x10001444, "idiv edi"), (0x10001448, "jne 0x100019d4"),
    (0x10001450, "mov ecx, 0x8c"), (0x10001456, "idiv ecx"), (0x10001460, "jne 0x10001488"),
    (0x1000146f, "cmp edx, 5"), (0x10001474, "mov eax, dword ptr [esi + 0xa98]"),
    (0x10001482, "call dword ptr [edx + 0x134]"),
    # Singing birds chirp at a chance of 30, slot 0x103 + a draw of 13, or else at a chance of 10, slot 0x110 + a draw
    # of 5, each at rand2(-100, 100), through Host slot 0x130, PlaySoundIndexMaybe. They sing on at a chance of 90,
    # and quiet birds start at a chance of 3.
    (0x10001488, "mov al, byte ptr [esi + 0xa54]"), (0x100014a9, "cmp edx, 0x1e"), (0x100014b6, "push 0x64"),
    (0x100014b8, "push -0x64"), (0x100014c6, "mov ecx, 0xd"), (0x100014db, "add edx, 0x103"),
    (0x100014f6, "cmp edx, 0xa"), (0x10001513, "mov ecx, 5"), (0x10001528, "add edx, 0x110"),
    (0x10001534, "call dword ptr [eax + 0x130]"), (0x1000154d, "cmp edx, 0x5a"), (0x1000155f, "cmp edx, 3"),
    (0x1000156d, "mov byte ptr [esi + 0xa54], dl"),
    # The sprinkler, the lawnmower and the chainsaw: on, the update kept, which moves on by its step once the count
    # has passed it, the pan and the slot. A machine stays on at a chance of 90, and one that is off starts at a
    # chance of 2 and 2 again.
    (0x10001562, "mov al, byte ptr [esi + 0xa6c]"), (0x10001582, "mov ecx, dword ptr [esi + 0xa70]"),
    (0x1000158a, "jge 0x10001604"), (0x1000158c, "add eax, 0x70"), (0x100015a4, "mov ecx, dword ptr [esi + 0xa74]"),
    (0x100015b1, "push 0x126"), (0x100015b8, "cmp edx, 0x5a"), (0x100015de, "cmp edx, 2"),
    (0x100015f0, "cmp edx, 2"), (0x10001604, "mov al, byte ptr [esi + 0xa60]"),
    (0x10001614, "mov ecx, dword ptr [esi + 0xa64]"), (0x10001624, "jge 0x100016a0"), (0x10001626, "add eax, 0x9a"),
    (0x10001640, "mov ecx, dword ptr [esi + 0xa68]"), (0x1000164d, "push 0x124"),
    (0x100016a0, "mov al, byte ptr [esi + 0xa55]"), (0x100016b0, "mov ecx, dword ptr [esi + 0xa58]"),
    (0x100016c0, "jge 0x1000173a"), (0x100016c2, "add eax, 0x70"),
    (0x100016da, "mov ecx, dword ptr [esi + 0xa5c]"), (0x100016e7, "push 0x120"),
    # The hammering sounds at a chance of 20, goes on at a chance of 95 and plays slot 0x121 + a draw of 3 at -90.
    (0x1000173a, "mov al, byte ptr [esi + 0xa78]"), (0x10001751, "cmp edx, 0x14"), (0x10001767, "push -0x5a"),
    (0x1000176c, "cmp edx, 0x5f"), (0x1000177e, "mov ecx, 3"), (0x10001787, "add edx, 0x121"),
    # The dog barks the same way, slot 0x115 + a draw of 6 at its pan, and then, at a chance of 50, sends event 13 with
    # the DistantDog to every character.
    (0x100017ce, "mov al, byte ptr [esi + 0xa79]"), (0x100017e9, "cmp edx, 0x14"), (0x100017ff, "cmp edx, 0x5f"),
    (0x1000180d, "mov ecx, dword ptr [esi + 0xa7c]"), (0x10001819, "mov ecx, 6"), (0x10001829, "add edx, 0x115"),
    (0x10001848, "cmp edx, 0x32"), (0x1000184d, "mov edx, dword ptr [0x10004180]"),
    (0x10001853, "mov ecx, dword ptr [esi + 0xa84]"), (0x1000185b, "mov eax, dword ptr [edx]"),
    (0x1000185f, "push 0xd"), (0x10001861, "call dword ptr [0x1000417c]"),
    # At a chance of 25, then of 1 each in turn: the wind, slot 0x11e + a draw of 2 in the middle, the insects, slot
    # 0x11c + a draw of 2, and the frogs, slot 0x11b, then at a chance of 2 and 2 again the plane, slot 0x125.
    (0x100018ac, "cmp edx, 0x19"), (0x100018c2, "cmp edx, 1"), (0x100018d5, "and eax, 0x80000001"),
    (0x100018e1, "add eax, 0x11e"), (0x10001909, "cmp edx, 1"), (0x10001922, "and edi, 0x80000001"),
    (0x10001934, "add edi, 0x11c"), (0x1000195d, "cmp edx, 1"), (0x10001979, "push 0x11b"),
    (0x1000199a, "cmp edx, 2"), (0x100019ac, "cmp edx, 2"), (0x100019c8, "push 0x125"),
    # RealInitArea: the birds at a chance of 25, then the chainsaw, the lawnmower and the sprinkler at 5 each, each with
    # its update at 0 (ebx) and a side, rand2(-90, -50) or rand2(50, 90) at a draw of 50, the hammering at 5, and the
    # dog at 5 with a side. The lawnmower's and the sprinkler's sides repeat the chainsaw's draws.
    (0x10001d5b, "xor ebx, ebx"), (0x10001e47, "cmp edx, 0x19"), (0x10001e4d, "mov byte ptr [ebp + 0xa54], dl"),
    (0x10001e5e, "mov dword ptr [ebp + 0xa58], ebx"), (0x10001e66, "cmp edx, 5"),
    (0x10001e6c, "mov byte ptr [ebp + 0xa55], dl"), (0x10001e7f, "cmp edx, 0x32"), (0x10001e84, "push -0x32"),
    (0x10001e86, "push -0x5a"), (0x10001e8a, "push 0x5a"), (0x10001e8c, "push 0x32"),
    (0x10001e99, "mov dword ptr [ebp + 0xa5c], eax"), (0x10001eaa, "mov dword ptr [ebp + 0xa64], ebx"),
    (0x10001eb2, "cmp edx, 5"), (0x10001eb8, "mov byte ptr [ebp + 0xa60], dl"),
    (0x10001edf, "mov dword ptr [ebp + 0xa68], eax"), (0x10001ef0, "mov dword ptr [ebp + 0xa70], ebx"),
    (0x10001ef8, "cmp edx, 5"), (0x10001efe, "mov byte ptr [ebp + 0xa6c], dl"),
    (0x10001f25, "mov dword ptr [ebp + 0xa74], eax"), (0x10001f38, "cmp edx, 5"),
    (0x10001f3e, "mov byte ptr [ebp + 0xa78], dl"), (0x10001f51, "cmp edx, 5"),
    (0x10001f57, "mov byte ptr [ebp + 0xa79], dl"), (0x10001f7d, "mov dword ptr [ebp + 0xa7c], eax"),
    # It builds the DistantDog, gives it a new session ID and starts it with Sprite_Util::InitUtil, and does nothing
    # more to it than set its adjective 0 to 5 (SetAdjValue, slot 0x23c, takes the index last). It registers
    # GoalDistantDogBarking, goal 0x4e4e.
    (0x10002010, "call dword ptr [0x10004578]"), (0x1000204a, "mov dword ptr [esi], 0x10004854"),
    (0x10002072, "mov dword ptr [ebp + 0xa84], esi"),
    (0x10002078, "call dword ptr [0x10004564]"), (0x10002088, "call dword ptr [0x10004508]"), (0x1000209c, "push 5"),
    (0x100020ac, "push ebx"), (0x100020c7, "call dword ptr [edx + 0x23c]"),
    (0x100020e0, "push 0x4e4e"), (0x1000210b, "call dword ptr [0x10004504]"),
    # CreateBunnySprite loads Bunny.toy as a module of load type 2, initializes the toy through slot 0x3c8 and moves it
    # into the room.
    (0x100023f2, "push 0x1000a654"), (0x100023f9, "push 2"), (0x100023fb, "call dword ptr [0x10004034]"),
    (0x10002466, "call dword ptr [edx + 0x3c8]"), (0x1000247b, "call dword ptr [0x100045a8]"),
)
# RunUpdate whole and RealInitArea's draws, by address, size and SHA-256.
YARD_ROUTINES = ((0x10001420, 0x5bc, "fe78940ae6e13b40139c2c3b64b3c7e7b1d5335ac38377b64102c146a3226238"),
                 (0x10001e3a, 0x149, "1bb4f0de8c0f314bd738ae81cbacbd1d5f431e59fce9ac22d293910e22c0a3e6"))
YARD_IMPORTS = {
    0x10004188: "?RunUpdate@DownloadArea@@UAEXXZ", 0x10004178: "?g_ShlGlobals@@3PAVCShlGlobals@@A",
    0x10004184: "?rand2@@YAHHH@Z", 0x100045dc: "rand",
    0x1000417c: "?PushEventToAllChrz@@YAXW4EventName@@PAVAlpoSprite@@11@Z",
    0x10004180: "?g_EmptySprite@@3PAVSprite_Util@@A", 0x10004578: "??0AlpoSprite@@QAE@XZ",
    0x10004564: "?GetNewSessionID@@YAFF@Z", 0x10004508: "?InitUtil@Sprite_Util@@QAEXFPBD@Z",
    0x10004504: "?RegisterGoal@SBehaviorRegistry@@SA?AW4PetGoalName@@ABVGoal@@PBVXLibraryList@@@Z",
    0x10004034: "?DLLNew@XDownload@@SAPAV1@W4ELoadType@@PBDH@Z",
    0x100045a8: "?MoveAlpoToHere@Oberon@@QAEAAVAlpoSprite@@AAV2@H@Z",
}
# Babyz.exe's path for those recordings, by virtual address.
YARD_EXE_CODE = (
    # The shell advances the counter once before Oberon runs the active room's slot +8 on each
    # completed frame (test_installed_garden.py checks the 30 ms timer and the skips).
    (0x6116cd, "add eax, 1"), (0x6116d6, "mov dword ptr [ecx + 0x67c], eax"),
    (0x6117ae, "call 0x5f3287"), (0x5f32e7, "call dword ptr [edx + 8]"),
    # rand2(low, high) is low + (rand() >> 2) % (high - low + 1).
    (0x4f9184, "add esi, 1"), (0x4f918d, "sar eax, 2"), (0x4f9191, "idiv esi"),
    (0x4f9193, "add edx, dword ptr [ebp + 8]"),
    # DownloadArea::PlaySoundIndexMaybe plays only while the shell's byte 0x6a9, Play Area Sounds, is set, through
    # PlaySoundIndex, slot 0x12c, which gives XSound::XSoundPlay the slot, the volume, pan, frequency and loop, and no
    # sprite to play them for.
    (0x689c3a, "mov cl, byte ptr [eax + 0x6a9]"), (0x689c42, "je 0x689c7b"), (0x689c64, "call dword ptr [eax + 0x12c]"),
    (0x689bf5, "push 0"), (0x689c0c, "call 0x4f29ff"),
    # XSoundPlay gives DirectSound the frequency times 10, the pan's cube over 100, which idiv truncates toward 0, and
    # the attenuation -(100 - volume) * 100.
    (0x4f2c7e, "imul eax, eax, 0xa"), (0x4f2c8d, "mov eax, dword ptr [ecx + 4]"),
    (0x4f2c90, "imul eax, dword ptr [edx + 4]"), (0x4f2c97, "imul eax, dword ptr [ecx + 4]"),
    (0x4f2c9c, "mov ecx, 0x64"), (0x4f2ca1, "idiv ecx"), (0x4f2cac, "mov eax, 0x64"),
    (0x4f2cb1, "sub eax, dword ptr [edx]"), (0x4f2cb3, "neg eax"), (0x4f2cb5, "imul eax, eax, 0x64"),
    # CDxSound::PlayCachedSound plays the buffer that FindCachedSound matches by the sprite it plays for, the three
    # numbers, a buffer that is no stream and the name, without moving its position.
    (0x45538f, "call 0x4587eb"), (0x458825, "mov eax, dword ptr [edx + 0x7b751c]"),
    (0x458854, "cmp edx, dword ptr [ecx]"), (0x458861, "cmp edx, dword ptr [ecx + 4]"),
    (0x45886f, "cmp edx, dword ptr [ecx + 8]"), (0x458899, "cmp dword ptr [ecx + 0x7b7524], 0"),
    (0x4588b6, "call 0x6b4fcc"), (0x455428, "call dword ptr [ecx + 0x30]"),
    # DownloadArea::RealExitArea stops every sound. CDxSound::Stop stops each buffer and sets one that is no stream back
    # to its start.
    (0x689bc1, "call 0x4f32d3"), (0x4f32e9, "call 0x457a71"), (0x457ac2, "call 0x457445"),
    (0x457483, "call dword ptr [eax + 0x48]"), (0x45749c, "cmp dword ptr [edx + 0x154], 1"),
    (0x4574bc, "call dword ptr [edx + 0x34]"),
    # Nothing places the DistantDog. Sprite_Util::InitUtil runs InitAlpoSprite, slot 0x2c8, and Oberon::AddAlpo,
    # which moves the sprite to the host Limbo. XSprite's constructor sets the draw rectangle at 0x140 to 0, and
    # XSprite::GetDrawPoint gives its middle.
    (0x677f9a, "call dword ptr [edx + 0x2c8]"), (0x677fac, "call 0x5f371d"), (0x5f3732, "push 0x79baf0"),
    (0x4f37c9, "add eax, 0x140"), (0x4f37d4, "mov dword ptr [ecx], 0"), (0x4f37dd, "mov dword ptr [edx + 4], 0"),
    (0x4f37e7, "mov dword ptr [eax + 8], 0"), (0x4f37f1, "mov dword ptr [ecx + 0xc], 0"),
    (0x42c6ec, "add eax, 0x140"), (0x42c703, "sar eax, 1"),
    # BabySprite::HandleEvents turns a baby that GetFreeToAutoLook, slot 0x510, leaves free to look toward the sprite of
    # event 13 or 17 with LookAtSprite1, slot 0x7f4, and the head tracking aims at the sprite's draw point, slot 0x40.
    (0x5308c6, "cmp dword ptr [ebp - 0x2c], 0xd"), (0x5308cc, "cmp dword ptr [ebp - 0x2c], 0x11"),
    (0x53091b, "call dword ptr [eax + 0x510]"), (0x53094a, "call dword ptr [edx + 0x7f4]"),
    (0x4e3e3a, "call dword ptr [edx + 0x40]"),
)
# The recordings of the slots RunUpdate plays, by the kind the pages name them.
YARD_RECORDINGS = {
    "birds": [f"ENV_BIRDSCHIRP{n:02}" for n in (3, 18, 19)] + [f"ENV_BIRDSCHIRPING{n}" for n in range(23, 33)],
    "other-birds": [f"ENV_BIRDSCHIRPING{n:02}" for n in (0, 14, 15, 20, 21)],
    "barks": [f"ENV_DISTANTBARKS{n:02}" for n in (1, 2, 3, 4, 5, 11)], "frogs": ["ENV_FROGS00"],
    "insects": ["ENV_INSECTBUZZ00", "ENV_INSECTBUZZ01"], "wind": ["ENV_OUTDOORWIND01", "ENV_OUTDOORWIND05"],
    "chainsaw": ["ENV_CHAINSAW00"], "hammering": [f"ENV_HAMMERING{n:02}" for n in (2, 10, 11)],
    "lawnmower": ["ENV_LAWNMOWERS03"], "plane": ["ENV_PLANEOVERHEAD00"], "sprinkler": ["ENV_SPRINKLER00"],
}
# CShlGlobals' constructor, LoadGlobals and SaveGlobals keep the three bytes together. The two copies of each
# setting's name are in the same order as the globals and controls below.
SOUND_OPTIONS = (
    (0x4caf8b, "mov byte ptr [eax + 0x6a8], 1"), (0x4caf98, "mov byte ptr [ecx + 0x6a9], 1"),
    (0x4cafa5, "mov byte ptr [edx + 0x6aa], 0"),
    (0x4cc5f0, "add eax, 0x6a8"), (0x4cc5f6, "push 0x784968"), (0x4cc600, "call 0x4c9d77"),
    (0x4cc60e, "add ecx, 0x6a9"), (0x4cc615, "push 0x78497c"), (0x4cc61f, "call 0x4c9d77"),
    (0x4cc62d, "add edx, 0x6aa"), (0x4cc634, "push 0x784990"), (0x4cc63e, "call 0x4c9d77"),
    (0x4cd108, "add edx, 0x6a8"), (0x4cd10f, "push 0x784d6c"), (0x4cd119, "call 0x4c9a37"),
    (0x4cd125, "add eax, 0x6a9"), (0x4cd12b, "push 0x784d80"), (0x4cd135, "call 0x4c9a37"),
    (0x4cd141, "add ecx, 0x6aa"), (0x4cd148, "push 0x784d94"), (0x4cd152, "call 0x4c9a37"),
    # General Options checks all three controls as it opens and reads them at OK, even the missing 0x401.
    (0x45b0dc, "push 0x45b882"), (0x45b0ee, "push 0x80"), (0x45b0ff, "call dword ptr [0x6c86a8]"),
    (0x45b945, "mov dl, byte ptr [ecx + 0x6a8]"), (0x45b94c, "push 0x3f8"), (0x45b955, "call dword ptr [0x6c8700]"),
    (0x45b963, "mov dl, byte ptr [ecx + 0x6a9]"), (0x45b96a, "push 0x401"), (0x45b973, "call dword ptr [0x6c8700]"),
    (0x45b981, "mov dl, byte ptr [ecx + 0x6aa]"), (0x45b988, "push 0x409"), (0x45b991, "call dword ptr [0x6c8700]"),
    (0x45be77, "push 0x3f8"), (0x45be80, "call dword ptr [0x6c86fc]"), (0x45be91, "mov byte ptr [edx + 0x6a8], cl"),
    (0x45be97, "push 0x401"), (0x45bea0, "call dword ptr [0x6c86fc]"), (0x45beb1, "mov byte ptr [edx + 0x6a9], cl"),
    (0x45beb7, "push 0x409"), (0x45bec0, "call dword ptr [0x6c86fc]"), (0x45bed1, "mov byte ptr [edx + 0x6aa], cl"),
    (0x45c117, "call 0x4ccf3d"),
    # Changing Babyz Sounds On enables or disables the other controls.
    (0x45c277, "push 0x3f8"), (0x45c287, "push 0x401"), (0x45c297, "call dword ptr [0x6c8670]"),
    (0x45c29d, "push 0x3f8"), (0x45c2ad, "push 0x409"), (0x45c2bd, "call dword ptr [0x6c8670]"),
)
SOUND_PLAYBACK = (
    # AlpoSprite::PlaySoundIndex goes to XSoundPlay without the DownloadArea setting. In the ordinary shell
    # (+0x2b clear), both the slot and the path overload skip playback if sounds are off, or front-only and
    # the application is inactive or in shell mode 4.
    (0x643775, "call 0x4f29ff"), (0x4f2a6e, "mov al, byte ptr [edx + 0x2b]"), (0x4f2a99, "je 0x4f2ac1"),
    (0x4f2ad2, "mov dl, byte ptr [ecx + 0x6a8]"), (0x4f2ada, "jne 0x4f2ae5"),
    (0x4f2adc, "mov byte ptr [ebp - 0xc8c], 1"), (0x4f2af5, "mov cl, byte ptr [eax + 0x6aa]"),
    (0x4f2afd, "je 0x4f2b1d"), (0x4f2b07, "mov al, byte ptr [edx + 0x28]"), (0x4f2b0c, "je 0x4f2b29"),
    (0x4f2b14, "cmp dword ptr [ecx + 0x594], 4"), (0x4f2b1b, "je 0x4f2b29"),
    (0x4f2b1d, "mov dword ptr [ebp - 0xccc], 0"), (0x4f2b29, "mov dword ptr [ebp - 0xccc], 1"),
    (0x4f2b4c, "je 0x4f2b63"), (0x4f2b5e, "jmp 0x4f2f5f"),
    (0x4f2fbe, "mov al, byte ptr [edx + 0x2b]"), (0x4f2fe0, "je 0x4f3002"),
    (0x4f3013, "mov dl, byte ptr [ecx + 0x6a8]"), (0x4f301b, "jne 0x4f3023"),
    (0x4f301d, "mov byte ptr [ebp - 0x3c], 1"), (0x4f3033, "mov cl, byte ptr [eax + 0x6aa]"),
    (0x4f303b, "je 0x4f305b"), (0x4f3045, "mov al, byte ptr [edx + 0x28]"), (0x4f304a, "je 0x4f3064"),
    (0x4f3052, "cmp dword ptr [ecx + 0x594], 4"), (0x4f3059, "je 0x4f3064"),
    (0x4f305b, "mov dword ptr [ebp - 0x58], 0"), (0x4f3064, "mov dword ptr [ebp - 0x58], 1"),
    (0x4f307b, "je 0x4f3092"), (0x4f308d, "jmp 0x4f313b"),
    # DoWM_ACTIVATEAPP stores the active flag and, only with front-only set, passes its inverse to
    # XSoundMuteAll. CDxSound::MuteAll sets buffer volume to -10,000 or 0 without stopping playback.
    (0x50bd05, "mov byte ptr [ecx + 0x28], al"), (0x50bd10, "mov al, byte ptr [edx + 0x6aa]"),
    (0x50bd18, "je 0x50bd33"), (0x50bd22, "mov dl, byte ptr [ecx + 0x28]"), (0x50bd25, "neg edx"),
    (0x50bd27, "sbb edx, edx"), (0x50bd29, "inc edx"), (0x50bd2b, "call 0x4f31c3"),
    (0x4f31ca, "call 0x4574d3"), (0x45755a, "and ecx, 0xffffd8f0"), (0x457582, "call dword ptr [ecx + 0x3c]"),
    # DirectMusicEngine::play starts the song, then mutes it if the master is off. The dialog changes
    # the volume of a song that is already playing, both on a click and at OK.
    (0x45282a, "call dword ptr [edx + 0x10]"), (0x452834, "mov cl, byte ptr [eax + 0x6a8]"),
    (0x45283c, "jne 0x452846"), (0x452841, "call 0x4529e0"),
    (0x45c2d8, "push 0x3f8"), (0x45c2e9, "je 0x45c2fb"), (0x45c2ee, "call 0x452a3b"),
    (0x45c2fe, "call 0x4529e0"), (0x45bf5e, "mov cl, byte ptr [eax + 0x6a8]"),
    (0x45bf66, "je 0x45bf78"), (0x45bf6b, "call 0x452a3b"), (0x45bf7b, "call 0x4529e0"),
    (0x452a32, "call 0x452a57"), (0x452a4e, "call 0x452a57"),
)
# The check boxes of General Options, dialog 128, by control. None is control 0x401.
GENERAL_OPTIONS = {0x3fd: "Show &On-screen Tips", 0x3f8: "Babyz &Sounds On",
                   0x409: "Play Sound &Effects Only if Front Window", 0x3fa: "&Auto Save Photos",
                   0x3ff: "Start Babyz When &Windows Starts", 0x3f9: "Turn off bubbles"}


def text_at(pe: pefile.PE, address: int) -> str:
    data = pe.get_data(address - pe.OPTIONAL_HEADER.ImageBase, 260)
    return data[:data.index(b"\0")].decode("cp1252")


def string_resource(module: PeFile, ident: int) -> str:
    """One string of a module's string table, whose block of sixteen is named by the block number plus one."""
    data = module.get("6", str(ident // 16 + 1))
    pos = 0
    for _ in range(ident % 16):
        pos += 2 + 2 * struct.unpack_from("<H", data, pos)[0]
    length, = struct.unpack_from("<H", data, pos)
    return data[pos + 2:pos + 2 + 2 * length].decode("utf-16-le")


class RoomSceneInputs(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = {}

    def module(self, name: str) -> pefile.PE:
        if name not in self.pe:
            self.pe[name] = pefile.PE(str(GAME / name))
        return self.pe[name]

    def imports(self, name: str) -> dict:
        return {item.address: item.name.decode() for entry in self.module(name).DIRECTORY_ENTRY_IMPORT
                for item in entry.imports if item.name}

    def check_code(self, *, executable: bool):
        for name, address, expected in CODE:
            if (name == EXE) != executable:
                continue
            pe = self.module(name)
            data = pe.get_data(address - pe.OPTIONAL_HEADER.ImageBase, len(expected) // 2)
            self.assertEqual(data.hex(), expected, f"{name} {address:#x}")


@unittest.skipUnless(os.environ.get("BABYZ_GAME_DIR") and (GAME / EXE).is_file(),
                     "Set BABYZ_GAME_DIR to compare with a Babyz installation.")
class InstalledRoomSceneTests(RoomSceneInputs):
    def test_executable_code_behind_the_prepared_rooms(self):
        self.assertEqual(sha256((GAME / EXE).read_bytes()).hexdigest(), ROOM_FINGERPRINTS[EXE])
        self.check_code(executable=True)
        exe = self.module(EXE)
        self.assertEqual({address: text_at(exe, address) for address in LITERALS}, LITERALS)

    def test_vtables_route_the_drawing_and_resting_routines(self):
        exe = self.module(EXE)
        base = exe.OPTIONAL_HEADER.ImageBase
        exports = {symbol.name.decode(): base + symbol.address for symbol in exe.DIRECTORY_ENTRY_EXPORT.symbols
                   if symbol.name}
        for table, slots in EXE_VTABLES.items():
            for offset, expected in slots.items():
                target, = struct.unpack("<I", exe.get_data(exports[table] - base + offset, 4))
                self.assertEqual(target, exports[expected], f"{table}+{offset:#x}")

    def test_host_loader_passes_the_saved_class_number_to_the_module(self):
        exe = self.module(EXE)
        # Host::load_contained_sprites reads the class number at +0x208 for DLLNew.
        self.assertEqual(exe.get_data(0x5e5276 - exe.OPTIONAL_HEADER.ImageBase, 6).hex(), "8b9108020000")

    def test_butterfly_code_of_babyz_exe(self):
        exe = self.module(EXE)
        base = exe.OPTIONAL_HEADER.ImageBase
        for address, expected in BUTTERFLY_EXE_CODE:
            self.assertEqual(exe.get_data(address - base, len(expected) // 2).hex(), expected, hex(address))
        for address, size, digest in BUTTERFLY_EXE_ROUTINES:
            self.assertEqual(sha256(exe.get_data(address - base, size)).hexdigest(), digest, hex(address))
        # The module DLLNew loads, the update between looks, the shell's width and the entry's delay.
        self.assertEqual(text_at(exe, 0x7ae8c0), r"\Resource\Toyz\Flowers.toy")
        self.assertEqual(struct.unpack("<i", exe.get_data(0x689cf0 - base, 4)), (14,))
        self.assertEqual(struct.unpack("<i", exe.get_data(0x689db1 - base, 4)), (950,))
        self.assertEqual(struct.unpack("<i", exe.get_data(0x689317 - base, 4)), (840,))

    def check_instructions(self, name: str, rows: tuple):
        import capstone
        decoder = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)
        pe = self.module(name)
        for address, expected in rows:
            found = next(decoder.disasm(pe.get_data(address - pe.OPTIONAL_HEADER.ImageBase, 16), address))
            self.assertEqual(f"{found.mnemonic} {found.op_str}".strip(), expected, f"{name} {address:#x}")

    def test_back_yard_and_bunny_instructions(self):
        self.check_instructions(BACK_YARD, YARD_CODE)
        self.check_instructions(EXE, YARD_EXE_CODE)
        self.assertEqual(text_at(self.module(EXE), 0x79baf0), "Limbo")

    def test_sound_settings_in_the_globals_and_general_options(self):
        self.check_instructions(EXE, SOUND_OPTIONS)
        exe = self.module(EXE)
        for names in ((0x784968, 0x78497c, 0x784990), (0x784d6c, 0x784d80, 0x784d94)):
            self.assertEqual([text_at(exe, address) for address in names],
                             ["Play Sound Effects", "Play Area Sounds", "Only Sound in Front"])
        exe_imports = self.imports(EXE)
        self.assertEqual([exe_imports[k] for k in (0x6c86a8, 0x6c8700, 0x6c86fc, 0x6c8670)],
                         ["DialogBoxParamA", "CheckDlgButton", "IsDlgButtonChecked", "EnableWindow"])
        # General Options reads the missing 0x401 at OK.
        # See babyz/bugs/original/confirming-the-general-options-turns-the-area-sounds-off.md.
        dialog = dialogs.decode(PeFile(GAME / EXE).get("5", "128"))
        controls = {control["id"]: control["text"] for control in dialog["controls"]}
        self.assertEqual(dialog["caption"], "General Options")
        self.assertEqual({ident: controls.get(ident) for ident in GENERAL_OPTIONS}, GENERAL_OPTIONS)
        self.assertNotIn(0x401, controls)

    def test_effects_follow_focus_and_the_song_follows_the_master(self):
        self.check_instructions(EXE, SOUND_PLAYBACK)


@unittest.skipUnless(os.environ.get("BABYZ_GAME_DIR"), "Set BABYZ_GAME_DIR to rebuilt Babyz files or an installation.")
class RebuiltRoomModuleTests(RoomSceneInputs):
    def test_module_code_behind_the_prepared_rooms(self):
        for name in (ATTIC, BACK_YARD, CLOSET, FAMILY, PLAYROOM):
            self.assertEqual(sha256((GAME / name).read_bytes()).hexdigest(), ROOM_FINGERPRINTS[name], name)
        for toy, digest in TOYS.items():
            self.assertEqual(sha256((GAME / f"Resource/Toyz/{toy}.toy").read_bytes()).hexdigest(), digest, toy)
        self.check_code(executable=False)
        for name, address, text in MODULE_LITERALS:
            self.assertEqual(text_at(self.module(name), address), text)

    def test_rooms_build_the_props_the_preparer_draws(self):
        for name, call, constructor, name_push, prop, film_push, filmstrip in PROPS:
            with self.subTest(module=name, prop=prop):
                pe = self.module(name)
                base = pe.OPTIONAL_HEADER.ImageBase
                code = pe.get_data(call - base, 6)
                self.assertEqual(code[:2], b"\xff\x15")
                self.assertTrue(self.imports(name)[struct.unpack_from("<I", code, 2)[0]].startswith(constructor))
                for push, text in ((name_push, prop), (film_push, filmstrip)):
                    instruction = pe.get_data(push - base, 5)
                    self.assertEqual(instruction[0], 0x68)
                    self.assertEqual(text_at(pe, struct.unpack_from("<I", instruction, 1)[0]), text)

    def test_room_and_toy_vtables_route_the_drawing_and_resting_routines(self):
        for (name, vtable), slots in MODULE_VTABLES.items():
            pe = self.module(name)
            base, imports = pe.OPTIONAL_HEADER.ImageBase, self.imports(name)
            for offset, expected in slots.items():
                target, = struct.unpack("<I", pe.get_data(vtable - base + offset, 4))
                thunk = pe.get_data(target - base, 6)
                # An import thunk is JMP [IAT entry].
                found = imports[struct.unpack_from("<I", thunk, 2)[0]] if thunk[:2] == b"\xff\x25" else target
                self.assertEqual(found, expected, f"{name} {vtable:#x}+{offset:#x}")

    def test_toys_name_their_filmstrips_and_models(self):
        for toy, filmstrip in RESTING_FILMSTRIPS.items():
            with self.subTest(toy=toy):
                named = string_resource(PeFile(GAME / f"Resource/Toyz/{toy}.toy"), 1002).upper()
                self.assertEqual(named + "_BACK" if toy == "BathTub" else named, filmstrip)
        # Each doll's InitToyExtraCode pushes its LNZ name, then calls InitDollLnzAndScp through slot +0x440.
        for toy, call in (("Brown Rag Doll", 0x1000113a), ("Teddy Bear", 0x1000113a), ("Big Teddy Bear", 0x10001130)):
            with self.subTest(toy=toy):
                pe = self.module(f"Resource/Toyz/{toy}.toy")
                base = pe.OPTIONAL_HEADER.ImageBase
                self.assertEqual(text_at(pe, struct.unpack_from("<I", pe.get_data(0x1000112a - base, 4))[0]).upper(),
                                 RESTING_3D_TOYS[toy][0])
                self.assertEqual(pe.get_data(call - base, 6).hex(), "ff9040040000")

    def test_butterfly_code_of_the_flowers_module(self):
        flowers = self.module(FLOWERS)
        base = flowers.OPTIONAL_HEADER.ImageBase
        for address, expected in FLOWERS_CODE:
            self.assertEqual(flowers.get_data(address - base, len(expected) // 2).hex(), expected, hex(address))
        for address, size, digest in FLOWERS_ROUTINES:
            self.assertEqual(sha256(flowers.get_data(address - base, size)).hexdigest(), digest, hex(address))
        for address, value in FLOWERS_DOUBLES.items():
            self.assertEqual(struct.unpack("<d", flowers.get_data(address - base, 8)), (value,), hex(address))
        # The wind starts still: its speed, angle and update are zero.
        self.assertEqual(flowers.get_data(0x1000b738 - base, 24), bytes(24))
        self.assertEqual({address: text_at(flowers, address) for address in FLOWERS_TEXT}, FLOWERS_TEXT)
        for address, names in FLOWERS_TABLES.items():
            pointers = struct.unpack("<2I", flowers.get_data(address - base, 8))
            self.assertEqual(tuple(text_at(flowers, pointer) for pointer in pointers), names, hex(address))
        # The depth a butterfly at a window takes, below the props' -50,000.
        self.assertEqual(struct.unpack("<i", flowers.get_data(0x1000180f - base, 4)), (-55000,))
        for vtable, slots in FLOWERS_VTABLES.items():
            for offset, target in slots.items():
                self.assertEqual(struct.unpack("<I", flowers.get_data(vtable - base + offset, 4)), (target,),
                                 f"{vtable:#x}+{offset:#x}")
        # The calls the butterfly makes through Babyz.exe's imports.
        imports = self.imports(FLOWERS)
        for address, name in ((0x10005484, "?LoadFilmstrip@Filmstrip@@QAEXPBD@Z"),
                              (0x10005480, "?GetCommentIndex@Filmstrip@@QBEFPBD@Z"),
                              (0x1000547c, "?PushGroup@Filmstrip@@QAEXF_N@Z"), (0x10005578, "rand"),
                              (0x100054c4, "?g_Oberon@@3VOberon@@A"),
                              (0x100054d4, "?g_CursorSprite@@3PAVCursorSprite@@A"),
                              (0x10005008, "?GetHostList@Host@@QAEHAAV?$pfvector@PAVAlpoSprite@@PBD@@ABVMatch@@H@Z")):
            self.assertEqual(imports[address], name)

    def test_attic_window_and_update(self):
        attic = self.module(ATTIC)
        base = attic.OPTIONAL_HEADER.ImageBase
        for address, expected in ATTIC_WINDOW_CODE:
            self.assertEqual(attic.get_data(address - base, len(expected) // 2).hex(), expected, hex(address))
        address, size, digest = ATTIC_WINDOW_RECORD
        self.assertEqual(sha256(attic.get_data(address - base, size)).hexdigest(), digest)
        # The record's numbers are the immediates of its instructions: top and bottom, the open byte, left and right,
        # the second rectangle's left and right, and the sill's points.
        code = attic.get_data(0x10001737 - base, 94)
        values = [struct.unpack_from("<i", code, offset)[0] for offset in (1, 6, 48, 56, 68, 76, 85, 90)]
        self.assertEqual(values, [18, 180, 395, 631, 432, 584, 465, 176])
        self.assertEqual(code[34:39], bytes.fromhex("c644242000"))
        points = [struct.unpack_from("<i", attic.get_data(address - base, 5), 1)[0]
                  for address in (0x100017c5, 0x100017fa)]
        (left, top, right, bottom), sill = BUTTERFLY_WINDOWS["Attic"]
        self.assertEqual((left, top, right, bottom), (values[2], values[0], values[3], values[1]))
        self.assertEqual(sill, tuple((x, values[7]) for x in (values[6], *points)))
        # The Attic's RealInitArea calls DownloadArea's, and its Host vtable's update is a thunk to
        # DownloadArea::RunUpdate.
        imports = self.imports(ATTIC)
        call = attic.get_data(0x10001322 - base, 6)
        self.assertEqual(call[:2], b"\xff\x15")
        self.assertEqual(imports[struct.unpack_from("<I", call, 2)[0]], "?RealInitArea@DownloadArea@@UAEXXZ")
        target, = struct.unpack("<I", attic.get_data(0x100036d8 + 0x8 - base, 4))
        thunk = attic.get_data(target - base, 6)
        self.assertEqual(thunk[:2], b"\xff\x25")
        self.assertEqual(imports[struct.unpack_from("<I", thunk, 2)[0]], "?RunUpdate@DownloadArea@@UAEXXZ")
        # The shut window's frame is see-through, index 253, over x 435 to 588 and y 21 to 172 of the room, so a
        # butterfly behind it shows through its panes.
        frames = frames_of(PeFile(GAME / ATTIC), "ATTIC_WINDOW")
        shut = frames[named_frame(frames, "ATTIC_WINDOW", "Window_State0")]
        width, height = shut["width"], shut["height"]
        clear = [(x + shut["left"], y + shut["top"]) for y in range(height) for x in range(width)
                 if shut["pixels"][(height - 1 - y) * shut["stride"] + x] == 253]
        self.assertEqual(len(clear), 21609)
        self.assertEqual((min(x for x, _ in clear), max(x for x, _ in clear), min(y for _, y in clear),
                          max(y for _, y in clear)), (435, 588, 21, 172))

    def test_family_room_and_playroom_butterfly_windows(self):
        # InitTempAlpo uses the first rectangle even across a screen edge and a single sill point at its bottom.
        # Each window at +0xa50 gets the index of the record just appended, count at +0x23c minus one.
        for room, name, init, table, edges, point, store, load, assign in (
            ("Family Room", FAMILY, 0x1cb0, 0x5fd0, (0x2836, 0x2808, 0x283e, 0x281c), 0x2857,
             (0x288b, "89388dbe38020000895804"), 0x28dd, (0x28ef, "486844470000898108450000")),
            ("Playroom", PLAYROOM, 0x1330, 0x36e8, (0x1735, 0x16f8, 0x173d, 0x16fd), 0x1752,
             (0x1789, "8b442414892f8947048b8e3c0200008dbe38020000"), 0x17f1, (0x1803, "486894450000898208450000")),
        ):
            with self.subTest(room=room):
                area = self.module(name)
                base = area.OPTIONAL_HEADER.ImageBase
                imports = self.imports(name)
                for target, operation, method in (
                    (init, b"\xff\x15" if name == FAMILY else b"\xff\x25", "?RealInitArea@DownloadArea@@UAEXXZ"),
                    (area.get_dword_at_rva(table + 8) - base, b"\xff\x25", "?RunUpdate@DownloadArea@@UAEXXZ"),
                    (area.get_dword_at_rva(table + 0x40) - base, b"\xff\x25", "?GetIsIndoor@Area@@UBE_NXZ"),
                ):
                    self.assertEqual(area.get_data(target, 2), operation)
                    self.assertEqual(imports[area.get_dword_at_rva(target + 2)], method)
                for target, expected in (store, (load, "8b863c0200008b" + ("8e" if name == FAMILY else "96") + "500a0000"),
                                         assign):
                    self.assertEqual(area.get_data(target, len(expected) // 2).hex(), expected)
                rect = tuple(struct.unpack("<i", area.get_data(address, 4))[0] for address in edges)
                self.assertEqual(BUTTERFLY_WINDOWS[room], (rect, ((area.get_dword_at_rva(point), rect[3]),)))

    def test_back_yard_recordings_and_bunny_code(self):
        yard = self.module(BACK_YARD)
        base = yard.OPTIONAL_HEADER.ImageBase
        for address, size, digest in YARD_ROUTINES:
            self.assertEqual(sha256(yard.get_data(address - base, size)).hexdigest(), digest, hex(address))
        imports = self.imports(BACK_YARD)
        self.assertEqual({address: imports[address] for address in YARD_IMPORTS}, YARD_IMPORTS)
        # GetIsIndoor returns false, and the yard first runs the update that sends for butterflies.
        self.assertEqual(yard.get_data(0x1310, 3), bytes.fromhex("32c0c3"))
        call = yard.get_data(0x1429, 6)
        self.assertEqual(call[:2], b"\xff\x15")
        self.assertEqual(imports[struct.unpack_from("<I", call, 2)[0]], "?RunUpdate@DownloadArea@@UAEXXZ")
        # The Host vtable's RunUpdate, RealInitArea, KillTempAlpo and CreateBunnySprite, and its slot 0x130, a thunk to
        # DownloadArea::PlaySoundIndexMaybe.
        host = {offset: struct.unpack("<I", yard.get_data(0x100046dc + offset - base, 4))[0]
                for offset in (0x8, 0xc8, 0x120, 0x130, 0x134)}
        thunk = yard.get_data(host.pop(0x130) - base, 6)
        self.assertEqual(thunk[:2], b"\xff\x25")
        self.assertEqual(imports[struct.unpack_from("<I", thunk, 2)[0]],
                         "?PlaySoundIndexMaybe@DownloadArea@@UBE?AVDxSHandle@@H_NHHH@Z")
        self.assertEqual(host, {0x8: 0x10001420, 0xc8: 0x10001d40, 0x120: 0x10002490, 0x134: 0x100023e0})
        # The DistantDog's own vtable, which the yard stores after AlpoSprite's constructor, passes its draw point,
        # slot 0x40, its start, slot 0x2c8, and its adjectives, slot 0x23c, to Babyz.exe's routines.
        routes = {}
        for offset in (0x40, 0x2c8, 0x23c):
            thunk = yard.get_data(struct.unpack("<I", yard.get_data(0x10004854 + offset - base, 4))[0] - base, 6)
            self.assertEqual(thunk[:2], b"\xff\x25")
            routes[offset] = imports[struct.unpack_from("<I", thunk, 2)[0]]
        self.assertEqual(routes, {0x40: "?GetDrawPoint@XSprite@@UBE?AU?$XTPoint@H@@XZ",
                                  0x2c8: "?InitAlpoSprite@AlpoSprite@@UAEXABVLoadInfo@@W4EType@@@Z",
                                  0x23c: "?SetAdjValue@AlpoSprite@@UAEHW4EAdj@@H@Z"})
        # GoalDistantDogBarking's Filter, vtable slot 0xc, answers 0 to every event, and its Execute, slot 0x4, does
        # nothing.
        goal_filter, execute = (struct.unpack("<I", yard.get_data(0x1000469c + offset - base, 4))[0]
                                for offset in (0xc, 0x4))
        self.assertEqual(yard.get_data(goal_filter - base, 5).hex(), "33c0c22400")
        self.assertEqual(yard.get_data(execute - base, 3).hex(), "c20800")
        goal_name, = struct.unpack("<I", yard.get_data(0x1000a11c - base, 4))
        self.assertEqual([text_at(yard, address) for address in (goal_name, 0x1000a5cc, 0x1000a654)],
                         ["backyard_distantDogBarking", "DistantDog", r"\Resource\Toyz\Bunny.toy"])

    def test_play_area_sounds_covers_the_yard_compressor_and_faucets(self):
        kitchen = "Resource/Area/Kitchen.env"
        # Direct calls through Host slot +0x130 in the stock modules. The Back Yard check follows its
        # thunk and each recording. The Kitchen also goes through PlaySoundIndexMaybe, even on entry.
        expected = {BACK_YARD: [0x1534, 0x15c9, 0x1665, 0x16ff, 0x1793, 0x1835, 0x18ee, 0x1942, 0x197f, 0x19ce],
                    kitchen: [0x45f5, 0x462f, 0x472f, 0x47c0, 0x4812, 0x48d9, 0x4921, 0x5f9d]}
        for name in (ATTIC, BACK_YARD, CLOSET, FAMILY, kitchen, "Resource/Area/Nursery.env", PLAYROOM):
            code = next(s for s in self.module(name).sections if s.Name.startswith(b".text"))
            calls = re.finditer(rb"\xff[\x90-\x93\x95-\x97]\x30\x01\x00\x00", code.get_data())
            self.assertEqual([code.VirtualAddress + call.start() for call in calls], expected.get(name, []), name)
        room = self.module(kitchen)
        thunk, = struct.unpack("<I", room.get_data(0xb5f0 + 0x130, 4))
        self.assertEqual(room.get_data(thunk - room.OPTIONAL_HEADER.ImageBase, 6), bytes.fromhex("ff2510950010"))
        self.assertEqual(self.imports(kitchen)[0x10009510], "?PlaySoundIndexMaybe@DownloadArea@@UBE?AVDxSHandle@@H_NHHH@Z")
        # RunUpdate starts, loops and stops the compressor, then starts, loops and stops the running water,
        # and sometimes plays a drip. InitTempAlpo resumes the same loop for a tap already on.
        # Each slot is an immediate after PUSH (68) or ADD EAX (05).
        for rva, opcode, slot in ((0x46fe, 0x68, 0x103), (0x45e3, 0x68, 0x104), (0x4627, 0x68, 0x105),
                                  (0x48a8, 0x68, 0x106), (0x47b8, 0x68, 0x107), (0x4805, 0x05, 0x108),
                                  (0x4914, 0x05, 0x10a), (0x5f95, 0x68, 0x107)):
            self.assertEqual(room.get_data(rva, 5), struct.pack("<BI", opcode, slot), hex(rva))


@unittest.skipUnless(os.environ.get("BABYZ_GAME_DIR"), "Set BABYZ_GAME_DIR to rebuilt Babyz files or an installation.")
@patch("tools.babyz.closet.closet_names", attic_names)
class RebuiltRoomPageTests(unittest.TestCase):
    def test_smaller_house_keeps_one_hidden_model_for_each_omitted_toy(self):
        nursery = room_module(GAME, "Nursery")
        width, height, _, colors = indexed_bitmap(nursery.get("BMP", "NURSERY"))
        language = next(r.language for r in nursery.resources if (r.kind, r.name) == ("BMP", "NURSERY"))
        layouts = {room: (spec.larger, spec.smaller) for room, spec in ROOMS.items()}
        layouts["Kitchen"] = kitchen_fill(True), kitchen_fill(False)
        layouts["Nursery"] = nursery_fill(width, height), nursery_fill(800, 600)
        expected = {
            "Attic": ["Stuffed Man", "Blue Pillow", "White Pillow"],
            "Back Yard": [],
            "Clothes Closet": ["Towel"],
            "Family Room": ["Tall Green Plant", "Cuckoo Clock", "Train", "Plane"],
            "Playroom": ["Floor Piano", "Firetruck", "Big Teddy Bear"],
            "Kitchen": ["Pink Rag Doll", "Yellow Flowers Plant"],
            "Nursery": ["Panda Bear"],
        }
        for room, (large, small) in layouts.items():
            with self.subTest(room=room):
                omitted = larger_layout_toys(GAME, large, small)
                self.assertEqual(omitted, expected[room])
                if not omitted:
                    continue
                held = closet_toys(GAME, room, room_module(GAME, room)) if room in ROOMS else []
                # Prepare only these models. The Playroom already supplies the piano and truck for its closet.
                models = [toy for toy in held if toy in omitted]
                views, _, _ = room_toys(GAME, room, [], width, height, colors, language, models, larger_only=omitted)
                self.assertEqual(views.count('<svg class="movable-toy"'), len(omitted))
                restored = re.findall(r'<svg class="movable-toy" display="none" [^>]+><g [^>]*aria-label="([^"]+)"'
                                      r'[^>]* data-larger-only=""', views)
                self.assertCountEqual(restored, omitted)

    def test_preview_and_hosted_page_for_each_room(self):
        # As in the house, prepare one live pose library for all five rooms.
        colors = indexed_bitmap(room_module(GAME, "Attic").get("BMP", ROOMS["Attic"].backdrop))[3]
        pose = entry_pose_view(GAME, colors, 0, 0, 0, room_pose=True, interactive=True, reach=True, live=True,
                               table=True, crawl=True, blocks=True, slide=True, couch=True, pillow=True)
        poop = []
        with TemporaryDirectory() as temp:
            for room in ROOMS:
                with self.subTest(room=room):
                    slug = room.lower().replace(" ", "-")
                    picture = Path(temp) / f"{slug}.png"
                    write_preview(GAME, room, picture)
                    data = picture.read_bytes()
                    self.assertEqual((data[:8], struct.unpack(">II", data[16:24])),
                                     (b"\x89PNG\r\n\x1a\n", (1024, 768)))
                    site = Path(temp) / slug
                    write_room_page(GAME, room, site, hosted=True, pose_view=pose)
                    html = (site / "index.html").read_text(encoding="utf-8")
                    self.assertIn(f'aria-label="Baby in the {room}"', html)
                    self.assertIn(f'data-room="{room}"', html)
                    # The baby enters around x 512 over the room's own floor.
                    self.assertEqual(re.search(r'data-first-x="([^"]+)"', html)[1], "487")
                    floors = {int(value) for value in re.search(r'data-entry-floors="([^"]+)"', html)[1].split(",")}
                    self.assertEqual(floors, ENTRY_FLOORS[room])
                    surface = room_module(GAME, room).get("SRF", ROOMS[room].backdrop)
                    self.assertEqual(re.search(r'data-room-floors="([^"]+)"', html)[1],
                                     ",".join(map(str, decode_surface_map(surface)["horizon"])))
                    # The three movable windows keep the four open and three close slots from their own rooms.
                    window = re.search(r'data-window-audio="([^"]+)"', html)
                    self.assertEqual(bool(window), room in ("Attic", "Family Room", "Playroom"))
                    if window:
                        self.assertEqual(window[1], f"{ROOMS[room].backdrop}-window-audio")
                        bank = json.loads(re.search(f'id="{window[1]}">(.*?)</script>', html)[1])
                        self.assertEqual((bank["open"], bank["close"]), ([0] * 4, [1] * 3))
                        self.assertTrue(all((site / clip).is_file() for clip in bank["clips"]))
                    # Only the Back Yard plays its outdoor recordings, each slot a recording of its own and a file of
                    # the site (babyz/rooms.md#the-outdoor-recordings).
                    yard = re.search(r'id="back-yard-audio">(.*?)</script>', html)
                    self.assertEqual(bool(yard), room == "Back Yard")
                    if yard:
                        layer = re.search(r'<g id="back-yard-butterflies" [^>]*>', html)[0]
                        for attribute in ('data-butterfly-layer=""', 'data-room="Back Yard"', 'data-toy-class="10009"'):
                            self.assertIn(attribute, layer)
                        self.assertEqual(html.count(' data-butterfly-frame="'), 160)
                        bank = json.loads(yard[1])
                        self.assertEqual([clip for kind in YARD_SOUNDS for clip in bank[kind]], list(range(36)))
                        self.assertEqual(len(bank["clips"]), 36)
                        self.assertTrue(all((site / clip).is_file() for clip in bank["clips"]))
                    # Where the pose view holds the poop, the script bank holds the farts' recordings (slots 158-161
                    # and 162-165), and the pose view's one listener, a script file of its own, plays them
                    # (babyz/autonomous-play.md#poop-on-the-pages).
                    if 'id="events-662-0"' in html:
                        poop.append(room)
                        bank = json.loads(re.search(r'id="held-audio"[^>]*>(.*?)</script>', html)[1])["script"]
                        for slots in ("158,159,160,161", "162,163,164,165"):
                            self.assertTrue(bank[slots] and None not in bank[slots], slots)
                        listeners = [path.name for path in (site / "assets").glob("*.js")
                                     if 'addEventListener("babyz-script-sound"' in path.read_text(encoding="utf-8")]
                        self.assertEqual(len(listeners), 1)
                        self.assertEqual(html.count(listeners[0]), 1)
        # The rooms with carried toys or models hold the reach, and with it the poop.
        self.assertTrue(poop)

    def test_attic_pages_fly_the_butterflies_behind_the_props(self):
        flowers = PeFile(GAME / FLOWERS)
        pages = {}
        with TemporaryDirectory() as temp:
            for layout in ("larger", "smaller"):
                page = Path(temp) / f"attic-{layout}.html"
                write_room_page(GAME, "Attic", page, smaller_layout=layout == "smaller", pose_view="")
                pages[layout] = page.read_text(encoding="utf-8")
        for layout, html in pages.items():
            with self.subTest(layout=layout):
                self.assertEqual(html.count(' data-butterfly-layer=""'), 1)
                layer = html.index('<svg class="butterflies" viewBox="0 0 1024 768" aria-hidden="true">'
                                   '<g id="attic-butterflies" data-butterfly-layer="" data-room="Attic" data-toy-class="10009" '
                                   'data-window="395,18,631,180" data-sill="465,176 512,176 565,176">')
                self.assertLess(html.index('<img class="backdrop"'), layer)
                self.assertLess(layer, html.index('<img style="inset:0;width:100%;height:100%"'))
                models = re.findall(r'<g data-butterfly-variety="(\d)" display="none">(.*?)</g>', html)
                self.assertEqual([variety for variety, _ in models], ["0", "1"])
                for (_, images), name in zip(models, BUTTERFLY_KINDS):
                    frames = frames_of(flowers, name)
                    expected = [(group, frame["left"], frame["top"], frame["width"], frame["height"])
                                for group in FLIGHT_GROUPS
                                for frame in filmstrip_group(frames, named_frame(frames, name, group))]
                    found = re.findall(r'<image data-butterfly-frame="(\w+)" display="none" x="(-?\d+)" y="(-?\d+)" '
                                       r'width="(\d+)" height="(\d+)"', images)
                    self.assertEqual([(group, *map(int, numbers)) for group, *numbers in found], expected, name)
                    self.assertEqual(len(found), 80)
                self.assertIn('<script type="module">import "babyz-module/babyz/butterflies.mjs";</script>', html)
                self.assertIn(BUTTERFLY_INSTRUCTIONS.strip(), html)


@unittest.skipUnless(os.environ.get("BABYZ_GAME_DIR"), "Set BABYZ_GAME_DIR to rebuilt Babyz files or an installation.")
class RebuiltRoomSceneTests(unittest.TestCase):
    def layers(self, room: str, larger: bool, *, saved=None) -> list[dict]:
        module = room_module(GAME, room)
        width, height, _, colors = indexed_bitmap(module.get("BMP", ROOMS[room].backdrop))
        return room_layers(GAME, room, module, colors, width, height, larger, saved=saved)

    def test_first_visit_layers_in_both_layouts(self):
        for (room, larger), expected in LAYERS.items():
            with self.subTest(room=room, larger=larger):
                layers = self.layers(room, larger)
                self.assertEqual([(layer["name"], layer["rect"]) for layer in layers], expected)
                # The mirror reflects what is drawn before it. Nothing drawn after it reaches its strip or its glass.
                names = [layer["name"] for layer in layers]
                if "CHANGEROOM_MIRROR" in names:
                    left, top, right, bottom = layers[names.index("CHANGEROOM_MIRROR")]["rect"]
                    for later in layers[names.index("CHANGEROOM_MIRROR") + 1:]:
                        l, t, r, b = later["rect"]
                        for strip in ((left - MIRROR_STRIP, right - MIRROR_STRIP), (left, right)):
                            self.assertFalse(l < strip[1] and strip[0] < r and t < bottom and top < b, later["name"])

    def test_host_loader_takes_each_saved_toy_by_module_and_class_in_record_order(self):
        with TemporaryDirectory() as temp:
            keys = write_room_keys(Path(temp))
            saved = saved_keys(Path(temp))["hosts"]
            for room, spec in ROOMS.items():
                with self.subTest(room=room):
                    data = (keys / f"Host {room}'s AlpoInfo.lkv").read_bytes()
                    # A second class from the same module must not load as another default toy.
                    other = bytearray(data[:736])
                    struct.pack_into("<i", other, 0x208, 1)
                    placements = saved_toy_placements(data + other, dict(spec.larger), room)
                    ordered = sorted((p.record, name, p.session_id, list(p.rect))
                                     for name, copies in placements.items() for p in copies)
                    self.assertEqual(ordered, [(i, row["name"], row["sessionId"], row["rect"])
                                               for i, row in enumerate(saved[room]) if row])
                    self.assertEqual(set(placements), dict(spec.larger).keys())

    def test_generated_first_fill_restores_the_same_layers(self):
        for room, spec in ROOMS.items():
            with self.subTest(room=room):
                placements = saved_toy_placements(room_records(room), dict(spec.larger), room)
                ordered = sorted((p.record, name, p.rect) for name, copies in placements.items() for p in copies)
                self.assertEqual([name for _, name, _ in ordered], [name for name, _ in spec.larger])
                toys = [(name, saved_center(rect, name), rect) for _, name, rect in ordered]
                layers = self.layers(room, True, saved=toys)
                self.assertEqual([(layer["name"], layer["rect"]) for layer in layers], LAYERS[room, True])
                drawn = dict(LAYERS[room, True])
                for name, (x, y), rect in toys:
                    left, top, right, bottom = rect
                    x0, y0, x1, y1 = drawn[name]
                    if name in RESTING_3D_TOYS:
                        # A 3D toy keeps its saved centre within a pixel of its resting frame's centre.
                        self.assertLessEqual(max(abs((left + right - x0 - x1) / 2), abs((top + bottom - y0 - y1) / 2)),
                                             1, name)
                    elif (left, top) == (right, bottom):
                        self.assertEqual(((x0 + x1) // 2, (y0 + y1) // 2), (x, y), name)
                    else:
                        self.assertEqual(rect, drawn[name], name)

    def test_restore_room_toys_matches_generated_host_placements(self):
        node = os.environ.get("NODE") or shutil.which("node")
        if not node:
            self.skipTest("The browser room placement comparison needs Node.js.")
        width, height, _, colors = indexed_bitmap(room_module(GAME, "Nursery").get("BMP", "NURSERY"))
        models, expected = [], {}

        def add_model(svg):
            # Keep the page's own IDs, module names and frame bounds. Intercom marks the first
            # RestingA frame of the pillows, watering can and seed box as their resting frame.
            toy = ET.fromstring(svg).find("g")
            dataset = {re.sub(r"-(.)", lambda match: match[1].upper(), key[5:]): value
                       for key, value in toy.items() if key.startswith("data-")}
            frames = {}
            for part in toy:
                group = part.get("data-toy-frame")
                if group in ("RestingA", "Stuck") or part.tag == "rect":
                    box = {key: part.attrib[key] for key in ("x", "y", "width", "height")}
                    frames.setdefault(f'[data-toy-frame="{group}"]' if group else "rect", box)
                    if group == "RestingA":
                        frames.setdefault("[data-toy-rest]", box)
            models.append({"id": toy.attrib["id"], "dataset": dataset, "frames": frames})
            return toy.attrib["id"]

        # A second pillow repeats a session number and needs clipping at the playpen edge.
        # The saved Watering Can pose differs from the resting frame in both dimensions.
        attic = bytearray(room_records("Attic"))
        start = saved_toy_placements(attic, ("White Pillow",), "Attic")["White Pillow"][0].record * 736
        attic.extend(attic[start:start + 736])
        struct.pack_into("<4i", attic, len(attic) - 736 + 0x210, 1023, 766, 1023, 766)
        hosts = {"Attic": attic, "Back Yard": room_records("Back Yard", rectangles={"Watering Can": (113, 101, 142, 114)}),
                 "Nursery": room_records("Nursery", rectangles={"Milk Bottle": (101, 57, 162, 92)},
                                         adjectives={"Milk Bottle": {26: 84}}),
                 "Kitchen": magnet(0, (134, 125)) + magnet(1, (300, 300), stuck=0, rect=(490, 390, 512, 406))}
        for room, names in (("Attic", ("White Pillow", "Blue Pillow")), ("Back Yard", ("Watering Can", "Tulip Seeds"))):
            placements = saved_toy_placements(hosts[room], names, room)
            for name in names:
                hidden = name not in dict(ROOMS[room].smaller)
                model = add_model(movable_toy_view(GAME, width, height, colors, name, room=room,
                                                   center=dict(ROOMS[room].larger)[name], hidden=hidden,
                                                   larger_only=hidden))
                for index, record in enumerate(placements[name]):
                    layer = toy_layer(GAME, colors, name, saved_center(record.rect, name), width, height,
                                      saved_rect=record.rect)
                    item = f"{model}-closet-{index}" if index else model
                    if index:
                        expected[f"babyz:{room}:toys"] = {"copies": [item], "away": []}
                    expected[f"babyz:{room}:toy:{item}"] = {"rect": list(layer["rect"]), "size": record.size,
                                                           "friction": record.friction, "elasticity": record.elasticity}

        magnets = {layer["name"]: add_model(magnet_view(layer, colors, width, height, larger_only=True))
                   for layer in first_fill_magnets(GAME)}
        kitchen = kitchen_layers(GAME, room_module(GAME, "Kitchen"), colors, width, height, False, saved=hosts["Kitchen"])
        for layer in kitchen:
            if "magnet" in layer:
                item = magnets[layer["name"]]
                expected[f"babyz:Kitchen:toy:{item}"] = {"rect": list(layer["rect"]), "stuck": layer["stuck"]}

        point = dict(nursery_fill(width, height))["Milk Bottle"]
        bottle = resting_3d_toy(GAME, colors, "Milk Bottle", point, width, height)
        bottle["id"] = "nursery-" + bottle["id"]
        item = add_model(carried_bottle(GAME, colors, width, height, bottle, settings=' data-nursery-bottle=""'))
        record, = saved_toy_placements(hosts["Nursery"], ("Milk Bottle",))["Milk Bottle"]
        point = saved_center(record.rect, "Milk Bottle")
        upright = resting_3d_toy(GAME, colors, "Milk Bottle", point, width, height)
        expected[f"babyz:Nursery:toy:{item}"] = {"rect": list(upright["rect"]), "elasticity": record.elasticity}

        script = """
import {readFileSync} from "node:fs";
import {restoreRoomToys} from "./web/babyz/backup.mjs";
import {memoryStorage} from "./tests/babyz/kept-baby-fixture.mjs";
import {roomFile} from "./tests/babyz/room-placements-fixture.mjs";
const {models, hosts, width, height} = JSON.parse(readFileSync(0, "utf8"));
for (const model of models) {
  model.ownerSVGElement = {viewBox: {baseVal: {width, height}}};
  model.querySelector = selector => {
    const frame = model.frames[selector];
    return frame ? {getAttribute: attr => frame[attr] ?? null} : null;
  };
}
const doc = {getElementById: id => models.find(model => model.id === id) ?? null,
  querySelectorAll: selector => selector === "[data-toy-module]" ? models.filter(m => m.dataset.toyModule) : []};
const storage = memoryStorage();
for (const [room, bytes] of Object.entries(hosts)) {
  const file = roomFile(room, Buffer.from(bytes, "hex"));
  await restoreRoomToys({doc, file, storage, confirm: () => true});
}
console.log(JSON.stringify(Object.fromEntries([...storage.values].map(([k, v]) => [k, JSON.parse(v)]))));
"""
        data = {"models": models, "width": width, "height": height, "hosts": {k: v.hex() for k, v in hosts.items()}}
        result = subprocess.run([node, "--input-type=module", "-e", script], input=json.dumps(data),
                                text=True, capture_output=True, cwd=Path(__file__).resolve().parents[2], timeout=15)
        self.assertEqual(result.returncode, 0, result.stderr)
        actual = json.loads(result.stdout)
        self.assertEqual(actual.keys(), expected.keys())
        for key, fields in expected.items():
            with self.subTest(key=key):
                self.assertEqual({name: actual[key][name] for name in fields}, fields)

    def test_butterfly_filmstrips(self):
        flowers = PeFile(GAME / FLOWERS)
        for name in BUTTERFLY_KINDS:
            with self.subTest(filmstrip=name):
                frames = frames_of(flowers, name)
                self.assertEqual(len(frames), 80)
                self.assertEqual({group: (named_frame(frames, name, group),
                                          len(filmstrip_group(frames, named_frame(frames, name, group))))
                                  for group in BUTTERFLY_FILM_GROUPS}, BUTTERFLY_FILM_GROUPS)
                for group, rect in BUTTERFLY_FILM_RECTS[name].items():
                    frame = frames[named_frame(frames, name, group)]
                    self.assertEqual((frame["left"], frame["top"], frame["right"], frame["bottom"]), rect, group)

    def test_back_yard_sound_slots_name_the_outdoor_recordings(self):
        # The slots RunUpdate plays name these recordings of the room's own module.
        room = PeFile(GAME / BACK_YARD)
        entry = next(r for r in room.resources if (r.kind, r.name) == ("TXT", YARD_SOUND_LIST))
        rows = [PureWindowsPath(row.strip()).stem.upper() for row in sound_paths(room, entry)[1]]
        self.assertEqual({kind: [rows[slot] for slot in slots] for kind, slots in YARD_SOUNDS.items()},
                         YARD_RECORDINGS)
        self.assertLessEqual({name for names in YARD_RECORDINGS.values() for name in names},
                             {r.name for r in room.resources if r.kind == "WAV"})


if __name__ == "__main__":
    unittest.main()
