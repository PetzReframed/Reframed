"""Compare the prepared Kitchen's four cabinets with a supplied Babyz installation
(babyz/kitchen.md#the-refrigerator)."""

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
from tests.babyz.room_fixture import write_room_keys
from tools.babyz.chest import storage_strips
from tools.babyz.kitchen_browser import saved_foods
from tools.babyz.kitchen_fridge import (CABINET, COLUMNS, DOOR, DOOR_SOUNDS, FILMSTRIPS, FIRST_CONTENTS, FOOD_GROUPS,
                                        FOODS, FREEZER, FREEZER_SLOT_EDGES, HOLD_MAGIC, ROW_FRAMES, SLOT_EDGES,
                                        away_place, bounds, door_regions, fridge_view, frames_of, slot_rects)
from tools.babyz.kitchen_preview import KITCHEN_MODULE, kitchen_layers
from tools.babyz.nursery_browser import filmstrip_group, room_grounds
from tools.babyz.nursery_preview import named_frame
from tools.babyz.petz_shared_toys import PETZ_TOYS_DIR
from tools.babyz.record_player import COLORS
from tools.babyz.room_inventory import saved_keys, sound_paths

GAME = Path(os.environ.get("BABYZ_GAME_DIR", ""))
EXE = "Babyz.exe"
TOYS = {toy: f"Resource/Toyz/{toy}.toy" for toy in ("Milk Bottle", *FOODS)}
FINGERPRINTS = {
    EXE: "0635926f62be3d7acb9294ff681b71c6f7e9a1d3a5a0b3c288845b564a8e8690",
    KITCHEN_MODULE: "6a36bfa5ea50655e94af899f1d61ff4c19157823b66e04264f5f52396463ee5c",
    TOYS["Veggies Food Bowl"]: "16401faca6a393c4f6c86ba7708a2f26e0b491485b47fd812ba1d34af870b3cc",
    TOYS["Banana Food Jar"]: "d3ae404dc6ce6555e15b075d771c91775d1eb0374be5b85a79b0d9f66b5239e7",
    TOYS["Carrot Food Jar"]: "d47cf81a803a0c84d225352e2c7e5f5cf77f6d358a58e1e3b42e40d6c650c243",
}
CODE = (
    # The wall doors use the cabinet list. The left alone requires a shell wider than 950.
    (KITCHEN_MODULE, 0x10006007, "68003a011068e4390110"),
    (KITCHEN_MODULE, 0x10006094, "68003a011068c8390110"),
    (KITCHEN_MODULE, 0x10002b38, "bfb60300008b0839b9c80500007f60"),
    (KITCHEN_MODULE, 0x10002bfa, "39b8c80500000f8ea7020000"),
    # Closed, test the full rectangle. Open, take one seventh at either edge. Play type 1 to close and 0 to open.
    (KITCHEN_MODULE, 0x10002df4, "3bca0f8cb10000003b48080f8da80000008b7f048b48043bf90f8c9a0000003b780c0f8d91000000"),
    (KITCHEN_MODULE, 0x10002944, "3bca7c7a3b48087d758b7f048b48043bf97c6b3b780c7d66"),
    *((KITCHEN_MODULE, address, "b893244992f7ed03d5b893244992c1fa028bcac1e91f03d18bcb03d78bea8b5424182bca")
      for address in (0x100027c6, 0x10002c76)),
    *((KITCHEN_MODULE, address, "8b166aff6a018bceff9284030000") for address in (0x100028b9, 0x10002d69)),
    *((KITCHEN_MODULE, address, "8b166aff6a008bceff9284030000") for address in (0x10002997, 0x10002e57)),
    # Each cabinet's row offset and its slot edges, relative to EntireArea.
    (KITCHEN_MODULE, 0x1000680f, "c744242402000000c744243028000000c74424381a000000c744241c6e000000c744242080000000"),
    (KITCHEN_MODULE, 0x10006917, "c744242c02000000c744242878000000c744242437000000c7442438de000000c74424307d000000"),
    # GetCaseable reads +0x3dcd. Each of the other Kitchen toys with a shelf drawing sets that byte.
    (EXE, 0x63c6d0, "c680cd3d000001"),
    (EXE, 0x6a9fed, "c680cd3d000001"),
    ("Resource/Toyz/Medicine Bottle.toy", 0x1000114c, "bb01000000"),
    ("Resource/Toyz/Medicine Bottle.toy", 0x100011ce, "889ecd3d0000"),
    ("Resource/Toyz/Sponge.toy", 0x100016dc, "b001"),
    ("Resource/Toyz/Sponge.toy", 0x100016ef, "8886cd3d0000"),
    ("Resource/Toyz/Rag.toy", 0x100017bc, "b001"),
    ("Resource/Toyz/Rag.toy", 0x100017cf, "8886cd3d0000"),
    # InitTempAlpo binds the freezer (Area +0xa50) to the same sound list as the lower door.
    (KITCHEN_MODULE, 0x10005733, "68803b011068643b01105168e8030000ff15c49600108b8d500a000083c40450ff97c80300008b8d50"
                                 "0a000068803b0110ff15d4940010"),
    # Kitchen_Freezer::RunClicks checks for a free hand, enabled clicks, a wide shell and a new press.
    (KITCHEN_MODULE, 0x10001d0b, "8b0d709400108b410c85c00f85000300008b156c9400108b420c85c00f85ef0200008a83550a000084"
                                 "c00f84e1020000a1689400108b0039b8c80500000f8ece0200008a88f605000084c90f84c00200008a"
                                 "88f705000084c90f85b20200008b168bceff92d403000083e8000f84a9010000"),
    # To close, narrow both edge strips to a seventh of the width, set state 0 and play type 1.
    (KITCHEN_MODULE, 0x10001dc2, "b893244992f7ed03d5c1fa028bc2c1e81f03d0b89324499203d78bea8b5424142bcaf7e903d18b4424"
                                 "1cc1fa028bcac1e91f03d12bc2"),
    (KITCHEN_MODULE, 0x10001e81, "8d4424128bce50c783c009000000000000c644241601ff15609400108b166a018bceff52588b0d983c"
                                 "01106a018b01ff50588b166aff6a018bceff9284030000"),
    # To open, start at right + 4 * (left - right) / 5, toggle the state and play type 0.
    (KITCHEN_MODULE, 0x10001f26, "8b068bceff50388bd08b028b6a048b4a082bc18b520cc1e002895424308bd0b867666666f7ead1fa8b"
                                 "c2c1e81f03d0a16894001003d18b0005140600008b383bfa0f8caf0000003bf90f8da70000008b4004"
                                 "3bc50f8c9c0000003b4424300f8d92000000"),
    (KITCHEN_MODULE, 0x10001f8a, "8b83c009000033c985c00f94c18d542413898bc0090000528bcec644241701ff15609400108b066a01"
                                 "8bceff50588b0d983c01106a018b11ff52588b066aff6a008bceff9084030000"),
    # SpriteCabinet's constructor receives three columns and one row, category -1, justification 1, the freezer
    # door and the row offset from stack +0x1c.
    (KITCHEN_MODULE, 0x100064ad, "8b95500a00008d4c241c6a01516aff6a018d442423528d4c242c508d9424bc000000518d84249c0000"
                                 "00528d8c24e8000000508d94248c000000515268003a01108d44245468143901108d4c245450518bce"
                                 "885c244fc7442454ffffffffc744246001000000c744245c03000000ff15bc960010"),
    # Kitchen_Fridge's constructor names the prop Fridge and passes no callback, no linked props, true for the click
    # flag (seventh argument, byte 0x45a5) and true for the saved state (twelfth argument, byte 0x45a6).
    (KITCHEN_MODULE, 0x10002099, "83c8ff5168a83c0110894424288944241068a83c0110518d442430518d54241c50526a0168a83c0110"
                                 "68a83c011068a83c011068a83c01106a01515151515168a83501108bceff1578940010"),
    # InitTempAlpo initializes the door with Kitchen\Kitchen_Fridge.flm and binds it to the fridge sound list.
    (KITCHEN_MODULE, 0x100057ca, "68803b011068483b01105168e8030000ff15c49600108b8d540a000083c40450ff97c80300008b8d54"
                                 "0a000068803b0110ff15d4940010"),
    # Kitchen_Fridge::RunClicks: in a shell whose right edge is at most 950 (0x3b6), an open door shuts with foley
    # type 1.
    (KITCHEN_MODULE, 0x100021fa, "bfb60300008993ec0b00008b8bf40b000083c1b0898bf40b0000a1689400108b0839b9c80500007f56"
                                 "8b168bceff92d403000083f8017547884424128d442412508bcec783c009000000000000ff15609400"
                                 "108b166a018bceff52588b0da43c01106a018b01ff50588b166aff6a018bce"),
    # Otherwise it needs a free hand (s_UserGrab and s_UserStop empty), the click flag, a shell right of 950 and a
    # press that is new in this update (shell bytes 0x5f6 set and 0x5f7 clear), then reads the door's state.
    (KITCHEN_MODULE, 0x1000228b, "8b0d709400108b410c85c00f85f80200008b156c9400108b420c85c00f85e70200008a83550a000084"
                                 "c00f84d9020000a1689400108b0039b8c80500000f8ec60200008a88f605000084c90f84b80200008a"
                                 "88f705000084c90f85aa0200008b168bceff92d403000083e8000f84a9010000480f8590020000"),
    # Open: a press in the left or the right seventh of the door's rectangle, (right - left) / 7 by the magic
    # 0x92492493...
    (KITCHEN_MODULE, 0x10002304, "8b068bceff50388b388b4804894c24288bce8b68088b500c8b0689542430ff50388b082bef894c2414"
                                 "8b5004895424188b4808894c241c8b400c89442420b893244992f7ed03d5c1fa028bc2c1e81f03d0b8"
                                 "9324499203d78bea8b5424142bcaf7e903d18b44241cc1fa028bcac1e91f03d12bc28b15689400108b"
                                 "0a8b91140600003bd77c183bd57d148b91180600008b7c24283bd77c063b5424307c5f8b9114060000"
                                 "3bd07c1a3b54241c7d148b89180600008b4424183bc87c063b4c24207c3b"),
    # ... sets state 0, calls on_state_changed, marks the door and g_fridge_cabinet dirty and plays foley type 1.
    (KITCHEN_MODULE, 0x10002401, "8d4424128bce50c783c009000000000000c644241601ff15609400108b166a018bceff52588b0da43c"
                                 "01106a018b01ff50588b166aff6a018bceff9284030000"),
    # Shut: a press from right + 3 (left - right) / 4 to the right edge toggles the state and plays foley type 0.
    (KITCHEN_MODULE, 0x100024a6, "8b068bceff50388bc88b018b69048b79082bc78b510c8b0d689400108d0440895424308b099983e203"
                                 "81c11406000003c28b11c1f80203c73bd00f8cae0000003bd70f8da60000008b49043bcd0f8c9b0000"
                                 "003b4c24300f8d910000008bbbc009000033d285ff8d4424138bce0f94c2508993c0090000c6442417"
                                 "01ff15609400108b166a018bceff52588b0da43c01106a018b01ff50588b166aff6a008bceff928403"
                                 "0000"),
    # The refrigerator cabinet's slot edges and row frames (decoded by test_slot_arrays_are_the_pages), then its
    # constructor call: three columns and three rows, the left, top, right and bottom arrays from stack offsets
    # 0x11c, 0xa4, 0x80 and 0xc8, -1, false, the door, justification 1, -1 and the row frames from offset 0x68.
    (KITCHEN_MODULE, 0x1000673d, "8b95540a00008d4c2468b8030000006a01518944242c894424246aff6a018d442423528d4c2434508d"
                                 "9424e0000000518d84249c000000528d8c24c4000000508d942440010000515268003a01108d442454"
                                 "68dc3801108d4c245050518bce885c244fc744245cffffffffff15bc960010"),
    # Sprite_Bi_State_Alpo::PlayFoleySound: type 1 plays slot (rand >> 2) % 3 + 4, type 0 slot (rand >> 2) % 4.
    (EXE, 0x659ab3, "558bec83ec30894dd48b45088945d0837dd0007439837dd0017402eb616a006a006a646a00ff152c846c00c1f80299b9"
                    "03000000f7f983c204528d55ec528b45d48b108b4dd4ff9280030000eb306a006a006a646a00ff152c846c00c1f80225"
                    "0300008079054883c8fc40508d45d8508b4dd48b118b4dd4ff92800300008be55dc20800"),
    # Sprite_Bi_State_Alpo::Init takes the bounds of "<name>_State1" as the prop's rectangle (slot +0x3c). With the
    # saved-state byte set, it reads the state from the data file under the key s_c_sprite_bi_state_alpo_state_key.
    (EXE, 0x658d03, "6a018b8584f8ffff051445000050687c587a008d8df4feffff51ff15e0836c0083c4108b9584f8ffff8b82b444000089"
                    "85a0f8ffff8d8df4feffff518b8da0f8ffffe82923e5ff0fbfd085d27c1e8d85f4feffff508b8da0f8ffffe81023e5ff"
                    "508b8da0f8ffffe8eb26e5ff8b8d84f8ffff8b91b444000089958cf8ffff8d85f4feffff508b8d8cf8ffffe8e022e5ff"
                    "508d8d90f8ffff518b8d8cf8ffffe85120e5ff8b108995a4f8ffff8b4804898da8f8ffff8b50088995acf8ffff8b400c"
                    "8985b0f8ffff8d8da4f8ffff518b9584f8ffff8b028b8d84f8ffffff503c8b8d84f8ffff33d28a91a645000085d2745e"
                    "a120747c00898588f8ffff8b8d84f8ffff81c114450000518b9588f8ffff81c24e030000526828bc6d008d85f4fdffff"
                    "50ff15e0836c0083c4106a006a036a048b8d84f8ffff81c110450000518d95f4fdffff52b990167c00e8260fe7ff"),
    # SpriteContainer's constructor keeps its thirteenth argument at 0x478c, copies the rows' frame offsets to 0x4550
    # and keeps the justification at 0x457c, the door at 0x4580, the category bits at 0x4584, the clothing flag at
    # 0x4588 and the columns and rows at 0x4574 and 0x4578.
    (EXE, 0x663cc8, "8b553889918c470000"),
    (EXE, 0x663d1d, "837d3c00745e8b4d0c8b11c1e20252e873cfe3ff83c4048945e48b85d4feffff8b4de4898850450000c745ec00000000"
                    "eb098b55ec83c2018955ec8b450c8b4dec3b087d1d8b95d4feffff8b82504500008b4dec8b55ec8b753c8b1496891488"
                    "ebd0eb108b85d4feffffc78050450000000000008b8dd4feffff8b553489917c4500008b85d4feffff8b4d3089888045"
                    "00008b95d4feffff8b45288b08898a844500008b95d4feffff8b452c8a08888a88450000"),
    (EXE, 0x663e83, "8b45088b08898a744500008b95d4feffff8b450c8b08898a78450000"),
    # SpriteContainer::FixRects adds each slot's edges to EntireArea's top-left, less the shell offsets, for the slots
    # at 0x4508 the press and drop tests use, and as it is for the drawn slots at 0x4514.
    (EXE, 0x6653bd, "68a06f7a008b8dd0feffffe8a65ce4ff508d85d4feffff508b8dd0feffffe8175ae4ff8b08894d808b50048955848b48"
                    "08894d888b500c89558c8b45808945f08b4d88894df88b55848955f48b458c8945fc8b0d58487c0081c1d8050000898d"
                    "bcfeffff8b95bcfeffff8b4204f7d88985c0feffff8b8dbcfeffff8b11f7da8995c4feffff8b85c4feffff8985c8feff"
                    "ff8b8dc0feffff898dccfeffff8b95c8feffff899578ffffff8b85ccfeffff89857cffffff8d8d78ffffff518d4df0e8"
                    "4f83e1ffc745ec00000000eb098b55ec83c2018955ec8b857cfeffff8b4dec3b88784500000f8d42010000c745e80000"
                    "0000eb098b55e883c2018955e88b857cfeffff8b4de83b88744500000f8d160100008b957cfeffff8b82744500000faf"
                    "45ec0345e88b8d7cfeffff8b91444500008b4df4030c82898da8feffff8b957cfeffff8b82744500000faf45ec0345e8"
                    "8b8d7cfeffff8b91384500008b4df0030c82898dacfeffff8b957cfeffff8b82744500000faf45ec0345e88b8d7cfeff"
                    "ff8b912c4500008b4df4030c82898db0feffff8b957cfeffff8b82744500000faf45ec0345e88b8d7cfeffff8b912045"
                    "00008b4df0030c82898db4feffff8b957cfeffff8b82744500000faf45ec0345e8c1e0048b8d7cfeffff8b9108450000"
                    "03d08995b8feffff8b85b8feffff8b8db4feffff89088b95b8feffff8b85b0feffff8942048b8db8feffff8b95acfeff"
                    "ff8951088b85b8feffff8b8da8feffff89480ce9ccfeffffe9a0feffff"),
    (EXE, 0x6655fc, "68ac6f7a008b8d94feffffe8675ae4ff508d8d98feffff518b8d94feffffe8d857e4ff8b10899568ffffff8b4804898d"
                    "6cffffff8b5008899570ffffff8b400c898574ffffff8b8d68ffffff894df08b9570ffffff8955f88b856cffffff8945"
                    "f48b8d74ffffff894dfcc745ec00000000eb098b55ec83c2018955ec8b857cfeffff8b4dec3b88784500000f8d420100"
                    "00c745e800000000eb098b55e883c2018955e88b857cfeffff8b4de83b88744500000f8d160100008b957cfeffff8b82"
                    "744500000faf45ec0345e88b8d7cfeffff8b91444500008b4df4030c82898d80feffff8b957cfeffff8b82744500000f"
                    "af45ec0345e88b8d7cfeffff8b91384500008b4df0030c82898d84feffff8b957cfeffff8b82744500000faf45ec0345"
                    "e88b8d7cfeffff8b912c4500008b4df4030c82898d88feffff8b957cfeffff8b82744500000faf45ec0345e88b8d7cfe"
                    "ffff8b91204500008b4df0030c82898d8cfeffff8b957cfeffff8b82744500000faf45ec0345e8c1e0048b8d7cfeffff"
                    "8b911445000003d0899590feffff8b8590feffff8b8d8cfeffff89088b9590feffff8b8588feffff8942048b8d90feff"
                    "ff8b9584feffff8951088b8590feffff8b8d80feffff89480ce9ccfeffff"),
    # get_away_frame_offset gives the rows' table at 0x4550, indexed by slot / columns, or that quotient.
    (EXE, 0x664d3d, "558bec83ec0856894df88b45f883b8504500000074238b4d088b75f88b0199f7be744500008945fc8b55f88b82504500"
                    "008b4dfc8b0488eb0f8b55088b4df88b0299f7b9744500005e8be55dc20400"),
    # SpriteCabinet::Draw: AwayA plus 0x478c or get_away_frame_offset, at most the last frame. With justification 1
    # the frame's bottom goes on the slot's bottom and the halved middles meet.
    (EXE, 0x65cf55, "83b98c470000ff753e685c647a008b9554ffffff8b82904700008b4ddc8b0c88e8f9e0e4ff0fbff08d55dc528b8554ff"
                    "ffff8b108b8d54ffffffff92e403000003f08975b0eb2e6864647a008b8554ffffff8b88904700008b55dc8b0c91e8bb"
                    "e0e4ff0fbfc08b8d54ffffff03818c4700008945b08b9554ffffff8b82904700008b4ddc8b14888b42148945b48b4db0"
                    "3b4db47d0b8b55b0899550ffffffeb0c8b45b483e801898550ffffff668b8d50ffffff66894dd8668b55d8528d45a050"
                    "8b8d54ffffff8b91904700008b45dc8b0c82e8cbdde4ff898578ffffff8b8d78ffffff8b118955e08b8578ffffff8b48"
                    "08894de88b9578ffffff8b42048945e48b8d78ffffff8b510c8955ec8b8554ffffff83b87c450000010f85cb0000008b"
                    "4ddcc1e1048b9554ffffff8b82144500008b55dcc1e2048bb554ffffff8bb6144500008b040803441608992bc2d1f889"
                    "45b88b45dcc1e0048b8d54ffffff8b91144500008b44020c8945bc8b45e00345e8992bc2d1f88945c08b4dec894dc48b"
                    "55bc2b55c4899568ffffff8b45b82b45c089856cffffff8b8d6cffffff898d70ffffff8b9568ffffff899574ffffff8b"
                    "8570ffffff8945988b8d74ffffff894d9c8b55e00355988955e08b45e403459c8945e48b4de8034d98894de88b55ec03"
                    "559c"),
    # SpriteContainer::RunClicks: a free hand, an open door and a new press inside the cabinet's rectangle ask each
    # slot through slot +0x3e8 until one takes it.
    (EXE, 0x664da1, "a174857c008945ec837dec0075258b0d84857c00894de8837de800741b8b1584857c008955e48b45c82d503b00003945"
                    "e47405e9a40200008b4dc883b9300a00000074238b55c88b8a300a00008b45c88b90300a00008b02ff90d403000083f8"
                    "010f85b301000033c9c1e1038b1558487c008b840a140600008b8c0a180600008945f0894df48b1558487c0033c08a82"
                    "f605000085c00f84bf0000008b0d58487c0033d28a91f705000085d20f85a90000008b45c805040a00008945e08b4de0"
                    "8b55f03b117c2a8b45e08b4df03b48087d1f8b55e08b45f43b42047c148b4de08b55f43b510c7d09c745c401000000eb"
                    "07c745c4000000008b45c425ff00000085c07457c745fc00000000eb098b4dfc83c101894dfc8b55c88b82bc09000089"
                    "45dc8b4dfc3b4ddc7d318d55f8528d45f0508d4dfc518b4dc881e9503b00008b55c88b82b0c4ffffff90e803000025ff"
                    "00000085c07402eb02ebb2"),
    # check_run_clicks_on_rect: a press inside a filled slot gives the stored toy to the cursor and plays its foley
    # type 0.
    (EXE, 0x65c7d8, "8b45088b088b55848b829c4700008b0c88894dfc8b55088b02c1e0048b4d848b910845000003d08955b08b450c8b4db0"
                    "8b103b117c328b450c8b4db08b103b51087d258b450c8b4db08b50043b51047c178b450c8b4db08b50043b510c7d09c7"
                    "458001000000eb07c74580000000008b458025ff00000085c00f8452030000837dfc000f84480300008b4d10c6010133"
                    "d269d23c0200008b45fc8bb08c3d000003f2b98f000000bfc8987900f3a56a008b0da0717c00518b55fc8b028b4dfcff"
                    "90900200006aff6a008b4dfc8b118b4dfcff9284030000"),
    # AlpoSprite::RunClicks asks the drop tests only below 30 and moves the toy into a sprite that answers 2.
    (EXE, 0x640903, "dd8210090000dc1d08aa6d00dfe0f6c4010f84f4010000"),
    (EXE, 0x640a78, "ff92600200008985f8feffff83bdf8feffff01740b83bdf8feffff02740beb71c745f000000000eb68a1a0717c00508b"
                    "8d18ffffff81e9503b0000518b55f08b45e48b0c9081c1503b0000898df4feffff8b95f4feffff8b028b8df4feffffff"
                    "50188b4df08b55e48b048a508b8d18ffffff81e9503b00008b9518ffffff8b82b0c4ffffff905c020000"),
    # SpriteContainer::GetDropTest: an open door, the toy's draw point inside the cabinet's rectangle, a shared flag
    # bit, then 2 for a caseable toy that holds no character.
    (EXE, 0x665812, "a15c907c008945f48b4d083b4df4742b8b55e083ba804500000074268b45e08b88804500008b55e08b82804500008b10"
                    "ff92d403000083f801740733c0e9150100008d45f8508b4d088b118b4d08ff52408945ec8b45e005544500008945f08b"
                    "4dec8b55f08b013b027c328b4dec8b55f08b013b42087d258b4dec8b55f08b41043b42047c178b4dec8b55f08b41043b"
                    "420c7d09c745dc01000000eb07c745dc000000008b4ddc81e1ff00000085c90f84a00000008b55088b45e08b8a244100"
                    "0023888445000085c90f84860000008b55088b028b4d08ff90c401000025ff00000085c0741e8b4d088b118b4d08ff92"
                    "f402000025ff00000085c07507b802000000"),
    # SpriteCabinet::MoveAlpoInside rejects a null Away strip at +0x4524, then takes the first free
    # slot under the hand and plays the toy's foley type 1.
    (EXE, 0x65cbb3, "558bec83ec28894ddc8b45088b108b4d08ff523025ff00000085c00f84840100008b45088945fc8b4dfc8b9124450000"
                    "8955f0837df000750732c0e967010000"),
    (EXE, 0x65cc19, "8b91bc0900008955ec8b45f43b45ec0f8d2a01000033c9c1e1038b1558487c008d840a140600008945e48b4df4c1e104"
                    "8b55dc8b82b809000003c18945e88b4de48b55e88b013b027c328b4de48b55e88b013b42087d258b4de48b55e88b4104"
                    "3b42047c178b4de48b55e88b41043b420c7d09c745d801000000eb07c745d8000000008b4dd881e1ff00000085c90f84"
                    "9d000000c645f8018b55dc8b824c0c00008b4df4833c88000f8583000000837d0c0074126aff6a018b55fc8b028b4dfc"
                    "ff9084030000"),
    # The slot keeps both the original toy and its filmstrip. The same toy goes to Limbo.
    (EXE, 0x65ccdf, "8b4ddc8b914c0c00008b45f48b4dfc890c828b55fc8b82244500008945e08b4ddc8b91400c00008b45f48b4de0890c82"
                    "6aff683c647a00b910747c00e8f87bf9ff508b55fc52b910747c00e8666ff9ff"),
    # Sprite_Food_Container: the level is 0 with nothing taken, 1 up to five portions, 2 up to eight and 3 beyond,
    # and the Eating group, from one to nine taken, is the level below. Its grab, drop and leave-host handlers
    # ask for the Grabbed, Dropped and Resting groups of the level.
    (EXE, 0x69dd4f, "83b958450000007509c745fc00000000eb318b55f883ba58450000057f09c745fc01000000eb1c8b45f883b858450000"
                    "087f09c745fc02000000eb07c745fc03000000"),
    (EXE, 0x69ddf9, "83b958450000007e2b8b55f883ba584500000a7d1f837dfc007e198b45fc83e8015068b0367b00"),
    (EXE, 0x69df43, "558bec81ec88000000898d78ffffffc7857cffffff020000008d857cffffff508d4d80518b8d78ffffffe8bffdffff50"
                    "8b8d78ffffffe850bdfdff8be55dc20400"),
    (EXE, 0x69df84, "558bec81ec0c010000898df4feffffc785fcfeffff01000000c785f8feffff000000008d85fcfeffff508d8d00ffffff"
                    "518b8df4feffffe871fdffff508d95f8feffff528d4580508b8df4feffffe85afdffff508b8df4feffffe8debdfdff8b"
                    "e55dc20800"),
    (EXE, 0x69e137, "558bec81ec0c010000898df4feffffc785fcfeffff01000000c785f8feffff020000008d85fcfeffff508d8d00ffffff"
                    "518b8df4feffffe8befbffff508d95f8feffff528d4580508b8df4feffffe8a7fbffff508b4d08518b8df4feffffe80f"
                    "c0fdff8be55dc20c00"),
    # Its constructor starts with nothing taken, keeps its argument at 0x4570 and makes the toy caseable (byte 0x3dcd,
    # which AlpoSprite::GetCaseable returns). RunUpdate pushes Grabbed0 or Resting0 again at the end of a group only
    # with nothing taken and that argument set.
    (EXE, 0x69d8f9, "c78158450000000000008b55e88b45088a08888a70450000"),
    (EXE, 0x69d951, "c680cc3d0000018b4de8c681cd3d0000018b55e8c682ce3d000001"),
    (EXE, 0x40e5a0, "558bec51894dfc8b45fc8a80cd3d00008be55dc3"),
    (EXE, 0x69e561, "8b4df083b9080a0000000f85c20000008b55f033c08a82200a000085c00f84af000000"),
)
# Each food module's GetHoldMagic gives (300, 300), and GetSprite constructs its container with false (module RVA
# 0x16d0, 0x15ff-0x1623).
HOLD = "8b442404b92c0100008bd18908895004c20400"
CONSTRUCTOR = "6a00c64424140089088940088940048b155832001089108d442414508bceff1550320010"
# PlayFoleySound of the jars: type 5 slot 10 + (rand >> 2) % 3, type 1 slot (rand >> 2) % 6 and type 0 slot
# 6 + (rand >> 2) % 4. Of the bowl: 12 + (rand >> 2) % 3, (rand >> 2) % 8 and 8 + (rand >> 2) % 4 (module RVA 0x1450).
JAR_FOLEY = ("83ec3c568bf18b4c2444578bc183e8000f848300000048744f83e80474168b44244c50518bceff15283000105f5e83c43cc208"
             "008b3e6a006a006a646a00ff15a0340010c1f80299b903000000f7f98bce83c20a528d54241c52ff97800300005f5e83c43cc2"
             "08008b3e6a006a006a646a00ff15a0340010c1f80299b906000000f7f98bce528d54243052ff97800300005f5e83c43cc20800"
             "8b3e6a006a006a646a00ff15a0340010c1f802250300008079054883c8fc4083c0068bce508d44244450ff97800300005f5e83"
             "c43cc20800")
