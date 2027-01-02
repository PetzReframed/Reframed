"""Compare the Kitchen with rebuilt stock data, generated room records and the original program (babyz/kitchen.md)."""

from hashlib import sha256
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
from server.petz.textures import indexed_bitmap
from tests.babyz.room_fixture import attic_names
from tests.babyz.test_kitchen_magnets import magnet
from tests.babyz.test_kitchen_scene import check_treat_models
from tests.babyz.test_room_inventory import saved
from tools.babyz.butterflies import KITCHEN_WINDOWS
from tools.babyz.kitchen_browser import write_kitchen_page
from tools.babyz.kitchen_feeding import stain_view
from tools.babyz.kitchen_fridge import (COMPRESSOR_SOUNDS, MICROWAVE_SOUNDS, bounds, frames_of, microwave_view,
                                        steam_view)
from tools.babyz.kitchen_preview import (KITCHEN_MODULE, MAGNET_FILMSTRIPS, MAGNETS, first_fill_points, high_chair_layer,
                                         kitchen_layers, write_preview)
from tools.babyz.nursery_browser import sound_bank, window_audio
from tools.babyz.room_inventory import alpo_records, sound_paths
from tools.petz.assets.kinds.surface_maps import decode as decode_surface_map

GAME = Path(os.environ.get("BABYZ_GAME_DIR", ""))
EXE = "Babyz.exe"
MAGNET = "Resource/Toyz/Kitchen Magnet.toy"
FINGERPRINTS = {
    EXE: "0635926f62be3d7acb9294ff681b71c6f7e9a1d3a5a0b3c288845b564a8e8690",
    KITCHEN_MODULE: "6a36bfa5ea50655e94af899f1d61ff4c19157823b66e04264f5f52396463ee5c",
    "Resource/Toyz/Cracker Box.toy": "f22d9414b3b4a80569ba10c1bf02c8b6f022456960400ad2b467c91b42adedc4",
    "Resource/Toyz/Yellow Flowers Plant.toy": "8722218643869631641fcefd5323f5051dc414706c1365e36a3ea279bd82c013",
    MAGNET: "b049211d2ee77b4ea9599a0e1856954a30768e17c624d2fa374a6dd376c2d47f",
    "Resource/Toyz/High Chair.toy": "223b0504064d7243c09c569a32bd69d8a9024d0118f3cbe4561e5206d7fa1533",
}
CODE = (
    # ToySprite starts without an Away filmstrip at +0x4524. The snack classes leave it empty.
    (EXE, 0x678f2c, "8b4dd8c7812445000000000000"),
    # The right cabinet, freezer, refrigerator, middle and left cabinet doors' Draw routines return at once.
    *((KITCHEN_MODULE, address, "c21000") for address in (0x10001500, 0x10001c00, 0x10002180, 0x100026e0, 0x10002b10)),
    # Area_Right_Cabinet::RunClicks plays the door's foley type 1 as it shuts and type 0 as it opens (slot +0x384).
    (KITCHEN_MODULE, 0x1000175f, "8b066aff6a018bceff9084030000"),
    (KITCHEN_MODULE, 0x1000183e, "8b066aff6a008bceff9084030000"),
    # InitTempAlpo initializes the right cabinet door with Kitchen_R_Cab.flm and the cabinet sound list, and binds it to
    # the list.
    (KITCHEN_MODULE, 0x10006218, "68003a0110684c3901105168e8030000ffd78b8d700a000083c40450ff96c80300008b8d700a0000"
                                 "68003a0110ff15d4940010"),
    (KITCHEN_MODULE, 0x10013a00, "5c4172745c537072697465735c417265615c4b69746368656e5c536f756e64735f417265615f4b6974"
                                 "6368656e5f436162696e65742e74787400"),
    # The Kitchen and its microwave install the Host tables below. On each active frame Host::RunAlways
    # calls slot +4 of each sprite's Host at +0x3b50 before stepping back to the previous entry.
    (KITCHEN_MODULE, 0x100043d5, "c706f0b50010"), (KITCHEN_MODULE, 0x10002fa4, "c786503b000074b10010"),
    (EXE, 0x5e39bc, "8b049105503b00008945ec8b4dec8b118b4decff5204ebbb"),
    # Kitchen_Microwave's constructor shuts the door: ebx is 0.
    (KITCHEN_MODULE, 0x10002ede, "33db"), (KITCHEN_MODULE, 0x10002fc6, "889e38470000"),
    # Init gives the depth offset -50,000, then jumps to MWave_Entire and takes its bounds as the draw rectangle.
    (KITCHEN_MODULE, 0x100033d0, "c786f8430000b03cffff"),
    (KITCHEN_MODULE, 0x10003482, "8d842434010000687836011050ffd58bbeb44400008b1dc494001083c4088d8c2434010000518bcfffd3"
                                 "6685c07c158d9424340100008bcf52ffd3508bcfff15c09400108bbeb44400008d842434010000508bcf"
                                 "ffd38d4c242450518bcfff15bc9400108b10895424108b4804894c24148bce8b5008895424188b168b40"
                                 "0c8944241c8d44241050ff523c"),
    (KITCHEN_MODULE, 0x10013678, "4d576176655f456e7469726500"),
    # Draw tests the open door first, then state 0: MWave_Closed goes 0x25 right and 8 down from the rectangle.
    (KITCHEN_MODULE, 0x10003b17, "8a863847000084c0"),
    (KITCHEN_MODULE, 0x10003b90, "8b861045000083e800742a"),
    (KITCHEN_MODULE, 0x10003bcf, "8b44242483c4048b088b50088b78048b400c83c00883c70883c125894424148b442428897c240c8b7c"
                                 "242483c225894c2408895424108b54241c508d4c240c5751528bcee838faffff6a008d44240c68fd00"
                                 "00008d4c241050515768dc3601108b8eb4440000ff15c49400108b8eb444000050ff15e0940010"),
    (KITCHEN_MODULE, 0x100136dc, "4d576176655f436c6f73656400"),
    # InitTempAlpo zeroes ebx, then passes -1, 0, 1 and 2 to the freezer, refrigerator, left and middle cabinets'
    # initialize_container through slot +0x3f4.
    (KITCHEN_MODULE, 0x100055dd, "33db"),
    (KITCHEN_MODULE, 0x1000654d, "6aff50"), (KITCHEN_MODULE, 0x100067da, "5350"),
    (KITCHEN_MODULE, 0x100068e1, "6a0150"), (KITCHEN_MODULE, 0x100069e9, "6a0250"),
    *((KITCHEN_MODULE, address, "ff96f4030000") for address in (0x10006569, 0x100067f5, 0x100068fd, 0x10006a05)),
    # DownloadArea::RunUpdate calls Area, then Host updates the sprites before the Kitchen checks the counter.
    (EXE, 0x689cde, "e8efc6ffff"), (EXE, 0x6863de, "e802d6f5ff"),
    (EXE, 0x5e3a70, "8b45fc8b0c8281c1503b0000894dec8b55ec8b028b4decff5008ebba"),
    # The compressor starts idle with the two counters at zero. RunUpdate checks it every 14 updates.
    (KITCHEN_MODULE, 0x1000434e, "33db"),
    (KITCHEN_MODULE, 0x10004474, "889e880a0000899e8c0a0000899e900a0000"),
    (KITCHEN_MODULE, 0x10004555, "8b817c060000b90e00000099f7f985d20f85ca010000"),
    # GetState 1 on either cold door changes the threshold from 2 to 25 and the strict wait from 2520 to 350.
    (KITCHEN_MODULE, 0x1000465d, "8b8d540a00005385c9740d8b11ff92d403000083f80174178b8d500a000085c974118b01ff90d4030000"
                                 "83f8017504b301eb0232db"),
    (KITCHEN_MODULE, 0x100046a9, "83e01783c0023bd07d2f8b8d900a0000f6db1bdb81e386f7ffff81c3d809000003d98b0d68940010"
                                 "8b11399a7c0600007e07"),
    # Play slot 259 at -40, remember the start, then loop 260 once start + 35 passes.
    (KITCHEN_MODULE, 0x100046f4, "6a006ad86a648b086a0068030100008b917c06000083c22389958c0a0000"),
    (KITCHEN_MODULE, 0x10004729, "8995900a0000ff9030010000"),
    (KITCHEN_MODULE, 0x100045c7, "3b817c0600007d3b83f8ff74368b55006a006ad86a646a018d44241c6804010000508bcdc7858c0a0000"
                                 "ffffffffff9230010000"),
    # A draw of at least 95 from start + 140 plays 261 and stops the loop through its saved handle.
    (KITCHEN_MODULE, 0x1000458a, "83fa5f7c1fa1689400108b95900a000081c28c0000008b0839917c0600007c0433c0eb05"),
    (KITCHEN_MODULE, 0x1000461b, "6a006ad86a646a008d44241c6805010000508bcdff9230010000"),
    (KITCHEN_MODULE, 0x1000463d, "ff15ec94001084c00f84ea000000568d8dc4070000ff15e8940010"),
    # InitTempAlpo links the water to RFaucet and LFaucet and passes the four transition names. If either
    # faucet was left on the Kitchen starts the flow loop on entry.
    (KITCHEN_MODULE, 0x100060fe, "68bc39011068a83c0110538d4c242c6a018d54242c8b85640a0000518b8d680a0000526a0168ac390110"
                                 "68a039011068a83c01106894390110536a0150515353688c390110"),
    (KITCHEN_MODULE, 0x10005f75, "b801000000eb0233c03ac38885a80a0000743a8b450053536a646a018d4c24786807010000518bcdff9030010000"),
    # The branch at 0x10004565 skips the compressor and goes directly to the water and faucet checks.
    (KITCHEN_MODULE, 0x10004735, "8b857c0a000085c00f84e40100008a85a80a00008b8d680a0000"),
    # The Kitchen plays slot 262 and schedules the loop, slot 263, once now + 2 has passed.
    (KITCHEN_MODULE, 0x100048a8, "68060100008b917c06000083c2028995ac0a0000"),
    (KITCHEN_MODULE, 0x10004794, "8b85ac0a00008b113b827c0600007d3b83f8ff7436"),
    (KITCHEN_MODULE, 0x100047b8, "6807010000518bcdff9030010000"),
    # Turning both off plays one of slots 264 and 265, then one of 266 and 267 at now + 13.
    (KITCHEN_MODULE, 0x10004805, "0508010000"), (KITCHEN_MODULE, 0x1000484a, "8b917c06000083c20d8995b00a0000"),
    (KITCHEN_MODULE, 0x100048ec, "8b8db00a00008b023b887c060000752b"), (KITCHEN_MODULE, 0x10004914, "050a010000"),
    # Sprite_Bi_State_Alpo::RunUpdate tests both linked props' states and calls switch_state.
    (EXE, 0x659991, "8b95f0feffff8b824c0a000083b8104500000174248b8df0feffff83b9500a000000742c8b95f0feffff8b82500a0000"
                    "83b810450000017517c785fcfeffff01000000"),
    (EXE, 0x659a5c, "8b8df0feffff81e9503b0000e87be9ffff"),
    # Sprite_Bi_State_Alpo::Draw draws only in state 1 or during a transition.
    (EXE, 0x659b41, "83b8104500000174278b4dfc33d28a910c45000085d274308b45fc83b89c45000000750c8b4dfc83b9a04500"
                    "000074188b5514528b4510508b4d0c518b5508528b4dfce8b9fdfeff8be55dc21000"),
    # Sprite_Window::Draw shows "%s_State%d" with 0 in state 0, at the rectangle Draw is given.
    (EXE, 0x67820a, "83b81045000001751d8b4d14518b5510528b450c508b4d08518b8df8feffffe81417fdffeb726a008b95f8feffff"
                    "81c2144500005268989d7a008d85fcfeffff50ff15e0836c0083c4108d8dfcfeffff518b95f8feffff8b8ab44400"
                    "00e8072ee3ff668945fc0fbf45fc83f8ff74296a0068fd0000008b4d08518b550c528b451050668b4dfc518b95f8"
                    "feffff8b8ab4440000e8e739e3ff"),
    # SpriteCabinet::Draw and SpriteCloset::Draw show CabClosed while the door's GetState is 0.
    (EXE, 0x65cd76, "83b880450000000f848f0000008b8d54ffffff8b89804500008b9554ffffff8b82804500008b10ff92d4030000"
                    "85c0756b8b450c8b08894df08b50048955f48b4808894df88b500c8955fca158487c0005d805000089458c8b4d8c"
                    "518d4df0e8f609e2ff8b9554ffffff8b82b44400008945886a0068fd0000008d4df0518d55f0528b451050684464"
                    "7a008b4d88e86ae2e4ff508b4d88e877eee4ff"),
    (EXE, 0x662645, "83b880450000000f849e0000008b8df0feffff8b89804500008b95f0feffff8b82804500008b10ff92d4030000"
                    "85c0757a8b450c8b08894df08b50048955f48b4808894df88b500c8955fca158487c0005d8050000898558ffffff"
                    "8b8d58ffffff518d4df0e821b1e1ff8b95f0feffff8b82b4440000898554ffffff6a0068fd0000008d4df0518d55"
                    "f0528b45105068ac6b7a008b8d54ffffffe88f89e4ff508b8d54ffffffe89995e4ff"),
    # SpriteContainer::initialize_container gives -50,000, jumps to EntireArea and takes its bounds.
    (EXE, 0x664ad5, "c780f8430000b03cffff"),
    (EXE, 0x664c51, "687c6f7a008b8d90faffffe81264e4ff0fbfc085c07c1c687c6f7a008b8d90faffffe8fb63e4ff508b8d90faffffe8"
                    "d667e4ff8d8d94faffff518b958cfaffff8b8ab444000083c1088b858cfaffff8b90b44400008b4208ff500c8b08"
                    "894de48b50048955e88b4808894dec8b500c8955f08d45e4508b8d8cfaffff8b118b8d8cfaffffff523c"),
    # Sprite_Bi_State_Alpo::Init gives -50,000 and ToySprite::InitToy gives 0.
    (EXE, 0x658c06, "c781f8430000b03cffff"), (EXE, 0x679118, "c780f843000000000000"),
    # DrawFilmstripImage copies the destination rectangle and narrows it to the frame's width.
    (EXE, 0x4abd77, "8b45108b08894dd48b50048955d88b4808894ddc8b500c8955e0c745f000000000c745f4000000008b45bc8b4ddc"
                    "2b4dd43bc17d118b55dc2b55d42b55bc8b45dc2bc28945dc"),
    # ToySprite::RemInHostExtraCode picks RestingA for an unheld toy.
    (EXE, 0x67a2fc, "c745ec64a57a00"),
    # Host::save_contained_sprites saves type 33's stuck byte, letter and draw point in AlpoInfo after the
    # common fields. Its record begins at ebp - 0x440.
    (EXE, 0x5e59cf, "83bd00f8ffff217405"),
    (EXE, 0x5e59f5, "8a8838450000898d80feffff"),
    (EXE, 0x5e5a0d, "8b913c450000899584feffff"),
    (EXE, 0x5e5a40, "ff52408b088b5004894de88955ec8b45e8898588feffff8b4dec898d8cfeffff"),
    # Host::load_contained_sprites tests +0x2bc for type 33, restores the flag and letter from +0x2c0/+0x2c4
    # and calls initialize with the letter. Only a stuck letter calls SetPhysical(false), pushes Stuck and calls
    # SetDrawPoint with +0x2c8/+0x2cc. RunAlways sets that point again as the three updates expire.
    (EXE, 0x5e4f20, "8b88bc020000898d48feffff83bd48feffff1d0f84a001000083bd48feffff217405"),
    (EXE, 0x5e4f99, "83b8c0020000000f95c18b55d0888a384500008b45d08b4dcc8b91c402000089903c450000"),
    (EXE, 0x5e4fcd, "8b91c40200008995c4feffff6a008d85c4feffff508b4dd08b118b4dd0ff92f0030000"),
    (EXE, 0x5e500c, "8a883845000085c90f84a80000006a008b55d08b028b4dd0ff9000020000"),
    (EXE, 0x5e5052, "6884aa79008b8d8cfeffffe81160ecff508b8d8cfeffffe82962ecff"),
    (EXE, 0x5e5071, "8b91c80200008955d88b45cc8b88cc020000894ddc8b55dc528b45d8508d8dbcfeffff518b55d08b028b4dd0ff5044"
                    "8b4dd0c7812845000003000000"),
    (EXE, 0x632818, "83bad809000000752a8b45c08b88e4090000518b90e0090000528d45e4508b4dc081e9503b00008b55c08b82b0c4"
                    "ffffff5044"),
    # Sprite_Kitchen_Magnet::InitToyResources switches on the letter type through the table at 0x632d28.
    (EXE, 0x632a4a, "8b85d4fdffff8b883c450000898dccfdffff83bdccfdffff040f87d60000008b95ccfdffffff2495282d6300"),
    # RunClicks moves the freezer's four edges by 70, -40, 15, -15 and the refrigerator's by 90, -50, 15, -80.
    (KITCHEN_MODULE, 0x10001c53, "8babe80b000083c54689abe80b00008bbbf00b000083c7d889bbf00b00008b93ec0b000083c20f"
                                 "bfb60300008993ec0b00008b8bf40b000083c1f1898bf40b0000"),
    (KITCHEN_MODULE, 0x100021d3, "8babe80b000083c55a89abe80b00008bbbf00b000083c7ce89bbf00b00008b93ec0b000083c20f"
                                 "bfb60300008993ec0b00008b8bf40b000083c1b0898bf40b0000"),
    # The constructor clears GetBaskable, so a letter cannot go onto the tray.
    (MAGNET, 0x1000113e, "33db"), (MAGNET, 0x100011d5, "889ecc3d0000"), (EXE, 0x40e58a, "8a80cc3d0000"),
    # InitToyExtraCode sets flavor 8, size 20 and draws friction 70 to 74 and elasticity 45 to 55.
    (MAGNET, 0x100014ff, "6a086a078bceff923c0200008b066a146a088bceff903c020000"),
    (MAGNET, 0x10001540, "c1f80299b905000000f7f98bce83c246526a0aff933c020000"),
    (MAGNET, 0x100015b4, "c1f80299b90b000000f7f983c22d526a1a8bceff933c020000"),
    # GetHoldMagic gives (300, 300). RunClicksGrabbed clears +0x4538 and calls SetPhysical(true).
    (EXE, 0x598b99, "c745f82c010000c745fc2c010000"),
    (MAGNET, 0x1000188a, "ff15b03000108a863845000084c074138b066a018bcec6863845000000ff9000020000"),
    (MAGNET, 0x100018e4, "bb2c840010"),
    # RunClicksDropped takes GetDrawPoint, asks the freezer then the fridge for state != 1 and tests the insets
    # at +0x4738 with the left and top included. Both successes disable physics and push Stuck.
    (MAGNET, 0x10001af2, "53ff15b43000108b168d442410508bceff52408b388b68048b864045000085c00f84dd0000008b80500a0000"
                         "85c00f84cf0000008b108bc8ff92d403000083f8010f84bc0000008b86404500008b80500a00000538470000"
                         "3b380f8ca30000003b78080f8d9a0000003b68040f8c910000003b680c0f8d88000000"),
    (MAGNET, 0x10001bf5, "8b864045000085c00f84e10000008b88540a000085c90f84d30000008b01ff90d403000083f8010f84c200"
                         "00008b8e404500008b81540a00008b883847000005384700003bf90f8ca30000003b78080f8d9a0000003b68"
                         "040f8c910000003b680c0f8d88000000"),
    *((MAGNET, address, "8b166a008bcec6863845000001ff92000200008bbeb44400008b2d643000106838840010")
      for address in (0x10001b6d, 0x10001c5c)),
    (MAGNET, 0x10001d25, "bd18830010"), (MAGNET, 0x10001d58, "bf0c830010"),
    # RunAlways tests GetState against 1 for SetGrabable and clears the stuck bit on the third miss.
    (MAGNET, 0x100012f6, "8b118b1fff92d403000083f8018bcf0f95c050ff9398020000"),
    (MAGNET, 0x10001420, "8b8edc090000418bc1898edc09000083f8020f8ee1feffff8b076a018bcfc6873845000000ff9000020000"),
    # on_drop_onto_fridge marks the magnet stuck, calls SetPhysical(false) through slot +0x200 and pushes Stuck.
    (EXE, 0x632feb, "c68038450000016a008b4dec8b118b4decff92000200008b45ec8b88b4440000894dfc68d8187a008b4dfce85880"
                    "e7ff0fbfd085d27c186a0068d8187a008b4dfce84280e7ff508b4dfce85d82e7ff"),
    # Draw: a stuck magnet asks the door under its draw point, the refrigerator door (Area field 0xa54) when the
    # point lies in its rectangle and the freezer door (0xa50) otherwise, and draws unless GetState is 1.
    (EXE, 0x633422, "8b55dc33c08a823845000085c00f84e60000008b4ddc8b91404500008b8a540a00008b45dc8b90404500008b82"
                    "540a00008b10ff52388b08894dec8b50048955f08b4808894df48b500c8955f88d45e4508b4ddc8b118b4ddcff52"
                    "408945e08b45e08b083b4dec7c298b55e08b023b45f47d1f8b4de08b51043b55f07c148b45e08b48043b4df87d09"
                    "c745d801000000eb07c745d8000000008b55d881e2ff00000085d274148b45dc8b88404500008b91540a00008955"
                    "fceb128b45dc8b88404500008b91500a00008955fc8b45fc8b108b4dfcff92d403000083f80174188b4514508b4d"
                    "10518b550c528b4508508b4ddce829640100eb188b4d14518b5510528b450c508b4d08518b4ddce80f6401008be5"
                    "5dc21000"),
    # init stores the reversed byte 0x45b0 that IsReversed returns. InitToyResources picks the _Rev filmstrip when it is
    # set, makes RestingA the current frame, then loads the tray filmstrip.
    (EXE, 0x62baba, "558bec51894dfc8b45fc8b4d088a118890b04500008be55dc20400"),
    (EXE, 0x560480, "558bec51894dfc8b45fc8a80b04500008be55dc3"),
    (EXE, 0x62bef2, "8b85ccfdffff33c98a88b045000085c9740cc785c4fdffffb4047a00eb0ac785c4fdffffc4047a00"),
    (EXE, 0x62bfcb, "68d0047a008b8dccfdffff8b89b4440000e892f0e7ff668985d8fdffff8b95ccfdffff8b82b44400008985dcfdff"
                    "ff8b8ddcfdffff668b95d8fdffff6689511e"),
    (EXE, 0x62c017, "68f0047a00"),
    # The chair's Draw calls DrawExtraHackedStacked through slot +0x88 when it drew no baby that it holds.
    (EXE, 0x62e53e, "8b45e025ff00000085c075128b4d10518b55a88b028b4da8ff9088000000"),
    # DrawExtraHackedStacked: the chair must show RestingA, and the tray's filmstrip must be done. The tray goes 0x2f
    # below the chair's rectangle, 7 further right for a reversed chair, in its RestingA frame.
    (EXE, 0x62e65e, "8d8d00ffffff518b9594feffff8b8ab4440000e8fdc9e7ff0fbff068e0057a008b8594feffff8b88b4440000e8e4c9"
                    "e7ff0fbfc83bf10f85da0300008b9594feffff8b825c4500008b4818898da0feffff8b95a0feffff8b85a0feffff"
                    "8b8a9000000033d23b88980000000f9ec281e2ff00000085d20f849a0300008b8594feffff8b108b8d94feffffff"
                    "52388b08898df0feffff8b50048995f4feffff8b4808898df8feffff8b500c8995fcfeffff8b8594feffff33c98a"
                    "88b045000085c9743e8b95f0feffff83c2078995f0feffff8b85f4feffff83c02f8985f4feffff8b8df8feffff83"
                    "c107898df8feffff8b95fcfeffff83c22f8995fcfeffffeb368b85f0feffff8985f0feffff8b8df4feffff83c12f"
                    "898df4feffff8b95f8feffff8995f8feffff8b85fcfeffff83c02f8985fcfeffff"),
    (EXE, 0x62e8a2, "680c067a008b8594feffff8b885c450000e8bbc7e7ff"),
    # Filmstrip::GetDone and Stack::IsStackEmpty: a filmstrip is done while the stack at its 0x18 is empty, which is
    # 0x90 of the stack not above its 0x98. DrawExtraHackedStacked compares the same fields of the tray's filmstrip.
    (EXE, 0x426250, "558bec83ec08894df88b45f88b4818894dfc8b55fc8b45fc8b8a9000000033d23b88980000000f9ec28ac28be55dc3"),
    (EXE, 0x425d50, "558bec51894dfc8b45fc8b4dfc8b909000000033c03b91980000000f9ec08be55dc3"),
    # SpriteCabinet::initialize_container hands its number to load_contained_sprites (slot +0x3f8). Without a saved
    # record, that calls initfill_contained_sprites (slot +0x3fc), which dispatches on 0, 1 and 2.
    (EXE, 0x65be2b, "8b5510528b45fc8b108b4dfcff92f8030000"),
    # The occupied slot supplies its own AlpoInfo, not the other copy of the toy in Limbo.
    # FillAlpoInfo reads 39 adjectives from +0x220. MoveAlpoToHost and on_add_to_cabinet follow.
    (EXE, 0x65c309, "69c0e00200008b8df8fdffff03c8e8fe69f8ff"),
    (EXE, 0x5e2d6e, "837dfc277d228b55fc8b45f48b8c9020020000518b55fc528b45088b108b4d08ff923c020000ebcf"),
    (EXE, 0x65c3e1, "e8af78f9ff8b8df0fdffffe8b6d10100"),
    (EXE, 0x65c40a, "ff92fc030000"),
    (EXE, 0x65c45c, "8b45088945e0837de0007419837de0010f84b1010000837de0020f847a020000"),
    # Number 0 sets the slot to 0, 2, 4 and 5 before each item and stores the item in that slot. Numbers 1 and 2 set
    # slot 0.
    (EXE, 0x65c4a3, "c745f800000000"), (EXE, 0x65c4ba, "683c637a00"), (EXE, 0x65c4db, "c745f802000000"),
    (EXE, 0x65c4f2, "685c637a00"), (EXE, 0x65c513, "c745f804000000"), (EXE, 0x65c52a, "6884637a00"),
    (EXE, 0x65c54b, "c745f805000000"), (EXE, 0x65c562, "68a8637a00"),
    (EXE, 0x65c5c4, "8b889c4700008b55f88b45f4890491"),
    (EXE, 0x65c623, "c745f8000000006a006898b877006820b877006a006a0068d4637a00"),
    (EXE, 0x65c6f6, "c745f8000000006a006898b877006820b877006a006a006800647a00"),
)
# Babyz.exe string literals the code above pushes.
LITERALS = {0x79aa84: "Stuck", 0x7aa564: "RestingA", 0x7a18d8: "Stuck", 0x7a04b4: r"%s%s\%s_Rev.flm",
            0x7a04c4: r"%s%s\%s.flm", 0x7a04d0: "RestingA", 0x7a04f0: r"%s%s\highchair_tray_x1.flm",
            0x7a05e0: "RestingA", 0x7a060c: "RestingA", 0x7a9d98: "%s_State%d", 0x7a6444: "CabClosed",
            0x7a6bac: "CabClosed", 0x7a6f7c: "EntireArea", 0x7a633c: r"\Resource\Toyz\Milk Bottle.toy",
            0x7a635c: r"\Resource\Toyz\Veggies Food Bowl.toy", 0x7a6384: r"\Resource\Toyz\Banana Food Jar.toy",
            0x7a63a8: r"\Resource\Toyz\Carrot Food Jar.toy", 0x7a63d4: r"\Resource\Toyz\Medicine Bottle.toy",
            0x7a6400: r"\Resource\Toyz\Sponge.toy"}
