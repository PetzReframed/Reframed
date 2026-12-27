"""Compare media with the original program and the record player with either installation or rebuilt resources
(babyz/voice-recognition.md, babyz/photos-and-baby-book.md, babyz/songs.md, babyz/doll-models.md)."""

from hashlib import sha256
import os
from pathlib import Path, PureWindowsPath
import re
import struct
import unittest

import pefile

from server.petz.assets import AssetError, PeFile, animation_directory, animation_frames, lnz_sections, numbers
from server.petz.ballz_version_conversion import ballz_version15
from server.petz.scp import ScpFile, command_table
from server.petz.textures import indexed_bitmap
from tools.babyz.house_browser import BAR_FILMSTRIP
from tools.babyz.kitchen_fridge import frames_of
from tools.babyz.room_inventory import catalogue, sound_paths
from tools.babyz.voice_words import CONCEPT_NAMES, HAS_LIST, TOY_FOLDERS, voice_words
from tools.petz.assets.kinds import dialogs, menus, strings
from tools.petz.assets.tables import SCRIPT_COMMANDS, TEXTURE_REMAP, script_commands_bytes, texture_remap_bytes

GAME = Path(os.environ.get("BABYZ_GAME_DIR", ""))
EXE = "Babyz.exe"
LIBRARY = "Resource/BabyzRez.dll"
RECORD, PLAYER = "Resource/Toyz/Record.toy", "Resource/Toyz/Record Player.toy"
README = "Readme.txt"
FINGERPRINTS = {
    EXE: "0635926f62be3d7acb9294ff681b71c6f7e9a1d3a5a0b3c288845b564a8e8690",
    LIBRARY: "740a2c74188de9b049de73fd963e1891da1fe0ff6a85e82cfa0c7e671feba54a",
    "Smapi.dll": "61e6e93809282c0b743ac19e1d05fd7661079390c209ab89faf5662c7d30e1d2",
    "UVocab.dll": "2a9511386c02e20bef6ae3aa8ce3b00ac574a9db20f640c8ff3960008e2f230d",
    "vtcommon.dll": "dd74c7e4970d2e87a2a9f5b446f465f0baf3feb442bc867bf4598ab28cefa30c",
    "auddsx2.dll": "9caaad1d0f9568e6e7502b689f478d1e77899d3d213e6c6b1e6627804ec11718",
    "ViaVoiceFamilyModel.exe": "880d64a2ba30f5fb573cf4b29c16e2e0e16b4ec1f7224b5f191af29ebf1c00e2",
    RECORD: "37d68a803544e8d7b739769391a5bf3346b5a5f87bdb8e8b107eca2638c56bf4",
    PLAYER: "5b61a80237918509b51e4770e54a7db504e01f115cee7c2ac4fbfca305baf79d",
    README: "bf0750fa3eee93a2aa23924c9b92a0eea00e41a1f5f8691fffaf1dd13bbf8b0a",
    "Resource/Toyz/Panda Bear.toy": "d186a1e504dae97dee0b2cdcc86a42e0bbfcb373695f7237499cf2a0d4c2a782",
    "Resource/Toyz/Pink Rag Doll.toy": "543ab7650afcc90f1047543fe43632f39aad05ae63c7bb5c3601663fa0c0d7f4",
    "Resource/Toyz/Brown Rag Doll.toy": "f06cc8fbe383e56f04de36d7ad0210c0eff22c2c03633aef60e43fbe6e18536a",
    "Resource/Toyz/Clown Doll.toy": "0ae4cff7deb39b2465dfaa51f206fd8a7f5cc5c00a638495f2dfddec004e947e",
    "Resource/Toyz/Teddy Bear.toy": "4dd1c58c0d7dbcaeabfeeab660e582fee360aa98182058f40466b01a71210a60",
    "Resource/Toyz/Big Teddy Bear.toy": "1aa80dd213ef5132f3210f37f1799acc219113ddcb5499d12788450cb14793d4",
}
# The InstallShield setup of the ViaVoice engine beside the game.
VIAVOICE_SETUP = ("vvccr/SETUP.EXE", "vvccr/setup.ins", "vvccr/data1.cab")
# The Readme's sentences on the sound card, DirectX 6.1 and ViaVoice, with its line breaks joined.
README_LINES = (
    "SoundBlaster or compatible 16-bit sound card with DirectX compatible drivers",
    'you will get a "Could not create DMusic loader" error upon Babyz startup.',
    "simply re-install DirectX 6.1 from the DirectX folder on the Babyz CD-ROM.",
    "Babyz requires the ViaVoice Family Model to use Voice Recognition.",
    "If you already have ViaVoice installed on your computer and do not re-install ViaVoice during Babyz installation, "
    "voice rec will not work in Babyz.",
    "Simply re-install Babyz and ViaVoice from the Babyz CD-ROM.",
)

CONNECT = "?ConnectToEngine@VoiceRec@@QAEH_N@Z"
TURN_OFF = "?TurnMicOff@VoiceRec@@QAEHXZ"
DISCONNECT = "?DisconnectFromEngine@VoiceRec@@QAEHXZ"
WARN = "?WarningMessage@WarnErr@@SAHW4ErrorType@@III@Z"
WARN_SHUTOFF = "?WarningMessageWithShutoff@WarnErr@@SAHW4ErrorType@@IIPA_NIPBD2H@Z"
PUSH_EVENT = "?PushEventToAllChrz@@YAXW4EventName@@PAVAlpoSprite@@11@Z"
GOAL = "??0GoalToken@@QAE@HHV?$XTSmartPtr@PAVAlpoSprite@@@@0HHH@Z"
CONCEPT_FOR_WORD = ("?GetConceptForVoiceRecWordIndex@CustomDictionary@@QAE?AW4WordConceptIndex@@W4VoiceRecWordIndex@@"
                    "PAVBabySprite@@@Z")
GET_CONCEPT = "?GetConcept@CustomDictionary@@QAE_NW4WordConceptIndex@@AAVDictionaryConceptToken@@@Z"
PARSE_LIST = "?ParseDictionaryConceptTokenFile@CustomDictionary@@QAEXPAD@Z"
DEFINE_VOCABULARY = "?DefineVocabulary@VoiceRec@@QAEHW4EVocabType@@V?$pfvector@PADPBD@@@Z"
PHRASE = "??0VoicePhraseToken@@QAE@W4VoiceRecWordIndex@@J@Z"
PUSH_PHRASE = "?PushPhrase@VoicePhraseHistory@@QAEXABVVoicePhraseToken@@@Z"
FIND_DOWNLOADED = "?FindDownloadedFile@DownloadInfo@@QAEXPBD0W4ELoadType@@@Z"
LOAD_FILE = "?XLoadFromFile@XMemory@@QAE?AW4ErrorType@@PBD0I_N@Z"
LOAD_RESOURCE = "?XReallyLoadFromResource@XMemory@@QAE?AW4ErrorType@@PBD0I@Z"
OPEN_BOOK_FILE = "?open_baby_book_data_file_for_reading@BabyBook@@AAEXXZ"
FILE_EXISTS = "?DoesFileExist@XSystem@@SA_NPBD@Z"
PHOTO_FOLDER = "?get_baby_photo_directory_name@BabyBook@@AAEXPAD@Z"
RESOURCE_PHOTO = "?update_photograph_with_resource@BabyBook@@AAE?BU?$XTRect@HJ@@PAUHDC__@@HW4EStretchType@@@Z"
TAPE = "?update_scotch_tape_corners@BabyBook@@AAEXPAUHDC__@@U?$XTRect@HJ@@@Z"
PHOTO_RECT = ("?GetPhotoRectAndList@BabyPhotos@@AAEXPAVScriptSprite@@AAU?$XTRect@HJ@@AAV?$pfvector@PAVAlpoSprite@@"
              "PBD@@@Z")
DRAW_PICTURE = "?DrawPicture@XStage@@QAEPAXABV?$pfvector@PAVAlpoSprite@@PBD@@ABU?$XTRect@HJ@@AB_N@Z"
SAVE_PHOTO = "?SavePhoto@BabyPhotos@@QAEXPADPAX@Z"
ADD_CHOOSER_CLOSED = ("?add_to_baby_book_selection_dialog_window_not_already_open@ChooseBabyBookToAddPhotoDialog@@"
                      "QAE_NXZ")
BOOK_CONSTRUCTOR = "??0BabyBook@@AAE@XZ"
BOOK_INIT = "?on_initialize_baby_book_dialog_box@BabyBook@@AAEXPAUHWND__@@@Z"
GET_DIB = "?GetDIBHandleForBitmapResource@@YAPAXPAUHINSTANCE__@@H_N@Z"
PAINT_DIB = "?PaintDIBToDlgItemHANDLE@@YA?BU?$XTRect@HJ@@PAXPAUHWND__@@PAUHDC__@@HHW4EStretchType@@_N4HHH@Z"
GOTO_PAGE = "?goto_baby_book_page@BabyBook@@AAEXH@Z"
GET_DATA = "?GetInstData@CDataFile@@QBE_NPBDPAXKK_N@Z"
SET_DATA = "?SetInstData@CDataFile@@QBEXPBDPBXKK@Z"
MUSIC_FILTER = ("?Filter@BabyGoalReactToMusic@@UAEHAAVCharacterSprite@@W4GoalSearchContext@@W4EventName@@AAHAAV?$"
                "XTSmartPtr@PAVAlpoSprite@@@@4333@Z")
INIT_DOLL = "?InitDollLnzAndScp@Sprite_Doll@@UAEXPBDI@Z"
INIT_SCRIPT_SPRITE = "?InitScriptSprite@ScriptSprite@@QAEXPBDABVLinez@@0JW4ScriptSpriteInitMode@@@Z"
SET_LOWER = "?SetLowerLim@Fudger@@QAEXJ@Z"
SET_UPPER = "?SetUpperLim@Fudger@@QAEXJ@Z"
LOAD_DATA = "?_LoadData@XBallzData@@QAEXQADAAVXMemory@@IPBD@Z"
FIND_RESOURCE = "?XFindNamedResource@XMemory@@SAXPBDPAPAUHINSTANCE__@@PAPAUHRSRC__@@PBQAU2@@Z"
SCRIPT_DRAW = "?Draw@ScriptSprite@@UAEXPAU?$XTRect@HJ@@0PAVXDrawPort@@W4EStackDraw@@@Z"
DISPLAY_FRAME = "?DisplayBallzFrame@XBallz@@QAEXPAVXDrawPort@@PBU?$XTRect@HJ@@PAVBallState@@@Z"
DRAW_POLYGONS = ("?DrawAllPolygons@XBallz@@QAEXPAVXDrawPort@@PBVBallState@@PBVBallFrameEx@@AAV?$pfarray@H$0CIF@@@H"
                 "ABU?$XTPoint@H@@@Z")
DRAW_EYELASHES = "?DrawEyelashes@XBallz@@QAEX_NABVCircleRenderBlock@@PAVXDrawPort@@PBVBallState@@@Z"
SET_ADJECTIVE = "?SetAdjValue@AlpoSprite@@UAEHW4EAdj@@H@Z"
PETZ_NEW = "?PetzNew@@YAPAXI@Z"
# The routines and globals the four pages cite or that the cited code calls.
EXPORTS = {
    "?OpenEngine@VoiceRec@@QAEHXZ": 0x5067c5,
    CONNECT: 0x506978,
    "?DefinePetNameVocabulary@VoiceRec@@QAEHXZ": 0x50730e,
    "?TurnMicOn@VoiceRec@@QAEHXZ": 0x50731b,
    TURN_OFF: 0x5074b0,
    DISCONNECT: 0x507528,
    "?RealMicLevelCB@VoiceRec@@QAEHPAXPAD1@Z": 0x5077b7,
    "?RealRecoWordCB@VoiceRec@@QAEHPAXPAD1@Z": 0x507d74,
    DEFINE_VOCABULARY: 0x506bc7,
    "?self@VoiceRec@@SAAAV1@XZ": 0x44fed0,
    "?s_Self@VoiceRec@@2PAV1@A": 0x7c5930,
    "?s_AdoptedPetLoadInfo@PetzInfo@@2V?$pfvector_unsafe@VLoadInfo@@@@A": 0x7c75c8,
    "?HandleEvents@BabySprite@@UAEXXZ": 0x53012b,
    "?EventCamera@BabySprite@@UAEXAAVEventToken@@H@Z": 0x532313,
    PHRASE: 0x598d2a,
    PUSH_PHRASE: 0x598e45,
    "?LoadAll@DownloadInfo@@SAXXZ": 0x5df2a3,
    "?SortAndCheckLists@DownloadInfo@@SAXXZ": 0x5df55e,
    FIND_DOWNLOADED: 0x5def38,
    "?s_DownloadedToyz@DownloadInfo@@2V1@A": 0x7c71c8,
    "?DoErrorMessage@WarnErr@@SAHIII@Z": 0x508970,
    WARN: 0x508b8c,
    "?WarningMessageNumber@WarnErr@@SAHW4ErrorType@@HIII@Z": 0x508c2c,
    "?WarningMessageString2@WarnErr@@SAHW4ErrorType@@PBD1III@Z": 0x508d89,
    WARN_SHUTOFF: 0x509430,
    "?ConstructDictionary@CustomDictionary@@QAEHXZ": 0x44b3dc,
    "?WordConceptIndex2String@CustomDictionary@@QAEPBDW4WordConceptIndex@@@Z": 0x44d069,
    PARSE_LIST: 0x44c04b,
    "?String2WordConceptIndex@CustomDictionary@@QAE?AW4WordConceptIndex@@PBD@Z": 0x44d975,
    "?String2BabyTalkPhoneme@CustomDictionary@@QAE?AW4BabyTalkPhoneme@@PBD@Z": 0x44d01b,
    "?BabyTalkPhoneme2String@CustomDictionary@@QAEPBDW4BabyTalkPhoneme@@@Z": 0x44cef2,
    LOAD_FILE: 0x47de64,
    LOAD_RESOURCE: 0x47e17b,
    GET_CONCEPT: 0x44e369,
    CONCEPT_FOR_WORD: 0x44e3cd,
    "?SetInstPFBool@CDataFile@@QBEXPBD_N@Z": 0x4c9fa2,
    GET_DATA: 0x4c9d77,
    SET_DATA: 0x4c9a37,
    "?on_pic_button_pressed@Sprite_BBar_X1@@IAEXAB_N@Z": 0x652c2b,
    "??0Sprite_BBar_X1@@QAE@XZ": 0x650ba7,
    "?FixRects@Sprite_BBar_X1@@UAEX_N@Z": 0x651bca,
    "??0CShlGlobals@@QAE@PAUHINSTANCE__@@@Z": 0x4cac6c,
    "?LoadGlobals@CShlGlobals@@QAEXXZ": 0x4cc46a,
    "?on_mic_button_pressed@Sprite_BBar_X1@@IAEXAB_N@Z": 0x652c4f,
    "?set_mike_level@Sprite_BBar_X1@@QAEXABH@Z": 0x651463,
    "?draw_button_bar@Sprite_BBar_X1@@IAEXPAU?$XTRect@HJ@@0PAVXDrawPort@@W4EStackDraw@@@Z": 0x656414,
    "?RunClicks@Sprite_BBar_X1@@UAEXXZ": 0x6555b5,
    "?switch_state@Sprite_BBar_X1@@IAEXABH0AB_N@Z": 0x5088f0,
    "?do_depression_detection@Sprite_BBar_X1@@IAE_NAB_N@Z": 0x652efa,
    "?do_highlighting_detection@Sprite_BBar_X1@@IAE_NAB_N@Z": 0x65427b,
    "?DoDrawFrame@PetModule@@QAEXXZ": 0x611639,
    "?HandleVoiceRec@PetModule@@QAEXXZ": 0x611a74,
    "?Run@Oberon@@QAEXXZ": 0x5f3287,
    "?InitOberon@Oberon@@QAEXXZ": 0x5f1754,
    "?KillOberon@Oberon@@UAEXXZ": 0x5f275b,
    PUSH_EVENT: 0x5f4c66,
    "?DoWM_COMMAND@PetzApp@@QAE_NPAUHWND__@@HJ@Z": 0x50bfe5,
    "?DoWM_TIMER@PetzApp@@QAEXXZ": 0x50ba3f,
    "?DoWM_KEYDOWN@PetzApp@@QAEXPAUHWND__@@IJ@Z": 0x50dbf8,
    "?DoWM_KEYUP@PetzApp@@QAEXPAUHWND__@@I@Z": 0x50dcb8,
    "?DoVoiceRec@PetzApp@@QAEXH@Z": 0x50ca65,
    "?HandleShlRequest_Photo@PetzApp@@QAEXXZ": 0x50e390,
    "?Push@CommandList@PetzApp@@QAEXABVShellRequest@@@Z": 0x50edab,
    "?DoVoiceRecPracticeDialog@@YAXXZ": 0x51d329,
    "?UpdateVoiceRecPracticeDialog@@YAXXZ": 0x51d135,
    "?HandleVoiceRecognition@BabySprite@@UAEXXZ": 0x599b04,
    "?ReactToVoiceInterpretation@BabySprite@@UAEXW4WordConceptIndex@@@Z": 0x599c76,
    "?ReactToVoiceInterpretationForTeaching@BabySprite@@UAE_NW4WordConceptIndex@@H@Z": 0x59ab8d,
    "?ReactToUserTeaching@BabySprite@@UAE_NW4WordConceptIndex@@VVoicePhraseToken@@AAVVocalizationToken@@2@Z":
        0x59b002,
    GOAL: 0x5a9f57,
    "?Execute@BabyGoalReactToNo@@UAEXAAVCharacterSprite@@AAVGoalToken@@@Z": 0x54cb0b,
    "?Execute@BabyGoalReactToSound@@UAEXAAVCharacterSprite@@AAVGoalToken@@@Z": 0x54cbbc,
    "?Execute@BabyGoalTeachingConversation@@UAEXAAVCharacterSprite@@AAVGoalToken@@@Z": 0x54f02c,
    "?Execute@BabyPlanReactToNo@@UAEXAAVCharacterSprite@@AAVPlanToken@@@Z": 0x574a81,
    "?Execute@BabyPlanReactToSound@@UAEXAAVCharacterSprite@@AAVPlanToken@@@Z": 0x575278,
    "?Execute@BabyPlanTeachingConversation@@UAEXAAVCharacterSprite@@AAVPlanToken@@@Z": 0x5777b6,
    "?HandleRewarded@BabySprite@@UAEXPAVAlpoSprite@@0_N1@Z": 0x5cf0e8,
    "?HandleDisciplined@BabySprite@@UAEXPAVAlpoSprite@@0_N@Z": 0x5cf52d,
    "?IncrementSoothed@BabySprite@@UAEXH@Z": 0x52f68f,
    "?GetAGiggle@BabySprite@@UAEHXZ": 0x435869,
    "?GetACuriousSound@BabySprite@@UAEHXZ": 0x43584c,
    "?RequestBabyVocalization@BabySprite@@UAEXHW4DramaVariableIndex@@@Z": 0x434cc7,
    "?RequestBabyVocalization@BabySprite@@UAEXW4BabySoundType@@W4DramaVariableIndex@@@Z": 0x434d05,
    "?SetDivertedAttentionToSprite@BabySprite@@UAEXPAVAlpoSprite@@_N@Z": 0x57ed8f,
    "?GetFreeToAutoLook@CharacterSprite@@UBE?AW4LookMode@@XZ": 0x419a80,
    "?IsMicOn@CharacterSprite@@UBE_NXZ": 0x5db181,
    "?percentChance@AlpoSprite@@UBE_NH@Z": 0x4113d0,
    "?GetSecondsSinceFrame@CharacterSprite@@UBEHJ@Z": 0x5d69f0,
    "?InCustomListeningContext@BabySprite@@UAE_NXZ": 0x59ba18,
    "?GetWordConceptIndex@AlpoSprite@@UBE?BW4WordConceptIndex@@XZ": 0x40f570,
    "?GenericFindDesktopConceptMatch@BabySprite@@UAEPAVAlpoSprite@@W4WordConceptIndex@@@Z": 0x594b40,
    "?AmIOKToDoStuff@BabySprite@@UAE_NXZ": 0x560933,
    "?PlayScript3@BabySprite@@UAEXHPAVAlpoSprite@@0@Z": 0x52cdf1,
    "?GetControlSprite@ScriptSprite@@UBEPAV1@XZ": 0x42d760,
    "?GetPhotable@AlpoSprite@@UBE_NXZ": 0x40e720,
    "?GetSessionID@AlpoSprite@@QBEFXZ": 0x40f240,
    "?SetShouldIBeDeleted@AlpoSprite@@UAE_N_N@Z": 0x642af6,
    "?PlayFoleySound@AlpoSprite@@UAEXW4EFoleySound@@W4EFlavor@@@Z": 0x643791,
    "?DoPhotoDialog@BabyPhotos@@QAEXW4EPhotoType@@PAUHWND__@@@Z": 0x505342,
    PHOTO_RECT: 0x504e17,
    "?PhotoDlgProc@BabyPhotos@@AAE_NPAUHWND__@@IIJ@Z": 0x504189,
    SAVE_PHOTO: 0x503bec,
    "?GetUniquePhotoName@BabyPhotos@@AAE_NPAD@Z": 0x503cd3,
    "?MyGetSaveFileName@BabyPhotos@@AAEHPADPAUHWND__@@@Z": 0x503da9,
    "?on_add_photo_to_new_photo_frame@BabyPhotos@@AAEXPAUHWND__@@@Z": 0x503f44,
    "?OpenScreenDrawPort@XDrawPort@@SA_NXZ": 0x478888,
    "?CloseScreenDrawPort@XDrawPort@@SA_NXZ": 0x4789a9,
    "?MakePictureFromRect@XDrawPort@@SAPAXABU?$XTRect@HJ@@@Z": 0x47c3c6,
    "?MakePictureFromBuffer@XDrawPort@@QAEPAXABU?$XTRect@HJ@@@Z": 0x47c946,
    "?WriteDIB@@YAHPBDPAX@Z": 0x4768dc,
    "?OpenDIB@@YAPAXPBD@Z": 0x4767b0,
    "?PaletteSize@@YAGPBX@Z": 0x49a3d3,
    "?open_baby_book_data_file_for_writing@BabyBook@@AAEXXZ": 0x4fd1b8,
    DRAW_PICTURE: 0x4f66fb,
    "?InitCrib@Sprite_Crib@@UAEXPAVXLibraryList@@@Z": 0x670c08,
    "??0CDlgGlobals@@QAE@XZ": 0x4cd70c,
    "?LoadGlobals@CDlgGlobals@@QAEXXZ": 0x4cd90d,
    "?g_DlgGlobals@@3PAVCDlgGlobals@@A": 0x7c4860,
    "?start_choose_baby_book_dialog@ChooseBabyBook@@QAEXXZ": 0x501e2f,
    "?initialize_list_box@ChooseBabyBook@@AAEXXZ": 0x501d9e,
    "?add_orphan_baby_books_to_list_box@ChooseBabyBook@@AAEXXZ": 0x501c53,
    "?choose_baby_book_dialog_window_not_already_open@ChooseBabyBook@@QAE_NXZ": 0x501b71,
    "?baby_book_dialog_window_not_already_open@BabyBook@@QAE_NXZ": 0x4fcca5,
    ADD_CHOOSER_CLOSED: 0x502a21,
    "?open_baby_book_at_last_page@BabyBook@@QAEXPAD@Z": 0x4fd25d,
    "?start_baby_book@BabyBook@@AAEXXZ": 0x4fd1fe,
    "?close_baby_book@BabyBook@@AAEXXZ": 0x4fd1e3,
    "?get_baby_book_file_name@BabyBook@@AAEXPAD@Z": 0x4fcd9e,
    PHOTO_FOLDER: 0x4fccbf,
    OPEN_BOOK_FILE: 0x4fd150,
    FILE_EXISTS: 0x47d8f7,
    RESOURCE_PHOTO: 0x4fdab5,
    TAPE: 0x4fdbfc,
    "?strip_snapshot_filename_flag@BabyBook@@AAEXPAD@Z": 0x4fd91c,
    "?read_in_all_data_from_file@BabyBook@@AAEXXZ": 0x4fcec4,
    "?write_out_all_data_to_file@BabyBook@@AAEXXZ": 0x4fcfc7,
    "?update_title_text@BabyBook@@AAEXPAUHDC__@@@Z": 0x4fe1a6,
    "?update_page_navigation_info_text@BabyBook@@AAEXPAUHDC__@@@Z": 0x4fe25e,
    "?update_photograph@BabyBook@@AAEXPAUHDC__@@@Z": 0x4fdc09,
    "?save_current_page_to_memory@BabyBook@@AAEXXZ": 0x4ff664,
    "?handle_menu_command@BabyBook@@AAE_NPAUHWND__@@HJ@Z": 0x5013a2,
    "?on_add_baby_book_page_to_end@BabyBook@@AAEXXZ": 0x500ee1,
    "?on_insert_baby_book_page@BabyBook@@AAEXXZ": 0x500d22,
    "?on_delete_current_page@BabyBook@@AAEXXZ": 0x5010f5,
    "?delete_page@BabyBook@@AAEXH_N@Z": 0x4fee7b,
    "?on_move_baby_book_page@BabyBook@@AAEXXZ": 0x500adc,
    "?on_change_photo@BabyBook@@AAEXXZ": 0x501146,
    "?on_export_photo@BabyBook@@AAEXXZ": 0x50100d,
    "?go_to_previous_page@BabyBook@@AAEXXZ": 0x4fd312,
    "?go_to_next_page@BabyBook@@AAEXXZ": 0x4fd36e,
    "?goto_first_page@BabyBook@@AAEXXZ": 0x4fd0d1,
    "?goto_last_page@BabyBook@@AAEXXZ": 0x4fd114,
    "?add_new_page_to_end_of_book@BabyBook@@AAEXPAD0_N@Z": 0x4febdd,
    "?add_new_page_to_end_of_particular_baby_book@BabyBook@@QAEXPAD00_N@Z": 0x4feb66,
    "?start_add_to_baby_book_dialog@ChooseBabyBookToAddPhotoDialog@@QAEXPAXAB_N@Z": 0x502e29,
    "?add_single_baby_photo@ChooseBabyBookToAddPhotoDialog@@AAEXXZ": 0x502f1c,
    "?get_unique_photo_filename_for_baby@ChooseBabyBookToAddPhotoDialog@@AAEXPAD00@Z": 0x502d0c,
    "?initialize_list_box@ChooseBabyBookToAddPhotoDialog@@AAEXXZ": 0x502a91,
    "?on_multiple_babies_add_photo_button_pressed@ChooseBabyBookToAddPhotoDialog@@AAEXXZ": 0x503141,
    "?on_multiple_babies_cancel_button_pressed@ChooseBabyBookToAddPhotoDialog@@AAEXXZ": 0x50312a,
    "?choose_all_baby_books@ChooseBabyBookToAddPhotoDialog@@AAEXXZ": 0x503383,
    "?update_dialog_box_state@ChooseBabyBookToAddPhotoDialog@@AAEXXZ": 0x503342,
    BOOK_CONSTRUCTOR: 0x5014ca, BOOK_INIT: 0x4fefe5, GET_DIB: 0x523daf, PAINT_DIB: 0x524a10, GOTO_PAGE: 0x4fd08f,
    "?load_baby_book@BabyBook@@AAEXPAD@Z": 0x4fd293,
    "?update_background@BabyBook@@AAEXPAUHDC__@@@Z": 0x4fd3c1,
    "?update_photo_background_cover_page@BabyBook@@AAEXPAUHDC__@@AB_N@Z": 0x4fd9e5,
    "?update_page_navigation_text_background_area@BabyBook@@AAEXPAUHDC__@@@Z": 0x4fe006,
    "?update_file_button@BabyBook@@AAEXPAUHDC__@@@Z": 0x4fd438,
    "?update_quit_button@BabyBook@@AAEXPAUHDC__@@@Z": 0x4fd571,
    "?update_previous_button@BabyBook@@AAEXPAUHDC__@@@Z": 0x4fd6aa,
    "?update_next_button@BabyBook@@AAEXPAUHDC__@@@Z": 0x4fd7e3,
    "?update_bitmapped_buttons@BabyBook@@AAEXHHAB_N@Z": 0x4ff79d,
    "?on_left_mouse_button_down@BabyBook@@AAEXHH@Z": 0x4ff6d2,
    "?update_dialog_display_state@BabyBook@@AAEXXZ": 0x4fea08,
    "?set_no_pages_state@BabyBook@@AAEXXZ": 0x4fe638, "?set_one_page_state@BabyBook@@AAEXXZ": 0x4fe6d9,
    "?set_first_page_state@BabyBook@@AAEXXZ": 0x4fe825, "?set_last_page_state@BabyBook@@AAEXXZ": 0x4fe8c6,
    "?set_middle_page_state@BabyBook@@AAEXXZ": 0x4fe967,
    "?set_edit_control_state@BabyBook@@AAEX_N@Z": 0x4fe5a4,
    "?on_initialize_choose_baby_book_dialog_box@ChooseBabyBook@@AAEXPAUHWND__@@@Z": 0x501ee4,
    "?on_choose_baby_book_done_button_pressed@ChooseBabyBook@@AAEXXZ": 0x501f7e,
    "?initialize_list_box@ChooseBabyBookPageToMoveToDialog@@AAEXXZ": 0x502446,
    "?on_choose_baby_book_page_ok_button_pressed@ChooseBabyBookPageToMoveToDialog@@AAEXXZ": 0x502620,
    "?Find@FindFiles@@QAEXPBD0H@Z": 0x4ca496,
    "?InitToyResources@Sprite_Record_X1@@UAEXXZ": 0x63b018,
    "?GetLevitateRect@AlpoSprite@@UBEABU?$XTRect@HJ@@XZ": 0x4103b0,
    "?SetGrabbing@AlpoSprite@@UAEPAV1@PAV1@0@Z": 0x642b58,
    "?Draw@AlpoSprite@@UAEXPAU?$XTRect@HJ@@0PAVXDrawPort@@W4EStackDraw@@@Z": 0x649942,
    "?InitToyResources@ToySprite@@UAEXXZ": 0x6791ac,
    "?GetContainsChrz@AlpoSprite@@UBE_NXZ": 0x410740,
    "?update_banner_info@Sprite_Record_X1@@IAEXXZ": 0x63aef5,
    "?does_song_file_exist@Sprite_Record_X1@@KA?B_NPBD@Z": 0x63afb7,
    "?RemInHostExtraCode@Sprite_Record_X1@@MAEXAAVHost@@PBD1@Z": 0x63b595,
    "?GetMusicStyle@Sprite_Record_X1@@UAE?AW4EMusicStyle@@XZ": 0x63bfcf,
    "?LoadToyzData@SpriteRecordCloset@@UAEXXZ": 0x675cce,
    "?check_run_over_rect@SpriteRecordCloset@@UAE_NABHAAU?$XTPoint@H@@AA_N@Z": 0x675aaa,
    "?on_move_into_alpo_sprite@Sprite_Record_Player_X1@@MAEXAAVAlpoSprite@@@Z": 0x639169,
    "?FixSound@Sprite_Record_Player_X1@@MAEXXZ": 0x63917e,
    "?InitToyHostStuff@Sprite_Record_Player_X1@@MAEXXZ": 0x639191,
    "?GetCaseable@AlpoSprite@@UBE_NXZ": 0x40e5a0,
    "?InitHost@Host@@QAEXW4EOpen@@_NH@Z": 0x5e3313,
    "?GetHostList@Host@@QAEHAAV?$pfvector@PAVAlpoSprite@@PBD@@ABVMatch@@H@Z": 0x5e3a9f,
    "?MoveAlpoInside@Host@@UAE_NAAVAlpoSprite@@PAV2@@Z": 0x5e5f80,
    "?start_playing@Sprite_Record_Player_X1@@QAEXXZ": 0x6392f8,
    "?stop_playing@Sprite_Record_Player_X1@@QBEXXZ": 0x639633,
    "?RunAlways@Sprite_Record_Player_X1@@UAEXXZ": 0x639707,
    "?GetDropTest@Sprite_Record_Player_X1@@MBE?AW4EDrop@@ABVAlpoSprite@@@Z": 0x6397cd,
    "?MoveAlpoInside@Sprite_Record_Player_X1@@MAE_NAAVAlpoSprite@@PAV2@@Z": 0x6398ef,
    "?RunClicks@Sprite_Record_Player_X1@@UAEXXZ": 0x639b72,
    "?RunClicksGrabbed@Sprite_Record_Player_X1@@UAEXPBD@Z": 0x639fd9,
    "?RunClicksDropped@Sprite_Record_Player_X1@@UAEXPBD0@Z": 0x63a129,
    "?FixRects@Sprite_Record_Player_X1@@UAEX_N@Z": 0x639a1d,
    "?GetHoldMagic@Sprite_Record_Player_X1@@MBE?AU?$XTPoint@H@@XZ": 0x554cf0,
    "?GetGrabable@AlpoSprite@@UBE_NXZ": 0x40fe40,
    "?RunClicks@AlpoSprite@@UAEXXZ": 0x64029f,
    "?RunClicksGrabbed@AlpoSprite@@UAEXPBD@Z": 0x6411e3,
    "?RunClicksDropped@AlpoSprite@@UAEXPBD0@Z": 0x641224,
    "?InitToyExtraCode@Sprite_Record_Player_X1@@UAEX_NPAVHost@@@Z": 0x639d9b,
    "?post_init_toy_host_stuff@Sprite_Record_Player_X1@@MAEXXZ": 0x639e6c,
    "?GetPlaying@Sprite_Record_Player_X1@@UAE_NXZ": 0x639f25,
    "?PlayFoleySound@Sprite_Record_Player_X1@@UAEXW4EFoleySound@@W4EFlavor@@@Z": 0x639f7a,
    "?GetRecordOnPlayer@Sprite_Record_Player_X1@@UAEPAVSprite_Record_X1@@XZ": 0x554cd0,
    "?RunUpdate@Sprite_Record_Player_X1@@UAEXXZ": 0x639af3,
    "?Draw@Sprite_Record_Player_X1@@MAEXPAU?$XTRect@HJ@@0PAVXDrawPort@@W4EStackDraw@@@Z": 0x63a510,
    "?DoWM_RBUTTONDOWN@PetzApp@@QAEXPAUHWND__@@@Z": 0x50db01,
    "?PrepareDrawFrame@PetzApp@@QAEX_N@Z": 0x50ae26,
    "?RunUpdate@Sprite_Record_X1@@UAEXXZ": 0x63b3b3,
    "?RunClicksDropped@Sprite_Record_X1@@UAEXPBD0@Z": 0x63b93d,
    "?RunClicksGrabbed@Sprite_Record_X1@@UAEXPBD@Z": 0x63bb2e,
    "?GetHoldMagic@Sprite_Record_X1@@MBE?AU?$XTPoint@H@@XZ": 0x598b90,
    "?PlayFoleySound@Sprite_Record_X1@@UAEXW4EFoleySound@@W4EFlavor@@@Z": 0x63bfb2,
    "?GetHoldPoint@AlpoSprite@@UBE?AU?$XTPoint@H@@XZ": 0x642140,
    "??0SpriteRecordCloset@@QAE@ABH0PBD11PBH222@Z": 0x675220,
    "?RunClicks@SpriteRecordCloset@@UAEXXZ": 0x675366,
    "?Draw@SpriteRecordCloset@@UAEXPAU?$XTRect@HJ@@0PAVXDrawPort@@W4EStackDraw@@@Z": 0x676116,
    "?toy_can_be_instantiated@SpriteCloset@@QAE_NAAVLoadInfo@@PAD@Z": 0x6605f7,
    "?RunAlways@SpriteCloset@@UAEXXZ": 0x660cd4,
    "?GetDropTest@SpriteCloset@@UBE?AW4EDrop@@ABVAlpoSprite@@@Z": 0x6618b3,
    "?MoveAlpoInside@SpriteCloset@@UAE_NAAVAlpoSprite@@PAV2@@Z": 0x6615c1,
    "?FixRects@SpriteContainer@@UAEX_N@Z": 0x6650ae,
    "?play@DirectMusicEngine@@QAEXXZ": 0x4527f9,
    "?initialize_synthesizer@DirectMusicEngine@@IAEJXZ": 0x452878,
    "?load_music_file@DirectMusicEngine@@QAEXPBD0@Z": 0x452c9e,
    "?Reset@Filmstrip@@QAEX_N@Z": 0x4ab41f,
    "?PushGroup@Filmstrip@@QAEXF_N@Z": 0x4ab297,
    MUSIC_FILTER: 0x54c61d,
    "?Execute@BabyPlanDanceSingOrListen@@UAEXAAVCharacterSprite@@AAVPlanToken@@@Z": 0x56a592,
    INIT_DOLL: 0x69c732,
    "?InitToyLnzAndScp@ToySprite3D@@UAEXPBDI0@Z": 0x67a820,
    "??0Linez@@QAE@PBVXLibraryList@@@Z": 0x4b71cc,
    "?LoadLinezFile@Linez@@QAEXPBDPAVXBallz@@I@Z": 0x4bbee5,
    INIT_SCRIPT_SPRITE: 0x4d0a59,
    "?InitScriptSprite@ScriptSprite@@QAEXPBDABVLinez@@0J@Z": 0x4d0cea,
    "?LoadScripts@ScriptSprite@@QAEXPBD0PBEH@Z": 0x4d2d56,
    SET_LOWER: 0x4ae427,
    SET_UPPER: 0x4ae43d,
    "??4BallState@@QAEAAV0@ABV0@@Z": 0x480962,
    "?PopScript@ScriptSprite@@QAEHXZ": 0x4dd52c,
    "??0XBallz@@QAE@PBVXLibraryList@@@Z": 0x4834e4,
    "?InitBallz@XBallz@@QAEXPBDPBVLinez@@0@Z": 0x48402c,
    "?InitBallzData@XBallzData@@QAEXPBD0PBVLinez@@@Z": 0x482c21,
    "?DoInitBallz@XBallzDataBase@@QAEXXZ": 0x483224,
    "?LoadBallzHeader@XBallzDataBase@@QAEXXZ": 0x482e1a,
    "?_LoadBallzHeader@XBallzData@@QAEXXZ": 0x4812ee,
    LOAD_DATA: 0x4812a3,
    "?FirstTimeBallMods@XBallzDataBase@@QAEXXZ": 0x47ff3c,
    "?SetupBallzCache@XBallz@@QAEXXZ": 0x484656,
    "?InitAddedBallz@XBallz@@QAEXXZ": 0x4840b9,
    "?LoadTextures@XBallz@@QAEX_N@Z": 0x4842d1,
    "?GetRawFramePtr@XBallzData@@QAEPAUBallFrame@@J@Z": 0x481cf2,
    FIND_RESOURCE: 0x47e465,
    "?GetExtension@@YAPADPADPBD@Z": 0x4f8772,
    "?GetFilenameWOExtension@@YAPADPADPBD@Z": 0x4f87b0,
    "?ModifyRawBallzData@XBallzData@@QAEXH@Z": 0x47fe60,
    "?CatzModifyRawBallzData@XBallzData@@QAEXH@Z": 0x493570,
    "?DogzModifyRawBallzData@XBallzData@@QAEXH@Z": 0x49a710,
    "?BabyModifyRawBallzData@XBallzData@@QAEXH@Z": 0x47faa0,
    "?Draw@ToySprite3D@@UAEXPAU?$XTRect@HJ@@0PAVXDrawPort@@W4EStackDraw@@@Z": 0x67d47b,
    SCRIPT_DRAW: 0x4dc00b,
    DISPLAY_FRAME: 0x48c419,
    DRAW_POLYGONS: 0x48bdeb,
    DRAW_EYELASHES: 0x48fa56,
    "?InitBallSize@XBallzData@@QAEXAAV?$pfarray@H$0CIF@@@@Z": 0x4824e1,
    "?CreatePetzPalette@XAbstractDraw@@SAPAUHPALETTE__@@XZ": 0x47ee80,
    "?theirIdealBitmap@XAbstractDraw@@2UtagBIGBITMAPHEADER@@A": 0x7be918,
    "?CreateRemap@XTexture@@QAEXXZ": 0x4fc0d7,
    SET_ADJECTIVE: 0x40f360,
    PETZ_NEW: 0x4a0bf2,
}
# The slots the pages name: the heard phrases' age, the listening context, the reaction to a concept, a sprite's
# concept and the one found for a concept, the baby's fitness and actions, its control sprite and whether a sprite
# can be photographed, the player's record and the record's music style and deletion, the record cabinet's slot
# placement, and a doll's adjective setter, loader, word concept and drawing.
VTABLES = {
    "??_7BabySprite@@6BXSound@@@": {
        0x8b0: "?EventCamera@BabySprite@@UAEXAAVEventToken@@H@Z",
        0x44c: "?GetSecondsSinceFrame@CharacterSprite@@UBEHJ@Z",
        0x7b4: "?InCustomListeningContext@BabySprite@@UAE_NXZ",
        0x7a0: "?ReactToVoiceInterpretation@BabySprite@@UAEXW4WordConceptIndex@@@Z",
        0x240: "?GetWordConceptIndex@AlpoSprite@@UBE?BW4WordConceptIndex@@XZ",
        0x9e8: "?GenericFindDesktopConceptMatch@BabySprite@@UAEPAVAlpoSprite@@W4WordConceptIndex@@@Z",
        0x8c8: "?AmIOKToDoStuff@BabySprite@@UAE_NXZ",
        0x814: "?PlayScript3@BabySprite@@UAEXHPAVAlpoSprite@@0@Z",
        0x174: "?GetControlSprite@ScriptSprite@@UBEPAV1@XZ",
        0x1f4: "?GetPhotable@AlpoSprite@@UBE_NXZ",
        # The routines that ReactToVoiceInterpretation calls through the slots its CODE entries name.
        0x394: "?percentChance@AlpoSprite@@UBE_NH@Z",
        0x87c: "?IncrementSoothed@BabySprite@@UAEXH@Z",
        0x5d0: "?GetACuriousSound@BabySprite@@UAEHXZ",
        0x5d4: "?GetAGiggle@BabySprite@@UAEHXZ",
        0x510: "?GetFreeToAutoLook@CharacterSprite@@UBE?AW4LookMode@@XZ",
        0x788: "?SetDivertedAttentionToSprite@BabySprite@@UAEXPAVAlpoSprite@@_N@Z",
        0x5bc: "?RequestBabyVocalization@BabySprite@@UAEXHW4DramaVariableIndex@@@Z",
        0x5b8: "?RequestBabyVocalization@BabySprite@@UAEXW4BabySoundType@@W4DramaVariableIndex@@@Z",
        0x8dc: "?HandleRewarded@BabySprite@@UAEXPAVAlpoSprite@@0_N1@Z",
        0x8e0: "?HandleDisciplined@BabySprite@@UAEXPAVAlpoSprite@@0_N@Z",
        0x528: "?IsMicOn@CharacterSprite@@UBE_NXZ",
    },
    "??_7Sprite_Stain@@6BXSound@@@": {
        0x1f4: "?GetPhotable@AlpoSprite@@UBE_NXZ",
    },
    "??_7Sprite_Record_Player_X1@@6BXSound@@@": {
        0x38: "?GetDrawRect@XSprite@@UBEABU?$XTRect@HJ@@XZ",
        0x84: "?Draw@Sprite_Record_Player_X1@@MAEXPAU?$XTRect@HJ@@0PAVXDrawPort@@W4EStackDraw@@@Z",
        0x1c4: "?GetCaseable@AlpoSprite@@UBE_NXZ",
        0x1f4: "?GetPhotable@AlpoSprite@@UBE_NXZ",
        0x250: "?RunClicksGrabbed@Sprite_Record_Player_X1@@UAEXPBD@Z",
        0x254: "?RunClicksDropped@Sprite_Record_Player_X1@@UAEXPBD0@Z",
        0x25c: "?on_move_into_alpo_sprite@Sprite_Record_Player_X1@@MAEXAAVAlpoSprite@@@Z",
        0x260: "?GetDropTest@Sprite_Record_Player_X1@@MBE?AW4EDrop@@ABVAlpoSprite@@@Z",
        0x268: "?FixRects@Sprite_Record_Player_X1@@UAEX_N@Z",
        0x26c: "?FixSound@Sprite_Record_Player_X1@@MAEXXZ",
        0x290: "?SetGrabbing@AlpoSprite@@UAEPAV1@PAV1@0@Z",
        0x294: "?GetGrabable@AlpoSprite@@UBE_NXZ",
        0x2c4: "?GetLevitateRect@AlpoSprite@@UBEABU?$XTRect@HJ@@XZ",
        0x2e8: "?GetHoldMagic@Sprite_Record_Player_X1@@MBE?AU?$XTPoint@H@@XZ",
        0x2f4: "?GetContainsChrz@AlpoSprite@@UBE_NXZ",
        0x3e4: "?InitToyResources@ToySprite@@UAEXXZ",
        0x3f0: "?GetRecordOnPlayer@Sprite_Record_Player_X1@@UAEPAVSprite_Record_X1@@XZ",
        0x3f4: "?GetPlaying@Sprite_Record_Player_X1@@UAE_NXZ",
    },
    "??_7Sprite_Record_X1@@6BXSound@@@": {
        0x38: "?GetDrawRect@XSprite@@UBEABU?$XTRect@HJ@@XZ",
        0x1c4: "?GetCaseable@AlpoSprite@@UBE_NXZ",
        0x1f4: "?GetPhotable@AlpoSprite@@UBE_NXZ",
        0x290: "?SetGrabbing@AlpoSprite@@UAEPAV1@PAV1@0@Z",
        0x2c4: "?GetLevitateRect@AlpoSprite@@UBEABU?$XTRect@HJ@@XZ",
        0x2f4: "?GetContainsChrz@AlpoSprite@@UBE_NXZ",
        0x3e4: "?InitToyResources@Sprite_Record_X1@@UAEXXZ",
        0x3f0: "?GetMusicStyle@Sprite_Record_X1@@UAE?AW4EMusicStyle@@XZ",
        0x7c: "?SetShouldIBeDeleted@AlpoSprite@@UAE_N_N@Z",
    },
    "??_7SpriteFamilyRoomRecordCabinet@@6BXSound@@@": {
        0x268: "?FixRects@SpriteContainer@@UAEX_N@Z",
    },
    "??_7Sprite_Doll@@6BXSound@@@": {
        0x23c: SET_ADJECTIVE,
        0x440: INIT_DOLL,
        0x240: "?GetWordConceptIndex@AlpoSprite@@UBE?BW4WordConceptIndex@@XZ",
        0x84: "?Draw@ToySprite3D@@UAEXPAU?$XTRect@HJ@@0PAVXDrawPort@@W4EStackDraw@@@Z",
    },
}
IMPORTS = {0x6c840c: "strcmp", 0x6c842c: "rand", 0x6c85f0: "EnableMenuItem", 0x6c8010: "RegOpenKeyExA",
           0x6c8014: "RegQueryValueExA", 0x6c84bc: "ShellExecuteA", 0x6c86a8: "DialogBoxParamA",
           0x6c8160: "CreateDirectoryA", 0x6c8384: "fscanf", 0x6c8320: "fprintf", 0x6c85c4: "DestroyWindow",
           0x6c8714: "PlaySoundA", 0x6c83e4: "fopen", 0x6c85ac: "CreateDialogParamA", 0x6c83e0: "sprintf",
           0x6c8448: "strncmp", 0x6c8434: "memcpy", 0x6c8400: "strcpy", 0x6c81fc: "FindResourceA"}