BOWL_FOLEY = ("83ec3c568bf18b4c2444578bc183e8000f848700000048744f83e80474168b44244c50518bceff15283000105f5e83c43cc208"
              "008b3e6a006a006a646a00ff15a0340010c1f80299b903000000f7f98bce83c20c528d54241c52ff97800300005f5e83c43cc2"
              "08008b3e6a006a006a646a00ff15a0340010c1f802250700008079054883c8f840508d442430508bceff97800300005f5e83c4"
              "3cc208008b3e6a006a006a646a00ff15a0340010c1f802250300008079054883c8fc4083c0088d4c244050518bceff97800300"
              "005f5e83c43cc20800")
LITERALS = {
    EXE: {0x7a587c: "%s_State%d", 0x6dbc28: "Area %s's Bi State Alpo %s's State", 0x7a645c: "AwayA",
          0x7a6464: "AwayA", 0x7a6450: "EntireArea", 0x7a6fac: "EntireArea", 0x7aa47c: r"%s%s\%s_Away.flm",
          0x7b3628: r"%s%s\%s_Away.flm", 0x7b368c: "Dropped%d", 0x7b3698: "Resting%d", 0x7b36a4: "Grabbed%d",
          0x7b36b0: "Eating%d"},
    KITCHEN_MODULE: {0x100135a8: "Fridge", 0x10013b48: r"Kitchen\Kitchen_Fridge.flm",
                     0x10013b80: r"\Art\Sprites\Area\Kitchen\Sounds_Area_Kitchen_Fridge.txt",
                     0x10013b64: r"Kitchen\Kitchen_Freezer.flm",
                     0x10013a00: r"\Art\Sprites\Area\Kitchen\Sounds_Area_Kitchen_Cabinet.txt",
                     0x100139e4: r"Kitchen\Kitchen_L_Cab.flm", 0x100139c8: r"Kitchen\Kitchen_M_Cab.flm",
                     0x100138ac: r"\Art\Sprites\Area\Kitchen\Kitchen_L_Cabinet.flm",
                     0x1001387c: r"\Art\Sprites\Area\Kitchen\Kitchen_M_Cabinet.flm",
                     0x10013914: r"\Art\Sprites\Area\Kitchen\Kitchen_Freezer_Cabinet.flm",
                     0x100138dc: r"\Art\Sprites\Area\Kitchen\Kitchen_Fridge_Cabinet.flm"},
}
EXPORTS = {
    "?PlayFoleySound@Sprite_Bi_State_Alpo@@UAEXW4EFoleySound@@W4EFlavor@@@Z": 0x659ab3,
    "?FixRects@SpriteContainer@@UAEX_N@Z": 0x6650ae,
    "?get_away_frame_offset@SpriteContainer@@UBEHABH@Z": 0x664d3d,
    "?RunClicks@SpriteContainer@@UAEXXZ": 0x664d8c,
    "?GetDropTest@SpriteContainer@@UBE?AW4EDrop@@ABVAlpoSprite@@@Z": 0x665809,
    "?check_run_clicks_on_rect@SpriteCabinet@@UAE_NABHAAU?$XTPoint@H@@AA_N@Z": 0x65c7ca,
    "?MoveAlpoInside@SpriteCabinet@@UAE_NAAVAlpoSprite@@PAV2@@Z": 0x65cbb3,
    "?RunClicks@AlpoSprite@@UAEXXZ": 0x64029f,
    "?GetHoldPoint@AlpoSprite@@UBE?AU?$XTPoint@H@@XZ": 0x642140,
    "?get_food_level_comment_string@Sprite_Food_Container@@QAEPADPADABW4eCommentType@@@Z": 0x69dd31,
    "?RunClicksGrabbed@Sprite_Food_Container@@UAEXPBD@Z": 0x69df43,
    "?RunClicksDropped@Sprite_Food_Container@@UAEXPBD0@Z": 0x69df84,
    "?RemInHostExtraCode@Sprite_Food_Container@@UAEXAAVHost@@PBD1@Z": 0x69e137,
    "?RunClicksGrabbed@ToySprite@@UAEXPBD@Z": 0x679cce,
    "?RunClicksDropped@ToySprite@@UAEXPBD0@Z": 0x679dc1,
}
# The cabinet's vtable routes its away frames, its clicks and its drop test.
CABINET_VTABLE = {0x3e4: "?get_away_frame_offset@SpriteContainer@@UBEHABH@Z",
                  0x3e8: "?check_run_clicks_on_rect@SpriteCabinet@@UAE_NABHAAU?$XTPoint@H@@AA_N@Z",
                  0x260: "?GetDropTest@SpriteContainer@@UBE?AW4EDrop@@ABVAlpoSprite@@@Z"}
