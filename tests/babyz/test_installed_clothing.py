"""Compare the clothing page and its bug page with Babyz data (babyz/clothing.md,
babyz/bugs/original/the-red-sunglasses-sound-list-has-the-black-sunglasses-name.md).

RebuiltClothingTests reads the clothing modules, the Clothes Closet, the baby script and baby.dat.
The additional executable comparisons need BABYZ_GAME_DIR set to a full installation.
"""
from collections import Counter
from hashlib import sha256
import os
from pathlib import Path, PureWindowsPath
import re
import struct
import unittest
from unittest.mock import patch

import pefile

from server.petz.assets import PeFile
from server.petz.scp import Expression, ScpFile, command_table
from tools.babyz.changing_table import CHANGING_TABLE, TABLE_ACTION, TABLE_GOAL, TABLE_TURN
from tools.babyz.closet import CLOSETS, closet_items, slot_rects
from tools.babyz.clothing import AddedGarment, read_garments, wardrobe_catalog
from tools.babyz.entry_animation import (CLOTHES_GROUPS, CLOTHES_METASCRIPTS, chair_frames, metascripts, table_groups,
                                         transition_action)
from tools.babyz.kitchen_fridge import slug
from tools.babyz.program import script_source
from tools.babyz.room_inventory import catalogue
from tools.petz.assets.kinds import strings

GAME = Path(os.environ.get("BABYZ_GAME_DIR", ""))
EXE = "Babyz.exe"
LIBRARY = "Resource/BabyzRez.dll"
CLOSET = "Resource/Area/Clothes Closet.env"
OUTFITS = "baby.dat"
CLOTHES = "Resource/Clothes"
FINGERPRINTS = {
    EXE: "0635926f62be3d7acb9294ff681b71c6f7e9a1d3a5a0b3c288845b564a8e8690",
    LIBRARY: "740a2c74188de9b049de73fd963e1891da1fe0ff6a85e82cfa0c7e671feba54a",
    CLOSET: "5a13a9c640f438336eda711d1192e3de84bc64b216de5db5434414d2ad2830f2",
    OUTFITS: "5891234fc125de249f26e50a9a5347707a501975faca1ad7cff8dce0698f61b7",
}

GET_TYPE = "?GetType@ClothingInfo@@SA?AW4EClothType@@PBD@Z"
CLOTH_TYPES = "?s_ClothType@ClothingInfo@@2PAPBDA"
INIT_FROM_FILE = ("?InitFromFile@ClothingInfo@@SA_NAAV?$pfvector@PAVClothingInfo@@PBD@@PBD1W4EClothType@@"
                  "W4ESpecies@@PBVXLibraryList@@@Z")
REMOVE_BALLS = "?RemoveXtraBallz@Linez@@QAEXHHHH@Z"
TAKE_OFF = "?TakeOff@ClothingInfo@@QAEXXZ"
ADD_TO = "?AddTo@Clothing@@QAEXABVClothingInfo@@PAVXBallz@@@Z"
PUT_ON_ALL = "?PutOnAll@Clothing@@QAEXAAVXBallz@@_N@Z"
XSOUND_INIT = "?XSoundInit@XSound@@QAE_NPBD@Z"
LOAD_SOUND_LIST = "?LoadSoundList@XSound@@QAEXPBD@Z"
TOY_DROPPED = "?RunClicksDropped@ToySprite@@UAEXPBD0@Z"
TOY3D_DROPPED = "?RunClicksDropped@ToySprite3D@@UAEXPBD0@Z"
FLAT_DROPPED = "?RunClicksDropped@Sprite_Clot_Flat@@UAEXPBD0@Z"
MORE_DROPPED = "?RunClicksDropped@Sprite_Clot_More@@UAEXPBD0@Z"
DIAPER_DROPPED = "?RunClicksDropped@Sprite_Clot_Diaper@@UAEXPBD0@Z"
DROP_ON = "?DropOnChrz@Clot@@UAE_NU?$XTPoint@H@@@Z"
DIAPER_DROP_ON = "?DropOnChrz@Sprite_Clot_Diaper@@UAE_NU?$XTPoint@H@@@Z"
GET_AREA = "?GetArea@Oberon@@QBEPAVArea@@PBD@Z"
PUT_ON_NEAREST = ("?PutOnNearestEmptySlot@Clothing@@QAE_NAAVScriptSprite@@ABV?$pfvector@PAVClothingInfo@@PBD@@"
                  "ABU?$XTPoint@H@@@Z")
IS_WORN = "?IsBeingWorn@Clothing@@QBE_NW4EClothType@@_N@Z"
REMOVE_ITEM = "?RemoveItemFromChrz@Clothing@@QAE_NAAVScriptSprite@@HAAVClothingSpec@@W4EClothType@@2@Z"
REMOVE_ALL = "?RemoveAllClothingFromChrz@Clothing@@QAEXAAVScriptSprite@@AAV?$pfvector@VClothingSpec@@PBD@@@Z"
PREPARE = "?PrepareForClothingEvent@Clothing@@QAE?AU?$XTPoint@H@@AAVScriptSprite@@@Z"
FIXUP = "?FixupAfterClothingEvent@Clothing@@QAEXAAVScriptSprite@@ABU?$XTPoint@H@@@Z"
HIT_DISTANCE = "?HitTestDistance@XBallz@@QAEJHABU?$XTRect@HJ@@AAVBallState@@ABU?$XTPoint@H@@@Z"
HIT_CLOTHES = "?HitTestForClothes@XBallz@@QAEHABU?$XTRect@HJ@@AAVBallState@@ABU?$XTPoint@H@@H@Z"
HIT = "?HitTest@XBallz@@QAEHABU?$XTRect@HJ@@AAVBallState@@ABU?$XTPoint@H@@@Z"
JUMP_CUT = "?JumpCutToCursor@XCursor@@QAEXW4CursorType@@_N@Z"
TO_NEUTRAL = "?PushTransitionToNeutral@XCursor@@QAEXW4CursorType@@@Z"
UPDATE_SWING = "?UpdateSwing@ScriptSprite@@UAEXXZ"
SET_SWING = "?SetSwingTarget@Fudger@@QAEXJ_NHN@Z"
RESTING_ROLL = "?GetRestingZ@ToySprite3D@@UAEH_N@Z"
TAKEN_OFF = "?CreateClothingTakenOffBaby@BabySprite@@UAEXVClothingSpec@@_NH1@Z"
DLL_NEW = "?DLLNew@XDownload@@SAPAV1@W4ELoadType@@PBDH@Z"
RAND2 = "?rand2@@YAHHH@Z"
SET_BALL_COLOR = "?SetBallColor@XBallz@@QAEXHH@Z"
EVENT_CLOTHED = "?EventClothed@BabySprite@@UAEXAAVEventToken@@H@Z"
URGENCY = "?GetUrgencyOfOccuring@DramaManager@@QAEHW4DramaVariableIndex@@@Z"
JUST_OCCURED = "?SetJustOccured@DramaManager@@QAEXW4DramaVariableIndex@@@Z"
GOAL = "??0GoalToken@@QAE@HHV?$XTSmartPtr@PAVAlpoSprite@@@@0HHH@Z"
EMOTION = "??0EmotionToken@@QAE@HV?$XTSmartPtr@PAVAlpoSprite@@@@0W4EmotionPriority@@HHW4EmotionDecayType@@_N@Z"
PICK_FROM_3 = "?PickFrom3@@YAHHHH@Z"
REACTION_FILTER = ("?Filter@BabyGoalReactToClothing@@UAEHAAVCharacterSprite@@W4GoalSearchContext@@W4EventName@@AAHAAV?$"
                   "XTSmartPtr@PAVAlpoSprite@@@@4333@Z")
