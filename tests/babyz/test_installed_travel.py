"""Compare house navigation with rebuilt resources and the original program (babyz/travel.md)."""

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
from tests.babyz.room_fixture import attic_names
from tests.babyz.test_house_travel import BAR, HOUSE, Page
from tests.babyz.test_installed_rooms import immediate
from tools.babyz.baby_book import BOOK_BITMAPS
from tools.babyz.nursery_browser import toy_banner
from tools.babyz.house_browser import (BAR_FILMSTRIP, CAMERA_BUTTON, FIRST_ROOM, HOUSE_BUTTONS, HOUSE_FILMSTRIP,
                                       HOUSE_TILE, MIC_BUTTON, MIC_METER, NAV_BUTTON, NAV_OFFSET, SHORTCUTS, banner_tips, house_layout,
                                       adoption_certificate, write_house_page)
from tools.babyz.kitchen_fridge import bounds, frames_of
from tools.babyz.nursery_browser import sound_bank
from tools.babyz.room_inventory import sound_paths

GAME = Path(os.environ.get("BABYZ_GAME_DIR", ""))
EXE = "Babyz.exe"
LIBRARY, WAVES = "Resource/BabyzRez.dll", "Resource/BabyzSnd.dll"
BACK_YARD, NURSERY = "Resource/Area/Back Yard.env", "Resource/Area/Nursery.env"
FINGERPRINTS = {
    EXE: "0635926f62be3d7acb9294ff681b71c6f7e9a1d3a5a0b3c288845b564a8e8690",
    LIBRARY: "740a2c74188de9b049de73fd963e1891da1fe0ff6a85e82cfa0c7e671feba54a",
    WAVES: "95c28b96b65cc056972d09ead53b421b061c76b5f34c02a8f9949762fa3d8910",
    BACK_YARD: "7a06e2f96c5bda8cd2d64c560d36889d1c1aa66051e6d67b9fa0f00762aaaf66",
    NURSERY: "2a8f3952d6191f6e168be41c4515a9bcc5b565428634bed3b1d3f056b1ca01f5",
}
# The routines and globals the travel page and its documentation cite.
EXPORTS = {
    "??0Sprite_BBar_X1@@QAE@XZ": 0x650ba7,
    "?InitBBar_X1@Sprite_BBar_X1@@QAEXF@Z": 0x6516e2,
    "?show_house_navigation_dialog@Sprite_BBar_X1@@IAEXXZ": 0x6514f7,
    "?FixRects@Sprite_BBar_X1@@UAEX_N@Z": 0x651bca,
    "?on_house_navigation_button_pressed@Sprite_BBar_X1@@IAEXAB_N@Z": 0x652d6e,
    "?do_depression_detection@Sprite_BBar_X1@@IAE_NAB_N@Z": 0x652efa,
    "?RunClicks@Sprite_BBar_X1@@UAEXXZ": 0x6555b5,
    "?set_draw_position@Sprite_BBar_X1@@QAEXXZ": 0x655ad7,
    "?draw_button_bar@Sprite_BBar_X1@@IAEXPAU?$XTRect@HJ@@0PAVXDrawPort@@W4EStackDraw@@@Z": 0x656414,
    "??0Sprite_House_Nav@@QAE@XZ": 0x66b0a7,
    "?on_attic_button_pressed@Sprite_House_Nav@@IAEXXZ": 0x66b646,
    "?on_closet_button_pressed@Sprite_House_Nav@@IAEXXZ": 0x66b693,
    "?on_family_button_pressed@Sprite_House_Nav@@IAEXXZ": 0x66b6e0,
    "?on_kitchen_button_pressed@Sprite_House_Nav@@IAEXXZ": 0x66b72d,
    "?on_nursery_button_pressed@Sprite_House_Nav@@IAEXXZ": 0x66b77a,
    "?on_playroom_button_pressed@Sprite_House_Nav@@IAEXXZ": 0x66b7c7,
    "?on_yard_button_pressed@Sprite_House_Nav@@IAEXXZ": 0x66b814,
    "?special_set_draw_point@Sprite_House_Nav@@QAEXABU?$XTPoint@H@@@Z": 0x66b982,
    "?draw_tiles@Sprite_House_Nav@@IAEXPAU?$XTRect@HJ@@0PAVXDrawPort@@W4EStackDraw@@@Z": 0x66bfeb,
    "?hide_myself@Sprite_House_Nav@@IAEXXZ": 0x66c088,
    "?InitHouse_Nav@Sprite_House_Nav@@QAEXF@Z": 0x66c0b3,
    "?calculate_house_background_area_data@Sprite_House_Nav@@IAEXXZ": 0x66cc22,
    "?calculate_total_number_of_rows_and_columns@Sprite_House_Nav@@IAEXXZ": 0x66cd7a,
    "?FixRects@Sprite_House_Nav@@MAEX_N@Z": 0x66d22f,
    "?do_depression_detection@Sprite_House_Nav@@IAEXAB_N@Z": 0x66d68d,
    "?do_highlighting_detection@Sprite_House_Nav@@IAEXAB_N@Z": 0x66e94c,
    "?RunClicks@Sprite_House_Nav@@UAEXXZ": 0x66f8f3,
    "?Draw@Sprite_House_Nav@@MAEXPAU?$XTRect@HJ@@0PAVXDrawPort@@W4EStackDraw@@@Z": 0x6701af,
    "?InitOberon@Oberon@@QAEXXZ": 0x5f1754,
    "?Run@Oberon@@QAEXXZ": 0x5f3287,
    "?KillOberon@Oberon@@UAEXXZ": 0x5f275b,
    "?RunTransitions@Oberon@@QAE_NXZ": 0x5f2ee2,
    "?MoveAlpoToHere@Oberon@@QAEAAVAlpoSprite@@AAV2@H@Z": 0x5f3a73,
    "?MoveAlpoToHost@Oberon@@QAEAAVAlpoSprite@@AAV2@AAVHost@@H@Z": 0x5f3c95,
    "?MoveBBar_X1@Oberon@@QAEXXZ": 0x5f3d56,
    "?NewArea@Oberon@@QAEPAVArea@@PBD@Z": 0x5f487b,
    "?GetArea@Oberon@@QBEPAVArea@@PBD@Z": 0x5f4918,
    "?GoToArea@Area@@UAEXXZ": 0x4150c0,
    "?ExitArea@Area@@UAEXXZ": 0x4150e0,
    "?InitTempAlpo@Area@@UAEXXZ": 0x42e920,
    "?KillTempAlpo@Area@@UAEXXZ": 0x42e920,
    "?GetHorizonAt@DownloadArea@@UBEHABU?$XTPoint@H@@@Z": 0x416420,
    "?GetMoveChrz@Area@@UBE_NXZ": 0x67e920,
    "?GetWorldBoundary@Area@@UBEXAAU?$XTRect@HJ@@@Z": 0x68722e,
    "?RealGoToArea@Area@@UAEXXZ": 0x687a8a,
    "?RealExitArea@Area@@UAEXXZ": 0x687e4a,
    "?HideChrz@Area@@UAEXXZ": 0x68817d,
    "?MoveChrz@Area@@UAEXXZ": 0x6885c8,
    "?RealInitArea@DownloadArea@@UAEXXZ": 0x688fa0,
    "?DoInitDownload@DownloadArea@@UAEXABVLoadInfo@@PAVXLibraryList@@@Z": 0x689341,
    "?RealExitArea@DownloadArea@@UAEXXZ": 0x689bb1,
    "?InitHost@Host@@QAEXW4EOpen@@_NH@Z": 0x5e3313,
    "?RunClicks@Host@@UAEXXZ": 0x5e3873,
    "?RunAlways@Host@@UAEXXZ": 0x5e393e,
    "?RunUpdate@DownloadArea@@UAEXXZ": 0x689cb3,
    "?InitFillOnce@Host@@UAEXXZ": 0x5e3597,
    "?GetCanBeLeftInCurrentArea@CharacterSprite@@UBE_NXZ": 0x419bc0,
    "?SetCanBeLeftInCurrentArea@CharacterSprite@@UAEX_N@Z": 0x419c30,
    "?RunUpdate@BabySprite@@UAEXXZ": 0x58749a,
    "?Draw@BabySprite@@UAEXPAU?$XTRect@HJ@@0PAVXDrawPort@@W4EStackDraw@@@Z": 0x5887a0,
    "?ResetCharacter@BabySprite@@UAEXXZ": 0x58e338,
    "?ResetStack@BabySprite@@UAEXW4ResetType@@H@Z": 0x59129f,
    "?SupressNextAutoTransition@ScriptSprite@@UAEXXZ": 0x4d8ed2,
    "?DetachSprites@CharacterSprite@@UAEXHH@Z": 0x5d8114,
    "?GetSpriteRotation1@CharacterSprite@@UBEHPAVAlpoSprite@@@Z": 0x5d6aa5,
    "?SwitchToNewEnvironment@BabySprite@@UAEXXZ": 0x58e81e,
    "?Execute@BabyGoalEnterPlayscene@@UAEXAAVCharacterSprite@@AAVGoalToken@@@Z": 0x546049,
    "?Execute@BabyPlanEnterPlayscene@@UAEXAAVCharacterSprite@@AAVPlanToken@@@Z": 0x56c1d0,
    "?RegisterDefaultPlans@SBehaviorRegistry@@SAXXZ": 0x5a5e7d,
    "??0GoalToken@@QAE@HHV?$XTSmartPtr@PAVAlpoSprite@@@@0HHH@Z": 0x5a9f57,
    "?Execute@BabyStateInCrib@@UAEXAAVCharacterSprite@@_N1@Z": 0x5c7fff,
    "?SetDrawPoint@AlpoSprite@@UAE?AU?$XTPoint@H@@U2@@Z": 0x641f9e,
    "?ClipToPlaypen@AlpoSprite@@UAEXXZ": 0x64268f,
    "?PlaySoundIndex@AlpoSprite@@UBE?AVDxSHandle@@H_NHHH@Z": 0x64372b,
    "??1Sprite_Bi_State_Alpo@@UAE@XZ": 0x658933,
    "?XSoundStopAll@XSound@@QBEXXZ": 0x4f32d3,
    "?DrawFilmstripImage@Filmstrip@@QAEXFPAVXAbstractDraw@@PBU?$XTRect@HJ@@1H_N@Z": 0x4abc89,
    "?rand2@@YAHHH@Z": 0x4f9165,
    "?SetInstData@CDataFile@@QBEXPBDPBXKK@Z": 0x4c9a37,
    "?GetInstData@CDataFile@@QBE_NPBDPAXKK_N@Z": 0x4c9d77,
    "?GetInstCString@CDataFile@@QBE_NPBDPADI_N@Z": 0x4ca014,
    "?SetInstCString@CDataFile@@QBEXPBD0@Z": 0x4ca03b,
    "?g_DataFile@@3VCDataFile@@B": 0x7c1690,
    "?g_ShlGlobals@@3PAVCShlGlobals@@A": 0x7c4858,
    "?g_CursorSprite@@3PAVCursorSprite@@A": 0x7c71a0,
    "?g_Oberon@@3VOberon@@A": 0x7c7410,
    "?s_UserGrab@AlpoSprite@@2V?$XTSmartPtr@PAVAlpoSprite@@@@A": 0x7c8568,
    "?s_UserStop@AlpoSprite@@2V?$XTSmartPtr@PAVAlpoSprite@@@@A": 0x7c8578,
}
SET_DRAW_POINT = "?SetDrawPoint@AlpoSprite@@UAE?AU?$XTPoint@H@@U2@@Z"
PLAY_SOUND = "?PlaySoundIndex@AlpoSprite@@UBE?AVDxSHandle@@H_NHHH@Z"
ROOM_CHANGE = {0x104: "?GoToArea@Area@@UAEXXZ", 0x108: "?ExitArea@Area@@UAEXXZ", 0x10c: "?RealGoToArea@Area@@UAEXXZ",
               0x114: "?HideChrz@Area@@UAEXXZ", 0x118: "?MoveChrz@Area@@UAEXXZ", 0xd8: "?GetMoveChrz@Area@@UBE_NXZ",
               0xb0: "?GetWorldBoundary@Area@@UBEXAAU?$XTRect@HJ@@@Z", 0x24: "?InitFillOnce@Host@@UAEXXZ"}