# The doors' Host vtables run separate click routines. The XSound vtables share foley, state and rectangle.
DOOR_METHODS = {0x38: "?GetDrawRect@XSprite@@UBEABU?$XTRect@HJ@@XZ",
                0x384: "?PlayFoleySound@Sprite_Bi_State_Alpo@@UAEXW4EFoleySound@@W4EFlavor@@@Z",
                0x3d4: "?GetState@Sprite_Bi_State_Alpo@@UBEHXZ"}
FRIDGE_VTABLES = {0x1000a4a8: {0x0: 0x10002190}, 0x1000a4e0: DOOR_METHODS,
                  0x1000a064: {0x0: 0x10001c10}, 0x1000a09c: DOOR_METHODS}
# How each of the Kitchen's toys falls (babyz/kitchen.md#the-fall-of-the-kitchens-toys): its module's vtable, its
# RunClicksDropped, and the instructions of InitToyExtraCode that give a new toy its friction, adjective 10, and its
# bounce, adjective 26. The bottle and the Spoon push the friction 40. Every other value is the lowest of its range plus
# (rand >> 2) % count: idiv ecx by the count, add edx, lowest, push edx.
BOTTLE_BOUNCE = "8b1effd7c1f80299b90b000000f7f98bce83c24b526a1aff933c020000"
BOTTLE_FRICTION = "6a286a0a8bceff923c020000"
FOOD_FRICTION = "8b3bffd6c1f80299b905000000f7f98bcb83c21c526a0aff973c020000"
FOOD_BOUNCE = "8b3bffd6c1f80299b90b000000f7f983c20f8bcb526a1aff973c020000"
DROPPED_3D, DROPPED_FOOD = (f"?RunClicksDropped@{name}@@UAEXPBD0@Z" for name in ("ToySprite3D",
                                                                                 "Sprite_Food_Container"))