GET_DIAPER = "?GetDiaperStatus@ScriptSprite@@UAE?AW4EDiaperStatus@@XZ"
SET_DIAPER = "?SetDiaperStatus@BabySprite@@UAEXW4EDiaperStatus@@@Z"
FORCE_DIAPER = "?ForceADiaperOnIfNeeded@BabySprite@@UAEXXZ"
FORCE_FLAT = "?ForceFlatClothingOn@BabySprite@@UAEXPAD_N@Z"
DIAPER_IS_DIAPER = "?is_diaper@Sprite_Clot_Diaper@@UBE_NXZ"
SPRITE_IS_DIAPER = "?is_diaper@AlpoSprite@@UBE_NXZ"
COMMENT_INDEX = "?GetCommentIndex@Filmstrip@@QBEFPBD@Z"
PUSH_GROUP = "?PushGroup@Filmstrip@@QAEXF_N@Z"
DSPRINTF = "?dsprintf@CDxSound@@SAXPBDZZ"
LOAD_FILE = "?XLoadFromFile@XMemory@@QAE?AW4ErrorType@@PBD0I_N@Z"
WRITE = "?write@ostream@@QAEAAV1@PBDH@Z"
READ = "?read@istream@@QAEAAV1@PADH@Z"
OBERON = "?g_Oberon@@3VOberon@@A"
CASE = "?g_Case@@3V?$XTSmartPtr@PAVSprite_Case@@@@A"
USER_GRAB = "?s_UserGrab@AlpoSprite@@2V?$XTSmartPtr@PAVAlpoSprite@@@@A"
USER_STOP = "?s_UserStop@AlpoSprite@@2V?$XTSmartPtr@PAVAlpoSprite@@@@A"
BANNER = "?g_BannerSprite@@3PAVBannerSprite@@A"
BANNER_EVENT = "?s_BEvent@BannerAble@@2UBanner@@A"
ERROR = "?theirError@XApex@@2W4ErrorType@@A"
CURSOR = "?theirCursor@XCursor@@2PAV1@A"
# The routines and globals the pages cite or that the cited code reaches.
EXPORTS = {
    GET_TYPE: 0x43bce0,
    "?GetTypeName@ClothingInfo@@SAPBDW4EClothType@@@Z": 0x43bd22,
    CLOTH_TYPES: 0x77c2a8,
    "?Parse@FlatClothingInfo@@UAE_NAAVLinezCache@@PBVXLibraryList@@@Z": 0x43d40b,
    "?DoPutOn@FlatClothingInfo@@UAEXXZ": 0x43dd37,
    "?DoTakeOff@FlatClothingInfo@@UAEXXZ": 0x43e898,
    "?Parse@AddClothingInfo@@UAE_NAAVLinezCache@@PBVXLibraryList@@@Z": 0x43ecae,
    "?DoPutOn@AddClothingInfo@@UAEXXZ": 0x43f8fd,
    "?DoTakeOff@AddClothingInfo@@UAEXXZ": 0x440130,
    ("?AddXtraBallz@Linez@@QAEXABVBallAttachInfo@@ABV?$pfvector@UBallAdd@@PBD@@AAHABV?$pfvector@ULinezInfo@@PBD@@"
     "2@Z"): 0x4c0aa3,
    REMOVE_BALLS: 0x4c0e1d,
    "?PutOn@ClothingInfo@@QAEXAAVXBallz@@@Z": 0x43cf37,
    TAKE_OFF: 0x43d19f,
    "?InitClot@Clot@@UAEXPBD00PBVXLibraryList@@@Z": 0x698e38,
    INIT_FROM_FILE: 0x43c4cd,
    "?InitToyResources@ToySprite@@UAEXXZ": 0x6791ac,
    "?InitToyResources@ToySprite3D@@UAEXXZ": 0x67a635,
    "?InitToy@Sprite_Clot_More@@UAEX_NPAVHost@@@Z": 0x699f27,
    "?InitToyLnzAndScp@ToySprite3D@@UAEXPBDI0@Z": 0x67a820,
    "?FixupAddBalls@Linez@@QAEXABVBallAttachInfo@@ABV?$pfvector@UBallAdd@@PBD@@H@Z": 0x4c063b,
    "?DoDrawLine@XBallz@@QAEXPAVXDrawPort@@PBVBallState@@PBVBallFrameEx@@HABU?$XTPoint@H@@@Z": 0x4906fb,
    "?GetHoldPoint@AlpoSprite@@UBE?AU?$XTPoint@H@@XZ": 0x642140,
    "?GetHoldPoint@ScriptSprite@@UBE?AU?$XTPoint@H@@XZ": 0x4d5df6,
    UPDATE_SWING: 0x4dd238,
    SET_SWING: 0x4ae77c,
    RESTING_ROLL: 0x58b890,
    ADD_TO: 0x44071e,
    PUT_ON_ALL: 0x44023e,
    XSOUND_INIT: 0x4f20e1,
    LOAD_SOUND_LIST: 0x4f26a4,
    LOAD_FILE: 0x47de64,
    "?XFindNamedResource@XMemory@@SAXPBDPAPAUHINSTANCE__@@PAPAUHRSRC__@@PBQAU2@@Z": 0x47e465,
    FLAT_DROPPED: 0x699c59,
    DROP_ON: 0x698f31,
    TOY_DROPPED: 0x679dc1,
    MORE_DROPPED: 0x69a109,
    TOY3D_DROPPED: 0x67af23,
    DIAPER_DROPPED: 0x6abeb5,
    DIAPER_DROP_ON: 0x589a80,
    CASE: 0x7c9050,
    PUT_ON_NEAREST: 0x441ca8,
    IS_WORN: 0x440afb,
    REMOVE_ITEM: 0x441ff1,
    HIT_DISTANCE: 0x48a381,
    PREPARE: 0x441b70,
    FIXUP: 0x441bc9,
    "?ClothesAddBallzChanged@XBallz@@QAEXXZ": 0x48480a,
    "?RunClicks@BabySprite@@UAEXXZ": 0x58696d,
    "?RunClicks@Host@@UAEXXZ": 0x5e3873,
    USER_GRAB: 0x7c8568,
    USER_STOP: 0x7c8578,
    HIT_CLOTHES: 0x48a15d,
    HIT: 0x489ff5,
    JUMP_CUT: 0x49930c,
    TO_NEUTRAL: 0x498f18,
    TAKEN_OFF: 0x598802,
    "?HandleEvents@BabySprite@@UAEXXZ": 0x53012b,
    EVENT_CLOTHED: 0x532320,
    URGENCY: 0x453851,
    REACTION_FILTER: 0x54c02f,
    "?Execute@BabyGoalReactToClothing@@UAEXAAVCharacterSprite@@AAVGoalToken@@@Z": 0x54c03e,
    "?Execute@BabyPlanReactToClothing@@UAEXAAVCharacterSprite@@AAVPlanToken@@@Z": 0x573d0a,
    JUST_OCCURED: 0x453870,
    PICK_FROM_3: 0x4f8f9a,
    "?UpdatePlan@GoalManager@@UAEXAAVPlanToken@@@Z": 0x5adee4,
    "?CleanUp@BabyPlanReactToClothing@@UAEXAAVCharacterSprite@@AAVPlanToken@@@Z": 0x5749e6,
    GET_DIAPER: 0x42d720,
    SET_DIAPER: 0x590b8b,
    "?Execute@BabyPlanPoop@@UAEXAAVCharacterSprite@@AAVPlanToken@@@Z": 0x572777,
    "?InitBabySprite@BabySprite@@UAEXABVLoadInfo@@PAD11_N2@Z": 0x58261f,
    "?InitNewBabySprite@BabySprite@@EAEXH@Z": 0x58efba,
    "?LoadBabyBiorhythms@BabySprite@@UAEXXZ": 0x58bf8d,
    "?is_dirty@Sprite_Clot_Diaper@@QBE_NXZ": 0x589a40,
    "?set_dirty@Sprite_Clot_Diaper@@QAEX_N@Z": 0x589a60,
    "?RunUpdate@Sprite_Clot_Diaper@@UAEXXZ": 0x6abd74,
    "?RunClicksGrabbed@Sprite_Clot_Diaper@@UAEXPBD@Z": 0x6abe7b,
    "?GetDropTest@SpriteChangeroomDiaperCloset@@UBE?AW4EDrop@@ABVAlpoSprite@@@Z": 0x67e3cc,
    DIAPER_IS_DIAPER: 0x67e920,
    SPRITE_IS_DIAPER: 0x419810,
    FORCE_DIAPER: 0x5975d7,
    FORCE_FLAT: 0x59784c,
    "?Execute@BabyStateHeld@@UAEXAAVCharacterSprite@@_N1@Z": 0x539c4c,
    "?Execute@BabyStateGrandmaGo@@UAEXAAVCharacterSprite@@_N1@Z": 0x566630,
    "?Execute@BabyStateGrandmaReturn@@UAEXAAVCharacterSprite@@_N1@Z": 0x567107,
    "?SwitchToNewEnvironment@BabySprite@@UAEXXZ": 0x58e81e,
    "?Execute@BabyStateDroppedOntoTableCouch@@UAEXAAVCharacterSprite@@_N1@Z": 0x5c3363,
    "?Execute@BabyGoalChangingTable@@UAEXAAVCharacterSprite@@AAVGoalToken@@@Z": 0x54375e,
    "?Execute@BabyPlanChangingTable@@UAEXAAVCharacterSprite@@AAVPlanToken@@@Z": 0x5696c9,
    "?ChangingTable0@BabySprite@@UAEXXZ": 0x52bbc4,
    "?Execute@BabyStateChangingTable@@UAEXAAVCharacterSprite@@_N1@Z": 0x5c4a19,
    "?Execute@BabyStateDroppedIntoChairTub@@UAEXAAVCharacterSprite@@_N1@Z": 0x5c3c45,
    REMOVE_ALL: 0x44267f,
    "?CreateBubbleSuit@BabySprite@@UAEXXZ": 0x5cb385,
    "?HandleBubbleSuit@BabySprite@@UAEXXZ": 0x5cb7ed,
    "?Animate@Sprite_BubbleSuit@@UAEXU?$XTPoint@H@@PAVAlpoSprite@@@Z": 0x65b199,
    "?CreateBaby@PetModule@@QAEX_N@Z": 0x60ffb7,
    "?StreamOut@LnzInfo@@QAEXAAVostream@@@Z": 0x5e89b9,
    "?SaveClothingSpec@Clothing@@QBEXAAV?$pfarray@VClothingSpec@@$0BF@@@@Z": 0x441a26,
    "?LoadClothes@LnzInfo@@QAE_NXZ": 0x5e90bf,
    "?LoadClothingSpec@Clothing@@QAE_NABV?$pfarray@VClothingSpec@@$0BF@@@W4ESpecies@@@Z": 0x4416c9,
    "?StreamOut@PetzInfo@@UBEXAAVostream@@@Z": 0x60135c,
    "?StreamIn@PetzInfo@@UAEXAAVistream@@@Z": 0x601c0a,
    OBERON: 0x7c7410,
    BANNER: 0x7c8608,
    BANNER_EVENT: 0x7998c8,
    ERROR: 0x7c54d8,
    CURSOR: 0x7bef10,
}
# The slots the pages name: the baby's is-a-baby test, the script stack, the diaper status, the toy type, the
# drawing order, the grab, the event, the head shot, the vocalization, the bubble suit, the script, the clothing
# event, the reward and the garment routines. Then the readings' parse, put-on and take-off, the garments' drop on
# a character, their dropped, grabbed, foley, deletion, resource, diaper and model slots, the bubble suit's GoAway
# and the goal manager's plan steps.
VTABLES = {
    "??_7BabySprite@@6BXSound@@@": {
        0x1c: "?GetIsBaby@BabySprite@@UBE_NXZ",
        0x98: "?ResetStack@BabySprite@@UAEXW4ResetType@@H@Z",
        0x160: GET_DIAPER,
        0x164: SET_DIAPER,
        0x238: "?GetAdjValue@AlpoSprite@@UBEHW4EAdj@@@Z",
        0x270: "?GetIsBefore@AlpoSprite@@UBE_NABV1@@Z",
        0x28c: "?GetGrabbing@AlpoSprite@@UBEPAV1@XZ",
        0x410: "?PushEvent@BabySprite@@UAEXW4EventName@@PAVAlpoSprite@@1@Z",
        0x544: "?CreateHeadShot@BabySprite@@UAEXW4ColorTypes@@@Z",
        0x5b8: "?RequestBabyVocalization@BabySprite@@UAEXW4BabySoundType@@W4DramaVariableIndex@@@Z",
        0x5f8: "?CreateBubbleSuit@BabySprite@@UAEXXZ",
        0x814: "?PlayScript3@BabySprite@@UAEXHPAVAlpoSprite@@0@Z",
        0x8b4: EVENT_CLOTHED,
        0x8dc: "?HandleRewarded@BabySprite@@UAEXPAVAlpoSprite@@0_N1@Z",
        0x8e8: "?PushScript@BabySprite@@UAEXH@Z",
        0xa14: FORCE_DIAPER,
        0xa18: FORCE_FLAT,
        0xa1c: "?SetChickenPoxLevel@BabySprite@@UAEXH@Z",
        0xa24: TAKEN_OFF,
    },
    "??_7FlatClothingInfo@@6B@": {
        0xc: "?Parse@FlatClothingInfo@@UAE_NAAVLinezCache@@PBVXLibraryList@@@Z",
        0x10: "?DoPutOn@FlatClothingInfo@@UAEXXZ",
        0x14: "?DoTakeOff@FlatClothingInfo@@UAEXXZ",
    },
    "??_7AddClothingInfo@@6B@": {
        0xc: "?Parse@AddClothingInfo@@UAE_NAAVLinezCache@@PBVXLibraryList@@@Z",
        0x10: "?DoPutOn@AddClothingInfo@@UAEXXZ",
        0x14: "?DoTakeOff@AddClothingInfo@@UAEXXZ",
    },
    "??_7Clot@@6B@": {0xc: DROP_ON},
    "??_7Sprite_Clot_Flat@@6BClot@@@": {0xc: DROP_ON},
    "??_7Sprite_Clot_More@@6BClot@@@": {0xc: DROP_ON},
    "??_7Sprite_Clot_Diaper@@6BClot@@@": {0xc: DIAPER_DROP_ON},
    "??_7Sprite_Clot_Flat@@6BXSound@@@": {
        0x254: FLAT_DROPPED,
        0x384: "?PlayFoleySound@Sprite_Clot_Flat@@UAEXW4EFoleySound@@W4EFlavor@@@Z",
        0x7c: "?SetShouldIBeDeleted@AlpoSprite@@UAE_N_N@Z",
        0x3e4: "?InitToyResources@ToySprite@@UAEXXZ",
        0x348: SPRITE_IS_DIAPER,
    },
    "??_7Sprite_Clot_More@@6BXSound@@@": {
        0x254: MORE_DROPPED,
        0x384: "?PlayFoleySound@Sprite_Clot_More@@UAEXW4EFoleySound@@W4EFlavor@@@Z",
        0x7c: "?SetShouldIBeDeleted@AlpoSprite@@UAE_N_N@Z",
        0x3e4: "?InitToyResources@ToySprite3D@@UAEXXZ",
        0x348: SPRITE_IS_DIAPER,
        0x424: "?InitToyLnzAndScp@ToySprite3D@@UAEXPBDI0@Z",
        0x19c: UPDATE_SWING,
        0x48: "?GetHoldPoint@AlpoSprite@@UBE?AU?$XTPoint@H@@XZ",
        0x43c: RESTING_ROLL,
    },
    "??_7Sprite_Clot_Diaper@@6BXSound@@@": {
        0x250: "?RunClicksGrabbed@Sprite_Clot_Diaper@@UAEXPBD@Z",
        0x254: DIAPER_DROPPED,
        0x3e4: "?InitToyResources@ToySprite@@UAEXXZ",
        0x348: DIAPER_IS_DIAPER,
    },
    "??_7Sprite_BubbleSuit@@6BXSound@@@": {0x3d0: "?GoAway@Sprite_BubbleSuit@@UAEXPAVAlpoSprite@@_N@Z"},
    "??_7GoalManager@@6B@": {
        0x50: "?UpdatePlan@GoalManager@@UAEXAAVPlanToken@@@Z",
        0x58: "?PlanFailure@GoalManager@@UAEXXZ",
        0x60: "?AdvanceToNextStep@GoalManager@@UAEXAAVPlanToken@@@Z",
        0x64: "?MoveToPhase@GoalManager@@UAEXAAVPlanToken@@W4PlanStepIndex@@@Z",
        0x68: "?SetupGoToStep@GoalManager@@UAEXAAVPlanToken@@W4PlanStepIndex@@@Z",
    },
}
# In the ClothingInfo table itself the put-on and take-off slots lead to the thunk of _purecall.
CLOTHING_INFO, PURE_SLOTS, PURECALL = "??_7ClothingInfo@@6B@", (0x10, 0x14), 0x6b4fd8
CODE = (
    # ClothingInfo::GetType compares the kind's name with entries 1 to 20 of s_ClothType, and 21 means none matched.
    (0x43bce0, "558bec51c745fc01000000eb098b45fc83c0018945fc837dfc15731f8b4dfc8b148da8c27700528b450850e8bc92270083c4"
               "0885c07502eb02ebd28b45fc8be55dc3"),
    # AddClothingInfo::DoTakeOff removes the garment's balls with Linez::RemoveXtraBallz.
    (0x440130, "558bec83ec08894df88b45f88b88c80000008b510c8b82840100008945fc8b4df88b9124010000528b45f88b882001000051"
               "8b55f88b8210010000508b4df88b910c010000528b4dfce89f0c08008be55dc3"),
    # Clot::InitClot keeps the garment's name and reads \Art\Sprites\Toyz\<string 1002>\<string 1002>.clz with
    # ClothingInfo::InitFromFile for species 2, 1 and 3 into its readings at 0x8, 0x14 and 0x20.
    (0x698e38, "558bec81ec0801000057898df8feffffc685fcfeffff00a0d0957c00888500ffffffb93f00000033c08dbd01fffffff3ab66"
               "abaa8b4d10518b95f8feffff83c22c52e841c1010083c4086820257b008b4508508b4d08516828257b00683c257b008d9500"
               "ffffff52ff15e0836c0083c4188b4514506a026a008b4d0c518d9500ffffff528b85f8feffff83c00850e80236daff83c418"
               "8885fcfeffff8b4d14516a016a008b550c528d8500ffffff508b8df8feffff83c11451e8d735daff83c4188885fcfeffff8b"
               "5514526a036a008b450c508d8d00ffffff518b95f8feffff83c22052e8ac35daff83c4188885fcfeffff5f8be55dc21000"),
    # ToySprite::InitToyResources reads string 1002 of the module ...
    (0x679205, "68000100008d85f4fdffff5068ea0300008b8dd0fdffff8b1152ff15c8866c00"),
    # ... builds the filmstrip path %s%s\%s.flm under \Art\Sprites\Toyz\ ...
    (0x679232, "8d8df4fdffff516848a47a00685ca47a008d95f4feffff52ff15e0836c00"),
    # ... and %s%s\%s_Away.flm.
    (0x6792f8, "8d8df4fdffff518d95f4fdffff526868a47a00687ca47a008d85f4feffff50ff15e0836c00"),
    # ToySprite3D::InitToyResources reads string 1002 ...
    (0x67a68e, "68000100008d85f4fdffff5068ea0300008b8ddcfdffff8b1152ff15c8866c00"),
    # ... and builds only the _Away filmstrip's path.
    (0x67a6b4, "8d85f4fdffff508d8df4fdffff516870a57a006884a57a008d95f4feffff52ff15e0836c00"),
    # Sprite_Clot_More::InitToy sets adjective 0 to 1 and adjective 21, the gravity, to 15 ...
    (0x699f71, "6a016a008b8decfeffff8b85ecfeffff8b10ff923c0200006a0f6a158b8decfeffff8b85ecfeffff8b10ff923c020000"),
    # ScriptSprite::UpdateSwing passes -x to the roll fudger at +0x288, then reads GetInvSinAfterTilt
    # from XBallz +0xbac0 and passes -y divided by it (signed) to the YZ fudger at +0x340.
    (0x4dd310, "8b4df8f7d951ba0100000069d2b80000008b45cc8d8c10d0010000e84c14fdff"),
    (0x4dd330, "8b4dcc8b91183700008955d48b45d48b88c0ba0000894dd0"),
    (0x4dd36d, "8b45fcf7d899f77dd050b80200000069c0b80000008b4dcc8d8c01d0010000e8eb13fdff"),
    # ToySprite3D::GetRestingZ draws the resting roll from -8 to 8.
    (0x58b890, "558bec51894dfcff152c846c00c1f80299b911000000f7f98bc283e8088be55dc20400"),
    # Sprite_Clot_More::InitToy loads the Clothes model through slot +0x424 and, when the species 2 reading has a part,
    # dresses the model with Clothing::AddTo and Clothing::PutOnAll.
    (0x69a04d, "6a00682c4600006870257b008b8decfeffff8b85ecfeffff8b10ff92240400008b85ecfeffffc68081390000018b8decfeff"
               "ffc68182390000018b95ecfeffff8b825cffffff8985f4feffff83bdf4feffff0074606a0033c9c1e1028b95ecfeffff8b82"
               "58ffffff8b0c08518b95ecfeffff8b82604500008b88c83e0000e84e66daff8b8decfeffff8b91183700008995f0feffff6a"
               "008b85f0feffff508b8decfeffff8b91604500008b8ac83e0000e83c61daff"),
    # ToySprite::InitToyResources passes the sound list's path %s%s\Sounds_%s.txt to XSound::XSoundInit ...
    (0x6793c5, "8d95f4fdffff528d85f4fdffff506890a47a0068a4a47a008d8df4feffff51ff15e0836c0083c4148d95f4feffff528b8dd4"
               "fdffffe8e28ce7ff"),
    # ... and so does ToySprite3D::InitToyResources.
    (0x67a781, "8d8df4fdffff518d95f4fdffff526898a57a0068aca57a008d85f4feffff50ff15e0836c0083c4148d8df4feffff518b8de0"
               "fdffffe82679e7ff"),
    # Sprite_Clot_Flat::InitToy resets the filmstrip when adjective 5 is -1 and queues DroppedA then RestingA.
    # A tub toss leaves those groups in place unless a dirty diaper gets the baby as previous holder.
    (0x699b92, "6a058b8de8feffff8b95e8feffff8b02ff903802000083f8ff0f85a10000006a008b8de8feffff8b89b4440000e85b18e1ff"),
    (0x699bd6, "6858257b008b8df0feffffe88d14e1ff0fbfc885c97c1e6a006858257b008b8df0feffffe87414e1ff508b8df0feffff"
               "e88c16e1ff"),
    (0x699c1d, "6864257b008b8decfeffffe84614e1ff0fbfc885c97c1e6a006864257b008b8decfeffffe82d14e1ff508b8decfeffff"
               "e84516e1ff"),
    # Sprite_Clot_Flat::RunClicksDropped passes the draw point to slot +0xc of the Clot table. When the garment goes on,
    # it pushes event 15 to the wearer, plays foley sound 1 and deletes itself, and otherwise it falls with
    # ToySprite::RunClicksDropped.
    (0x699c59, "558bec83ec0c894df48d45f8508b4df48b55f48b02ff50408b4804518b10528b4df481e9b00000008b45f48b9050ffffffff"
               "520c25ff00000085c0744aa1108c7c00508b0d108c7c00516a0f8b55f48b8a54ffffff8b45f48b9054ffffff8b02ff901004"
               "00006aff6a018b4df48b55f48b02ff90840300006a018b4df48b55f48b02ff507ceb108b4d0c518b5508528b4df4e8d100fe"
               "ff8be55dc20800"),
    # Sprite_Clot_More::RunClicksDropped does the same and falls with ToySprite3D::RunClicksDropped.
    (0x69a109, "558bec83ec0c894df48d45f8508b4df48b55f48b02ff50408b4804518b10528b4df481e9b00000008b45f48b9050ffffffff"
               "520c25ff00000085c0744aa1108c7c00508b0d108c7c00516a0f8b55f48b8a54ffffff8b45f48b9054ffffff8b02ff901004"
               "00006aff6a018b4df48b55f48b02ff90840300006a018b4df48b55f48b02ff507ceb108b4d0c518b5508528b4df4e8830dfe"
               "ff8be55dc20800"),
    # Sprite_Clot_Diaper::RunClicksDropped passes DroppedDirty and RestingDirty for a dirty diaper and DroppedA and
    # RestingA otherwise to the flat garment's routine.
    (0x6abeb5, "558bec83ec0c894dfc8b45fc33c98a882845000085c97409c745f87c677b00eb07c745f88c677b008b55fc33c08a82284500"
               "0085c07409c745f498677b00eb07c745f4a8677b008b4df8518b55f4528b4dfce84dddfeff8be55dc20800"),
    # Sprite_Clot_Diaper::DropOnChrz refuses a dirty diaper and otherwise calls Clot::DropOnChrz.
    (0x589a80, "558bec83ec08894df88b45f88a88d8450000884dfc8b55fc81e2ff00000085d2740432c0eb108b450c508b4d08518b4df8e8"
               "7bf410008be55dc20800"),
    # Clot::DropOnChrz compares the current area with the area named Clothes Closet. A character takes the garment ...
    (0x698f57, "6848257b00b910747c00e8b2b9f5ff33c9390520747c00"),
    # ... in the order of Host::FixZOrder's +0x110 array. With flags zero GetHostList
    # walks from index zero. Both the character list copy and the drop loop go forward.
    (0x698fea, "6a006a008b55a0528d45e0508b4da451e841d1e6ff"),
    (0x5061ec, "8b4514508b4d10518d55dc528b4d08e89fd80d00"),
    (0x5e41ef, "c745f800000000eb098b55f883c2018955f8"),
    (0x5e4228, "8b88100100008b55f88b0491508b4d0c8b118b4d0cff520c"),
    (0x5e63be, "8b82100100008b4dec8b55ec8b75dc8b1496891488"),
    (0x506324, "c745ec00000000eb098b55ec83c2018955ec"),
    (0x69901b, "c745f000000000eb098b55f083c2018955f0"),
    # ... when the garment's point lies in the character's draw rectangle ...
    (0x69904e, "8b95d8feffff8b028b8dd8feffffff50388945988b4d988b55083b117c2d8b45988b4d083b48087d228b55988b450c3b4204"
               "7c178b4d988b550c3b510c7d0cc785d4feffff01000000eb0ac785d4feffff000000008b85d4feffff25ff00000085c00f84"
               "da060000"),
    # ... and, where the point also lies in the toy chest's rectangle, when the character is drawn in front of the chest
    # (slot +0x270).
    (0x6990bf, "8b155c907c008995d0feffff8b85d0feffff8b108b8dd0feffffff52388945908b45908b4d083b087c2d8b55908b45083b42"
               "087d228b4d908b550c3b51047c178b45908b4d0c3b480c7d0cc785ccfeffff01000000eb0ac785ccfeffff000000008b95cc"
               "feffff81e2ff00000085d2743ca15c907c0089458c8b4d8c518b55f08b45e08b0c90898dc8feffff8b95c8feffff8b028b8d"
               "c8feffffff907002000025ff00000085c00f8424060000"),
    # The character's ball data value at 0x18 picks the reading: 2 the one at 0x8, 1 the one at 0x14 and any other value
    # the one at 0x20.
    (0x6991b5, "8b55ec8b821837000089857cffffff8b8d7cffffff8b510c8b8284010000898578ffffff8b8d78ffffff8b5118899574ffff"
               "ff83bd74ffffff0275578b85dcfeffff83c008898570ffffff8b4dd48b9570ffffff034a04518d4dd0e86b7fd9ff8b8570ff"
               "ffff8b4804518b9570ffffff8b02508b8d70ffffff8b55d42b51048b45d08d0c90518d4dd0e8dda6e6ffe9e20000008b55ec"
               "8b821837000089856cffffff8b8d6cffffff8b510c8b8284010000898568ffffff8b8d68ffffff8b5118899564ffffff83bd"
               "64ffffff0175548b85dcfeffff83c014898560ffffff8b4dd48b9560ffffff034a04518d4dd0e8d87ed9ff8b8560ffffff8b"
               "4804518b9560ffffff8b02508b8d60ffffff8b55d42b51048b45d08d0c90518d4dd0e84aa6e6ffeb528b95dcfeffff83c220"
               "89955cffffff8b45d48b8d5cffffff034104508d4dd0e8847ed9ff8b955cffffff8b4204508b8d5cffffff8b11528b855cff"
               "ffff8b4dd42b48048b55d08d048a508d4dd0e8f6a5e6ff"),
    # On a baby that wears its bubble suit, a garment of kinds 1 to 5 sends the suit away (slot +0x3d0) and clears the
    # baby's suit pointer.
    (0x69932e, "c745cc000000008b4dec8b118b4decff521c25ff00000085c00f84690100008b45ec8945cc8b8d58ffffff898dc4feffff33"
               "d2c1e2028b45d08b0c108b51048995c4feffff83bdc4feffff000f8e3601000083bdc4feffff057e05e928010000c78554ff"
               "ffff000000008b45cc8b88e454000033d23b8d54ffffff0f95c281e2ff00000085d20f84d90000008b8550ffffff8985c0fe"
               "ffff8b4dcc8b91e45400008995c0feffff6a018b45cc508b8dc0feffff8b118b8dc0feffffff92d0030000c78544ffffff00"
               "0000008b45cc05d8540000898548ffffff8b8d48ffffff8b9544ffffff3b510c747b8b8548ffffff8b480433d23b8d48ffff"
               "ff0f95c281e2ff00000085d2740b8b8d48ffffffe86fbed6ff8b8548ffffff8b8d44ffffff89480c83bd44ffffff00743a8b"
               "9544ffffff8b82300100008b48048b9544ffffff8d840a3001000089854cffffff8b8d4cffffff518b9548ffffff8b028b8d"
               "48ffffffff5004"),
    # Clothing::PutOnNearestEmptySlot puts the garment on at the garment's point.
    (0x6994b6, "8b55ec8b821837000089853cffffff8b8d3cffffff8b510c8b8284010000898538ffffff8d4d08518d55d0528b45ec508b8d"
               "38ffffff8b89c83e0000e8b187daff"),
    # After a diaper the status becomes 0 (slot +0x164). PetzInfo fields 0x954e8 and 0x95568 keep the names of the last
    # diaper and the last socks.
    (0x699504, "8b55dc81e2ff00000085d2743f837dcc0074396a008b45cc8b108b4dccff92640100008b45cc8b8860750000898d34ffffff"
               "68d4957c008b9534ffffff81c2e854090052e873ba010083c40833c0c1e0028b4dd08b14018b4204898530ffffff83bd30ff"
               "ffff01752e8b4dcc8b916075000089952cffffff8b85dcfeffff83c02c508b8d2cffffff81c1e854090051e828ba010083c4"
               "0833d2c1e2028b45d08b0c108b5104899528ffffff83bd28ffffff07752d8b45cc8b8860750000898d24ffffff8b95dcfeff"
               "ff83c22c528b8524ffffff056855090050e8deb9010083c408"),
    # For a baby that cannot take the garment, entry 2 of the banner sprite's event texts, field 0x3d8c, is copied into
    # BannerAble::s_BEvent.
    (0x6996e6, "837dcc007431b90200000069c93c0200008b1508867c008b828c3d000003c1898500ffffff8bb500ffffffb98f000000bfc8"
               "987900f3a5"),
    # PutOnNearestEmptySlot failure branches to the banner and the next character.
    # A success returns true directly, even when more characters overlap the point.
    (0x6994f7, "25ff00000085c00f84e2010000"), (0x699790, "e98ff8ffff"),
    (0x6995f1, "c645b401"), (0x6996de, "8a45b4e927010000"),
    # Clot::DropOnChrz answers false when no character took the garment.
    (0x69980b, "32c08b4df464890d000000005f5e8be55dc20800"),
    # Clothing::PutOnNearestEmptySlot leaves out the parts of kinds the wearer wears, takes the diaper off before kinds
    # 2 to 5 and the socks before a jumper, and puts on the part whose ball lies nearest the point.
    (0x441ca8, "558bec81ecf0010000898d10feffffc745e400000000c745e0ffffff7f8b45088b8818370000898d44feffff8b9544feffff"
               "8955e88b45088b108b4d08ff52388945ec8b4508057c3800008945fcc745f000000000eb098b4df083c101894df08b550c8b"
               "4204898540feffff8b4df03b8d40feffff0f8d750200008b550c8b028b4df0833c88000f845e0200008b550c8b028b4df08b"
               "14888b420489853cfeffff6a018b8d3cfeffff518b8d10feffffe89eedffff25ff00000085c00f85290200008b550c8b028b"
               "4df08b14888b4204898538feffff83bd38feffff02745b8b4d0c8b118b45f08b0c828b5104899534feffff83bd34feffff03"
               "743e8b450c8b088b55f08b04918b4804898d30feffff83bd30feffff0474218b550c8b028b4df08b14888b420489852cfeff"
               "ff83bd2cfeffff050f85970000008b4de88b510c8b8284010000898528feffff6a016a018b8d28feffff8b89c83e0000e8f2"
               "ecffff25ff00000085c07467c78514ffffff000000006a406a008d9518ffffff52e87c31270083c40c68800000006a008d85"
               "58ffffff50e86631270083c40c8b4de88b510c8b8284010000898524feffff6a016a008d8d14ffffff516a008b5508528b85"
               "24feffff8b88c83e0000e8780100008b4d0c8b118b45f08b0c828b5104899520feffff83bd20feffff030f85970000008b45"
               "e88b480c8b918401000089951cfeffff6a016a078b851cfeffff8b88c83e0000e83aecffff25ff00000085c07467c78550fe"
               "ffff000000006a406a008d8d54feffff51e8c430270083c40c68800000006a008d9594feffff52e8ae30270083c40c8b45e8"
               "8b480c8b9184010000899518feffff6a076a008d8550feffff506a008b4d08518b9518feffff8b8ac83e0000e8c00000008b"
               "450c8b088b55f08b0491898514feffff8b8d14feffff8b118b8d14feffffff52188945d88b4510508b4dfc518b55ec528b45"
               "d8508b4de8e8138404008945dc837de40074088b4ddc3b4de07d148b550c8b028b4df08b14888955e48b45dc8945e0e967fd"
               "ffff837de400750432c0eb498b4d08518d9548feffff528b8d10feffffe8b8fbffff8b088b5004894df48955f88b45e8508b"
               "4de4518b8d10feffffe848e7ffff8d55f4528b4508508b8d10feffffe8e0fbffffb0018be55dc20c00"),
    # BabySprite::RunClicks passes over a press unless the baby grabs nothing (slot +0x28c), the user grabs and stops
    # nothing and the pointer lies in the baby's draw rectangle. A new left press without a new right press, in the
    # Clothes Closet and with byte 0x46b8 clear, is a take-off.
    (0x586a08, "ff928c02000085c00f85340a0000a174857c008985f0feffff83bdf0feffff000f851c0a00008b0d84857c00898decfeffff"
               "83bdecfeffff000f85030a00008b1558487c0033c08a82f605000085c0741e8b0d58487c0033d28a91f705000085d2750cc7"
               "8548feffff01000000eb0ac78548feffff000000008a8548feffff8845cc8b0d58487c0033d28a91ec05000085d2741da158"
               "487c0033c98a88ed05000085c9750cc78544feffff01000000eb0ac78544feffff000000008a9544feffff8855d48b45cc25"
               "ff00000085c074118b4dd481e1ff00000085c97404c645cc008b55cc81e2ff00000085d2744e6820407900b910747c00e813"
               "de060033c9390520747c000f94c1888de8feffff8b95e8feffff81e2ff00000085d2741e8b854cfeffff33c98a88680b0000"
               "85c9750cc78540feffff01000000eb0ac78540feffff000000008a9540feffff8855d033c0c1e0038b0d58487c008d940114"
               "0600008995e0feffff8b8d4cfeffff81e9503b00008b854cfeffff8b90b0c4ffffff52388985e4feffff8b85e0feffff8b8d"
               "e4feffff8b103b117c478b85e0feffff8b8de4feffff8b103b51087d348b85e0feffff8b8de4feffff8b50043b51047c208b"
               "85e0feffff8b8de4feffff8b50043b510c7d0cc7853cfeffff01000000eb0ac7853cfeffff000000008b853cfeffff25ff00"
               "000085c00f8444080000"),
    # A take-off picks a garment's ball with XBallz::HitTestForClothes ...
    (0x586c13, "8b954cfeffff8b82c8fbffff8985dcfeffff6a0a8d4dd8518b954cfeffff81ead4020000528d45ec508b8ddcfeffffe81635"
               "f0ff"),
    # HitTestForClothes starts at the last draw slot, indexes the order at +0xbac4 and steps backwards.
    # The clothing branch widens the hit by the supplied margin, then returns that ball or tries the next.
    (0x48a1b9, "8d4c01ff894dfceb098b55fc83ea018955fc837dfc000f8ca3010000"),
    (0x48a1d5, "8b45fc8b4dbc8b9481c4ba00008955dc"),
    (0x48a32d, "74448b55e00355148955e0"),
    (0x48a36e, "8b45dceb08e94afeffff8b45f08be55dc21000"),
    # ... and any other press a ball with XBallz::HitTest.
    (0x586c4c, "8b8d4cfeffff8b91c8fbffff8995d8feffff8d45d8508b8d4cfeffff81e9d4020000518d55ec528b8dd8feffffe87733f0ff"),
    # With a ball hit and the baby's host an Area, the baby goes into AlpoSprite::s_UserStop.
    (0x586c8b, "8b854cfeffff2d503b00008985ccfeffff8b8dccfeffff8b91f04300008995d4feffff83bdd4feffff0074378b85ccfeffff"
               "8b88f0430000898dd0feffff6a0068d0b877006848b777006a008b95d0feffff52e8fbe2120083c414898538feffffeb0ac7"
               "8538feffff0000000083bd38feffff0074168b854cfeffff2d503b000050b978857c00e8d9b10800"),
    # The take-off: RemoveItemFromChrz, the two names, the garments given back, the head shot (slot +0x544),
    # CreateClothingTakenOffBaby (slot +0xa24) and the cursor change at 0x586fa3. At 0x586fa8 the rest of RunClicks goes
    # on.
    (0x586d17, "8b4dd081e1ff00000085c90f8480020000c78504ffffff000000006a406a008d9508ffffff52e866e2120083c40c68800000"
               "006a008d8548ffffff50e850e2120083c40c8b8d4cfeffff33d283b9640a0000030f94c28855c88b854cfeffff8b88103a00"
               "00898dc8feffff6a008b55c881e2ff000000f7da1bd242528d8504ffffff508b4de4518b954cfeffff81ea503b0000528b85"
               "c8feffff8b8880550000e835b2ebff25ff00000085c00f84df01000083bd04ffffff0175308b8d4cfeffff8b91103a000089"
               "95c4feffff68304079008b85c4feffff05e854090050e8c6e1120083c408e92e01000083bd04ffffff0775308b8d4cfeffff"
               "8b91103a00008995c0feffff6810697c008b85c0feffff056855090050e88de1120083c408e9f500000083bd04ffffff0374"
               "1f83bd04ffffff02741683bd04ffffff04740d83bd04ffffff050f85cd00000083bd04ffffff0375628b8d4cfeffff8b9110"
               "3a00008995bcfeffff8b85bcfeffff0fbe886855090085c9743f8b954cfeffff8b82103a00008985b8feffff6a008b8db8fe"
               "ffff81c168550900518b8d4cfeffff81e9503b00008b954cfeffff8b82b0c4ffffff90180a00008b8d4cfeffff8b91103a00"
               "008995b4feffff8b85b4feffff0fbe88e854090085c9743f8b954cfeffff8b82103a00008985b0feffff6a008b8db0feffff"
               "81c1e8540900518b8d4cfeffff81e9503b00008b954cfeffff8b82b0c4ffffff90180a000068f30000008b8d4cfeffff81e9"
               "503b00008b954cfeffff8b82b0c4ffffff90440500006a016a006a0081ecc4000000b9310000008db504ffffff8bfcf3a58b"
               "8d4cfeffff81e9503b00008b954cfeffff8b82b0c4ffffff90240a00006a006a008b0d10ef7b00e87123f1ff6a048b0d10ef"
               "7b00e8701ff1ff8b4dd4"),
    # Clothing::RemoveItemFromChrz fills the garment's 196-byte record and takes the garment off.
    (0x441ff1, "558bec81ecac0000005657898d6cffffff8b45088b8818370000894dc88b55c88955ec8b4510c700000000006a406a008b4d"
               "1083c10451e87b2f270083c40c68800000006a008b551083c24452e8652f270083c40c8b8d6cffffffe82aeafffff7d81bc0"
               "f7d825ff00000085c0750732c0e9100600008b45ec8b480c8b91840100008955fc8b450c8b4dfc8b5481748955c4837dc413"
               "743e837dc41474388b45fc83b8c83e00000074208b4dfc8b91c83e00008b450c8a4c0218884dbc8b55bc81e2ff00000085d2"
               "750cc78568ffffff00000000eb0ac78568ffffff010000008a8568ffffff8845c08b4dc081e1ff00000085c9750d837d1800"
               "750732c0e983050000c645f0008b550c8b45fc8b4c9074894db8837db814741f8b550c8b45fc8b4c9074894db4837db41374"
               "0cc78564ffffff00000000eb0ac78564ffffff010000008a9564ffffff8855f4837d180075108b45f425ff00000085c00f84"
               "740200008b8d6cffffff8b51108955b08b45b083e8018945f8eb098b4df883e901894df8837df8000f8c4a0200008b55f869"
               "d2280100008b856cffffff8b480c8b5411048955ac8b45ac3b4514744f837d180075228b4d0c518b55f869d2280100008b85"
               "6cffffff8b480c03cae809e0ffff8845f0eb278b4df869c9280100008b956cffffff8b420c8b4c0804894da88b55a833c03b"
               "55180f94c08845f08b4df869c9280100008b956cffffff8b420c8b4c0804894da4837da412750a837d18127404c645f0008b"
               "55f869d2280100008b856cffffff8b480c8b5411048955a0837da013750a837d18137404c645f0008b45f869c0280100008b"
               "8d6cffffff8b510c8b44020489459c837d9c14750a837d18147404c645f0008b4df081e1ff00000085c90f84490100008b55"
               "08528d45d4508b8d6cffffffe8e4f8ffff8b088b5004894de48955e88b45f869c0280100008b8d6cffffff8b490c03c8e8ef"
               "aeffff8b55f869d2280100008b856cffffff8b480c03ca898d60ffffff83bd60ffffff0074118b9560ffffff83c20489955c"
               "ffffffeb0ac7855cffffff000000008bb55cffffffb9310000008b7d10f3a58b856cffffff83c00c894590c7459401000000"
               "8b4df869c9280100008b55908b0203c1894598eb0c8b4d9881c128010000894d988b55948b459483e80189459485d2740e6a"
               "008b4d988b118b4d98ff12ebd68b45908b480483e9018b5590894a048b45908b4df83b48047d3e8b55908b42042b45f869c0"
               "28010000508b4df883c10169c9280100008b55908b0203c1508b4df869c9280100008b55908b0203c150ff153c846c0083c4"
               "0c8d4de4518b5508528b8d6cffffffe80ef8ffffb001e9b5020000e9a3fdffff837d180075108b45f425ff00000085c00f85"
               "980200008b8d6cffffff8b510489558c8b458c83e8018945f8eb098b4df883e901894df8837df8000f8c6e0200008b55f869"
               "d2100100008b856cffffff8b088b5411048955888b45883b4514744d837d180075218b4d0c518b55f869d2100100008b856c"
               "ffffff8b0803cae811c8ffff8845f0eb268b4df869c9100100008b956cffffff8b028b4c0804894d848b558433c03b55180f"
               "94c08845f08b4df869c9100100008b956cffffff8b028b4c0804894d80837d8012750a837d18127404c645f0008b55f869d2"
               "100100008b856cffffff8b088b54110489957cffffff83bd7cffffff13750a837d18137404c645f0008b45f869c010010000"
               "8b8d6cffffff8b118b440204898578ffffff83bd78ffffff14750a837d18147404c645f0008b4df081e1ff00000085c90f84"
               "670100008b5508528d45cc508b8d6cffffffe854f6ffff8b088b5004894ddc8955e08b45f869c0100100008b8d6cffffff8b"
               "0903c8e860acffff8b55f869d2100100008b856cffffff8b0803ca898d58ffffff83bd58ffffff0074118b9558ffffff83c2"
               "04899554ffffffeb0ac78554ffffff000000008bb554ffffffb9310000008b7d10f3a5c78570ffffff010000008b45f869c0"
               "100100008b8d6cffffff8b1103d0899574ffffffeb118b8574ffffff0510010000898574ffffff8b8d70ffffff8b9570ffff"
               "ff83ea01899570ffffff85c974146a008b8574ffffff8b108b8d74ffffffff12ebc28b856cffffff8b480483e9018b956cff"
               "ffff894a048b856cffffff8b4df83b48047d478b956cffffff8b42042b45f869c010010000508b4df883c10169c910010000"
               "8b956cffffff8b0203c1508b4df869c9100100008b956cffffff8b0203c150ff153c846c0083c40c8d4ddc518b5508528b8d"
               "6cffffffe85df5ffffb001eb07e97ffdffff32c05f5e8be55dc21400"),
    # BabySprite::CreateClothingTakenOffBaby builds the garment's sprite from the record, tosses it or puts it into the
    # hand, colours a diaper's balls and applies the chicken pox level again.
    (0x598802, "558bec81ec80000000894d8c6a006898b877006820b877006a006a008d450c506a02e87975f0ff83c40c50e8acc7110083c4"
               "148945bc8b4dbc894dfc837dfc000f84cf0200008b95d400000081e2ff00000085d2741aa1a0717c00508b4dfc516a108b55"
               "8c8b028b4d8cff90100400006a006a018b4dfc8b118b4dfcff92c80300008b85cc00000025ff00000085c075176a008b0da0"
               "717c00518b55fc8b028b4dfcff90900200006aff6a008b4dfc8b118b4dfcff92840300006aff8b45fc50b910747c00e8a7b1"
               "05008b8dcc00000081e1ff00000085c90f84290100008d55d8528b458c8b108b4d8cff52408b088b5004894dec8955f08b45"
               "f083c01e8945f08b4df0518b55ec528d45d0508b4dfc8b118b4dfcff52448b458c8b88f0430000894db8837db800742b8b55"
               "8c8b82f04300008945b46a0068a8b777006848b777006a008b4db451e88fc6110083c414894588eb07c74588000000008b55"
               "888955f4837df40074088b45f48945aceb068b4d8c894dac8b55fc8955b08b45ac508b4db081c108440000e860950700837d"
               "ac007409c7458403000000eb07c74584ffffffff8b4db08b55848991184400008b45fc8945a88b4da8c6810444000001c745"
               "e8000000008b55e88955e46a326a19e88d07f6ff83c408508b85d0000000508d4de451e8b503f6ff83c40c8b55e8528b45e4"
               "508d4dc0518b55fc8b028b4dfcff9074030000837d08010f85c20000008b4d8c8b91183700008955a46a088b4da4e82607ef"
               "ff8945e08b458c8b8818370000894da08b55e0526a428b4da0e82907efff8b458c8b8818370000894d9c8b55e0526a438b4d"
               "9ce80f07efff8b458c8b8818370000894d988b55e0526a468b4d98e8f506efff8b458c8b108b4d8cff926001000083f80175"
               "48837dfc00740d8b45fc2db0000000894594eb07c74594000000008b4d94c681d8450000018b95cc00000081e2ff00000085"
               "d274148b458c506a008b4dfc8b118b4dfcff92900200008b458c8b8860750000894d90ba060000006bd22c8b45908b88b809"
               "000003ca894d808b55808b028b4d80ff500c8945f88b4df8518b558c8b028b4d8cff901c0a00008be55dc2d000"),
    # BabySprite::HandleEvents passes events 15 and 16 to slot +0x8b4, EventClothed.
    (0x530691, "837dd40f7406837dd410752b6a648b55f06bd2288b85c8fdffff8b885854000003ca518b95c8fdffff8b028b8dc8fdffffff"
               "90b4080000"),
    # EventClothed answers only event 15 and asks GetUrgencyOfOccuring for the chance of drama variable 6 ...
    (0x532350, "83bd5cfeffff0f7405e9370300006a068b8d60feffff81c1c8750000e8e014f2ff508b9560feffff8b028b8d60feffffff90"
               "94030000"),
    # ... and adds goal 25 at priority 99.
    (0x5323ea, "6a636a198d8d90feffffc745fcffffffffe8577b070089854cfeffff8b854cfeffff898548feffffc745fc010000008b8d48"
               "feffff518b9560feffff8b8afc4500008b8560feffff8b90fc4500008b02ff5010"),
    # InitDramaManager gives drama variable 6 a period of 30 and an urgency draw of rand2(1, 2).
    (0x453acb, "c74402141e000000b806000000c1e0058b4db48b91c8750000c744021801000000b806000000c1e0058b4db48b91c8750000"
               "c744021c02000000"),
    # BabyGoalReactToClothing::Execute starts plan 30 and ends when the plan ends.
    (0x54c03e, "558bec83ec08894dfc8b450c8b4834894df8837df800740e837df8027e28837df8047e18eb208b550cc6825c010000018b45"
               "0cc740441e000000eb0a8b4d0cc74134050000008be55dc20800"),
    # BabyPlanReactToClothing::Execute marks drama variable 6 as just occurred when it starts ...
    (0x573d54, "8b450c837834000f85520300008b4d0cc74134010000006a068b4dec81c1c8750000e8f5faedff"),
    # ... looks for a sprite of toy type 26 ...
    (0x573e9b, "c745907c8a6c00c7459c00000000c785a8feffff1a000000c785acfeffff00000000c785b0feffff02000000"),
    # ... and each update keeps the baby from talking on its own, lets it look around and jumps through the step table.
    (0x5740b3, "6a008b4dec8b118b4decff92240500006a018b45ec8b108b4decff92140500008b450c8b4838898d14feffff83bd14feffff"
               "100f873b0800008b8514feffff33d28a90d5495700ff2495b1495700"),
    # Step 0 adds emotion 4 at priority 75, asks for vocalization 11, 5 or 18 and plays action 479.
    (0x574101, "6a016a026a016a646a14e85550f8ff83c408506a4b83ec108bcc89a54cffffff8b15108c7c0052e8e39febff898510feffff"
               "8b8510feffff89850cfeffffc745fc090000008b4d0c83c10883ec108bd489a548ffffff518bcae8919eebff898508feffff"
               "6a048d8d50ffffffc745fcffffffffe877e30200898504feffff8b8504feffff898500feffffc745fc0a0000008b8d00feff"
               "ff518b55ec8b8a004600008b45ec8b90004600008b02ff50108b4d0c894150c745fcffffffffc78550ffffff34906c00c745"
               "fc0b0000008d8d68ffffffe857a0ebffc745fcffffffff8d8d58ffffffe845a0ebff6a016a126a056a0be8a24df8ff83c40c"
               "508b55ec8b028b4decff90b80500008b4d0c8b512489957cfeffff8b450c8b4814898d78feffff8b957cfeffff528b8578fe"
               "ffff5068df0100008b4dec8b118b4decff9214080000"),
    # Step 2 goes to step 16 without a mirror, farther than 900 from it or on a 50 percent draw.
    (0x57429a, "8b45ec8b108b4decff92f0000000c78574feffff000000008b450c8b487033d23b8d74feffff0f94c281e2ff00000085d275"
               "4a8b450c8b4870898d70feffff8b9570feffff528b45ec8b108b4decff921c0400003d840300007f22ff152c846c00c1f802"
               "99b964000000f7f933c083fa320f9cc025ff00000085c074226a108b4d0c518b55ec8b8afc4500008b45ec8b90fc4500008b"
               "02ff5068e9680600008b4d0c8b5150528b45ec8b88004600008b55ec8b82004600008b10ff5218e9cb050000"),
    # Step 4 puts the baby's location sprite on the floor's horizon (slot +0x78 of g_Oberon) 400 left of the mirror,
    # or 200 right of the shell's left edge, resets the locomotion variables, makes the mirror the sprite the baby
    # watches on the way (field 0x4690) and starts LocomoteToSprite1.
    (0x57435c, "8b450c8b4870898d6cfeffff8b956cfeffff528d8540ffffff508b4dec8b118b4decff92200400008b088b5004894dd48955"
               "d8a158487c008b88c005000081c1c8000000898d3cffffff8b55d481ea90010000899538ffffff8b8538ffffff3b853cffff"
               "ff7e0e8d8d38ffffff898dfcfdffffeb0c8d953cffffff8995fcfdffff8b85fcfdffff898568feffff8b8d68feffff8b1189"
               "55d4a120747c00898564feffff8d4dd4518b9564feffff8995f8fdffff8b85f8fdffff8b108b8df8fdffffff52788945d88b"
               "8560feffff8985f4fdffff8b4dec8b91dc5300008995f4fdffff8b45d8508b4dd4518d9530ffffff528b85f4fdffff8b108b"
               "8df4fdffffff52448b45ec8b108b4decff92580800008b45ec0584460000898554feffff8b4d0c8b5170899558feffff8b85"
               "54feffff8b8d58feffff3b480c747b8b9554feffff8b420433c93b8554feffff0f95c181e1ff00000085c9740b8b8d54feff"
               "ffe8f00de9ff8b9554feffff8b8558feffff89420c83bd58feffff00743a8b8d58feffff8b91300100008b42048b8d58feff"
               "ff8d94013001000089955cfeffff8b855cfeffff508b8d54feffff8b118b8d54feffffff52048b45ec8b88dc530000898d50"
               "feffff8b9550feffff528b45ec8b108b4decff92ec070000"),
    # Step 8 goes on to the horizon under the mirror with a reach of 200 and an angle tolerance of 32.
    (0x57453b, "8b450c8b4870898d4cfeffff8b954cfeffff528d8528ffffff508b4dec8b118b4decff92200400008b088b5004894dcc8955"
               "d0a120747c00898548feffff8d4dcc518b9548feffff8995f0fdffff8b85f0fdffff8b108b8df0fdffffff52788945d08b85"
               "44feffff8985ecfdffff8b4dec8b91dc5300008995ecfdffff8b45d0508b4dcc518d9520ffffff528b85ecfdffff8b108b8d"
               "ecfdffffff52448b45ec8b108b4decff92580800008b45ecc78014460000200000008b4decc78108460000c80000008b55ec"
               "8b82dc530000898540feffff8b8d40feffff518b55ec8b028b4decff90ec070000e9fe020000"),
    # Step 12 gives the emotion of step 0 again ...
    (0x574629, "6a016a026a016a646a14"),
    (0x57468d, "6a048d8de0feffff"),
    # ... and plays action 480 with the location sprite as its interactor, at the mirror's x and 30 below the top of
    # the baby's draw rectangle in script state 2 and 5 below it in any other.
    (0x57476d, "8b4d0c8b5170899534feffff8b8534feffff508d8dd0feffff518b55ec8b028b4decff90200400008b088b5004894dc48955"
               "c88b45ec8b88c4360000898d30feffff8b55ec8b028b4decff50388b8d30feffff83e902f7d91bc983e1e783c11e8b500403"
               "d18955c88b852cfeffff8985d4fdffff8b4dec8b91dc5300008995d4fdffff8b45c8508b4dc4518d95c8feffff528b85d4fd"
               "ffff8b108b8dd4fdffffff52446a016a126a056a0be87d47f8ff83c40c508b45ec8b108b4decff92b80500008b450c8b4824"
               "898d28feffff8b55ec8b82dc530000898524feffff8b8d28feffff518b9524feffff5268e00100008b45ec8b108b4decff92"
               "14080000e9b7000000"),
    # Step 14 goes back to step 12 for 5 time units, and after that on a 75 percent draw.
    (0x574870, "8b450c837840057c22ff152c846c00c1f80299b964000000f7f933c083fa4b0f9cc025ff00000085c074226a0c8b4d0c518b"
               "55ec8b8afc4500008b45ec8b90fc4500008b02ff5068e9e4000000eb68"),
    # Vocalization type 11 asks slot +0x5d8, GetALaugh, for the action it plays.
    (0x434e1f, "8b55fc8b028b4dfcff90d80500008b4dfc898118750000"),
    # BabySprite::GetALaugh picks action 26 three times in four and action 24 otherwise.
    (0x435884, "558bec51894dfc6a186a1a6a1a6a1ae844370c0083c4108be55dc3"),
    # BabySprite::DoLocomoteHeadTracking looks at the sprite of field 0x4690 while there is one.
    (0x564656, "8b45e88b889046000033d23b4dfc0f95c281e2ff00000085d274718b45e88b8890460000894df88b55f8528b45e88b108b4d"
               "e8ff925004000025ff00000085c07409c745e400000000eb0c8b45e88b884c460000894de48b55e88b82904600008945f46a"
               "008b4de88b91c8330000528b45e4508b4df4516a018b55e88b028b4de8ff903c010000e917010000"),
    # GoalManager::UpdatePlan measures the plan's and the group's age in units of 14 update counts ...
    (0x5adef6, "8b1558487c008b45088b8a7c0600002b48448bc199b90e000000f7f98b550889423ca158487c008b4d088b807c0600002b41"
               "4899b90e000000f7f98b5508894240"),
    # ... and moves the plan within its group by the step's status (slots +0x60 and +0x64).
    (0x5adf82, "8b45088b4834894df4837df4050f87b20000008b55f4ff2495c1e05a008b4508c7403800000000e9990000008b4d08c74134"
               "010000008b5508837a4cff742a8b45088b4d088b514c8950388b45088b0d58487c008b917c0600008950488b4508c7404000"
               "000000eb116a008b4d08518b55f88b028b4df8ff5064eb496a028b4d08518b55f88b028b4df8ff5064eb366a038b4d08518b"
               "55f88b028b4df8ff5064eb238b4d08518b55f88b028b4df8ff50608b4d08c74134010000008b5508c7424cffffffff6a008b"
               "4508508b4df88b49108b55f88b42108b10ff92fc0300008b45088b483881e10300008079054983c9fc4185c975116a018b55"
               "08528b45f88b108b4df8ff5264"),
    # Plan 30's shared tail: the third step of a group goes on to the next group, and the fourth fails the plan.
    (0x574927, "8b450c8b4df03b48047402eb6d8b550c8b4238250300008079054883c8fc4083f80275278b4d0cc74134050000008b550c52"
               "8b45ec8b88fc4500008b55ec8b82fc4500008b10ff5250eb2f8b450c8b483881e10300008079054983c9fc4183f90375178b"
               "55ec8b8afc4500008b45ec8b90fc4500008b02ff50588b4df464890d000000008be55dc20800"),
    # BabySprite::SetDiaperStatus keeps the status. Status 1 sets the dirty flag, its time, the poop countdown and baby
    # field 0x46f0, and any other status clears the flag and the field.
    (0x590b8b, "558bec83ec18894de88b4508508b4de8e8f0b7f4ff837d0801757e8b4de88b91607500008955f88b45f8c6805c540900016a"
               "00ff151c846c0083c4048945fc8b4de88b91607500008955f48b45fc8b4df48981605409008b55e88b82607500008945f06a"
               "5a6a1ee86e85f6ff83c4086bc00e6bc03c8b4df08981585409008b55e883baf046000000750d8b45e8c780f0460000010000"
               "00eb238b4de88b91607500008955ec8b45ecc6805c540900008b4de8c781f0460000000000008be55dc20400"),
    # Step 5 of plan 28 fails the plan when the baby has no diaper.
    (0x572a83, "8b45ec8b108b4decff926001000083f802751c8b45ec8b88fc4500008b55ec8b82fc4500008b10ff5258e940070000"),
    # Step 6 of plan 28 goes to step 16 at 3 percent, back to step 4 for 3 time units and then on a 50 percent draw, and
    # otherwise makes the diaper dirty.
    (0x572ab7, "ff152c846c00c1f80299b964000000f7f933c083fa030f9cc025ff00000085c074226a108b4d0c518b55ec8b8afc4500008b"
               "45ec8b90fc4500008b02ff5068e9f70600008b4d0c83793c037c22ff152c846c00c1f80299b964000000f7f933c083fa320f"
               "9cc025ff00000085c074226a048b4d0c518b55ec8b8afc4500008b45ec8b90fc4500008b02ff5068e9aa0600006a018b4dec"
               "8b118b4decff9264010000"),
    # The changing table's state plays action 441 when the diaper comes off or goes on, and the status becomes 0 with a
    # diaper and 2 without.
    (0x5c4c0b, "8b55c48b826475000083c0018b4dc48981647500008b55c48b8260750000898554ffffff6a016a018b8d54ffffff8b898055"
               "0000e8b7bee7ff8845ec8b55c433c08a820c7600008b4dec81e1ff0000003bc174456a056a018b55c48b028b4dc4ff909800"
               "000068b90100008b4dc48b118b4dc4ff92e80800008b45ec25ff000000f7d81bc024fe83c002508b4dc48b118b4dc4ff9264"
               "0100008b45c48a4dec88880c760000"),
    # A branch of BabySprite::InitBabySprite sets status 0.
    (0x585efa, "6a008b957cf8ffff8b028b8d7cf8ffffff9064010000"),
    # BabySprite::InitNewBabySprite sets status 0, the diaper name White Diaper and an empty socks name.
    (0x58f75c, "c745b4000000008b8ddcfeffff8b91607500008995ecfeffff8b45b48b8decfeffff8981605409006a008b95dcfeffff8b02"
               "8b8ddcfeffffff90640100008b8ddcfeffff8b91607500008995e8feffff8b85e8feffffc7807c540900000000008b8ddcfe"
               "ffff8b91607500008995e4feffff687c4c79008b85e4feffff05e854090050e8dc57120083c4088b8ddcfeffff8b91607500"
               "008995e0feffff68d8697c008b85e0feffff056855090050e8b1571200"),
    # BabySprite::LoadBabyBiorhythms sets the status from the saved dirty flag.
    (0x58cbb2, "8b8528ffffff33c98a885c540900f7d91bc9f7d9518b9520ffffff8b028b8d20ffffffff9064010000"),
    # Sprite_Clot_Diaper::RunUpdate ...
    (0x6abd74, "558bec83ec14894dec8b4dece80f53f9ff8b45ec8b88640900008b51188955fc8b45fc8b4dfc8b909000000033c03b919800"
               "00000f9ec025ff00000085c00f84a70000008b4dec81e9503b00008b55ec8b82b0c4ffffff908c02000085c00f8487000000"
               "8b4dec81e9503b00008b55ec8b82b0c4ffffff908c0200003b05a0717c0074128b4dec8b91c0feffff8955f8837df8007455"
               "8b45ec33c98a88d809000085c97409c745f044677b00eb07c745f054677b008b55ec8b82640900008945f48b4df0518b4df4"
               "e832f2dfff0fbfd085d27c176a008b45f0508b4df4e81df2dfff508b4df4e838f4dfff8b4dec81e9503b00008b55ec8b82b0"
               "c4ffffff90d40200008be55dc3"),
    # ... and RunClicksGrabbed show GrabbedDirty for a dirty diaper and GrabbedA otherwise.
    (0x6abe7b, "558bec83ec08894dfc8b45fc33c98a882845000085c97409c745f860677b00eb07c745f870677b008b55f8528b4dfce81fde"
               "fcff8be55dc20400"),
    # BabySprite::ForceADiaperOnIfNeeded does nothing under a garment of kinds 1 to 5, and otherwise colours balls 66,
    # 67 and 70 and puts on a clean White Diaper. Then it takes off the bubble garments of kinds 18 to 20.
    (0x5975d7, "558bec81ecf8000000898d08ffffff8b8508ffffff8b8860750000898d30ffffff6a006a018b9530ffffff8b8a80550000e8"
               "ee94eaff25ff00000085c00f854a0100008b8508ffffff8b8860750000898d2cffffff6a006a028b952cffffff8b8a805500"
               "00e8ba94eaff25ff00000085c00f85160100008b8508ffffff8b8860750000898d28ffffff6a006a038b9528ffffff8b8a80"
               "550000e88694eaff25ff00000085c00f85e20000008b8508ffffff8b8860750000898d24ffffff6a006a048b9524ffffff8b"
               "8a80550000e85294eaff25ff00000085c00f85ae0000008b8508ffffff8b8860750000898d20ffffff6a006a058b9520ffff"
               "ff8b8a80550000e81e94eaff25ff00000085c0757e8b8508ffffff8b8818370000898d1cffffff6a0f6a428b8d1cffffffe8"
               "681aefff8b9508ffffff8b8218370000898518ffffff6a0f6a438b8d18ffffffe8471aefff8b8d08ffffff8b911837000089"
               "9514ffffff6a0f6a468b8d14ffffffe8261aefff6a01688c4c79008b8508ffffff8b108b8d08ffffffff92180a0000c745fc"
               "00000000eb098b45fc83c0018945fc837dfc030f8dc8000000837dfc007509c745f812000000eb16837dfc017509c745f813"
               "000000eb07c745f8140000008b8d08ffffff8b9160750000899510ffffff6a008b45f8508b8d10ffffff8b8980550000e82d"
               "93eaff25ff00000085c0746cc78534ffffff000000006a406a008d9538ffffff52e8b7d7110083c40c68800000006a008d85"
               "78ffffff50e8a1d7110083c40c8b8d08ffffff8b916075000089950cffffff8b45f8506a008d8d34ffffff516a008b9508ff"
               "ffff528b850cffffff8b8880550000e8aea7eaffe925ffffff8be55dc3"),
    # BabySprite::ForceFlatClothingOn loads \Resource\Clothes\<name>.clo and puts the third reading on at the middle of
    # the draw rectangle, and its second argument asks for status 0 (0x597b5c–0x597b79).
    (0x59784c, "558bec6aff68f1fc6b0064a100000000506489250000000081ec540100005657898da8feffffa0dc697c008885f4feffffb9"
               "3f00000033c08dbdf5fefffff3ab66abaa689c4c79008b4d085168a44c790068b84c79008d95f4feffff52ff15e0836c0083"
               "c4148b85d8feffff8985a4feffff6a006898b877006820b877006a006a008d8df4feffff516a02e8c684f0ff83c40c50e8f9"
               "d6110083c4148985a4feffff83bda4feffff0074148b95a4feffff81eab00000008995a0feffffeb0ac785a0feffff000000"
               "008b85a0feffff8985f0feffff83bdf0feffff000f84d60200006a006a018b8df0feffff81c1b00000008b95f0feffff8b82"
               "b0000000ff90c80300008b8da8feffff8b118b8da8feffffff52388bf08b85a8feffff8b108b8da8feffffff52388b0e0348"
               "088bc1992bc2d1f88985dcfeffff8b95a8feffff8b028b8da8feffffff50388bf08b8da8feffff8b118b8da8feffffff5238"
               "8b4e0403480c8bc1992bc2d1f88985e0feffffc785e4feffff00000000c785e8feffff00000000c785ecfeffff000000008b"
               "95ecfeffff8995d0feffff8b85d0feffffc1e00250e8ae92f0ff83c4048985d4feffff8b8dd4feffff898de4feffffc745fc"
               "000000008b95f0feffff83c2208995c0feffff8b85e8feffff8b8dc0feffff0341048985c4feffff8b95c4feffff528d8de4"
               "feffffe8b88fe9ff8b85c4feffff3b85e8feffff7e2a8b8dc4feffff2b8de8feffff518b95e8feffff8b85e4feffff8d0c90"
               "518d8de4feffffe81278e9ffeb618b95c4feffff3b95e8feffff7d538b85e8feffff2b85c4feffff8985c8feffff8b8dc4fe"
               "ffff8b95e4feffff8d048a8985ccfeffffeb0f8b8dccfeffff83c104898dccfeffff8b95c8feffff8b85c8feffff83e80189"
               "85c8feffff85d27402ebd68b8dc4feffff898de8feffff8b95c0feffff8b4204508b8dc0feffff8b11528b85c0feffff8b8d"
               "e8feffff2b48048b95e4feffff8d048a508d8de4feffffe8fcbdf6ff8b8da8feffff8b91607500008995bcfeffff8d85dcfe"
               "ffff508d8de4feffff518b95a8feffff528b85bcfeffff8b8880550000e84ca1eaff8b4d0c81e1ff00000085c974166a008b"
               "95a8feffff8b028b8da8feffffff9064010000c745fcffffffff8b8de8feffff898dacfeffff8b95acfeffff8995b4feffff"
               "8b85e4feffff8985b8feffffeb0f8b8db8feffff83c104898db8feffff8b95b4feffff8b85b4feffff83e8018985b4feffff"
               "85d27402ebd683bde4feffff0074258b8de4feffff898db0feffff8b95b0feffff52e8be90f0ff83c404c785e4feffff0000"
               "00008b4df464890d000000005f5e8be55dc20800"),
    # The held state calls ForceADiaperOnIfNeeded for a baby with status 2, out of the tub and without a bubble suit ...
    (0x539d95, "8b45e88b108b4de8ff926001000083f8020f85a00000008b45e88b8844540000898d10fcffff83bd10fcffff0074538b950c"
               "fcffff899518fbffff8b45e88b8844540000898d18fbffff6a028b9518fbffff8b028b8d18fbffffff903802000033c983f8"
               "030f94c181e1ff00000085c974108b55e88b028b4de8ff90f8050000eb35c78508fcffff000000008b4de88b91e454000033"
               "c03b9508fcffff0f94c025ff00000085c0740e8b4de88b118b4de8ff92140a0000"),
    # ... and so do BabyStateGrandmaGo::Execute ...
    (0x5666a5, "8b45ec8b108b4decff926001000083f8020f85a00000008b45ec8b8844540000898d3cffffff83bd3cffffff0074538b9538"
               "ffffff8995e4feffff8b45ec8b8844540000898de4feffff6a028b95e4feffff8b028b8de4feffffff903802000033c983f8"
               "030f94c181e1ff00000085c974108b55ec8b028b4decff90f8050000eb35c78534ffffff000000008b4dec8b91e454000033"
               "c03b9534ffffff0f94c025ff00000085c0740e8b4dec8b118b4decff92140a0000"),
    # ... and BabyStateGrandmaReturn::Execute.
    (0x56717c, "8b45ec8b108b4decff926001000083f8020f85a00000008b45ec8b8844540000898d1cfcffff83bd1cfcffff0074538b9518"
               "fcffff899534fbffff8b45ec8b8844540000898d34fbffff6a028b9534fbffff8b028b8d34fbffffff903802000033c983f8"
               "030f94c181e1ff00000085c974108b55ec8b028b4decff90f8050000eb35c78514fcffff000000008b4dec8b91e454000033"
               "c03b9514fcffff0f94c025ff00000085c0740e8b4dec8b118b4decff92140a0000"),
    # BabySprite::InitBabySprite calls it when its fifth argument is set ...
    (0x585d01, "8b451825ff00000085c074148b8d7cf8ffff8b118b8d7cf8ffffff92140a0000"),
    # ... and BabySprite::SwitchToNewEnvironment as the baby arrives in a room.
    (0x58e93a, "8b55b08b028b4db0ff90140a0000"),
    # When the action has finished, the state of a baby let go over a ledge adds the ledge's goal at priority 100.
    (0x5c39c2, "6a648b4dec81c148540000e8de6ee6ff8b481c518d8d44feffffc745fcffffffffe86f65feff"),
    # BabySprite::ChangingTable0 enters state 3.
    (0x52bbc4, "558bec51894dfc6a056a008b45fc8b108b4dfcff92980000006a038b4dfce8f3c90500"),
    # State 3 plays action 356 on entry and notes whether the baby wears a diaper ...
    (0x5c4a6b, "6a008b55c48b028b4dc4ff901405000068640100008b4dc48b118b4dc4ff92e8080000ff152c846c00c1f80299b964000000"
               "f7f933c083fa050f9cc025ff00000085c0740f8b4dc4c7812054000046020000eb32ff152c846c00c1f80299b964000000f7"
               "f933c083fa4b0f9cc025ff000000f7d81bc024b805ac0100008b4dc48981205400008b55c48b028b4dc4ff90f00000008b4d"
               "c48b916075000089955cffffff6a016a018b855cffffff8b8880550000e8d8bfe7ff8b4dc488810c760000"),
    # ... clears its count and its wish to get out and draws its wait, rand2(15, 60) seconds ...
    (0x5c4b2c, "8b55c4c78264750000000000008b45c4c68068750000006a3c6a0fe81946f3ff83c4088b4dc4898118760000"),
    # ... and on leaving it gives a baby without a bubble suit a diaper if it needs one.
    (0x5c4b96, "6a018b45c48b108b4dc4ff92240500006a028b45c48b108b4dc4ff9214050000c78558ffffff000000008b45c48b88e45400"
               "0033d23b8d58ffffff0f94c281e2ff00000085d2740e8b45c48b108b4dc4ff92140a0000"),
    # At a completed action a baby that does not want out yet wants out after its wait or within 30 seconds of its last
    # cry, and keeps its action unless tickling gives it action 634 ...
    (0x5c4e5b, "8b45f083e00185c00f84fe0400008b4dc433d28a916875000085d20f85a40000008b45c48b88187600006bc90e8b55c4398a"
               "647500007f298b45c483b8b0510000007e278b4dc48b91b0510000528b45c48b108b4dc4ff924c04000083f81e7d0a8b45c4"
               "c68068750000018b4dd081e1ff00000085c9740f8b55c4c782205400007a020000eb3e8b45c481b8205400007a020000752f"
               "8b4dc4c78120540000640100008b1574857c00899550ffffff83bd50ffffff00750d6a008b0d10ef7b00e8f83fedff"),
    # ... the emotion, at a 75 percent chance with a strength of rand2(1, 100) for an action other than 633 ...
    (0x5c5043, "8b4dc48b911c760000528b45c48b88004600008b55c48b82004600008b10ff52188b45c433c981b820540000790200000f94"
               "c1884dc08b55c081e2ff00000085d27526ff152c846c00c1f80299b964000000f7f933c083fa4b0f9cc025ff00000085c00f"
               "84830200008b4dc081e1ff00000085c974146a1e6a01e8a340f3ff83c408898534ffffffeb126a646a01e88f40f3ff83c408"
               "898534ffffff8b55c081e2ff00000085d2742fff152c846c00c1f80299b964000000f7f933c083fa320f9cc025ff000000f7"
               "d81bc0f7d883c001898530ffffffeb0ac78530ffffff00000000"),
    # ... then pushes the action and pops it, and after each pop puts ball 70 (universal ball 17) on the ledge's sit
    # point.
    (0x5c532f, "8b55c48b8220540000508b4dc48b118b4dc4ff92e80800008d45f0508b4dc48b118b4dc4ff927805000025ff00000085c074"
               "05e9d9000000"),
    (0x5c5367, "8b45c48b8854540000898d44ffffff8b9544ffffff8b420c8b4a108945d4894dd86a118b55c48b028b4dc4ff905401000050"
               "8d8d70ffffff518b55c48b028b4dc4ff906c0100008b088b5004894dc88955cc8b45c4508d8d60ffffff518b55c48b028b4d"
               "c4ff90300400008b08894ddc8b50048955e08b4808894de48b500c8955e88b45d82b45cc89853cffffff8b4dd42b4dc8898d"
               "40ffffff8b55dc039540ffffff8955dc8b45e003853cffffff8945e08b4de4038d40ffffff894de48b55e803953cffffff89"
               "55e88d45dc508b4dc48b118b4dc4ff523c"),
    # BabyStateDroppedIntoChairTub::Execute treats a holder of toy type 3 as the tub ...
    (0x5c3d1c, "6a028b8d84fdffff8b118b8d84fdffffff923802000083f80375188b45e48b8844540000898de4fdffff8b95e4fdffff8955"
               "ec"),
    # ... counts the baby's updates there ...
    (0x5c40af, "837dec000f848b0300008b45e48b886475000083c1018b55e4898a647500008b45e483b8647500000a0f8566030000"),
    # ... and in the tenth sends the bubble suit away.
    (0x5c40de, "c785d4fdffff000000008b4de48b91e454000033c03b95d4fdffff0f95c025ff00000085c00f84370100008b8dd0fdffff89"
               "8d74fdffff8b55e48b82e4540000898574fdffff6a008b4de4518b9574fdffff8b028b8d74fdffffff90d0030000"),
    # The tub takes off every garment and tosses each out, the first in the direction rand2(-5, 5) and each next one
    # rand2(5, 15) farther from 0 with the sign turned (0x5c42b1–0x5c4365). The status becomes 2 (0x5c436a–0x5c4374),
    # the diaper name White Diaper and the socks name empty.
    (0x5c4289, "8b45e48b8860750000898db8fdffff8d55d4528b45e4508b8db8fdffff8b8980550000e8cee3e7ff6a056afbe8ab4ef3ff83"
               "c4088945e0c745d000000000eb098b55d083c2018955d08b45d88985b4fdffff8b4dd03b8db4fdffff0f8d800000006a008b"
               "55e0526a018b45d069c0c40000008b75d403f081ecc4000000b9310000008bfcf3a58b4de48b118b4de4ff92240a00008b45"
               "e08945cc837de0007d0d8b4de0f7d9898d70fdffffeb098b55e0899570fdffff6a0f6a05e81d4ef3ff83c4088b8d70fdffff"
               "03c8894de0837dcc007e098b55e06bd2ff8955e0e95fffffff6a028b45e48b108b4de4ff92640100008b45e48b8860750000"
               "898db0fdffff68988a79008b95b0fdffff81c2e854090052e8200c0f0083c4088b45e48b8860750000898dacfdffff68386f"
               "7c008b95acfdffff81c26855090052e8f70b0f00"),
    # PetModule::CreateBaby throws error 6 naming baby.dat when it cannot read that file ...
    (0x6102e0, "6848d279008d8d68ffffffe8fe48e5ff888508faffff8b8508faffff25ff00000085c0755c68ff0300006854d27900688c88"
               "7800e8d081eeff83c40cc705d8547c00060000008b0dd8547c0051688c0300006860d279006880d27900e8ef2fe3ff83c410"
               "8b15d8547c008995c0f9ffff68701d70008d85c0f9ffff50e8954c0a00"),
    # ... and after the outfit calls slot +0xa14, ForceADiaperOnIfNeeded.
    (0x610fa4, "ff92140a0000"),
    # Clothing::SaveClothingSpec fills the 21 garment records of 196 bytes.
    (0x441a26, "558bec83ec305657894de0c745ec150000008b45088945f0eb0c8b4df081c1c4000000894df08b55ec8b45ec83e8018945ec"
               "85d27402ebe26a158b4d08518b4d08e8a4690000c745fc00000000eb098b55fc83c2018955fc8b45e08b4804894de88b55fc"
               "3b55e87d5a8b45fc69c0100100008b4de08b118b4402048945f88b4dfc69c9100100008b55e08b0203c18945dc837ddc0074"
               "0b8b4ddc83c104894dd8eb07c745d8000000008b75d88b55f869d2c40000008b7d0803fab931000000f3a5eb8cc745fc0000"
               "0000eb098b45fc83c0018945fc8b4de08b51108955e48b45fc3b45e47d5c8b4dfc69c9280100008b55e08b420c8b4c080489"
               "4df48b55fc69d2280100008b45e08b480c03ca894dd4837dd400740b8b55d483c2048955d0eb07c745d0000000008b75d08b"
               "45f469c0c40000008b7d0803f8b931000000f3a5eb8a5f5e8be55dc20400"),
    # LnzInfo::StreamOut writes field 0x93cf0, the 4,116 bytes of the records, and the count and entries of the list
    # after them.
    (0x5e89e6, "8b55e08a42048845fc8b4dfc81e1ff00000085c974248b55e083bac83e00000074188b45e08b88f43c0900518b55e08b8ac8"
               "3e0000e80690e5ff6a048b45e005f03c0900508b4d08ff1508836c008b4de08b91f43c09008955e468141000008b45e4508b"
               "4d08ff1508836c008b4de481c118100000894de86a048b55e883c204528b4d08ff1508836c00c745f800000000eb098b45f8"
               "83c0018945f88b4de88b55f83b51047d5b8b45e88b088b55f88d04d18945ec6a028b4dec518b4d08ff1508836c008b55ec83"
               "c2048955f08b45f08b0851e808c50c0083c4048945f46a048d55f4528b4d08ff1508836c008b45f4508b4df08b11528b4d08"
               "ff1508836c00eb91"),
    # PetzInfo::StreamOut writes the poop countdown, the dirty flag and its time ...
    (0x6013d8, "6a048b4db081c158540900518b4d08ff1508836c006a018b55b081c25c540900528b4d08ff1508836c006a048b45b0056054"
               "0900508b4d08ff1508836c00"),
    # ... and later the diaper name and the socks name, 128 bytes each, before the marker pfmagic1.
    (0x601794, "c745fc00000000eb098b4dfc83c101894dfc817dfc800000007d1b6a018b55fc8b45b08d8c10e8540900518b4d08ff150883"
               "6c00ebd3c745fc00000000eb098b55fc83c2018955fc817dfc800000007d1b6a018b45fc8b4db08d940168550900528b4d08"
               "ff1508836c00ebd36a0968f0176d008b4d08ff1508836c00"),
    # PetzInfo::StreamIn reads the two names back.
    (0x602a11, "c745f000000000eb098b4df083c101894df0817df0800000007d1e6a018b55f08b8534feffff8d8c10e8540900518b4d08ff"
               "1504836c00ebd0c745f000000000eb098b55f083c2018955f0817df0800000007d1e6a018b45f08b8d34feffff8d94016855"
               "0900528b4d08ff1504836c00ebd06a098d45e0508b4d08ff1504836c00"),
    # On loading, the shell's byte 0x2b clears the dirty flag ...
    (0x58c580, "833d58487c0000741aa158487c0033c98a482b85c9740cc785c0feffff01000000eb0ac785c0feffff000000008b95c0feff"
               "ff81e2ff00000085d2741f8b8520ffffff8b8860750000898d7cffffff8b957cffffffc6825c54090000"),
    # ... and a dirty diaper after a long absence sets it at a 25 percent chance.
    (0x58c712, "8b8520ffffff8b8860750000898d68ffffff8b9568ffffff33c08a825c54090085c0742c8b4dfc81e1ff00000085c9741f6a"
               "198b9520ffffff8b028b8d20ffffffff9094030000"),
    # XSound::LoadSoundList throws when XMemory::XLoadFromFile finds no list ...
    (0x4f2794, "6a006a0468c48478008b4d08518b95d0f2ffff8b4a20e8b5b6f8ff8985ecfeffff83bdecfeffff0074428b45085068c88478"
               "0068a000000068e88478008d8dd4f6ffff51e8c36cf6ff83c4148bf0b9800000008dbdd4f8fffff3a568602170008d95d4f8"
               "ffff52e8f6271c00"),
    # ... and XSound::XSoundInit's handler deletes the sound objects, clears byte 0x18 and answers false.
    (0x4f24aa, "8b8588f3ffff83c0248985a8f3ffff8b8da8f3ffff83390074538b95a8f3ffff8b028985acf3ffff8b8dacf3ffff898db0f3"
               "ffff83bdb0f3ffff00741a6a018b8db0f3ffff8b95b0f3ffff8b02ff10898554f3ffffeb0ac78554f3ffff000000008b8da8"
               "f3ffffc701000000008b9588f3ffff83c22089959cf3ffff8b859cf3ffff83380074538b8d9cf3ffff8b118995a0f3ffff8b"
               "85a0f3ffff8985a4f3ffff83bda4f3ffff00741a6a018b8da4f3ffff8b95a4f3ffff8b02ff10898550f3ffffeb0ac78550f3"
               "ffff000000008b8d9cf3ffffc701000000008b9588f3ffff83c228899590f3ffff8b8590f3ffff83380074538b8d90f3ffff"
               "8b11899594f3ffff8b8594f3ffff898598f3ffff83bd98f3ffff00741a6a018b8d98f3ffff8b9598f3ffff8b02ff1089854c"
               "f3ffffeb0ac7854cf3ffff000000008b8d90f3ffffc701000000008b55ec52683c847800e8310df5ff83c4088b8588f3ffff"
               "c6401800c685d8f3ffff00b819264f00"),
)
# The calls the cited code makes to exported routines, by call instruction. PetModule::CreateBaby takes every garment
# off the new baby at 0x6103dc, and XSound::XSoundInit loads the sound list at 0x4f23d4.
CALLS = {
    0x4dd32b: SET_SWING,
    0x440179: REMOVE_BALLS, 0x698ec6: INIT_FROM_FILE, 0x698ef1: INIT_FROM_FILE, 0x698f1c: INIT_FROM_FILE,
    0x69a0cb: ADD_TO, 0x69a0fd: PUT_ON_ALL, 0x6793fa: XSOUND_INIT, 0x67a7b6: XSOUND_INIT,
    0x699bbf: "?Reset@Filmstrip@@QAEX_N@Z",
    0x699be1: COMMENT_INDEX, 0x699bfa: COMMENT_INDEX, 0x699c06: PUSH_GROUP,
    0x699c28: COMMENT_INDEX, 0x699c41: COMMENT_INDEX, 0x699c4d: PUSH_GROUP,
    0x699ceb: TOY_DROPPED, 0x69a19b: TOY3D_DROPPED, 0x6abf07: FLAT_DROPPED, 0x589ab1: DROP_ON,
    0x698f61: GET_AREA, 0x69943c: "?Detach@XDLink@@UAEXXZ", 0x6994f2: PUT_ON_NEAREST,
    0x441d58: IS_WORN, 0x441e04: IS_WORN, 0x441ebc: IS_WORN, 0x441e74: REMOVE_ITEM, 0x441f2c: REMOVE_ITEM,
    0x441f69: HIT_DISTANCE, 0x441fb3: PREPARE, 0x441fd1: ADD_TO, 0x441fe4: FIXUP,
    0x586b00: GET_AREA, 0x586c42: HIT_CLOTHES, 0x586c79: HIT, 0x586db7: REMOVE_ITEM, 0x586f96: JUMP_CUT,
    0x586fa3: TO_NEUTRAL,
    0x44204c: "?GetBallzWornOn@Clothing@@QBEPAVXBallz@@XZ", 0x4421bc: "?HasThisBall@AddClothingInfo@@QBE_NH@Z",
    0x442287: PREPARE, 0x4422ab: TAKE_OFF, 0x4423b6: FIXUP, 0x442444: "?HasThisBall@FlatClothingInfo@@QBE_NH@Z",
    0x442517: PREPARE, 0x44253a: TAKE_OFF, 0x442667: FIXUP,
    0x598824: DLL_NEW, 0x5988c7: "?MoveAlpoToHere@Oberon@@QAEAAVAlpoSprite@@AAV2@H@Z", 0x5989d3: RAND2,
    0x5989e7: "?ProjectPoint@@YAXPAU?$XTPoint@H@@HJ@Z", 0x598a24: "?GetBallColor@XBallz@@QAEHH@Z",
    0x598a41: SET_BALL_COLOR, 0x598a5b: SET_BALL_COLOR, 0x598a75: SET_BALL_COLOR,
    0x53236c: URGENCY, 0x5323fb: GOAL, 0x573d76: JUST_OCCURED, 0x57410b: RAND2, 0x574174: EMOTION,
    0x5741f3: PICK_FROM_3,
    0x590b9b: "?SetDiaperStatus@ScriptSprite@@UAEXW4EDiaperStatus@@@Z", 0x590bf2: RAND2, 0x5c4c3f: IS_WORN,
    0x6abd80: "?RunUpdate@AlpoSprite@@UAEXXZ", 0x6abe3c: COMMENT_INDEX, 0x6abe51: COMMENT_INDEX,
    0x6abe5a: PUSH_GROUP, 0x6abeaa: "?RunClicksGrabbed@ToySprite@@UAEXPBD@Z",
    0x597608: IS_WORN, 0x59763c: IS_WORN, 0x597670: IS_WORN, 0x5976a4: IS_WORN, 0x5976d8: IS_WORN,
    0x597702: SET_BALL_COLOR, 0x597723: SET_BALL_COLOR, 0x597744: SET_BALL_COLOR, 0x5977c9: IS_WORN,
    0x59783e: REMOVE_ITEM, 0x5978d7: DLL_NEW, 0x597b57: PUT_ON_NEAREST,
    0x5c39cd: "?GetAlpo@ShellRequest@@QBEPAVAlpoSprite@@XZ", 0x5c39e3: GOAL,
    0x52bbe2: "?NewState@BabySprite@@QAEXW4BabyState@@@Z", 0x5c4b1e: IS_WORN,
    0x5c42ac: REMOVE_ALL, 0x5c42b5: RAND2, 0x5c4343: RAND2, 0x6103dc: REMOVE_ALL,
    0x610314: "?SafeStringCopy@@YAXPADPBDI@Z", 0x61033c: DSPRINTF,
    0x5e8a1b: "?SaveClothingSpec@Clothing@@QBEXAAV?$pfarray@VClothingSpec@@$0BF@@@@Z",
    0x4f23d4: LOAD_SOUND_LIST, 0x4f27aa: LOAD_FILE, 0x4f25fa: DSPRINTF,
}
# Calls to routines that the executable does not export: the routine that puts one garment of a new baby's outfit
# on, which PetModule::CreateBaby calls at six places, and the smart pointer's assignment that keeps the baby in
# AlpoSprite::s_UserStop.
OUTFIT_GARMENT = 0x60e24c
LOCAL_CALLS = {0x61077b: OUTFIT_GARMENT, 0x6109d8: OUTFIT_GARMENT, 0x610b47: OUTFIT_GARMENT, 0x610cb6: OUTFIT_GARMENT,
               0x610e25: OUTFIT_GARMENT, 0x610f94: OUTFIT_GARMENT, 0x586d12: 0x611ef0}
