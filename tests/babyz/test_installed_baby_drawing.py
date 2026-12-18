"""The frame a fresh Nursery baby shows sitting on the floor, drawn live with the shared ball renderer
(web/babyz/ball-model-drawing.mjs) against the prepared picture the Nursery page shows, from a supplied Babyz
installation (babyz/live-drawing.md).

The outline cases read the original's code that outlines a ball drawing, at the addresses the page cites under the
outline around the baby: the instructions as hex rows, the exported routines and the vtable slots that reach them.

Run with `BABYZ_GAME_DIR` set: `python -m unittest tests.babyz.test_installed_baby_drawing`. Nothing is written to the
installation.
"""
from hashlib import sha256
import os
from pathlib import Path
import re
import struct
import unittest

import pefile

from server.petz.assets import PeFile
from server.petz.textures import indexed_bitmap
from tests.babyz.test_baby_drawing import all_records, converted_entry, entry_frame, live_frame, prepared_frame
from tests.babyz.test_doll_drawing import NODE, live_pictures
from tools.babyz.nursery_inventory import NURSERY_MODULE
from tools.babyz.nursery_preview import DOLLS
from tools.babyz.pose_preview import entry_pose_view
from tools.babyz.room_inventory import ROOMS

GAME_DIR = os.environ.get("BABYZ_GAME_DIR")
EXE = "Babyz.exe"
TOYZ = "Resource/Toyz/"
FINGERPRINTS = {
    EXE: "0635926f62be3d7acb9294ff681b71c6f7e9a1d3a5a0b3c288845b564a8e8690",
    TOYZ + "Rattle.toy": "211885fa454e8c55435f17bb6967e94bf1ff2087071074b7e1d32f9069f26291",
    TOYZ + "Spoon.toy": "355273f25386a013f2c4e1e60954c1af34c4edc5bf025754aab40c6c2c3cb9f2",
    TOYZ + "Food Blob.toy": "df07f1a3598957088ab6a872515e47e08d20587ca4dedb019b9f1e9993e58927",
    TOYZ + "Medicine Dropper.toy": "e2bde67bcfd0eebb8b3a7fcfdc04190bfd33fdd6b94356ba38e22d72b742021f",
    TOYZ + "Milk Bottle.toy": "27258ad17294331b4b6687c7686d009ae09ea56c2025ddfa06779a2f32f92458",
    TOYZ + "Panda Bear.toy": "d186a1e504dae97dee0b2cdcc86a42e0bbfcb373695f7237499cf2a0d4c2a782",
    TOYZ + "Pink Rag Doll.toy": "543ab7650afcc90f1047543fe43632f39aad05ae63c7bb5c3601663fa0c0d7f4",
    TOYZ + "Brown Rag Doll.toy": "f06cc8fbe383e56f04de36d7ad0210c0eff22c2c03633aef60e43fbe6e18536a",
    TOYZ + "Clown Doll.toy": "0ae4cff7deb39b2465dfaa51f206fd8a7f5cc5c00a638495f2dfddec004e947e",
    TOYZ + "Teddy Bear.toy": "4dd1c58c0d7dbcaeabfeeab660e582fee360aa98182058f40466b01a71210a60",
    TOYZ + "Big Teddy Bear.toy": "1aa80dd213ef5132f3210f37f1799acc219113ddcb5499d12788450cb14793d4",
}
# A toy module's own InitToyExtraCode, which its sprite's vtable holds in slot +0x3e8.
TOY_INIT = 0x10001120
# The value each doll's routine stores at sprite offset 0x3e08 before it calls Sprite_Doll::InitToyExtraCode. The Big
# Teddy Bear's stores none.
DOLL_VALUES = {"Panda Bear": 0x5b, "Pink Rag Doll": 0x5d, "Brown Rag Doll": 0x5e, "Clown Doll": 0x5c,
               "Teddy Bear": 0x59, "Big Teddy Bear": None}