STRCMP = 0x6b4fcc
CODE = (
    # VoiceRec::OpenEngine opens the engine with SmOpen and registers the game's ten callbacks with SmAddCallback.
    (0x5067c5, "558bec83ec5c894da48b4da4e825ffffff6810b578008b4da4e8aefeffffc745a8000000008b45a8c744c5ac24b578008b4d"
               "a8c744cdb034b578008b55a883c2018955a88b45a8c744c5ac3cb578008b4da88b55a48b42048944cdb08b4da883c101894d"
               "a88b55a8c744d5ac4cb578008b45a8c744c5b0e70300008b4da883c101894da88d55ac528b45a850e8e2ea1a0083c4088945"
               "fc837dfc00743b8b4dfc51e8c7ea1a0083c404508b55fc52685cb578006864b578006870b578006810577c00ff15e0836c00"
               "83c4186810577c00e826ffffff83c4046a0068400145006880b57800e87eea1a0083c40c6a0068600145006894b57800e86a"
               "ea1a0083c40c6a00688001450068a4b57800e856ea1a0083c40c6a0068a001450068b4b57800e842ea1a0083c40c6a0068c0"
               "01450068c8b57800e82eea1a0083c40c6a0068e001450068dcb57800e81aea1a0083c40c6a00680002450068f0b57800e806"
               "ea1a0083c40c6a006820024500680cb67800e8f2e91a0083c40c6a0068400245006824b67800e8dee91a0083c40c6a006860"
               "0245006838b67800e8cae91a0083c40c6854b678008b4da4e81ffdffff33c08be55dc3"),
    # VoiceRec::ConnectToEngine connects as user, enrollment and task family22. When the engine answers 0x5a it warns
    # with 0x55 and connects again with the three empty names at 0x7c5934, 0x7c5938 and 0x7c593c. A failure warns
    # with 0x53, greys the Voice Rec menu's first three items and keeps the answer for later attempts. Connected, it
    # sets engine option 14 to 1.
    (0x506978, "558bec83ec6c894d98c745a460b678008b459833c98a480b85c9740e8b55988b420c8945fce91a020000686cb678008b4d98"
               "e8e2fcffffc745a8000000008b4d0881e1ff00000085c9745c8b55a8c744d5ac7cb678008b45a88b4da4894cc5b08b55a883"
               "c2018955a88b45a8c744c5ac84b678008b4da88b55a48954cdb08b45a883c0018945a88b4da8c744cdac90b678008b55a88b"
               "45a48944d5b08b4da883c101894da8eb5d8b55a8c744d5ac98b678008b45a8c744c5b034597c008b4da883c101894da88b55"
               "a8c744d5aca0b678008b45a8c744c5b038597c008b4da883c101894da88b55a8c744d5acacb678008b45a8c744c5b03c597c"
               "008b4da883c101894da88b55a8c744d5acb4b678008b45a8c744c5b0010000008b4da883c101894da88d55a0528d45ac508b"
               "4da851e898e81a0083c40c8945fc8b55fc895594837d94007408837d945a7407eb4be9cd0000008b450825ff00000085c074"
               "356a006a006a006a008b0d60487c0083c16a5168a415000068bb1500006a55e83629000083c4206a008b4d98e871feffffe9"
               "b5000000e9a60000008b5598c6420b018b45988b4dfc89480c8b55fc52e808e81a0083c40489459c6a006a008b459c506a00"
               "8b0d60487c0083c1695168a415000068bb1500006a53e8db28000083c42068010400006a008b15f0597c0052ff15f0856c00"
               "68010400006a01a1f0597c0050ff15f0856c0068010400006a028b0df0597c0051ff15f0856c008b45fceb2968c0b678008b"
               "4d98e8ecfaffff6a006a016a0ee88ee71a0083c40c33c0eb0ae955ffffffe950ffffff8be55dc20400"),
    # Sprite_BBar_X1::on_mic_button_pressed plays slot 0 of the bar's list at volume 100. Without a connection it
    # connects and builds the dictionary, warns with 0x53 when the connection fails and defines the babies' names
    # unless the dictionary answered -99. Connected, it keeps the opposite of the microphone's state under
    # VoiceRecMicState.
    (0x652c4f, "558bec83ec30894dd06a006a006a646a006a008d45e0508b4dd08b118b4dd0ff9280030000a130597c008a4808884ddc8b55"
               "dc81e2ff00000085d2755b6a018b0d30597c00e8df3cebff8945f8b9d0727b00e83687dfff8945f4837df80074276a006a00"
               "6a006a00a160487c0083c0695068a415000068bb1500006a53e85f67ebff83c420eb5a837df49d740b8b0d30597c00e82746"
               "ebff8b0d30597c008a51088855d88b45d825ff00000085c07502eb2f8b0d30597c008a51098855d48b45d425ff000000f7d8"
               "1bc0408845fc8a4dfc51688c537a00b990167c00e87272e7ff8be55dc20400"),
    # TurnMicOn sets engine option 12 to 1, and TurnMicOff sets it to 0.
    (0x50739d, "6a006a016a0ce896df1a00"),
    (0x507514, "6a006a006a0ce81fde1a00"),
    # PetModule::DoDrawFrame runs HandleVoiceRec and Oberon::Run, then forgets the last recognized word.
    (0x6117a4, "e8cb020000b910747c00e8d41afeff8b0d30597c00894db88b55b8c74210ffffffff"),
    # PetModule::HandleVoiceRec pushes event 43 for a recognized word, and without one event 42 at most every 28
    # updates while the kept level is above 2. Connected and with no dialog open (shell field 0x800 is 0), it follows
    # VoiceRecMicState: warning 0x5b outside the first five updates, TurnMicOn and warning 0x5c, or TurnMicOff.
    (0x611a74, "558bec83ec2c894ddca130597c008b08894dfc8b1530597c008b42108945f8837df8ff741c6a008b0d108c7c00518b15108c"
               "7c00526a2be8b631feff83c410eb47837dfc037c41a168777c0083c01c8b0d58487c0039817c0600007e2b6a008b15108c7c"
               "0052a1108c7c00506a2ae87f31feff83c4108b0d58487c008b917c060000891568777c00a130597c008a4808884df48b55f4"
               "81e2ff00000085d27505e95c010000a158487c0083b800080000007405e9490100006a006a0068a8d47900b990167c00e833"
               "84ebff25ff00000085c00f84ce0000008b0d30597c008a51098855f08b45f025ff00000085c00f85b20000008b0d58487c00"
               "83b97c060000057d07c6056c777c000133d28a156c777c0085d275316a006a006a006a00a160487c0083c06c5068a4150000"
               "68bf1500006a5be88478efff83c420c6056c777c0001e9ba000000c6056c777c00008b0d30597c00e84e57efff8b4dec894d"
               "d88b158c867c008955d86a018b45d88b108b4dd8ff5258a130597c008a4809884de88b55e881e2ff00000085d27519680000"
               "a584688915000068bf1500006a5ce8756fefff83c4106a006a0068bcd47900b990167c00e84583ebff25ff00000085c0753f"
               "a130597c008a4809884de48b55e481e2ff00000085d274278b0d30597c00e85758efff8b45e08945d48b0d8c867c00894dd4"
               "6a018b55d48b028b4dd4ff50588be55dc3"),
    # draw_button_bar: a microphone button neither lit nor pressed (0x45dc is 0) with the microphone on draws its lit
    # frame, named Mic_%s_L with the bar's corner.
    (0x656f6b, "8b88dc450000898d84feffff83bd84feffff00741f83bd84feffff010f840901000083bd84feffff020f84d0010000e9f602"
               "00008b1530597c008a4209888544ffffff8b8d44ffffff81e1ff00000085c90f84cf000000"),
    (0x657045, "68c8547a00"),
    # Sprite_BBar_X1::set_mike_level keeps a new meter step at 0x47b0 and redraws the bar.
    (0x651463, "558bec51894dfc8b45fc8b4d088b90b04700003b1174428b45fc8b4d088b118990b04700006a018b45fc8b108b4dfcff5258"
               "6a018b45fc8b108b4dfcff5238508b45fc8b108b4dfcff52548b45fc8b108b4dfcff92d40200008be55dc20400"),
    # draw_button_bar switches on the step less 1 for steps 1 to 8 through the table at 0x657fe1.
    (0x65729b, "8b88b0470000898d80feffff8b9580feffff83ea01899580feffff83bd80feffff070f87080d00008b8580feffffff2485e1"
               "7f6500"),
    # The bar's constructor puts the microphone (0x45bc, 0x45c0) at 188,45 and the meter (0x45e0, 0x45e4) at 179,52
    # from a lower-left bar's corner, and the microphone (0x45c4, 0x45c8) at 17,187 and the meter (0x45e8, 0x45ec) at
    # 23,180 from an upper-left one. The pressed frames' shifts at 0x46b8 to 0x46c4 are 0.
    (0x650f7b, "c781bc450000bc0000008b55dcc782c04500002d0000008b45dcc780e0450000b30000008b4ddcc781e445000034000000"),
    (0x651239, "c781c4450000110000008b55dcc782c8450000bb0000008b45dcc780e8450000170000008b4ddcc781ec450000b4000000"),
    (0x650d0b, "c781b8460000000000008b55dcc782bc46000000000000"),
    (0x650edf, "c781c0460000000000008b55dcc782c446000000000000"),
    # FixRects: the microphone's hit rectangle at 0x4750 is the bar's corner plus the microphone's place, 0x23 (35)
    # pixels square, with the upper-left places and then the lower-left ones.
    (0x651ee0, "8b4db48b55f00391c44500008b45b48990504700008b4db48b55f40391c84500008b45b48990544700008b4db48b91504700"
               "0083c2238b45b48990584700008b4db48b915447000083c2238b45b489905c470000"),
    (0x652236, "8b4db48b55f00391bc4500008b45b48990504700008b4db48b55f40391c04500008b45b48990544700008b4db48b91504700"
               "0083c2238b45b48990584700008b4db48b915447000083c2238b45b489905c470000"),
    # RealMicLevelCB turns the engine's level into a meter step: level times 1.0, divided by 10.0, times 1.0 and 8.0
    # (LEVEL_SCALE), rounded half up through _ftol, 0 for a level of 0 or less, and hands it to set_mike_level.
    (0x507895, "0fbf45e88945ccdb45ccdc0de8ae6c00dc35c8bc6c00dc0de8ae6c00dc0d30d36c00dd55d8dc1dc88b6c00dfe0f6c441753b"
               "dd45d8e815d71a008945c8db45c8dc6dd8dc1d98ae6c00dfe0f6c401740ddd45d8e8f7d61a008945e0eb62dd45d8e8ead61a"
               "0083c0018945e0eb52dd45d8dc1dc88b6c00dfe0f6c401743bdd45d8e8cad61a008945c4db45c4dc65d8dc1d98ae6c00dfe0"
               "f6c401740ddd45d8e8acd61a008945e0eb17dd45d8e89fd61a0083e8018945e0eb07c745e0000000008b4de0894de48b158c"
               "867c008955d48d45e450"),
    # RunClicks: with the shell's left button down (0x5f6) and not just released (0x5f7) it runs the press detection,
    # and with it up the highlighting. It reads no other button.
    (0x65570f, "33d28a91f605000085d2742ea158487c0033c98a88f705000085c97402eb19c645f4008d55f4528b4d8881e9503b0000e8b6"
               "d7ffff8845fceb16c645f0008d45f0508b4d8881e9503b0000e81cebffff"),
    # do_depression_detection: a press on the microphone switches button 5 to state 2 and calls on_mic_button_pressed.
    (0x6541d2, "c785d0feffff02000000c785ccfeffff050000008b5508528d85d0feffff508d8dccfeffff518b8da4feffffe8ed46ebffc6"
               "85c8feffff018d95c8feffff528b8da4feffffe833eaffff"),
    # PetzApp::DoVoiceRec reads Bin under the engine's Directories key, and without the key or the value warns with
    # 0x4f and greys the menu's first three items. For commands 20063 and 20065 it confirms in a box, turns the
    # microphone off, disconnects and runs smart.exe from that folder or the setnote.cpl control panel.
    (0x50ca65, "558bec81ec3c020000898dccfdffffc785ecfeffff04010000c785e0fdffff000000008d85e0fdffff5068190002006a0068"
               "bcc378006802000080ff1510806c008945f8837df8007463680000a58468bc15000068bb1500006a4fe8c7c0ffff83c41068"
               "010400006a008b8dccfdffff8b513052ff15f0856c0068010400006a018b85ccfdffff8b483051ff15f0856c006801040000"
               "6a028b95ccfdffff8b423050ff15f0856c00e9470200008d8decfeffff518d95f0feffff526a006a0068e8c378008b85e0fd"
               "ffff50ff1514806c008945f8837df8007463680000a58468bc15000068bb1500006a4fe837c0ffff83c41068010400006a00"
               "8b8dccfdffff8b513052ff15f0856c0068010400006a018b85ccfdffff8b483051ff15f0856c0068010400006a028b95ccfd"
               "ffff8b423050ff15f0856c00e9b7010000c745fc000000008d8df0feffff894df48b55088995c8fdffff81bdc8fdffff5f4e"
               "0000741581bdc8fdffff614e00000f84a0000000e93b0100006a0168ecc3780068fcc378006a00ff1500866c0083f8017578"
               "a130597c008a4809888ddcfdffff8b95dcfdffff81e2ff00000085d2740b8b0d30597c00e892a8ffffa130597c008a480888"
               "8dd8fdffff8b95d8fdffff81e2ff00000085d2740b8b0d30597c00e8e1a8ffff6a64ff156c816c008d85f0feffff506894c4"
               "78008d8de8fdffff51ff15e0836c0083c40ceb05e9e7000000e9a00000006a0168a4c4780068b8c478006a00ff1500866c00"
               "83f8010f85810000008b1530597c008a42098885d4fdffff8b8dd4fdffff81e1ff00000085c9740b8b0d30597c00e8f2a7ff"
               "ff8b1530597c008a42088885d0fdffff8b8dd0fdffff81e1ff00000085c9740b8b0d30597c00e840a8ffff6a64ff156c816c"
               "006824c578008d95e8fdffff52ff15e0836c0083c408c745fc34c57800c745f400000000eb02eb426a018b45f4508b4dfc51"
               "8d95e8fdffff526860c57800a158487c008b88f007000051ff15bc846c008985e4fdffff6a64ff156c816c008b95e4fdffff"
               "8995c4fdffff8be55dc20400"),
    # DoVoiceRecPracticeDialog warns with 0x51 without the engine and 0x52 without the microphone, and otherwise
    # opens dialog 242.
    (0x51d329, "558bec83ec08a158487c0083b800080000007405e9ee0000008b0d30597c008a51088855fc8b45fc25ff00000085c0751e68"
               "0000a58468bc15000068bb1500006a51e81cb8feff83c410e9b80000008b0d30597c008a51098855f88b45f825ff00000085"
               "c0751e680000a58468bc15000068bb1500006a52e8e6b7feff83c410e9820000008b0d58487c008b910008000083c201a158"
               "487c00899000080000c605e0597c0000c605e1597c00008b0d60487c008b513083c201a160487c008950306a006852cd5100"
               "8b0d58487c008b91f00700005268f2000000a158487c008b88c807000051ff15a8866c008b1558487c008b820008000083e8"
               "018b0d58487c008981000800008be55dc3"),
    # BabySprite::HandleVoiceRecognition walks the heard phrases at 0x5468 from the newest and removes one 20 seconds
    # old unless it is among the first three. An unhandled phrase outside a custom listening context counts as
    # handled, and a word below 10000 gives a concept, kept at 0x5474 and passed to slot +0x7a0. Without a handled
    # phrase and with byte 0x51de set, it passes -2.
    (0x599b04, "558bec83ec18894de8c645f8008b45e8c78074540000ffffffff8b4de88b916c5400008955ec8b45ec83e8018945fceb098b"
               "4dfc83e901894dfc837dfc000f8ce70000008b55fcc1e2048b45e88b88685400008b541108528b45e88b108b4de8ff924c04"
               "000083f8147c1d837dfc037c178b45fc508b4de881c168540000e818f5ffffe99e0000008b4dfcc1e1048b55e88b82685400"
               "0033d28a54080c85d20f85810000008b45fcc1e0048b4de88b91685400008b4402048945f48b4de88b118b4de8ff92b40700"
               "0025ff00000085c07540817df4102700007d338b45e8508b4df451b9d0727b00e8dc47ebff8945f08b55e88b45f089827454"
               "00008b4df0518b55e88b028b4de8ff90a0070000c645f8018b4dfcc1e1048b55e88b8268540000c644080c01e906ffffff8b"
               "4df881e1ff00000085c975368b55e833c08a82de51000085c074278b4de88b118b4de8ff92b407000025ff00000085c07510"
               "6afe8b45e88b108b4de8ff92a00700008be55dc3"),
    # BabySprite::ReactToVoiceInterpretation builds goal 28, goal 36 and goal 29. A concept above 30 goes on only when
    # CustomDictionary::GetConcept knows it. Goal 36's sprite is the one at 0x5430 when its concept (+0x240) is the
    # word's, and otherwise the one that +0x9e8 finds for the concept.
    (0x59a1df, "6a1c8d8d40feffffc645fc00e867fd0000"),
    (0x599da0, "837d081e0f8eb10000008d4de0518b550852b9d0727b00e8ad45ebff25ff00000085c00f8592000000"),
    (0x59a464, "8b95b8faffff8b8230540000898590faffff8b8d90faffff8b118b8d90faffffff92400200008945b08b45b03b4508750f8b"
               "8db8faffff8b91305400008955b4837db400751b8b4508508b8db8faffff8b118b8db8faffffff92e8090000"),
    (0x59a630, "6a248d8dd4fcffffc645fc00e816f90000"),
    (0x59a889, "6a1d8d8d68fbffffc645fc00e8bdf60000"),
    # It reads the current goal's bytes 0x15d (goals 29 and 36 allowed) and 0x15e (goal 28 allowed), and clears both
    # when the baby's rectangle (+0x38) lies more than 20 pixels left, right or below the shell's (0x5c0, 0x5c8,
    # 0x5cc) or when the current goal's priority (+0x38) is 100 or more. A new goal's priority is at least 98.
    (0x599cb7, "8a805d0100008845c88b8db8faffff8b89fc4500008b95b8faffff8b82fc4500008b10ff520c8a805e0100008845cc8b8db8"
               "faffff8b118b8db8faffffff52388b08894dd08b50048955d48b4808894dd88b500c8955dca158487c008b4dd02b88c00500"
               "0083f9ec7c288b1558487c008b45d82b82c805000083f8147f148b0d58487c008b55dc2b91cc05000083fa147e08c645c800"
               "c645cc008b85b8faffff8b88fc4500008b95b8faffff8b82fc4500008b10ff520c8b40388945c4837dc4647d0f837dc4627d"
               "07c745c462000000eb08c645c800c645cc00"),
    # It switches on the concept plus 2 through the table at 0x59ab65, pinned below: -1 ends, and 1, 5 and 6 join
    # a concept above 7, which acts only above 30.
    (0x599ff9, "8b55088995acfaffff8b85acfaffff83c0028985acfaffff83bdacfaffff090f87ef0300008b8dacfaffffff248d65ab5900"),
    # Concepts -2, 0 and 2: with a 25 percent chance IncrementSoothed(1); the sound 0x6f when DramaManager's urgency of
    # variable 1 is 100, else GetACuriousSound; and, free to look, a look at the sprite at 0x53fc and the sound.
    (0x59a030, "6a198b95b8faffff8b028b8db8faffffff909403000025ff00000085c074166a018b8db8faffff8b118b8db8faffffff927c"
               "080000c745bcffffffff6a018b8db8faffff81c1c8750000e8d297ebff8945c0837dc0647509c745bc6f000000eb178b85b8"
               "faffff8b108b8db8faffffff92d00500008945bc"),
    (0x59a0a8, "837dbcff74618b85b8faffff8b108b8db8faffffff921005000085c074498b85b8faffff8b88fc530000898d34fbffff6a01"
               "8b9534fbffff528b85b8faffff8b108b8db8faffffff92880700006a018b45bc508b8db8faffff8b118b8db8faffffff92bc"
               "050000"),
    # Concept 3 calls HandleRewarded and concept 4 HandleDisciplined. Both then, free to look, look at the sprite at
    # 0x53fc: after 3 the baby giggles, after 4 it makes sound type 20.
    (0x59a114, "33c0837d08030f94c08845b88b4db881e1ff00000085c9742a6a016a008b15108c7c0052a1a0717c00508b8db8faffff8b11"
               "8b8db8faffffff92dc080000e9ee0100006a00a1108c7c00508b0da0717c00518b95b8faffff8b028b8db8faffffff90e008"
               "0000"),
    (0x59a345, "8b85b8faffff8b108b8db8faffffff921005000085c00f848c0000008b85b8faffff8b88fc530000898d18fbffff6a018b95"
               "18fbffff528b85b8faffff8b108b8db8faffffff92880700008b45b825ff00000085c074336a018b8db8faffff8b118b8db8"
               "faffffff92d4050000508b85b8faffff8b108b8db8faffffff92bc050000898594faffffeb1e6a016a148b85b8faffff8b10"
               "8b8db8faffffff92b8050000"),
    # Concept 7 calls IncrementSoothed(3).
    (0x59a3f2, "6a038b85b8faffff8b108b8db8faffffff927c080000"),
    # Goal 36 needs the microphone on (+0x528), and goal 29 needs field 0x75c4 at 0 or less.
    (0x59a4dd, "ff9228050000"),
    (0x59a822, "8b85b8faffff83b8c4750000000f8f6e020000"),
    (0x59ab65, "30a059002ba0590030a059000da4590030a0590014a1590014a159000da459000da45900f2a35900"),
    # BabyGoalReactToNo::Execute (goal 28) starts plan 31 and BabyGoalReactToSound::Execute (goal 29) plan 32.
    (0x54cb0b, "558bec83ec08894dfc8b450c8b4834894df8837df800740e837df8027e46837df8047e36eb3e8b550cc6825c010000018b45"
               "0cc6805d010000008b4d0cc6815e010000008b550cc6825f010000018b450cc740441f000000eb0a8b4d0cc7413405000000"
               "8be55dc20800"),
    (0x54cbbc, "558bec83ec08894dfc8b450c8b4834894df8837df800740e837df8027e32837df8047e22eb2a8b550cc6825c010000018b45"
               "0cc6805f010000018b4d0cc7414420000000eb0a8b550cc74234050000008be55dc20800"),
    # BabyGoalTeachingConversation::Execute (goal 36) starts plan 40, later adds goal 23 at priority 98 and sets the
    # baby's field 0x75c4 to 42.
    (0x54f09d, "8b450cc6805c010000018b4d0cc6815d010000008b550cc6825e010000008b450cc6805f010000018b4d0cc7414428000000"),
    (0x54f190, "6a626a178d8d88feffffc745fcffffffffe8b1ad0500"),
    (0x54f438, "c781c47500002a000000"),
    # VoiceRec::DefinePetNameVocabulary answers 0 and defines no word.
    (0x50730e, "558bec51894dfc33c08be55dc3"),
    # RealRecoWordCB, when field 4 is set, keeps at 0x10 the place of the first word of the vocabulary at 0x14
    # (count 0x18) whose text is the heard word's. Otherwise it keeps 1000 plus the place of the adopted baby
    # whose name (+2 of a 0x538-byte record of s_AdoptedPetLoadInfo) it is, otherwise, with byte 0xa set,
    # 10000 plus the place in the vocabulary at 0x20 (count 0x24), and otherwise -2.
    (0x507f0b, "8b55d0837a04000f8473010000c745f400000000eb098b45f483c0018945f48b4dd08b51188955e88b45f43b45e87d348b4d"
               "d08b51148b45f48b0c82518b55f86bd2188b45ec8b4c100c51e871d01a0083c40885c0750b8b55d08b45f4894210eb02ebb2"
               "8b4dd08b51188955e48b45f43b45e40f8507010000c745f400000000eb098b4df483c101894df48b15cc757c008955e08b45"
               "f43b45e07d418b4df469c9380500008b15c8757c008d440a02508b4df86bc9188b55ec8b440a0c50e8fecf1a0083c40885c0"
               "75118b4df481c1e80300008b55d0894a10eb02eba5a1cc757c008945dc8b4df43b4ddc0f858f0000008b55d033c08a420a85"
               "c07479c745f400000000eb098b4df483c101894df48b55d08b42248945d88b4df43b4dd87d398b55d08b42208b4df48b1488"
               "528b45f86bc0188b4dec8b54010c52e881cf1a0083c40885c075108b45f405102700008b4dd0894110eb02ebad8b55d08b42"
               "248945d48b4df43b4dd4750a8b55d0c74210feffffffeb0a8b45d0c74010feffffff"),
    # GetConceptForVoiceRecWordIndex answers 0 for -2 and from 10000 on. From 1000 it answers 1 when the index
    # less 1000 is the baby's own (slot +0x91c) and 2 otherwise. Any other index is compared with the number (+4)
    # of each recognized word of each entry of each concept, and the concept of the first that has it is the
    # answer, -1 without one.
    (0x44e3cd, "558bec83ec20894de0837d08fe7409817d08102700007c0733c0e90e010000817d08e80300007c34817d08102700007d2b8b"
               "45082de80300008945f86a018b4d0c8b118b4d0cff921c09000033c93b45f80f95c1418bc1e9d1000000c745fc00000000eb"
               "098b55fc83c2018955fc8b45e08b4804894dec8b55fc3b55ec0f8da7000000c745f400000000eb098b45f483c0018945f48b"
               "4dfc6bc9148b55e08b028b4c080c894de88b55f43b55e87d76c745f000000000eb098b45f083c0018945f08b4dfc6bc9148b"
               "55e08b028b55f46bd21c8b4408088b4c1008894de48b55f03b55e47d3b8b45fc6bc0148b4de08b118b4df46bc91c8b540208"
               "8b45f06bc03c8b4c0a048b5401043b550875118b45fc6bc0148b4de08b118b440204eb0feb98e967ffffffe93bffffff83c8"
               "ff8be55dc20800"),
    # ConstructDictionary reads a downloaded toy's list only when its record's flags (+0x314) hold 0x80.
    (0x44b673, "8b558c69d238050000a1c8717c0003c28945888b4d888b911403000081e28000000085d20f847c030000"),
    # It adds the text (+8) of each recognized word to the flat list at 0x28, by concept, entry and word.
    (0x44bba4, "8b45f06bc0148b8db0fcffff8b118b8d54fdffff6bc91c8b5402088b8550fdffff6bc03c8b4c0a048d540108899544fdffff"
               "8b85b0fcffff83c0288985dcfcffff8b8ddcfcffff8b510483c2018995e0fcffff8b85dcfcffff8b8de0fcffff3b48087e1e"
               "8b95e0fcffff528b8ddcfcffffe826e82300508b8ddcfcffffe89ac415008b85dcfcffff8b480483c1018b95dcfcffff894a"
               "048b85dcfcffff8b48048b95dcfcffff8b028d4c88fc898de4fcffff6a018b95e4fcffff528b8ddcfcffffe82636feff8b85"
               "e4fcffff8985e8fcffff8b8de8fcffff8b9544fdffff8911"),
    # It hands the flat list to VoiceRec::self's DefineVocabulary with type 0.
    (0x44be0f, "6a00e8ba4000008bc8c745fcffffffffe8a3ad0b00"),
    # DefineVocabulary copies the words of type 0 to 0x14 with their count at 0x18, and type 1 goes to 0x20.
    (0x506dc1, "83bd34d8ffff00741283bd34d8ffff010f8497000000e96e0100008b9538d8ffff83c21489955cd8ffff8b4510508b8d5cd8"
               "ffffe886a3f2ff8b8d5cd8ffff8b5104899560d8ffff8b450c898564d8ffff8b8d5cd8ffff8b11899568d8ffff8b8560d8ff"
               "ff8b8d60d8ffff83e901898d60d8ffff85c07e308b9568d8ffff8b8564d8ffff8b08890a8b9568d8ffff83c204899568d8ff"
               "ff8b8564d8ffff83c004898564d8ffffebb7e9dc0000008b8d38d8ffff83c120"),
    # ParseDictionaryConceptTokenFile numbers a kept baby-talk string from the counter at 0x24 and adds one, and a
    # kept recognized word from the counter at 0x20 (its +4), and copies the word's text to its +8.
    (0x44c5bd, "8b853cf6ffff8b4824898da8f7ffff8b953cf6ffff8b422483c0018b8d3cf6ffff894124"),
    (0x44c873, "8b853cf6ffff8b4820898d40f7ffff8b953cf6ffff8b422083c0018b8d3cf6ffff8941208d95f0f7ffff528d8544f7ffff50"
               "e816872600"),
    # BabySprite::HandleEvents: event 43 makes a phrase of VoiceRec::s_Self's kept word (0x10) and the shell's
    # count (0x67c) and pushes it to the heard phrases at 0x5468. Event 42 sets byte 0x51de, and events 44 to 46
    # push the word 1000 to 1002 (event + 0x3bc).
    (0x53059f, "837dd42b756e8b0d30597c008b51108995fcfdffffa158487c008b887c060000518b95fcfdffff528d4d9ce85b8706008985"
               "b4fdffff8b85b4fdffff8985b0fdffffc745fc000000008b8db0fdffff518b8dc8fdffff81c168540000e845880600c745fc"
               "ffffffffc7459c209c6c00e98bfdffff837dd42a750f8b95c8fdffffc682de51000001eb69837dd42c7c63837dd42e7f5da1"
               "58487c008b887c060000518b55d481c2bc030000528d4d8ce8d88606008985acfdffff8b85acfdffff8985a8fdffffc745fc"
               "010000008b8da8fdffff518b8dc8fdffff81c168540000e8c2870600c745fcffffffffc7458c209c6c00"),
    # DownloadInfo::LoadAll fills s_DownloadedToyz from the Toyz and the Clothes folders.
    (0x5df2e4, "6a02681ca379006824a37900b9c8717c00e83efcffff6a026834a37900683ca37900b9c8717c00e828fcffff"),
    # SortAndCheckLists sorts more than one of its 0x538-byte records with qsort and the comparison at 0x5df6d3,
    # which answers the second record's short id less the first's, so the highest id comes first.
    (0x5df5b3, "833dcc717c00017e2168d3f65d0068380500008b0dcc717c00518b15c8717c0052ff1570846c00"),
    (0x5df6d3, "558bec83ec088b45088945fc8b4d0c894df88b55fc0fbf028b4df80fbf112bc2f7d88be55dc3"),
    # DoWM_KEYDOWN accepts VK_SPACE outside shell mode 4. With the photo dialog open and the game
    # in front it asks for the default button (DM_GETDEFID) and posts WM_COMMAND with that button's ID.
    (0x50dc01, "837d0c200f85a7000000a158487c0083b894050000040f84950000008b0d60487c0033d28a512885d2747dff1548866c00"
               "3945087572a160487c008378240074678b0d60487c008b512452ff1528866c00"),
    (0x50dc52, "6a006a006800040000a160487c008b482451ff15b0856c00"),
    (0x50dc6a, "8945fc8b55fcc1ea1081e2ffff000081e2ffff000081fa4b53000075206a008b45fc25ffff00005068110100008b0d6048"
               "7c008b512452ff15cc866c00"),
    # Otherwise key down sets the photo request at +0x29. DoWM_KEYUP clears it.
    (0x50dca9, "a160487c00c6402901"),
    (0x50dcbf, "837d0c207509a160487c00c6402900"),
    # DoWM_TIMER checks the request and dialog flag and calls DoPhotoDialog with the saved kind at +0x34.
    (0x50bad1, "8b0d60487c0033d28a512985d2744ca160487c0033c98a482885c975238b1558487c008b82100a00008945e06a008b0d60"
               "487c008b5134528b4de0"),
    (0x50bb11, "a158487c0033c98a88a206000085c9750a8b1560487c00c6422900"),
    # Sprite_BBar_X1::on_pic_button_pressed pushes shell request 9 and plays no sound.
    (0x652c2b, "558bec83ec14894decc745f0090000008d45f050b9d4597c00e862c1ebff8be55dc20400"),
    # The bar's constructor puts the camera button 13 right of and 43 below the lower-left bar's top-left and 17 and 12
    # on the upright bar, and gives its pressed frame no shift (the fields at 0x464c to 0x4658).
    (0x650f2d, "c781504500000d0000008b55dcc782544500002b000000"),
    (0x6511eb, "c78158450000110000008b55dcc7825c4500000c000000"),
    (0x650cbd, "c7814c460000000000008b55dcc78250460000000000"),
    (0x650e91, "c78154460000000000008b55dcc78258460000000000"),
    # draw_button_bar reads the camera's state before the Nav button's.
    (0x65690b, "8b8870450000"), (0x656b13, "8b9194450000"),
    # do_depression_detection calls on_pic_button_pressed.
    (0x653aa3, "e883f1ffff"),
    # DoPhotoDialog moves to the next baby only for a photo of kind 1 with more than one listed, and the hand plays
    # foley sound 15 through slot +0x384 of the cursor.
    (0x505890, "837d08010f85ad0100008b8dc8feffff898d28feffff83bd28feffff010f8e94010000"),
    (0x505a47, "6aff6a0fa1a0717c008b108b0da0717c00ff9284030000"),
    # MakePictureFromRect and MakePictureFromBuffer make 8-bit bitmaps with a 40-byte header.
    (0x47c782, "c78578ffffff28000000"), (0x47c7a7, "66c745860800"), (0x47cb79, "66c745a60800"),
    # Both allocate the rows (stride times height), 0x428 bytes for the header and palette and 0xfa0 more, with
    # GlobalAlloc(0x42), GMEM_MOVEABLE and GMEM_ZEROINIT (photos-and-baby-book.md#local-files).
    (0x47c6d1, "8b45d02b45c88b4da00fafc881c128040000894de88b55e881c2a00f0000526a42ff15a4816c00"),
    (0x47cab1, "0fafc205280400008945e88b4de881c1a00f0000516a42ff15a4816c00"),
    # MakePictureFromBuffer's header: 40 bytes, the rectangle's width and height, 1 plane, 8 bits, no compression,
    # the rows' size, the rest 0. Then 0x400 bytes of palette from 0x7be940.
    (0x47cb4f, "c74598280000008b55088b45088b4a082b08894d9c8b55088b45088b4a0c2b4804894da066c745a4010066c745a60800c745a8"
               "000000008b55088b45088b4a0c2b48040faf4dc0894dacc745b000000000c745b400000000c745b800000000c745bc000000"
               "00"),
    (0x47cbdc, "c745ec000400008b45ec506840e97b008b4dcc034dd051e8f2832300"),
    # WriteDIB's file header: "BM", the block's GlobalSize plus 14, two zero words, and the bits' offset, the info
    # header's size plus 14 plus PaletteSize. Then it writes the 14 bytes and the whole block.
    (0x47691f, "66c745ec424d8b550c52ff15e8806c0083c00e8945ee66c745f2000066c745f400008b45fc8b308b4dfc51e8843a020083c404"
               "25ffff00008d54060e8955f6"),
    # OpenDIB's header reader takes a file with or without "BM", reads 0x28 bytes and goes on only for an info header
    # of 12 or 40 bytes; any other size answers no bitmap.
    (0x476e48, "3d424d0000741a"), (0x476e6d, "6a286a018d4dac51ff15d4836c0083c41083f828740733c0"),
    (0x476ea6, "837d880c7410837d88287405"), (0x476f5f, "33c0"),
    # The C runtime's start-up sets _fmode from 0x7cb98c, which the file does not store: files open in text mode.
    (0x6b516a, "ff1530836c008b0d8cb97c008908"),
    # PhotoDlgProc enables Take Another Photo with a listed baby and the other two take buttons with more than one.
    (0x5043be, "837de0000f9fc151681c0400008b550852ff156c866c0050ff1570866c0033c0837de0010f9fc050681d0400008b4d0851"
               "ff156c866c0050ff1570866c0033d2837de0010f9fc252681e040000"),
    # A take button makes itself the default button (0x401) and keeps kind 0 or, for Take All, 2 at field 0x34.
    (0x504b4f, "a160487c00c74034000000006a00681c0400006801040000"),
    (0x504be6, "a160487c00c74034000000006a00681d0400006801040000"),
    (0x504c7d, "a160487c00c74034020000006a00681e0400006801040000"),
    # The background box applies at once.
    (0x504d31, "681f0400008b4d0851ff15fc866c0085c00f95c2a158487c008890a1060000"),
    # Help opens the help file at the "Camera Button" topic (0x78aa78) through DoHelpThing with 0x101.
    (0x504d11, "c78550fdffff78aa78008b8550fdffff506801010000"),
    # CShlGlobals::CShlGlobals starts with Auto Save and the background off.
    (0x4caf54, "c682a0060000008b85ecfeffffc680a106000000"),
    # BabyPhotos::DoPhotoDialog draws the picture between OpenScreenDrawPort and CloseScreenDrawPort and pushes event
    # 38 to every character.
    # HandleEvents dispatches event 38 to the baby's empty EventCamera.
    (0x530ed5, "837dd426752b6a648b45f06bc0288b8dc8fdffff8b915854000003d0528b85c8fdffff8b108b8dc8fdffffff92b0080000"),
    (0x532313, "558bec51894dfc8be55dc20800"),
    (0x505c54, "e82f2cf7ff8b0d58487c0081c1a1060000518d55e4528d85d0feffff508b0d484c7c00e87f0affff8b8dbcfdffff8901e820"
               "2df7ff8b1560487c00c74230000000006a00a1a0717c00508b0d108c7c00516a26e8baef0e00"),
    # BabyPhotos::GetPhotoRectAndList: a sprite that GetPhotable (+0x1f4) refuses stays out, and one of toy type 19
    # joins only while the background is included (shell byte 0x6a1).
    (0x50500f, "ff92f401000025ff00000085c07502ebb76a028b45f08b4dc48b1481899554ffffff8b8554ffffff8b108b8d54ffffffff92"
               "3802000083f8137516a158487c0033c98a88a106000085c97505e977ffffff"),
    # The photo's right edge rounded up to a multiple of 4.
    (0x5052ab, "8b450c8b480881e10300008079054983c9fc4185c9741c8b550c8b42089983e20303c2c1f8028d0485040000008b4d0c8941"
               "08"),
    # XStage::DrawPicture copies the screen's rectangle with the background, and otherwise fills it with index 245 and
    # draws the listed sprites.
    (0x4f66fb, "558bec83ec14894df08b451033c98a0885c974148b550c52e8ae5cf8ff83c4048945f8e9d90000008b450c8b4804f7d9518b"
               "550c8b02f7d8508b4df08b490c8b55f08b420c8b10ff521c68f50000008b450c508b4df08b490c8b55f08b420c8b10ff5218"
               "c745fc00000000eb098b45fc83c0018945fc8b4d088b51048955f48b45fc3b45f47d4a6a008b4df08b510c528b45088b088b"
               "55fc8b04910540010000508b4d088b118b45fc8b0c8281c140010000518b55088b028b4dfc8b14888955ec8b45ec8b108b4d"
               "ecff9284000000eb9c8b450c508b4df08b490ce86b61f8ff8945f88b15384c7c0052a1384c7c00508b4df08b490c8b55f08b"
               "420c8b10ff521c8b45f88be55dc20c00"),
    # Auto Save (shell byte 0x6a0) saves under the next free BabyPix name. At the limit it warns with 0x21 and the
    # limit plus 1 (0x505ec5-0x505ece) and opens the dialog: an open one comes to the top, otherwise dialog 135.
    (0x505de2, "8b0d58487c0033d28a91a006000085d20f84f3000000833d58487c00007417a158487c0083783000750cc7859cfdffff0100"
               "0000eb0ac7859cfdffff000000008b8d9cfdffff81e1ff00000085c90f85b5000000c685dcfeffff008d95e4feffff528b8d"
               "bcfdffffe884deffff25ff00000085c074438b85bcfdffff8b08518d95e4feffff528b8dbcfdffffe879ddffff8b85bcfdff"
               "ff833800741b8b8dbcfdffff8b1152ff15f0806c008b85bcfdffffc70000000000eb508b0d60487c008a51288895b0feffff"
               "a160487c00c64028016a406889150000688c1500008b0d60487c008b512c83c201526a21e8592d000083c414a160487c008a"
               "8db0feffff884828c685dcfeffff018b95dcfeffff81e2ff00000085d20f8482000000a160487c0033c98a482885c9742e8b"
               "1560487c008b422450ff15a8856c006a0168560400008b0d60487c008b5124528b8dbcfdffffe8c8dbffffeb468b85c8feff"
               "ff8985e0fdffff8b8de0fdffff5168986050008b1558487c008b82f0070000506887000000"),
    # BabyPhotos::GetUniquePhotoName creates BabyPix and tries babyz0.bmp on until a name is free or 50 past the
    # limit, then accepts the number only below the limit at 0x2c of the dialog globals (0x503d8f-0x503d9e).
    (0x503cd3, "558bec81ec0c010000898df4feffffa158487c0083c038506834a978008d8dfcfeffff51ff15e0836c0083c40c6a008d95fc"
               "feffff52ff1560816c0066c745fc0000eb0c668b45fc66050100668945fc0fbf4dfc518b1558487c0083c238526844a97800"
               "8b450850ff15e0836c0083c410685ca978008b4d0851ff15e4836c0083c4088985f8feffff83bdf8feffff007502eb288b95"
               "f8feffff52ff15f4836c0083c4040fbf45fc8b0d60487c008b512c83c2323bc27502eb02eb880fbf45fc8b0d60487c0033d2"
               "3b412c0f9cc28ac28be55dc20400"),
    # CDlgGlobals::CDlgGlobals sets the limit to 256.
    (0x4cd739, "c7412c00010000"),
    # The Babyz menu's Open Baby Book... opens the book chooser only while no book, photo chooser or book chooser
    # is open.
    (0x50c9d8, "558bec83ec106800c37800e84869f3ff83c404a160487c008b4870894dfc8b4dfce8a702ffff25ff00000085c0745a8b1560"
               "487c008b427c8945f88b4df8e80660ffff25ff00000085c0743d8b0d60487c008b51748955f48b4df4e83951ffff25ff0000"
               "0085c074206820c37800e8e568f3ff83c404a160487c008b4874894df08b4df0e8ce53ffff8be55dc3"),
    # ChooseBabyBook::initialize_list_box lists the adopted babies' names, then the other books, and chooses the first.
    (0x501d9e, "558bec81ec0c010000898df4feffffa1cc757c008945fcc785f8feffff00000000eb0f8b8df8feffff83c101898df8feffff"
               "8b95f8feffff3b55fc7d3a8b85f8feffff69c0380500008b0dc8757c008d540102528d85fcfeffff50e8c2311b0083c4088d"
               "8dfcfeffff518b8df4feffffe8a5fdffffebac8b8df4feffffe833feffff8b8df4feffffe8e9fdffff8be55dc3"),
    # BabyBook::start_baby_book opens dialog 199 with DialogBoxParamA.
    (0x4fd1fe, "558bec51894dfc8b45fc33c98a480185c97402eb468b55fcc6420101a160487c008b483083c1018b1560487c00894a306a00"
               "687c055000a158487c008b88f40700005168c70000008b1558487c008b82c807000050ff15a8866c008be55dc3"),
    # BabyBook::get_baby_book_file_name: <game>\Baby Book\<name>\<name>.babybook.
    (0x4fcd9e, "558bec51894dfca158487c0083c038508b4d0851e809821b0083c40868549978008b550852e80a821b0083c4086858997800"
               "8b450850e8f9811b0083c40868649978008b4d0851e8e8811b0083c4088b55fc83c202528b450850e8d5811b0083c4086868"
               "9978008b4d0851e8c4811b0083c4088b55fc83c202528b450850e8b1811b0083c408686c9978008b4d0851e8a0811b0083c4"
               "088be55dc20400"),
    # strip_snapshot_filename_flag: a photo name that starts with 0xa7 follows the book's folder.
    (0x4fd91c, "558bec51894dfc8b45fc83b81ca80600000f8c810000008b4dfc8b911ca80600c1e2088b45fc0fbe8c101c04000083f9a775"
               "428b5508528b4dfce8dbf3ffff68bc9978008b450850e869761b0083c4088b4dfc8b911ca80600c1e2088b45fc8d8c101d04"
               "0000518b550852e846761b0083c408eb238b45fc8b881ca80600c1e1088b55fc8d840a1c040000508b4d0851e80f761b0083"
               "c4088be55dc20400"),
    # read_in_all_data_from_file reads the photo's name, the caption up to 0xa4 and the line of @ for at most 100
    # pages, and write_out_all_data_to_file writes them back.
    (0x4fcec4, "558bec51894dfc8b4dfce87d0200008b45fc8b880404000051ff15e8836c0083c4048b55fcc78208040000000000008b45fc"
               "8b8808040000c1e1088b55fc8d840a1c0400005068789978008b4dfc8b910404000052ff1584836c0083c40c83f8ff0f8485"
               "0000008b45fc83b808040000647d798b4dfc8b9108040000c1e20c8b45fc8d8c101c6800005168809978008b55fc8b820404"
               "000050ff1584836c0083c40c68889978008b4dfc8b910404000052ff1584836c0083c408688c9978008b45fc8b8804040000"
               "51ff1584836c0083c4088b55fc8b820804000083c0018b4dfc898108040000e943ffffff8b55fc8b820404000050ff15f483"
               "6c0083c4048be55dc3"),
    (0x4fcfc7, "558bec83ec08894df8c745fc000000008b4df8e8d90100008b45f88b880404000051ff15e8836c0083c4048b55f88b45fc3b"
               "82080400007d788b4dfcc1e1088b55f88d840a1c0400005068989978008b4df88b910404000052ff1520836c0083c40c8b45"
               "fcc1e00c8b4df88d94011c68000052689c9978008b45f88b880404000051ff1520836c0083c40c68a49978008b55f88b8204"
               "04000050ff1520836c0083c4088b4dfc83c101894dfce97affffff8b55f88b820404000050ff15f4836c0083c4048be55dc3"),
    # open_baby_book_data_file_for_reading opens an existing book with r+ and creates a missing one with w+.
    (0x4fd150, "558bec51894dfc8b45fc050203000050e89207f8ff83c40425ff00000085c0752368b09978008b4dfc81c10203000051ff15"
               "e4836c0083c4088b55fc898204040000eb2068b49978008b45fc050203000050ff15e4836c0083c4088b4dfc898104040000"
               "8be55dc3"),
    # get_baby_photo_directory_name: the game's folder and \BabyPix\.
    (0x4fccbf, "558bec51894dfca158487c0083c038508b4d0851e8e8821b0083c40868249978008b550852e8e9821b0083c4088be55dc204"
               "00"),
    # update_photograph draws bitmap 205 for a photo whose file is missing.
    (0x4fdd0d, "6a0068cd0000008b4d08518d95ccfeffff528b8dc0feffffe88bfdffff"),
    # update_scotch_tape_corners returns at once: no tape is drawn.
    (0x4fdbfc, "558bec51894dfc8be55dc21400"),
    # load_baby_book sets the cover, names the book's folders and file and reads the file into the pages it holds,
    # which it does not clear first.
    (0x4fd293, "558bec51894dfc8b45fcc7801ca80600ffffffff8b4d08518b55fc83c20252e8097d1b0083c4088b45fc0502010000508b4d"
               "fce827faffff8b4dfc81c102020000518b4dfce859faffff8b55fc81c202030000528b4dfce8affaffff8b4dfce8b2fbffff"
               "8b4dfce8c5fbffff8b45fcc7801ca80600ffffffff8be55dc20400"),
    # update_title_text formats string 7869 with "Baby Book" and the baby's name.
    (0x4fe1a6, "558bec81ec88010000898d78feffff68800000008d857cffffff5068bd1e00008b0d58487c008b91c807000052ff15c8866c"
               "008b8578feffff83c0025068c09978008d8d7cffffff518d957cfeffff52ff15e0836c0083c4106a008b450850ff154c806c"
               "008b8d78feffff8b9178a90600528b450850ff15a4806c006a016a0168d40400008b4d08518b9578feffff8b8220a8060050"
               "8d8d7cfeffff518b9578feffff8b8278a9060050e83560020083c41c8be55dc20400"),
    # BabyBook::handle_menu_command runs commands 20051 to 20062 through the table at 0x501480.
    (0x5013a2, "558bec83ec08894dfc8b45fcc68028a8060000ff15d8856c008b4dfc33d28a9124a9060085d20f85aa0000008b450c8945f8"
               "8b4df881e9534e0000894df8837df80b0f87800000008b55f8ff2495801450008b450850ff15c4856c008b4dfce8ddbdffff"
               "eb628b4dfce8ccf6ffffeb588b4dfce8c7faffffeb4e8b4dfce8fef8ffffeb448b4dfce8e4beffffeb3a8b4dfce836bfffff"
               "eb308b4dfce88fbcffffeb268b4dfce8c8bcffffeb1c8b4dfce89ffcffffeb128b4dfce8e6fcffffeb088b4dfce8a3fbffff"
               "6a006a008b4d0851ff1504866c0032c08be55dc20c00"),
    # on_add_baby_book_page_to_end: a book of 100 pages shows warning 100. Otherwise it asks for a bitmap with string
    # 7874 and adds it at the end with the caption string 7868.
    (0x500ee1, "558bec81ec14030000898decfcffff8b85ecfcffff83b8080400006475436a6468389b78008d8d74fdffff51ff15e0836c00"
               "83c40c6a10688915000068c51500008d9574fdffff528b85ecfcffff83c002506a64e84f7e000083c418e9c70000008d8d00"
               "ffffff518b8decfcffffe86bbdffff68800000008d957cfeffff5268c21e0000a158487c008b88c807000051ff15c8866c00"
               "6a018b95ecfcffff8b8220a8060050683c9b78008d8d7cfeffff518d9500ffffff528d857cfdffff508b8decfcffffe80603"
               "000025ff00000085c0745568800000008d8df0fcffff5168bc1e00008b1558487c008b82c807000050ff15c8866c006a008d"
               "8df0fcffff518d957cfdffff528b8decfcffffe8eadbffff8b8decfcffffe816c1ffff8b8decfcffffe8fadaffff8be55dc3"),
    # Put in Babybook passes single=true for take kind 0. Take Other keeps 0, Take All keeps 2.
    # The multiple route opens dialog 201 and puts string 7868 in the edit control 1230.
    (0x504b13, "837a34000f94c0"), (0x504beb, "c7403400000000"), (0x504c82, "c7403402000000"),
    (0x502e55, "85c0740a8b4dfc"), (0x502e8b, "68c9000000"), (0x502ed9, "68bc1e0000"), (0x502ef7, "68ce040000"),
    # Add Photo checks LB_GETSELCOUNT on list 1240, returns on zero, takes up to ten indices and
    # one caption in a 4096-byte buffer, and asks for the text at each selected index (LB_GETTEXT).
    (0x503158, "689001000068d8040000"), (0x503174, "837dfc000f84c0010000"), (0x503185, "6a0a689101000068d8040000"),
    (0x5031a0, "68001000008d95fcefffff5268ce040000"), (0x5031ff, "688901000068d8040000"),
    (0x4feb7e, "83b908040000647d16"),  # A full book warns instead of taking page 101.
    # Selection count > 0 enables Add Photo. Add to all baby books selects the whole list
    # (LB_SELITEMRANGE). The button dispatch tests 1232, 1233 and 1234 in that order.
    (0x50336a, "837dfc000f9fc25268d1040000"), (0x5033b9, "6a01689b01000068d8040000"),
    (0x503572, "817ddcd00400007414817ddcd10400007415817ddcd20400007416"),
    # add_single_baby_photo saves the photo under the baby's next free name in its book's folder, closes the photo
    # dialog, adds a page with the caption string 7868 and opens the book at its last page when no book or chooser
    # is open.
    (0x502f1c, "558bec81ecac030000898d54fcffffa158487c008b88e4050000898dfcfeffff8b95fcfeffff899574fcffff8b8574fcffff"
               "05123e0000508d8d00ffffff51e860201b0083c4088d9500ffffff528d85fcfdffff508d8d78fcffff518b8d54fcffffe889"
               "fdffff8b1558487c008b82100a0000898570fcffff8b8d54fcffff8b5104528d8578fcffff508b8d70fcffffe83b0c00008b"
               "0d58487c008b91100a000089956cfcffff8b856cfcffff8b4804898d68fcffff8b9568fcffff52ff15c4856c006880000000"
               "8d8578fdffff5068bc1e00008b0d58487c008b91c807000052ff15c8866c00a160487c008b4870898d64fcffff6a018d9500"
               "ffffff528d8578fdffff508d8dfcfdffff518b8d64fcffffe833bbffff8b1560487c008b4270898560fcffff8b8d60fcffff"
               "e8589cffff25ff00000085c074438b0d60487c008b517489955cfcffff8b8d5cfcffffe801ebffff25ff00000085c07420a1"
               "60487c008b4870898d58fcffff8d9500ffffff528b8d58fcffffe8c4a1ffff8b8554fcffffc64008008be55dc3"),
    # get_unique_photo_filename_for_baby creates the book's folders and takes the first free "<name> - N.bmp" from 1.
    (0x502d0c, "558bec81ec0c010000898df4feffff686ca57800a158487c0083c038506878a578008d8dfcfeffff51ff15e0836c0083c410"
               "6a008d95fcfeffff52ff1560816c008b4510506880a578008b0d58487c0083c13851688ca578008d95fcfeffff52ff15e083"
               "6c0083c4146a008d85fcfeffff50ff1560816c0066c745fc0100eb0c668b4dfc6683c10166894dfc6898a578000fbf55fc52"
               "8b45105068a0a578008b4d0c51ff15e0836c0083c41468aca578000fbf55fc528b4510508b4d105168b4a578008b1558487c"
               "0083c2385268c0a578008b450850ff15e0836c0083c42068d4a578008b4d0851ff15e4836c0083c4088985f8feffff83bdf8"
               "feffff007502eb158b95f8feffff52ff15f4836c0083c404e969ffffff8be55dc20c00"),
    # add_new_page_to_end_of_book keeps the caption and the photo's name, with 0xa7 before a name in the book's
    # folder.
    (0x4febdd, "558bec51894dfc8b4dfce8780a00008b450c508b4dfc8b9108040000c1e20c8b45fc8d8c101c68000051e8b4631b0083c408"
               "8b551081e2ff00000085d2742b8b45085068049b78008b4dfc8b9108040000c1e2088b45fc8d8c101c04000051ff15e0836c"
               "0083c40ceb298b55085268089b78008b45fc8b8808040000c1e1088b55fc8d840a1c04000050ff15e0836c0083c40c8b4dfc"
               "8b910804000083c2018b45fc8990080400008be55dc20c00"),
    # on_move_baby_book_page: a book of 100 pages shows warning 0x66 with "100".
    (0x500af5, "83b8080400006475396a6468189b78008d8deceeffff51ff15e0836c0083c40c6a10688915000068c71500008d95eceeffff"
               "526a66e8ac810000"),
    # goto_baby_book_page sets the page when the book has pages and then always sets -1, the cover, so Insert Page
    # and Move Page show the cover. goto_first_page sets the cover in both branches.
    (0x4fd08f, "558bec51894dfc8b4dfce8c62500008b45fc83b80804000000740c8b4dfc8b550889911ca806008b45fcc7801ca80600ffff"
               "ffff8b4dfce8381a00008be55dc20400"),
    (0x4fd0d1, "558bec51894dfc8b4dfce8842500008b45fc83b80804000000740f8b4dfcc7811ca80600ffffffffeb0d8b55fcc7821ca806"
               "00ffffffff8b4dfce8f31900008be55dc3"),
    # update_photograph paints the photo into control 1215 with stretch type 3: its own size in the middle when it
    # fits, else shrunk to fit with its proportions kept.
    (0x4fdc8f, "6a006a006a006a006a006a036a0068bf0400008b5508528b85c0feffff8b8820a80600518b95ecfeffff528d85dcfeffff50"
               "e84a6d0200"),
    # update_page_navigation_info_text writes in control 1234, centred on one line (DrawText flags 0x25): string
    # 7870 with the page and the count, 7871 for a book without pages, 7872 on the cover.
    (0x4fe2c6, "68d2040000"), (0x4fe33b, "68be1e0000"), (0x4fe39d, "6a25"), (0x4fe40c, "68bf1e0000"),
    (0x4fe450, "6a25"), (0x4fe4ac, "68c01e0000"), (0x4fe4fd, "6a25"),
    # ChooseBabyBook::on_initialize_choose_baby_book_dialog_box enables OK (1245) and presses it at once when the
    # list (1243) holds one book.
    (0x501ee4, "558bec83ec08894df88b45f88b4d0889088b4df8e8a1feffff6a0168dd0400008b4df8e87ffcffff6a006a00688b01000068"
               "db0400008b55f88b0250ff15e8856c008945fc837dfc0175088b4df8e8470000008be55dc20400"),
    # Oberon::InitOberon keeps the song table at 0x7c8b48, reads it (FUN_0067436a) and adds the new songs
    # (FUN_00674b7f). KillOberon writes it back (FUN_00675106).
    (0x5f2604, "a3488b7c008b0d488b7c00e8561d08008b0d488b7c00e860250800"),
    (0x5f276a, "833d488b7c0000740b8b0d488b7c00e888290800"),
    # FUN_0067436a reads the three Record Color Table values and keeps each song whose file is in Resource\Songz.
    (0x67436a, "558bec6aff68015b6c0064a100000000506489250000000081ec48020000898dc0fdffff6a006a036a048d45ec506810fd6d"
               "00b990167c00e8d059e5ff25ff00000085c00f841b060000837dec000f84110600008b4decc1e10751e8dac8e2ff83c40489"
               "8554feffff8b9554feffff8955f06a006a038b45ecc1e007508b4df0516810fc6d00b990167c00e87d59e5ff8b55ecc1e202"
               "52e89ec8e2ff83c404898550feffff8b8550feffff8945e86a006a038b4decc1e102518b55e8526890fc6d00b990167c00e8"
               "4159e5ff68c0917a0068c8917a0068d0917a0068e0917a008d855cfeffff50ff15e0836c0083c414c78534feffff3c9e6c00"
               "8d8d5cfeffff898d38feffffc7853cfeffff00000000c78534feffff449e6c008d9534feffff526a02e820acf6ff83c40889"
               "8560ffffffc7855cffffff00000000eb0f8b855cffffff83c00189855cffffff8b8d5cffffff3b4dec0f8dda0400008b1558"
               "487c0083c238528d8564ffffff50e8e50a040083c40868e8917a008d8d64ffffff51e8e30a040083c4088b955cffffffc1e2"
               "078b45f003c2508d8d64ffffff51e8c50a040083c4088d9564ffffff52e8db93e0ff83c40425ff00000085c00f846e040000"
               "6884000000e86ec7e2ff83c404898548feffffc745fc0000000083bd48feffff0074138b8d48feffffe81e67fcff8985bcfd"
               "ffffeb0ac785bcfdffff000000008b85bcfdffff89854cfeffffc745fcffffffff8b8d4cfeffff898d58feffff8b9558feff"
               "ff8b855cffffff8b4de88b04818982800000008b8d5cffffffc1e1078b55f003d1528b8558feffff50e8020a040083c4086a"
               "2e8b8d58feffff51ff1568846c0083c4088945e48b95c0fdffff83c20c899500feffff8b8500feffff8b480483c101898d10"
               "feffff8b9500feffff8b8510feffff3b42080f8eb10000008b8d10feffff898d14feffff8b9500feffff8b4208d1e0898524"
               "feffffc78520feffff010000008b8d20feffff3b8d24feffff7e0e8d9520feffff8995b8fdffffeb0c8d8524feffff8985b8"
               "fdffff8b8db8fdffff898d1cfeffff8b951cfeffff8b8514feffff3b027e0e8d8d14feffff898db4fdffffeb0c8b951cfeff"
               "ff8995b4fdffff8b85b4fdffff898518feffff8b8d18feffff8b11899528feffff8b8528feffff508b8d00feffffe8033af3"
               "ff8b8d00feffff8b510483c2018b8500feffff8950048b8d00feffff8b51048b8500feffff8b088d5491fc89952cfeffffc7"
               "8504feffff010000008b852cfeffff898508feffff8b8d04feffffc1e102516a008b9508feffff52e88d08040083c40ceb0f"
               "8b8508feffff83c004898508feffff8b8d04feffff8b9504feffff83ea01899504feffff85c9740e8b8508feffff89850cfe"
               "ffffebca8b8d2cfeffff898d30feffff8b9530feffff8b8560ffffff89028b8dc0fdffff8b510483c2018995d0fdffff8b85"
               "c0fdffff8b8dd0fdffff3b48080f8e500100008b95d0fdffff8995e0fdffff8b85c0fdffff8b4808d1e1898df0fdffffc785"
               "ecfdffff010000008b95ecfdffff3b95f0fdffff7e0e8d85ecfdffff8985b0fdffffeb0c8d8df0fdffff898db0fdffff8b95"
               "b0fdffff8995e8fdffff8b85e8fdffff8b8de0fdffff3b087e0e8d95e0fdffff8995acfdffffeb0c8b85e8fdffff8985acfd"
               "ffff8b8dacfdffff898de4fdffff8b95e4fdffff8b028985f4fdffff8b8dc0fdffff8b118995dcfdffff8b85c0fdffff8b8d"
               "f4fdffff8948088b95c0fdffff8b42088985d4fdffff8b8dd4fdffffc1e10251e833c4e2ff83c4048985d8fdffff8b95c0fd"
               "ffff8b85d8fdffff89028b8dc0fdffff8b5104528b85c0fdffff8b08518b8dc0fdffffe8eaa9dbff8b95c0fdffff8b420450"
               "8b8ddcfdffff518b95c0fdffff8b02508b8dc0fdffffe855f0e8ff8b8dc0fdffff8b5104528d85dcfdffff508b8dc0fdffff"
               "e8e91b00008b8dc0fdffff8b510483c2018b85c0fdffff8950048b8dc0fdffff8b51048b85c0fdffff8b088d5491fc8995f8"
               "fdffffc785c4fdffff010000008b85f8fdffff8985c8fdffff8b8dc4fdffffc1e102516a008b95c8fdffff52e86306040083"
               "c40ceb0f8b85c8fdffff83c0048985c8fdffff8b8dc4fdffff8b95c4fdffff83ea018995c4fdffff85c9740e8b85c8fdffff"
               "8985ccfdffffebca8b8df8fdffff898dfcfdffff8b95fcfdffff8b8558feffff8902e908fbffff8b4df0898d44feffff8b95"
               "44feffff52e801c3e2ff83c4048b45e8898540feffff8b8d40feffff51e8e9c2e2ff83c4048b4df464890d000000008be55d"
               "c3"),
    # FUN_00674b7f adds each *.mid of \Resource\Songz whose name the table lacks (FUN_006749dd) with the colour that
    # FUN_00674a3e picks: the least used of the 20, a random one among ties.
    (0x674b7f, "558bec6aff68225b6c0064a100000000506489250000000081ec40020000898dc8fdffff68fc917a006804927a00680c927a"
               "00681c927a008d85d8feffff50ff15e0836c0083c414c78540feffff3c9e6c008d8dd8feffff898d44feffffc78548feffff"
               "00000000c78540feffff449e6c008d9540feffff526a02e8b3a4f6ff83c4088945dc8d4de0e88b57e5ffc745fc000000006a"
               "006824927a00682c927a008d4de0e86e58e5ffc745d800000000eb098b45d883c0018945d88b4de8898d3cfeffff8b55d83b"
               "953cfeffff0f8d970400008d8558feffff508b4dd8518d4de0e8bf59e5ff8b95c8fdffff528d8558feffff50e865fdffff83"
               "c40825ff00000085c00f855c0400006884000000e812c0e2ff83c40489854cfeffffc645fc0183bd4cfeffff0074138b8d4c"
               "feffffe8c55ffcff8985c4fdffffeb0ac785c4fdffff000000008b8dc4fdffff898d50feffffc645fc008b9550feffff8995"
               "54feffff8b8dc8fdffffe852fdffff8b8d54feffff8981800000008d9558feffff528b8554feffff50e8b502040083c4086a"
               "2e8b8d54feffff51ff1568846c0083c4088945f08b95c8fdffff83c20c899508feffff8b8508feffff8b480483c101898d18"
               "feffff8b9508feffff8b8518feffff3b42080f8eb10000008b8d18feffff898d1cfeffff8b9508feffff8b4208d1e089852c"
               "feffffc78528feffff010000008b8d28feffff3b8d2cfeffff7e0e8d9528feffff8995c0fdffffeb0c8d852cfeffff8985c0"
               "fdffff8b8dc0fdffff898d24feffff8b9524feffff8b851cfeffff3b027e0e8d8d1cfeffff898dbcfdffffeb0c8b9524feff"
               "ff8995bcfdffff8b85bcfdffff898520feffff8b8d20feffff8b11899530feffff8b8530feffff508b8d08feffffe8b632f3"
               "ff8b8d08feffff8b510483c2018b8508feffff8950048b8d08feffff8b51048b8508feffff8b088d5491fc899534feffffc7"
               "850cfeffff010000008b8534feffff898510feffff8b8d0cfeffffc1e102516a008b9510feffff52e84001040083c40ceb0f"
               "8b8510feffff83c004898510feffff8b8d0cfeffff8b950cfeffff83ea0189950cfeffff85c9740e8b8510feffff898514fe"
               "ffffebca8b8d34feffff898d38feffff8b9538feffff8b45dc89028b8dc8fdffff8b510483c2018995d8fdffff8b85c8fdff"
               "ff8b8dd8fdffff3b48080f8e500100008b95d8fdffff8995e8fdffff8b85c8fdffff8b4808d1e1898df8fdffffc785f4fdff"
               "ff010000008b95f4fdffff3b95f8fdffff7e0e8d85f4fdffff8985b8fdffffeb0c8d8df8fdffff898db8fdffff8b95b8fdff"
               "ff8995f0fdffff8b85f0fdffff8b8de8fdffff3b087e0e8d95e8fdffff8995b4fdffffeb0c8b85f0fdffff8985b4fdffff8b"
               "8db4fdffff898decfdffff8b95ecfdffff8b028985fcfdffff8b8dc8fdffff8b118995e4fdffff8b85c8fdffff8b8dfcfdff"
               "ff8948088b95c8fdffff8b42088985dcfdffff8b8ddcfdffffc1e10251e8e9bce2ff83c4048985e0fdffff8b95c8fdffff8b"
               "85e0fdffff89028b8dc8fdffff8b5104528b85c8fdffff8b08518b8dc8fdffffe8a0a2dbff8b95c8fdffff8b4204508b8de4"
               "fdffff518b95c8fdffff8b02508b8dc8fdffffe80be9e8ff8b8dc8fdffff8b5104528d85e4fdffff508b8dc8fdffffe89f14"
               "00008b8dc8fdffff8b510483c2018b85c8fdffff8950048b8dc8fdffff8b51048b85c8fdffff8b088d5491fc899500feffff"
               "c785ccfdffff010000008b8500feffff8985d0fdffff8b8dccfdffffc1e102516a008b95d0fdffff52e819ff030083c40ceb"
               "0f8b85d0fdffff83c0048985d0fdffff8b8dccfdffff8b95ccfdffff83ea018995ccfdffff85c9740e8b85d0fdffff8985d4"
               "fdffffebca8b8d00feffff898d04feffff8b9504feffff8b8554feffff8902e948fbffffc745fcffffffff8d4de0e80553e5"
               "ff8b4df464890d000000008be55dc3"),
    (0x6749dd, "558bec83ec0cc645f4008b450c8b4804894df8c745fc000000008b55f481e2ff00000085d275338b45fc3b45f87d2b8b4d08"
               "518b550c8b028b4dfc8b148852e8ab05040083c408f7d81bc0408845f48b45fc83c0018945fcebc08a45f48be55dc3"),
    (0x674a3e, "558bec81ecbc000000898d4cffffff8b854cffffff8b4804894da8c745a000000000eb098b55a083c2018955a0837da0147d"
               "0d8b45a0c74485b000000000ebe4c745a000000000eb098b4da083c101894da08b55a03b55a87d338b854cffffff8b088b55"
               "a08b04918b88800000008d548db0899548ffffff8b8548ffffff8b0883c1018b9548ffffff890aebbcc745a4000000008b45"
               "a88945acc745a000000000eb098b4da083c101894da0837da0147d4c8b55a08b4495b03b45ac7d1c8b4da08b548db08955ac"
               "8b45a0898550ffffffc745a401000000eb228b4da08b548db03b55ac75168b45a48b4da0898c8550ffffff8b55a483c20189"
               "55a4eba5837da400741cff152c846c00c1f80299f77da48b849550ffffff898544ffffffeb17ff152c846c00c1f80299b914"
               "000000f7f9899544ffffff8b8544ffffff8be55dc3"),
    # FUN_00675106 sets the three Record Color Table values.
    (0x675106, "558bec83ec2c894dd48b45d48b4804894dd88b55d88955ec8b45ecc1e00750e87abbe2ff83c4048945e88b4de8894dfc8b55"
               "ecc1e20252e862bbe2ff83c4048945e48b45e48945f0c745f800000000c745f400000000eb098b4df483c101894df48b55f4"
               "3b55ec7d3a8b45d48b088b55f48b04918945f88b4df8518b55f4c1e2078b45fc03c250e82efe030083c4088b4df48b55f08b"
               "45f88b808000000089048aebb56a036a048d4dec516810fd6d00b990167c00e87748e5ff6a038b55ecc1e207528b45fc5068"
               "10fc6d00b990167c00e85b48e5ff6a038b4decc1e102518b55f0526890fc6d00b990167c00e83f48e5ff8b45fc8945e08b4d"
               "e051e8aebae2ff83c4048b55f08955dc8b45dc50e89cbae2ff83c4048be55dc3"),
    # AlpoSprite::GetSessionID reads field 0x3e10.
    (0x40f240, "558bec51894dfc8b45fc668b80103e00008be55dc3"),
    # InitToyExtraCode sets adjective 2, the toy type, to 47 for the Record Player and 48 for a record.
    (0x639db2, "6a2f6a028b4dfc8b118b4dfcff923c020000"),
    (0x63bef8, "6a306a028b4dfc8b118b4dfcff923c020000"),
    # Sprite_Record_Player_X1::start_playing: with the song's file it plays foley sound 5, then a WAV song through
    # PlaySoundA with flags 0x2200b, or a MIDI song through DirectMusic while the engine exists, pushes the needle's
    # Playing group and event 17. Without the file, the record marks itself for deletion and leaves, and the player
    # stops.
    (0x6392f8, "558bec81ec0c020000898df8fdffff8b85f8fdffff8b8834450000898d2cfeffff8b952cfeffff81c22c45000052e88c1c00"
               "0083c40425ff00000085c00f85e80000008b8528feffff8985f4fdffff8b8df8fdffff8b91344500008995f4fdffff6a018b"
               "85f4fdffff8b108b8df4fdffffff527cc7851cfeffff000000008b85f8fdffff0528450000898520feffff8b8d20feffff8b"
               "951cfeffff3b510c747b8b8520feffff8b480433d23b8d20feffff0f95c281e2ff00000085d2740b8b8d20feffffe8efbedc"
               "ff8b8520feffff8b8d1cfeffff89480c83bd1cfeffff00743a8b951cfeffff8b82300100008b48048b951cfeffff8d840a30"
               "010000898524feffff8b8d24feffff518b9520feffff8b028b8d20feffffff50048b8df8fdffffe815020000e90c0200006a"
               "ff6a058b8df8fdffff8b118b8df8fdffffff92840300008d85bcfeffff506844010000ff1558816c0068e4367a008d8dbcfe"
               "ffff51e874bb070083c4088b95f8fdffff8b8234450000898518feffff6a2e8b8d18feffff81c12c45000051ff1568846c00"
               "83c40883c001508d95b0feffff52e825bb070083c40868f4367a008d85b0feffff50e81dbb070083c40885c075648b8df8fd"
               "ffffc78150450000000000008b95f8fdffff8b8234450000898514feffff8b8d14feffff81c12c450000518d95bcfeffff52"
               "68f8367a008d8530feffff50ff15e0836c0083c410680b2002006a008d8d30feffff51ff1514876c00e9890000008b95f8fd"
               "ffffc7825045000001000000a158487c008b880c0a0000898d10feffff83bd10feffff00745f8b95f8fdffff8b8234450000"
               "89850cfeffff8b0d58487c008b910c0a0000899508feffff8b850cfeffff052c450000508d8dbcfeffff518b8d08feffffe8"
               "1897e1ff8b1558487c008b820c0a0000898504feffff8b8d04feffffe85692e1ff8b8df8fdffff8b91544500008b82b44400"
               "00898500feffff6a008b8d00feffffe8571ee7ff8b8df8fdffff8b91544500008b82b44400008985fcfdffff6800377a008b"
               "8dfcfdffffe8831ae7ff0fbfc885c97c1e6a006800377a008b8dfcfdffffe86a1ae7ff508b8dfcfdffffe8821ce7ff6a008b"
               "15108c7c00528b85f8fdffff506a11e83ab6fbff83c4108be55dc3"),
    # Sprite_Record_Player_X1::RunUpdate pushes event 13 about the player to every character while it plays and the
    # shell counter at 0x67c is a multiple of 98.
    (0x639b14, "ff92f403000025ff00000085c07433a158487c008b807c06000099b962000000f7f985d2751c6a008b15108c7c00528b45fc"
               "2d503b0000506a0de813b1fbff"),
    # Its RunClicks plays the song again with a free hand, the player in a room, a right press that is new in this
    # update (shell byte 0x5ec set and 0x5ed clear) inside the player's rectangle, a record on the player at 0x4534 and
    # GetPlaying false.
    (0x639b9b, "a174857c008945fc837dfc000f85590100008b0d84857c00894df8837df8000f85460100008b55c881ea503b00008955ec8b"
               "45ec8b88f0430000894df4837df400742b8b55ec8b82f04300008945f06a0068d0b877006848b777006a008b4df051e8ddb3"
               "070083c4148945c4eb07c745c400000000837dc4000f84ec0000008b1558487c0033c08a82ec05000085c00f84d60000008b"
               "0d58487c0033d28a91ed05000085d27405e9bf00000033c0c1e0038b0d58487c008d9401140600008955e48b4dc881e9503b"
               "00008b45c88b90b0c4ffffff52388945e88b45e48b4de88b103b117c328b45e48b4de88b103b51087d258b45e48b4de88b50"
               "043b51047c178b45e48b4de88b50043b510c7d09c745c001000000eb07c745c0000000008b45c025ff00000085c074418b4d"
               "c88b91e40900008955e0837de000742f8b4dc881e9503b00008b45c88b90b0c4ffffff92f403000025ff00000085c0750e8b"
               "4dc881e9503b0000e8f2f5ffff"),
    # PetzApp::DoWM_RBUTTONDOWN sets byte 0x21. PrepareDrawFrame moves shell bytes 0x5ec to 0x5f4 up one place and
    # copies byte 0x21 to 0x5ec.
    (0x50db55, "8b45fcc6402101"),
    (0x50ae79, "8b1558487c000355f4a158487c000345f48a88eb050000888aec050000"),
    (0x50af52, "8b0d58487c008b55b48a42218881ec050000"),
    # Both constructors set GetCaseable's byte. After MoveAlpoInside the dropped item's +0x25c sees its new host.
    (0x638cf4, "c682cd3d000001"), (0x63adb9, "c681cd3d000001"), (0x40e5aa, "8a80cd3d0000"),
    # The player and disc put the Away filmstrip at +0x4524, the pointer SpriteCabinet::MoveAlpoInside checks.
    (0x679383, "8b95e4fdffff8991244500008d85f4feffff508b8dd4fdffff8b8924450000"),
    (0x63b2d2, "8b8de4fcffff8988244500008d95f4feffff528b85d0fcffff8b8824450000"),
    (0x640ad7, "ff50188b4df08b55e48b048a508b8d18ffffff81e9503b00008b9518ffffff8b82b0c4ffffff905c020000"),
    # The player initializes its own Host (mode 3) and sets the disc's mounted flag before moving the disc inside.
    (0x639198, "6a006a006a038b4dfc81c1503b0000"), (0x6399ef, "8b55f0c6822845000001"),
    # The cabinet checks the current area's list with flags 2. GetHostList descends into initialized child hosts
    # (+0x3b50, active byte +8), irrespective of their lid state.
    (0x660667, "8b1520747c008955c4"), (0x66068d, "6a02"), (0x5e33b6, "c6400801"),
    (0x5e3c42, "8b451083e00285c00f84ec000000"), (0x5e3cf4, "8a91583b00008855a88b45a825ff00000085c07429"),
    (0x5e3d27, "81c1503b0000"),
    # AlpoSprite starts grabable (+0x3ddd). The player clears Saveable (+0x3de0), holds (300, 310) and uses the
    # record's plastic sound, friction and bounce (adjectives 7, 10 and 26).
    (0x63f0f5, "c680dd3d000001"), (0x40fe4a, "8a80dd3d0000"), (0x638d08, "c681e03d000000"),
    (0x554cf9, "c745f82c010000c745fc36010000"),
    (0x639dd6, "6a086a078b45fc8b108b4dfcff923c020000"),
    (0x639e0c, "6a326a0a8b45fc8b108b4dfcff923c020000"),
    (0x639e54, "6a0a6a1a8b45fc8b108b4dfcff923c020000"),
    # GrabbedA, DroppedA and RestingA for the body. GetPlaying skips the needle's matching groups on both paths.
    (0x63a04a, "c745f81c377a00"), (0x63a08f, "ff92f403000025ff00000085c0753e"),
    (0x63a19c, "c745f834377a00"), (0x63a1e7, "c745f040377a00"), (0x63a22c, "ff90f403000025ff00000085c0757c"),
    # FixRects copies all four sides of GetDrawRect to +0x4538. GetDropTest compares the record's point with it.
    (0x639a65, "ff52388945e88b45dc05384500008945ec8b4dec8b55e88b0289018b4dec8b55e88b42088941088b4dec8b55e88b420489"
               "41048b4dec8b55e88b420c89410c"),
    (0x6397e2, "ff52408945f08b45e005384500008945f48b4df08b55f48b013b027c328b4df08b55f48b013b42087d258b4df08b55f48b"
               "41043b42047c178b4df08b55f48b41043b420c7d09"),
    # After the body, Draw calls slot +0x80 first on the mounted disc and then on the needle.
    (0x63a5bc, "ff9080000000"), (0x63a6b4, "ff9280000000"),
    # The needle's top-right corner lies 54 pixels right of and 35 above the player's midpoint.
    (0x63a645, "8b45e083c0368945e08b4de483e923894de4"),
    # The player's Draw puts the record's draw point 25 pixels left of and 17 above its own (slots +0x40 and +0x44).
    (0x63a534, "8b91344500008955b4837db4000f84a60000008d45c8508b4da48b118b4da4ff52408b088b5004894df88955fc8b45f883e8"
               "198945f88b4dfc83e911894dfc8b55b08955a08b45a48b8834450000894da08b55fc528b45f8508d4dc0518b55a08b028b4d"
               "a0ff5044"),
    # Sprite_Record_X1::RunUpdate pushes Play again on a player, byte 0x4528 set, once the group has ended.
    (0x63b4ca, "8b956cffffff33c08a82d809000085c00f84930000008b8d6cffffff8b91640900008b4218898574ffffff8b8d74ffffff8b"
               "9574ffffff8b819000000033c93b82980000000f9ec181e1ff00000085c97457688c3c7a008d558052ff15e0836c0083c408"
               "8b856cffffff8b8864090000898d70ffffff8d5580528b8d70ffffffe824fbe6ff0fbfc085c07c1d6a008d4d80518b8d70ff"
               "ffffe80cfbe6ff508b8d70ffffffe824fde6ff"),
    # RemInHostExtraCode clears byte 0x4528 when the record leaves a host of type 47. It, RunClicksDropped and
    # RunClicksGrabbed pick Resting or Dropped on a player and GrabbedS, DroppedS and RestingS elsewhere.
    (0x63b5db, "83f82f0f85170100008b8558ffffffc6802845000000"),
    (0x63b781, "8a882845000085c9740cc78554ffffff943c7a00eb0ac78554ffffff9c3c7a00"),
    (0x63b9af, "8a912845000085d2740cc78568ffffffa83c7a00eb0ac78568ffffffb03c7a00"),
    (0x63ba79, "8a882845000085c9740cc78564ffffffbc3c7a00eb0ac78564ffffffc43c7a00"),
    (0x63bbb1, "8a912845000085d2740cc78568ffffffd03c7a00eb0ac78568ffffffd83c7a00"),
    # A record's InitToyExtraCode sets adjective 7, its flavor, to 8, and its GetHoldMagic gives (300, 300).
    (0x63bf1c, "6a086a078b45fc8b108b4dfcff923c020000"),
    (0x598b90, "558bec83ec0c894df4c745f82c010000c745fc2c010000"),
    # SpriteRecordCloset::RunClicks takes a slot's record only when toy_can_be_instantiated allows the record module
    # with the song's name and the song's file exists, and sets the slot's count to 14. RunClicks and Draw put the
    # bottom of a record's away frame the value of the table at 0x6dfbe8 above the slot's bottom, read at the slot's
    # number divided by the visible steps.
    (0x675562, "a1488b7c008b088b55f48b0491508b4df469c9380500008b953cffffff8b82840c000003c1508b8d3cffffff81e9503b0000"
               "e85eb0feff25ff00000085c00f840c0400008b0d488b7c008b118b45f48b0c8251e8fd59fcff"),
    (0x675757, "8b853cffffff8b88900c00008b55fcc704910e000000"),
    (0x67594d, "8b45fc99f7bf280a00008b4c0e0c2b0c85e8fb6d00"),
    (0x67639e, "8b4decc1e1048b9574ffffff8bb2144500008bbd74ffffff8b45ec99f7bf784500008b4c0e0c2b0c85e8fb6d002b4dfc"),
    (0x6dfbe8, "07000000080000000a0000000a0000000a0000000a0000000a0000000a0000000a0000000a000000"),
    # SpriteCloset::RunAlways plays slot 1 of the closet's sound list for a slot whose count is 1.
    (0x660e24, "8b4dbc8b91900c00008b45fc833c8201753d6a006a006a646a006a01"),
    # BabyGoalReactToMusic::Filter answers event 17 or 13 about a sprite that is set, is not the empty sprite and has
    # toy type 47, with priority 99 and value 500.
    (0x54c782, "837d1011740d837d100d740733c0e9e2020000c745ac000000008b45188b480c33d23b4dac0f94c281e2ff00000085d2751b"
               "8b45188b480c33d23b0d108c7c000f94c281e2ff00000085d2740733c0e9a10200008b45a889857cffffff8b4d188b510c89"
               "957cffffff6a028b857cffffff8b108b8d7cffffffff923802000083f82f740733c0e96a020000"),
    (0x54c9e8, "c70063000000c745ecf4010000"),
    # Sprite_Record_X1::GetMusicStyle answers 1, 2 or 0 by the song's file name.
    (0x63bfcf, "558bec51894dfc68e43c7a008b45fc052c45000050e8e38f070083c40885c00f84a400000068f43c7a008b4dfc81c12c4500"
               "0051e8c48f070083c40885c00f848500000068083d7a008b55fc81c22c45000052e8a58f070083c40885c0746a68183d7a00"
               "8b45fc052c45000050e88b8f070083c40885c0745068283d7a008b4dfc81c12c45000051e8708f070083c40885c07435683c"
               "3d7a008b55fc81c22c45000052e8558f070083c40885c0741a684c3d7a008b45fc052c45000050e83b8f070083c40885c075"
               "0ab801000000e99600000068583d7a008b4dfc81c12c45000051e8168f070083c40885c0745068643d7a008b55fc81c22c45"
               "000052e8fb8e070083c40885c0743568703d7a008b45fc052c45000050e8e18e070083c40885c0741b68803d7a008b4dfc81"
               "c12c45000051e8c68e070083c40885c07507b802000000eb24688c3d7a008b55fc81c22c45000052e8a48e070083c40885c0"
               "7507b801000000eb0233c08be55dc3"),
    # BabyPlanDanceSingOrListen::Execute plays action 382 with the player, or 663 for a baby named Travolta or a
    # record on a player of type 47 whose song starts with disco in any case (PlayScript3, +0x814).
    (0x56ab03, "c645e00068202b79008b4dec81c1123e000051e8b1a4140083c40885c07504c645e0018b95c8feffff8995f0fdffff8b450c"
               "8b4814898df0fdffff6a028b95f0fdffff8b028b8df0fdffffff903802000083f82f0f85d30000008b4d0c8b51148995c4fe"
               "ffff8b85c4feffff8985ecfdffff8b8decfdffff8b118b8decfdffffff92f00300008945dc837ddc000f849a0000008b45dc"
               "0fbe882c45000083f964740f8b55dc0fbe822c45000083f844757c8b4ddc0fbe912d45000083fa69740f8b45dc0fbe882d45"
               "000083f949755e8b55dc0fbe822e45000083f873740f8b4ddc0fbe912e45000083fa5375408b45dc0fbe882f45000083f963"
               "740f8b55dc0fbe822f45000083f84375228b4ddc0fbe913045000083fa6f740f8b45dc0fbe883045000083f94f7504c645e0"
               "018b550c8b42248985c0feffff8b4d0c8b51148995bcfeffff8b85c0feffff508b8dbcfeffff518b55e081e2ff000000f7da"
               "1bd281e21901000081c27e010000528b45ec8b108b4decff9214080000"),
    (STRCMP, "ff250c846c00"),
    # Sprite_Doll::InitDollLnzAndScp sets adjective 5 to 100 through slot +0x23c and builds \PtzFiles\doll\<name>.lnz,
    # \PtzFiles\doll\ and \PtzFiles\doll\doll.scp with sprintf. It allocates a Linez of 0x31450 bytes, keeps it at
    # field 0x4560 and loads the appearance into it, passes the folder, the Linez, the name doll, the size and mode 2
    # to InitScriptSprite, then loads the script.
    (0x69c7b0, "6a646a058b85d8fcffff8b108b8dd8fcffffff923c0200008b45085068a42e7b0068ac2e7b008d8df4fcffff51ff15e0836c"
               "0083c41068c02e7b0068c82e7b008d95f4feffff52ff15e0836c0083c40c68d82e7b0068e02e7b0068e82e7b008d85f4fdff"
               "ff50ff15e0836c0083c4106850140300e87b44e0ff83c4048985ecfcffffc745fc0000000083bdecfcffff00741d8b8dd8fc"
               "ffff8b5104528b8decfcffffe875a9e1ff8985d4fcffffeb0ac785d4fcffff000000008b85d4fcffff8985f0fcffffc745fc"
               "ffffffff8b8dd8fcffff8b95f0fcffff8991604500006a006a008d85f4fcffff508b8dd8fcffff8b8960450000e83bf6e1ff"
               "6a028b550c5268fc2e7b008b85d8fcffff8b8860450000518d95f4feffff528b8dd8fcffffe88541e3ff6a006a006a008d85"
               "f4fdffff508b8dd8fcffffe86a64e3ff"),
    # It limits fudgers 2, 0 and 1, fudger n at field 0x1d0 + 0xb8 * n, to -128 and then to 128.
    (0x69c8ec, "6a80b90200000069c9b80000008b95d8fcffff8d8c0ad0010000e81c1be1ff6a8033c069c0b80000008b8dd8fcffff8d8c01"
               "d0010000e8001be1ff6a80ba0100000069d2b80000008b85d8fcffff8d8c10d0010000e8e11ae1ff6880000000b902000000"
               "69c9b80000008b95d8fcffff8d8c0ad0010000e8d51ae1ff688000000033c069c0b80000008b8dd8fcffff8d8c01d0010000"
               "e8b61ae1ff6880000000ba0100000069d2b80000008b85d8fcffff8d8c10d0010000e8941ae1ff"),
    # It copies Linez offsets 0x22fd4 and 0x22fd8 of the appearance to offsets 0x14 and 0x3c of the ball state at field
    # 0x387c.
    (0x69c9a9, "8b8dd8fcffff8b91183700008995e8fcffff8b85e8fcffff8b480c8b91840100008995e4fcffff8b85d8fcffff8b8de4fcff"
               "ff8b91d42f02008990903800008b85d8fcffff8b8818370000898de0fcffff8b95e0fcffff8b420c8b8884010000898ddcfc"
               "ffff8b95d8fcffff8b85dcfcffff8b88d82f0200898ab8380000"),
    # After the resting rotation it copies the ball state to the previous one at field 0x371c and pops the first frame.
    (0x69ca82, "8b85d8fcffff057c380000508b8dd8fcffff81c11c370000e8c33edeff8b8dd8fcffffe8820ae4ff"),
    # ToySprite3D::InitToyLnzAndScp names the folder by its third argument or else by the toy's name, and passes the
    # toy's name and mode 2 to InitScriptSprite.
    (0x67a8b6, "837d1000740b8b45108985d4fcffffeb098b4d08898dd4fcffff"),
    (0x67a9eb, "6a028b450c508b4d08518b95d8fcffff8b8260450000508d8df4feffff518b8dd8fcffffe84560e5ff"),
    # ScriptSprite::InitScriptSprite allocates an XBallz of 0xd990 bytes, stores it at field 0x3718 and loads it with
    # InitBallz. It keeps the mode at field 0x33f4, and mode 2 sets fields 0x33e4 to 1000, 0x33e8 to 1, 0x33ec to 0
    # and byte 0x33f0 to 1. The overload with four arguments, which it calls last, keeps the size at field 0x3a44.
    (0x4d0a77, "6890d90000e82302fdff83c4048945ecc745fc00000000837dec0074148b45cc8b4804518b4dece8412afbff"),
    (0x4d0abc, "8b45cc050c3700008945d4"),
    (0x4d0b5b, "8b4dd48b55f089510c"),
    (0x4d0be2, "8b4dcc8b91183700008955d08b4510508b4d0c518b5508528b4dd0e82a34fbff"),
    (0x4d0c02, "8b45cc8b4d188988f43300008b55188955c0837dc0007477837dc001743e837dc0027405e9970000008b45ccc780e4330000"
               "e80300008b4dccc781e8330000010000008b55ccc782ec330000000000008b45ccc680f033000001eb64"),
    (0x4d0cc2, "8b4514508b4d10518b550c528b4508508b4dcce810000000"),
    (0x4d0d15, "8b4dac8b55148991443a0000"),
    # XBallz::InitBallz runs InitBallzData, DoInitBallz, SetupBallzCache, InitAddedBallz and LoadTextures(0).
    # InitBallzData keeps the Linez and copies the folder and the name with strcpy, DoInitBallz loads the header and
    # runs FirstTimeBallMods, and LoadBallzHeader calls _LoadBallzHeader.
    (0x48402c, "558bec51894dfc8b450c508b4d10518b5508528b4dfce8daebffff8b4dfce8d5f1ffff8b4dfce8ff0500008b4dfce85a0000"
               "006a008b4dfce8680200008be55dc20c00"),
    (0x482c21, "558bec51894dfc8b45fc8b480c8b55108991840100008b4508508b4dfc83c11451e87923230083c4088b550c528b45fc0518"
               "01000050e86423230083c4088be55dc20c00"),
    (0x483224, "558bec51894dfc8b4dfce8e7fbffff8b4dfce801cdffff8be55dc3"),
    (0x482e23, "8b4ddce8c3e4ffff"),
    # XBallzData::_LoadData joins the folder, the name and the suffix with %s%s%s and loads the path in mode rb.
    (0x4812a3, "558bec51894dfc8b4514508b4dfc81c118010000518b55fc83c2145268942078008b450850ff15e0836c0083c4146a018b4d"
               "1051689c2078008b5508528b4d0ce87ccbffff8be55dc21000"),
    # _LoadBallzHeader loads the suffix .bhd and requires version 14, fewer than 500 groups, a header of 0xd70 bytes
    # and a frame header of 14 bytes. It keeps offsets 6, 0xc, 8, 0x1b6 and 0x10 at fields 0x150 to 0x160, clears the
    # groups' slots from offset 0x5a0, reads the groups' ends from offset 0x1b8 and fills a table with 9998.
    (0x4813c6, "68a02078006a008b954cfeffff8b8264010000508d8de4feffff518b8d4cfeffffe8b7feffff"),
    (0x4814c6, "8b4dec0fbf510483fa0e747c"),
    (0x48154e, "8b4dec0fbf91b601000081faf40100007c75"),
    (0x4815d5, "8b45ec05700d00002b45ec8b4dec0fbf113bd07476"),
    (0x481660, "8b45ec83c00e2b45ec8b4dec0fbf51023bd07474"),
    (0x4816e8, "8b45ec0fbf48068b954cfeffff898a500100008b854cfeffff8b4dec8b510c8990540100008b854cfeffff8b4dec8b510889"
               "90580100008b45ec0fbf88b60100008b954cfeffff898a5c0100008b854cfeffff8b4dec8b5110899060010000"),
    (0x481770, "c78481a005000000000000"),
    (0x4819bb, "0fbf844ab8010000"),
    (0x481c14, "c704880e270000"),
    # GetRawFramePtr loads a group as its number and .bdt, and requires version 14 and the 41 bytes of the Babyz text
    # at offset 6.
    (0x481f0e, "8b85dcfeffff5068682378008d8db8feffff51ff15e0836c0083c40c8d95b8feffff526a028b85dcfeffff8b4dec8b9481a0"
               "050000528d85e4feffff508b8d6cfeffffe84df3ffff"),
    (0x4821e0, "8b95b0feffff0fbf420483f80e747e"),
    (0x48226d, "6a2968502678008b95b0feffff83c20652ff1548846c0083c40c85c0"),
    # XMemory::XFindNamedResource takes the path's extension and its file name without it.
    (0x47e47b, "8b4df8518d55b852e8eaa2070083c4088b45f8508d8d38ffffff51e815a30700"),
    # ModifyRawBallzData jumps on the species through the table at 0x47ff2c. Species 1, 2 and 3 run the Catz, Dogz and
    # Baby changes.
    (0x47fe91, "8b45fc8b4818894de8837de8030f87820000008b55e8ff24952cff4700"),
    (0x47ff2c, "aefe4700fefe47000cff47001aff4700"),
    (0x47fefe, "8b4d08518b4dece866360100eb1a8b5508528b4dece8f8a70100eb0c8b4508508b4dece87afbffff"),
    # ScriptSprite::Draw hands the ball state at field 0x387c to DisplayBallzFrame of the XBallz at field 0x3718.
    (0x4dc014, "8b45f88b8818370000894dfc8b55f881c27c380000528b450c508b4d10518b4dfce8df03fbff"),
    # BallState::operator= copies 0x160 bytes through the memcpy thunk. The strcpy thunk has the same form.
    (0x480977, "68600100008b5508528b45cc50e861462300"),
    (0x6b4fea, "ff2534846c00"),
    (0x6b4fc0, "ff2500846c00"),
    # XAbstractDraw::CreatePetzPalette loads \Art\palette.bmp in mode rb and copies the 0x400 bytes after its 0x36-byte
    # header to 0x7be940, the colour table of theirIdealBitmap. When that load fails it loads \Art\pal.out in mode rt.
    (0x47ef30, "686020780068642078008b4de4e822efffff85c075426a006a008b4de4e845f9ffff83c00e8985e0fbffff8b4de48b510489"
               "95b0faffff68000400008b85b0faffff83c036506840e97b00e86a60230083c40ce9f40000006a016a006878207800687c20"
               "78008b4de4e8c6eeffff"),
    # AlpoSprite::GetWordConceptIndex answers field 0x3e08.
    (0x40f577, "8b45fc8b80083e0000"),
    # The allocator that InitDollLnzAndScp and InitScriptSprite call hands the size to PetzNew.
    (0x4a0ca4, "558bec8b450850e842ffffff83c4045dc3"),
)
# The calls the cited code makes, by call instruction.
CALLS = {
    0x599db7: GET_CONCEPT, 0x4fcece: OPEN_BOOK_FILE, 0x4fd160: FILE_EXISTS, 0x500f4f: PHOTO_FOLDER,
    0x4fdd25: RESOURCE_PHOTO, 0x4fdd85: TAPE,
    0x50bb0c: "?DoPhotoDialog@BabyPhotos@@QAEXW4EPhotoType@@PAUHWND__@@@Z",
    # SavePhoto writes with WriteDIB, update_photograph reads with OpenDIB, WriteDIB takes the bits' offset from
    # PaletteSize, and write_out_all_data_to_file opens the book for writing.
    0x503c03: "?WriteDIB@@YAHPBDPAX@Z", 0x4fdc73: "?OpenDIB@@YAPAXPBD@Z", 0x47694a: "?PaletteSize@@YAGPBX@Z",
    0x4fcfda: "?open_baby_book_data_file_for_writing@BabyBook@@AAEXXZ",
    # The bar's RunClicks runs the press or the highlighting detection, a microphone press switches its state and
    # presses the microphone, and RealMicLevelCB hands the meter step to set_mike_level. ReactToVoiceInterpretation
    # asks the urgency of drama variable 1, and goal 36 builds goal 23.
    0x65573f: "?do_depression_detection@Sprite_BBar_X1@@IAE_NAB_N@Z",
    0x65575a: "?do_highlighting_detection@Sprite_BBar_X1@@IAE_NAB_N@Z",
    0x6541fe: "?switch_state@Sprite_BBar_X1@@IAEXABH0AB_N@Z", 0x50796a: "?set_mike_level@Sprite_BBar_X1@@QAEXABH@Z",
    0x654217: "?on_mic_button_pressed@Sprite_BBar_X1@@IAEXAB_N@Z",
    0x59a07a: "?GetUrgencyOfOccuring@DramaManager@@QAEHW4DramaVariableIndex@@@Z", 0x54f1a1: GOAL,
    0x652c94: CONNECT, 0x652ca1: "?ConstructDictionary@CustomDictionary@@QAEHXZ", 0x652ccc: WARN_SHUTOFF,
    0x652ce2: "?DefinePetNameVocabulary@VoiceRec@@QAEHXZ", 0x652d2b: "?SetInstPFBool@CDataFile@@QBEXPBD_N@Z",
    0x506af5: WARN_SHUTOFF, 0x506b02: CONNECT, 0x506b50: WARN_SHUTOFF,
    0x6117a4: "?HandleVoiceRec@PetModule@@QAEXXZ", 0x6117ae: "?Run@Oberon@@QAEXXZ",
    0x611aab: PUSH_EVENT, 0x611ae2: PUSH_EVENT, 0x611ba7: WARN_SHUTOFF, 0x611bc8: "?TurnMicOn@VoiceRec@@QAEHXZ",
    0x611c12: WARN, 0x611c54: TURN_OFF,
    0x50cac0: WARN, 0x50cb50: WARN, 0x50cc19: TURN_OFF, 0x50cc42: DISCONNECT, 0x50ccb9: TURN_OFF, 0x50cce3: DISCONNECT,
    0x51d36b: WARN, 0x51d3a1: WARN, 0x599bec: CONCEPT_FOR_WORD, 0x59a1eb: GOAL, 0x59a63c: GOAL, 0x59a895: GOAL,
    0x652c44: "?Push@CommandList@PetzApp@@QAEXABVShellRequest@@@Z",
    0x505c54: "?OpenScreenDrawPort@XDrawPort@@SA_NXZ", 0x505c77: DRAW_PICTURE,
    0x505c84: "?CloseScreenDrawPort@XDrawPort@@SA_NXZ", 0x505ca7: PUSH_EVENT,
    0x4f6713: "?MakePictureFromRect@XDrawPort@@SAPAXABU?$XTRect@HJ@@@Z",
    0x4f67d6: "?MakePictureFromBuffer@XDrawPort@@QAEPAXABU?$XTRect@HJ@@@Z",
    0x505e4a: "?GetUniquePhotoName@BabyPhotos@@AAE_NPAD@Z", 0x505e6e: SAVE_PHOTO,
    0x505ece: "?WarningMessageNumber@WarnErr@@SAHW4ErrorType@@HIII@Z",
    0x50c9f9: "?baby_book_dialog_window_not_already_open@BabyBook@@QAE_NXZ", 0x50ca16: ADD_CHOOSER_CLOSED,
    0x50ca33: "?choose_baby_book_dialog_window_not_already_open@ChooseBabyBook@@QAE_NXZ",
    0x50ca5c: "?start_choose_baby_book_dialog@ChooseBabyBook@@QAEXXZ",
    0x501e1b: "?add_orphan_baby_books_to_list_box@ChooseBabyBook@@AAEXXZ",
    0x500f35: "?WarningMessageString2@WarnErr@@SAHW4ErrorType@@PBD1III@Z",
    0x500fee: "?add_new_page_to_end_of_book@BabyBook@@AAEXPAD0_N@Z",
    0x502f7e: "?get_unique_photo_filename_for_baby@ChooseBabyBookToAddPhotoDialog@@AAEXPAD00@Z", 0x502fac: SAVE_PHOTO,
    0x50302e: "?add_new_page_to_end_of_particular_baby_book@BabyBook@@QAEXPAD00_N@Z",
    0x503094: "?open_baby_book_at_last_page@BabyBook@@QAEXPAD@Z",
    0x504b45: "?start_add_to_baby_book_dialog@ChooseBabyBookToAddPhotoDialog@@QAEXPAXAB_N@Z",
    0x502e5c: "?add_single_baby_photo@ChooseBabyBookToAddPhotoDialog@@AAEXXZ",
    0x502ec8: "?initialize_list_box@ChooseBabyBookToAddPhotoDialog@@AAEXXZ",
    0x502c74: "?choose_all_baby_books@ChooseBabyBookToAddPhotoDialog@@AAEXXZ",
    0x503544: "?update_dialog_box_state@ChooseBabyBookToAddPhotoDialog@@AAEXXZ",
    0x503554: "?on_multiple_babies_add_photo_button_pressed@ChooseBabyBookToAddPhotoDialog@@AAEXXZ",
    0x503592: "?on_multiple_babies_cancel_button_pressed@ChooseBabyBookToAddPhotoDialog@@AAEXXZ",
    0x50359c: "?on_multiple_babies_add_photo_button_pressed@ChooseBabyBookToAddPhotoDialog@@AAEXXZ",
    0x5035a6: "?choose_all_baby_books@ChooseBabyBookToAddPhotoDialog@@AAEXXZ",
    0x503233: "?get_unique_photo_filename_for_baby@ChooseBabyBookToAddPhotoDialog@@AAEXPAD00@Z",
    0x503260: SAVE_PHOTO,
    0x503291: "?add_new_page_to_end_of_particular_baby_book@BabyBook@@QAEXPAD00_N@Z",
    0x503339: "?open_baby_book_at_last_page@BabyBook@@QAEXPAD@Z",
    0x4febe7: "?save_current_page_to_memory@BabyBook@@AAEXXZ",
    # Move Page and Insert Page turn to a page through goto_baby_book_page, the photo is painted with
    # PaintDIBToDlgItemHANDLE, and the chooser's single book is opened with its OK routine.
    0x500d19: GOTO_PAGE, 0x500e8c: GOTO_PAGE, 0x4fdcc1: PAINT_DIB,
    0x4fd2fa: "?read_in_all_data_from_file@BabyBook@@AAEXXZ",
    0x4fd26b: "?load_baby_book@BabyBook@@AAEXPAD@Z",
    0x500b2a: "?WarningMessageString@WarnErr@@SAHW4ErrorType@@PBDIII@Z",
    0x501f32: "?on_choose_baby_book_done_button_pressed@ChooseBabyBook@@AAEXXZ",
    0x6743a2: GET_DATA, 0x6743f5: GET_DATA, 0x674431: GET_DATA, 0x674c23: "?Find@FindFiles@@QAEXPBD0H@Z",
    0x6751bb: SET_DATA, 0x6751d7: SET_DATA, 0x6751f3: SET_DATA,
    0x639173: "?stop_playing@Sprite_Record_Player_X1@@QBEXXZ",
    0x639188: "?stop_playing@Sprite_Record_Player_X1@@QBEXXZ",
    0x63b6f6: "?stop_playing@Sprite_Record_Player_X1@@QBEXXZ",
    0x6391a7: "?InitHost@Host@@QAEXW4EOpen@@_NH@Z",
    0x639a12: "?MoveAlpoInside@Host@@UAE_NAAVAlpoSprite@@PAV2@@Z",
    0x6821fe: "?MoveAlpoInside@Host@@UAE_NAAVAlpoSprite@@PAV2@@Z",
    0x6606a4: "?GetHostList@Host@@QAEHAAV?$pfvector@PAVAlpoSprite@@PBD@@ABVMatch@@H@Z",
    0x5e3d2d: "?GetHostList@Host@@QAEHAAV?$pfvector@PAVAlpoSprite@@PBD@@ABVMatch@@H@Z",
    0x639326: "?does_song_file_exist@Sprite_Record_X1@@KA?B_NPBD@Z",
    0x639419: "?stop_playing@Sprite_Record_Player_X1@@QBEXXZ",
    0x639581: "?load_music_file@DirectMusicEngine@@QAEXPBD0@Z", 0x63959e: "?play@DirectMusicEngine@@QAEXXZ",
    0x6395c3: "?Reset@Filmstrip@@QAEX_N@Z", 0x639610: "?PushGroup@Filmstrip@@QAEXF_N@Z", 0x639627: PUSH_EVENT,
    # The player's event 13 and replay, the record's Play group and foley, and the cabinet's two tests of a slot.
    0x639b4e: PUSH_EVENT, 0x639d01: "?start_playing@Sprite_Record_Player_X1@@QAEXXZ",
    0x639d92: "?RunClicks@AlpoSprite@@UAEXXZ", 0x639fce: "?PlayFoleySound@AlpoSprite@@UAEXW4EFoleySound@@W4EFlavor@@@Z",
    0x639feb: "?RunClicksGrabbed@AlpoSprite@@UAEXPBD@Z", 0x63a13d: "?RunClicksDropped@AlpoSprite@@UAEXPBD0@Z",
    0x63a52c: "?Draw@AlpoSprite@@UAEXPAU?$XTRect@HJ@@0PAVXDrawPort@@W4EStackDraw@@@Z",
    0x63a082: "?PushGroup@Filmstrip@@QAEXF_N@Z", 0x63a0d7: "?PushGroup@Filmstrip@@QAEXF_N@Z",
    0x63a1d4: "?PushGroup@Filmstrip@@QAEXF_N@Z", 0x63a21f: "?PushGroup@Filmstrip@@QAEXF_N@Z",
    0x63a274: "?PushGroup@Filmstrip@@QAEXF_N@Z", 0x63a2b2: "?PushGroup@Filmstrip@@QAEXF_N@Z",
    0x63b56e: "?PushGroup@Filmstrip@@QAEXF_N@Z",
    0x63bfc4: "?PlayFoleySound@AlpoSprite@@UAEXW4EFoleySound@@W4EFlavor@@@Z",
    0x675594: "?toy_can_be_instantiated@SpriteCloset@@QAE_NAAVLoadInfo@@PAD@Z",
    0x6755b5: "?does_song_file_exist@Sprite_Record_X1@@KA?B_NPBD@Z",
    # ConstructDictionary names the syllables, loads the global list and each toy's and parses them. The parser reads
    # each tag and syllable by its name, and XLoadFromFile takes a list from its resource.
    0x44b5b4: "?BabyTalkPhoneme2String@CustomDictionary@@QAEPBDW4BabyTalkPhoneme@@@Z", 0x44b61b: LOAD_FILE,
    0x44b633: PARSE_LIST, 0x44b91b: LOAD_FILE, 0x44b9aa: PARSE_LIST,
    0x44c0a2: "?String2WordConceptIndex@CustomDictionary@@QAE?AW4WordConceptIndex@@PBD@Z",
    0x44c28c: "?String2BabyTalkPhoneme@CustomDictionary@@QAE?AW4BabyTalkPhoneme@@PBD@Z",
    0x47debd: LOAD_RESOURCE, 0x47dede: LOAD_RESOURCE,
    # ConstructDictionary defines the flat list, HandleEvents makes and pushes the heard phrases, and LoadAll lists
    # the two folders.
    0x44be11: "?self@VoiceRec@@SAAAV1@XZ", 0x44be1f: DEFINE_VOCABULARY, 0x5305ca: PHRASE, 0x5305fb: PUSH_PHRASE,
    0x53064d: PHRASE, 0x53067e: PUSH_PHRASE, 0x5df2f5: FIND_DOWNLOADED, 0x5df30b: FIND_DOWNLOADED,
    # A doll's loading: InitDollLnzAndScp, ToySprite3D::InitToyLnzAndScp, InitScriptSprite, InitBallz, DoInitBallz,
    # LoadBallzHeader, _LoadData, _LoadBallzHeader, GetRawFramePtr, XReallyLoadFromResource, XFindNamedResource and
    # ModifyRawBallzData. Then its drawing: ToySprite3D::Draw, ScriptSprite::Draw and DisplayBallzFrame, the palette's
    # two loads and the allocator.
    0x69c852: "??0Linez@@QAE@PBVXLibraryList@@@Z", 0x69c8a5: "?LoadLinezFile@Linez@@QAEXPBDPAVXBallz@@I@Z",
    0x69c8cf: INIT_SCRIPT_SPRITE, 0x69c8e7: "?LoadScripts@ScriptSprite@@QAEXPBD0PBEH@Z",
    0x69c906: SET_LOWER, 0x69c922: SET_LOWER, 0x69c941: SET_LOWER,
    0x69c963: SET_UPPER, 0x69c982: SET_UPPER, 0x69c9a4: SET_UPPER,
    0x69ca9a: "??4BallState@@QAEAAV0@ABV0@@Z", 0x69caa5: "?PopScript@ScriptSprite@@QAEHXZ",
    0x67aa0f: INIT_SCRIPT_SPRITE, 0x4d0a9e: "??0XBallz@@QAE@PBVXLibraryList@@@Z",
    0x4d0bfd: "?InitBallz@XBallz@@QAEXPBDPBVLinez@@0@Z",
    0x4d0cd5: "?InitScriptSprite@ScriptSprite@@QAEXPBDABVLinez@@0J@Z",
    0x484042: "?InitBallzData@XBallzData@@QAEXPBD0PBVLinez@@@Z", 0x48404a: "?DoInitBallz@XBallzDataBase@@QAEXXZ",
    0x484052: "?SetupBallzCache@XBallz@@QAEXXZ", 0x48405a: "?InitAddedBallz@XBallz@@QAEXXZ",
    0x484064: "?LoadTextures@XBallz@@QAEX_N@Z",
    0x48322e: "?LoadBallzHeader@XBallzDataBase@@QAEXXZ", 0x483236: "?FirstTimeBallMods@XBallzDataBase@@QAEXXZ",
    0x482e26: "?_LoadBallzHeader@XBallzData@@QAEXXZ", 0x4812e3: LOAD_FILE, 0x4813e7: LOAD_DATA, 0x481f51: LOAD_DATA,
    0x47e219: FIND_RESOURCE, 0x47e483: "?GetExtension@@YAPADPADPBD@Z",
    0x47e496: "?GetFilenameWOExtension@@YAPADPADPBD@Z",
    0x47ff05: "?CatzModifyRawBallzData@XBallzData@@QAEXH@Z", 0x47ff13: "?DogzModifyRawBallzData@XBallzData@@QAEXH@Z",
    0x47ff21: "?BabyModifyRawBallzData@XBallzData@@QAEXH@Z",
    0x67d495: SCRIPT_DRAW, 0x4dc035: DISPLAY_FRAME, 0x48db58: DRAW_POLYGONS,
    0x48dd4d: DRAW_EYELASHES, 0x48ddfa: DRAW_EYELASHES, 0x48de6e: DRAW_EYELASHES, 0x48dedc: DRAW_EYELASHES,
    0x47ef3d: LOAD_FILE, 0x47ef99: LOAD_FILE, 0x4a0cab: PETZ_NEW,
}
# Calls to routines that the executable does not export: the song table's reader, adder and writer and the adder's
# name test and colour pick, the voice list parser's three calls of its token reader at 0x44be3f and its strcpy of a
# kept word, the allocations of the Linez and the XBallz, the memcpy of a ball state and of the palette,
# InitBallzData's two strcpy, and ReactToVoiceInterpretation's call for the addressed baby.
LOCAL_CALLS = {0x5f260f: 0x67436a, 0x5f261a: 0x674b7f, 0x5f2779: 0x675106, 0x674c73: 0x6749dd, 0x674ce7: 0x674a3e,
               0x44c080: 0x44be3f, 0x44c17c: 0x44be3f, 0x44c6e9: 0x44be3f, 0x44c8a5: 0x6b4fc0, 0x69c824: 0x4a0ca4,
               0x4d0a7c: 0x4a0ca4, 0x480984: 0x6b4fea, 0x47ef7b: 0x6b4fea, 0x482c42: 0x6b4fc0, 0x482c57: 0x6b4fc0,
               0x599ede: 0x611ef0,
               # OpenDIB's header reader.
               0x4767ed: 0x476dd8}