# Calls to the executable's thunks of imported routines: the kind's name comparison, the names' copies, the cleared
# records, the dynamic casts, the list entry's length and the thrown errors.
THUNK_CALLS = {
    0x43bd0b: "strcmp", 0x698e7a: "strcpy", 0x441e27: "memset", 0x441e3d: "memset", 0x441edf: "memset",
    0x441ef5: "memset", 0x699548: "strcpy", 0x699593: "strcpy", 0x6995dd: "strcpy", 0x586cde: "__RTDynamicCast",
    0x586d3d: "memset", 0x586d53: "memset", 0x586df5: "strcpy", 0x586e2e: "strcpy", 0x442028: "memset",
    0x44203e: "memset", 0x59882d: "__RTDynamicCast", 0x59894a: "__RTDynamicCast", 0x58f7df: "strcpy",
    0x58f80a: "strcpy", 0x5977ec: "memset", 0x597802: "memset", 0x5978e0: "__RTDynamicCast", 0x5c439b: "strcpy",
    0x5c43c4: "strcpy", 0x5e8ab9: "strlen", 0x61035c: "_CxxThrowException", 0x4f27fb: "_CxxThrowException",
}
# Calls through import slots, by call instruction.
IMPORT_CALLS = {
    0x698ea0: "sprintf", 0x67921f: "LoadStringA", 0x67924a: "sprintf", 0x679317: "sprintf", 0x67a6a8: "LoadStringA",
    0x67a6d3: "sprintf", 0x6793e4: "sprintf", 0x67a7a0: "sprintf", 0x44239f: "memmove", 0x442650: "memmove",
    0x58b897: "rand",
    0x5742f5: "rand", 0x574879: "rand", 0x590bbe: "time", 0x572ab7: "rand", 0x572b04: "rand", 0x5c4a8e: "rand",
    0x5c4abf: "rand", 0x5978a9: "sprintf", 0x5e8a2e: WRITE, 0x5e8a4c: WRITE, 0x5e8a6a: WRITE, 0x5e8aa4: WRITE,
    0x5e8acd: WRITE, 0x5e8ae0: WRITE, 0x6013e7: WRITE, 0x6013fc: WRITE, 0x601410: WRITE, 0x6017c2: WRITE,
    0x6017f8: WRITE, 0x60180a: WRITE, 0x602a42: READ, 0x602a7b: READ, 0x602a8c: READ,
}
TOYZ = "\\Art\\Sprites\\Toyz\\"
WHITE_DIAPER = "White Diaper"
# The strings that a push, a mov of an immediate into a register or a local, at these addresses names.
LITERALS = {
    0x698e82: ".clz", 0x698e8f: TOYZ, 0x698e94: r"%s%s\%s%s", 0x679239: TOYZ, 0x67923e: r"%s%s\%s.flm",
    0x679306: TOYZ, 0x67930b: r"%s%s\%s_Away.flm", 0x67a6c2: TOYZ, 0x67a6c7: r"%s%s\%s_Away.flm",
    0x69a054: "Clothes", 0x6793d3: TOYZ, 0x6793d8: r"%s%s\Sounds_%s.txt", 0x67a78f: TOYZ,
    0x67a794: r"%s%s\Sounds_%s.txt", 0x698f57: "Clothes Closet", 0x586af6: "Clothes Closet",
    0x586de4: WHITE_DIAPER, 0x58f7ce: WHITE_DIAPER, 0x59774b: WHITE_DIAPER, 0x5c4389: WHITE_DIAPER,
    0x59788f: ".clo", 0x597898: "\\Resource\\Clothes\\", 0x59789d: "%s%s%s", 0x6102e0: "baby.dat",
    0x61030a: "baby.dat", 0x61030f: "<<NULL>>", 0x610337: "%s(%d) : Petz Exception %d thrown", 0x601802: "pfmagic1",
    0x4f2798: "rt", 0x4f27c2: 'Unable to load sound list "%s"', 0x4f25f5: 'XSound class failed to init because: "%s"',
    0x699bd6: "DroppedA", 0x699bef: "DroppedA", 0x699c1d: "RestingA", 0x699c36: "RestingA",
    0x6abecd: "RestingDirty", 0x6abed6: "RestingA", 0x6abeec: "DroppedDirty", 0x6abef5: "DroppedA",
    0x6abe19: "GrabbedDirty", 0x6abe22: "GrabbedA", 0x6abe93: "GrabbedDirty", 0x6abe9c: "GrabbedA",
}
# The empty diaper and socks names: these pushes name strings in the part of .data that the file does not store.
EMPTY_TEXTS = (0x699536, 0x586e1d, 0x58f7f9, 0x5c43b2)
# The type descriptors that the cited dynamic casts push, the target class first: an Area from a Host in RunClicks,
# a ToySprite from the loaded module's XDownload in CreateClothingTakenOffBaby and ForceFlatClothingOn, and an
# AlpoSprite from a Host in CreateClothingTakenOffBaby.
TYPE_NAMES = {0x586ccb: ".?AVArea@@", 0x586cd0: ".?AVHost@@", 0x598810: ".?AVToySprite@@", 0x598815: ".?AVXDownload@@",
              0x59893a: ".?AVAlpoSprite@@", 0x59893f: ".?AVHost@@", 0x5978c0: ".?AVToySprite@@",
              0x5978c5: ".?AVXDownload@@"}