CODE = (
    # XDrawPort::XCopyBitsWithOutline moves the rectangle it copies from by the point at 0xc of its own port and the one
    # it copies to by that of the other port, and cuts each to its port's width and height, before it walks them.
    (EXE, 0x478f9f, "8b459883c00c508d4dc0e8224800008b4d0883c10c518d4dd4e8134800008b559883c2148955b8837dc0007d108b"
                    "45d42b45c08945d4c745c000000000837dc4007d108b4dd82b4dc4894dd8c745c4000000008b55b88b45c83b027e"
                    "188b4db88b112b55c88b45dc03c28945dc8b4db88b118955c88b45b88b4dcc3b48047e1a8b55b88b42042b45cc8b"
                    "4de003c8894de08b55b88b42048945cc8b4d0883c114894db4837dd4007d108b55c02b55d48955c0c745d4000000"
                    "00837dd8007d108b45c42b45d88945c4c745d8000000008b4db48b55dc3b117e188b45b48b082b4ddc8b55c803d1"
                    "8955c88b45b48b08894ddc8b55b48b45e03b42047e1a8b4db48b51042b55e08b45cc03c28945cc8b4db48b510489"
                    "55e0"),
    # For its fifth argument it makes its row pass. The pass starts at the rectangle's left pixel in its bottom row,
    # which lies the port's height less the rectangle's bottom rows into the port's bits, and sets its flag once. A
    # source pixel of index 0xfd with the flag clear writes 0xf4 one pixel back in the destination and sets the flag.
    # Another pixel takes 0xf4 with the flag set and its own index otherwise, and clears the flag. The next row, a
    # stride on, goes on with the flag as the row before left it.
    (EXE, 0x479114, "837d18000f846e0200008b45c82b45c08b4d988b511c2bd08955fc8b45dc2b45d48b4d088b511c2bd08955f48b45"
                    "988b4818894db08b55b02b55cc8b45980faf501c0355c08955e88b4d088b51188955ac8b45ac2b45e08b4d080faf"
                    "411c0345d48945f88b55988b82940000000345e88945d08b4d088b91940000000355f88955ecc645bc018b45cc2b"
                    "45c48945f0eb098b4df083e901894df0837df0000f84910000008b55c82b55c08955e4eb1b8b45e483e8018945e4"
                    "8b4dd083c101894dd08b55ec83c2018955ec837de400744e8b45d033c98a0881f9fd000000751a8b55bc81e2ff00"
                    "000085d275078b45ecc640fff4c645bc01eb238b4dbc81e1ff00000085c974088b55ecc602f4eb0a8b45ec8b4dd0"
                    "8a118810c645bc00eb918b45d00345fc8945d08b4dec034df4894dece95cffffff"),
    # For its sixth argument it makes its column pass, from the same pixel. The pass walks each column a stride at a
    # time and the columns from the left, writes 0xf4 one stride back, and copies nothing.
    (EXE, 0x479249, "837d1c000f84340100008b55cc2b55c48b45988b481c0fafcaf7d983c101894dfc8b55cc2b55c48b45088b481c0f"
                    "afcaf7d983c101894df48b55988b42188945a88b4da82b4dcc8b55980faf4a1c034dc0894de88b45088b4818894d"
                    "a48b55a42b55e08b45080faf501c0355d48955f88b4d988b91940000000355e88955d08b45088b8894000000034d"
                    "f8894decc645bc018b55c82b55c08955f0eb098b45f083e8018945f0837df0000f848e0000008b4dcc2b4dc4894d"
                    "e4eb218b55e483ea018955e48b45988b4dd003481c894dd08b55088b45ec03421c8945ec837de40074458b4dd033"
                    "d28a1181fafd000000751e8b45bc25ff00000085c0750c8b4d088b55ec2b511cc602f4c645bc01eb168b45bc25ff"
                    "00000085c074068b4decc601f4c645bc00eb948b55d00355fc8955d08b45ec0345f48945ece95fffffff"),
    # XCopyBitsWithOutlineAndMask makes the same two passes for its seventh and eighth arguments. Each writes 0xf4
    # only where the mask port, its second argument, holds 0xfd at the pixel the pass reads.
    (EXE, 0x479818, "837d20000f84810300008b45ac2b45a48b8d6cffffff8b511c2bd08955fc8b45c42b45bc8b4d088b511c2bd08955"
                    "e48b45f02b45e88b4d0c8b511c2bd08955d08b856cffffff8b4818894d908b55902b55b08b856cffffff0faf501c"
                    "0355a48955d48b4d088b511889558c8b458c2b45c88b4d080faf411c0345bc8945f88b550c8b42188945888b4d88"
                    "2b4df48b550c0faf4a1c034de8894db88b856cffffff8b8894000000034dd4894db48b55088b82940000000345f8"
                    "8945d88b4d0c8b91940000000355b88955e0c645a0018b45b02b45a88945dceb098b4ddc83e901894ddc837ddc00"
                    "0f84ce0000008b55ac2b55a48955cceb248b45cc83e8018945cc8b4db483c101894db48b55d883c2018955d88b45"
                    "e083c0018945e0837dcc0074798b4db433d28a1181fafd00000075288b45a025ff00000085c075168b4de033d28a"
                    "1181fafd00000075078b45d8c640fff4c645a001eb3d8b4da081e1ff00000085c974228b55e033c08a023dfd0000"
                    "0075088b4dd8c601f4eb0a8b55d88b45b48a08880aeb0a8b55d88b45b48a08880ac645a000e95dffffff8b55b403"
                    "55fc8955b48b45d80345e48945d88b4de0034dd0894de0e91fffffff"),
    (EXE, 0x4799d2, "837d24000f84c20100008b55b02b55a88b856cffffff8b481c0fafcaf7d983c101894dfc8b55b02b55a88b45088b"
                    "481c0fafcaf7d983c101894de48b55f42b55ec8b450c8b481c0fafcaf7d983c101894dd08b956cffffff8b421889"
                    "45848b4d842b4db08b956cffffff0faf4a1c034da4894dd48b45088b4818894d808b55802b55c88b45080faf501c"
                    "0355bc8955f88b4d0c8b511889957cffffff8b857cffffff2b45f48b4d0c0faf411c0345e88945b88b956cffffff"
                    "8b82940000000345d48945b48b4d088b91940000000355f88955d88b450c8b8894000000034db8894de0c645a001"
                    "8b55ac2b55a48955dceb098b45dc83e8018945dc837ddc000f84c80000008b4db02b4da8894dcceb308b55cc83ea"
                    "018955cc8b856cffffff8b4db403481c894db48b55088b45d803421c8945d88b4d0c8b55e003511c8955e0837dcc"
                    "0074678b45b433c98a0881f9fd000000752e8b55a081e2ff00000085d2751b8b45e033c98a0881f9fd000000750c"
                    "8b55088b45d82b421cc600f4c645a001eb258b4da081e1ff00000085c974148b55e033c08a023dfd00000075068b"
                    "4dd8c601f4c645a000e963ffffff8b55b40355fc8955b48b45d80345e48945d88b4de0034dd0894de0e925ffffff"),
    # XBallz::HandleOutlineDraw, whole. Without a sprite it copies the first port with its outline when the frame has
    # no part yet, and the second port with the first as its mask otherwise. With a sprite and an outline byte it
    # copies the first port with its outline at count 0. At count 1 it first lays the second port on the first, then
    # copies the second with the first as its mask and fills it with 0xfd again. At a higher count it copies nothing.
    # It then draws the sprite on the given port, adds one to the count and answers the second port.
    (EXE, 0x48c1db, "558bec51894dfc837d0c000f85910000008b45fc83b800d900000075398b4d0833d28a9106010000528b450833c9"
                    "8a88050100005168fd0000008b5514528b4514508b4d18518b55fc8b8a04d90000e833cdfeffeb458b450833c98a"
                    "8806010000518b550833c08a82050100005068fd0000008b4d14518b5514528b4514508b4dfc8b9104d90000528b"
                    "4518508b4dfc8b8908d90000e85ed2feff33c0e9960100008b550833c08a820501000085c0754f8b4d0833d28a91"
                    "0601000085d275408b45088b4d0c3b885001000075148b5518528b450c8b108b4d0cff9288000000eb168b451050"
                    "8b4d18518b550c8b028b4d0cff90800000008b4518e9380100008b4dfc83b900d9000000753c8b550833c08a8206"
                    "010000508b4d0833d28a91050100005268fd0000008b4514508b4d14518b5518528b45fc8b8804d90000e844ccfe"
                    "ffe99a0000008b4dfc83b900d90000010f858a00000068fd0000008b5514528b4514508b4dfc8b9104d90000528b"
                    "45fc8b8808d90000e865c9feff8b4d0833d28a9106010000528b450833c98a88050100005168fd0000008b551452"
                    "8b4514508b4d14518b55fc8b8204d90000508b4d18518b55fc8b8a08d90000e837d1feff68fd0000008b4514508b"
                    "4dfc8b8908d900008b55fc8b8208d900008b10ff52188b45088b4d0c3b885001000075148b5518528b450c8b108b"
                    "4d0cff9288000000eb168b4510508b4d18518b550c8b028b4d0cff90800000008b4dfc8b9100d9000083c2018b45"
                    "fc899000d900008b4dfc8b8108d900008be55dc21400"),
    # XBallz::DisplayBallzFrame clears the count of parts. It reads the two bytes of the ball state, fills both of its
    # ports with 0xfd, keeps the port it was given and goes on in its first.
    (EXE, 0x48c55a, "c78000d9000000000000"),
    (EXE, 0x48c9a7, "8b4d1033d28a910501000085d275138b451033c98a880601000085c90f84d5050000"),
    (EXE, 0x48cf3a, "68fd0000008b450c508b8d74f0ffff8b8904d900008b9574f0ffff8b8204d900008b10ff521868fd0000008b450c"
                    "508b8d74f0ffff8b8908d900008b9574f0ffff8b8208d900008b10ff52188b4508898514fdffff8b8d74f0ffff8b"
                    "9104d90000895508"),
    # It hands HandleOutlineDraw a sprite from five places, each time going on in the port that returns. The sprite
    # that the state's list keeps at 0x18 goes before the first ball of a body area that the area table flags, with
    # stack draw 1, and again once as many such balls as the species counts at 0x70 have come, with stack draw 2.
    (EXE, 0x48d21e, "8a04d5f4c36c00"),
    (EXE, 0x48d264, "8b4d108b91080100008b4218898514f1ffff83bd14f1ffff0074388b4d108b91080100008b4218898510f1ffff8b"
                    "8d14fdffff518b550c526a018b8510f1ffff508b4d10518b8d74f0ffffe827efffff894508"),
    (EXE, 0x48d2b7, "8b9574f0ffff8b82840100008b4870898d0cf1ffff8b951cfdffff3b950cf1ffff755ac68518fdffff018b45108b"
                    "88080100008b5118899508f1ffff83bd08f1ffff0074388b45108b88080100008b5118899504f1ffff8b8514fdff"
                    "ff508b4d0c516a028b9504f1ffff528b4510508b8d74f0ffffe8aaeeffff894508"),
    # The sprite that the state's list holds for an omitted ball and the one it holds for a drawn ball, each read at
    # 0xc of the ball's entry of 16 bytes, and the state's sprite at the state's ball.
    (EXE, 0x48d4bd, "8b45108b88080100008b959cf2ffffc1e2048b018b4c100c898de8f0ffff8b9514fdffff528b450c506a008b8de8"
                    "f0ffff518b5510528b8d74f0ffffe8ddecffff894508"),
    (EXE, 0x48dbb0, "8b45108b88080100008b959cf2ffffc1e2048b018b4c100c898d9cf0ffff8b9514fdffff528b450c506a008b8d9c"
                    "f0ffff518b5510528b8d74f0ffffe8eae5ffff894508"),
    (EXE, 0x48dc1c, "6a008b55108b8250010000508b4d10518b8d74f0ffffe8a4e5ffff894508"),
    # After the last ball it calls it without a sprite when either byte is set.
    (EXE, 0x48df50, "8b551033c08a820501000085c0750f8b4d1033d28a910601000085d2741e8b8514fdffff508b4d0c516a006a008b"
                    "5510528b8d74f0ffffe84fe2ffff"),
    # XBallz::SetStackedSprite switches on the stack mode it is given. For 0 it stores the sprite at 0xc of the given
    # ball's entry in the list at 0x108 of the ball state. For 1 it stores it at 0x18 of the list.
    (EXE, 0x484d1d, "8b45108945d8837dd800740f837dd8010f8480010000e92e020000"),
    (EXE, 0x484df2, "8b55088b82080100008b4d14c1e1048b1003d18955e8"),
    (EXE, 0x484e77, "8b55e88b450c89420c"),
    (EXE, 0x484eb3, "8b45088b880801000083c10c894de0"),
    (EXE, 0x484f2f, "8b4de08b550c89510c"),
    # ScriptSprite::SetControlSprite ends by handing it the ball state at 0x387c, the sprite, and the stack mode and
    # the ball it was given itself. CharacterSprite::AttachSprite passes its eighth argument and its second on as
    # those two, through slot +0x170.
    (EXE, 0x4d6222, "8b45d48b8818370000894dd88b5514528b4510508b4d08518b55d481c27c380000528b4dd8e8c8eafaff"),
    (EXE, 0x5d80b0, "8b4518508b4d0c518b5524528b452025ff000000f7d81bc0f7d848508b4d08518b55d48b028b4dd4ff9070010000"),
    # BabyStatePickUpSprite::Execute attaches the toy the baby picks up with 0 as the eighth argument.
    (EXE, 0x55ca5b, "6a006a016a006aff6a006a006a148b55e88b028b4de8ff9054010000508b8ddcfeffff518b55e88b028b4de8ff90"
                    "9c040000"),
    # XStage::Draw and XSprite::DrawStacked call a sprite's Draw with the sprite's rectangle at 0x140 as its second
    # argument. BabySprite::Draw and ToySprite3D::Draw pass theirs on to ScriptSprite::Draw, which hands that
    # rectangle and the ball state at 0x387c to DisplayBallzFrame.
    (EXE, 0x4f780d, "6a008b450c508b4d0881c140010000518d55f0528b45088b108b4d08ff9284000000"),
    (EXE, 0x4f407e, "8b55fc81c240010000528b45fc0540010000508b4dfc8b118b4dfcff9284000000"),
    (EXE, 0x5887a7, "8b45fc83b814520000007e02eb188b4d14518b5510528b450c508b4d08518b4dfce83e38f5ff"),
    (EXE, 0x67d482, "8b4514508b4d10518b550c528b4508508b4dfce871ebe5ff"),
    (EXE, 0x4dc020, "8b55f881c27c380000528b450c508b4d10518b4dfce8df03fbff"),
    # The four routines of Babyz.exe that set the two bytes, 0x3981 and 0x3982 of the sprite: InitBabySprite, the start
    # of Sprite_Doll::InitToyExtraCode, Sprite_Bunny::InitToyExtraCode and Sprite_Clot_More::InitToy.
    (EXE, 0x5831d2, "8b857cf8ffffc68081390000018b8d7cf8ffffc6818239000001"),
    (EXE, 0x69c6c9, "558bec83ec08894df88b45f8c68081390000018b4df8c6818239000001"),
    (EXE, 0x621ef3, "8b55c4c68281390000018b45c4c6808239000001"),
    (EXE, 0x69a06d, "8b85ecfeffffc68081390000018b8decfeffffc6818239000001"),
    # ToySprite::InitToy calls slot +0x3e8 with its two arguments.
    (EXE, 0x679148, "8b450c508a4d08518b55fc8b028b4dfcff90e8030000"),
    # BallState's assignment copies 0x160 bytes through the thunk of memcpy, and its copy constructor assigns.
    (EXE, 0x480977, "68600100008b5508528b45cc50e86146230083c40c"),
    (EXE, 0x6b4fea, "ff2534846c00"),
    (EXE, 0x480c3a, "8b4508508b4ddce81cfdffff"),
    # XBallz::Snapshot and SnapshotPortrait copy the state they are given and draw the copy with DisplayBallzFrame.
    (EXE, 0x490fbf, "8b4508508d8d78feffffe888fbfeff"),
    (EXE, 0x491362, "8d8578feffff508d8d58feffff518b55dc528b8d14feffffe89ab0ffff"),
    (EXE, 0x49154b, "8b4508508d8d78feffffe8fcf5feff"),
    (EXE, 0x491966, "8d8d78feffff518d9558feffff528b45dc508b8da0fdffffe896aaffff"),
    # BallState::Clear zeroes 0x160 bytes through the thunk of memset. ScriptSprite::InitScriptSprite clears the state
    # at 0x387c.
    (EXE, 0x4806a5, "68600100006a008b55e052e8f348230083c40c"),
    (EXE, 0x6b4fa8, "ff259c836c00"),
    (EXE, 0x4d0d2f, "8b4dac81c17c380000e853f9faff"),
    # The Rattle's own routine ends with the two writes on both of its paths. The Spoon's, the Food Blob's and the
    # Medicine Dropper's make them straight after their first call.
    (TOYZ + "Rattle.toy", 0x10001177, "0f84ef000000"),
    (TOYZ + "Rattle.toy", 0x1000126c, "b001c786083e00005a0000008886813900008886823900005e83c408c20800"),
    (TOYZ + "Spoon.toy", TOY_INIT, "568bf16a0068844500008b066804730010ff90240400008b16b0018bce888681390000"
                                   "888682390000"),
    (TOYZ + "Food Blob.toy", TOY_INIT, "568bf16a0068944500008b066808730010ff9024040000b001888681390000"
                                       "888682390000"),
    (TOYZ + "Medicine Dropper.toy", TOY_INIT, "568bf16a0068844500008b066808730010ff9024040000b001888681390000"
                                              "888682390000"),
    # A doll's own routine runs straight from its start to its call of the import at 0x1000202c.
    *((f"{TOYZ}{toy}.toy", TOY_INIT, "53568bf168cc45000068047300108b06"
       + ("" if value is None else f"c786083e0000{value:02x}000000")
       + "ff90400400008b4c24108b5c240c51538bceff152c200010") for toy, value in DOLL_VALUES.items()),
)
DRAW = "?Draw@{}@@UAEXPAU?$XTRect@HJ@@0PAVXDrawPort@@W4EStackDraw@@@Z"
DRAW_STACKED = "?DrawStacked@XSprite@@UAEXPAVXDrawPort@@W4EStackDraw@@@Z"
DOLL_INIT = "?InitToyExtraCode@Sprite_Doll@@UAEX_NPAVHost@@@Z"
CONTROL = "?SetControlSprite@ScriptSprite@@UAEPAV1@PAV1@W4EShiftMode@@W4EStackMode@@HH@Z"
ATTACH = "?AttachSprite@CharacterSprite@@UAEXPAVAlpoSprite@@H_NW4E3DToyAttach@@H01W4EStackMode@@@Z"
EXPORTS = {
    "?XCopyBitsWithOutline@XDrawPort@@QAEXPAV1@PBU?$XTRect@HJ@@1HHH@Z": 0x478f62,
    "?XCopyBitsWithOutlineAndMask@XDrawPort@@QAEXPAV1@0PBU?$XTRect@HJ@@11HHH@Z": 0x4794d4,
    "?XCopyBitsTransparent@XDrawPort@@QAEXPAV1@PBU?$XTRect@HJ@@1H@Z": 0x478cbd,
    "?HandleOutlineDraw@XBallz@@QAEPAVXDrawPort@@PBVBallState@@PAVXSprite@@W4EStackDraw@@ABU?$XTRect@HJ@@PAV2@@Z":
        0x48c1db,
    "?DisplayBallzFrame@XBallz@@QAEXPAVXDrawPort@@PBU?$XTRect@HJ@@PAVBallState@@@Z": 0x48c419,
    "?SetStackedSprite@XBallz@@QAEXAAVBallState@@PAVXSprite@@W4EStackMode@@H@Z": 0x484d14,
    CONTROL: 0x4d5f6d,
    ATTACH: 0x5d7cea,
    "?Execute@BabyStatePickUpSprite@@UAEXAAVCharacterSprite@@_N1@Z": 0x55c443,
    "?Draw@XStage@@QAEXPAVXSprite@@PAVXDrawPort@@AAVXRegion@@@Z": 0x4f7687,
    DRAW_STACKED: 0x4f406f,
    DRAW.format("BabySprite"): 0x5887a0,
    DRAW.format("ToySprite3D"): 0x67d47b,
    DRAW.format("ScriptSprite"): 0x4dc00b,
    "?GetDrawRect@XSprite@@UBEABU?$XTRect@HJ@@XZ": 0x42c660,
    "?InitBabySprite@BabySprite@@UAEXABVLoadInfo@@PAD11_N2@Z": 0x58261f,
    DOLL_INIT: 0x69c6c9,
    "?InitToyExtraCode@Sprite_Bunny@@UAEX_NPAVHost@@@Z": 0x621d0b,
    "?InitToy@Sprite_Clot_More@@UAEX_NPAVHost@@@Z": 0x699f27,
    "?InitToy@ToySprite@@UAEX_NPAVHost@@@Z": 0x6790e7,
    "??4BallState@@QAEAAV0@ABV0@@Z": 0x480962,
    "??0BallState@@QAE@ABV0@@Z": 0x480b56,
    "?Clear@BallState@@QAEAAV1@XZ": 0x480690,
    "?InitScriptSprite@ScriptSprite@@QAEXPBDABVLinez@@0J@Z": 0x4d0cea,
    "?Snapshot@XBallz@@QAEPAXPBVBallState@@PBU?$XTRect@HJ@@1HPAVXSprite@@2@Z": 0x490f94,
    "?SnapshotPortrait@XBallz@@QAEPAXPBVBallState@@PBU?$XTRect@HJ@@1HPAVXSprite@@2PBDPAU3@PAVFilmstrip@@"
    "PAV?$pfvector@PAVFilmstrip@@PBD@@PAV?$pfvector@PAU?$XTPoint@H@@PBD@@@Z": 0x491520,
}
# Babyz.exe vtables, slot by slot: the exported routine each slot holds.
EXE_VTABLES = {
    "??_7BabySprite@@6BXSound@@@": {0x38: "?GetDrawRect@XSprite@@UBEABU?$XTRect@HJ@@XZ", 0x80: DRAW_STACKED,
                                    0x84: DRAW.format("BabySprite"), 0x170: CONTROL, 0x49c: ATTACH,
                                    0x538: "?InitBabySprite@BabySprite@@UAEXABVLoadInfo@@PAD11_N2@Z"},
    "??_7Sprite_Doll@@6BXSound@@@": {0x80: DRAW_STACKED, 0x84: DRAW.format("ToySprite3D"),
                                     0x3c8: "?InitToy@ToySprite@@UAEX_NPAVHost@@@Z", 0x3e8: DOLL_INIT},
    "??_7Sprite_Bunny@@6BXSound@@@": {0x3e8: "?InitToyExtraCode@Sprite_Bunny@@UAEX_NPAVHost@@@Z"},
    "??_7Sprite_Clot_More@@6BXSound@@@": {0x3c8: "?InitToy@Sprite_Clot_More@@UAEX_NPAVHost@@@Z"},
}
# The vtable that each toy module's constructor gives its sprite.
TOY_VTABLES = {"Rattle": 0x10003600, "Spoon": 0x10002600, "Food Blob": 0x100025f0, "Medicine Dropper": 0x100025f0,
               "Milk Bottle": 0x100025f0, "Panda Bear": 0x10002644, "Pink Rag Doll": 0x10002644,
               "Brown Rag Doll": 0x10002644, "Clown Doll": 0x10002644, "Teddy Bear": 0x10002644,
               "Big Teddy Bear": 0x1000264c}