EXPORTS = {
    "?Draw@Sprite_Bi_State_Alpo@@UAEXPAU?$XTRect@HJ@@0PAVXDrawPort@@W4EStackDraw@@@Z": 0x659b37,
    "?Draw@Sprite_Window@@UAEXPAU?$XTRect@HJ@@0PAVXDrawPort@@W4EStackDraw@@@Z": 0x6781f5,
    "?Draw@SpriteCabinet@@UAEXPAU?$XTRect@HJ@@0PAVXDrawPort@@W4EStackDraw@@@Z": 0x65cd60,
    "?Draw@SpriteCloset@@UAEXPAU?$XTRect@HJ@@0PAVXDrawPort@@W4EStackDraw@@@Z": 0x66262f,
    "?initialize_container@SpriteContainer@@UAEXFPBVXLibraryList@@@Z": 0x664a4d,
    "?Init@Sprite_Bi_State_Alpo@@UAEXFPBVXLibraryList@@PBD1@Z": 0x658ba9,
    "?GetState@Sprite_Bi_State_Alpo@@UBEHXZ": 0x52b080,
    "?InitToy@ToySprite@@UAEX_NPAVHost@@@Z": 0x6790e7,
    "?RemInHostExtraCode@ToySprite@@UAEXAAVHost@@PBD1@Z": 0x67a1a9,
    "?DrawFilmstripImage@Filmstrip@@QAEXFPAVXAbstractDraw@@PBU?$XTRect@HJ@@1H_N@Z": 0x4abc89,
    "?MoveFrameRect@Filmstrip@@QBEAAU?$XTRect@HJ@@AAU2@FF@Z": 0x4ab9be,
    "?FixZOrder@Host@@QAEX_N@Z": 0x5e6015,
    "?load_contained_sprites@Host@@UAEXXZ": 0x5e4ce8,
    "?save_contained_sprites@Host@@UAEX_N@Z": 0x5e549f,
    "?initialize@Sprite_Kitchen_Magnet@@UAEXABW4EKitchenMagnetLetterType@@PAVArea_Kitchen@@@Z": 0x63284f,
    "?InitToyResources@Sprite_Kitchen_Magnet@@UAEXXZ": 0x6329cb,
    "?on_drop_onto_fridge@Sprite_Kitchen_Magnet@@QAEXXZ": 0x632fdf,
    "?Draw@Sprite_Kitchen_Magnet@@UAEXPAU?$XTRect@HJ@@0PAVXDrawPort@@W4EStackDraw@@@Z": 0x6333f8,
    "?SetPhysical@AlpoSprite@@UAE_N_N@Z": 0x40e780,
    "?init@Sprite_HighChair_X1@@UAEXAB_N@Z": 0x62baba,
    "?IsReversed@Sprite_HighChair_X1@@QAE_NXZ": 0x560480,
    "?InitToyResources@Sprite_HighChair_X1@@UAEXXZ": 0x62be73,
    "?Draw@Sprite_HighChair_X1@@UAEXPAU?$XTRect@HJ@@0PAVXDrawPort@@W4EStackDraw@@@Z": 0x62e41d,
    "?DrawExtraHackedStacked@Sprite_HighChair_X1@@UAEXPAVXDrawPort@@@Z": 0x62e623,
    "?GetDone@Filmstrip@@QBE_NXZ": 0x426250,
    "?IsStackEmpty@Stack@@QAE_NXZ": 0x425d50,
    "?initialize_container@SpriteCabinet@@UAEXFPBVXLibraryList@@H@Z": 0x65be13,
    "?load_contained_sprites@SpriteCabinet@@UAEXH@Z": 0x65c0a8,
    "?FillAlpoInfo@AlpoInfo@@QBEXAAVAlpoSprite@@@Z": 0x5e2d1a,
    "?on_add_to_cabinet@ToySprite@@QAEXXZ": 0x6795a7,
    "?initfill_contained_sprites@SpriteCabinet@@UAEXH@Z": 0x65c44c,
}
DRAW = "?Draw@{}@@UAEXPAU?$XTRect@HJ@@0PAVXDrawPort@@W4EStackDraw@@@Z"
# Babyz.exe vtables, slot by slot: the exported routine each slot holds.
EXE_VTABLES = {
    "??_7Sprite_Bi_State_Alpo@@6BHost@@@": {0x08: "?RunUpdate@Sprite_Bi_State_Alpo@@UAEXXZ"},
    "??_7Sprite_Bi_State_Alpo@@6BXSound@@@": {0x84: DRAW.format("Sprite_Bi_State_Alpo"),
                                               0x3c8: "?Init@Sprite_Bi_State_Alpo@@UAEXFPBVXLibraryList@@PBD1@Z",
                                               0x3d4: "?GetState@Sprite_Bi_State_Alpo@@UBEHXZ"},
    "??_7Sprite_Window@@6BXSound@@@": {0x84: DRAW.format("Sprite_Window")},
    "??_7SpriteCabinet@@6BXSound@@@": {0x84: DRAW.format("SpriteCabinet"),
                                       0x3f4: "?initialize_container@SpriteCabinet@@UAEXFPBVXLibraryList@@H@Z",
                                       0x3f8: "?load_contained_sprites@SpriteCabinet@@UAEXH@Z",
                                       0x3fc: "?initfill_contained_sprites@SpriteCabinet@@UAEXH@Z"},
    "??_7SpriteKitchenFoodCloset@@6BXSound@@@": {0x84: DRAW.format("SpriteCloset")},
    "??_7Sprite_Kitchen_Magnet@@6BXSound@@@": {
        0x84: DRAW.format("Sprite_Kitchen_Magnet"), 0x1c0: "?GetBaskable@AlpoSprite@@UBE_NXZ",
        0x200: "?SetPhysical@AlpoSprite@@UAE_N_N@Z",
        0x250: "?RunClicksGrabbed@Sprite_Kitchen_Magnet@@UAEXPBD@Z",
        0x254: "?RunClicksDropped@Sprite_Kitchen_Magnet@@UAEXPBD0@Z",
        0x298: "?SetGrabable@AlpoSprite@@UAE_N_N@Z",
        0x2e8: "?GetHoldMagic@Sprite_Kitchen_Magnet@@UBE?AU?$XTPoint@H@@XZ",
        0x384: "?PlayFoleySound@AlpoSprite@@UAEXW4EFoleySound@@W4EFlavor@@@Z",
        0x3c8: "?InitToy@ToySprite@@UAEX_NPAVHost@@@Z",
        0x3f0: "?initialize@Sprite_Kitchen_Magnet@@UAEXABW4EKitchenMagnetLetterType@@PAVArea_Kitchen@@@Z"},
    "??_7Sprite_HighChair_X1@@6BXSound@@@": {0x84: DRAW.format("Sprite_HighChair_X1"),
                                              0x88: "?DrawExtraHackedStacked@Sprite_HighChair_X1@@UAEXPAVXDrawPort@@@Z",
                                              0x3f0: "?init@Sprite_HighChair_X1@@UAEXAB_N@Z"},
}
# Kitchen vtables: a Babyz.exe import, or the module's own code.
KITCHEN_VTABLES = {
    0x1000b5f0: {0x04: "?RunAlways@Host@@UAEXXZ", 0x08: 0x10004540,
                 0x78: "?GetHorizonAt@DownloadArea@@UBEHABU?$XTPoint@H@@@Z"},
    0x1000b174: {0x04: 0x10003030},
    0x10009814: {0x84: DRAW.format("Sprite_Window"), 0x3c8: "?Init@Sprite_Bi_State_Alpo@@UAEXFPBVXLibraryList@@PBD1@Z"},
    0x10009c58: {0x84: 0x10001500, 0x384: "?PlayFoleySound@Sprite_Bi_State_Alpo@@UAEXW4EFoleySound@@W4EFlavor@@@Z"},
    0x1000a09c: {0x84: 0x10001c00}, 0x1000a4e0: {0x84: 0x10002180},
    0x1000a924: {0x84: 0x100026e0}, 0x1000ad68: {0x84: 0x10002b10},
    0x1000b1ac: {0x84: 0x10003b10, 0x3c8: 0x10003380},
}
# The drawn rectangles of a first visit, in draw order, after the props both layouts share.
PROPS = [("KITCHEN_FREEZER_CABINET", (1, 0, 293, 86)), ("KITCHEN_R_WIND", (518, 0, 741, 143)),
         ("KITCHEN_L_WIND", (295, 0, 522, 143)), ("KITCHEN_MWAVE", (727, 79, 821, 174)),
         ("KITCHEN_FR_WIND", (906, 0, 1024, 213)), ("KITCHEN_CLOSET", (681, 210, 922, 358)),
         ("KITCHEN_M_CABINET", (431, 214, 679, 375)), ("KITCHEN_L_CABINET", (305, 217, 431, 380)),
         ("KITCHEN_FRIDGE_CABINET", (0, 85, 305, 451))]