# The globals that the cited instructions name, with the offset they add. A smart pointer keeps its sprite at 0xc.
GLOBALS = {0x698f5c: (OBERON, 0), 0x586afb: (OBERON, 0), 0x6990bf: (CASE, 0xc), 0x586a16: (USER_GRAB, 0xc),
           0x586a2e: (USER_STOP, 0xc), 0x586d0d: (USER_STOP, 0), 0x6996f7: (BANNER, 0), 0x699716: (BANNER_EVENT, 0),
           0x61031c: (ERROR, 0), 0x586f90: (CURSOR, 0)}
# ClothingInfo::s_ClothType names the kinds 1 to 20, and its entry 0 is empty.
KINDS = ("Diaper", "Coveralls", "Jumper", "Onesie", "Pants", "Shirt", "Socks", "Hat", "Hat2", "NoseThing", "NoseThing2",
         "Glasses", "EarringL", "EarringR", "EarringL2", "EarringR2", "Tail", "Bubble1", "Bubble2", "Bubble3")
# Plans 30 and 28 compare the step with 16, send a larger step to their shared tail and otherwise jump through a
# table of cases that an index table picks for each step: the compare, the index read, the jump and the two tables.
STEP_SWITCHES = {30: (0x5740df, 0x5740f4, 0x5740fa, 0x5749d5, 0x5749b1),
                 28: (0x5728e7, 0x5728fc, 0x572902, 0x57322a, 0x573202)}