# How many times each module's code holds the offset of a sprite's first and second outline byte, 0x3981 and 0x3982.
FIELD_USES = {EXE: (4, 4), TOYZ + "Rattle.toy": (1, 1), TOYZ + "Spoon.toy": (1, 1), TOYZ + "Food Blob.toy": (1, 1),
              TOYZ + "Medicine Dropper.toy": (1, 1), TOYZ + "Milk Bottle.toy": (0, 0),
              **{f"{TOYZ}{toy}.toy": (0, 0) for toy in DOLL_VALUES}}


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to the Babyz installation to compare the live baby.")
@unittest.skipUnless(NODE, "Node.js draws the converted baby with web/babyz/ball-model-drawing.mjs")
class InstalledBabyDrawingTests(unittest.TestCase):
    def test_the_live_baby_matches_the_prepared_picture_of_its_first_nursery_frame(self):
        game = Path(GAME_DIR)
        # The pictures take the Nursery backdrop's palette, as the page does.
        colors = indexed_bitmap(PeFile(game / NURSERY_MODULE).get("BMP", "NURSERY"))[3]
        model, action, number = converted_entry(game, colors)
        # The baby enters a fresh Nursery with the sitting action 2, whose first variant starts on frame 5691.
        self.assertEqual((action, number), (2, 5691))
        prepared = prepared_frame(entry_frame(entry_pose_view(game, colors, 0, 0, 0, room_pose=True,
                                                              interactive=True)))
        # The converted form asks for the baby's outline, which the prepared frame takes too
        # (tools/babyz/baby_model.py baby_form).
        self.assertIs(model["outline"], True)
        live, = live_pictures([{**model, "frame": all_records(model, number)}])
        moved = live_frame(live, prepared["hits"])
        self.assertEqual(moved["hits"], prepared["hits"])
        self.assertEqual(moved["pixels"], prepared["pixels"])
        self.assertEqual(moved["irises"], prepared["irises"])


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to the Babyz installation to read the code that outlines the baby.")
class InstalledOutlineTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.modules = {name: pefile.PE(str(Path(GAME_DIR) / name)) for name in FINGERPRINTS}
        cls.exe = cls.modules[EXE]
        cls.base = cls.exe.OPTIONAL_HEADER.ImageBase
        cls.exports = {symbol.name.decode(): cls.base + symbol.address
                       for symbol in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols if symbol.name}

    @staticmethod
    def imports(module):
        return {item.address: item.name.decode() for entry in module.DIRECTORY_ENTRY_IMPORT
                for item in entry.imports if item.name}

    def test_original_code_that_outlines_a_ball_drawing(self):
        for name, digest in FINGERPRINTS.items():
            self.assertEqual(sha256((Path(GAME_DIR) / name).read_bytes()).hexdigest(), digest, name)
        for name, address, expected in CODE:
            module = self.modules[name]
            data = module.get_data(address - module.OPTIONAL_HEADER.ImageBase, len(expected) // 2)
            self.assertEqual(data.hex(), expected, f"{name} {address:#x}")
        self.assertEqual({name: self.exports[name] for name in EXPORTS}, EXPORTS)
        # The thunks that BallState's assignment and Clear call jump to memcpy and memset.
        imports = self.imports(self.exe)
        self.assertEqual([imports[0x6c8434], imports[0x6c839c]], ["memcpy", "memset"])
        # The table that 0x48d21e reads holds a name and a flag byte for each of the 21 body areas. It flags the areas
        # of the head, one of them without a name.
        areas = {}
        for area in range(21):
            label, flag = struct.unpack("<IB", self.exe.get_data(0x6cc3f0 - self.base + 8 * area, 5))
            if flag:
                areas[area] = self.exe.get_data(label - self.base, 20).split(b"\0")[0].decode() if label else None
        self.assertEqual(areas, {8: "[Head Balls]", 11: "[Right Ear Balls]", 12: "[Left Ear Balls]",
                                 14: "[Whisker Balls]", 15: "[Jowlz Balls]", 16: None, 17: "[Right Brow Balls]",
                                 18: "[Left Brow Balls]", 20: "[Extra Head Balls]"})

    def test_vtables_route_the_drawing_and_the_routines_that_set_the_outline_bytes(self):
        for table, slots in EXE_VTABLES.items():
            for offset, expected in slots.items():
                target, = struct.unpack("<I", self.exe.get_data(self.exports[table] - self.base + offset, 4))
                self.assertEqual(target, self.exports[expected], f"{table}+{offset:#x}")
        # The dolls the pages outline are the ones whose routine calls Sprite_Doll::InitToyExtraCode, but for the Clown
        # Doll, which the pages do not draw.
        self.assertEqual(set(DOLL_VALUES) - {"Clown Doll"}, DOLLS)
        for toy, table in TOY_VTABLES.items():
            module = self.modules[f"{TOYZ}{toy}.toy"]
            base = module.OPTIONAL_HEADER.ImageBase
            self.assertEqual(struct.unpack("<I", module.get_data(table - base + 0x3e8, 4)), (TOY_INIT,), toy)
            if toy in DOLL_VALUES:
                self.assertEqual(self.imports(module)[0x1000202c], DOLL_INIT, toy)

    def test_every_call_that_stacks_a_sprite_passes_stack_mode_0(self):
        code, = (section for section in self.exe.sections if section.Characteristics & 0x20000000)
        data, start = code.get_data(), self.base + code.VirtualAddress
        # SetControlSprite holds the executable's only call of SetStackedSprite, at 0x484d14, and AttachSprite its
        # only call of slot +0x170.
        calls = [start + call.start() for call in re.finditer(rb"\xe8(?=(.{4}))", data, re.DOTALL)
                 if start + call.start() + 5 + struct.unpack("<i", call.group(1))[0] == 0x484d14]
        self.assertEqual(calls, [0x4d6247])
        self.assertEqual([start + call.start() for call in re.finditer(rb"\xff[\x90-\x97]\x70\x01\x00\x00", data)],
                         [0x5d80d8])
        # Each of the 20 calls of AttachSprite's slot, +0x49c, ends an argument list that starts with six immediates.
        # The first of them, the eighth argument, is the stack mode, and it is 0 in every list.
        slot = rb"\xff[\x90-\x97]\x9c\x04\x00\x00"
        modes = re.findall(rb"\x6a(.)\x6a[\x00\x01]\x6a\x00\x6a\xff\x6a\x00\x6a[\x00\x01]\x6a.{1,36}?" + slot, data,
                           re.DOTALL)
        self.assertEqual((len(re.findall(slot, data)), modes), (20, [b"\0"] * 20))

    def test_no_other_code_of_the_cited_modules_addresses_the_outline_bytes_of_a_sprite(self):
        # The Milk Bottle's module and the dolls' hold neither offset, so a bottle is drawn without the outline and a
        # doll gets it from Sprite_Doll's routine alone.
        for name, expected in FIELD_USES.items():
            code = b"".join(section.get_data() for section in self.modules[name].sections
                            if section.Characteristics & 0x20000000)
            self.assertEqual(tuple(code.count(struct.pack("<I", field)) for field in (0x3981, 0x3982)), expected,
                             name)

    def test_the_outline_color_is_black_in_the_palette_of_every_room(self):
        for room in ROOMS:
            module = PeFile(Path(GAME_DIR) / f"Resource/Area/{room}.env")
            colors = indexed_bitmap(module.get("BMP", room.upper().replace(" ", "")))[3]
            self.assertEqual((len(colors), colors[0xf4]), (256, "#000000"), room)


if __name__ == "__main__":
    unittest.main()