# RealRecoWordCB's three comparisons of the heard word are 0x507f56, 0x507fc9 and 0x508046.
STRCMP_CALLS = (0x674a1c, 0x6394aa, 0x56ab16, 0x63bfe4, 0x63c003, 0x63c022, 0x63c03c, 0x63c057, 0x63c072, 0x63c08c,
                0x63c0b1, 0x63c0cc, 0x63c0e6, 0x63c101, 0x63c123, 0x507f56, 0x507fc9, 0x508046)
# Calls through import slots, by call instruction.
IMPORT_CALLS = {0x506b66: "EnableMenuItem", 0x50caa0: "RegOpenKeyExA", 0x50cb30: "RegQueryValueExA",
                0x50cd39: "ShellExecuteA", 0x51d40f: "DialogBoxParamA", 0x4fd253: "DialogBoxParamA",
                0x50dc2c: "GetForegroundWindow", 0x50dc4c: "SetForegroundWindow",
                0x50dc64: "SendMessageA", 0x50dca1: "PostMessageA",
                0x503d09: "CreateDirectoryA", 0x4fcf19: "fscanf", 0x4fd020: "fprintf", 0x5013f8: "DestroyWindow",
                0x502fd9: "DestroyWindow", 0x63950f: "PlaySoundA", 0x674b42: "rand", 0x674b5e: "rand",
                0x502e9c: "DialogBoxParamA", 0x502eea: "LoadStringA", 0x502f05: "SetDlgItemTextA",
                0x50316b: "SendDlgItemMessageA", 0x50319a: "SendDlgItemMessageA", 0x5031ba: "GetDlgItemTextA",
                0x503212: "SendDlgItemMessageA", 0x5033cb: "SendDlgItemMessageA",
                0x503137: "DestroyWindow", 0x5032c3: "DestroyWindow", 0x5032d2: "DestroyWindow",
                0x4fd180: "fopen", 0x4fd1a2: "fopen", 0x505f72: "CreateDialogParamA", 0x69c7dd: "sprintf",
                0x69c7f7: "sprintf", 0x69c816: "sprintf", 0x4812c8: "sprintf", 0x481f21: "sprintf",
                0x48227e: "strncmp", 0x47e4e0: "FindResourceA", 0x47e52b: "FindResourceA", 0x47e5a3: "FindResourceA",
                0x47e619: "FindResourceA", 0x5df5d4: "qsort",
                0x47c6f2: "GlobalAlloc", 0x47cac8: "GlobalAlloc", 0x4768f9: "fopen", 0x476929: "GlobalSize",
                0x47698d: "GlobalSize", 0x47699d: "GlobalSize", 0x4767c0: "fopen", 0x4fd1cd: "fopen",
                0x6b516a: "__p__fmode"}