STEP_CASES = {
    30: {0: 0x574101, 1: 0x574248, 2: 0x57429a, 4: 0x57435c, 8: 0x57453b, 12: 0x574629, 14: 0x574870, 16: 0x5748bf},
    28: {0: 0x572909, 4: 0x5729c1, 5: 0x572a83, 6: 0x572ab7, 8: 0x572d00, 9: 0x572d3e, 12: 0x572f3c, 13: 0x5730c8,
         16: 0x573111},
}
SHARED_TAILS = {30: 0x574927, 28: 0x573178}
CLOSET_CODE = (
    # Mirror::Init sets the mirror's adjective 2, its toy type, to 26 through slot +0x23c.
    (0x1256, "6a1a6a028bceff903c020000"),
    # The diaper genie asks slot +0x348 whether a sprite is a diaper and then reads its dirty flag.
    (0x171e, "ff924803000084c0742785f674088d8650ffffffeb0233c08a88d8450000"),
    # RealInitArea adds the changing table's ledge, (0, 0, 265, 235) with the flags (0, 1, 0), to the list at 0x790 with
    # the sit point (80, 187), the turn 60, action 431 and goal 3.
    (0x26f4, "8d4e2033c053c6442424018919894104b809010000894108b8eb00000089410c8d4e30e844130000885e3cc6463d01885e3e"
             "c70650660010eb0233f681c790070000c7442420ffffffff8bcfe86b13000089308b176a408b02c7400c5000000083c00cc7"
             "4004bb0000008b078b08c741143c0000008b178b02c74018af0100008b0f8b11c7421c03000000"),
)

