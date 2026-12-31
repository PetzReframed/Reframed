"""Compare the resting 3D toys and generated placements with rebuilt or installed Babyz files (babyz/nursery.md)."""

from hashlib import sha256
import os
from pathlib import Path
import re
import struct
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
import xml.etree.ElementTree as ET

import pefile

from server.petz.assets import PeFile, lnz_sections, numbers
from server.petz.scp import ScpFile, command_table, motion_frames
from server.petz.textures import indexed_bitmap
from tests.babyz.room_fixture import attic_names, room_records
from tests.babyz.test_room_inventory import saved as toy_record
from tools.babyz.ball_raster import TEXTURE_SHADES, run_pixels
from tools.babyz.nursery_browser import saved_toy_placements, write_browser_preview
from tools.babyz.nursery_inventory import NURSERY_MODULE
from tools.babyz.nursery_picture import room_mapping
from tools.babyz.nursery_preview import centering_offset, first_fill_points, posed_3d_toys, resting_3d_toy
from tools.babyz.program import script_source

GAME = Path(os.environ.get("BABYZ_GAME_DIR", ""))
EXE, MILK, RATTLE = "Babyz.exe", "Resource/Toyz/Milk Bottle.toy", "Resource/Toyz/Rattle.toy"
PANDA, DOLLY = "Resource/Toyz/Panda Bear.toy", "Resource/Toyz/Pink Rag Doll.toy"
FINGERPRINTS = {
    EXE: "0635926f62be3d7acb9294ff681b71c6f7e9a1d3a5a0b3c288845b564a8e8690",
    NURSERY_MODULE: "2a8f3952d6191f6e168be41c4515a9bcc5b565428634bed3b1d3f056b1ca01f5",
    MILK: "27258ad17294331b4b6687c7686d009ae09ea56c2025ddfa06779a2f32f92458",
    RATTLE: "211885fa454e8c55435f17bb6967e94bf1ff2087071074b7e1d32f9069f26291",
    PANDA: "d186a1e504dae97dee0b2cdcc86a42e0bbfcb373695f7237499cf2a0d4c2a782",
    DOLLY: "543ab7650afcc90f1047543fe43632f39aad05ae63c7bb5c3601663fa0c0d7f4",
}
CODE = (
    # Sprite_Milk::GetGrabbedZ returns 64. GetRestingZ returns it through slot +0x430.
    (EXE, 0x649e70, "558bec51894dfcb8400000008be55dc3558bec51894dfc8b45fc8b108b4dfcff92300400008be55dc20400"),
    # ToySprite3D::GetRestingX and GetRestingY return 0.
    (EXE, 0x419770, "558bec51894dfc33c08be55dc20400"),
    # InitToyLnzAndScp: SetXYZRotation(GetRestingX(1), GetRestingY(1), GetRestingZ(1), 1), copy the state, PopScript.
    (EXE, 0x67ab67, "6a016a018b8dd8fcffff8b118b8dd8fcffffff923c040000506a018b85d8fcffff8b108b8dd8fcffffff9238040000"
                    "506a018b85d8fcffff8b108b8dd8fcffffff9234040000508b85d8fcffff8b108b8dd8fcffffff92840100008b85d8fcffff"
                    "057c380000508b8dd8fcffff81c11c370000e8835de0ff8b8dd8fcffffe84229e6ff"),
    # Sprite_Rattle::RunUpdate aims the roll fudger at -64 while nothing grabs the toy and its speed is below 20.
    (EXE, 0x6a81db, "8b8890090000894de8837de80075328b55c0dd8210090000dc1d983a6d00dfe0f6c401741c6ac0b80100000069c0b800"
                    "00008b4dc08d8c0180c6ffffe8e962e0ff"),
    # rand2 returns its first argument when the second is not larger.
    (EXE, 0x4f9165, "558bec83ec08568b450c2b450885c07f088b4d"),
    # The empty AlpoSprite::FixRects and save_registry_information body.
    (EXE, 0x40e570, "558bec51894dfc8be55dc20400"),
    # XBallz::ZOrder swaps neighbours when the later ball's depth exceeds the earlier one's.
    (EXE, 0x48a8d7, "8b848ac4ba00006bc00a8b4d088b917c0600000fbf4402048b4dd88b950cf5ffff8b8c8ac0ba00006bc90a8b55088b927c"
                    "0600000fbf4c0a042bc13b450c7e4a"),
    # BabySprite::Draw and the toys' ToySprite3D::Draw both call ScriptSprite::Draw, which calls DisplayBallzFrame.
    (EXE, 0x5887c5, "8b4dfce83e38f5ff"),
    (EXE, 0x67d492, "8b4dfce871ebe5ff"),
    (EXE, 0x4dc035, "e8df03fbff"),
    # Linez::SetDefaults draws lines before balls.
    (EXE, 0x4b9052, "c780d03e000001000000"),
    # XSprite::XSprite zeroes the draw rectangle.
    (EXE, 0x4f37c9, "05400100008945d48b4dd4c701000000008b55d4c74204000000008b45d4c74008000000008b4dd4c7410c00000000"),
    # InitToyExtraCode calls InitToyLnzAndScp("Milk", 0x457c, NULL).
    (MILK, 0x10001120, "568bf16a00687c4500008b066804730010ff9024040000"),
    (MILK, 0x10007304, "4d696c6b00"),
    # InitToyLnzAndScp("Rattle", 0x4584, NULL), then SetFudgerNow on the roll with rand2(64, -64).
    (RATTLE, 0x10001126, "6a0068844500008b066808830010ff90240400006ac06a40ff152c30001083c4088d8e8802000050ff1528300010"),
    (RATTLE, 0x10008308, "526174746c6500"),
    # GetRestingZ draws -8 to 8. GetRestingX and GetRestingY return 0 when asked for the initial angle.
    (RATTLE, 0x10001630, "ff15e0340010c1f80299b911000000f7f98bc283e808c20400"),
    (RATTLE, 0x10001570, "8a4424045684c0740633c05ec20400"),
    (RATTLE, 0x100015d0, "8a4424045684c0740633c05ec20400"),
    # RealFillOnce: the Milk Bottle point, the shell thresholds and the two Rattle points.
    (NURSERY_MODULE, 0x10001cec, "c7442410f9000000c7442414e9000000"),
    (NURSERY_MODULE, 0x10001d22, "8b0d9c4400108b018b90c80500008b88c00500002bd181fae80300007e6e8b88cc0500008b90c40500002bca81f9a8"
                                 "0200007e58"),
    (NURSERY_MODULE, 0x10001d9c, "c7442404f9020000c74424083a020000"),
    (NURSERY_MODULE, 0x10001dd1, "c744240472010000c7442408ad010000"),
    # The dolls: the Panda Bear at (425, 545) and the Pink Rag Doll at (870, 492) in the larger layout, and the Pink
    # Rag Doll at (491, 419) otherwise.
    (NURSERY_MODULE, 0x10001d5f, "68bcc500108bcec7442410a9010000c744241421020000ff521c"),
    (NURSERY_MODULE, 0x10001d82, "68acc500108bcec744241066030000c7442414ec010000ff521c"),
    (NURSERY_MODULE, 0x10001db7, "68acc500108bcec7442410eb010000c7442414a3010000ff521c"),
    (NURSERY_MODULE, 0x1000c5bc, "50616e6461204265617200"),
    (NURSERY_MODULE, 0x1000c5ac, "50696e6b2052616720446f6c6c00"),
    # Each doll module calls InitDollLnzAndScp(name, 0x45cc) through slot +0x440, then Sprite_Doll::InitToyExtraCode.
    (PANDA, 0x10001124, "68cc45000068047300108b06c786083e00005b000000ff90400400008b4c24108b5c240c51538bceff152c200010"),
    (PANDA, 0x10007304, "50616e646100"),
    (DOLLY, 0x10001124, "68cc45000068047300108b06c786083e00005d000000ff90400400008b4c24108b5c240c51538bceff152c200010"),
    (DOLLY, 0x10007304, "646f6c6c7900"),
    # Sprite_Doll::Sprite_Doll sets the resting action to 4.
    (EXE, 0x69c6a5, "c781b845000004000000"),
    # Sprite_Doll::InitToyExtraCode morphs added-ball group 1 to 100, then enters doll state 3.
    (EXE, 0x69c714, "6a016a646a018b4dfce86a81deff6a038b4df8e8f5040000"),
    # InitDollLnzAndScp: SetXYZRotation(GetRestingX(1), GetRestingY(1), GetRestingZ(1), 1), copy the state, PopScript.
    (EXE, 0x69ca27, "6a016a018b95d8fcffff8b028b8dd8fcffffff903c040000506a018b8dd8fcffff8b118b8dd8fcffffff9238040000506a01"
                    "8b85d8fcffff8b108b8dd8fcffffff9234040000508b85d8fcffff8b108b8dd8fcffffff92840100008b85d8fcffff057c38"
                    "0000508b8dd8fcffff81c11c370000e8c33edeff8b8dd8fcffffe8820ae4ff"),
    # The dolls' GetRestingX and GetRestingY return 0 when asked for the initial angle. GetRestingZ draws -8 to 8.
    (EXE, 0x58b819, "8b450825ff00000085c07409c745f800000000eb58"),
    (EXE, 0x58b897, "ff152c846c00c1f80299b911000000f7f98bc283e808"),
    # Sprite_Doll::RunUpdate aims the roll and X fudgers at 0 while nothing grabs the doll and its speed is below 20.
    (EXE, 0x69cacf, "8b8890090000894dfc837dfc00754e8b55f4dd8210090000dc1d983a6d00dfe0f6c40174386a00b80100000069c0b80000"
                    "008b4df48d8c0180c6ffffe8f519e1ff6a00ba0200000069d2b80000008b45f48d8c1080c6ffffe8d919e1ff"),
    (EXE, 0x6d3a98, "0000000000003440"),
    # Sprite_Doll::Dispatch runs StateDollResting through slot +0x444 in state 3.
    (EXE, 0x69cdb3, "837df8037402eb428a550c528a4508508b4dfc81e9704500008b55fc8b8290baffffff9044040000"),
    # StateDollResting pushes the resting action on entry, then pops frames until PopScript reports completion.
    (EXE, 0x69ce18, "6a006aff8b4df88b91b8450000528b45f88b108b4df8ff92c40000008b45f8c680bd450000008b4d0c81e1ff00000085c9"
                    "7402eb2e8b55f833c08a82bd45000085c0751f8b4df8e8c806e4ff8945fc8b4dfc83e10185c9740a8b55f8c682bd4500"
                    "0001"),
    # An LNZ without [Species] keeps species 0, whose ModifyRawBallzData case runs MoveBallz, then ProjectBallz.
    (EXE, 0x4f086a, "c7421800000000"),
    (EXE, 0x47ff2c, "aefe4700"),
    (EXE, 0x47feae, "8b45ec8b480c8b91840100008955f48b45f483b804440200007e0c8b4d08518b4dece8680400008b55ec8b420c8b888401"
                    "0000894df08b55f083bad0d70200007e0c8b4508508b4dece80b020000"),
    # InitAddedBallz keeps group 0 at 100. MorphAddedBallz copies each group's weight to its added balls.
    (EXE, 0x4840ca, "c784019c0b000064000000"),
    (EXE, 0x484ad7, "8b84869c0b000089848ae00b0000"),
    # GetCartesianCoordinates parks an inactive added ball at 0x5000, or adds its offset turned by the parent's angles.
    (EXE, 0x487a00, "83bc81e00b0000007f1f8b55b466c7420400508b45b466c7400200508b4db466c7010050e9e6000000"),
    (EXE, 0x487acc, "6a008b8538ffffff0fbe4806518b9538ffffff0fbe4208508b8d38ffffff0fbe5107528d45a050e82ef1ffff83c4148d4d"
                    "a0518b55b4528b45b450e884b30000"),
    # Its extrema skip inactive and omitted balls, then widen the frame by 5 on each side.
    (EXE, 0x488778, "83bc8ae00b0000007f02eba18b857cfeffff8b88840100008b55f833c08a8411ac42000085c00f"),
    (EXE, 0x488875, "83e905894dd08b55d483ea058955d48b45dc83c0058945dc8b4de083c105"),
    # DoDynamicBallSizeMods clamps each half-width to 0-64.
    (EXE, 0x488e06, "66c745dc400066c745d800008b45fc8b4d108d144189559c8b459c0fbf080fbf55d83bca7d088d45d8894594eb288b4d9c"
                    "0fbf110fbf45dc3bd07e088d4d"),
    # DisplayBallzFrame draws an active, unomitted ball with a positive half-width, then its paint balls.
    (EXE, 0x48d346, "8b859cf2ffff3b8500f1ffff7c338b8d74f0ffff8b91500100008995fcf0ffff8b859cf2ffff2b85fcf0ffff8b8d74f0ffff"
                    "83bc81e00b0000007f05e9bbfdffff"),
    (EXE, 0x48d45b, "8a8c02ac42000085c90f849c000000"),
    (EXE, 0x48d512, "0fbf9441700100008995acf2ffff83bdacf2ffff007e34"),
    (EXE, 0x48d9e1, "8d8d28fdffff518b4d08e89b81010025ff00000085c00f84f20000008b959cf2ffff6bd2148b8574f0ffff8b8884010000"
                    "8b9411080b00008995a8f0ffff83bda8f0ffff007e2d8b85f4f2ffff057c060000508b4d10518d9528fdffff528b859cf2ff"
                    "ff508b4d08518b8d74f0ffffe83fdeffff"),
    # DrawPaintBallz paints a block at least five wide, from the last row of the ball's list, skipping negative sizes.
    (EXE, 0x48b8a0, "8b450c6bc0148b4d888b91840100008b8402080b00008945dc8b4ddc83e901894df88b551083c2208955d88b45d88b4dd8"
                    "8b50082b1183ea018955fc837dfc047d05e9f7020000eb098b45f883e8018945f8837df8000f8ce2020000"),
    (EXE, 0x48b920, "8b4de08b51188955d4837dd4007d02ebb8"),
    # PaintBallInfo::Update scales the diameter by the percentage and the direction by half the parent's size.
    (EXE, 0x4c3a30, "8b4d083b481c0f842d0300008b55988b45080faf421899b964000000f7f98b55988942248b45988b482483c101894ddc8b55"
                    "988b422483c0018945e08b4d9883c16c894de48b55e4c702000000008b45e4c74004000000008b4de48b55e08951088b45e4"
                    "8b4ddc89480c8b55988b450889421c8b4d988b411c992bc2d1f88b5598894220"),
    # CalcBounds: a projected paint ball needs a negative depth and shrinks to diameter * min(radius, -z) / radius.
    (EXE, 0x4c3dc2, "8b856cffffff33c98a484485c90f84b00000008b5508837a08007c0732c0e92d0400008b45088b4808f7d9894dec8b956c"
                    "ffffff83c2208955e48b45e48b083b4dec7d0b8b55e4899568ffffffeb098d45ec898568ffffff8b8d68ffffff894de88b95"
                    "6cffffff8b45e88b4a240faf088bb56cffffff8bc199f77e208945fc837dfc017f0732c0e9c4030000"),
    # A paint ball at depth 0 or nearer moves by its offset. One farther out needs a screen direction for the rim.
    (EXE, 0x4c3f2e, "8b4508837808000f8e510200008b4d0883390075108b5508837a0400750732c0e9bf020000"),
    # DrawIt hands the parent's block to XFillCircleEx, which clips to it. A block narrower than 2 is not drawn.
    (EXE, 0x4c4219, "558bec51894dfc8b451083c020508b4d0c518b4dfce87ffbffff25ff00000085c074288b55fc8b45108982880000008b4d"
                    "fc83c14c518b4d08e83419feff8b55fcc78288000000000000008be55dc20c00"),
    (EXE, 0x4a5e8c, "83793c0074178b5508528b8d6cffffffe8f0e9ffff"),
    (EXE, 0x4a5ba9, "8b41082b0283f8017f07"),
    # The paint offsets round halves away from zero against 0.0 and 0.5. Parse normalizes the direction to 1.0.
    (EXE, 0x6c8bc8, "0000000000000000"),
    (EXE, 0x6cae98, "000000000000e03f"),
    (EXE, 0x6caee8, "000000000000f03f"),
    # InitDollLnzAndScp reads \PtzFiles\doll\<name>.lnz with the doll skeleton and script.
    (EXE, 0x7b2ea4, "646f6c6c00"),
    # Linez reads [Ballz Info] as color, outline color, a skipped speckle color, fuzz and outline mode.
    (EXE, 0x4be044, "8d8c9060d80100"),
    (EXE, 0x4be076, "8d948188ec0100"),
    (EXE, 0x4be0d0, "8d948110f60200"),
    (EXE, 0x4be102, "8d848a9cf60100"),
    # DisplayBallzFrame hands each ball's outline mode, outline color and fuzz plus extra fuzz to the circle.
    (EXE, 0x48d7a9, "8b84919cf60100"),
    (EXE, 0x48d959, "8b849188ec0100"),
    (EXE, 0x48d984, "8b948210f602008b859cf2ffff039481380a0300"),
    # XFillCircleEx clamps fuzz to 0-7, then dispatches on the outline mode through the table at 0x4a5f6a: -4
    # rotated, -3 specular, -2 and 0 emboss, -1 normal, and any other mode the outline circle.
    (EXE, 0x4a5bba, "c745e807000000c745e400000000"),
    (EXE, 0x4a5ea9, "8b45088b481c898d5cffffff8b955cffffff83c20489955cffffff83bd5cffffff0477748b855cffffffff24856a5f4a00"),
    (EXE, 0x4a5f6a, "eb5e4a00da5e4a00305f4a001f5f4a00305f4a00"),
    # XFillOutlineCircle rings the circle with mode - 1 pixels while twice that is less than the circle's size.
    (EXE, 0x4a3b6c, "8b511c83ea018955e48b45e40345e43945e07f5c"),
    # XFillEmbossCircle edges the left end of each row in mode 0 and the right end otherwise.
    (EXE, 0x4a3568, "83791c000f94c2"),
    # _initStaticCircleLookup shifts a fuzzy row by (rand() >> 2) % (span + 1) - span / 2.
    (EXE, 0x4a1de4, "ff152c846c00c1f80299f7fe8bca8b45a0992bc2d1f82bc8"),
    # XDrawLine walks both long sides of a line only in outline mode 1.
    (EXE, 0x4a83d5, "8b5508837a38010f850f060000"),
    # DoDrawLine takes the texture of the ball whose color a line inherits.
    (EXE, 0x490e71, "8b8244130000"),
    # XDrawClipCircle insets a paint ball by its parent's outline mode minus one.
    (EXE, 0x4a4b5d, "8b423c8b481c83e901"),
    # SetBallTextureInfo textures only a ball color from 10 through 229 and turns the leans of the ball's Z axis
    # into 256 units per turn.
    (EXE, 0x48b36d, "837da40a7c15817da4e6000000"),
    (EXE, 0x48b5f6, "e8f79a220083c410dd957cffffffdc0d508a6c00dd957cffffffdc3560ee7b00dd9d7cffffff8b4580508b8d7cffffff51"
                    "e884760000"),
    # CleanupTextureInfo clears a missing bitmap on the ball and on each paint record.
    (EXE, 0x4b8811, "c7840afc0a0000ffffffff"),
    (EXE, 0x4b8912, "837dd400750a8b4df0c74134ffffffff"),
    # Linez clears all 645 rotation switches for -1 or individual entries by index.
    (EXE, 0x783df0, "5b4e6f205465787475726520526f746174655d00"),
    (EXE, 0x4bc634, "837dc8ff7542"),
    (EXE, 0x4bc670, "c68401000b000000"),
    (EXE, 0x4bc688, "c68410000b000000"),
    # A cleared switch leaves the texture in place but removes the turn from the circle and its paint.
    (EXE, 0x48b425, "8a9408000b000085d20f8450040000"),
    (EXE, 0x48b884, "8b4d08c7413000000000"),
    (EXE, 0x48bb79, "8379300074468b55e4837a3000"),
    # _initTextureDrawing moves the window by each angle times its size over 128, truncated toward zero.
    (EXE, 0x4a1319, "9983e27f03c2c1f80789853cffffff8b45b49983e27f03c2c1f807"),
    # ParseTexture recolors for a mode above 0 and tiles 256 by 256 pixels by default.
    (EXE, 0x4b7e33, "83bd80feffff000f9fc1888d84feffff"),
    (EXE, 0x4b7d5f, "c745ec00010000c78578feffff00010000"),
    # InitAndTile marks a texture that holds index 253 transparent.
    (EXE, 0x4fac87, "81f9fd000000750f8b85c8feffffc6808401000001"),
    # CreateRemap shades only a texture listed with mode 1, through the table at 0x789364.
    (EXE, 0x4fc1e5, "8a881c010000884dc08b55c081e2ff00000085d20f840d0100008b45b433c983b82001000000"),
    (EXE, 0x4fc2cf, "8a841164937800"),
    # GetTextureOffset: the ball's group times 10, and 10 more for a texture listed with a mode from 2 up.
    (EXE, 0x41893c, "8b88400100006bc90a83c10a894dfc8b55f833c083ba20010000000f9dc025ff00000085c075098b4dfc83e90a894dfc8b45"
                    "fc8be55dc3"),
    # The filmstrip loader always looks up indices 0 and 255.
    (EXE, 0x4ad57e, "8b4dcc33d28a1185d20f84850000008b45cc33c98a0881f9ff0000007476"),
    # XBallz::ZOrder shades by depth only when key balls 1 and 8 name balls and the frame has depth, with a slope of
    # [Z Shade Slope] / 50 + 2.2.
    (EXE, 0x48a7cf, "b801000000c1e0028b8d0cf5ffff8b918401000033c983bc02880a0000000f9dc185c90f84ad000000ba08000000c1e2028b85"
                    "0cf5ffff8b888401000033c083bc11880a0000000f9dc085c00f8484000000837dd400747e"),
    (EXE, 0x48a98b, "db82e03e0000dc35f8ae6c00dc05f0ae6c00"),
    # XSpeciesInfo::SetDefaults sets all 13 key balls to -1.
    (EXE, 0x4f096b, "c745ccffffffff8b4dbc81c1880a0000894dc0c745c40d000000"),
)
EXPORTS = {"?GetRestingZ@Sprite_Milk@@UAEH_N@Z": 0x649e80, "?RunUpdate@Sprite_Rattle@@UAEXXZ": 0x6a81cf,
           "?InitToyLnzAndScp@ToySprite3D@@UAEXPBDI0@Z": 0x67a820, "?rand2@@YAHHH@Z": 0x4f9165,
           "?FixRects@AlpoSprite@@UAEX_N@Z": 0x40e570, "?GetGrabRect@AlpoSprite@@UBEABU?$XTRect@HJ@@XZ": 0x410920,
           "??0Sprite_Doll@@QAE@XZ": 0x69c548, "?InitToyExtraCode@Sprite_Doll@@UAEX_NPAVHost@@@Z": 0x69c6c9,
           "?InitDollLnzAndScp@Sprite_Doll@@UAEXPBDI@Z": 0x69c732, "?RunUpdate@Sprite_Doll@@UAEXXZ": 0x69cabb,
           "?StateDollResting@Sprite_Doll@@UAEX_N0@Z": 0x69ce03, "?GetRestingX@Sprite_Doll@@UAEH_N@Z": 0x58b810,
           "?GetRestingY@Sprite_Doll@@UAEH_N@Z": 0x58b810, "?GetRestingZ@Sprite_Doll@@UAEH_N@Z": 0x58b890,
           "?ModifyRawBallzData@XBallzData@@QAEXH@Z": 0x47fe60, "?InitAddedBallz@XBallz@@QAEXXZ": 0x4840b9,
           "?GetCartesianCoordinates@XBallz@@QAEPBVBallFrameEx@@PAVBallState@@@Z": 0x487475,
           "?DisplayBallzFrame@XBallz@@QAEXPAVXDrawPort@@PBU?$XTRect@HJ@@PAVBallState@@@Z": 0x48c419,
           "?Draw@BabySprite@@UAEXPAU?$XTRect@HJ@@0PAVXDrawPort@@W4EStackDraw@@@Z": 0x5887a0,
           "?Draw@ToySprite3D@@UAEXPAU?$XTRect@HJ@@0PAVXDrawPort@@W4EStackDraw@@@Z": 0x67d47b,
           "?Draw@ScriptSprite@@UAEXPAU?$XTRect@HJ@@0PAVXDrawPort@@W4EStackDraw@@@Z": 0x4dc00b,
           "?DrawPaintBallz@XBallz@@QAEXAAVXDrawPort@@HABVCircleRenderBlock@@ABVBallState@@ABV?$pfvector@VXPointRot3_16"
           "@@PBD@@@Z": 0x48b894,
           "?Update@PaintBallInfo@@QAEPAVCircleRenderBlock@@HAAV?$XTVector3@JJ@@@Z": 0x4c3a1f,
           "?CalcBounds@PaintBallInfo@@QAE_NABV?$XTVector3@JJ@@ABU?$XTRect@HJ@@@Z": 0x4c3db2,
           "?DrawIt@PaintBallInfo@@QAEXAAVXDrawPort@@ABV?$XTVector3@JJ@@ABVCircleRenderBlock@@@Z": 0x4c4219}