# The engine's routines that the cited code calls through the executable's SMAPI thunks: OpenEngine's SmOpen and
# first SmAddCallback, ConnectToEngine's SmConnect and SmSet, TurnMicOn's SmMicOn, SmSet and SmRecognizeNextWord,
# TurnMicOff's SmMicOff and SmSet and RealMicLevelCB's SmGetAudioLevel.
SMAPI_CALLS = {0x506851: "SmOpen", 0x5068a9: "SmAddCallback", 0x506aa7: "SmConnect", 0x506bab: "SmSet",
               0x507351: "SmMicOn", 0x5073a3: "SmSet", 0x507405: "SmRecognizeNextWord", 0x5074c8: "SmMicOff",
               0x50751a: "SmSet", 0x50783c: "SmGetAudioLevel"}
SMAPI_ROUTINES = ("SmOpen", "SmClose", "SmConnect", "SmDisconnect", "SmAddCallback", "SmDispatch", "SmSet",
                  "SmDefineVocab", "SmUndefineVocab", "SmEnableVocab", "SmDisableVocab", "SmGetVocWords",
                  "SmGetVocabName", "SmGetFirmWords", "SmMicOn", "SmMicOff", "SmRecognizeNextWord", "SmHaltRecognizer",
                  "SmGetAudioLevel", "SmGetEngineState", "SmGetRc", "SmGetRcName", "SmGetRcDescription",
                  "SmReturnRcDescription")