# The changing table's page groups (tools/babyz/entry_animation.py TABLE_GROUPS): the states each plays between and
# its frame count. Action 582 has three scripts, and 581 and 583 are the transitions between states 27 and 58.
TABLE_FRAMES = {"table-drop-": (6, 27, 17), "table-stretch-": (27, 27, 19), "table-428-": (27, 27, 17),
                "table-441-": (27, 27, 17), "table-27-58-": (27, 58, 6), "table-582-0-": (58, 58, 10),
                "table-582-1-": (58, 58, 15), "table-582-2-": (58, 58, 12), "table-58-27-": (58, 27, 7),
                "table-lift-": (27, 6, 21)}
TABLE_TRANSITIONS = {(27, 58): 581, (58, 27): 583}
# The crib's groups that play actions 356 and 429, which a pose view holding both keeps for the changing table.
CRIB_PLAYS = {"crib-stretch-tummy-": "table-stretch-", "crib-lift-tummy-": "table-lift-"}

COPYRIGHT = "(c) 1999 PF.Magic, Inc."
MODULE_STRINGS = [5, 1000, 1001, 1002]
MODULE_EXPORTS = ["GetDLLVersion", "GetFilmstrip", "GetLoadInfo", "GetSprite"]
MODULE_RESOURCES = {"6", "10", "CLZ", "FLH", "FLM", "TXT"}
FLAT, ADDED = "[Flat Clothing]", "[Add Clothing]"
# The installed modules by section and kind.
SECTIONS = {(FLAT, "Diaper"): 8, (FLAT, "Coveralls"): 5, (FLAT, "Jumper"): 18, (FLAT, "Onesie"): 7,
            (FLAT, "Pants"): 12, (FLAT, "Shirt"): 21, (FLAT, "Socks"): 13, (ADDED, "Hat"): 24,
            (ADDED, "NoseThing"): 1, (ADDED, "Glasses"): 4, (ADDED, "Tail"): 7, (ADDED, "Bubble1"): 1,
            (ADDED, "Bubble2"): 1, (ADDED, "Bubble3"): 1}