FALLS = {"Milk Bottle": (0x25f0, DROPPED_3D, {0x11b1: BOTTLE_FRICTION, 0x1221: BOTTLE_BOUNCE}),
         "Spoon": (0x2600, DROPPED_3D, {0x11c9: BOTTLE_FRICTION, 0x122b: BOTTLE_BOUNCE}),
         **{toy: (0x35c0, DROPPED_FOOD, {0x119a: FOOD_FRICTION, 0x120d: FOOD_BOUNCE} if "Bowl" in toy else
                  {0x119b: FOOD_FRICTION, 0x120e: FOOD_BOUNCE}) for toy in FOODS}}
# The first contents as the cabinet draws them on the shelves of the open refrigerator.
_PETZ_MILK_AWAY = (PETZ_TOYS_DIR / "Milk Bottle/sprites/MILK_X1_AWAY.spr").is_file()
STORED = {"Milk Bottle": (1, (99, 144, 114, 177) if _PETZ_MILK_AWAY else (98, 136, 115, 177)),
          "Veggies Food Bowl": (1, (217, 156, 258, 175)),
          "Banana Food Jar": (2, (162, 239, 186, 266)), "Carrot Food Jar": (2, (228, 237, 252, 264))}


def text_at(pe: pefile.PE, address: int) -> str:
    data = pe.get_data(address - pe.OPTIONAL_HEADER.ImageBase, 260)
    return data[:data.index(b"\0")].decode("cp1252")