# The strings that pushes, or a mov of a literal into a register, at these addresses name.
LITERALS = {
    0x652d21: "VoiceRecMicState", 0x611b30: "VoiceRecMicState", 0x611c1e: "VoiceRecMicState",
    0x507468: "VoiceRecMicState", 0x50ca96: r"Software\IBM\VoiceType\Engine\Directories", 0x50cb24: "Bin",
    0x50cbde: "Voice Rec Setup", 0x50cc56: r"%s\smart.exe", 0x50cc79: "Voice Rec Options", 0x50ccf0: "rundll32.exe",
    0x44b613: r"\Art\AutoBuild\voicerec_global.txt", 0x44b8d2: "\\Art\\Sprites\\Toyz\\",
    0x44b8d7: r"%s%s\voicerec_%s%s", 0x44b8bf: ".txt", 0x44b60e: "rt", 0x44b909: "rt", 0x657045: "Mic_%s_L",
    0x657119: "Mic_%s_L", 0x657249: "Mic_%s_D",
    0x44c257: ' "', 0x44c3a7: ' "', 0x5df2e6: "*.toy", 0x5df2eb: r"\Resource\Toyz", 0x5df2fc: "*.clo",
    0x5df301: r"\Resource\Clothes",
    0x503ceb: r"%s\BabyPix\.", 0x503d32: r"%s\BabyPix\babyz%d.bmp", 0x4cd921: "Max Auto Save Photos",
    0x50453e: "Include Background in Photos", 0x5045b6: "Photo Dialog Position", 0x5049e9: "Auto Save Photos",
    0x504a29: "Include Background in Photos", 0x503ddc: "Select Photo Destination", 0x503e01: "Windows Bitmap",
    0x503f82: "Auto Save Photos", 0x503fc1: "Include Background in Photos",
    0x50401a: r"\Resource\Toyz\Red Picture Frame.toy",
    0x501cab: "*.", 0x501d1c: ".", 0x501d34: "..", 0x4fcdcb: "Baby Book", 0x4fce24: ".babybook",
    0x4fcf0a: "%[^\n]\n", 0x4fcf4e: "%[^¤]", 0x4fcf66: "¤\n", 0x4fcf7e: "@@@@@@@@\n",
    0x4fd011: "%s\n", 0x4fd03a: "%s¤\n", 0x4fd052: "@@@@@@@@\n", 0x4fe1e3: "Baby Book",
    0x502d98: ".bmp", 0x502da6: "%s - %d%s", 0x502dca: "Baby Book", 0x502dd9: r"%s\%s\%s\%s - %d%s",
    0x4fec20: "§%s", 0x4fd171: "w+", 0x4fd194: "r+", 0x4fccdb: "\\BabyPix\\", 0x500f86: "Windows Bitmap",
    0x500b00: "%d", 0x4fd1bf: "w+", 0x4768f0: "wb", 0x4767b7: "rb",
    0x674398: "Record Color Table Number of Entries", 0x6743eb: "Record Color Table Song Names",
    0x674427: "Record Color Table Colors", 0x6744de: "\\Resource\\Songz\\", 0x674c16: "*.mid",
    0x674c1b: r"\Resource\Songz", 0x6751b1: "Record Color Table Number of Entries",
    0x6751cd: "Record Color Table Song Names", 0x6751e9: "Record Color Table Colors",
    0x63b0b3: "RECORD", 0x63b0b8: "%s %d's Song File", 0x63b17b: "\\Art\\Sprites\\Toyz\\", 0x63b180: r"%s%s\%s.flm",
    0x63b25a: r"%s%s\%s_Away.flm", 0x675c22: 'Song: "%s"', 0x63af12: 'Song: "%s"',
    0x63944d: r"\Resource\Songz", 0x63949e: "wav", 0x6394ec: r"%s\%s", 0x6395e0: "Playing", 0x63966a: "RestingA",
    0x63979d: "Playing", 0x63b51c: "Play",
    0x63a0b0: "GrabbedA", 0x63a24d: "DroppedA", 0x63a28b: "RestingA",
    0x63bfd6: "Itsy Bitsy.mid", 0x63bff4: "London Bridge.mid", 0x63c013: "Mary Had.mid", 0x63c02e: "Minuet G.mid",
    0x63c048: "Old MacDonald.mid", 0x63c063: "Pop Goes.mid", 0x63c07e: "Row Row.mid", 0x63c0a2: "Brahms.mid",
    0x63c0bd: "Hush.mid", 0x63c0d8: "Rockabye.mid", 0x63c0f2: "Twinkle.mid", 0x63c114: "Good Fellow.mid",
    0x56ab07: "Travolta",
    0x69c7cc: "doll", 0x69c7d1: r"\PtzFiles\%s\%s.lnz", 0x69c7e6: "doll", 0x69c7eb: "\\PtzFiles\\%s\\",
    0x69c800: "doll", 0x69c805: "doll", 0x69c80a: r"\PtzFiles\%s\%s.scp", 0x69c8b0: "doll",
    0x67a8db: r"\PtzFiles\%s\%s.lnz", 0x67a911: "\\PtzFiles\\%s\\", 0x67a94b: r"\PtzFiles\%s\%s.scp",
    0x4812bf: "%s%s%s", 0x4812d7: "rb", 0x4813c6: ".bhd", 0x481f15: "%ld.bdt",
    0x48226f: "PFM_[V1.0] (c) 1999 PF.Magic Inc. Babyz.",
    0x47ef30: "rb", 0x47ef35: r"\Art\palette.bmp", 0x47ef8c: "rt", 0x47ef91: r"\Art\pal.out",
    # draw_button_bar's frames of the camera button, lit and pressed.
    0x6569a3: "Pic_%s_L", 0x656ac1: "Pic_%s_D",
}
# Strings that ConnectToEngine and DoVoiceRec store in locals rather than push: the Family Model's name, the
# connection's keys and the control panel's command line. Then the group names that the record's RemInHostExtraCode,
# RunClicksDropped and RunClicksGrabbed store, in the order of the ranges above.
DATA_STRINGS = {0x7a371c: "GrabbedA", 0x7a3734: "DroppedA", 0x7a3740: "RestingA",
                0x78b660: "family22", 0x78b67c: "userId", 0x78b684: "enrollId", 0x78b690: "task",
                0x78c534: "shell32.dll,Control_RunDLL setnote.cpl,@0,2",
                0x7a3c94: "Resting", 0x7a3c9c: "GrabbedS", 0x7a3ca8: "Dropped", 0x7a3cb0: "DroppedS",
                0x7a3cbc: "Resting", 0x7a3cc4: "RestingS", 0x7a3cd0: "Resting", 0x7a3cd8: "GrabbedS",
                # The help topic of the photo dialog's Help button.
                0x78aa78: "Camera Button"}