# Module vtable slots: a Babyz.exe import name, or the module's own code.
VTABLES = {
    (MILK, 0x100025f0): {0x3e8: 0x10001120, 0x424: "?InitToyLnzAndScp@ToySprite3D@@UAEXPBDI0@Z",
                         0x84: "?Draw@ToySprite3D@@UAEXPAU?$XTRect@HJ@@0PAVXDrawPort@@W4EStackDraw@@@Z",
                         0x434: "?GetRestingX@ToySprite3D@@UAEH_N@Z", 0x438: "?GetRestingY@ToySprite3D@@UAEH_N@Z",
                         0x43c: "?GetRestingZ@Sprite_Milk@@UAEH_N@Z", 0x268: "?FixRects@AlpoSprite@@UAEX_N@Z",
                         0x2fc: "?GetGrabRect@AlpoSprite@@UBEABU?$XTRect@HJ@@XZ"},
    (MILK, 0x100025b8): {0x8: "?RunUpdate@Sprite_Milk@@UAEXXZ"},
    (RATTLE, 0x10003600): {0x3e8: 0x10001120, 0x424: "?InitToyLnzAndScp@ToySprite3D@@UAEXPBDI0@Z",
                           0x84: "?Draw@ToySprite3D@@UAEXPAU?$XTRect@HJ@@0PAVXDrawPort@@W4EStackDraw@@@Z",
                           0x434: 0x10001570, 0x438: 0x100015d0, 0x43c: 0x10001630,
                           0x268: "?FixRects@AlpoSprite@@UAEX_N@Z", 0x2fc: "?GetGrabRect@AlpoSprite@@UBEABU?$XTRect@HJ@@XZ"},
    (RATTLE, 0x100035c8): {0x8: "?RunUpdate@Sprite_Rattle@@UAEXXZ"},
    **{(doll, 0x10002644): {0x3e8: 0x10001120, 0x440: "?InitDollLnzAndScp@Sprite_Doll@@UAEXPBDI@Z",
                            0x434: "?GetRestingX@Sprite_Doll@@UAEH_N@Z", 0x438: "?GetRestingY@Sprite_Doll@@UAEH_N@Z",
                            0x43c: "?GetRestingZ@Sprite_Doll@@UAEH_N@Z", 0x444: "?StateDollResting@Sprite_Doll@@UAEX_N0@Z",
                            0xc4: "?PushStoredAction@ScriptSprite@@UAEHJH_N@Z",
                            0x84: "?Draw@ToySprite3D@@UAEXPAU?$XTRect@HJ@@0PAVXDrawPort@@W4EStackDraw@@@Z",
                            0x184: "?SetXYZRotation@ScriptSprite@@UAEXHHH_N@Z", 0x268: "?FixRects@AlpoSprite@@UAEX_N@Z",
                            0x2fc: "?GetGrabRect@AlpoSprite@@UBEABU?$XTRect@HJ@@XZ"} for doll in (PANDA, DOLLY)},
    **{(doll, 0x1000260c): {0x8: "?RunUpdate@Sprite_Doll@@UAEXXZ"} for doll in (PANDA, DOLLY)},
    **{(doll, 0x100025d8): {0x4: "?Dispatch@Sprite_Doll@@UAEX_N0@Z"} for doll in (PANDA, DOLLY)},
}
# Direct calls through a module's import table.
IMPORTS = {(doll, 0x1000202c): "?InitToyExtraCode@Sprite_Doll@@UAEX_NPAVHost@@@Z" for doll in (PANDA, DOLLY)}