def stack_stores(code: bytes) -> dict[int, int]:
    """The dwords that a run of mov eax, imm32, push imm32 and mov [esp + disp], imm32 or eax instructions stores, by
    offset from the stack pointer before the run."""
    stores, eax, pushed, at = {}, None, 0, 0
    while at < len(code):
        if code[at] == 0xb8:
            eax, = struct.unpack_from("<I", code, at + 1)
            at += 5
        elif code[at] == 0x68:
            pushed, at = pushed + 4, at + 5
        elif code[at:at + 3] == b"\xc7\x44\x24":
            stores[code[at + 3] - pushed], = struct.unpack_from("<I", code, at + 4)
            at += 8
        elif code[at:at + 3] == b"\xc7\x84\x24":
            disp, value = struct.unpack_from("<II", code, at + 3)
            stores[disp - pushed] = value
            at += 11
        elif code[at:at + 3] == b"\x89\x44\x24":
            stores[code[at + 3] - pushed] = eax
            at += 4
        elif code[at:at + 3] == b"\x89\x84\x24":
            stores[struct.unpack_from("<I", code, at + 3)[0] - pushed] = eax
            at += 7
        else:
            raise AssertionError(f"Unexpected instruction at +{at:#x}")
    return stores


def string_1002(module: PeFile) -> str:
    """String 1002 of a module's string table, the 11th of block 63."""
    block, at = module.get("6", "63"), 0
    for index in range(16):
        length, = struct.unpack_from("<H", block, at)
        if index == 1002 % 16:
            return block[at + 2:at + 2 + 2 * length].decode("utf-16-le")
        at += 2 + 2 * length
    raise AssertionError("String 1002 is missing")