# The sprite class whose constructor a module imports: the diapers', the other flat garments' and the added ones'.
DIAPER_CLASS, FLAT_CLASS, MORE_CLASS = ("??0Sprite_Clot_Diaper@@QAE@XZ", "??0Sprite_Clot_Flat@@QAE@XZ",
                                        "??0Sprite_Clot_More@@QAE@XZ")
FIRST_ID, LAST_ID, MISSING_ID = 15000, 15123, 15041
# The catalogue flags: 0x3 with the bit of the clothes, bottom, socks, diaper or misc closet, and 0x3 alone.
FLAGS = {0x2003: 27, 0x100003: 36, 0x200003: 13, 0x800003: 8, 0x400003: 33, 0x3: 6}
# The six garments in no closet: the bubble hats and the bubble suit's three pants.
BUBBLE_GARMENTS = {"Bubble Hat 1": "Hat", "Bubble Hat 2": "Hat", "Bubble Hat 3": "Hat",
                   "Left Bubble Hip Pants": "Bubble1", "Bubble Pants Center": "Bubble2",
                   "Right Bubble Hip Pants": "Bubble3"}
# The White Diaper's ball rows: ball, colour, outline colour, fuzz, outline type, size difference, palette group and
# texture.
WHITE_DIAPER_ROWS = [[ball, 15, 53, 0, -1, 1, 0, -1] for ball in (66, 67, 70)]
SUNGLASSES, RED_SUNGLASSES = ("Black Sunglasses", "Red Sunglasses"), "Red Sunglasses"
# The pet scale, the ball scale and the base ball size of both sunglasses.
SUNGLASSES_SCALES = [100, 87, 8]
RED_SUNGLASSES_TEXTS = {"BEVENT_CLOT_GLASSESSUN_RED", "SOUNDS_CLOT_GLASSESSUN_BLACK"}
MISSING_LIST = "SOUNDS_CLOT_GLASSESSUN_RED"
MODEL = {("LNZ", "CLOTHES"), ("SCP", "CLOTHES")}
# The folders whose modules the scan for the missing sound list reads besides the executable: the resource and sound
# libraries and the clothing, toy, toy chest and room modules.
MODULE_FOLDERS = (("Resource", "*.dll"), ("Resource/Clothes", "*.clo"), ("Resource/Toyz", "*.toy"),
                  ("Resource/ToyChestz", "*.chest"), ("Resource/Area", "*.env"))

OUTFIT_SECTIONS = ("BoyClothing", "GirlClothing")
WEIGHTS = [("NoOutfit", 30), ("FullOutfit", 35), ("MixAndMatchOutfit", 35)]
FULL_OUTFITS, OUTFIT_SIZES = 58, {2, 3}
MIX_COMMENT = "# for mix and match, the number is the percent chance to get one of the items that follows."
# Each mix and match list: its name, its percent chance and its number of items.
MIX_AND_MATCH = {
    "BoyClothing": [("Socks", 25, 12), ("Hats", 0, 1), ("Overalls", 25, 17), ("Sweaters", 25, 16), ("Pants", 25, 18)],
    "GirlClothing": [("Socks", 25, 11), ("Hats", 10, 2), ("Overalls", 25, 15), ("Sweaters", 25, 15),
                     ("Pants", 25, 16)],
}
OVERALL_KINDS, PANTS_DIAPERS = {"Coveralls", "Jumper", "Onesie"}, 6
MAPPED, NAMED = 123, 77
UNINSTALLED = ("Clot_HeadBand_Bunny.clz", r"\Resource\Clothes\Bunny Headband.clo")
UNMAPPED = "Red Jumper"


def rand2(low: int, high: int) -> Expression:
    return Expression("rand2", (low, high))


LEFT, RIGHT = rand2(-15, -10), rand2(10, 15)


def turn(action: int, side: Expression) -> list[tuple]:
    """Fudger 3 to one side, fudgers 4 and 5 for the head, then one or two plays of the action."""
    return [("setFudgerTarget2", 3, side), ("setFudgerTarget2", 4, rand2(-25, -18)),
            ("setFudgerTarget2", 5, rand2(-5, -5)), ("playAction2", action, rand2(1, 2))]


def both_sides(action: int, last: int) -> list[tuple]:
    """A script of action 479 that repeats the action to the left and to the right once or twice."""
    return [("startPos",), ("lookAtLocationEyes2", 400, 10000), ("startBlockLoop1", rand2(1, 2)),
            *turn(action, LEFT), *turn(action, RIGHT), ("endBlock0",), ("lookAtUser0",), ("playAction2", last, 1),
            ("endPos",)]


def back_and_forth(action: int) -> list[tuple]:
    """A script of action 479 that plays action 1 to the left and then repeats the action to the right and back."""
    return [("startPos",), ("lookAtLocationEyes2", 400, 10000), *turn(1, LEFT), ("startBlockLoop1", rand2(1, 2)),
            *turn(action, RIGHT), *turn(action, LEFT), ("endBlock0",), ("lookAtUser0",), ("playAction2", 1, 1),
            ("endPos",)]


def at_mirror(action: int) -> list[tuple]:
    """A script of action 480: cue 4 before each play of action 1 and of the repeated action."""
    return [("startPos",), ("cueCode1", 4), ("playAction2", 1, 1), ("startBlockLoop1", rand2(1, 2)), ("cueCode1", 4),
            ("playAction2", action, rand2(1, 2)), ("cueCode1", 4), ("playAction2", action, rand2(1, 2)),
            ("endBlock0",), ("lookAtUser0",), ("playAction2", 1, 1), ("endPos",)]


# The actions of the baby script: start state, end state and their scripts.
ACTIONS = {
    479: (0, 0, [both_sides(285, 2), both_sides(525, 2), both_sides(525, 2), both_sides(1, 1), back_and_forth(417),
                 back_and_forth(413)]),
    480: (0, 0, [at_mirror(1), at_mirror(417), at_mirror(413)]),
    431: (6, 27, [[("startPos",), ("sequence2", 2301, 2304), ("cueCode1", 24), ("sequence2", 2305, 2309),
                   ("startBlockChance1", 50), ("soundPlay4", 2445, 2446, 2447, 2448), ("endBlock0",),
                   ("startBlockElse0",), ("soundPlay3", 2449, 2450, 2451), ("endBlock0",), ("sequence2", 2310, 2313),
                   ("cueCode1", 24), ("sequence2", 2314, 2317), ("endPos",)]]),
    441: (27, 27, [[("startPos",), ("sequence2", 86, 92), ("cueCode1", 24), ("sequence2", 93, 102), ("endPos",)]]),
}


def description(data: bytes) -> list[str]:
    """A clothing description's lines without their comments and without blank lines."""
    lines = (line.split(";")[0].strip() for line in data.decode("cp1252").splitlines())
    return [line for line in lines if line]


def blocks(lines: list[str]) -> list[list[str]]:
    """The blocks after a description's section and kind that a line `end` closes: the textures, then the ball rows
    of flat clothing or the scales and added balls of added clothing, then the paint balls."""
    found, current = [], []
    for line in lines[2:]:
        if line == "end":
            found.append(current)
            current = []
        else:
            current.append(line)
    return found


def read_garment(path: Path) -> dict:
    """A clothing module's strings, resource names by kind, description lines, exports, imports and catalogue."""
    module = PeFile(path)
    texts, named = {}, {}
    for resource in module.resources:
        named.setdefault(resource.kind, set()).add(resource.name)
        if resource.kind == "6" and resource.name.isdigit():
            entries, _note = strings.decode_block(module.get("6", resource.name))
            first = (int(resource.name) - 1) * 16
            texts.update({first + index: entry for index, entry in enumerate(entries) if entry})
    pe = pefile.PE(str(path), fast_load=True)
    pe.parse_data_directories(directories=[pefile.DIRECTORY_ENTRY["IMAGE_DIRECTORY_ENTRY_EXPORT"],
                                           pefile.DIRECTORY_ENTRY["IMAGE_DIRECTORY_ENTRY_IMPORT"]])
    return {"strings": texts, "resources": named, "lines": description(module.get("CLZ", texts[1002].upper())),
            "exports": sorted(symbol.name.decode() for symbol in pe.DIRECTORY_ENTRY_EXPORT.symbols if symbol.name),
            "imports": {item.name.decode() for entry in pe.DIRECTORY_ENTRY_IMPORT for item in entry.imports
                        if item.name},
            "catalogue": catalogue(module)}


def outfit_sections(text: str) -> dict[str, str]:
    """The bodies of baby.dat's sections by name."""
    parts = re.split(r"^\[([^\]]+)\]\s*$", text, flags=re.M)
    return dict(zip(parts[1::2], parts[2::2]))


def items(listing: str) -> list[str]:
    return [item.strip() for item in listing.split(",") if item.strip()]