# The vtable slots the travel goes through. GoToArea and ExitArea call slots +0x10c and +0x110, the rooms' Host tables
# inherit the DownloadArea one, and its InitTempAlpo and KillTempAlpo are the empty body the rooms override.
VTABLES = {
    "??_7Area@@6BHost@@@": {**ROOM_CHANGE, 0x110: "?RealExitArea@Area@@UAEXXZ"},
    "??_7DownloadArea@@6BHost@@@": {**ROOM_CHANGE, 0x110: "?RealExitArea@DownloadArea@@UAEXXZ",
                                    0x0: "?RunClicks@Host@@UAEXXZ", 0x4: "?RunAlways@Host@@UAEXXZ",
                                    0x8: "?RunUpdate@DownloadArea@@UAEXXZ",
                                    0x78: "?GetHorizonAt@DownloadArea@@UBEHABU?$XTPoint@H@@@Z",
                                    0xc8: "?RealInitArea@DownloadArea@@UAEXXZ", 0x11c: "?InitTempAlpo@Area@@UAEXXZ",
                                    0x120: "?KillTempAlpo@Area@@UAEXXZ"},
    "??_7Sprite_Util@@6BXSound@@@": {0x44: SET_DRAW_POINT},
    "??_7BabySprite@@6BXSound@@@": {0x44: SET_DRAW_POINT,
                                    0x98: "?ResetStack@BabySprite@@UAEXW4ResetType@@H@Z",
                                    0xd4: "?SupressNextAutoTransition@ScriptSprite@@UAEXXZ",
                                    0x2ec: "?ClipToPlaypen@AlpoSprite@@UAEXXZ",
                                    0x3c8: "?ResetCharacter@BabySprite@@UAEXXZ",
                                    0x3cc: "?SwitchToNewEnvironment@BabySprite@@UAEXXZ",
                                    0x4a8: "?DetachSprites@CharacterSprite@@UAEXHH@Z",
                                    0x52c: "?GetCanBeLeftInCurrentArea@CharacterSprite@@UBE_NXZ",
                                    0x530: "?SetCanBeLeftInCurrentArea@CharacterSprite@@UAEX_N@Z"},
    "??_7Sprite_House_Nav@@6BXSound@@@": {0x44: SET_DRAW_POINT, 0x380: PLAY_SOUND},
    "??_7Sprite_BBar_X1@@6BXSound@@@": {0x44: SET_DRAW_POINT, 0x380: PLAY_SOUND},
}
IMPORTS = {0x6c83e0: "sprintf", 0x6c840c: "strcmp", 0x6c842c: "rand"}
STRCMP = 0x6b4fcc
CODE = (
    # Sprite_House_Nav::RunClicks: while a chosen room's count at 0x49ac is set, it counts down. At 0 it looks up the
    # room named at 0x49b0, makes it the area Oberon goes to next (Oberon + 0x14), runs the move, hides the house and
    # names Limbo again.
    (0x66f8ff, "83b85c0e000000746e8b4db88b915c0e000083ea018b45b889905c0e00008b4db883b95c0e000000754d8b55b881c2600e00"
               "0052b910747c00e8db4ff8ff50b924747c00e85874dcffb910747c00e89035f8ff8b4db881e9503b0000e828c7ffff6838877a00"),
    # The house and the bar take presses and light buttons only while no sprite is grabbed or stopped by the hand
    # (s_UserGrab and s_UserStop hold no sprite).
    (0x66f988, "ff908c02000085c00f85bc0100008b0d74857c00894df0837df0000f85a90100008b1584857c008955ec837dec00"),
    (0x6555f7, "ff908c02000085c00f85520200008b0d74857c00894de8837de8000f853f0200008b1584857c008955e4837de400"),
    # The pointer at shell offset 0x614 lies inside a button when left <= x < right and top <= y < bottom: the Attic's
    # button in the house's highlighting, the Nav button in the bar's press test.
    (0x66e99c, "8b0d58487c008d940114060000899584fcffff8b8518fcffff055c450000898588fcffff8b8d84fcffff8b9588fcffff8b01"
               "3b027c478b8d84fcffff8b9588fcffff8b013b42087d348b8d84fcffff8b9588fcffff8b41043b42047c208b8d84fcffff8b95"
               "88fcffff8b41043b420c7d0cc78514fcffff01000000"),
    (0x653ab2, "8b1558487c008d840a140600008985a8feffff8b8da4feffff81c130470000898dacfeffff8b95a8feffff8b85acfeffff8b0a"
               "3b087c478b95a8feffff8b85acfeffff8b0a3b48087d348b95a8feffff8b85acfeffff8b4a043b48047c208b95a8feffff8b85"
               "acfeffff8b4a043b480c7d0cc78594feffff01000000"),
    # calculate_house_background_area_data: the house's rectangle measured one pixel wider and taller, plus 10 for
    # the margin without downloaded areas.
    (0x66cc22, "558bec5156894dfc8b45fc8b108b4dfcff52388bf08b45fc8b108b4dfcff52388b4e082b0883c1018b55fc898a4c4900008b45"
               "fc8b108b4dfcff52388bf08b45fc8b108b4dfcff52388b4e0c2b480483c1018b55fc898a504900008b45fc83b8604900000074"
               "268b4dfc8b55fc8b824c4900008981704900008b4dfc8b55fc8b825049000089816c490000eb2a8b4dfc8b914c49000083c20a"
               "8b45fc8990704900008b4dfc8b915049000083c20a8b45fc89906c4900005e8be55dc3"),
    # InitHouse_Nav: the columns and rows of 32-pixel tiles give the house's size, and the picture lies in its middle,
    # each half truncated.
    (0x66c9c3, "8b888c490000c1e1058b9578f9ffff898a844900008b8578f9ffff8b8890490000c1e1058b9578f9ffff898a88490000"),
    (0x66ca04, "8b8d78f9ffff8b9578f9ffff8b81844900002b824c490000992bc2d1f88b8d78f9ffff8981a44900008b9578f9ffff8b8578f9"
               "ffff8b8a884900002b88504900008bc1992bc2d1f88b9578f9ffff8982a8490000"),
    # Sprite_House_Nav::FixRects: without downloaded areas the buttons are placed from the picture's corner, and the
    # Attic's button from its place at 0x4508 with its size 103 by 32.
    (0x66d2c7, "8b55e083ba60490000007402eb338b45e08b108b4de0ff52388b008b4de00381a44900008945fc8b55e08b028b4de0ff50388b"
               "48048b55e0038aa8490000894df4"),
    (0x66d33a, "8b55e08b45fc0382084500008b4de089815c4500008b55e08b45f403820c4500008b4de08981604500008b55e08b825c450000"
               "83c0678b4de08981644500008b55e08b826045000083c0208b4de0898168450000"),
    # InitBBar_X1 without a saved position: orientation 0, the top left, for a shell at most 1000 wide or 680 high,
    # and 1, the lower left, otherwise. The frame is named from the table at 0x7a506c, five bytes a name.
    (0x651994, "81f9e80300007e3e8b1558487c0081c2c005000089957cfaffff8b857cfaffff8b8d7cfaffff8b500c2b510481faa802000"
               "07e128b8550faffffc780c447000001000000eb108b8d50faffffc781c4470000000000008b9550faffff8b82c44700006bc005"
               "056c507a00"),
    (0x7a506c, "544c0000004c4c000000"),
    # Sprite_BBar_X1::FixRects switches on the orientation: orientation 0 places the Nav button from its offsets at
    # 0x457c and 0x4580, orientation 1 from 0x4574 and 0x4578, and both give it a 35-pixel square.
    (0x651c79, "8b88c4470000894dac837dac030f875f0d00008b55acff2495af2a6500"),
    (0x652aaf, "961c6500ed1f6500"),
    (0x651e38, "8b4db48b55f003917c4500008b45b48990304700008b4db48b55f40391804500008b45b48990344700008b4db48b913047000083"
               "c2238b45b48990384700008b4db48b913447000083c2238b45b489903c470000"),
    (0x65218e, "8b4db48b55f00391744500008b45b48990304700008b4db48b55f40391784500008b45b48990344700008b4db48b913047000083"
               "c2238b45b48990384700008b4db48b913447000083c2238b45b489903c470000"),
    # set_draw_position: orientation 0 puts the bar's middle at the shell's left - 16 and top - 3 plus half its width
    # and height, orientation 1 at the left - 3 plus half its width and 16 below the bottom less half its height. Each
    # half is (size - sign) >> 1, truncated.
    (0x655b0d, "8b88c4470000898de8feffff83bde8feffff030f87520400008b95e8feffffff24957c5f6500"),
    (0x655f7c, "335b6500485d6500"),
    (0x655bd2, "2b01992bc2d1f88b55e08d4402f0"),
    (0x655c09, "2b4104992bc2d1f88b55e48d4402fd"),
    (0x655de7, "2b01992bc2d1f88b55e08d4402fd"),
    (0x655e1e, "2b4104992bc2d1f88b55ec2bd083c210"),
    # draw_button_bar: orientation 0 takes the offsets of index 2 and 3 and the name TL, orientation 1 index 0 and 1
    # and LL. The Nav button draws its lit frame in state 1 and its pressed frame in state 2.
    (0x656437, "8b88c4470000898d9cfeffff83bd9cfeffff030f878f0000008b959cfeffffff2495d17f6500"),
    (0x657fd1, "5d6465007e646500"),
    (0x65645d, "c745e802000000c745ec030000006840547a008d45c050e847eb050083c408eb61c745e800000000c745ec010000006844547a00"),
    (0x656b13, "8b919445000089958cfeffff83bd8cfeffff01741283bd8cfeffff020f84d9000000"),
    # show_house_navigation_dialog: orientation 0 puts the house's middle 25 right of the bar's right edge and 25 below
    # its top plus half the house, orientation 1 50 right of the bar's left edge plus half the house and 5 above its
    # top less half the house.
    (0x6515a7, "8b91c44700008995b8fbffff83bdb8fbffff030f87b30000008b85b8fbffffff2485d2166500"),
    (0x6516d2, "cd156500f8156500"),
    (0x6515cd, "8b45f4992bc2d1f88b4ddc03c8034de8894dec8b45f8992bc2d1f88b55d803d00355e48955f0e9b90000008b45f4992bc2d1f88b"
               "4dd403c8034dd0894dec8b45f8992bc2d1f88b55d82bd02b55fc8955f0e98e000000"),
    # DrawFilmstripImage draws no wider and no higher than the rectangle it is given. The house's Draw gives each
    # frame its button's rectangle.
    (0x4abd9f, "8b45bc8b4ddc2b4dd43bc17d118b55dc2b55d42b55bc8b45dc2bc28945dc8b4dc0898dd4feffff8b55e02b55d83995d4feffff"
               "7d1d"),
    # on_house_navigation_button_pressed plays slot 0 of the bar's sound list at volume 100 and shows the house. Each
    # room's handler of the house does the same with the house's list.
    (0x652d77, "6a006a006a646a006a008d45ec508b4de88b118b4de8ff92800300008b4de8e85ce7ffff"),
    # Oberon::Run calls only the current area's RunClicks, RunAlways and RunUpdate (Host slots +0x0, +0x4 and +0x8).
    (0x5f32a3, "8b4db88b51108955b48b45b48b108b4db4ff128b45d08945b08b4db88b51108955b08b45b08b108b4db0ff52048b45cc8945ac8b"
               "4db88b51108955ac8b45ac8b108b4dacff5208"),
    # Oberon::RunTransitions acts only on a next area that is set and is not the current one. It exits the current
    # area through slot +0x108, makes the next one current and goes to it through slot +0x104.
    (0x5f2eeb, "8b45d48b4820894dfc837dfc000f84d60100008b55d48b42108945f88b4dd48b512033c03b55f80f95c0"),
    (0x5f2f2b, "8b42108945d08b4dd08b118b4dd0ff92080100008b4dd4e8410e0000"),
    (0x5f30b1, "8b4dd48b51108955cc8b45cc8b108b4dccff92040100008b4dd4e8b80c0000"),
    (0x4150c0, "558bec51894dfc8b45fc8b108b4dfcff920c0100008be55dc3"),
    (0x4150e0, "558bec51894dfc8b45fc8b108b4dfcff92100100008be55dc3"),
    # Area::RealGoToArea moves the cursor into the area, builds the props (+0x11c), brings the bar when slot +0xd0
    # answers true and moves the characters in (+0x118) when GetMoveChrz does, which returns true.
    (0x687ad9, "518b15a0717c0052b910747c00e8aac1f6ff"),
    (0x687b64, "8b8564ffffff8b108b8d64ffffffff921c010000"),
    (0x687b9f, "8b8564ffffff8b108b8d64ffffffff92d000000025ff00000085c0740ab910747c00e890c1f6ff"),
    (0x687bc6, "8b8564ffffff8b108b8d64ffffffff92d800000025ff00000085c074148b8564ffffff8b108b8d64ffffffff9218010000"),
    (0x67e920, "558bec51894dfcb0018be55dc3"),
    # Area::RealExitArea deletes the props (+0x120), resets each character of the room that cannot be left in it
    # (+0x18, +0x52c, +0x3c8) and collects the characters (+0x114). DownloadArea::RealExitArea first stops the room's
    # sounds.
    (0x687ea5, "8b45948b108b4d94ff9220010000"),
    (0x687fdf, "8b45f08b4de48b1481899578ffffff8b8578ffffff8b108b8d78ffffffff521825ff00000085c074618b45b4898574ffffff8b"
               "4df08b55e48b048a898574ffffff8b8d74ffffff8b118b8d74ffffffff922c05000025ff00000085c0752c8b45b0898570ffff"
               "ff8b4df08b55e48b048a898570ffffff8b8d70ffffff8b118b8d70ffffffff92c8030000"),
    (0x68810c, "8b45948b108b4d94ff9214010000"),
    (0x689bb1, "558bec51894dfc8b4dfc81c1c4070000e80d97e6ff8b4dfce87ce2ffff8be55dc3"),
    # Area::MoveChrz moves each collected character that cannot be left behind into the new area and calls its
    # SwitchToNewEnvironment (+0x3cc).
    (0x6886ed, "8b55e88b028b4de8ff902c05000025ff00000085c07402eb1e6aff8b4de851b910747c00e85db3f6ff8b55e88b028b4de8ff90"
               "cc030000"),
    # ResetCharacter discards the queued frames and suppresses the first
    # transition. PushTransitionToNeutralPos tests the flag and PushStoredAction
    # clears it for subsequent actions. SetDrawPoint moves the existing rectangle.
    (0x58e341, "6a056a028b45a48b108b4da4ff92980000008b45a48b108b4da4ff92d4000000"),
    (0x4d521f, "c7828c340000000000008b8540ffffffc7808834000000000000"),
    (0x4d8edc, "c680ad36000001"),
    (0x4d81d5, "8a82ad36000085c07405e942010000"),
    (0x4d8e6e, "c681ad36000000"),
    (0x58e8e7, "ff5244"),
    # The location sprite used for walking to a point starts with an empty
    # XSprite rectangle and uses the same SetDrawPoint.
    (0x4f37c9, "05400100008945d48b4dd4c701000000008b55d4c74204000000008b45d4c74008000000008b4dd4c7410c00000000"),
    (0x582a19, "e82a550f00"),
    # BabySprite::ResetCharacter lets go of the sprites attached to the baby: DetachSprites(-1, 666) through slot
    # +0x4a8, so a toy the baby holds stays in the room the baby leaves.
    (0x58e430, "689a0200006aff8b4da48b118b4da4ff92a8040000"),
    # BabyStateInCrib::Execute lets a baby in its crib stay behind (SetCanBeLeftInCurrentArea(true)).
    (0x5c8056, "6a018b55d88b028b4dd8ff9030050000"),
    # BabySprite::SwitchToNewEnvironment resets the baby again and keeps rand2(3, 6) at 0x5214. BabySprite::Draw
    # draws the baby only while that count is 0 or less.
    (0x58e82f, "ff92c8030000"),
    (0x58e925, "6a066a03e837a8f6ff83c4088b4db0898114520000"),
    (0x5887a0, "558bec51894dfc8b45fc83b814520000007e02eb188b4d14518b5510528b450c508b4d08518b4dfce83e38f5ff8be55dc21000"),
    # BabySprite::RunUpdate counts it down (0x16c4 from the Host part at 0x3b50) and returns while it is positive. At
    # 0 it adds goal 9, BabyGoalEnterPlayscene, at priority 99, whose first step selects plan 11.
    (0x587c38, "8b82c416000083e8018b8d1cfbffff8981c41600008b951cfbffff83bac4160000000f8f64010000"),
    (0x587cd3, "6a636a09"),
    (0x546049, "558bec83ec08894dfc8b450c8b4834894df8837df800740e837df8027e28837df8047e18eb208b550cc6825c010000018b450c"
               "c740440b000000eb0a8b4d0cc74134050000008be55dc20800"),
    # BabyPlanEnterPlayscene::Execute takes the horizon at the shell's left + 10, plus 50, plus 150 in the Back Yard,
    # and x -1000. For one adopted baby the height is rand2(that, max(bottom - 100, that + 50)). After SetDrawPoint it
    # keeps rand2(-70, -50) at +0x50 and the inset rand2(20, 50) at +0x54.
    (0x56c216, "8b1558487c008b82c005000083c00a"),
    (0x56c250, "ff507883c0328945f4"),
    (0x56c2a0, "054e03000050682c2b7900e81c8d140083c40885c0750c8b4df481c196000000894df4c745e418fcffff"),
    (0x56c2ca, "8b1558487c008b82cc05000083e8648945d88b4df483c132894dd48b55d43b55d87e088d45d4894594eb068d4dd8894d948b55"
               "948955b48b45b48b08894dec8b15dc757c008955f0837df00175188b45ec508b4df451e840cef8ff83c4088945e8"),
    # Group arrivals use the adopted index. A pair keeps 50 pixels at either end only when
    # the range exceeds 150. Three babies take the midpoint and the two ends.
    (0x56c330, "6a018b55f88b028b4df8ff901c0900008945dc8b4dec2b4df433d281f9960000000f9fc28855e0837df00275418b45dc894590"
               "837d90017402eb1a8b4de081e1ff000000f7d91bc983e1328b55f403d18955e8eb178b45e025ff000000f7d81bc083e0328b4d"
               "ec2bc8894de8eb378b55dc89558c837d8c017408837d8c02740aeb108b45f48945e8eb1b8b4dec894de8eb138b45ec2b45f499"
               "2bc2d1f88b55f403d08955e8"),
    (0x56c3d5, "8b45e8508b4de4518d55cc528b45f88b108b4df8ff52446ace6abae870cdf8ff83c4088b4d0c8941506a326a14e85ecdf8ff83"
               "c4088b550c894254"),
    # Its crawl goes toward the shell's left + 400 at that height, and it moves on to step 4 once the rectangle's left
    # edge lies right of the shell's left plus the inset.
    (0x56c425, "a158487c008b88c005000081c1900100008b550c898a94000000"),
    (0x56c463, "8b55f88b028b4df8ff90580800008b4d0c8b9198000000528b450c8b8894000000518b55f88b028b4df8ff90e8070000"),
    (0x56c4d1, "8b1558487c0081c2c00500008955a88b45f88b108b4df8ff52388b4da88b118b4d0c03515439107e226a04"),
    # While the rectangle's left edge lies left of the shell's, step 1 keeps the draw at +0x50 as the baby's turn:
    # offset 0x40 of the ball state at 0x387c, field 0x38bc, which GetSpriteRotation1 answers.
    (0x56c498, "8b4df88b118b4df8ff52388b0d58487c008b91c00500003b107e1e8b450c8b4850894dac8b55f881c27c3800008955b08b45b0"
               "8b4dac894840"),
    (0x5d6ac8, "8b45088b88bc380000"),
    # Area::GetWorldBoundary: the shell 200 wider on each side, 300 higher and 200 lower.
    (0x68722e, "558bec83ec08894df8a158487c0005c00500008945fc8b4d088b55fc8b0289018b4d088b55fc8b42088941088b4d088b55fc8b"
               "42048941048b4d088b55fc8b420c89410c8b4d088b1181eac80000008b450889108b4d088b510881c2c8000000"),
    (0x68728e, "8b45088950088b4d088b510481ea2c0100008b45088950048b4d088b510c81c2c80000008b4508"),
    # AlpoSprite::ClipToPlaypen asks the current area for it (+0xb0), then moves a rectangle past the right edge, past
    # the bottom, before the left edge and above the top back inside, in that order.
    (0x642790, "a120747c008945988d4ddc518b559889953cffffff8b853cffffff8b108b8d3cffffffff92b0000000"),
    (0x6428a6, "8b45f43b45e47e34"),
    (0x6428e2, "8b45f83b45e87e34"),
    (0x64291e, "8b45ec3b45dc7d34"),
    (0x64295a, "8b45f03b45e07d34"),
    # AlpoSprite::SetDrawPoint halves the rectangle's sums toward zero.
    (0x64200b, "8b420c8b4db0034104992bc2d1f88945c48b55b08b42088b4db00301992bc2d1f8"),
    # rand2: low when high is not above it, otherwise low + (rand() >> 2) % (high - low + 1).
    (0x4f9165, "558bec83ec08568b450c2b450885c07f088b4d08894df8eb1b8b750c2b750883c601ff152c846c00c1f80299f7fe0355088955f8"
               "8b55f88955fc8b45fc5e8be55dc3"),
    # InitOberon reads the room under "Oberon's Area" with the Playroom as its default, and KillOberon keeps the
    # current room's name there unless it is the Screen Saver.
    (0x5f2128, "6a0068000100008d8da8fdffff5168500f6d00b990167c00e8cf7eedff8d95a8fdffff528b8da8fbffffe8c1270000"),
    (0x5f2866, "68e0ba79008d8d00ffffff51e855270c0083c40885c074168d9500ffffff5268500f6d00b990167c00e8a777edff"),
    # Loading a room module runs its RealInitArea (+0xc8), InitHost runs InitFillOnce (+0x24), and InitFillOnce runs
    # RealFillOnce (+0x28) only while "Host <name>'s OnceOnly" is 0, then keeps 1 there.
    (0x689405, "81e9c40700008b45b88b903cf8ffffff92c8000000"),
    (0x5e357c, "8b4db48b118b4db4ff5224"),
    (0x5e35b0, "6810086d008d8dfcfeffff51ff15e0836c0083c40cc745fc000000006a006a036a048d55fc528d85fcfeffff50b990167c00e8"
               "9067eeff837dfc0075188b8df8feffff8b118b8df8feffffff5228c745fc010000006a036a048d45fc508d8dfcfeffff51b990"
               "167c00e81964eeff"),
    # A two-state prop with its saved-state byte 0x45a6 set keeps its state when it is deleted, under a key that
    # names the current area.
    (0x6589b0, "33d28a91a645000085d2745ca120747c008985f0feffff8b8decfeffff81c114450000518b95f0feffff81c24e030000526828"
               "bc6d008d85f4feffff50ff15e0836c0083c4106a036a048b8decfeffff81c110450000518d95f4feffff52b990167c00e81f10"
               "e7ff"),
    (STRCMP, "ff250c846c00"),
)
# Area_BackYard::GetWorldBoundary moves the shared boundary's top 1000 higher. Area_Nursery::RealGoToArea clears the
# cursor's byte 0x4571 and continues in Area::RealGoToArea. Module RVA, bytes, and the imports they go through.
MODULE_CODE = {
    BACK_YARD: (0x1d20, "568b74240856ff15904100108b46040518fcffff8946045ec20400",
                {0x10004190: "?GetWorldBoundary@Area@@UBEXAAU?$XTRect@HJ@@@Z"}),
    NURSERY: (0x25d0, "a14c4400108b10c6827145000000ff25a0460010",
              {0x1000444c: "?g_CursorSprite@@3PAVCursorSprite@@A", 0x100046a0: "?RealGoToArea@Area@@UAEXXZ"}),
}
# The calls the travel makes, by call instruction.
CALLS = {
    0x66f938: "?GetArea@Oberon@@QBEPAVArea@@PBD@Z", 0x66f94d: "?RunTransitions@Oberon@@QAE_NXZ",
    0x66f95b: "?hide_myself@Sprite_House_Nav@@IAEXXZ",
    # RunClicks hides the house for a new press outside it, with a free hand and without one.
    0x66fac9: "?hide_myself@Sprite_House_Nav@@IAEXXZ", 0x66fc04: "?hide_myself@Sprite_House_Nav@@IAEXXZ",
    0x652d96: "?show_house_navigation_dialog@Sprite_BBar_X1@@IAEXXZ",
    0x687ae6: "?MoveAlpoToHost@Oberon@@QAEAAVAlpoSprite@@AAV2@AAVHost@@H@Z", 0x687bc1: "?MoveBBar_X1@Oberon@@QAEXXZ",
    0x688711: "?MoveAlpoToHere@Oberon@@QAEAAVAlpoSprite@@AAV2@H@Z",
    0x689bc1: "?XSoundStopAll@XSound@@QBEXXZ", 0x689bc9: "?RealExitArea@Area@@UAEXXZ",
    0x58e929: "?rand2@@YAHHH@Z", 0x587ce4: "??0GoalToken@@QAE@HHV?$XTSmartPtr@PAVAlpoSprite@@@@0HHH@Z",
    0x56c320: "?rand2@@YAHHH@Z", 0x56c3f0: "?rand2@@YAHHH@Z", 0x56c402: "?rand2@@YAHHH@Z",
    0x5f1ef1: "?NewArea@Oberon@@QAEPAVArea@@PBD@Z", 0x5f2140: "?GetInstCString@CDataFile@@QBE_NPBDPADI_N@Z",
    0x5f2152: "?GetArea@Oberon@@QBEPAVArea@@PBD@Z", 0x5f288f: "?SetInstCString@CDataFile@@QBEXPBD0@Z",
    0x5e35e2: "?GetInstData@CDataFile@@QBE_NPBDPAXKK_N@Z", 0x5e3619: "?SetInstData@CDataFile@@QBEXPBDPBXKK@Z",
    0x658a13: "?SetInstData@CDataFile@@QBEXPBDPBXKK@Z",
}
STRCMP_CALLS = (0x56c2ab, 0x5f2872)
# The strings that pushes, or a mov eax from a literal, at these addresses name.
LITERALS = {
    0x66b257: "Limbo", 0x66f960: "Limbo", 0x65525d: "House Navigation",
    0x656bbd: "Nav_%s_L", 0x656ced: "Nav_%s_D", 0x65646b: "TL", 0x65648c: "LL", 0x655b45: "TL", 0x655d5a: "LL",
    0x651afb: r"\Art\Sprites\BBar_X1\Sounds_BBar_X1.txt", 0x66c422: r"\Art\Sprites\HouseNav\Sounds_HouseNav.txt",
    0x66ba10: "HouseNav_TL", 0x66ba98: "HouseNav_TR", 0x66bb20: "HouseNav_BL", 0x66bbc0: "HouseNav_BR",
    0x66bc68: "HouseNav_T", 0x66bd42: "HouseNav_B", 0x66bdec: "HouseNav_L", 0x66bec6: "HouseNav_R",
    0x66bfb9: "HouseNav_Tile",
    0x5f1783: "Playroom", 0x5f1ee6: r"\Resource\Area\Playroom.env", 0x5f2136: "Oberon's Area", 0x5f2866: "Screen Saver",
    0x5f2885: "Oberon's Area", 0x5e35b0: "Host %s's OnceOnly", 0x6589e1: "Area %s's Bi State Alpo %s's State",
    0x56c2a6: "Back Yard",
}
# The house's handlers in the order of its tables, the calls do_depression_detection makes to them, the add of each
# button's width and height in FixRects and the label do_highlighting_detection gives the banner.
HANDLERS = ("?on_attic_button_pressed@Sprite_House_Nav@@IAEXXZ", "?on_closet_button_pressed@Sprite_House_Nav@@IAEXXZ",
            "?on_family_button_pressed@Sprite_House_Nav@@IAEXXZ", "?on_kitchen_button_pressed@Sprite_House_Nav@@IAEXXZ",
            "?on_nursery_button_pressed@Sprite_House_Nav@@IAEXXZ", "?on_playroom_button_pressed@Sprite_House_Nav@@IAEXXZ",
            "?on_yard_button_pressed@Sprite_House_Nav@@IAEXXZ")