@unittest.skipUnless(os.environ.get("BABYZ_GAME_DIR") and (GAME / EXE).is_file(),
                     "Set BABYZ_GAME_DIR to a Babyz installation with Babyz.exe.")
class InstalledFridgeTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.exe = pefile.PE(str(GAME / EXE))
        cls.exports = {symbol.name.decode(): cls.exe.OPTIONAL_HEADER.ImageBase + symbol.address
                       for symbol in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols if symbol.name}
        cls.room = PeFile(GAME / KITCHEN_MODULE)

    def test_original_code_behind_the_refrigerator(self):
        for name, digest in FINGERPRINTS.items():
            self.assertEqual(sha256((GAME / name).read_bytes()).hexdigest(), digest, name)
        for name, address, expected in CODE:
            pe = pefile.PE(str(GAME / name), fast_load=True)
            data = pe.get_data(address - pe.OPTIONAL_HEADER.ImageBase, len(expected) // 2)
            self.assertEqual(data.hex(), expected, f"{name} {address:#x}")
        for name, literals in LITERALS.items():
            pe = pefile.PE(str(GAME / name), fast_load=True)
            self.assertEqual({address: text_at(pe, address) for address in literals}, literals, name)
        self.assertEqual({name: self.exports[name] for name in EXPORTS}, EXPORTS)
        # The drop tests' speed limit.
        self.assertEqual(struct.unpack("<d", self.exe.get_data(0x6daa08 - self.exe.OPTIONAL_HEADER.ImageBase, 8)),
                         (30.0,))

    def test_all_five_kitchen_doors_save_their_state(self):
        pe = pefile.PE(str(GAME / KITCHEN_MODULE), fast_load=True)
        # Each call of Sprite_Bi_State_Alpo starts this sequence with PUSH 1 for the
        # twelfth argument (save state). The next PUSH 1 is the separate click flag.
        for rva, name in ((0x144b, "R_Cab"), (0x1b3b, "Freezer"), (0x20bb, "Fridge"),
                          (0x262b, "M_Cab"), (0x2a5b, "L_Cab")):
            code = pe.get_data(rva, 42)
            self.assertEqual(code[:30].hex(), "6a01" + "68a83c0110" * 4 + "6a01515151515168")
            self.assertEqual(text_at(pe, struct.unpack_from("<I", code, 30)[0]), name)
            self.assertEqual(code[34:].hex(), "8bceff1578940010")

    def test_vtables_route_the_refrigerator(self):
        base = self.exe.OPTIONAL_HEADER.ImageBase
        table = self.exports["??_7SpriteCabinet@@6BXSound@@@"]
        for offset, expected in CABINET_VTABLE.items():
            target, = struct.unpack("<I", self.exe.get_data(table - base + offset, 4))
            self.assertEqual(target, self.exports[expected], f"+{offset:#x}")
        pe = pefile.PE(str(GAME / KITCHEN_MODULE))
        base = pe.OPTIONAL_HEADER.ImageBase
        imports = {item.address: item.name.decode() for entry in pe.DIRECTORY_ENTRY_IMPORT
                   for item in entry.imports if item.name}
        for vtable, slots in FRIDGE_VTABLES.items():
            for offset, expected in slots.items():
                target, = struct.unpack("<I", pe.get_data(vtable - base + offset, 4))
                thunk = pe.get_data(target - base, 6)
                # An import thunk is JMP [IAT entry].
                found = imports[struct.unpack_from("<I", thunk, 2)[0]] if thunk[:2] == b"\xff\x25" else target
                self.assertEqual(found, expected, f"{vtable:#x}+{offset:#x}")

    def test_slot_arrays_are_the_pages(self):
        pe = pefile.PE(str(GAME / KITCHEN_MODULE), fast_load=True)
        stores = stack_stores(pe.get_data(0x657e, 0x671e - 0x657e))
        lefts, tops, rights, bottoms = ([stores[start + 4 * index] for index in range(9)]
                                        for start in (0x11c, 0xa4, 0x80, 0xc8))
        self.assertEqual(tuple(zip(lefts, tops, rights, bottoms)), SLOT_EDGES)
        self.assertEqual(tuple(stores[0x68 + 4 * row] for row in range(3)), ROW_FRAMES)
        # The constructor call's setup loads 3 for both grid references.
        self.assertEqual(pe.get_data(0x6747, 5), b"\xb8\x03\x00\x00\x00")
        self.assertEqual(COLUMNS, 3)

    def test_freezer_is_a_single_row_and_uses_away_a(self):
        pe = pefile.PE(str(GAME / KITCHEN_MODULE), fast_load=True)
        # InitTempAlpo sets esi to 3. After pushing the allocation size, its slot arrays start at 0x6c,
        # 0xcc, 0x84 and 0xa8. The row offset at 0x20 is ebx, zero.
        self.assertEqual(pe.get_data(0x6406, 5), b"\xbe\x03\x00\x00\x00")
        self.assertEqual(pe.get_data(0x641d, 0x648e - 0x641d).hex(),
                         "b84d00000068b4470000895c2420c744246c43000000c744247082000000c7442474c900000089b424cc000000"
                         "89b424d000000089b424d4000000c784248400000081000000c7842488000000c8000000c784248c0000000b01"
                         "0000898424a8000000898424ac000000898424b0000000")
        self.assertEqual(FREEZER_SLOT_EDGES, ((67, 3, 129, 77), (130, 3, 200, 77), (201, 3, 267, 77)))
        frames = frames_of(self.room, FREEZER)
        area = frames[named_frame(frames, FREEZER, "EntireArea")]
        door = frames_of(self.room, "KITCHEN_FREEZER")
        self.assertEqual(bounds(door[named_frame(door, "KITCHEN_FREEZER", "Freezer_State1")]), bounds(area))
        self.assertEqual(door_regions(bounds(area), freezer=True),
                         ((60, 0, 293, 86), ((1, 0, 42, 86), (252, 0, 293, 86))))
        slots = slot_rects(area, FREEZER_SLOT_EDGES)
        self.assertEqual(slots, [(68, 3, 130, 77), (131, 3, 201, 77), (202, 3, 268, 77)])
        for toy, name in FILMSTRIPS.items():
            away = frames_of(PeFile(GAME / TOYS[toy]), name + "_AWAY")
            self.assertEqual([away_place(away, slot, rect)[0] for slot, rect in enumerate(slots, 9)], [0, 0, 0], toy)

    def test_food_modules(self):
        for toy, name in FILMSTRIPS.items():
            module = PeFile(GAME / TOYS[toy])
            with self.subTest(toy=toy):
                self.assertEqual(string_1002(module).upper(), name)
                away = frames_of(module, name + "_AWAY")
                self.assertEqual((away[0]["name"], len(away)), ("AwayA", 4))
        for toy, (slots, flavor) in FOODS.items():
            module = PeFile(GAME / TOYS[toy])
            pe = pefile.PE(str(GAME / TOYS[toy]), fast_load=True)
            with self.subTest(toy=toy):
                self.assertEqual((pe.get_data(0x16d0, len(HOLD) // 2).hex(), HOLD_MAGIC), (HOLD, (300, 300)))
                self.assertEqual(pe.get_data(0x15ff, len(CONSTRUCTOR) // 2).hex(), CONSTRUCTOR)
                foley = BOWL_FOLEY if "Bowl" in toy else JAR_FOLEY
                self.assertEqual(pe.get_data(0x1450, len(foley) // 2).hex(), foley)
                # InitToyExtraCode gives a new food its flavor, adjective 7: push flavor, push 7.
                self.assertEqual(pe.get_data(0x115d if "Bowl" in toy else 0x115e, 4).hex(), f"6a{flavor:02x}6a07")
                # The pickup and drop slots of the foley routine, as the page's sound groups take them.
                self.assertEqual(slots, {"pickup": range(8, 12), "drop": range(0, 8)} if "Bowl" in toy else
                                 {"pickup": range(6, 10), "drop": range(0, 6)})
                frames = frames_of(module, FILMSTRIPS[toy])
                for _, comment in FOOD_GROUPS:
                    self.assertTrue(filmstrip_group(frames, named_frame(frames, toy, comment)))

    def test_the_kitchens_toys_fall_by_the_default_physics(self):
        import capstone
        decoder = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)
        for toy, (table, dropped, adjectives) in FALLS.items():
            pe = pefile.PE(str(GAME / f"Resource/Toyz/{toy}.toy"))
            base = pe.OPTIONAL_HEADER.ImageBase
            imports = {item.address: item.name.decode() for entry in pe.DIRECTORY_ENTRY_IMPORT
                       for item in entry.imports if item.name}

            def imported(offset):
                # The slot holds an import thunk, JMP [IAT entry].
                target, = struct.unpack("<I", pe.get_data(table + offset, 4))
                return imports[struct.unpack("<2xI", pe.get_data(target - base, 6))[0]]

            with self.subTest(toy=toy):
                self.assertEqual([imported(offset) for offset in (0x254, 0x398, 0x39c, 0x3a0)],
                                 [dropped, "?DoPhysics@AlpoSprite@@UAEXXZ", "?DoDefaultPhysics@AlpoSprite@@UAEX_N@Z",
                                  "?Do2DPhysics@AlpoSprite@@UAEXXZ"])
                self.assertEqual({rva: pe.get_data(rva, len(code) // 2).hex() for rva, code in adjectives.items()},
                                 adjectives)
                # The module sets no gravity, adjective 21: InitToyExtraCode pushes the adjective last before each call
                # of SetAdjValue, slot +0x23c.
                pushed, given = None, []
                for instruction in decoder.disasm(pe.get_data(0x1120, 0x150), 0x1120):
                    if instruction.mnemonic == "push":
                        pushed = instruction.op_str
                    elif instruction.mnemonic == "call" and "+ 0x23c]" in instruction.op_str:
                        given.append(pushed)
                self.assertEqual(given, ["2", "6", "7", "8", "9", "0xa", "ecx", "0x13", "0x14", "0x1a", "0xe"]
                                 if toy == "Spoon" else
                                 ["2", "6", "7", "8", "9", "0xa", "ecx", "0xc", "0x13", "0x14", "0x1a", "0xe"]
                                 if toy == "Milk Bottle" else
                                 ["2", "6", "7", "8", "9", "0xa", "ecx", "0xc", "0xd", "0x1a", "0x21"])
        # AlpoSprite's constructor gives every sprite the gravity 50, in the adjectives at 0x4348.
        self.assertEqual(self.exports["?DoDefaultPhysics@AlpoSprite@@UAEX_N@Z"], 0x644b0c)
        base = self.exe.OPTIONAL_HEADER.ImageBase
        self.assertEqual(self.exe.get_data(0x63f94d - base, 25).hex(),
                         "b815000000c1e0028b8d24ffffffc784014843000032000000")
        # RunClicks gives the toy the hand's move as its velocity through slot +0x374, SetVelocity.
        self.assertEqual(self.exe.get_data(0x640873 - base, 6).hex(), "ff9074030000")
        # A food's floor contact, foley type 4, goes on to AlpoSprite::PlayFoleySound. The bottle and the Spoon ask for
        # the ground's contact sound first, for which no material of the Kitchen's floor has a recording.
        for toy in FOODS:
            pe = pefile.PE(str(GAME / TOYS[toy]))
            imports = {item.address - pe.OPTIONAL_HEADER.ImageBase: item.name for entry in pe.DIRECTORY_ENTRY_IMPORT
                       for item in entry.imports if item.name}
            self.assertEqual(imports[0x3028], b"?PlayFoleySound@AlpoSprite@@UAEXW4EFoleySound@@W4EFlavor@@@Z", toy)
        self.assertEqual((list(room_grounds(GAME, "Kitchen")), list(room_grounds(GAME, "Back Yard"))), ([], ["sandy"]))


@unittest.skipUnless(os.environ.get("BABYZ_GAME_DIR"), "Set BABYZ_GAME_DIR to rebuilt Babyz files or an installation.")
class RebuiltFridgeTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.room = PeFile(GAME / KITCHEN_MODULE)

    def test_first_contents_stand_on_the_shelves(self):
        frames = frames_of(self.room, CABINET)
        area = frames[named_frame(frames, CABINET, "EntireArea")]
        door = frames_of(self.room, DOOR)
        self.assertEqual(bounds(area), (0, 85, 298, 448))
        self.assertEqual(door_regions(bounds(door[named_frame(door, DOOR, "Fridge_State1")])),
                         ((75, 85, 298, 448), ((0, 85, 42, 448), (256, 85, 298, 448))))
        slots = slot_rects(area)
        drawn = {}
        for slot, toy in FIRST_CONTENTS:
            away = frames_of(PeFile(GAME / TOYS[toy]), FILMSTRIPS[toy] + "_AWAY")
            index, dx, dy = away_place(away, slot, slots[slot])
            left, top, right, bottom = bounds(away[index])
            drawn[toy] = (index, (left + dx, top + dy, right + dx, bottom + dy))
        self.assertEqual(drawn, STORED)
        # The saved slots and their food flavors must also restore the same page state as a first visit.
        with TemporaryDirectory() as folder:
            keys = write_room_keys(Path(folder))
            cabinets = saved_keys(Path(folder))["containers"]
            data = (keys / "C Kitchen_Fridge_Cabinet.flm's Sprites.lkv").read_bytes()
            freezer = (keys / "C Kitchen_Freezer_Cabinet.flm's Sprites.lkv").read_bytes()
        self.assertEqual(cabinets["Kitchen_Freezer_Cabinet.flm"], [None] * 3)
        self.assertEqual(saved_foods(None, data, freezer), saved_foods(None, None))
        saved = cabinets["Kitchen_Fridge_Cabinet.flm"]
        self.assertEqual({slot: record["name"] for slot, record in enumerate(saved) if record}, dict(FIRST_CONTENTS))
        flavors = {saved[slot]["name"]: struct.unpack_from("<i", data, 736 * slot + 0x220 + 4 * 7)[0]
                   for slot, toy in FIRST_CONTENTS if toy in FOODS}
        self.assertEqual(flavors, {toy: flavor for toy, (_, flavor) in FOODS.items() if toy in flavors})
        self.assertEqual(len(flavors), 3)

    def test_sound_lists_name_the_door_and_food_recordings(self):
        def names(module, list_name):
            entry = next(r for r in module.resources if (r.kind, r.name) == ("TXT", list_name))
            waves = {r.name for r in module.resources if r.kind == "WAV"}
            rows = [Path(row.strip().replace("\\", "/")).stem.upper() for row in sound_paths(module, entry)[1]]
            self.assertTrue(set(rows) <= waves, list_name)
            return rows

        door = names(self.room, "SOUNDS_AREA_KITCHEN_FRIDGE")
        self.assertEqual({action: [door[slot] for slot in slots] for action, slots in DOOR_SOUNDS.items()}, {
            "open": ["ENV_FRIDGEOPEN00", "ENV_FRIDGEOPEN01", "ENV_FRIDGEOPEN08", "ENV_FRIDGEOPEN08"],
            "close": ["ENV_FRIDGECLOSE00", "ENV_FRIDGECLOSE02", "ENV_FRIDGECLOSE13"]})
        for toy, (slots, _) in FOODS.items():
            rows = names(PeFile(GAME / TOYS[toy]), "SOUNDS_" + FILMSTRIPS[toy])
            prefix = {"Veggies Food Bowl": "FOODBOWL3", "Banana Food Jar": "JAR1", "Carrot Food Jar": "JAR2",
                      "Peas Food Jar": "JAR3", "Bowl of Meat With Gravy": "FOODBOWL2",
                      "Oatmeal Food Bowl": "FOODBOWL1"}[toy]
            with self.subTest(toy=toy):
                self.assertEqual([rows[slot] for slot in slots["pickup"]],
                                 [f"{prefix}PICK{number}" for number in range(1, 5)])
                self.assertEqual([rows[slot] for slot in slots["drop"]],
                                 [f"{prefix}DROP{number}" for number in range(1, len(slots["drop"]) + 1)])

    def test_page_parts_from_the_installation(self):
        width, height, _, colors = indexed_bitmap(self.room.get("BMP", "KITCHEN"))
        layers = kitchen_layers(GAME, self.room, colors, width, height, True)
        cabinet = next(layer for layer in layers if layer["name"] == CABINET)
        language = next(r.language for r in self.room.resources if (r.kind, r.name) == ("BMP", "KITCHEN"))
        freezer = next(layer for layer in layers if layer["name"] == FREEZER)
        walls = [next(layer for layer in layers if layer["name"] == f"KITCHEN_{letter}_CABINET") for letter in "LM"]
        toys = ("Medicine Bottle", "Sponge", "Rag", "Cracker Box", "Cookie Jar", "Spoon")
        parts = fridge_view(GAME, self.room, colors, width, height, language, cabinet, freezer,
                            walls=walls, caseable=toys, visitors=storage_strips(GAME, cabinet=True))
        self.assertIn('data-left-container="305,217,431,380" data-left-opening="305,217,431,380" '
                      'data-left-closing="305,217,323,380;413,217,431,380" data-left-slots="345,243,415,345" '
                      'data-left-first="medicine-bottle"', parts["images"])
        self.assertIn('data-middle-container="431,214,679,375" data-middle-opening="431,214,679,375" '
                      'data-middle-closing="431,214,466,375;644,214,679,375" data-middle-slots="551,269,653,339" '
                      'data-middle-first="sponge"', parts["images"])
        self.assertEqual(parts["slots"][12:], [(345, 243, 415, 345), (551, 269, 653, 339)])
        models = dict(re.findall(r'data-caseable="([\w-]+)" data-places="([^"]+)"', parts["images"]))
        self.assertEqual(set(models), {"medicine-bottle", "sponge", "rag", "cracker-box", "cookie-jar", "spoon"})
        self.assertEqual([json.loads(models[name])[12][0] for name in ("medicine-bottle", "sponge", "cracker-box")],
                         [0, 2, 1])
        visitors = dict(re.findall(r'data-shelf-kind="([\w-]+)" data-places="([^"]+)"', parts["images"]))
        self.assertTrue(visitors.keys().isdisjoint(models))
        self.assertTrue(visitors.keys().isdisjoint({"block", "big-teddy-bear", "medicine-dropper", "milk-bottle"}))
        self.assertEqual({kind for kind in visitors if kind.startswith("record-")},
                         {"record-player", *(f"record-{i}" for i in range(len(COLORS)))})
        self.assertEqual([index for index, _, _ in json.loads(visitors["record-player"])],
                         [1] * 3 + [2] * 6 + [0] * 3 + [2] * 2)
        for name, kind, strip in (("Record Player", "record-player", "RECORD_PLAYER_X1"),
                                  ("Record", "record-0", COLORS[0]), ("Record", "record-3", COLORS[3].upper()),
                                  ("Beach Ball", "beach-ball", "BALL_B2"), ("Alphabet Book", "alphabet-book", "PICBOOK_X1"),
                                  ("Cuckoo Clock", "cuckoo-clock", "CLOC_C1"), ("Tulip Seeds", "tulip-seed", "SEED_T1")):
            frames = frames_of(PeFile(GAME / "Resource/Toyz" / f"{name}.toy"), strip + "_AWAY")
            expected = [list(away_place(frames, index, slot)) for index, slot in enumerate(parts["slots"])]
            self.assertEqual(json.loads(visitors[kind]), expected, name)
        self.assertIn('data-freezer-container="1,0,293,86" data-freezer-opening="60,0,293,86" '
                      'data-freezer-closing="1,0,42,86;252,0,293,86" '
                      'data-freezer-slots="68,3,130,77;131,3,201,77;202,3,268,77"', parts["images"])
        self.assertEqual(parts["images"].count('data-away-frame="0" display="none"'), len(FIRST_CONTENTS))
        self.assertIn('data-container="0,85,298,448" data-opening="75,85,298,448" '
                      'data-closing="0,85,42,448;256,85,298,448" data-slots="76,105,136,177;137,105,206,176;',
                      parts["images"])
        places = dict(re.findall(r'<g data-stored="([\w-]+)" data-slot="\d" (?:data-food="[\w-]+" )?'
                                 r'data-places="[^"]+" transform="([^"]+)"',
                                 parts["images"]))
        milk_place = "translate(99 144)" if _PETZ_MILK_AWAY else "translate(-191 -134)"
        self.assertEqual(places, {"milk-bottle": milk_place, "veggies-food-bowl": "translate(108 59)",
                                  "banana-food-jar": "translate(45 87)", "carrot-food-jar": "translate(111 85)"})
        self.assertEqual(re.findall(r'<g id="([\w-]+)" role="img" aria-label="[^"]+" data-hold-magic="300,300" '
                                    r'data-flavor="(\d)"', parts["foods"]),
                         [("veggies-food-bowl", "2"), ("banana-food-jar", "0"), ("carrot-food-jar", "0")])
        sounds = parts["sounds"]
        self.assertEqual((sounds["door"]["open"], sounds["door"]["close"]), ([0, 1, 2, 2], [3, 4, 5]))
        self.assertEqual({food: (len(bank["pickup"]), len(bank["drop"])) for food, bank in sounds["foods"].items()},
                         {"veggies-food-bowl": (4, 8), "banana-food-jar": (4, 6), "carrot-food-jar": (4, 6)})


if __name__ == "__main__":
    unittest.main()
