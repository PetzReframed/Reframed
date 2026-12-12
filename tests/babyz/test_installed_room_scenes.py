"""Compare the prepared Attic, Back Yard, Clothes Closet, Family Room and Playroom with a supplied Babyz installation
(babyz/rooms.md)."""

from hashlib import sha256
import json
import os
from pathlib import Path
import re
import struct
from tempfile import TemporaryDirectory
import unittest

import pefile

from server.petz.assets import PeFile
from server.petz.textures import indexed_bitmap
from tests.babyz.test_installed_rooms import FINGERPRINTS as ROOM_FINGERPRINTS
from tools.babyz.nursery_preview import RESTING_3D_TOYS
from tools.babyz.room_browser import write_room_page
from tools.babyz.room_inventory import saved_keys
from tools.babyz.room_preview import MIRROR_STRIP, RESTING_FILMSTRIPS, ROOMS, room_layers, room_module, write_preview
from tools.petz.assets.kinds.surface_maps import decode as decode_surface_map

GAME = Path(os.environ.get("BABYZ_GAME_DIR", ""))
EXE = "Babyz.exe"
ATTIC, BACK_YARD, CLOSET, FAMILY, PLAYROOM = (f"Resource/Area/{room}.env" for room in
                                              ("Attic", "Back Yard", "Clothes Closet", "Family Room", "Playroom"))
TUB, PLAYER = "Resource/Toyz/BathTub.toy", "Resource/Toyz/Record Player.toy"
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


@unittest.skipUnless(os.environ.get("BABYZ_GAME_DIR"), "Set BABYZ_GAME_DIR to compare with a Babyz installation")
class InstalledRoomSceneTests(unittest.TestCase):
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

    def layers(self, room: str, larger: bool) -> list[dict]:
        module = room_module(GAME, room)
        width, height, _, colors = indexed_bitmap(module.get("BMP", ROOMS[room].backdrop))
        return room_layers(GAME, room, module, colors, width, height, larger)

    def test_original_code_behind_the_prepared_rooms(self):
        for name in (EXE, ATTIC, BACK_YARD, CLOSET, FAMILY, PLAYROOM):
            self.assertEqual(sha256((GAME / name).read_bytes()).hexdigest(), ROOM_FINGERPRINTS[name], name)
        for toy, digest in TOYS.items():
            self.assertEqual(sha256((GAME / f"Resource/Toyz/{toy}.toy").read_bytes()).hexdigest(), digest, toy)
        for name, address, expected in CODE:
            pe = self.module(name)
            data = pe.get_data(address - pe.OPTIONAL_HEADER.ImageBase, len(expected) // 2)
            self.assertEqual(data.hex(), expected, f"{name} {address:#x}")
        exe = self.module(EXE)
        self.assertEqual({address: text_at(exe, address) for address in LITERALS}, LITERALS)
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

    def test_vtables_route_the_drawing_and_resting_routines(self):
        exe = self.module(EXE)
        base = exe.OPTIONAL_HEADER.ImageBase
        exports = {symbol.name.decode(): base + symbol.address for symbol in exe.DIRECTORY_ENTRY_EXPORT.symbols
                   if symbol.name}
        for table, slots in EXE_VTABLES.items():
            for offset, expected in slots.items():
                target, = struct.unpack("<I", exe.get_data(exports[table] - base + offset, 4))
                self.assertEqual(target, exports[expected], f"{table}+{offset:#x}")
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

    def test_first_fill_matches_the_reference_saved_rooms(self):
        saved = saved_keys(GAME)["hosts"]
        for room in ROOMS:
            with self.subTest(room=room):
                drawn = {layer["name"]: layer["rect"] for layer in self.layers(room, True)}
                records = [row for row in saved[room] if row]
                self.assertEqual(sorted(row["name"] for row in records), sorted(toy for toy, _ in ROOMS[room].larger))
                for row in records:
                    left, top, right, bottom = row["rect"]
                    x0, y0, x1, y1 = drawn[row["name"]]
                    if row["name"] in RESTING_3D_TOYS:
                        # The 3D toys keep their saved centres within a pixel.
                        self.assertLessEqual(max(abs((left + right - x0 - x1) / 2), abs((top + bottom - y0 - y1) / 2)),
                                             1, row)
                    elif (left, top) == (right, bottom):
                        # A toy saved before its first frame keeps the point its rectangle is centred on.
                        self.assertEqual((int((x0 + x1) / 2), int((y0 + y1) / 2)), (left, top), row)
                    else:
                        self.assertEqual((left, top, right, bottom), (x0, y0, x1, y1), row)

    def test_preview_and_hosted_page_from_the_installation(self):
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
                    write_room_page(GAME, room, site, hosted=True)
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


if __name__ == "__main__":
    unittest.main()