PRESS_CALLS = (0x66d89b, 0x66dae0, 0x66dd67, 0x66dfee, 0x66e275, 0x66e4fc, 0x66e783)
SIZE_ADDS = ((0x66d36d, 0x66d382), (0x66d3c1, 0x66d3d6), (0x66d415, 0x66d42a), (0x66d469, 0x66d47e),
             (0x66d4bd, 0x66d4d2), (0x66d511, 0x66d526), (0x66d565, 0x66d57c))
LABELS = (0x66eb54, 0x66ed79, 0x66ef9f, 0x66f1c2, 0x66f3e7, 0x66f60d, 0x66f830)
TILES = ("HouseNav_TL", "HouseNav_TR", "HouseNav_BL", "HouseNav_BR", "HouseNav_T", "HouseNav_B", "HouseNav_L",
         "HouseNav_R", "HouseNav_Tile")


def added(code: bytes) -> int:
    """The immediate of add eax, imm8 or add eax, imm32."""
    if code[:2] == b"\x83\xc0":
        return struct.unpack_from("<b", code, 2)[0]
    if code[0] != 0x05:
        raise AssertionError("No add to eax")
    return struct.unpack_from("<i", code, 1)[0]


@unittest.skipUnless(os.environ.get("BABYZ_GAME_DIR") and (GAME / EXE).is_file(),
                     "Set BABYZ_GAME_DIR to compare with a Babyz installation.")
class InstalledTravelTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.exe = pefile.PE(str(GAME / EXE))
        cls.base = cls.exe.OPTIONAL_HEADER.ImageBase
        cls.exports = {symbol.name.decode(): cls.base + symbol.address
                       for symbol in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols if symbol.name}

    def code(self, address: int, size: int = 16) -> bytes:
        return self.exe.get_data(address - self.base, size)

    def value(self, address: int) -> int:
        return immediate(self.code(address), 0)

    def text(self, address: int) -> str:
        """The string that the push imm32 or mov eax, [imm32] at the address names."""
        target, = struct.unpack_from("<I", self.code(address, 5), 1)
        data = self.exe.get_data(target - self.base, 260)
        return data[:data.index(b"\0")].decode("cp1252")

    def called(self, address: int) -> int:
        code = self.code(address, 5)
        self.assertEqual(code[0], 0xe8, f"{address:#x}")
        return address + 5 + struct.unpack_from("<i", code, 1)[0]

    def test_reference_builds(self):
        for name, digest in FINGERPRINTS.items():
            self.assertEqual(sha256((GAME / name).read_bytes()).hexdigest(), digest, name)

    def test_exports_and_tables_name_the_cited_routines(self):
        self.assertEqual({name: self.exports[name] for name in EXPORTS}, EXPORTS)
        for table, slots in VTABLES.items():
            for offset, name in slots.items():
                target, = struct.unpack("<I", self.code(self.exports[table] + offset, 4))
                self.assertEqual(target, self.exports[name], f"{table}+{offset:#x}")
        imports = {item.address: item.name.decode() for entry in self.exe.DIRECTORY_ENTRY_IMPORT
                   for item in entry.imports if item.name}
        self.assertEqual({address: imports[address] for address in IMPORTS}, IMPORTS)

    def test_original_code_behind_the_travel(self):
        for address, expected in CODE:
            self.assertEqual(self.code(address, len(expected) // 2).hex(), expected, f"{address:#x}")
        for address, name in CALLS.items():
            self.assertEqual(self.called(address), self.exports[name], f"{address:#x}")
        for address in STRCMP_CALLS:
            self.assertEqual(self.called(address), STRCMP, f"{address:#x}")
        self.assertEqual({address: self.text(address) for address in LITERALS}, LITERALS)
        for module, (rva, expected, used) in MODULE_CODE.items():
            pe = pefile.PE(str(GAME / module), fast_load=True)
            pe.parse_data_directories(directories=[pefile.DIRECTORY_ENTRY["IMAGE_DIRECTORY_ENTRY_IMPORT"]])
            imports = {item.address: item.name.decode() for entry in pe.DIRECTORY_ENTRY_IMPORT
                       for item in entry.imports if item.name}
            self.assertEqual(pe.get_data(rva, len(expected) // 2).hex(), expected, module)
            self.assertEqual({address: imports[address] for address in used}, used, module)

    def test_the_adoption_dialog_loads_the_original_pledge(self):
        self.assertEqual(self.code(0x51a055, 5), b"\x68" + struct.pack("<I", 7867))
        panel = adoption_certificate(GAME)
        self.assertIn('width="605" height="480"', panel)
        self.assertIn('data-format="I, %s,', panel)
        self.assertEqual(panel.count("%s"), 6)

    def test_house_buttons_come_from_the_executable(self):
        for index, (room, (x, y), (width, height), lit, pressed, label) in enumerate(HOUSE_BUTTONS):
            with self.subTest(room=room):
                # The constructor keeps the button's place in the picture at 0x4508 + 12i and the area it goes to.
                self.assertEqual(struct.unpack_from("<Ii", self.code(0x66b270 + 0x30 * index, 10), 2),
                                 (0x4508 + 0xc * index, x))
                self.assertEqual(struct.unpack_from("<Ii", self.code(0x66b27d + 0x30 * index, 10), 2),
                                 (0x450c + 0xc * index, y))
                self.assertEqual(self.text(0x66b287 + 0x30 * index), room)
                # FixRects adds that place to the picture's corner and the button's size to its rectangle at
                # 0x455c + 16i.
                block = self.code(0x66d33a + 0x54 * index, 0x2a)
                self.assertEqual([struct.unpack_from("<I", block, at)[0] for at in (8, 0x11, 0x1d, 0x26)],
                                 [0x4508 + 0xc * index, 0x455c + 0x10 * index, 0x450c + 0xc * index,
                                  0x4560 + 0x10 * index])
                self.assertEqual([added(self.code(at, 5)) for at in SIZE_ADDS[index]], [width, height])
                # The handler plays the house's slot 0, sets the count of two and names the room.
                handler = self.exports[HANDLERS[index]]
                self.assertEqual(handler, 0x66b646 + 0x4d * index)
                self.assertEqual((self.code(handler + 9, 10).hex(), self.code(handler + 0x1f, 6).hex()),
                                 ("6a006a006a646a006a00", "ff9280030000"))
                self.assertEqual(struct.unpack_from("<Ii", self.code(handler + 0x28, 10), 2), (0x49ac, 2))
                self.assertEqual(self.text(handler + 0x32), room)
                # do_depression_detection tests the buttons in this order and calls the first one's handler.
                self.assertEqual(self.called(PRESS_CALLS[index]), handler)
                # Draw shows the first of the two frames in state 1 and the second in state 2.
                slot = f"{0xb8 - 4 * index:02x}"
                self.assertEqual(self.code(0x670280 + 0x9f * index, 26).hex(),
                                 "8b91" + struct.pack("<I", 0x4510 + 0xc * index).hex() + "8955" + slot + "837d" + slot +
                                 "01740b837d" + slot + "027447e982000000")
                self.assertEqual((self.text(0x6702b8 + 0x9f * index), self.text(0x6702fa + 0x9f * index)),
                                 (lit, pressed))
                self.assertEqual(self.text(LABELS[index]), label)

    def test_bar_and_house_placement_come_from_the_executable(self):
        # The bar's constructor: the Nav button 49 right of and 36 below the upright bar's corner and 37 and 11 in
        # the other, and the upright bar's pressed frame one pixel right.
        self.assertEqual([self.value(address) for address in (0x651205, 0x651212, 0x650f47, 0x650f54, 0x650eab)],
                         [49, 36, 37, 11, 1])
        self.assertEqual([struct.unpack_from("<I", self.code(address, 6), 2)[0]
                          for address in (0x651205, 0x651212, 0x650f47, 0x650f54, 0x650eab)],
                         [0x457c, 0x4580, 0x4574, 0x4578, 0x4678])
        # The two right-side variants have independent offsets, including the microphone meter.
        for corner, offsets in (
            ("TR", (0x65111b, 0x651128, 0x651101, 0x65110e, 0x65114f, 0x65115c, 0x651169, 0x651176)),
            ("LR", (0x651031, 0x65103e, 0x651017, 0x651024, 0x651065, 0x651072, 0x65107f, 0x65108c)),
        ):
            self.assertEqual(tuple(self.value(address) for address in offsets),
                             NAV_OFFSET[corner] + CAMERA_BUTTON[corner] + MIC_BUTTON[corner] + MIC_METER[corner])
        self.assertEqual(NAV_BUTTON, 0x23)
        # show_house_navigation_dialog's constants: 50, 5, 25 and 25.
        self.assertEqual([self.value(address) for address in (0x651585, 0x65158c, 0x651593, 0x65159a)], [50, 5, 25, 25])
        # calculate_total_number_of_rows_and_columns divides by 32.0 and rounds up.
        self.assertEqual(struct.unpack("<dd", self.code(0x6caee8, 8) + self.code(0x6df708, 8)), (1.0, float(HOUSE_TILE)))
        self.assertEqual([self.text(address) for address in (0x66ba10, 0x66ba98, 0x66bb20, 0x66bbc0, 0x66bc68,
                                                               0x66bd42, 0x66bdec, 0x66bec6, 0x66bfb9)], list(TILES))

    def test_bar_shortcuts_follow_the_button_handlers_and_their_four_orientations(self):
        for name, slot, call, label, frame in (
            ("adopt", 0x652d36, 0x6532c8, 0x65469d, 0x6565b7),
            ("web", 0x652da1, 0x653693, 0x654ac9, 0x6567ad),
            ("help", 0x652dd9, 0x654085, 0x6553cd, 0x656de9),
        ):
            self.assertEqual(self.exports[f"?on_{name}_button_pressed@Sprite_BBar_X1@@IAEXAB_N@Z"], slot)
            self.assertEqual(self.called(call), slot)
            self.assertEqual(self.text(frame), name.title() + "_%s_L")
            labels = {"adopt": "Babyz Adoption Center", "web": "Babyz Website", "help": "Online Help"}
            self.assertTrue(self.text(label).startswith(labels[name]))
            # Each requests slot zero of the bar's sound bank at volume 100.
            self.assertEqual(self.code(slot + 9, 10), bytes.fromhex("6a006a006a646a006a00"))
        for corner, start in (("TL", 0x6511b7), ("TR", 0x6510cd), ("LL", 0x650ef9), ("LR", 0x650fe3)):
            for name, index in (("adopt", 0), ("web", 1), ("help", 4)):
                at = start + 26 * index
                self.assertEqual((self.value(at), self.value(at + 13)), SHORTCUTS[name][1][corner])

    def test_banner_cycle_checks_frequency_and_loads_the_selected_duration(self):
        tips = banner_tips(PeFile(GAME / LIBRARY))
        self.assertEqual(len(tips), 32)
        self.assertEqual(sum("right mouse button" in t["text"] for t in tips), 1)
        self.assertEqual({t["ticks"] for t in tips}, {200})
        self.assertEqual({t["chance"] for t in tips}, {1, 3})
        self.assertFalse(any("Screen Saver" in t["text"] or "www." in t["text"] for t in tips))
        self.assertEqual(self.code(0x64b708, 6), bytes.fromhex("f7b930020000"))
        self.assertEqual(self.called(0x64b733), 0x64b8b6)
        self.assertEqual(self.code(0x64b8da, 12), bytes.fromhex("8b913c47000089904c470000"))
        self.assertEqual(self.code(0x64b534, 9), bytes.fromhex("8b91fc0b000083ea01"))

    def test_toy_grab_posts_the_first_event_and_the_banner_takes_its_duration(self):
        self.assertEqual(self.exports["?RunClicksGrabbed@ToySprite@@UAEXPBD@Z"], 0x679cce)
        self.assertEqual(self.code(0x679d85, 6), bytes.fromhex("8b88903d0000"))
        self.assertEqual(self.code(0x679d94, 8), bytes.fromhex("33d269d23c020000"))
        self.assertEqual(self.code(0x679dad, 12), bytes.fromhex("b98f000000bfc8987900f3a5"))
        self.assertEqual(self.value(0x64b508), 0x7998c8)
        self.assertEqual(self.called(0x64b516), 0x64b8b6)
        for name, sprite, words in (("Medicine Bottle", "MEDBOTTLE_X1", "High Chair"),
                                     ("Floor Piano", "PIANO_F1", "Floor Piano"),
                                     ("Cracker Box", "CRACKER_X1", "Elephant")):
            banner = toy_banner(PeFile(GAME / "Resource/Toyz" / (name + ".toy")), sprite)
            self.assertIn(words, banner)
            self.assertIn("&quot;ticks&quot;: 70", banner)
        self.assertEqual(toy_banner(PeFile(GAME / "Resource/Toyz/Dogz Plush.toy")), "")

    def test_medicine_food_chair_garment_and_record_grabs_use_the_first_banner(self):
        def grab(sprite):
            return f"?RunClicksGrabbed@{sprite}@@UAEXPBD@Z"

        for garment, sprite in (("Flat", "ToySprite"), ("More", "ToySprite3D"), ("Diaper", "Sprite_Clot_Diaper")):
            slot = self.exports[f"??_7Sprite_Clot_{garment}@@6BXSound@@@"] + 0x250
            self.assertEqual(self.exe.get_dword_at_rva(slot - self.base), self.exports[grab(sprite)])
        for sprite, offset in (("ToySprite3D", 0x10), ("Sprite_Food_Container", 0x36), ("Sprite_Clot_Diaper", 0x2f)):
            self.assertEqual(self.called(self.exports[grab(sprite)] + offset), self.exports[grab("ToySprite")])

        # Main table RVA, offset of the imported grab in slot +0x250 (zero for a jump),
        # and offset of a local banner copy when the grab bypasses ToySprite.
        meals = ("Banana Food Jar", "Carrot Food Jar", "Peas Food Jar", "Oatmeal Food Bowl", "Veggies Food Bowl")
        for name, table, target, call, copy, words in (
            ("Medicine Bottle", 0x35c4, "AlpoSprite", 0x0a, 0x8d, "High Chair"),
            ("Medicine Dropper", 0x25f0, "ToySprite3D", 0, 0, "High Chair"),
            ("Milk Bottle", 0x25f0, "ToySprite3D", 0, 0, "Milk Bottle"),
            ("Spoon", 0x2600, "ToySprite3D", 0, 0, "scoop food"),
            ("Food Blob", 0x25f0, "ToySprite3D", 0, 0, "Sponge"),
            *((meal, 0x35c0, "Sprite_Food_Container", 0, 0, meal.split()[0]) for meal in meals),
            ("Bowl of Meat With Gravy", 0x35c0, "Sprite_Food_Container", 0, 0, "Meat With Gravy"),
            ("High Chair", 0x4600, "ToySprite", 0x1c, 0, "High Chair"),
            ("Record", 0x3664, "AlpoSprite", 0x13, 0xad, "Put this Record on the Record Player to hear some music."),
            ("Record Player", 0x4aa4, "AlpoSprite", 0x0a, 0xc6,
             "Put a Record on the Record Player and watch your Babyz dance!"),
        ):
            path = GAME / "Resource/Toyz" / (name + ".toy")
            with pefile.PE(str(path), fast_load=True) as pe:
                pe.parse_data_directories(directories=[pefile.DIRECTORY_ENTRY["IMAGE_DIRECTORY_ENTRY_IMPORT"]])
                imports = {item.address: item.name.decode() for entry in pe.DIRECTORY_ENTRY_IMPORT
                           for item in entry.imports if item.name}
                start = pe.get_dword_at_rva(table + 0x250) - pe.OPTIONAL_HEADER.ImageBase
                self.assertEqual(pe.get_data(start + call, 2), b"\xff\x15" if call else b"\xff\x25", name)
                self.assertEqual(imports[pe.get_dword_at_rva(start + call + 2)], grab(target), name)
                if copy:
                    code = pe.get_data(start + copy, 29)
                    self.assertEqual(code[:18].hex(), "8b86903d000085c074138bb68c3d00008b3d", name)
                    self.assertEqual(imports[struct.unpack_from("<I", code, 18)[0]], "?s_BEvent@BannerAble@@2UBanner@@A")
                    self.assertEqual(code[22:].hex(), "b98f000000f3a5", name)
            banner = toy_banner(PeFile(path))
            self.assertIn(words, banner, name)
            self.assertIn("&quot;ticks&quot;: 70", banner, name)

    def test_banner_caps_and_bar_labels(self):
        frames = frames_of(PeFile(GAME / LIBRARY), "FONTBAR")
        self.assertEqual({f["name"]: (f["width"], f["height"], f["top"]) for f in frames},
                         {"Left": (55, 40, 388), "Middle": (32, 30, 398), "Right": (57, 40, 388)})
        self.assertEqual([self.text(at) for at in (0x65525d, 0x654ef5, 0x65553c)],
                         ["House Navigation", "Digital Camera", "Voice Recognition Microphone"])


@unittest.skipUnless(os.environ.get("BABYZ_GAME_DIR"), "Set BABYZ_GAME_DIR to rebuilt Babyz files or an installation.")
class RebuiltTravelTests(unittest.TestCase):
    @patch("tools.babyz.closet.closet_names", attic_names)
    def test_house_page_from_stock_files(self):
        with TemporaryDirectory() as temp:
            output = Path(temp) / "house.html"
            write_house_page(GAME, output)
            html = output.read_text(encoding="utf-8")
        page = Page(html)
        sections = [(attrs["data-room"], "hidden" in attrs) for tag, attrs in page.tags
                    if tag == "section" and attrs.get("class") == "house-room"]
        self.assertEqual(sections, [(room, room != FIRST_ROOM) for room, *_ in HOUSE_BUTTONS])
        # No room repeats the line of its own page on how that page was prepared, and developer pose controls are absent.
        self.assertNotIn("window layout", html)
        for removed in ("baby-pose-view", "baby-save-copy", "pose-play", "pose-frame", "pose-number"):
            self.assertEqual(page.having("id", removed), [], removed)
        (_, pose_svg), = page.having("id", "baby-pose")
        self.assertEqual((pose_svg["width"], pose_svg["height"]), ("0", "0"))
        controls = page.having("id", "house-controls")[0][1]
        self.assertEqual((controls["data-size"], controls["data-first-room"]), ("1024,768", FIRST_ROOM))
        layout = house_layout(BAR, HOUSE, 1024, 768)
        self.assertEqual(page.having("id", "house-nav-button")[0][1]["data-rect"], ",".join(map(str, layout["nav"])))
        self.assertEqual([(attrs["data-room"], attrs["data-rect"]) for tag, attrs in page.tags
                          if tag == "button" and "data-room" in attrs],
                         [(room, ",".join(map(str, rect))) for room, rect in layout["buttons"]])
        self.assertEqual(len(page.having("data-house-baby")), len(HOUSE_BUTTONS))
        self.assertEqual(page.having("id", "room-entry-pose"), [])
        sounds = json.loads(re.search(r'<script type="application/json" id="house-audio">(.*?)</script>', html)[1])
        # The Intercom's three groups cover the 63 recordings of the cursor for a baby in its crib.
        intercom = sounds.pop("intercom")
        self.assertEqual(len(intercom.pop("clips")), 63)
        self.assertEqual(intercom, {"awake": list(range(14)), "asleep": list(range(14, 26)),
                                    "crying": list(range(26, 63))})
        # Each selectable chest has its own bank, unlike the controls below, and the Petz Carrying Case keeps
        # its Case and Door banks together.
        self.assertEqual({name: len(bank["clips"]) for name, bank in sounds.pop("chest").items()},
                         {"Chest": 13, "Hippo": 26, "Frog": 21})
        self.assertEqual({name: len(bank["clips"]) for name, bank in sounds.pop("petzCase").items()},
                         {"case": 12, "door": 26})
        # Button presses, camera shutter and the four cursor recordings for petting.
        self.assertEqual({key: ({action: slots for action, slots in bank.items() if action != "clips"},
                                len(bank["clips"])) for key, bank in sounds.items()},
                         {"bar": ({"press": [0]}, 1), "house": ({"press": [0]}, 1), "camera": ({"shutter": [0]}, 1),
                          "petting": ({"stroke": [0, 1, 2, 3]}, 4)})
        # The Baby Book's bitmaps at the executable's sizes: the missing photo, the background, the cover, a button and
        # the page line's background.
        sizes = {int(attrs["data-book-bitmap"]): (int(attrs["width"]), int(attrs["height"]))
                 for _, attrs in page.having("data-book-bitmap")}
        self.assertEqual(list(sizes), list(BOOK_BITMAPS))
        self.assertEqual([sizes[number] for number in (205, 209, 233, 214, 241)],
                         [(157, 138), (480, 475), (480, 313), (90, 70), (103, 51)])
        # Local Files' palette: the game's 256 colours, white at 245, the fill of a photo without its background.
        colors = page.having("id", "babyz-photo-palette")[0][1]["data-palette"].split(",")
        self.assertEqual((len(colors), colors[245]), (256, "#ffffff"))

    def test_bar_and_house_frames_are_the_reference_ones(self):
        library = PeFile(GAME / LIBRARY)
        bar, house = frames_of(library, BAR_FILMSTRIP), frames_of(library, HOUSE_FILMSTRIP)
        for reference, frames in ((BAR, bar), (HOUSE, house)):
            named = {frame["name"]: bounds(frame) for frame in frames}
            self.assertEqual({frame["name"]: named.get(frame["name"]) for frame in reference},
                             {frame["name"]: bounds(frame) for frame in reference})
        drawn = {*TILES, *(name for _, _, _, lit, pressed, _ in HOUSE_BUTTONS for name in (lit, pressed))}
        self.assertEqual(drawn - {frame["name"] for frame in house}, set())
        used = {f"{button}_{corner}_{state}" for corner in NAV_OFFSET for button in ("Pic", "Nav", "Mic", "Adopt", "Web", "Help")
                for state in "LD"}
        self.assertLessEqual(used, {frame["name"] for frame in bar})
        # Of the buttons' frames only the Back Yard's pressed one is larger than its button, so the page cuts it.
        sizes = {frame["name"]: (frame["width"], frame["height"]) for frame in house}
        larger = [name for _, _, (width, height), lit, pressed, _ in HOUSE_BUTTONS for name in (lit, pressed)
                  if sizes[name][0] > width or sizes[name][1] > height]
        self.assertEqual(larger, ["HouseNavYard_L"])
        # The authored layout tests' rooms come out the same from the resource frames.
        for size in ((1024, 768), (800, 600)):
            for corner in (None, *NAV_OFFSET):
                self.assertEqual(house_layout(bar, house, *size, corner), house_layout(BAR, HOUSE, *size, corner), size)

    def test_bar_and_house_play_slot_0_of_their_lists(self):
        library, waves = PeFile(GAME / LIBRARY), PeFile(GAME / WAVES)
        for name, recording in (("SOUNDS_BBAR_X1", "BUTTON01"), ("SOUNDS_HOUSENAV", "HOUSEBUTTON")):
            with self.subTest(name=name):
                listing = next(r for r in library.resources if (r.kind, r.name) == ("TXT", name))
                self.assertEqual(PureWindowsPath(sound_paths(library, listing)[1][0].strip()).stem.upper(), recording)
                bank = sound_bank(library, waves, listing.language, name, {"press": [0]})
                self.assertEqual((bank["press"], len(bank["clips"])), ([0], 1))


if __name__ == "__main__":
    unittest.main()