# The empty user, enrollment and task of the second connection.
EMPTY_NAMES = (0x7c5934, 0x7c5938, 0x7c593c)
# The value the C runtime's start-up gives _fmode (VA 0x6b516a).
TEXT_MODE = 0x7cb98c
# draw_button_bar's meter: the jump at 0x6572c9 goes through the table at 0x657fe1, and each case compares the
# orientation with 1 at +6 and with 3 at +0x15, then pushes the Vert frame at +0xb4 or the Horz frame at +0x173.
METER_JUMP, METER_TABLE = 0x6572c9, 0x657fe1
# The doubles RealMicLevelCB scales and rounds the engine's level with.
LEVEL_SCALE = {0x6caee8: 1.0, 0x6cbcc8: 10.0, 0x6cd330: 8.0, 0x6c8bc8: 0.0, 0x6cae98: 0.5}
# WordConceptIndex2String compares the concept with its last case at 0x44d078 and jumps through a table at 0x44d088.
CONCEPT_BOUND, CONCEPT_JUMP = 0x44d078, 0x44d088
CONCEPT_PREFIX = "eWordConceptIndex_"
FIRST_CONCEPTS = ("generalSound", "myName", "otherName", "positiveFeedback", "negativeFeedback", "currentBookPage",
                  "getAttention", "shhh", "shutUp")
BOOK_CONCEPTS = ("apple", "egg", "circle", "oval", "square", "star", "triangle", "one", "two", "three", "four", "five",
                 "letterA", "letterB", "letterC", "letterD", "letterE", "blue", "green", "pink", "red", "yellow")
SPOKEN_CONCEPTS = ("userName", "grandma", "poop", "baby", "babble1", "babble2", "accident", "scare")
FIRST_TOY_CONCEPT, LAST_TOY_CONCEPT = 88, 116
# BabyTalkPhoneme2String names the 22 syllables of baby talk, each name 4 bytes after the last from SYLLABLE_NAMES.
SYLLABLE_NAMES = 0x77cca4
SYLLABLES = ("ba", "bee", "boo", "da", "dee", "doo", "ga", "gee", "goo", "ka", "kee", "koo", "ma", "mee", "moo", "na",
             "nee", "no", "pa", "pee", "poo", "ta")
# Every concept of the global vocabulary and its recognized words, its entries joined.
GLOBAL_WORDS = {
    "userName": ["mama", "mom", "ma", "mommy", "dada", "dad", "da", "daddy"], "grandma": [],
    "positiveFeedback": ["yes", "yeah", "good", "hi", "hello", "hey", "hi there"],
    "negativeFeedback": ["no", "bad", "stop", "stop it"], "shhh": ["shh"],
    "poop": ["poo poo", "poo", "poop", "doo doo", "doo"], "baby": ["baby"], "babble1": ["goo goo"],
    "babble2": ["ga ga"], "accident": ["boo boo"], "scare": ["boo"],
    "apple": ["apple"], "egg": ["egg"], "circle": ["circle"], "oval": ["oval"], "square": ["square"],
    "star": ["star"], "triangle": ["triangle"], "one": ["one"], "two": ["two"], "three": ["three"], "four": ["four"],
    "five": ["five"], "letterA": ["a"], "letterB": ["b"], "letterC": ["c"], "letterD": ["d"], "letterE": ["e"],
    "blue": ["blue"], "green": ["green"], "pink": ["pink"], "red": ["red"], "yellow": ["yellow"],
}
GLOBAL_LINES = 185
# The concepts of each toy module's list.
TOY_CONCEPTS = {
    "Alphabet Book": ["book"], "Banana Food Jar": ["banana"], "Beach Ball": ["ball"], "Big Teddy Bear": ["teddyBear"],
    "Block": ["blocks"], "Bowl of Meat With Gravy": ["oatmeal"], "Brown Rag Doll": ["dollName2"], "Bunny": ["bunny"],
    "Carrot Food Jar": ["carrots"], "Catz Plush": ["catzPlush"], "Clown Doll": ["clownDoll"], "Color Book": ["book"],
    "Cookie Jar": ["cookie"], "Cracker Box": ["cracker"], "Dogz Plush": ["dogzPlush"], "Drum": ["drum"],
    "Firetruck": ["truck"], "Floor Piano": ["piano", "piano"], "Flowers": ["butterfly"],
    "Milk Bottle": ["milkBottle", "milkBottle"], "Number Book": ["book"], "Oatmeal Food Bowl": ["oatmeal"],
    "Panda Bear": ["pandaBear"], "Peas Food Jar": ["peas"], "Pink Rag Doll": ["dollName1"], "Plane": ["truck"],
    "Rattle": ["rattle"], "Record": ["record"], "Record Player": ["record"], "Red Toy Car": ["toycar"],
    "Rubber Duo Ball": ["ball"], "Rubber Ducky": ["rubberDucky"], "Rubber Star Ball": ["ball"],
    "Shape Book": ["book"], "Teddy Bear": ["teddyBear"], "Toy Book": ["book"], "Train": ["truck"],
    "Veggies Food Bowl": ["veggie"],
}
# The whole lists of the toys whose words the voice and song pages name: (concept, baby talk, recognized words).
BALL = ("ball", ["ba"], ["ball", "ba"])
RECORD_WORDS = ("record", ["moo koo"], ["music", "record", "record player", "moo koo"])
TOY_ENTRIES = {
    "Beach Ball": [BALL], "Rubber Duo Ball": [BALL], "Rubber Star Ball": [BALL],
    "Floor Piano": [("piano", ["pa no"], ["piano", "pa no"]), ("piano", ["kee ba"], ["keyboard", "kee ba"])],
    "Milk Bottle": [("milkBottle", ["ba ba"], ["bottle", "ba ba"]),
                    ("milkBottle", ["ma ka", "moo moo"], ["milk", "milk bottle", "ma ka", "moo moo"])],
    "Record": [RECORD_WORDS], "Record Player": [RECORD_WORDS],
}
# The LoadInfo records whose flags hold 0x80, one in each module with a list and none in a clothing module, in the
# order SortAndCheckLists gives them: by id, the highest first.
LIST_ORDER = (
    ("Firetruck", 10075), ("Train", 10074), ("Record", 10063), ("Record Player", 10062), ("Rattle", 10061),
    ("Plane", 10055), ("Toy Book", 10049), ("Shape Book", 10048), ("Number Book", 10047), ("Color Book", 10046),
    ("Alphabet Book", 10045), ("Floor Piano", 10044), ("Milk Bottle", 10043), ("Peas Food Jar", 10040),
    ("Carrot Food Jar", 10039), ("Banana Food Jar", 10038), ("Veggies Food Bowl", 10035),
    ("Bowl of Meat With Gravy", 10034), ("Oatmeal Food Bowl", 10033), ("Rubber Ducky", 10031), ("Drum", 10030),
    ("Brown Rag Doll", 10028), ("Pink Rag Doll", 10027), ("Clown Doll", 10026), ("Panda Bear", 10025),
    ("Big Teddy Bear", 10024), ("Teddy Bear", 10023), ("Cracker Box", 10018), ("Cookie Jar", 10016),
    ("Dogz Plush", 10013), ("Catz Plush", 10012), ("Bunny", 10011), ("Flowers", 10008), ("Block", 10006),
    ("Rubber Star Ball", 10003), ("Rubber Duo Ball", 10002), ("Beach Ball", 10001), ("Red Toy Car", 10000))