# A toy of the Nursery's page: its id, name and translation, in the page's drawing order.
PAGE_TOY = re.compile(r'<svg class="(?:movable-toy|nursery-prop)"(?! display="none")[^>]*><g id="([^"]+)"[^>]*aria-label="([^"]+)"[^>]*'
                      r'transform="translate\((-?\d+) (-?\d+)\)"')


@patch("tools.babyz.closet.closet_names", attic_names)
@patch("tools.babyz.nursery_browser.TOY_ROLLS", [-64])  # Only the resting frame sets the Rattle’s centre.
@patch("tools.babyz.nursery_browser.movable_dolls", lambda *args: "")
@patch("tools.babyz.nursery_browser.sound_bank", lambda *args, **kwargs: {})
@patch("tools.babyz.nursery_browser.held_audio", lambda *args, **kwargs: {})
def nursery_page(**options):
    with TemporaryDirectory() as folder:
        page = Path(folder) / "nursery.html"
        # Placement uses the room and toy models. Omit the sound and action libraries.
        write_browser_preview(GAME, page, pose_view="", **options)
        return page.read_text(encoding="utf-8")


def page_toys(**options):
    return PAGE_TOY.findall(nursery_page(**options))


def drawn(colors, name, width, height):
    """Each drawn primitive of a resting toy: its data attribute and pixel colors, in document order."""
    toy = resting_3d_toy(GAME, colors, name, dict(first_fill_points(width, height))[name], width, height)
    return [(next(f"{key[5:]} {value}" for key, value in group.attrib.items() if key.startswith("data-")),
             {point: path.get("fill") for path in group.iter("path") for point in run_pixels(path.get("d"))})
            for group in ET.fromstring(f"<g>{toy['shapes']}</g>")]