@unittest.skipUnless(os.environ.get("BABYZ_GAME_DIR"), "Set BABYZ_GAME_DIR to compare with a Babyz installation")
class InstalledClothingTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.exe = pefile.PE(str(GAME / EXE))
        cls.base = cls.exe.OPTIONAL_HEADER.ImageBase
        cls.exports = {symbol.name.decode(): cls.base + symbol.address
                       for symbol in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols if symbol.name}
        cls.imports = {item.address: item.name.decode() for entry in cls.exe.DIRECTORY_ENTRY_IMPORT
                       for item in entry.imports if item.name}

    def code(self, address: int, size: int = 16) -> bytes:
        return self.exe.get_data(address - self.base, size)

    def data_string(self, address: int) -> str:
        data = self.exe.get_data(address - self.base, 260)
        return data[:data.index(b"\0")].decode("cp1252")

    def operand(self, address: int) -> int:
        """The address that the instruction at the address names: the immediate of a push, of a mov into a register
        or of a mov into a local, or an absolute memory operand."""
        code = self.code(address, 7)
        if code[0] in (0x68, 0xa0, 0xa1) or 0xb8 <= code[0] <= 0xbf:
            at = 1
        elif code[:2] == b"\xc7\x45":
            at = 3
        else:
            self.assertEqual(code[1] & 0xc7, 0x05, f"{address:#x}")
            at = 2
        return struct.unpack_from("<I", code, at)[0]

    def called(self, address: int) -> int:
        code = self.code(address, 5)
        self.assertEqual(code[0], 0xe8, f"{address:#x}")
        return address + 5 + struct.unpack_from("<i", code, 1)[0]

    def thunk(self, address: int) -> str:
        """The imported routine that the jump through an import slot at the address reaches."""
        code = self.code(address, 6)
        self.assertEqual(code[:2].hex(), "ff25", f"{address:#x}")
        return self.imports[struct.unpack_from("<I", code, 2)[0]]

    def test_reference_builds(self):
        for name, digest in FINGERPRINTS.items():
            self.assertEqual(sha256((GAME / name).read_bytes()).hexdigest(), digest, name)

    def test_exports_and_tables_name_the_cited_routines(self):
        self.assertEqual({name: self.exports[name] for name in EXPORTS}, EXPORTS)
        for table, slots in VTABLES.items():
            for offset, name in slots.items():
                target, = struct.unpack("<I", self.code(self.exports[table] + offset, 4))
                self.assertEqual(target, self.exports[name], f"{table}+{offset:#x}")
        for offset in PURE_SLOTS:
            self.assertEqual(struct.unpack("<I", self.code(self.exports[CLOTHING_INFO] + offset, 4))[0], PURECALL)
        self.assertEqual(self.thunk(PURECALL), "_purecall")

    def test_original_code_behind_the_pages(self):
        for address, expected in CODE:
            self.assertEqual(self.code(address, len(expected) // 2).hex(), expected, f"{address:#x}")
        for address, name in CALLS.items():
            self.assertEqual(self.called(address), self.exports[name], f"{address:#x}")
        for address, routine in LOCAL_CALLS.items():
            self.assertEqual(self.called(address), routine, f"{address:#x}")
        for address, name in THUNK_CALLS.items():
            self.assertEqual(self.thunk(self.called(address)), name, f"{address:#x}")
        for address, name in IMPORT_CALLS.items():
            code = self.code(address, 6)
            self.assertEqual(code[:2].hex(), "ff15", f"{address:#x}")
            self.assertEqual(self.imports[struct.unpack_from("<I", code, 2)[0]], name, f"{address:#x}")
        self.assertEqual({address: self.data_string(self.operand(address)) for address in LITERALS}, LITERALS)
        data = next(section for section in self.exe.sections if section.Name.rstrip(b"\0") == b".data")
        for address in EMPTY_TEXTS:
            self.assertEqual(self.code(address, 1), b"\x68", f"{address:#x}")
            self.assertGreaterEqual(self.operand(address) - self.base, data.VirtualAddress + data.SizeOfRawData)
            self.assertLess(self.operand(address) - self.base, data.VirtualAddress + data.Misc_VirtualSize)
        self.assertEqual({address: self.data_string(self.operand(address) + 8) for address in TYPE_NAMES},
                         TYPE_NAMES)
        for address, (name, offset) in GLOBALS.items():
            self.assertEqual(self.operand(address), self.exports[name] + offset, f"{address:#x}")

    def test_kind_and_step_tables(self):
        entries = struct.unpack(f"<{len(KINDS) + 1}I", self.code(self.exports[CLOTH_TYPES], 4 * (len(KINDS) + 1)))
        self.assertEqual(entries[0], 0)
        self.assertEqual([self.data_string(entry) for entry in entries[1:]], list(KINDS))
        for plan, (compare, read, jump, index, cases) in STEP_SWITCHES.items():
            with self.subTest(plan=plan):
                bound, branch = self.code(compare, 7), self.code(compare + 7, 6)
                self.assertEqual((bound[:2].hex(), bound[6], branch[:2].hex()), ("83bd", 16, "0f87"))
                self.assertEqual(compare + 13 + struct.unpack_from("<i", branch, 2)[0], SHARED_TAILS[plan])
                self.assertEqual((self.code(read, 2).hex(), self.code(jump, 3).hex()), ("8a90", "ff2495"))
                self.assertEqual((struct.unpack("<I", self.code(read + 2, 4))[0],
                                  struct.unpack("<I", self.code(jump + 3, 4))[0]), (index, cases))
                picked = self.code(index, 17)
                targets = [struct.unpack("<I", self.code(cases + 4 * case, 4))[0] for case in picked]
                self.assertEqual(targets, [STEP_CASES[plan].get(step, SHARED_TAILS[plan]) for step in range(17)])

    def test_saved_clothing_adjustments_scale_then_shift_the_attached_balls(self):
        # StreamInCache for both forms. LoadLinezFile calls ReallyLoadLinezFile, which passes
        # the saved stream at +0xad4 to SetupCache and looks for the tag StreamOut writes.
        for at, callee in ((0x5e84c6, 0x4b9fb3), (0x5e84d8, 0x4b9fb3), (0x5e903f, 0x4bbee5), (0x5e9097, 0x4bbee5),
                           (0x4bbf0d, 0x4bc096), (0x4bc364, 0x4603b6), (0x4c0587, 0x45f76a), (0x4c05c2, 0x442a70),
                           (0x442c0a, 0x43bce0), (0x4bbe78, 0x442dce), (0x4c2797, 0x442f04)):
            self.assertEqual(self.called(at), callee, hex(at))
        for at in (0x4c0579, 0x442ddf):
            self.assertEqual(self.data_string(self.operand(at)), "[Adjust Clothing]")
        self.assertEqual(self.code(0x4bc300, 6).hex(), "8b88d40a0000")
        self.assertEqual(self.code(0x4c05f8, 6).hex(), "8988c03e0000")
        # AddClothingInfo::DoPutOn -> AddXtraBallz -> FixupAddBalls. Kind * 24 indexes the
        # adjustment at +0x3ec0. Its double at +16 multiplies the fit before either scale.
        self.assertEqual(self.called(0x440034), 0x4c0aa3)
        self.assertEqual(self.called(0x4c0bb1), 0x4c063b)
        self.assertEqual(self.code(0x4c075a, 3).hex(), "6bc918")
        self.assertEqual(self.code(0x4c0766, 10).hex(), "dd45e0dc4c0810dd5de0")
        self.assertEqual(self.code(0x4c0770, 18).hex(), "dd45e8dc4de0dd5de8dd45f4dc4de0dd5df4")
        # Each coordinate uses the point scale. X and Y call the rounding helper and Z
        # rounds inline. Add the three integers at +4 only after those conversions.
        for at in (0x4c0835, 0x4c0856, 0x4c0878):
            self.assertEqual(self.code(at, 3).hex(), "dc4de8", hex(at))
        for at in (0x4c0843, 0x4c0864):
            self.assertEqual(self.called(at), 0x492cb0, hex(at))
        self.assertEqual(self.code(0x4c0971, 4).hex(), "8d541104")
        for at, expected in ((0x4c0996, "030a"), (0x4c09a6, "035004"), (0x4c09b8, "034108")):
            self.assertEqual(self.code(at, len(expected) // 2).hex(), expected, hex(at))
        # The diameter at +0x27698 uses the ball scale and receives no translation.
        self.assertEqual(self.code(0x4c09cd, 10).hex(), "db840198760200dc4df4")

    def test_wardrobe_transfers_identify_clothing_by_its_module_and_description(self):
        # ForceFlatClothingOn constructs the module path, InitClot the description from its art name twice.
        def strings(*addresses):
            return [self.data_string(self.operand(at)) for at in addresses]

        self.assertEqual(strings(0x59788f, 0x597898, 0x59789d), [".clo", "\\Resource\\Clothes\\", "%s%s%s"])
        self.assertEqual(strings(0x698e82, 0x698e8f, 0x698e94), [".clz", "\\Art\\Sprites\\Toyz\\", "%s%s\\%s%s"])
        # Clear fills both paths with zero. LoadClothingSpec reads the module at 4 and the description at 68.
        self.assertEqual(self.code(0x42a30a, 10), bytes.fromhex("c700000000006a406a00"))
        self.assertEqual(self.code(0x42a323, 7), bytes.fromhex("68800000006a00"))
        self.assertEqual(self.code(0x4415d2, 3), bytes.fromhex("83c004"))
        self.assertEqual(self.code(0x4415ff, 3), bytes.fromhex("83c044"))
        self.assertEqual(self.called(0x441603), 0x43cd2b)
        # The array loader reports a failed garment and returns to the slot increment.
        self.assertEqual(self.called(0x4417c4), 0x4415bb)
        self.assertEqual(self.called(0x4417e8), 0x443330)
        self.assertEqual(self.code(0x4417f4, 5), bytes.fromhex("e97cffffff"))  # jmp 0x441775

    def test_the_bath_suit_is_saved_as_garments_and_removed_on_load_and_room_arrival(self):
        table = self.exports["??_7BabySprite@@6BXSound@@@"]
        for slot, target in ((0x538, 0x58261f), (0x908, 0x58bd2d), (0x930, 0x5910ba), (0xa14, 0x5975d7),
                             (0x3cc, 0x58e81e), (0xa18, 0x59784c), (0x164, 0x590b8b)):
            self.assertEqual(struct.unpack("<I", self.code(table + slot, 4))[0], target, hex(slot))
        # CreateBubbleSuit calls PutOnNearestEmptySlot for each named garment. The ordinary
        # SaveAnAdoptedPet path streams the same LnzInfo and all 21 slots.
        paths = [self.data_string(self.operand(at)) for at in (0x5cb4f6, 0x5cb568, 0x5cb5d1)]
        self.assertEqual(paths, [r"\Resource\Clothes\Left Bubble Hip Pants.clo", r"\Resource\Clothes\Bubble Pants Center.clo",
                                 r"\Resource\Clothes\Right Bubble Hip Pants.clo"])
        for at, callee in ((0x5cb77f, 0x441ca8), (0x5ff6a4, 0x5fd8a2), (0x60138e, 0x5e89b9), (0x5e8a1b, 0x441a26),
                           (0x58be03, 0x5e90bf), (0x59783e, 0x441ff1)):
            self.assertEqual(self.called(at), callee, hex(at))
        # Both CheckForAdoptedBabyz sites pass true in the fifth argument. InitBabySprite loads
        # the clothing, then tests that argument before calling ForceADiaperOnIfNeeded.
        for at, expected in ((0x5ff638, "ff9230090000"), (0x60ec10, "6a01"), (0x60ec3b, "ff9238050000"),
                             (0x60f68d, "6a01"), (0x60f6be, "ff9038050000"), (0x583f59, "ff9208090000"),
                             (0x585d01, "8b451825ff00000085c07414"), (0x585d1b, "ff92140a0000"),
                             # Arrival calls the same routine before GoAway(false). The new diaper
                             # requests status zero. The three removal passes visit kinds 18 through 20.
                             (0x58e942, "ff90140a0000"), (0x58e970, "6a00"), (0x58e97e, "ff92d0030000"),
                             (0x597749, "6a01"), (0x59775e, "ff92180a0000"), (0x597b69, "6a00"),
                             (0x597b79, "ff9064010000"), (0x597786, "c745f812000000"),
                             (0x597795, "c745f813000000"), (0x59779e, "c745f814000000")):
            self.assertEqual(self.code(at, len(expected) // 2).hex(), expected, hex(at))

    def test_the_reaction_calls_get_a_laugh(self):
        # BabySprite's slot +0x5d8 is GetALaugh, which has no exported name.
        table = self.exports["??_7BabySprite@@6BXSound@@@"]
        self.assertEqual(struct.unpack("<I", self.code(table + 0x5d8, 4))[0], 0x435884)

    def test_the_program_has_no_red_sunglasses_sound_list(self):
        self.assertNotIn(MISSING_LIST, {resource.name.upper() for resource in PeFile(GAME / EXE).resources})
        self.assertFalse((GAME / "Art").exists())


@unittest.skipUnless(os.environ.get("BABYZ_GAME_DIR"), "Set BABYZ_GAME_DIR to rebuilt Babyz files or an installation.")
class RebuiltClothingTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.garments = {path.stem: read_garment(path) for path in sorted((GAME / CLOTHES).glob("*.clo"))}
        cls.master = ScpFile(PeFile(GAME / LIBRARY).get("SCP", "BABY"), command_table(script_source(GAME)))

    def kind(self, name: str, mapping: dict[str, str]) -> str:
        """The kind of the garment that baby.dat's map gives for a description name."""
        return self.garments[PureWindowsPath(mapping[name]).stem]["lines"][1]

    def test_wardrobe_catalog_matches_the_garment_kinds_and_art(self):
        expected = {name: {"kind": KINDS.index(item["lines"][1]) + 1, "art": item["strings"][1002]}
                    for name, item in self.garments.items()}
        self.assertEqual(wardrobe_catalog(GAME, read_garments(GAME)), expected)

    def test_the_misc_closet_offers_all_accessories_across_its_seven_positions(self):
        items = sorted(((data["catalogue"][0]["id"], name) for name, data in self.garments.items()
                        if data["catalogue"][0]["flags"] == 0x400003), reverse=True)
        names = [name for _, name in items]
        garments = read_garments(GAME, names)
        self.assertEqual(Counter(g.kind for g in garments.values()), {8: 21, 10: 1, 12: 4, 17: 7})
        takes = {name: slug(name) for name, g in garments.items() if isinstance(g, AddedGarment)}
        slots = slot_rects({"left": 600, "top": 0}, CLOSETS["misc-closet"])
        # No saved shelf order. Use the actual AwayA filmstrips and check the hand target at every scroll position.
        with patch("tools.babyz.closet.closet_names", return_value=(False, [])):
            _, markup, limit = closet_items(GAME, ["#000000"] * 256, "misc-closet", slots, takes)
        self.assertEqual(limit, 7)
        targets = re.findall(r'data-slot="(\d+)" data-entry="(\d+)" data-takes="([^"]+)"', markup)
        self.assertCountEqual(targets, [(str(slot), str(first + slot), slug(name)) for first in range(0, 21, 3)
                                        for slot, name in enumerate(names[first:first + 15])])

    def test_clothing_modules(self):
        sections, classes, flags, ids, texts = Counter(), Counter(), Counter(), [], {}
        for stem, garment in self.garments.items():
            with self.subTest(module=stem):
                found = garment["strings"]
                self.assertEqual(sorted(found), MODULE_STRINGS)
                self.assertEqual((found[5], found[1000], found[1001]), (COPYRIGHT, stem, stem))
                art = found[1002].upper()
                named = garment["resources"]
                self.assertEqual(set(named), MODULE_RESOURCES)
                section, kind = garment["lines"][:2]
                self.assertEqual([line for line in garment["lines"] if line.startswith("[")], [section])
                sections[section, kind] += 1
                films = {art + "_AWAY"} | ({art} if section == FLAT else set())
                self.assertEqual((named["CLZ"], named["FLH"], named["FLM"]), ({art}, films, films))
                texts[stem] = named["TXT"]
                self.assertEqual(garment["exports"], MODULE_EXPORTS)
                built = garment["imports"] & {DIAPER_CLASS, FLAT_CLASS, MORE_CLASS}
                expected = DIAPER_CLASS if kind == "Diaper" else FLAT_CLASS if section == FLAT else MORE_CLASS
                self.assertEqual(built, {expected})
                classes[expected] += 1
                row, = garment["catalogue"]
                ids.append(row["id"])
                flags[row["flags"]] += 1
        self.assertEqual(dict(sections), SECTIONS)
        self.assertEqual(dict(classes), {DIAPER_CLASS: 8, FLAT_CLASS: 76, MORE_CLASS: 39})
        self.assertEqual(sorted(ids), [number for number in range(FIRST_ID, LAST_ID + 1) if number != MISSING_ID])
        self.assertEqual(dict(flags), FLAGS)
        self.assertEqual({stem for stem, garment in self.garments.items() if garment["catalogue"][0]["flags"] == 0x3},
                         set(BUBBLE_GARMENTS))
        self.assertEqual({stem: self.garments[stem]["lines"][1] for stem in BUBBLE_GARMENTS}, BUBBLE_GARMENTS)
        self.assertLessEqual({kind for _section, kind in SECTIONS}, set(KINDS))
        # The White Diaper's rows and its empty paint ball list, and both sunglasses' scales.
        rows = blocks(self.garments[WHITE_DIAPER]["lines"])
        self.assertEqual([[int(value) for value in line.split()] for line in rows[1]], WHITE_DIAPER_ROWS)
        self.assertEqual(rows[2], [])
        for stem in SUNGLASSES:
            self.assertEqual([int(value) for value in blocks(self.garments[stem]["lines"])[1][0].split()],
                             SUNGLASSES_SCALES, stem)
        # Each module keeps its banner text and sound list under its own art name, except the Red Sunglasses.
        own = {stem: {prefix + self.garments[stem]["strings"][1002].upper() for prefix in ("BEVENT_", "SOUNDS_")}
               for stem in texts}
        self.assertEqual({stem for stem in texts if texts[stem] != own[stem]}, {RED_SUNGLASSES})
        self.assertEqual(texts[RED_SUNGLASSES], RED_SUNGLASSES_TEXTS)
        paths = []
        for folder, pattern in MODULE_FOLDERS:
            paths += sorted((GAME / folder).glob(pattern))
        holders = [path.name for path in paths if any(resource.name.upper() == MISSING_LIST
                                                      for resource in PeFile(path).resources)]
        self.assertEqual(holders, [])
        self.assertLessEqual(MODEL, {(resource.kind, resource.name) for resource in PeFile(GAME / LIBRARY).resources})

    def test_clothes_closet_module(self):
        closet = pefile.PE(str(GAME / CLOSET), fast_load=True)
        for rva, expected in CLOSET_CODE:
            self.assertEqual(closet.get_data(rva, len(expected) // 2).hex(), expected, f"{rva:#x}")

    def test_changing_table_on_the_pages(self):
        # The ledge the prepared scene names: RealInitArea's stores of its right and bottom edges, its sit point, turn,
        # action and goal (CLOSET_CODE at RVA 0x26f4).
        (_, _, right, bottom), (x, y) = CHANGING_TABLE
        code = dict(CLOSET_CODE)[0x26f4]
        number = lambda value: struct.pack("<I", value).hex()
        for fragment in (f"b8{number(right)}894108", f"b8{number(bottom)}89410c",
                         f"c7400c{number(x)}83c00cc74004{number(y)}", f"c74114{number(TABLE_TURN)}",
                         f"c74018{number(TABLE_ACTION)}", f"c7421c{number(TABLE_GOAL)}"):
            self.assertIn(fragment, code)
        # Every group plays to its end, the table's actions name their groups, and a pose view with the crib's groups
        # plays actions 356 and 429 with those.
        master = self.master
        groups, actions = table_groups([("BABY", master)], master, {})
        self.assertEqual({prefix: (start, end, len(frames)) for prefix, start, end, frames in groups}, TABLE_FRAMES)
        self.assertEqual(actions, {"431": ["table-drop-"], "356": ["table-stretch-"], "428": ["table-428-"],
                                   "441": ["table-441-"], "582": ["table-582-0-", "table-582-1-", "table-582-2-"],
                                   "429": ["table-lift-"]})
        shared, actions = table_groups([("BABY", master)], master, dict.fromkeys(CRIB_PLAYS))
        self.assertEqual([prefix for prefix, *_ in shared], [prefix for prefix in TABLE_FRAMES
                                                              if prefix not in CRIB_PLAYS.values()])
        self.assertEqual((actions["356"], actions["429"]), (["crib-stretch-tummy-"], ["crib-lift-tummy-"]))
        for (start, end), action in TABLE_TRANSITIONS.items():
            self.assertEqual(transition_action(master, start, end), action)
        # Action 431 sends cue 24, the diaper sound, before its fifth and fourteenth frames and plays the scuffle's
        # sounds before its tenth.
        drop = next(frames for prefix, _, _, frames in groups if prefix == "table-drop-")
        self.assertEqual([index for index, (_, mask, _, _) in enumerate(drop) if mask], [4, 13])
        self.assertEqual([index for index, (_, _, scuffle, _) in enumerate(drop) if scuffle], [9])

    def test_reaction_and_changing_table_actions(self):
        for number, (start, end, scripts) in ACTIONS.items():
            with self.subTest(action=number):
                action = self.master.actions[number]
                self.assertEqual((action.start_state, action.end_state), (start, end))
                self.assertEqual([[(op.command, *op.arguments) for op in self.master.scripts[offset].instructions]
                                  for offset in action.scripts], scripts)

    def test_the_reaction_on_the_pages(self):
        # The pages play metascripts 479 and 480 as they are, and actions 525, 417 and 413 between the transitions that
        # BuildTransition finds for them.
        master = self.master
        sources = [("BABY", master)]
        scripts = metascripts(sources, CLOTHES_METASCRIPTS)
        plain = lambda value: [value.command, *value.arguments] if isinstance(value, Expression) else value
        self.assertEqual(scripts, {str(number): [[[command, *map(plain, arguments)] for command, *arguments in script
                                                  if command not in ("startPos", "endPos")]
                                                 for script in ACTIONS[number][2]] for number in CLOTHES_METASCRIPTS})
        self.assertEqual([(prefix, start, end, [frames[0][0], frames[-1][0]], len(frames))
                          for prefix, start, end, frames in chair_frames(sources, master, CLOTHES_GROUPS)],
                         [("clothes-3-52-", 3, 52, [5490, 5493], 4), ("clothes-525-", 52, 52, [5728, 5742], 15),
                          ("clothes-52-3-", 52, 3, [5723, 5727], 5), ("clothes-2-39-", 2, 39, [3357, 3368], 12),
                          ("clothes-417-", 39, 39, [3884, 3902], 19), ("clothes-39-2-", 39, 2, [3869, 3883], 15),
                          ("clothes-2-38-", 2, 38, [3369, 3376], 8), ("clothes-413-", 38, 38, [3930, 3944], 15),
                          ("clothes-38-2-", 38, 2, [3918, 3929], 12)])
        self.assertEqual([transition_action(master, start, end)
                          for _, action, start, end in CLOTHES_GROUPS if action is None],
                         [524, 526, 416, 419, 412, 415])

    def test_outfits(self):
        found = outfit_sections((GAME / OUTFITS).read_bytes().decode("cp1252"))
        mapping = {}
        for line in found["Clothing"].splitlines():
            if "=" in line:
                name, module = line.split("=", 1)
                mapping[name.strip()] = module.strip()
        self.assertEqual(len(mapping), MAPPED)
        named = set()
        for sex in OUTFIT_SECTIONS:
            with self.subTest(sex=sex):
                body = found[sex]
                weights = re.findall(r"^(NoOutfit|FullOutfit|MixAndMatchOutfit)=(\d+)", body, flags=re.M)
                self.assertEqual([(name, int(weight)) for name, weight in weights], WEIGHTS)
                full = body.split("FullOutfits=", 1)[1].split("# for mix", 1)[0]
                outfits = [items(group) for group in re.findall(r"\{\s*(Clot_[^{}]*)\}", full)]
                self.assertEqual((len(outfits), {len(outfit) for outfit in outfits}), (FULL_OUTFITS, OUTFIT_SIZES))
                self.assertIn(MIX_COMMENT, body)
                mixes = {name: (int(chance), items(listing)) for name, chance, listing
                         in re.findall(r"^MixAndMatch(\w+)=\s*(\d+)\s*\{([^}]*)\}", body, flags=re.M)}
                self.assertEqual([(name, chance, len(listing)) for name, (chance, listing) in mixes.items()],
                                 MIX_AND_MATCH[sex])
                self.assertEqual({self.kind(name, mapping) for name in mixes["Overalls"][1]}, OVERALL_KINDS)
                self.assertEqual([self.kind(name, mapping) for name in mixes["Pants"][1]].count("Diaper"),
                                 PANTS_DIAPERS)
                named |= {name for outfit in outfits for name in outfit}
                named |= {name for _chance, listing in mixes.values() for name in listing}
        self.assertEqual(len(named), NAMED)
        self.assertLessEqual(named, set(mapping))
        missing, path = UNINSTALLED
        self.assertEqual(mapping[missing], path)
        self.assertNotIn(missing, named)
        mapped = {PureWindowsPath(module).stem for module in mapping.values()}
        self.assertEqual((mapped - set(self.garments), set(self.garments) - mapped),
                         ({PureWindowsPath(path).stem}, {UNMAPPED}))


if __name__ == "__main__":
    unittest.main()