# The dictionary's concepts in the order ConstructDictionary builds it, and its numbers of baby-talk strings and of
# recognized words. In this order every word's place in the flat list is its number.
DICTIONARY_CONCEPTS = (*GLOBAL_WORDS, "truck", "record", "rattle", "book", "piano", "milkBottle", "peas", "carrots",
                       "banana", "veggie", "oatmeal", "rubberDucky", "drum", "dollName2", "dollName1", "clownDoll",
                       "pandaBear", "teddyBear", "cracker", "cookie", "dogzPlush", "catzPlush", "bunny", "butterfly",
                       "blocks", "ball", "toycar")
TALK_COUNT, WORD_COUNT = 53, 125
# The executable's string table: the photo dialog's text, the camera of an unbought copy, and the Baby Book's
# caption, title, navigation and file prompt.
STRINGS = {
    7006: "Do you want to save this photo?\n  It will take %dK of disk space.",
    7075: "You cannot take photos until you purchase Babyz.",
    7868: "FILL THIS IN!", 7869: "%s for %s", 7870: "Pg %d/%d", 7871: "< Empty Book >", 7872: "Cover Page",
    7874: "Please select file to add to end of babybook",
    7873: "Please select file to insert into babybook", 7875: "Please specify file to export the photo to",
    7876: "Please select file to use instead of current photo", 7877: "Last Page",
    # The captions of the book's warnings and questions.
    5571: "Confirm deletion of snapshot file from disk", 5572: "Confirm deletion of page", 5573: "Add Page Failed",
    5575: "Move Page Failed", 5576: "Insert Page Failed",
}
# WarnErr::DoErrorMessage shows warning n with string 0x15df + n.
WARNING_BASE = 0x15df
WARNINGS = {
    0x1e: "You don't have enough memory to take a picture.  Try quitting other applications to free up memory.",
    0x1f: ("A Windows error (%s) occurred while saving your picture.  Please verify you have enough hard disk space "
           "available."),
    0x20: "There are no Babyz out to photograph. Please bring one out before you start taking pictures.",
    0x21: "You cannot Auto Save more than %s Babyz photos.  Please delete some to make more room.",
    0x47: ("There are Babyz out to photograph but they are all behind the door or hidden inside something. At least "
           "one Babyz must be not hidden before you start taking pictures."),
    0x4f: "Babyz could not find IBM ViaVoice in the registry. It may not be installed.",
    0x51: ("The Voice Recognition Engine is currently turned off.  Please click the yellow microphone button to turn "
           "it on."),
    0x52: "The microphone is currently turned off.  Please click the yellow microphone button to turn it on.",
    0x53: "Babyz could not find the IBM ViaVoice software; it may not be installed.",
    0x55: ("Babyz cound not find the IBM ViaVoice Family Model.  If you just installed Babyz, you must RESTART your "
           "computer to allow Voice Recognition to function properly.  Otherwise, try re-installing Babyz, or see the "
           "Troubleshooting section of the Help File."),
    0x5b: ("Before using the microphone for the first time, if you haven't yet setup your microphone, please choose "
           "the Setup option from the Voice Rec menu.  Otherwise, your microphone may not work well.  If you're "
           "having trouble getting the microphone to work, please go to the Troubleshooting section of the help "
           "file."),
    0x5c: ("There is a problem turning on the microphone.\r\n\r\nPlease quit and relaunch Babyz, and try turning on "
           "the microphone again."),
    0x60: ("DirectMusic did not initialize properly.  See the help file troubleshooting section to find out how to "
           "fix it. (General Error: %s)."),
    0x61: "Do you also want to delete the %s photograph file?",
    0x62: "Are you sure you want to delete this page from the baby book?",
    0x64: ("%s's Baby Book already has a maximum of %s pages in it. The photo was not added to the Baby Book. Please "
           "delete a page from the Baby Book before adding a photo to it."),
    0x66: ("This Baby Book already has a maximum of %s pages in it. Pages cannot be moved when the Baby Book is full. "
           "Please delete a page from the Baby Book before moving any of its pages."),
}
# Dialogs by number: the caption and the controls the pages name.
DIALOGS = {
    128: ("General Options", {1016: "Babyz &Sounds On", 1018: "&Auto Save Photos"}),
    135: ("Babyz Photo Shoot", {1052: "Take Another Photo", 1053: "Take Other Babyz Photos",
                                1054: "Take All Babyz Photos", 1: "Save", 1213: "Put in Babyboo&k",
                                1214: "Put in new picture frame", 2: "Cancel", 9: "Help",
                                1055: " &Include background in photo",
                                1051: " &Auto Save Photos  (Turn this Off in General Options)"}),
    199: ("", {1220: "", 1234: "[Naviation Text]", 1236: "[Title]"}),
    201: ("There are multiple Babyz in the picture...", {1233: "Add Photo", 1232: "Cancel"}),
    203: ("Choose Baby Book", {1245: "OK", 1246: "Cancel",
                               1244: "Please select the baby book you would like to open, from the list below."}),
    204: ("Where do you want to move page to?", {1249: "OK", 1250: "Cancel",
                                                 1248: "Please select the location to move the current page to. "}),
    242: ("Voice Recognition Practice Mode", {1266: "Try another word", 1: "Done"}),
}
# The practice dialog's prompt, a static control without an id of its own.
PRACTICE_PROMPT = "Try speaking the word:"
# The executable's bitmap that a page shows for a missing photo.
MISSING_PHOTO = "205"
VOICE_MENU = [(20063, "ViaVoice &Setup Microphone..."), (20065, "ViaVoice Recognition &Options..."),
              (20067, "Voice Recognition &Practice...")]
OPEN_BOOK = (20060, "Open Baby Boo&k...\t")
BOOK_MENU = [(20061, "&Add Page to End"), (20051, "&Insert Page"), (20052, "&Delete this Page"), (20053, "&Move Page"),
             (20062, "C&hange Photo"), (20054, "&Export Photo to Disk"), (20056, "Goto &Previous Page"),
             (20057, "Goto Ne&xt Page"), (20058, "Goto &First Page"), (20059, "Goto &Last Page"),
             (20055, "&Close Baby Book")]
# handle_menu_command subtracts 20051 and jumps through the table at 0x501480. Each case calls its handler first,
# except Close Baby Book, which first destroys the window.
MENU_TABLE, FIRST_COMMAND = 0x501480, 20051
BOOK_HANDLERS = {
    20051: "?on_insert_baby_book_page@BabyBook@@AAEXXZ", 20052: "?on_delete_current_page@BabyBook@@AAEXXZ",
    20053: "?on_move_baby_book_page@BabyBook@@AAEXXZ", 20054: "?on_export_photo@BabyBook@@AAEXXZ",
    20055: "?close_baby_book@BabyBook@@AAEXXZ", 20056: "?go_to_previous_page@BabyBook@@AAEXXZ",
    20057: "?go_to_next_page@BabyBook@@AAEXXZ", 20058: "?goto_first_page@BabyBook@@AAEXXZ",
    20059: "?goto_last_page@BabyBook@@AAEXXZ", 20061: "?on_add_baby_book_page_to_end@BabyBook@@AAEXXZ",
    20062: "?on_change_photo@BabyBook@@AAEXXZ",
}
CAMERA_SLOT = 62
# The house page's camera lays out the photo dialog from the resource's places (web/babyz/camera-plan.mjs).
CAMERA_PLAN = Path(__file__).resolve().parents[2] / "web/babyz/camera-plan.mjs"
# The house page's Baby Book window takes its size, places and bitmaps from the executable
# (web/babyz/book-plan.mjs). on_initialize_baby_book_dialog_box sizes the window (push height, push width at
# BOOK_SIZE), then stores 28 numbers 16 bytes apart from BOOK_PLACES, each a mov [reg + offset], imm32: every place's
# left, top, right and bottom. It moves the control of each place there.
BOOK_PLAN = Path(__file__).resolve().parents[2] / "web/babyz/book-plan.mjs"
BOOK_SIZE, BOOK_PLACES, PLACE_STORES = 0x4ff037, 0x4ff112, 28
PLACES = {0x6a8ac: "close", 0x6a8bc: "file", 0x6a8cc: "next", 0x6a8dc: "previous", 0x6a8ec: "title",
          0x6a8fc: "caption", 0x6a90c: "photo"}
# The BabyBook constructor loads sixteen bitmaps 0x25 bytes apart: push number, the call of
# GetDIBHandleForBitmapResource at +0x12, and mov [ecx + offset], eax at +0x1d.
BITMAP_LOADS, BITMAP_COUNT, BITMAP_STEP = 0x5014da, 16, 0x25
# The routines that draw the background, the cover, a page and the page line's background: where each fills a
# rectangle with four mov [ebp - n], imm32, and where it reads the bitmap's offset.
BOOK_DRAWS = {"background": (0x4fd3ca, 0x4fd423), "cover": (0x4fd9ee, 0x4fda52), "page": (0x4fd9ee, 0x4fdaa0),
              "lineBack": (0x4fe00f, 0x4fe068)}
# Each button's routine draws its place with the bitmap of its state, which the routine compares with 0, 1 and 2
# (cmp [ebp - 8], n, then a jump to the drawing): resting, lit and pressed, as on_file_button_normal, _highlit and
# _depressed set them.
BOOK_BUTTONS = {"file": "?update_file_button@BabyBook@@AAEXPAUHDC__@@@Z",
                "close": "?update_quit_button@BabyBook@@AAEXPAUHDC__@@@Z",
                "previous": "?update_previous_button@BabyBook@@AAEXPAUHDC__@@@Z",
                "next": "?update_next_button@BabyBook@@AAEXPAUHDC__@@@Z"}
BUTTON_CODE = 0x139
# The page line stays where dialog 199 places control 1234. The template's 174 by 157 units become the window's 479
# by 471 pixels with a font 11 pixels wide and 24 high, which converts the control's place.
PAGE_LINE, FONT_UNITS = 1234, (11, 24)
# Accelerator table 125: Ctrl+Z (FVIRTKEY, FNOINVERT and FCONTROL) runs Open Baby Book... .
ACCELERATORS, OPEN_BOOK_KEY = "125", (0x0b, ord("Z"), 20060)
SONGS = ("Bingo.mid", "Brahms.mid", "Good Fellow.mid", "London Bridge.mid", "Mary Had.mid", "Minuet G.mid",
         "Old MacDonald.mid", "Polly Wolly.mid", "Pop Goes.mid", "Rockabye.mid", "Row Row.mid", "Skip To.mid",
         "Sonatina.mid", "This Old Man.mid", "Twinkle.mid")
COLOUR_TABLE = 0x7a3930
COLOURS = ("DB", "LB", "MB", "Gy", "DG", "LG", "MG", "DO", "LO", "MO", "P", "DP", "LP", "MP", "DR", "MR", "W", "DY",
           "LY", "MY")
NEEDLE = "RECORD_PLAYER_NEEDLE_X1"
BANNERS = {RECORD: ("BEVENT_RECORD_X1", "Put this Record on the Record Player to hear some music."),
           PLAYER: ("BEVENT_RECORD_PLAYER_X1", "Put a Record on the Record Player and watch your Babyz dance!")}
SCRATCHES = ["scratchyrecord01.wav", "scratchyrecord02.wav"]
# The slot of the closets' sound list that SpriteCloset::RunAlways plays, the record module's LoadInfo record, and its
# own sound list.
CASE_SLOT, CASE_SOUND = 1, "caseopen01.wav"
RECORD_INFO = [{"name": "Sprite_Record_X1", "id": 10063, "flags": 0x200a3}]
RECORD_LIST = ["b2.wav", "b3.wav", "b4.wav", "b5.wav", "b6.wav", "b6.wav", "b8.wav"]
# The doll modules: the appearance that InitToyExtraCode pushes, the word concept it stores at field 0x3e08 (the Big
# Teddy Bear stores none), its call of slot +0x440, the module's main table and its PetzNew of the doll's size.
DOLLS = {
    "Panda Bear": ("Panda", 91, 0x1000113a, 0x10002644, 0x10001357),
    "Pink Rag Doll": ("dolly", 93, 0x1000113a, 0x10002644, 0x10001357),
    "Brown Rag Doll": ("dolly2", 94, 0x1000113a, 0x10002644, 0x10001357),
    "Clown Doll": ("clown", 92, 0x1000113a, 0x10002644, 0x10001397),
    "Teddy Bear": ("BrownTeddy", 89, 0x1000113a, 0x10002644, 0x10001357),
    "Big Teddy Bear": ("BigWhiteTeddy", None, 0x10001130, 0x1000264c, 0x10001357),
}
DOLL_CONCEPTS = {91: "pandaBear", 93: "dollName1", 94: "dollName2", 92: "clownDoll", 89: "teddyBear"}
# InitToyExtraCode, slot +0x3e8 of the main table, pushes the size and the name kept at DOLL_NAME from DOLL_PUSHES,
# and five modules store the concept at DOLL_STORE.
DOLL_EXTRA_CODE, DOLL_PUSHES, DOLL_STORE, DOLL_NAME, DOLL_SIZE = 0x10001120, 0x10001124, 0x10001130, 0x10007304, 0x45cc
# A doll module holds filmstrips, sounds, texts, strings and its LoadInfo catalogue, and no part of a model.
DOLL_KINDS = {"FLH", "FLM", "WAV", "TXT", "6", "10"}
# Each skeleton's balls, frames and groups, the doll's cumulative group ends and the frame files' text, first frame
# and frame size.
SKELETONS = {"DOLL": (18, 575, 21), "BABY": (120, 7444, 422)}
DOLL_GROUP_ENDS = (1, 22, 38, 58, 89, 110, 141, 172, 203, 234, 265, 296, 327, 358, 389, 420, 451, 482, 513, 544, 575)
FRAME_TEXT = b"PFM_[V1.0] (c) 1999 PF.Magic Inc. Babyz.\0"
FIRST_FRAME, FRAME_SIZE = 47, 196
# The rows of each section of the six appearances.
DOLLY_SECTIONS = {"num ballz": 1, "default scales": 2, "texture list": 5, "ballz info": 18, "add ball": 23,
                  "project ball": 7, "move": 5, "omissions": 3, "linez": 14, "paint ballz": 2}
DOLL_SECTIONS = {
    "PANDA": {"num ballz": 1, "default scales": 2, "texture list": 2, "ballz info": 18, "add ball": 1, "move": 3,
              "omissions": 2, "linez": 10, "paint ballz": 12},
    "DOLLY": DOLLY_SECTIONS, "DOLLY2": DOLLY_SECTIONS,
    "CLOWN": {"num ballz": 1, "default scales": 2, "texture list": 4, "ballz info": 18, "add ball": 17,
              "project ball": 5, "move": 5, "omissions": 3, "linez": 16, "paint ballz": 3},
    "BROWNTEDDY": {"num ballz": 1, "default scales": 2, "texture list": 2, "ballz info": 18, "add ball": 1, "move": 3,
                   "omissions": 2, "linez": 10, "paint ballz": 9},
    "BIGWHITETEDDY": {"num ballz": 1, "default scales": 2, "texture list": 2, "ballz info": 18, "move": 4,
                      "omissions": 1, "linez": 9, "paint ballz": 9},
}
DOLL_TEXTURES = ("COTTONWHITE", "POLKACLOWN", "PLAIDRED", "TERRYPINK", "BLACKNOISE", "COTTONRED", "PLAIDBLUE",
                 "TERRYBROWN", "TEDDY1")
# The appearances that texture a ball of a colour from 150 through 229, which Babyz textures and Petz 5 does not, and
# those colours.
BEYOND_PETZ_COLOURS = {"DOLLY": {227}, "DOLLY2": {227}, "CLOWN": {227}}
UNNAMED_APPEARANCES = ("PIGGY", "SANTA", "WITCH")
POLYGON_APPEARANCES = ["AB", "ABX", "AG", "AGX", "BB", "BBX", "BG", "BGX", "BRB", "BRBX", "BRG", "BRGX", "CR", "CU",
                       "SH", "WB", "WBX", "WG", "WGX"]
EYELASH_APPEARANCES = ["AG", "AGX", "BG", "BGX", "BRG", "BRGX", "WG", "WGX"]
SPECIES = {"BABYMASTER": ["3"], "BUNNY": ["0"]}
# The commands of SCP/BABY that Petz 5's table lacks.
BABY_ONLY_COMMANDS = {"lookAtUserEarCock0", "lookForward0", "playVocalAction2", "playLayeredVocalAction3"}
SHADE_TABLES = 0x789364
ROOM_BACKDROPS = {"Attic": "ATTIC", "Back Yard": "BACKYARD", "Clothes Closet": "CLOTHESCLOSET",
                  "Family Room": "FAMILYROOM", "Kitchen": "KITCHEN", "Nursery": "NURSERY", "Playroom": "PLAYROOM"}
# Petz 5's tracked program tables.
PETZ_PROGRAM = Path(__file__).resolve().parents[2] / "resources/petz/program"
TOKEN = re.compile(r'"([^"]*)"|([^\s",]+)')


def vocabulary(text: str) -> list[tuple[str, list[str], list[str]]]:
    """The entries of a voice list as (concept, baby talk, recognized words). A comment runs from a semicolon to the
    end of its line, a concept tag stands bare, and each of its two lists of quoted strings ends with an empty one."""
    tokens = TOKEN.findall(re.sub(r";[^\n]*", "", text))
    entries, position = [], 0
    while position < len(tokens):
        tag = tokens[position][1]
        if not tag.startswith(CONCEPT_PREFIX):
            raise AssertionError(f"No concept tag at token {position}")
        position += 1
        lists = []
        for _ in range(2):
            words = []
            while tokens[position] != ("", ""):
                quoted, bare = tokens[position]
                if bare:
                    raise AssertionError(f"Unquoted {bare} in a list")
                words.append(quoted)
                position += 1
            position += 1
            lists.append(words)
        entries.append((tag.removeprefix(CONCEPT_PREFIX), *lists))
    return entries


def menu_items(items: list) -> list[tuple[int, str]]:
    """The commands of a menu and its submenus, in order."""
    found = []
    for item in items:
        if "items" in item:
            found += menu_items(item["items"])
        elif item.get("id"):
            found.append((item["id"], item["text"]))
    return found