LARGER = [("KITCHEN_MAGNET_Y", (208, 94, 232, 125)), ("KITCHEN_MAGNET_B1", (122, 110, 146, 141)),
          ("KITCHEN_MAGNET_B2", (176, 122, 197, 152)), ("KITCHEN_MAGNET_A", (142, 133, 171, 164)),
          ("KITCHEN_MAGNET_Z", (225, 149, 249, 181)), ("Yellow Flowers Plant", (311, 45, 376, 190)),
          ("Cracker Box", (805, 376, 892, 438)), ("Milk Bottle", (368, 480, 406, 556)),
          ("High Chair", (501, 284, 666, 559)), ("Pink Rag Doll", (755, 483, 844, 590))]
SMALLER = [("Cracker Box", (244, 333, 331, 395)), ("Milk Bottle", (345, 345, 383, 421)),
           ("High Chair", (501, 284, 666, 559))]


def text_at(pe: pefile.PE, address: int) -> str:
    data = pe.get_data(address - pe.OPTIONAL_HEADER.ImageBase, 260)
    return data[:data.index(b"\0")].decode("cp1252")


@unittest.skipUnless(os.environ.get("BABYZ_GAME_DIR"), "Set BABYZ_GAME_DIR to rebuilt Babyz files or an installation.")
class KitchenInputs(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.room = PeFile(GAME / KITCHEN_MODULE)

    def layers(self, larger, *, saved=None):
        width, height, _, colors = indexed_bitmap(self.room.get("BMP", "KITCHEN"))
        return kitchen_layers(GAME, self.room, colors, width, height, larger, saved=saved)

    def check_module(self, name, pe):
        self.assertEqual(sha256((GAME / name).read_bytes()).hexdigest(), FINGERPRINTS[name], name)
        for module, address, expected in CODE:
            if module == name:
                data = pe.get_data(address - pe.OPTIONAL_HEADER.ImageBase, len(expected) // 2)
                self.assertEqual(data.hex(), expected, f"{name} {address:#x}")


@unittest.skipUnless((GAME / EXE).is_file(), "Set BABYZ_GAME_DIR to the installation with Babyz.exe.")
class InstalledKitchenTests(KitchenInputs):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.exe = pefile.PE(str(GAME / EXE))
        cls.exports = {symbol.name.decode(): cls.exe.OPTIONAL_HEADER.ImageBase + symbol.address
                       for symbol in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols if symbol.name}

    def test_original_code_behind_the_prepared_kitchen(self):
        self.check_module(EXE, self.exe)
        self.assertEqual({address: text_at(self.exe, address) for address in LITERALS}, LITERALS)
        self.assertEqual({name: self.exports[name] for name in EXPORTS}, EXPORTS)

    def test_vtables_route_the_drawing_and_cabinet_routines(self):
        base = self.exe.OPTIONAL_HEADER.ImageBase
        names = {address: name for name, address in self.exports.items()}
        for table, slots in EXE_VTABLES.items():
            for offset, expected in slots.items():
                target, = struct.unpack("<I", self.exe.get_data(self.exports[table] - base + offset, 4))
                self.assertEqual(self.exports[expected], target, f"{table}+{offset:#x} {names.get(target)}")

    def test_food_blob_checks_a_throw_then_the_wall_and_floor_before_making_a_stain(self):
        base = self.exe.OPTIONAL_HEADER.ImageBase
        for address, expected in (
            # ThrowSprite, PossiblyVomitOrThrowFood and the FoodBlob counter and percentage draw.
            (0x560319, "8981b03d0000"), (0x56032b, "83c2038b45e88990b43d0000"),
            (0x5a130a, "c780b03d000004000000"), (0x6268ee, "83bab03d0000000f8f"),
            (0x62690a, "6a14"), (0x62691a, "ff9294030000"),
            # Area rows 10 and 11, excluding state 1 props on row 10. Count toy type 29, cap at 20.
            (0x626ea7, "6a0a"), (0x62702a, "ff503825ff00000085c07504"), (0x627138, "6a0b"),
            (0x627350, "6a1d6a006a02"), (0x62744f, "837dc4140f8d51010000"), (0x6274fb, "e8d4090000"),
            # InitStain draws one of two floor or nine wall variants and remaps ten indices from 135.
            (0x628044, "ff152c846c00c1f802250100"), (0x62806a, "ff152c846c00c1f80299b909"),
            (0x628abb, "6a0a"), (0x628aca, "6887000000"), (0x628adb, "e8f14be8ff"),
            # on_state_changed controls whether a Sponge can reach the existing mark.
            (0x659309, "888810450000"), (0x65932e, "889110450000"),
        ):
            self.assertEqual(self.exe.get_data(address - base, len(expected) // 2).hex(), expected, hex(address))

    def test_area_stain_rows_cover_six_more_destinations(self):
        from tools.babyz.room_inventory import at_rva
        from tools.babyz.room_preview import room_module

        # The food blob asks the current Area for rows 10 and 11. SetAdjRegion appends
        # each rectangle to its row at 44 bytes per list (add ecx, row * 44).
        for room, start, end, walls, floors in (
            ("Nursery", 0x1e00, 0x1f31, 3, 2), ("Playroom", 0x14d0, 0x15fd, 2, 2),
            ("Attic", 0x1600, 0x163d, 0, 1), ("Back Yard", 0x19e0, 0x1d13, 4, 0),
            ("Clothes Closet", 0x2970, 0x2ad8, 3, 2), ("Family Room", 0x2360, 0x2504, 3, 3),
        ):
            code = at_rva(room_module(GAME, room), start, end - start)
            self.assertEqual((code.count(bytes.fromhex("81c1b8010000")), code.count(bytes.fromhex("81c1e4010000"))),
                             (walls, floors), room)

    def test_kitchen_stains_keep_their_food_color_floor_flag_and_variant_on_reload(self):
        base = self.exe.OPTIONAL_HEADER.ImageBase
        for address, expected in (
            # Host::save_contained_sprites writes type 29's four fields, including its drawing flag.
            (0x5e5ad4, "ff923802000083f81d"), (0x5e5b11, "8b82a43d00008985a0fbffff"),
            (0x5e5b2b, "8a8808450000898da4fbffff"), (0x5e5b45, "8a91104500008995a8fbffff"),
            (0x5e5b5d, "8b820c4500008985acfbffff"),
            # Load reads those fields, centres the saved draw rectangle and passes the existing
            # variant to InitStain. Only -1 starts a new drip and draws a random variant.
            (0x5e513e, "8b88c0020000898aa43d0000"), (0x5e514d, "83bac4020000000f95c0"),
            (0x5e5163, "83bac8020000000f95c0"), (0x5e517c, "8b88cc020000898a0c450000"),
            (0x5e5195, "81c210020000"), (0x5e520d, "8b880c45000051"), (0x5e5240, "e88f2c0400"),
            (0x62801c, "837d18ff0f94c0"), (0x628031, "0f847e010000"),
        ):
            self.assertEqual(self.exe.get_data(address - base, len(expected) // 2).hex(), expected, hex(address))

    def test_a_food_hit_in_the_high_chair_tracks_the_thrower_and_requests_a_voice_and_emotion(self):
        base = self.exe.OPTIONAL_HEADER.ImageBase
        for address, expected in (
            # Sprite_FoodBlob::HandleBabyCollisions gives the victim the thrower's smart link.
            (0x626bb9, "8b88c43d000051"), (0x626bc6, "81c1bc510000e81fb3feff"),
            # State 25 reads the link's pointer, sets head tracking, then picks type 18 at 50 percent
            # or PickFrom3(1, 6, 8). RequestBabyVocalization maps these four types to actions.
            (0x5c60c9, "8b88c8510000"), (0x5c6115, "ff923c010000ff152c846c00c1f802"),
            (0x5c612e, "83fa320f9cc0"), (0x5c613b, "7409c745b412000000eb11"),
            (0x5c6146, "6a086a066a01e8492ef3ff"), (0x5c6165, "ff90b8050000"),
            (0x434e9b, "c782187500006f000000"), (0x434d50, "c7801875000076000000"),
            (0x434db4, "c780187500006c000000"), (0x434de2, "c782187500006d000000"),
            # Emotion 2 of priority 75 and strength 50 lasts one second. Keep its token at +0x761c.
            (0x5c618c, "6a016a026a016a326a4b"), (0x5c61e2, "6a02"), (0x5c6230, "89811c760000"),
        ):
            self.assertEqual(self.exe.get_data(address - base, len(expected) // 2).hex(), expected, hex(address))

    def test_hot_food_temperature_steam_groups_and_offsets(self):
        for address, expected in (
            # RunAlways alters the temperature then checks whether to push another loop.
            (0x64107d, "e8ff8703008b4d9c81e9503b0000e8d4880300"),
            # Reheating changes only the delta. A missing steam sprite above 49 starts again.
            (0x6795ce, "558bec51894dfc8b45fc8b4d088b118990204500008be55dc20400"),
            (0x679964, "558bec83ec40894dc48b45c48b8818450000894dfc837dfc000f84e4010000"),
            (0x679b67, "8b4dc483b91c450000327c088b4dc4e86efaffff"),
            # A negative delta needs percentChance(20). Clamp to 0–100 and start or stop at a crossing of 50.
            (0x6798a9, "83b820450000007d456a148b4df88b118b4df8ff929403000025ff00000085c0"),
            (0x4113d7, "ff152c846c00c1f80299b964000000f7f933c03b55080f9cc0"),
            (0x6798f7, "8b55f88b821c4500008b4df80381204500008b55f889821c4500008b45f883b81c450000647e0f8b4df8"
                       "c7811c45000064000000eb19"),
            (0x679930, "83ba1c450000007d0d8b45f8c7801c45000000000000"),
            (0x679844, "83b81c450000327c128b4d088339327d0a8b4dfce88cfdffffeb1c8b55fc83ba1c450000327d108b45"
                       "088338327c088b4dfce84fffffff"),
            # SteamSprite loads SteamLines. FixRects aligns the steam at the middle of the top edge and
            # get_current_frame_offset_point mode 2 uses the change of bottom from Start.
            (0x678778, "686ca07a008b8d74faffff8b89b4440000e82e24e3ff"),
            (0x6788cc, "8b45d00345d8992bc2d1f88945cc8b45d48945c8"),
            (0x678916, "8b4dcc2b4dec894de48b55c82b55e08955e8"),
            (0x67894c, "c745bc0200000068c8a07a008d4dbc518d55b4528b45a08b88b4440000e8152fe3ff"),
            (0x4ab969, "8b55fc2b55ec"),
            # PushGroup for Loop and Stop. Cabinet entry and area exit remove an active steam sprite.
            (0x679a02, "681ca57a008b4de8e86416e3ff508b4de8e87f18e3ff"),
            (0x679820, "6814a57a008b4df4e84618e3ff508b4df4e8611ae3ff"),
            (0x65cbf6, "e885c90100"), (0x687f6e, "e8f014ffff"), (0x679572, "c7811c45000000000000"),
        ):
            code = self.exe.get_data(address - self.exe.OPTIONAL_HEADER.ImageBase, len(expected) // 2)
            self.assertEqual(code.hex(), expected, hex(address))
        self.assertEqual(text_at(self.exe, 0x7aa06c), r"\Art\Sprites\Steam\SteamLines.flm")
        self.assertEqual([text_at(self.exe, address) for address in (0x7aa4fc, 0x7aa51c, 0x7aa514)],
                         ["Start", "Loop", "Stop"])

    def test_magnet_letter_types_load_their_filmstrips(self):
        base = self.exe.OPTIONAL_HEADER.ImageBase
        cases = struct.unpack("<5I", self.exe.get_data(0x632d28 - base, 20))
        names = []
        for case in cases:
            # Each case starts by pushing its filmstrip name for "%s%s\%s.flm".
            push = self.exe.get_data(case - base, 5)
            self.assertEqual(push[0], 0x68)
            names.append(text_at(self.exe, struct.unpack_from("<I", push, 1)[0]).upper())
        self.assertEqual(names, list(MAGNET_FILMSTRIPS))


class RebuiltKitchenPlacementTests(KitchenInputs):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        # The five attached letters keep their own draw points after they leave Limbo.
        # Use the measured centres from babyz/kitchen.md and the stock Stuck frame sizes.
        module = PeFile(GAME / MAGNET)
        rows = []
        for letter, x, y in ((4, 233, 205), (3, 220, 109), (0, 134, 125), (1, 186, 137), (2, 156, 148)):
            frame = next(f for f in frames_of(module, MAGNET_FILMSTRIPS[letter]) if f["name"] == "Stuck")
            left, top = x - frame["width"] // 2, y - frame["height"] // 2
            row = magnet(letter, (x, y), rect=(left, top, left + frame["width"], top + frame["height"]))
            struct.pack_into("<h", row, 0x20c, len(rows) + 1)
            rows.append(row)
        # The plant sits on the counter, and the doll's saved centre is one pixel above its first fill.
        sizes = {"Cracker Box": (87, 62), "Milk Bottle": (38, 76), "Pink Rag Doll": (89, 107),
                 "Yellow Flowers Plant": (65, 145)}
        for name, (x, y) in first_fill_points(True):
            width, height = sizes[name]
            left = x - width // 2
            top = y - (height if name == "Yellow Flowers Plant" else height // 2)
            if name == "Pink Rag Doll":
                top -= 1
            rows.append(saved(fr"\Resource\Toyz\{name}.toy", name, len(rows) + 1, (left, top, left + width, top + height)))
        cls.data = b"".join(rows)

    def test_first_fill_matches_the_saved_kitchen_except_for_the_moved_z_and_doll(self):
        records = alpo_records(self.data)
        self.assertEqual([row["name"] for row in records[:5]], ["Kitchen Magnet"] * 5)
        rects = {row["name"]: tuple(row["rect"]) for row in records[5:]}
        for index, row in enumerate(records[:5]):
            letter, = struct.unpack_from("<i", self.data, index * 736 + 0x2c4)
            rects[MAGNET_FILMSTRIPS[letter]] = tuple(row["rect"])
        drawn = {layer["name"]: layer["rect"] for layer in self.layers(True)}
        for name in ("Cracker Box", "Yellow Flowers Plant", "Milk Bottle", *MAGNET_FILMSTRIPS[:4]):
            self.assertEqual(rects[name], drawn[name], name)
        # The fifth magnet lies 4 pixels left and 40 lower. The reason for that move is unknown.
        self.assertEqual([a - b for a, b in zip(rects["KITCHEN_MAGNET_Z"], drawn["KITCHEN_MAGNET_Z"])],
                         [-4, 40, -4, 40])
        for name in ("Milk Bottle", "Pink Rag Doll"):
            with self.subTest(name=name):
                left, top, right, bottom = rects[name]
                x0, y0, x1, y1 = drawn[name]
                self.assertLessEqual(max(abs((left + right - x0 - x1) / 2), abs((top + bottom - y0 - y1) / 2)), 1)

    def test_saved_kitchen_reproduces_the_moved_z_and_the_other_letters_plant_and_doll(self):
        data = self.data
        self.assertEqual([struct.unpack_from("<5i", data, i * 736 + 0x2bc) for i in range(5)], [
            (33, 1, 4, 233, 205), (33, 1, 3, 220, 109), (33, 1, 0, 134, 125), (33, 1, 1, 186, 137),
            (33, 1, 2, 156, 148)])
        layers = self.layers(False, saved=data)
        self.assertEqual([(layer["name"], layer["rect"]) for layer in layers], PROPS + [
            ("KITCHEN_MAGNET_Y", (208, 94, 232, 125)), ("KITCHEN_MAGNET_B1", (122, 110, 146, 141)),
            ("KITCHEN_MAGNET_B2", (176, 122, 197, 152)), ("KITCHEN_MAGNET_A", (142, 133, 171, 164)),
            ("Yellow Flowers Plant", (311, 45, 376, 190)), ("KITCHEN_MAGNET_Z", (221, 189, 245, 221)),
            ("High Chair", (501, 284, 666, 559)), ("Pink Rag Doll", (755, 482, 844, 589))])
        self.assertEqual({layer["name"] for layer in layers if layer.get("fridge")}, set(MAGNET_FILMSTRIPS))


class RebuiltKitchenTests(KitchenInputs):
    def test_reversed_high_chair_and_tray_for_the_large_kitchen(self):
        chair = high_chair_layer(GAME, reverse=True)
        self.assertEqual(chair["rect"], (117, 413, 283, 688))
        self.assertEqual([frame["name"] for frame in chair["tray"]], ["BangingRev", *([""] * 10), "RestingARev"])
        frame, dx, dy = chair["draws"][1][1]
        self.assertIs(frame, chair["tray"][-1])
        self.assertEqual((frame["left"] + dx, frame["top"] + dy, frame["width"], frame["height"]),
                         (124, 460, 159, 65))

    def test_room_and_toy_modules(self):
        for name in FINGERPRINTS:
            if name != EXE:
                self.check_module(name, pefile.PE(str(GAME / name), fast_load=True))

    def test_kitchen_vtables(self):
        pe = pefile.PE(str(GAME / KITCHEN_MODULE))
        base = pe.OPTIONAL_HEADER.ImageBase
        imports = {item.address: item.name.decode() for entry in pe.DIRECTORY_ENTRY_IMPORT
                   for item in entry.imports if item.name}
        for vtable, slots in KITCHEN_VTABLES.items():
            for offset, expected in slots.items():
                target, = struct.unpack("<I", pe.get_data(vtable - base + offset, 4))
                thunk = pe.get_data(target - base, 6)
                # An import thunk is JMP [IAT entry].
                found = imports[struct.unpack_from("<I", thunk, 2)[0]] if thunk[:2] == b"\xff\x25" else target
                self.assertEqual(found, expected, f"{vtable:#x}+{offset:#x}")

    def test_window_click_areas_drawings_sounds_and_butterfly_sills(self):
        area = pefile.PE(str(GAME / KITCHEN_MODULE), fast_load=True)
        for rva, expected in (
            # RunUpdate calls DownloadArea's update before the compressor.
            (0x4548, "ff150c960010"),
            # The middle right window takes the left two thirds of the width, checks both edges, plays its
            # sound and writes the open flag through the record number at +0x4508.
            (0x12be, "8b168bceff52388bd08b0a8b5a048b42082bc18b520cd1e0895424208bd0b856555555f7ea8bc2c1e81f03d0"),
            (0x12fa, "3bf90f8cac0000003bfa0f8da40000008b40043bc30f8c990000003b4424200f8d8f000000"),
            (0x1343, "8b1633c084db0f94c06aff508bceff92840300008b85b809000085c07c218b0d649400108b49103b813c020000"
                     "7d108d14408b8138020000c1e204885c1010"),
            # InitTempAlpo assigns the new records to the far right and middle right, in that order.
            (0x5a24, "8b853c0200008b8d580a0000486844470000898108450000"),
            (0x5c9c, "8b853c0200008b8d5c0a0000486844470000898108450000"),
        ):
            self.assertEqual(area.get_data(rva, len(expected) // 2).hex(), expected, hex(rva))
        value = area.get_dword_at_rva
        self.assertEqual(KITCHEN_WINDOWS, (
            ("KITCHEN_FR_WIND", (value(0x5939), 0, value(0x594b), value(0x5904)), ((value(0x59b2), value(0x59bb)),)),
            ("KITCHEN_R_WIND", (value(0x5b8f), 0, value(0x5b9b), value(0x5b6e)),
             ((value(0x5be7), value(0x5bee)), (value(0x5c36), value(0x5c3f)))),
        ))
        for name, rect in PROPS:
            if name.endswith("_WIND"):
                frames = frames_of(self.room, name)
                prefix = name.removeprefix("KITCHEN_").replace("_WIND", "_Wind")
                self.assertEqual({f["name"]: bounds(f) for f in frames if f["name"].startswith(prefix)},
                                 {prefix + "_State0": rect, prefix + "_State1": rect})
        bank = window_audio(self.room, "KITCHEN")
        self.assertEqual((bank["open"], bank["close"], len(bank["clips"])), ([0] * 4, [1] * 3, 2))

    def test_refrigerator_compressor_uses_three_recordings_from_the_room_list(self):
        listing = next(r for r in self.room.resources if (r.kind, r.name) == ("TXT", "SOUNDS_AREA_KITCHEN"))
        _, rows = sound_paths(self.room, listing)
        self.assertEqual([PureWindowsPath(row).name for row in rows[259:262]],
                         ["env_refridgeratoron00.wav", "env_refridgeratorhum02.wav", "env_refridgeratoroff00.wav"])
        bank = sound_bank(self.room, self.room, listing.language, listing.name, COMPRESSOR_SOUNDS)
        self.assertEqual((bank["start"], bank["hum"], bank["stop"], len(bank["clips"])), ([0], [1], [2], 3))
        self.assertTrue(bank["areaSound"])

    def test_microwave_controls_timer_frames_and_recordings(self):
        room = pefile.PE(str(GAME / KITCHEN_MODULE), fast_load=True)
        for rva, expected in (
            # RunClicks tests the entire rectangle, the door and the stored item.
            (0x3ea7, "ff52388b8b140600008b103bca0f8c600400003b48080f8d570400008b9b180600008b48043bd90f8c46040000"
                     "3b580c0f8d3d040000"),
            (0x3edd, "8a85e80b000084c00f849f0300008b85ec0b00003bc70f8422030000"),
            # GetDropTest requires an open empty oven, Edible > 0 and type neither 17 nor 50.
            (0x3237, "8b873c47000085c00f85ab0000008a873847000084c00f849d000000"),
            (0x3257, "6a0c8bce8b06ff903802000085c00f8e850000008b166a028bceff923802000083f81174748b066a028bce"
                     "ff903802000083f8327463"),
            (0x3309, "6aff899eec0b00008b3d6494001068383601108bcfff158c94001050538bcfff1588940010"),
            # Draw uses AwayA + 1 if available, pickup uses AwayA. Both put the bottom 15 above MWave_Entire's.
            (0x367a, "68b03601108bceffd3508bceff15e4940010"), (0x36a1, "400fbfc83bce894424107c17"),
            (0x3811, "83e80f03ee"), (0x3f09, "68b0360110ffd3"), (0x3ff5, "b80f0000002bd02bd8"),
            (0x3a40, "8b068b4e088b5e0c8b560483c02583c1258944241083c308"),
            (0x3a7b, "83c208536804370110"), (0x3b3d, "83c00883c70883c104"), (0x3b86, "68b8360110e99f000000"),
            # A press beside the item sets 40. Opening stops the hum and clears both counters.
            (0x41c9, "8b863c47000085c0740ac7864047000028000000"),
            (0x42d7, "558bceff15e89400108b2e57576a645789be4047000089be44470000"),
            # The food runs its own RunAlways before the microwave checks either counter.
            (0x303d, "8b85ec0b000033db3bc3740f8d88503b00008b80503b0000ff5004"),
            # RunAlways beeps at 30. At 12 it heats, plays 5, then schedules four hums 26 updates apart.
            (0x3058, "83bdf00b00001e751d"), (0x307e, "83bdf00b00000c0f8594000000"),
            (0x30e4, "c744241001000000ff1584940010"), (0x3107, "6a0550ff92800300008b8df00b000083c168898df40b0000"),
            (0x3129, "7e3999b91a000000f7f985d2752d"), (0x314c, "6a0350ff9280030000"),
            # Switch off at 1. Decrement both counters at the end. A pickup starts cooling.
            (0x3164, "83bdf40b000001757d"),
            (0x31df, "6a04518bceff90800300008b8df00b00005f495e8bc1898df00b00003bc37f06899df00b0000"),
            (0x3205, "8b8df40b0000498bc1898df40b00003bc37f06899df40b0000"), (0x4134, "c7442440ffffffffff1584940010"),
        ):
            self.assertEqual(room.get_data(rva, len(expected) // 2).hex(), expected, hex(rva))
        frames = frames_of(self.room, "KITCHEN_MWAVE")
        self.assertEqual({f["name"]: bounds(f) for f in frames}, {
            "MWave_Entire": (690, 71, 847, 181), "MWave_Closed": (729, 79, 823, 174),
            "MWave_Open": (695, 79, 744, 177), "MWave_On": (729, 79, 821, 173)})
        _, _, _, colors = indexed_bitmap(self.room.get("BMP", "KITCHEN"))
        markup = microwave_view(frames, colors)
        self.assertEqual(re.findall(r'data-oven-frame="(\w+)" transform="translate\(([^)]+)\)"', markup),
                         [("On", "-2 0"), ("Open", "-1 0"), ("Closed", "-2 0")])
        listing = next(r for r in self.room.resources if (r.kind, r.name) == ("TXT", "SOUNDS_AREA_KITCHEN_MICROWAVE"))
        bank = sound_bank(self.room, self.room, listing.language, listing.name, MICROWAVE_SOUNDS)
        self.assertEqual(len(bank.pop("clips")), 9)
        self.assertEqual(bank, {"beep": [0], "close": [1, 2], "hum": [3], "off": [4], "on": [5], "open": [6, 7, 8],
                                "areaSound": True})

    def test_microwave_uses_the_first_drop_frame_of_all_five_snacks(self):
        room = pefile.PE(str(GAME / KITCHEN_MODULE), fast_load=True)
        # With +0x4524 empty, Draw and RunClicks both ask +0x44b4 for DroppedA.
        self.assertEqual(room.get_data(0x366a, 10).hex(), "8bb02445000085f67463")
        self.assertEqual(room.get_data(0x3ef9, 10).hex(), "8b88244500003bcf7420")
        self.assertEqual(room.get_string_at_rva(0x136a4), b"DroppedA")
        for rva in (0x36d7, 0x3f23):
            self.assertEqual(room.get_data(rva, 21).hex(), "8b80b44400008b1dc494001068a43601108bc8ffd3")
        for name, tables, rects in (
                ("Cracker Box", (0x5314, 0x4eb8, 0x4a5c, 0x4600),
                 ((286, 294, 315, 317), (290, 294, 317, 315), (290, 295, 322, 317), (289, 293, 318, 317))),
                ("Cookie Jar", (0x3a90,), ((293, 301, 318, 311),))):
            path = GAME / "Resource/Toyz" / f"{name}.toy"
            toy, module = PeFile(path), pefile.PE(str(path), fast_load=True)
            base = module.OPTIONAL_HEADER.ImageBase
            for index, (table, rect) in enumerate(zip(tables, rects), 1):
                film = name.split()[0].upper() + "_X" + str(index)
                load = module.get_dword_at_rva(table + 0x3e4) - base
                init = module.get_dword_at_rva(table + 0x3e8) - base
                resources = module.get_data(load, init - load)
                self.assertIn(bytes.fromhex("898eb4440000"), resources, film)
                self.assertNotIn(bytes.fromhex("24450000"), resources, film)
                # Toy type 55 and Edible 100 pass GetDropTest.
                self.assertEqual(module.get_data(init + 0x2b, 10).hex(), "6a376a02ff903c020000", film)
                self.assertEqual(module.get_data(init + 0xc4, 12).hex(), "6a646a0c8bcdff923c020000", film)
                frame = frames_of(toy, film)[0]
                self.assertEqual((frame["name"], bounds(frame)), ("DroppedA", rect), film)

    def test_food_stain_groups_and_kitchen_regions(self):
        area = pefile.PE(str(GAME / KITCHEN_MODULE), fast_load=True)
        # SetAdjRegion starts the floor and wall rows with these rectangles. The microwave's
        # separate open byte can be set in state 0. Heating selects state 1.
        for rva, expected in (
            (0x5315, "68f10200008bf168f303000068a70100006a10"),
            (0x53aa, "6868010000689001000068e4000000682f010000"),
            (0x3c5f, "c6863847000001c7861045000000000000"),
            (0x3d9b, "c6863847000000c7861045000001000000"),
        ):
            self.assertEqual(area.get_data(rva, len(expected) // 2).hex(), expected, hex(rva))
        width, height, _, colors = indexed_bitmap(self.room.get("BMP", "KITCHEN"))
        markup = stain_view(PeFile(GAME / "Resource/BabyzRez.dll"), colors, width, height, {"banana-food-jar": 160})
        pictures = json.loads(re.search(r'id="food-stain-frames">(.*?)</script>', markup)[1])
        self.assertEqual(set(pictures), {"160", "184"})
        frames = pictures["160"]
        self.assertEqual(list(map(len, frames)), [15, 15, 14] + [1] * 8)
        self.assertEqual(frames[0][0][:4], [285, 281, 29, 36])
        self.assertEqual(frames[0][-1][:4], [285, 281, 29, 44])
        self.assertEqual(frames[10][0][:4], [287, 295, 26, 10])
        self.assertNotEqual(frames[10][0][-1], pictures["184"][10][0][-1])

    def test_steam_groups(self):
        _, _, _, colors = indexed_bitmap(self.room.get("BMP", "KITCHEN"))
        markup = steam_view(PeFile(GAME / "Resource/BabyzRez.dll"), colors)
        self.assertEqual(re.findall(r'data-steam-frame="(\w+)"', markup),
                         ["Start"] * 21 + ["Loop"] * 22 + ["Stop"] * 17)

    def test_magnet_filmstrips_and_positions(self):
        module = pefile.PE(str(GAME / MAGNET), fast_load=True)
        self.assertEqual([text_at(module, address) for address in (0x1000830c, 0x10008318, 0x1000842c, 0x10008438)],
                         ["RestingA", "DroppedA", "GrabbedA", "Stuck"])
        # Left to right the five magnets spell BABYZ.
        letters = [name.removeprefix("KITCHEN_MAGNET_")[0] for _, name in sorted(
            (point, MAGNET_FILMSTRIPS[letter]) for letter, point in MAGNETS)]
        self.assertEqual("".join(letters), "BABYZ")

    def test_first_visit_layers_in_both_layouts(self):
        for larger, toys in ((True, LARGER), (False, SMALLER)):
            with self.subTest(larger=larger):
                self.assertEqual([(layer["name"], layer["rect"]) for layer in self.layers(larger)], PROPS + toys)

    def test_generated_kitchen_restores_a_moved_letter_plant_and_doll(self):
        plant = saved(r"\Resource\Toyz\Yellow Flowers Plant.toy", "Yellow Flowers Plant", 8, (360, 55, 425, 200))
        # The doll centres its 89 by 107 resting pose on the saved rectangle's midpoint (732, 550).
        doll = saved(r"\Resource\Toyz\Pink Rag Doll.toy", "Pink Rag Doll", 9, (702, 500, 762, 600))
        # The stuck Z keeps its old first-fill rectangle. Only the separate draw point moves between doors.
        for point, rect, fridge in (((252, 233), (240, 217, 264, 249), True),
                                    ((252, 43), (240, 27, 264, 59), False)):
            with self.subTest(point=point):
                letter = magnet(4, point, rect=(225, 149, 249, 181))
                layers = self.layers(False, saved=letter + plant + doll)
                z = ("KITCHEN_MAGNET_Z", rect)
                flowers = ("Yellow Flowers Plant", (360, 55, 425, 200))
                moved = [flowers, z] if fridge else [z, flowers]
                self.assertEqual([(layer["name"], layer["rect"]) for layer in layers], PROPS + moved + [
                    ("High Chair", (501, 284, 666, 559)), ("Pink Rag Doll", (688, 497, 777, 604))])
                self.assertEqual([(layer["stuck"], layer["fridge"]) for layer in layers if "magnet" in layer],
                                 [(True, fridge)])

    @patch("tools.babyz.closet.closet_names", attic_names)
    def test_preview_and_hosted_page_from_the_installation(self):
        with TemporaryDirectory() as temp:
            picture = Path(temp) / "kitchen.png"
            write_preview(GAME, picture)
            data = picture.read_bytes()
            self.assertEqual((data[:8], struct.unpack(">II", data[16:24])), (b"\x89PNG\r\n\x1a\n", (1024, 768)))
            site = Path(temp) / "kitchen"
            write_kitchen_page(GAME, site, hosted=True)
            html = (site / "index.html").read_text(encoding="utf-8")
        self.assertIn('aria-label="Baby in the Kitchen"', html)
        self.assertEqual(re.findall(r'data-faucet="(\w+)"', html), ["LFaucet", "RFaucet"])
        self.assertEqual(html.count('<image data-water-frame="Water_State1"'), 6)
        self.assertEqual(html.count('<image data-water-frame="Water_Dripping"'), 11)
        self.assertEqual(html.count('<g data-water-frame="Water_Dripping"'), 2)
        bank = json.loads(re.search(r'id="sink-audio">(.*?)</script>', html)[1])
        self.assertEqual([bank[group] for group in ("on", "flow", "off", "drip")], [[0], [1], [2, 3], [4, 5]])
        self.assertEqual(len(bank["clips"]), 6)
        # The baby enters around x 512 over the Kitchen's own floor, which lies at 376 and 384 there.
        self.assertEqual(re.search(r'data-first-x="([^"]+)"', html)[1], "487")
        floors = {int(value) for value in re.search(r'data-entry-floors="([^"]+)"', html)[1].split(",")}
        self.assertEqual(floors, {376, 384})
        horizon = decode_surface_map(self.room.get("SRF", "KITCHEN"))["horizon"]
        self.assertEqual(re.search(r'data-room-floors="([^"]+)"', html)[1], ",".join(map(str, horizon)))
        # The high chair's seat lies 50 above its draw point (583, 421), and the page holds the chair's actions,
        # the Milk Bottle the hand carries and the fullness the meals start from (babyz/feeding.md). A toy that falls
        # over the chair's RestingA falls in front of the chair.
        self.assertIn('<div class="scene" data-room="Kitchen" data-chair-sit="583,371" '
                      'data-chair-tray="471,304,666,364" data-chair-rect="501,284,666,559" '
                      'data-magnet-zones="71,15,253,71;90,100,248,368">', html)
        letters = re.findall(r'<g id="kitchen-magnet-([^"]+)" data-toy-kind="kitchen-magnet"[^>]*'
                             r'data-magnet="fridge" data-toy-size="20"[^>]*>(.*?)</g>', html)
        self.assertEqual([letter for letter, _ in letters], ["y", "b1", "b2", "a", "z"])
        for _, images in letters:
            self.assertEqual(re.findall(r'data-toy-frame="([^"]+)"', images),
                             ["Stuck", "RestingA", "GrabbedA"] + ["DroppedA"] * 8)
        magnet_bank = json.loads(re.search(r'id="magnet-audio">(.*?)</script>', html)[1])
        self.assertEqual([len(magnet_bank[action]) for action in ("pickup", "drop")], [3, 3])
        # The room's floor names the short ledges that Area_Kitchen::RealInitArea appends followed by the mapped Kitchen ledges.
        self.assertEqual(
            re.search(r'data-room-ledges="([^"]+)"', html)[1],
            "712,54,832,74;641,164,704,184;295,170,437,190;0,192,56,212;340,124,668,144;826,164,888,184;928,136,1024,156",
        )
        self.assertEqual(html.count("<image data-chair-frame="), 12)
        self.assertEqual(html.count("<template data-food-portion="), 7)
        self.assertIn('data-food-portion="treat"', html)
        self.assertIn('data-food-portion="veggies-food-bowl"', html)
        self.assertIn('data-chair-frame="11" transform="translate(314 47)" x="187" y="284"', html)
        groups = {"chair-drop-": "6,42", "chair-sit-": "42,42", "suckle-start-": "42,16", "suckle-a-": "16,16",
                  "suckle-b-": "16,16", "suckle-end-": "16,42", "chair-lift-": "42,6"}
        # The page makes these groups from the live frames' list and works out the points of the balls the form names
        # for every frame it shows, the suckle ball and the head's ball among them (babyz/live-drawing.md#on-the-pages).
        live = json.loads(re.search(r'<script type="application/json" id="baby-live">(.*?)</script>', html)[1])
        frames = {name: data for name, _, data in live["groups"]}
        self.assertEqual((live["ballPoints"]["data-suckle-ball"], live["ballPoints"]["data-head-ball"]), (123, 63))

        def frame_count(prefix: str) -> int:
            return sum(name.startswith(prefix) and name[len(prefix):].isdigit() for name in frames)

        for action, count in ((506, 19), (507, 16), (508, 18)):
            self.assertEqual(frame_count(f"chair-{action}-"), count)
            self.assertEqual(frames[f"chair-{action}-8"]["data-cue-mask"], "4")
        for prefix, states in groups.items():
            with self.subTest(prefix=prefix):
                self.assertEqual(frames[f"{prefix}0"]["data-states"], states)
        # Action 435 has 26 frames, 433 16, 466 and 467 9 each, 62 13, 651 16 and 442 26.
        counts = {prefix: frame_count(prefix) for prefix in groups}
        self.assertEqual(counts, {"chair-drop-": 26, "chair-sit-": 16, "suckle-start-": 9, "suckle-a-": 13,
                                  "suckle-b-": 16, "suckle-end-": 9, "chair-lift-": 26})
        # Action 62 plays one of the five suckle sounds after its third frame.
        self.assertEqual(frames["suckle-a-3"]["data-sound"], "2395,2396,2397,2398,2399")
        bottle = re.search(r'<g id="milk-bottle" [^>]*>', html)[0]
        for attribute in ('role="img"', 'aria-label="Milk Bottle"', 'data-toy-class="10043"', 'data-hold-ball="0,4"'):
            self.assertIn(attribute, bottle)
        self.assertIn('data-fullness="50" data-fatness="50" data-last-meal-time="0"', html)
        # The spoon feeding: action 443's 19 frames, the layered chew, the Spoon with a full pose for each food of the
        # refrigerator and the food closet that gives it (babyz/feeding.md#the-spoon-in-the-browser).
        self.assertEqual((frames["spoon-bite-0"]["data-states"], frame_count("spoon-bite-")), ("42,42", 19))
        self.assertEqual([frame_count(f"chair-444-{script}-") for script in range(5)], [24, 24, 16, 16, 24])
        self.assertIn('<g id="layered-chew" data-frames="12,12,11,11,11,11,8,8,8"><g data-layer-frame="2" '
                      'data-sound="2400,2401,2402,2403,2404" data-script="0"></g>', html)
        self.assertIn('<g data-layer-frame="1" data-sound="2410,2411,2412,2413,2414" data-script="8"></g>', html)
        spoon = re.search(r'<g id="spoon" [^>]*>', html)[0]
        for attribute in ('role="img"', 'aria-label="Spoon"', 'data-toy-class="10071"', 'display="none"'):
            self.assertIn(attribute, spoon)
        self.assertIn('<g id="spoon-live" data-model=', html)
        spoon_start = html.index('id="spoon"')
        spoon_html = html[spoon_start:html.index("</svg>", spoon_start)]
        self.assertEqual(re.findall(r'data-spoon-pose="([\w-]+)"', spoon_html),
                         ["empty", "bitten", "full-veggies-food-bowl", "full-banana-food-jar", "full-carrot-food-jar",
                          "full-peas-food-jar", "full-bowl-of-meat-with-gravy", "full-oatmeal-food-bowl",
                          "full-treat"])
        self.assertIn('id="kitchen-closet" viewBox="0 0 1024 768" data-open="false" data-opening="681,210,923,358" '
                      'data-closing="681,210,707,358;850,210,862,358;906,210,923,358" '
                      'data-slots="698,220,751,264;751,217,804,261;804,214,857,258;', html)
        # The first position shows the first six of the twelve stock toys plus six restored utensils (18 entries total).
        # The buttons move it a row at a time to the limit, five positions in all, and each toy is drawn in every slot
        # one of them brings it to.
        items = re.findall(r'<use data-closet-item="([\w-]+)" data-slot="(\d)" data-entry="(\d+)"', html)
        self.assertEqual([(toy, slot) for toy, slot, entry in items if slot == entry],
                         [("spoon", "0"), ("sponge", "1"), ("rag", "2"), ("milk-bottle", "3"), ("peas-food-jar", "4"),
                          ("carrot-food-jar", "5")])
        self.assertEqual(sorted({(int(entry), toy) for toy, _, entry in items})[6:],
                         [(6, "banana-food-jar"), (7, "veggies-food-bowl"), (8, "bowl-of-meat-with-gravy"),
                          (9, "oatmeal-food-bowl"), (10, "cracker-box"), (11, "cookie-jar"),
                          (12, "blue-sippy-cup"), (13, "green-sippy-cup"), (14, "purple-sippy-cup"),
                          (15, "green-spoon"), (16, "white-spoon"), (17, "wooden-spoon")])
        self.assertEqual(len(items), 30)
        # The right cabinet door opens with one of env_cabintetopen00, 01, 08 and 09 and shuts with one of
        # env_cabinetclose00, 02 and 13.
        door = json.loads(re.search(r'id="kitchen-door-audio">(.*?)</script>', html)[1])
        self.assertEqual((len(door["clips"]), door["open"], door["close"]), (7, [0, 1, 2, 3], [4, 5, 6]))
        # The Spoon's, Milk Bottle's, Sponge's, Rag's, the two treat boxes', the six foods' and the six restored
        # utensils' entries hold the closet's category: a gentle release over EntireArea puts them back.
        self.assertIn('data-columns="3" data-limit="5" data-keeps="banana-food-jar,blue-sippy-cup,'
                      'bowl-of-meat-with-gravy,carrot-food-jar,cookie-jar,cracker-box,green-sippy-cup,green-spoon,'
                      'milk-bottle,oatmeal-food-bowl,peas-food-jar,purple-sippy-cup,rag,sponge,spoon,'
                      'veggies-food-bowl,white-spoon,wooden-spoon" data-drop="681,210,923,358">', html)
        self.assertEqual(sorted(set(re.findall(r'<use data-closet-item="[\w-]+" data-slot="\d" '
                                                r'data-entry="\d+" data-takes="([\w-]+)"', html))),
                         ["banana-food-jar", "blue-sippy-cup", "bowl-of-meat-with-gravy", "carrot-food-jar",
                          "cookie-jar", "cracker-box", "green-sippy-cup", "green-spoon", "milk-bottle",
                          "oatmeal-food-bowl", "peas-food-jar", "purple-sippy-cup", "rag", "sponge", "spoon",
                          "veggies-food-bowl", "white-spoon", "wooden-spoon"])
        # The first fill's Cracker Box is carried at its saved rectangle, (805, 376)-(892, 438), with RestingA,
        # GrabbedA and the 15 frames of DroppedA, and a new box's size. Its four crackers come as hidden models, each
        # with RestingA, GrabbedA and the 11 frames of DroppedA and edible at 100
        # (babyz/toys.md#the-cracker-box-and-the-cookie-jar).
        box = re.search(r'<svg class="movable-toy" viewBox="0 0 1024 768"><g id="kitchen-cracker-box" '
                        r'data-toy-kind="cracker-box" tabindex="0" role="button" aria-label="Cracker Box" '
                        r'aria-pressed="false" data-room="Kitchen" data-toy-size="100" [^>]*'
                        r'transform="translate\(563 107\)">(.*?)</g></svg>', html)[1]
        frames = re.findall(r'data-toy-frame="(\w+)"', box)
        self.assertEqual([frames.count(group) for group in ("RestingA", "GrabbedA", "DroppedA")], [1, 1, 15])
        crackers = check_treat_models(self, html, "cracker", "1024 768")
        for number, cracker in enumerate(crackers, 1):
            with self.subTest(cracker=number):
                frames = re.findall(r'data-toy-frame="(\w+)"', cracker)
                self.assertEqual([frames.count(group) for group in ("RestingA", "GrabbedA", "DroppedA")], [1, 1, 11])
        # The box plays one of its two pickups, and one of its four drops for a slow drop, a contact and a new treat,
        # and a cracker global slot 26 or 27 for each.
        toy_sounds = json.loads(re.search(r'id="kitchen-toy-audio">(.*?)</script>', html)[1])
        self.assertEqual((toy_sounds["crackerBox"]["drop"], toy_sounds["crackerBox"]["pickup"],
                          len(toy_sounds["crackerBox"]["clips"]), len(toy_sounds["pickup"]["clips"])),
                         ([0, 1, 2, 3], [4, 5], 6, 2))
        self.assertIn("Press the top of the cracker box to take out a cracker.", html)
        # The Cookie Jar, which the first fill does not place, comes as a hidden model with RestingA, GrabbedA, the 10
        # frames of DroppedA, FloorLidOpen and a new jar's size, and its cookie as a hidden model with RestingA,
        # GrabbedA and the 13 frames of DroppedA, edible at 100. The jar plays one of its four pickups, and one of its
        # eight drops for a slow drop, a contact and a new cookie.
        jar = re.search(r'<svg class="movable-toy" display="none" viewBox="0 0 1024 768"><g id="kitchen-cookie-jar" '
                        r'data-toy-kind="cookie-jar" tabindex="0" role="button" aria-label="Cookie Jar" '
                        r'aria-pressed="false" data-room="Kitchen" data-toy-size="100" [^>]*'
                        r'transform="[^"]*">(.*?)</g></svg>', html)[1]
        frames = re.findall(r'data-toy-frame="(\w+)"', jar)
        self.assertEqual([frames.count(group) for group in ("RestingA", "GrabbedA", "DroppedA", "FloorLidOpen")],
                         [1, 1, 10, 1])
        cookie, = check_treat_models(self, html, "cookie", "1024 768")
        frames = re.findall(r'data-toy-frame="(\w+)"', cookie)
        self.assertEqual([frames.count(group) for group in ("RestingA", "GrabbedA", "DroppedA")], [1, 1, 13])
        self.assertEqual((toy_sounds["cookieJar"]["drop"], toy_sounds["cookieJar"]["pickup"],
                          len(toy_sounds["cookieJar"]["clips"])), (list(range(8)), [8, 9, 10, 11], 12))
        self.assertIn("Press the top of the jar to open or shut its lid", html)
        # The Sponge can scrub a stain and play any of its six wipes (babyz/toys.md#the-sponge).
        from tools.babyz.petz_shared_toys import PETZ_TOYS_DIR
        sponge = re.search(r'<svg class="movable-toy" display="none" viewBox="0 0 1024 768"><g id="kitchen-sponge" '
                           r'data-toy-kind="sponge" [^>]*data-room="Kitchen" data-toy-size="100" [^>]*>(.*?)</g></svg>',
                           html)[1]
        frames = re.findall(r'data-toy-frame="(\w+)"', sponge)
        petz_sponge = (PETZ_TOYS_DIR / "Sponge/sprites/SPON_S1.spr").is_file()
        self.assertEqual([frames.count(group) for group in ("RestingA", "GrabbedA", "DroppedA", "Scrubbing")],
                         [1, 1, 6, 6] if petz_sponge else [1, 8, 21, 15])
        self.assertEqual(len(frames), 14 if petz_sponge else 45)
        sounds = json.loads(re.search(r'id="kitchen-toy-audio">(.*?)</script>', html)[1])
        self.assertEqual((sounds["sponge"]["own"], sounds["sponge"]["wipe"], len(sounds["sponge"]["clips"]),
                          sounds["plastic"]["contact"]), ([0, 1, 2, 3, 4], [5, 6, 7, 8, 9, 10], 11, [0, 1, 2]))
        # The Rag's model holds RestingA, GrabbedA, the ten frames of DroppedA and the ten of Scrubbing, without a size,
        # which each copy draws. The page plays one of its five drops for a pickup and a slow drop, one of its six
        # wipes for a scrub and flavor 8's contact (babyz/toys.md#the-rag).
        rag = re.search(r'<svg class="movable-toy" display="none" viewBox="0 0 1024 768"><g id="kitchen-rag" '
                        r'data-toy-kind="rag" [^>]*data-room="Kitchen" [^>]*transform="[^"]*">(.*?)</g></svg>', html)[1]
        frames = re.findall(r'data-toy-frame="(\w+)"', rag)
        self.assertEqual([frames.count(group) for group in ("RestingA", "GrabbedA", "DroppedA", "Scrubbing")],
                         [1, 1, 10, 10])
        self.assertEqual((sounds["rag"]["own"], sounds["rag"]["wipe"], len(sounds["rag"]["clips"])),
                         ([0, 1, 2, 3, 4], [5, 6, 7, 8, 9, 10], 11))
        self.assertIn("hold it over the baby to give the baby a wipe.", html)
        self.assertEqual(re.findall(r'data-food-kind="([\w-]+)" data-food-model=""', html),
                         ["peas-food-jar", "bowl-of-meat-with-gravy", "oatmeal-food-bowl"])
        self.assertEqual(len(re.findall(r'<g data-food="(?:peas-food-jar|bowl-of-meat-with-gravy|oatmeal-food-bowl)" '
                                        r'data-places="\[\[1,', html)), 3)
        self.assertEqual(html.count('<g data-closet-button="up" data-hit="872,246,902,279">'), 1)
        self.assertEqual(html.count('<g data-closet-button="down" data-hit="872,281,902,315">'), 1)


if __name__ == "__main__":
    unittest.main()