@unittest.skipUnless(os.environ.get("BABYZ_GAME_DIR") and (GAME / EXE).is_file(),
                     "Set BABYZ_GAME_DIR to compare with a Babyz installation.")
class InstalledNurseryPropTests(unittest.TestCase):
    def test_original_code_behind_the_resting_toys(self):
        for name, digest in FINGERPRINTS.items():
            self.assertEqual(sha256((GAME / name).read_bytes()).hexdigest(), digest, name)
        for name, address, expected in CODE:
            pe = pefile.PE(str(GAME / name), fast_load=True)
            data = pe.get_data(address - pe.OPTIONAL_HEADER.ImageBase, len(expected) // 2)
            self.assertEqual(data.hex(), expected, f"{name} {address:#x}")
        exe = pefile.PE(str(GAME / EXE))
        exports = {symbol.name.decode(): exe.OPTIONAL_HEADER.ImageBase + symbol.address
                   for symbol in exe.DIRECTORY_ENTRY_EXPORT.symbols if symbol.name}
        self.assertEqual({name: exports[name] for name in EXPORTS}, EXPORTS)
        # The single-color texture shade table that CreateRemap reads.
        self.assertEqual(exe.get_data(0x789364 - exe.OPTIONAL_HEADER.ImageBase, 100), TEXTURE_SHADES)

    def test_toy_vtables_route_the_resting_methods(self):
        for (name, vtable), slots in VTABLES.items():
            pe = pefile.PE(str(GAME / name))
            base = pe.OPTIONAL_HEADER.ImageBase
            imports = {item.address: item.name.decode() for entry in pe.DIRECTORY_ENTRY_IMPORT
                       for item in entry.imports if item.name}
            for offset, expected in slots.items():
                target, = struct.unpack("<I", pe.get_data(vtable - base + offset, 4))
                thunk = pe.get_data(target - base, 6)
                # An import thunk is JMP [IAT entry].
                found = imports[struct.unpack_from("<I", thunk, 2)[0]] if thunk[:2] == b"\xff\x25" else target
                self.assertEqual(found, expected, f"{name} {vtable:#x}+{offset:#x}")
        for (name, address), expected in IMPORTS.items():
            pe = pefile.PE(str(GAME / name))
            imports = {item.address: item.name.decode() for entry in pe.DIRECTORY_ENTRY_IMPORT
                       for item in entry.imports if item.name}
            self.assertEqual(imports[address], expected, f"{name} {address:#x}")


@unittest.skipUnless(os.environ.get("BABYZ_GAME_DIR"), "Set BABYZ_GAME_DIR to rebuilt Babyz files or an installation.")
class RebuiltNurseryPropTests(unittest.TestCase):
    def test_stock_models_leave_depth_shading_off(self):
        module = PeFile(GAME / "Resource/BabyzRez.dll")
        # No toy declares [Key Balls], so ZOrder never computes a depth shade for them.
        for model in ("MILK", "RATTLE", "PANDA", "DOLLY"):
            self.assertNotIn("key balls", lnz_sections(module.get("LNZ", model)), model)
        # BABYMASTER names the chest as key ball 1 but leaves key ball 8 at -1, under a slope of 100.
        master = lnz_sections(module.get("LNZ", "BABYMASTER"))
        self.assertEqual([numbers(master["key balls"][row])[0] for row in (1, 8)], [10, -1])
        self.assertEqual(master["z shade slope"], ["100"])

    def test_resting_rectangles_shapes_and_fills_in_both_layouts(self):
        width, height, _, colors = indexed_bitmap(PeFile(GAME / NURSERY_MODULE).get("BMP", "NURSERY"))
        self.assertEqual((width, height), (1024, 768))
        expected = {(1024, 768): {"Milk Bottle": ((230, 195, 268, 271), (249, 234)),
                                  "Rattle": ((716, 547, 806, 593), (731, 570))},
                    (800, 600): {"Milk Bottle": ((230, 195, 268, 271), (249, 234)),
                                 "Rattle": ((325, 406, 415, 452), (340, 429))}}
        for (room_width, room_height), toys in expected.items():
            points = dict(first_fill_points(room_width, room_height))
            for name, placement in toys.items():
                with self.subTest(room=(room_width, room_height), toy=name):
                    toy = resting_3d_toy(GAME, colors, name, points[name], room_width, room_height)
                    self.assertEqual((toy["rect"], toy["origin"]), placement)

        milk = drawn(colors, "Milk Bottle", width, height)
        # The upright bottle: body balls 1 and 2, the line from ball 2 to 1 after both, then the nipple, its tip ball 3
        # last as the after-tilt brings it nearest, all edged in the outline color.
        self.assertEqual([(name, set(pixels.values())) for name, pixels in milk], [
            ("ball 1", {colors[64], colors[244]}), ("ball 2", {colors[64], colors[244]}),
            ("line 2 1", {colors[64], colors[244]}), ("ball 4", {colors[175], colors[244]}),
            ("ball 3", {colors[175], colors[244]})])
        # Outline mode 2 closes the body ball's ring: its bottom row is all outline.
        body = milk[0][1]
        bottom = max(y for _, y in body)
        self.assertEqual({color for (_, y), color in body.items() if y == bottom}, {colors[244]})
        rattle = drawn(colors, "Rattle", width, height)
        # The Rattle lies with its knob left of the head. The handle line precedes ball 2, and the outline around the
        # model comes last, in the outline color.
        self.assertEqual([name for name, _ in rattle],
                         ["ball 0", "ball 1", "line 2 3", "ball 2", "ball 3", "outline "])
        self.assertEqual(set(rattle[-1][1].values()), {colors[244]})
        # The head shows HERRING in its own colors (texture list mode 0) inside its edges. Its 35-pixel window sits
        # at column 110 of the 256-pixel tile and, moved three rows by the after-tilt's lean of -13, at row 107; row k
        # from the bottom of the circle reads tile row 107 + k.
        rez = PeFile(GAME / "Resource/BabyzRez.dll")
        tile_width, tile_height, texels, source = indexed_bitmap(rez.get("BMP", "HERRING"))
        texels = texels.translate(room_mapping(source, colors))
        head = rattle[1][1]
        for (x, y), color in head.items():
            if color != colors[244]:
                row, column = 107 + 16 - y, 110 + x - 34
                self.assertEqual(color, colors[texels[(255 - row) % tile_height * tile_width + column % tile_width]])
        self.assertEqual(set(head.values()), {colors[value] for value in texels} | {colors[244]})

    def test_resting_dolls_in_both_layouts(self):
        module = PeFile(GAME / "Resource/BabyzRez.dll")
        script = ScpFile(module.get("SCP", "DOLL"), command_table(script_source(GAME)))
        resting = script.actions[4]
        self.assertEqual((script.start_state, resting.start_state, resting.end_state, len(resting.scripts)), (1, 3, 3, 1))
        self.assertEqual(motion_frames(script.scripts[resting.scripts[0]]), [297, 297, 297])
        _, _, _, colors = indexed_bitmap(PeFile(GAME / NURSERY_MODULE).get("BMP", "NURSERY"))
        expected = {(1024, 768): {"Panda Bear": ((385, 494, 466, 596), (426, 582)),
                                  "Pink Rag Doll": ((826, 439, 915, 546), (872, 532))},
                    (800, 600): {"Pink Rag Doll": ((447, 366, 536, 473), (493, 459))}}
        for (room_width, room_height), toys in expected.items():
            points = dict(first_fill_points(room_width, room_height))
            self.assertEqual(set(toys), set(points) & {"Panda Bear", "Pink Rag Doll"})
            for name, placement in toys.items():
                with self.subTest(room=(room_width, room_height), toy=name):
                    toy = resting_3d_toy(GAME, colors, name, points[name], room_width, room_height)
                    self.assertEqual((toy["rect"], toy["origin"]), placement)

        panda = drawn(colors, "Panda Bear", 1024, 768)
        # Each primitive keeps the pixels that no later one covers: the lines left visible, and the paint in its
        # drawing order. The eye highlights lie wholly under the larger eyes.
        self.assertEqual([name for name, _ in panda if name.startswith("line")],
                         ["line 4 12", "line 12 14", "line 4 6", "line 7 5", "line 15 13", "line 11 2", "line 3 2"])
        # The chest, ear and pad paint recolor COTTONWHITE (texture list mode 1) into color 65's group: its index 64
        # takes shade 5, and its white index 0, which the loader looks up as 245, wraps to 39.
        cotton = {colors[39], colors[65]}
        self.assertEqual([(name, set(pixels.values())) for name, pixels in panda if name.startswith("paint")], [
            ("paint 1", cotton), ("paint 14", cotton), ("paint 6", cotton), ("paint 11", cotton),
            ("paint 2", {colors[52]}), ("paint 2", {colors[52]}), ("paint 3", cotton), ("paint 5", cotton),
            ("paint 13", cotton), ("paint 9", {colors[15]})])
        # The head shows COTTONWHITE in its own colors (mode 0) inside its outline-mode-1 edges.
        self.assertEqual(set(dict(panda)["ball 2"].values()), {colors[245], colors[64], colors[244]})
        dolly = drawn(colors, "Pink Rag Doll", 1024, 768)
        self.assertEqual([name for name, _ in dolly if name.startswith("line")],
                         ["line 0 15", "line 15 0", "line 2 1", "line 4 12", "line 4 6", "line 12 14", "line 15 7",
                          "line 5 7", "line 13 15", "line 5 21", "line 13 22"])
        self.assertEqual([(name, set(pixels.values())) for name, pixels in dolly if name.startswith("paint")],
                         [("paint 2", {colors[53]})] * 2)
        # The dress shows PLAIDRED, the head, hands and tail TERRYPINK, the hair COTTONRED and the shoes BLACKNOISE,
        # each in nearly all of its own colors (mode 0), plus the outline color of the outlined balls.
        rez = PeFile(GAME / "Resource/BabyzRez.dll")
        for texture, balls in (("PLAIDRED", (0, 1, 4, 7, 12, 15)), ("TERRYPINK", (2, 6, 14)),
                               ("COTTONRED", range(23, 38)), ("BLACKNOISE", (5, 13, 21, 22))):
            _, _, texels, source = indexed_bitmap(rez.get("BMP", texture))
            allowed = {colors[value] for value in texels.translate(room_mapping(source, colors))} | {colors[244]}
            names = {f"ball {ball}" for ball in balls}
            used = {color for name, pixels in dolly if name in names for color in pixels.values()}
            with self.subTest(texture=texture):
                self.assertTrue(used <= allowed)
                self.assertGreaterEqual(len(used), len(allowed) - 2)

    def test_carried_containers_keep_their_contents_in_a_saved_nursery(self):
        rows = [toy_record(fr"\Resource\Toyz\{name}.toy", name, i, (180, 300, 180, 300))
                for i, name in enumerate(("Block Bucket", "Cookie Jar", "Rose Seeds", "Blue Picture Frame",
                                          "Red Picture Frame", "Medicine Bottle", "Red Toy Car"), 1)]
        with TemporaryDirectory() as folder:
            path = Path(folder) / "placement.lkv"
            path.write_bytes(b"".join(rows))
            html = nursery_page(toy_placements=path)
        for kind in ("block-bucket-1", "cookie-jar-2", "rose-seeds-3", "blue-picture-frame-4", "red-picture-frame-5",
                     "medicine-bottle-6", "toy-car-7", "medicine-dropper", "rose-seed", "cookie"):
            with self.subTest(toy=kind):
                self.assertEqual(html.count(f'<g id="{kind}"'), 1)
        self.assertEqual(html.count('<template id="picture-tools">'), 1)
        self.assertEqual(html.count('id="nursery-toy-audio"'), 1)
        self.assertEqual(html.count('data-toy-kind="block" tabindex="0"'), 12)
        for kind in ("cookie", "rose-seed", "blue-picture-frame", "red-picture-frame", "medicine-bottle"):
            self.assertEqual(html.count(f'toyScene.addEventListener("babyz-{kind}-pickup"'), 1, kind)

    def test_generated_nursery_preserves_every_toy_and_the_order_of_equal_depths(self):
        # Save the seven large-layout points, shift the dolls together and put
        # a second bottle level with the first one in reverse session order.
        first = dict(first_fill_points(1024, 768))
        fresh = {name: (key, int(x), int(y)) for key, name, x, y in page_toys(play_nursery=True)}
        placements = [("Milk Bottle", 85, 0, 0), ("Milk Bottle", 12, 90, 0),
                      ("Red Picture Frame", 21, 0, 0), ("Intercom", 22, 0, 0), ("Rubber Star Ball", 23, 0, 0),
                      ("Panda Bear", 31, 40, -10), ("Pink Rag Doll", 32, 40, -10), ("Rattle", 33, 0, 0)]
        rows = []
        expected = {}
        for name, session, dx, dy in placements:
            x, y = first[name]
            rows.append(toy_record(fr"\Resource\Toyz\{name}.toy", name, session, (x + dx, y + dy) * 2))
            key, left, top = fresh[name]
            expected[f"{key}-{session}"] = (name, left + dx, top + dy)
        with TemporaryDirectory() as folder:
            path = Path(folder) / "placement.lkv"
            path.write_bytes(b"".join(rows))
            loaded = page_toys(toy_placements=path)
        self.assertEqual(len(loaded), len(expected))
        self.assertEqual({key: (name, int(x), int(y)) for key, name, x, y in loaded}, expected)
        self.assertEqual([key for key, name, *_ in loaded if name == "Milk Bottle"],
                         [fresh["Milk Bottle"][0] + suffix for suffix in ("-85", "-12")])


@unittest.skipUnless(os.environ.get("BABYZ_GAME_DIR"), "Set BABYZ_GAME_DIR to rebuilt Babyz files or an installation.")
class RebuiltNurseryPlacementTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # The measured starting sizes in babyz/nursery.md differ from the later resting poses.
        # Centre each rectangle independently of the renderer. The three 2D toys keep their draw points.
        sizes = {"Milk Bottle": (38, 76), "Rattle": (46, 88), "Panda Bear": (83, 107), "Pink Rag Doll": (89, 110)}
        points = dict(first_fill_points(1024, 768))
        rectangles = {}
        for name, (width, height) in sizes.items():
            x, y = points[name]
            left, top = x - width // 2, y - height // 2
            rectangles[name] = (left, top, left + width, top + height)
        cls.data = room_records("Nursery", rectangles=rectangles)
        cls.records = saved_toy_placements(cls.data)

    def test_the_saved_toys_have_the_rectangles_of_the_tilted_frames(self):
        # With the after-tilt every 3D toy of the first fill draws its saved rectangle about its first-fill point: the
        # Milk Bottle at its resting roll, the Rattle upright at any roll from -7 to 6 of GetRestingZ's draw from -8 to
        # 8, and both dolls in frame 297 at a roll of 7 of the same draw.
        _, _, _, colors = indexed_bitmap(PeFile(GAME / NURSERY_MODULE).get("BMP", "NURSERY"))
        points = dict(first_fill_points(1024, 768))
        for name, rolls in (("Milk Bottle", [64]), ("Rattle", range(-7, 7)), ("Panda Bear", [7]),
                            ("Pink Rag Doll", [7])):
            for roll, pose in zip(rolls, posed_3d_toys(GAME, colors, name, rolls), strict=True):
                left, top, right, bottom = pose["bounds"]
                size = {"left": 0, "top": 0, "right": right - left, "bottom": bottom - top}
                x, y = centering_offset(size, points[name])
                with self.subTest(toy=name, roll=roll):
                    self.assertEqual((x, y, x + right - left, y + bottom - top), self.records[name][0].rect)

    def test_saved_nursery_places_its_first_fill_where_a_fresh_one_does(self):
        # The starting rolls change when the toys settle. Their centres, stacking order and session IDs must survive.
        def room_toys(**options):
            html = nursery_page(**options)
            # Both first fills and the imported host draw the five unique covers behind the toys.
            start = html.index('<svg class="closet-contents" id="nursery-bookshelf"')
            self.assertLess(start, PAGE_TOY.search(html).start())
            shelf = ET.fromstring(html[start:html.index("</svg>", start) + 6])
            self.assertEqual(shelf.get("viewBox"), "0 0 1024 768")
            self.assertEqual(shelf.get("data-slots"), "170,289,215,364;215,291,260,366;260,293,305,368;"
                             "305,295,360,370;360,297,405,372;405,299,460,374;460,301,505,376")
            # Draw clips the overlapping 58 × 70 covers together against EntireArea (VA 0x662b69).
            clip = shelf.find("defs/clipPath")
            self.assertEqual(clip.find("rect").attrib, {"x": "153", "y": "276", "width": "360", "height": "103"})
            covers = shelf.find("g[@clip-path]")
            self.assertEqual(covers.get("clip-path"), f"url(#{clip.get('id')})")
            self.assertEqual([(use.get("data-takes"), use.get("data-slot"), use.get("transform"))
                              for use in covers if "data-unique" in use.attrib and "display" not in use.attrib],
                             [("toy-book", "0", "translate(63 202)"), ("shape-book", "1", "translate(108 204)"),
                              ("number-book", "2", "translate(153 206)"), ("color-book", "3", "translate(203 208)"),
                              ("alphabet-book", "4", "translate(253 210)")])
            return PAGE_TOY.findall(html)

        fresh = room_toys(play_nursery=True)
        self.assertEqual([name for _, name, *_ in fresh], ["Red Picture Frame", "Milk Bottle", "Rubber Star Ball",
                                                           "Intercom", "Pink Rag Doll", "Rattle", "Panda Bear"])
        with TemporaryDirectory() as folder:
            path = Path(folder) / "placement.lkv"
            path.write_bytes(self.data)
            loaded = room_toys(toy_placements=path)
        self.assertEqual([(f"{toy}-{self.records[name][0].session_id}", name, x, y) for toy, name, x, y in fresh],
                         loaded)
        # The smaller layout leaves out the Panda Bear and puts the Pink Rag Doll and the Rattle elsewhere, which
        # changes their order.
        smaller = room_toys(play_nursery=True, smaller_layout=True)
        self.assertEqual([name for _, name, *_ in smaller], ["Red Picture Frame", "Milk Bottle", "Rubber Star Ball",
                                                             "Intercom", "Rattle", "Pink Rag Doll"])
        self.assertEqual(smaller[:4], fresh[:4])
        self.assertEqual(smaller[0][2:], ("511", "-63"))
        # The live doll is placed by its centre. The resting raster origin (493, 459) is checked separately.
        self.assertEqual(smaller[5][2:], ("491", "419"))


if __name__ == "__main__":
    unittest.main()