def string(pe: PeFile, number: int) -> str:
    entries, _note = strings.decode_block(pe.get("6", str(number // 16 + 1)))
    return entries[number % 16]


def module_bytes(module: pefile.PE, address: int, size: int) -> bytes:
    return module.get_data(address - module.OPTIONAL_HEADER.ImageBase, size)


@unittest.skipUnless(os.environ.get("BABYZ_GAME_DIR") and (GAME / EXE).is_file(),
                     "Set BABYZ_GAME_DIR to compare with a Babyz installation.")
class InstalledMediaTests(unittest.TestCase):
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

    def text(self, address: int) -> str:
        """The string that the push imm32 or mov r32, imm32 at the address names."""
        target, = struct.unpack_from("<I", self.code(address, 5), 1)
        return self.data_string(target)

    def data_string(self, address: int) -> str:
        data = self.exe.get_data(address - self.base, 260)
        return data[:data.index(b"\0")].decode("cp1252")

    def called(self, address: int) -> int:
        code = self.code(address, 5)
        self.assertEqual(code[0], 0xe8, f"{address:#x}")
        return address + 5 + struct.unpack_from("<i", code, 1)[0]

    def concept_names(self) -> list[str]:
        """The names WordConceptIndex2String gives the concepts, from each case's mov eax, imm32."""
        bound, jump = self.code(CONCEPT_BOUND, 7), self.code(CONCEPT_JUMP, 7)
        self.assertEqual((bound[:3].hex(), jump[:3].hex()), ("817df8", "ff248d"))
        last, = struct.unpack_from("<I", bound, 3)
        table, = struct.unpack_from("<I", jump, 3)
        names = []
        for concept in range(last + 1):
            case, = struct.unpack("<I", self.code(table + 4 * concept, 4))
            self.assertEqual(self.code(case, 1), b"\xb8", concept)
            names.append(self.text(case).removeprefix(CONCEPT_PREFIX))
        return names

    def test_reference_builds(self):
        for name, digest in FINGERPRINTS.items():
            self.assertEqual(sha256((GAME / name).read_bytes()).hexdigest(), digest, name)
        for name in VIAVOICE_SETUP:
            self.assertTrue((GAME / name).is_file(), name)
        readme = " ".join((GAME / README).read_text(encoding="cp1252").split())
        for line in README_LINES:
            self.assertIn(line, readme)

    def test_exports_and_tables_name_the_cited_routines(self):
        self.assertEqual({name: self.exports[name] for name in EXPORTS}, EXPORTS)
        for table, slots in VTABLES.items():
            for offset, name in slots.items():
                target, = struct.unpack("<I", self.code(self.exports[table] + offset, 4))
                self.assertEqual(target, self.exports[name], f"{table}+{offset:#x}")
        self.assertEqual({address: self.imports[address] for address in IMPORTS}, IMPORTS)

    def test_original_code_behind_the_pages(self):
        for address, expected in CODE:
            self.assertEqual(self.code(address, len(expected) // 2).hex(), expected, f"{address:#x}")
        for address, name in CALLS.items():
            self.assertEqual(self.called(address), self.exports[name], f"{address:#x}")
        for address, routine in LOCAL_CALLS.items():
            self.assertEqual(self.called(address), routine, f"{address:#x}")
        for address in STRCMP_CALLS:
            self.assertEqual(self.called(address), STRCMP, f"{address:#x}")
        for address, name in IMPORT_CALLS.items():
            code = self.code(address, 6)
            self.assertEqual(code[:2].hex(), "ff15", f"{address:#x}")
            self.assertEqual(self.imports[struct.unpack_from("<I", code, 2)[0]], name, f"{address:#x}")
        self.assertEqual({address: self.text(address) for address in LITERALS}, LITERALS)
        self.assertEqual({address: self.data_string(address) for address in DATA_STRINGS}, DATA_STRINGS)

    def test_engine_routines_come_from_smapi(self):
        smapi = pefile.PE(str(GAME / "Smapi.dll"))
        ordinals = {symbol.ordinal: symbol.name.decode() for symbol in smapi.DIRECTORY_ENTRY_EXPORT.symbols
                    if symbol.name}
        engine = {entry.dll.decode().lower(): entry.imports for entry in self.exe.DIRECTORY_ENTRY_IMPORT}
        self.assertTrue(all(item.name is None for item in engine["smapi.dll"]))
        slots = {item.address: ordinals[item.ordinal] for item in engine["smapi.dll"]}
        self.assertEqual(sorted(slots.values()), sorted(SMAPI_ROUTINES))
        self.assertEqual([item.name.decode() for item in engine["uvocab.dll"]], ["VtGeneratePronunciations"])
        for address, name in SMAPI_CALLS.items():
            thunk = self.code(self.called(address), 6)
            self.assertEqual(thunk[:2].hex(), "ff25", f"{address:#x}")
            self.assertEqual(slots[struct.unpack_from("<I", thunk, 2)[0]], name, f"{address:#x}")
        # The second connection's names lie in the part of .data that the file does not store, so they start empty.
        data = next(section for section in self.exe.sections if section.Name.rstrip(b"\0") == b".data")
        # So does the _fmode value the C runtime's start-up reads: it is 0, text mode.
        for address in (*EMPTY_NAMES, TEXT_MODE):
            self.assertGreaterEqual(address - self.base, data.VirtualAddress + data.SizeOfRawData)
            self.assertLess(address - self.base, data.VirtualAddress + data.Misc_VirtualSize)

    def test_microphone_practice(self):
        # Dialog 242 loads the vocabulary and resets the attempt count only on entry.
        self.assertEqual(self.called(0x51cdf4), 0x5080eb)
        self.assertEqual(self.code(0x51cdf9, 10).hex(), "c70524627c0000000000")
        # Try another word (1266) picks a new place, redrawing a repeat if there are at least two.
        self.assertEqual(self.code(0x51cf5c, 16).hex(), "81bd70fffffff20400000f84b6000000")
        self.assertEqual(self.code(0x51d046, 26).hex(), "8b4da43b0d28627c00752c8b15c45d7c00895584837d84027c1d")
        # The recognized text is compared with the target. A match presses Try another word.
        self.assertEqual(self.called(0x51d25c), STRCMP)
        self.assertEqual(self.code(0x51d2a0, 12).hex(), "6a0068f20400006811010000")
        self.assertEqual(self.called(0x51d2b2), 0x51cd52)
        self.assertEqual(self.text(0x51d1a3), "Try %d: Failed to recognize anything.")
        self.assertEqual(self.text(0x51d272), "Try %d: Recognized %s!  Now let's try another word.")
        self.assertEqual(self.text(0x51d2c4), "Try %d: Recognized %s!")
        self.assertEqual(self.code(0x51d30c, 15).hex(), "8b1524627c0083c201891524627c00")
        # Done and window close both clear the handle checked by UpdateVoiceRecPracticeDialog.
        for at in (0x51cf71, 0x51d0a1):
            self.assertEqual(self.code(at, 10).hex(), "c70520627c0000000000")
        self.assertEqual(self.code(0x51d153, 9).hex(), "833d20627c00007505")

    def test_strings_dialogs_and_menus(self):
        pe = PeFile(GAME / EXE)
        self.assertEqual({number: string(pe, number) for number in STRINGS}, STRINGS)
        self.assertEqual({number: string(pe, WARNING_BASE + number) for number in WARNINGS}, WARNINGS)
        for number, (caption, named) in DIALOGS.items():
            with self.subTest(dialog=number):
                dialog = dialogs.decode(pe.get("5", str(number)))
                controls = {control["id"]: control for control in dialog["controls"]}
                self.assertEqual(dialog["caption"], caption)
                self.assertEqual({key: controls[key]["text"] for key in named}, named)
        # Take Another Photo is the photo dialog's default button, the book's caption is an edit box, the practice
        # dialog shows its prompt, and the executable holds the bitmap of a missing photo.
        self.assertEqual(int(next(control["style"] for control in dialogs.decode(pe.get("5", "135"))["controls"]
                                  if control["id"] == 1052), 16) & 0xf, 1)
        # The camera's dialog takes the dialog's size and every control's place from the resource.
        plan = CAMERA_PLAN.read_text(encoding="utf-8")
        places = {int(ident): tuple(map(int, rect.split(", "))) for ident, rect in re.findall(
            r'\{id: (\d+), name: "\w+",(?: text: "[^"]*",)?\s*rect: \[([\d, ]+)\]\}', plan)}
        photo = dialogs.decode(pe.get("5", "135"))
        self.assertEqual(places, {control["id"]: (control["x"], control["y"], control["width"], control["height"])
                                  for control in photo["controls"]})
        self.assertEqual(re.search(r"width: (\d+), height: (\d+),\s*controls", plan).groups(),
                         (str(photo["width"]), str(photo["height"])))
        caption = next(control for control in dialogs.decode(pe.get("5", "199"))["controls"] if control["id"] == 1220)
        self.assertEqual(caption["class"], "Edit")
        # ES_MULTILINE and ES_WANTRETURN: Enter types a line break, CR LF, into the caption
        # (babyz/photos-and-baby-book.md).
        self.assertEqual(int(caption["style"], 16) & 0x1004, 0x1004)
        self.assertIn(PRACTICE_PROMPT, {control["text"] for control in dialogs.decode(pe.get("5", "242"))["controls"]})
        self.assertIn(MISSING_PHOTO, {r.name for r in pe.resources if r.kind == "2"})
        bar = menus.decode(pe.get("4", "120"))
        popups = {item["text"]: menu_items(item["items"]) for item in bar["items"] if "items" in item}
        self.assertEqual(popups["&Voice Rec"], VOICE_MENU)
        self.assertIn(OPEN_BOOK, popups["&Babyz"])
        self.assertEqual(menu_items(menus.decode(pe.get("4", "200"))["items"]), BOOK_MENU)
        for command, name in BOOK_HANDLERS.items():
            case, = struct.unpack("<I", self.code(MENU_TABLE + 4 * (command - FIRST_COMMAND), 4))
            self.assertEqual(self.called(case + self.code(case, 16).index(b"\xe8")), self.exports[name], command)
        # Dialog 201 has an alphabetically sorted extended-selection list and a multiline caption.
        controls = {c["id"]: c for c in dialogs.decode(pe.get("5", "201"))["controls"]}
        self.assertEqual(int(controls[1240]["style"], 16) & 0x102, 0x102)
        self.assertEqual(int(controls[1230]["style"], 16) & 4, 4)
        # The book's small dialogs take their sizes, texts and places from the original templates.
        book = BOOK_PLAN.read_text(encoding="utf-8")
        for name, number in (("GROUP_PHOTO", 201), ("CHOOSE_BOOK", 203), ("MOVE_PAGE", 204)):
            with self.subTest(dialog=name):
                block = book[book.index(f"export const {name} = "):]
                block = block[:block.index("])});")]
                dialog = dialogs.decode(pe.get("5", str(number)))
                self.assertEqual(re.search(r'caption: "([^"]*)", width: (\d+), height: (\d+),', block).groups(),
                                 (dialog["caption"], str(dialog["width"]), str(dialog["height"])))
                self.assertEqual({int(ident): (text, tuple(map(int, rect.split(", ")))) for ident, text, rect in
                                  re.findall(r'\{id: (\d+), name: "\w+",(?: text: "([^"]*)",)?\s*rect: \[([\d, ]+)\]\}',
                                             block)},
                                 {control["id"]: (control.get("text") or "", (control["x"], control["y"],
                                                                              control["width"], control["height"]))
                                  for control in dialog["controls"]})
        menu = book[book.index("export const BOOK_MENU"):]
        menu = menu[:menu.index("]);")]
        self.assertEqual([text for text in re.findall(r'text: "([^"]*)"', menu) if text != "Navigation"],
                         [text.replace("&", "") for _, text in BOOK_MENU])
        for number in (5571, 5572, 5573, 5575, 5576, 7873, 7874, 7876):
            self.assertIn(f'"{STRINGS[number]}"', book, number)

    def test_baby_book_window(self):
        pe = PeFile(GAME / EXE)
        plan = BOOK_PLAN.read_text(encoding="utf-8")
        size = self.code(BOOK_SIZE, 10)
        self.assertEqual((size[0], size[5]), (0x68, 0x68))
        (height,), (width,) = struct.unpack_from("<I", size, 1), struct.unpack_from("<I", size, 6)
        stores = {}
        for number in range(PLACE_STORES):
            store = self.code(BOOK_PLACES + 16 * number, 10)
            self.assertEqual(store[0], 0xc7, number)
            offset, value = struct.unpack_from("<Ii", store, 2)
            stores[offset] = value
        places = {name: [stores.pop(offset + 4 * side) for side in range(4)] for offset, name in PLACES.items()}
        self.assertEqual(stores, {})
        loads = {}
        for number in range(BITMAP_COUNT):
            load = BITMAP_LOADS + BITMAP_STEP * number
            self.assertEqual(self.code(load, 1), b"\x68", number)
            self.assertEqual(self.called(load + 0x12), self.exports[GET_DIB], number)
            store = self.code(load + 0x1d, 6)
            self.assertEqual(store[:2].hex(), "8981", number)
            loads[struct.unpack_from("<I", store, 2)[0]] = struct.unpack_from("<I", self.code(load, 5), 1)[0]
        drawn = {}
        for name, (fill, read) in BOOK_DRAWS.items():
            code = self.code(fill, 28)
            self.assertEqual([code[7 * side:7 * side + 3].hex() for side in range(4)],
                             ["c745f0", "c745f4", "c745f8", "c745fc"], name)
            drawn[name] = {"bitmap": loads[struct.unpack_from("<I", self.code(read, 6), 2)[0]],
                           "rect": [struct.unpack_from("<i", code, 7 * side + 3)[0] for side in range(4)]}
        buttons = {}
        for name, routine in BOOK_BUTTONS.items():
            code = self.code(self.exports[routine], BUTTON_CODE)
            self.assertEqual([place for offset, place in PLACES.items() if struct.pack("<I", offset) in code], [name])
            bitmaps = []
            for state in range(3):
                at = code.index(bytes([0x83, 0x7d, 0xf8, state])) + 4
                self.assertIn(code[at], (0x0f, 0x74), (name, state))
                branch = (at + 6 + struct.unpack_from("<i", code, at + 2)[0] if code[at] == 0x0f
                          else at + 2 + struct.unpack_from("<b", code, at + 1)[0])
                bitmaps.append(min((code.find(struct.pack("<I", offset), branch), bitmap)
                                   for offset, bitmap in loads.items()
                                   if code.find(struct.pack("<I", offset), branch) >= 0)[1])
            buttons[name] = {"rect": places[name], "bitmaps": bitmaps}
        dialog = dialogs.decode(pe.get("5", "199"))

        def pixels(x: int, y: int) -> list[int]:
            return [(x * FONT_UNITS[0] + 2) // 4, (y * FONT_UNITS[1] + 4) // 8]

        self.assertEqual(pixels(dialog["width"], dialog["height"]), [width, height])
        line = next(control for control in dialog["controls"] if control["id"] == PAGE_LINE)
        places["line"] = pixels(line["x"], line["y"]) + pixels(line["x"] + line["width"], line["y"] + line["height"])

        def numbers_of(text: str) -> list[int]:
            return [int(number) for number in text.split(", ")]

        self.assertEqual(re.search(r"BOOK_WINDOW = Object\.freeze\(\{width: (\d+), height: (\d+),", plan).groups(), (str(width), str(height)))
        self.assertEqual({name: {"bitmap": int(bitmap), "rect": numbers_of(rect)} for name, bitmap, rect in re.findall(
            r"(\w+): \{bitmap: (\d+), rect: \[([\d, ]+)\]\}", plan)}, drawn)
        self.assertEqual({name: {"rect": numbers_of(rect), "bitmaps": numbers_of(bitmaps)} for name, rect, bitmaps
                          in re.findall(r"(\w+): \{rect: \[([\d, ]+)\], bitmaps: \[([\d, ]+)\]\}", plan)}, buttons)
        self.assertEqual({name: numbers_of(rect) for name, rect in re.findall(
            r"\b(title|caption|photo|line): \[([\d, ]+)\]", plan)},
            {name: places[name] for name in ("title", "caption", "photo", "line")})
        self.assertEqual(re.search(r"missing: (\d+)", plan).group(1), MISSING_PHOTO)
        # Ctrl+Z opens the chooser. Its list is sorted, the list of Move Page is not.
        table = pe.get("9", ACCELERATORS)
        self.assertIn(OPEN_BOOK_KEY, [struct.unpack_from("<HHH", table, at) for at in range(0, len(table), 8)])
        styles = [int(next(control["style"] for control in dialogs.decode(pe.get("5", number))["controls"]
                            if control["id"] == ident), 16) for number, ident in (("203", 1243), ("204", 1247))]
        self.assertEqual([style & 2 for style in styles], [2, 0])

    def test_microphone_and_meter_frames(self):
        frames = {frame["name"] for frame in frames_of(PeFile(GAME / LIBRARY), BAR_FILMSTRIP)}
        corners = ("TL", "TR", "LL", "LR")
        self.assertLessEqual({f"Mic_{corner}_{state}" for corner in corners for state in "LD"}, frames)
        self.assertLessEqual({f"{kind}_{step}" for kind in ("Vert", "Horz") for step in range(1, 9)}, frames)
        self.assertEqual(struct.unpack_from("<I", self.code(METER_JUMP, 7), 3)[0], METER_TABLE)
        for step in range(1, 9):
            case, = struct.unpack("<I", self.code(METER_TABLE + 4 * (step - 1), 4))
            self.assertEqual((self.code(case + 6, 7).hex(), self.code(case + 0x15, 7).hex()),
                             ("83b9c447000001", "83bac447000003"), step)
            self.assertEqual((self.text(case + 0xb4), self.text(case + 0x173)), (f"Vert_{step}", f"Horz_{step}"))
        self.assertEqual({address: struct.unpack("<d", self.code(address, 8))[0] for address in LEVEL_SCALE},
                         LEVEL_SCALE)

    def test_vocabulary(self):
        library = PeFile(GAME / LIBRARY)
        text = library.get("TXT", "VOICEREC_GLOBAL").decode("cp1252")
        self.assertEqual(len(text.splitlines()), GLOBAL_LINES)
        entries = vocabulary(text)
        words = {}
        for concept, _talk, recognized in entries:
            words.setdefault(concept, []).extend(recognized)
        self.assertEqual(words, GLOBAL_WORDS)
        self.assertEqual([talk for concept, talk, _ in entries if concept == "grandma"], [["ga ma"]])
        # WordConceptIndex2String numbers the concepts.
        names = self.concept_names()
        self.assertEqual(names[:9], list(FIRST_CONCEPTS))
        self.assertEqual(names[9:31], list(BOOK_CONCEPTS))
        self.assertEqual(names[31:39], list(SPOKEN_CONCEPTS))
        self.assertEqual(names[39:FIRST_TOY_CONCEPT], [f"futureInstinct{number:02}" for number in range(1, 50)])
        self.assertEqual((names[FIRST_TOY_CONCEPT], names[LAST_TOY_CONCEPT]), ("ball", "veggie"))
        # Each toy module that has a list names it after string 1002, its art folder.
        toys = {}
        for path in sorted((GAME / "Resource/Toyz").glob("*.toy")):
            module = PeFile(path)
            lists = [r.name for r in module.resources if r.kind == "TXT" and r.name.startswith("VOICEREC_")]
            if lists:
                self.assertEqual(lists, ["VOICEREC_" + string(module, 1002).upper()], path.name)
                toys[path.stem] = vocabulary(module.get("TXT", lists[0]).decode("cp1252"))
        self.assertEqual({stem: [concept for concept, *_ in toy] for stem, toy in toys.items()}, TOY_CONCEPTS)
        for stem, toy in toys.items():
            for concept, talk, recognized in toy:
                self.assertIn(names.index(concept), range(FIRST_TOY_CONCEPT, LAST_TOY_CONCEPT + 1), stem)
                self.assertLessEqual(set(talk), set(recognized), stem)
        self.assertEqual({stem: toys[stem] for stem in TOY_ENTRIES}, TOY_ENTRIES)
        self.assertEqual(toys["Plane"], toys["Firetruck"])
        self.assertEqual(toys["Train"], toys["Firetruck"])
        self.assertLessEqual(set(words), set(names))
        # The parser stops a list at a syllable that BabyTalkPhoneme2String does not name, and every baby-talk string of
        # the installed lists is made of named syllables.
        self.assertEqual(tuple(self.data_string(SYLLABLE_NAMES + 4 * index) for index in range(len(SYLLABLES))),
                         SYLLABLES)
        for stem, listed in [("global", entries), *toys.items()]:
            for concept, talk, _recognized in listed:
                for spoken in talk:
                    self.assertLessEqual(set(spoken.split()), set(SYLLABLES), f"{stem}: {concept}")

    def test_dictionary_in_the_game_order(self):
        flagged = []
        for folder, pattern in TOY_FOLDERS:
            for path in sorted((GAME / folder).glob(pattern)):
                flagged += [(path.stem, record["id"]) for record in catalogue(PeFile(path)) or ()
                            if record["flags"] & HAS_LIST]
        self.assertEqual(tuple(sorted(flagged, key=lambda record: -record[1])), LIST_ORDER)
        self.assertEqual({stem for stem, _ in LIST_ORDER}, set(TOY_CONCEPTS))
        # The port's preparer reads the lists in that order and keeps the names the executable gives.
        self.assertEqual(CONCEPT_NAMES, tuple(self.concept_names()))
        converted = voice_words(GAME)
        self.assertEqual(tuple(converted["syllables"]), SYLLABLES)
        self.assertEqual(tuple(row["name"] for row in converted["concepts"]), DICTIONARY_CONCEPTS)
        entries = [entry for row in converted["concepts"] for entry in row["entries"]]
        talk = [number for entry in entries for number, _ in entry["talk"]]
        words = [word for entry in entries for word in entry["words"]]
        self.assertEqual(talk, list(range(TALK_COUNT)))
        self.assertEqual([number for number, _ in words], list(range(WORD_COUNT)))
        self.assertEqual(len({text for _, text in words}), WORD_COUNT)
        self.assertEqual({row["name"]: [text for entry in row["entries"] for _, text in entry["words"]]
                          for row in converted["concepts"] if row["name"] in GLOBAL_WORDS}, GLOBAL_WORDS)

    def test_photable_room_sprites(self):
        # DoPhotoDialog passes the control sprite (+0x174) separately from the babies' rectangle.
        self.assertEqual(self.code(0x505c1c, 7).hex(), "ff927401000050")
        self.assertEqual(self.called(0x505c29), self.exports[PHOTO_RECT])
        # Save left, right, top and bottom at -30h, -28h, -2ch, -24h before taking the control's bounds.
        self.assertEqual(self.code(0x504e75, 56).hex(),
                         "8b450c8b08894dd08b550c8b42088945d88b4d0c8b51048955d48b450c8b480c894ddc"
                         "837d08000f84d90000008b55088b028b4d08ff5038")
        # Compare against those saved edges. Touching an edge alone fails the overlap test.
        self.assertEqual(self.code(0x505144, 32).hex(),
                         "8b45d03b45e87d248b4dd43b4dec7d1c8b55d83b55e07e148b45dc3b45e47e0c")
        # GetPhotoRectAndList requests the room's direct sprites. The player draws its own attachments.
        self.assertEqual(self.code(0x504fa4, 4).hex(), "6a006a00")
        self.assertEqual(self.called(0x504fb7), 0x506140)
        self.assertEqual(self.called(0x5061fb), 0x5e3a9f)
        # GetPhotable checks the default-on flag in AlpoSprite. The player and loose disc construct
        # ToySprite, which calls AlpoSprite. A stain sets the same flag explicitly.
        self.assertEqual(self.code(0x40e72a, 6).hex(), "8a80de3d0000")
        self.assertEqual([self.called(at) for at in (0x638c42, 0x63ad2d)], [0x678d58, 0x678d58])
        self.assertEqual(self.called(0x678de1), 0x63ec5c)
        for at in (0x63f102, 0x627e88):
            self.assertEqual(self.code(at, 7).hex(), "c681de3d000001")
        # A door changes the stain's separate drawing flag. Draw calls AlpoSprite only while set.
        self.assertEqual(self.code(0x659309, 6).hex(), "888810450000")
        self.assertEqual(self.code(0x65932e, 6).hex(), "889110450000")
        self.assertEqual(self.code(0x628b7e, 10).hex(), "8a881045000085c97418")
        self.assertEqual(self.called(0x628b9b), 0x649942)
        # The butterfly constructs ToySprite and leaves +0x3dde between the bytes it clears.
        flowers = pefile.PE(str(GAME / "Resource/Toyz/Flowers.toy"))
        imports = {item.address: item.name for entry in flowers.DIRECTORY_ENTRY_IMPORT for item in entry.imports}
        self.assertEqual(flowers.get_data(0x118f, 6).hex(), "ff1550540010")
        self.assertEqual(imports[0x10005450], b"??0ToySprite@@QAE@XZ")
        self.assertEqual(flowers.get_data(0x11ea, 24).hex(), "889edb3d0000889edd3d0000889edf3d0000889ee03d0000")
        self.assertEqual(flowers.get_data(0x5684 + 0x1f4, 4).hex(), "b8410010")
        self.assertEqual(flowers.get_data(0x41b8, 6).hex(), "ff2550520010")
        self.assertEqual(imports[0x10005250], b"?GetPhotable@AlpoSprite@@UBE_NXZ")

    def test_only_the_disc_can_go_in_the_crib_or_on_a_high_chair(self):
        # Record clicks use the common hand release. GetBaskable reads the byte that the
        # disc constructor sets and the player's clears. Both fixtures ask the same slot.
        self.assertEqual(self.called(0x63bed8), 0x64029f)
        self.assertEqual(self.code(0x40e58a, 6).hex(), "8a80cc3d0000")
        self.assertEqual(self.code(0x63adaf, 7).hex(), "c680cc3d000001")
        self.assertEqual(self.code(0x638cea, 7).hex(), "c681cc3d000000")
        for at in (0x6710aa, 0x62cfc8):
            self.assertEqual(self.code(at, 6).hex(), "ff92c0010000")
        # The disc has size 100. Its SetUsed returns immediately when the tray shakes.
        self.assertEqual(self.code(0x63bf2e, 18).hex(), "6a646a088b45fc8b108b4dfcff923c020000")
        self.assertEqual(self.code(0x63bcfa, 13).hex(), "558bec51894dfc8be55dc20400")

    def test_the_record_colour_table(self):
        colours = [self.data_string(struct.unpack("<I", self.code(COLOUR_TABLE + 4 * index, 4))[0])
                   for index in range(len(COLOURS))]
        self.assertEqual(colours, list(COLOURS))

    def test_doll_modules_load_their_models(self):
        importing = set()
        for path in sorted((GAME / "Resource/Toyz").glob("*.toy")):
            module = pefile.PE(str(path))
            if INIT_DOLL in {item.name.decode() for entry in module.DIRECTORY_ENTRY_IMPORT
                             for item in entry.imports if item.name}:
                importing.add(path.stem)
        self.assertEqual(importing, set(DOLLS))
        names = self.concept_names()
        for stem, (appearance, concept, call, table, allocation) in DOLLS.items():
            with self.subTest(doll=stem):
                path = GAME / f"Resource/Toyz/{stem}.toy"
                module = pefile.PE(str(path))
                imports = {item.address: item.name.decode() for entry in module.DIRECTORY_ENTRY_IMPORT
                           for item in entry.imports if item.name}
                size = struct.pack("<I", DOLL_SIZE)
                self.assertEqual(struct.unpack("<I", module_bytes(module, table + 0x3e8, 4))[0], DOLL_EXTRA_CODE)
                self.assertEqual(module_bytes(module, DOLL_PUSHES, 10),
                                 b"\x68" + size + b"\x68" + struct.pack("<I", DOLL_NAME))
                self.assertEqual(module_bytes(module, DOLL_NAME, len(appearance) + 1), appearance.encode() + b"\0")
                if concept is not None:
                    self.assertEqual(module_bytes(module, DOLL_STORE, 10),
                                     bytes.fromhex("c786083e0000") + struct.pack("<I", concept))
                    self.assertEqual(names[concept], DOLL_CONCEPTS[concept])
                # The call of slot +0x440 reaches InitDollLnzAndScp through the module's import table.
                self.assertEqual(module_bytes(module, call, 6).hex(), "ff9040040000")
                thunk = module_bytes(module, struct.unpack("<I", module_bytes(module, table + 0x440, 4))[0], 6)
                self.assertEqual(thunk[:2].hex(), "ff25")
                self.assertEqual(imports[struct.unpack_from("<I", thunk, 2)[0]], INIT_DOLL)
                allocated = module_bytes(module, allocation, 11)
                self.assertEqual(allocated[:7], b"\x68" + size + b"\xff\x15")
                self.assertEqual(imports[struct.unpack_from("<I", allocated, 7)[0]], PETZ_NEW)
                self.assertEqual({r.kind for r in PeFile(path).resources}, DOLL_KINDS)

    def test_doll_and_baby_model_parts(self):
        library = PeFile(GAME / LIBRARY)
        # The installation holds no PtzFiles folder, so every part loads from the library's resources.
        self.assertFalse((GAME / "PtzFiles").exists())
        for name, (balls, frames, groups) in SKELETONS.items():
            with self.subTest(skeleton=name):
                header = library.get("BHD", name)
                self.assertEqual(struct.unpack_from("<4H3I", header), (0xd70, 14, 14, balls, 0, frames, 0))
                self.assertFalse(any(struct.unpack_from("<200H", header, 0x26)[balls:]))
                ends = struct.unpack_from("<H500H", header, 0x1b6)
                self.assertEqual((ends[0], ends[groups]), (groups, frames))
                self.assertFalse(any(ends[groups + 1:]) or any(header[0x5a0:0xd70]))
                self.assertEqual(len(header), 0xd70 + 4 * frames)
                files = sorted(r.name for r in library.resources if r.kind == "BDT" and r.name.startswith(name))
                self.assertEqual(files, sorted(f"{name}{group}" for group in range(groups)))
                for group in range(groups):
                    data = library.get("BDT", f"{name}{group}")
                    self.assertEqual(struct.unpack_from("<IH", data), (len(data), 14), group)
                    self.assertEqual(data[6:FIRST_FRAME], FRAME_TEXT, group)
        # Each doll frame file holds its group's frames from byte 47, one every 196 bytes, with no size changes.
        header = library.get("BHD", "DOLL")
        self.assertEqual(struct.unpack_from("<21H", header, 0x1b8), DOLL_GROUP_ENDS)
        offsets = struct.unpack_from(f"<{DOLL_GROUP_ENDS[-1]}I", header, 0xd70)
        for group, (first, last) in enumerate(zip((0, *DOLL_GROUP_ENDS), DOLL_GROUP_ENDS)):
            data = library.get("BDT", f"DOLL{group}")
            expected = [FIRST_FRAME + FRAME_SIZE * index for index in range(last - first)]
            self.assertEqual(list(offsets[first:last]), expected, group)
            self.assertEqual(len(data), FIRST_FRAME + FRAME_SIZE * (last - first), group)
            changes = {data[offset + FRAME_SIZE - 2:offset + FRAME_SIZE] for offset in expected}
            self.assertEqual(changes, {b"\0\0"}, group)
        commands = command_table((GAME / EXE).read_bytes())
        opcodes = {spec.name: spec.opcode for spec in commands}
        self.assertEqual((len(commands), opcodes["startPos"], opcodes["sequence2"], opcodes["endPos"]),
                         (103, 0x40000000, 0x40000036, 0x40000066))
        doll = ScpFile(library.get("SCP", "DOLL"), commands)
        self.assertEqual((doll.state_count, doll.start_state, len(doll.actions), len(doll.scripts)), (7, 1, 25, 28))
        self.assertEqual({step.command for script in doll.scripts.values() for step in script.instructions},
                         {"frame", "startPos", "sequence2", "endPos"})
        appearances = {r.name: lnz_sections(library.get("LNZ", r.name)) for r in library.resources if r.kind == "LNZ"}
        self.assertEqual(len(appearances), 44)
        self.assertEqual(sorted(name for name, sections in appearances.items() if "polygons" in sections),
                         POLYGON_APPEARANCES)
        self.assertEqual(sorted(name for name, sections in appearances.items() if "eyelash info" in sections),
                         EYELASH_APPEARANCES)
        self.assertEqual({name: sections["species"] for name, sections in appearances.items() if "species" in sections},
                         SPECIES)
        textures, beyond = set(), {}
        for name, counts in DOLL_SECTIONS.items():
            sections = appearances[name]
            self.assertEqual({key: len(rows) for key, rows in sections.items()}, counts, name)
            self.assertEqual(sections["num ballz"], ["18"], name)
            for row in sections["texture list"]:
                texture = PureWindowsPath(row.split()[0])
                self.assertEqual(str(texture.parent).lower(), r"\art\autobuild", name)
                textures.add(texture.stem.upper())
            # [Ballz Info] lists each ball's colour first and its texture last, -1 for none.
            colours = {values[0] for values in map(numbers, sections["ballz info"])
                       if values[7] >= 0 and 150 <= values[0] <= 229}
            if colours:
                beyond[name] = colours
        self.assertEqual(textures, set(DOLL_TEXTURES))
        self.assertEqual(beyond, BEYOND_PETZ_COLOURS)
        for name in DOLL_TEXTURES:
            width, height, texels, _ = indexed_bitmap(library.get("BMP", name))
            self.assertEqual(len(texels), width * height, name)
        for name in UNNAMED_APPEARANCES:
            self.assertEqual(appearances[name]["num ballz"], ["18"], name)

    def test_model_parts_against_petz_5_and_the_port_readers(self):
        library = PeFile(GAME / LIBRARY)
        petz_commands = command_table(script_commands_bytes((PETZ_PROGRAM / SCRIPT_COMMANDS).read_bytes()))
        petz_names = {spec.opcode: spec.name for spec in petz_commands}
        self.assertEqual((len(petz_commands), petz_names[0x40000033], petz_names[0x40000063], petz_names[0x40000036]),
                         (100, "sequence2", "endPos", "setBlendOffset3"))
        baby = ScpFile(library.get("SCP", "BABY"), command_table((GAME / EXE).read_bytes()))
        self.assertEqual((baby.state_count, len(baby.actions), len(baby.scripts)), (72, 698, 947))
        used = {step.command for script in baby.scripts.values() for step in script.instructions}
        self.assertEqual(used - set(petz_names.values()) - {"frame"}, BABY_ONLY_COMMANDS)
        # The port's readers refuse the doll's skeleton, frames and script.
        with self.assertRaisesRegex(AssetError, "0x40000066"):
            ScpFile(library.get("SCP", "DOLL"), petz_commands)
        header, frames = library.get("BHD", "DOLL"), library.get("BDT", "DOLL0")
        with self.assertRaises(AssetError):
            animation_directory(header)
        with self.assertRaises(AssetError):
            animation_frames(frames, [FIRST_FRAME], SKELETONS["DOLL"][0])
        for kind, data in (("BHD", header), ("BDT", frames)):
            with self.assertRaises(AssetError):
                ballz_version15(kind, data)
        # The texture shade tables are Petz 5's, and the palette that CreatePetzPalette copies after the bitmap's
        # header is the room backdrops'.
        self.assertEqual(self.code(SHADE_TABLES, 200),
                         texture_remap_bytes((PETZ_PROGRAM / TEXTURE_REMAP).read_bytes()))
        palette = PeFile(GAME / EXE).get("BMP", "PALETTE")
        self.assertEqual((palette[:2], struct.unpack_from("<I", palette, 10)[0]), (b"BM", 0x36 + 0x400))
        colours = indexed_bitmap(palette)[3]
        self.assertEqual(len(colours), 256)
        for room, backdrop in ROOM_BACKDROPS.items():
            module = PeFile(GAME / f"Resource/Area/{room}.env")
            self.assertEqual(indexed_bitmap(module.get("BMP", backdrop))[3], colours, room)
        # XStage::DrawPicture fills a photo without the background with index 245, white.
        self.assertEqual(colours[245].lower(), "#ffffff")


@unittest.skipUnless(os.environ.get("BABYZ_GAME_DIR"), "Set BABYZ_GAME_DIR to rebuilt Babyz files or an installation.")
class RebuiltMediaTests(unittest.TestCase):
    def test_camera_songs_records_and_player(self):
        library = PeFile(GAME / LIBRARY)
        listing = next(r for r in library.resources if (r.kind, r.name) == ("TXT", "SOUNDS_GLOBAL"))
        self.assertEqual(PureWindowsPath(sound_paths(library, listing)[1][CAMERA_SLOT].strip()).name.lower(),
                         "camera.wav")
        cases = next(r for r in library.resources if (r.kind, r.name) == ("TXT", "SOUNDS_CASE"))
        self.assertEqual(PureWindowsPath(sound_paths(library, cases)[1][CASE_SLOT].strip()).name.lower(), CASE_SOUND)
        # The rebuilt house uses its own arrangements under the same fifteen MIDI names.
        songz = GAME / "Resource/Songz"
        self.assertEqual(sorted(path.name for path in songz.iterdir()), list(SONGS))
        for name in SONGS:
            self.assertEqual((songz / name).read_bytes()[:4], b"MThd", name)
        record, player = PeFile(GAME / RECORD), PeFile(GAME / PLAYER)
        self.assertEqual(string(record, 1002), "RECORD_X1")
        filmstrips = {r.name for r in record.resources if r.kind == "FLH"}
        self.assertLessEqual({colour.upper() + form for colour in COLOURS for form in ("", "_AWAY")}, filmstrips)
        self.assertEqual(catalogue(player), [{"name": "Sprite_Record_Player_X1", "id": 10062, "flags": 0x83}])
        away = frames_of(player, "RECORD_PLAYER_X1_AWAY")[0]
        self.assertEqual((away["name"], away["width"], away["height"]), ("AwayA", 54, 27))
        for colour in COLOURS:
            away = frames_of(record, colour.upper() + "_AWAY")[0]
            self.assertEqual((away["name"], away["width"], away["height"]), ("AwayA", 21, 49), colour)
        for strip in ("RECORD_PLAYER_X1", NEEDLE):
            frames = frames_of(player, strip)
            self.assertEqual([(i, frame["name"]) for i, frame in enumerate(frames) if frame["name"]],
                             [(0, "DroppedA"), (10, "GrabbedA"), (11, "RestingA"), (12, "Playing")])
            self.assertEqual([i for i, frame in enumerate(frames[:12]) if frame["flags"] & 4], [9, 10, 11])
        for path, (name, banner) in BANNERS.items():
            module = record if path == RECORD else player
            self.assertEqual(module.get("TXT", name).decode("cp1252").split("\t")[0], banner, path)
        listing = next(r for r in player.resources if (r.kind, r.name) == ("TXT", "SOUNDS_RECORD_PLAYER_X1"))
        self.assertEqual([row.strip().lower() for row in sound_paths(player, listing)[1] if row.strip()], SCRATCHES)
        recordings = {r.name for r in player.resources if r.kind == "WAV"}
        self.assertLessEqual({PureWindowsPath(name).stem.upper() for name in SCRATCHES}, recordings)
        # The record module is unique (LoadInfo flag 0x20) and carries the record cabinet's category bit, 0x20000.
        self.assertEqual(catalogue(record), RECORD_INFO)
        listing = next(r for r in record.resources if (r.kind, r.name) == ("TXT", "SOUNDS_RECORD_X1"))
        self.assertEqual([row.strip().lower() for row in sound_paths(record, listing)[1] if row.strip()], RECORD_LIST)
        self.assertEqual({r.name for r in record.resources if r.kind == "WAV"}, {"RECORD_DROP"})


if __name__ == "__main__":
    unittest.main()
