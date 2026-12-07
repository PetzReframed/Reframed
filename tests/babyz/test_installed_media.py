"""Compare the voice recognition, photo, Baby Book and song pages with a supplied Babyz installation
(babyz/voice-recognition.md, babyz/photos-and-baby-book.md, babyz/songs.md)."""

from hashlib import sha256
import os
from pathlib import Path, PureWindowsPath
import re
import struct
import unittest

import pefile

from server.petz.assets import PeFile
from tools.babyz.house_browser import BAR_FILMSTRIP
from tools.babyz.kitchen_fridge import frames_of
from tools.babyz.room_inventory import sound_paths
from tools.petz.assets.kinds import dialogs, menus, strings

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
GET_DATA = "?GetInstData@CDataFile@@QBE_NPBDPAXKK_N@Z"
SET_DATA = "?SetInstData@CDataFile@@QBEXPBDPBXKK@Z"
MUSIC_FILTER = ("?Filter@BabyGoalReactToMusic@@UAEHAAVCharacterSprite@@W4GoalSearchContext@@W4EventName@@AAHAAV?$"
                "XTSmartPtr@PAVAlpoSprite@@@@4333@Z")
# The routines and globals the three pages cite or that the cited code calls.
EXPORTS = {
    "?OpenEngine@VoiceRec@@QAEHXZ": 0x5067c5,
    CONNECT: 0x506978,
    "?DefinePetNameVocabulary@VoiceRec@@QAEHXZ": 0x50730e,
    "?TurnMicOn@VoiceRec@@QAEHXZ": 0x50731b,
    TURN_OFF: 0x5074b0,
    DISCONNECT: 0x507528,
    "?RealMicLevelCB@VoiceRec@@QAEHPAXPAD1@Z": 0x5077b7,
    "?RealRecoWordCB@VoiceRec@@QAEHPAXPAD1@Z": 0x507d74,
    "?DoErrorMessage@WarnErr@@SAHIII@Z": 0x508970,
    WARN: 0x508b8c,
    "?WarningMessageNumber@WarnErr@@SAHW4ErrorType@@HIII@Z": 0x508c2c,
    "?WarningMessageString2@WarnErr@@SAHW4ErrorType@@PBD1III@Z": 0x508d89,
    WARN_SHUTOFF: 0x509430,
    "?ConstructDictionary@CustomDictionary@@QAEHXZ": 0x44b3dc,
    "?WordConceptIndex2String@CustomDictionary@@QAEPBDW4WordConceptIndex@@@Z": 0x44d069,
    GET_CONCEPT: 0x44e369,
    CONCEPT_FOR_WORD: 0x44e3cd,
    "?SetInstPFBool@CDataFile@@QBEXPBD_N@Z": 0x4c9fa2,
    GET_DATA: 0x4c9d77,
    SET_DATA: 0x4c9a37,
    "?on_pic_button_pressed@Sprite_BBar_X1@@IAEXAB_N@Z": 0x652c2b,
    "?on_mic_button_pressed@Sprite_BBar_X1@@IAEXAB_N@Z": 0x652c4f,
    "?set_mike_level@Sprite_BBar_X1@@QAEXABH@Z": 0x651463,
    "?draw_button_bar@Sprite_BBar_X1@@IAEXPAU?$XTRect@HJ@@0PAVXDrawPort@@W4EStackDraw@@@Z": 0x656414,
    "?DoDrawFrame@PetModule@@QAEXXZ": 0x611639,
    "?HandleVoiceRec@PetModule@@QAEXXZ": 0x611a74,
    "?Run@Oberon@@QAEXXZ": 0x5f3287,
    "?InitOberon@Oberon@@QAEXXZ": 0x5f1754,
    "?KillOberon@Oberon@@UAEXXZ": 0x5f275b,
    PUSH_EVENT: 0x5f4c66,
    "?DoWM_COMMAND@PetzApp@@QAE_NPAUHWND__@@HJ@Z": 0x50bfe5,
    "?DoWM_TIMER@PetzApp@@QAEXXZ": 0x50ba3f,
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
    "?Find@FindFiles@@QAEXPBD0H@Z": 0x4ca496,
    "?InitToyResources@Sprite_Record_X1@@UAEXXZ": 0x63b018,
    "?update_banner_info@Sprite_Record_X1@@IAEXXZ": 0x63aef5,
    "?does_song_file_exist@Sprite_Record_X1@@KA?B_NPBD@Z": 0x63afb7,
    "?RemInHostExtraCode@Sprite_Record_X1@@MAEXAAVHost@@PBD1@Z": 0x63b595,
    "?GetMusicStyle@Sprite_Record_X1@@UAE?AW4EMusicStyle@@XZ": 0x63bfcf,
    "?LoadToyzData@SpriteRecordCloset@@UAEXXZ": 0x675cce,
    "?check_run_over_rect@SpriteRecordCloset@@UAE_NABHAAU?$XTPoint@H@@AA_N@Z": 0x675aaa,
    "?on_move_into_alpo_sprite@Sprite_Record_Player_X1@@MAEXAAVAlpoSprite@@@Z": 0x639169,
    "?start_playing@Sprite_Record_Player_X1@@QAEXXZ": 0x6392f8,
    "?stop_playing@Sprite_Record_Player_X1@@QBEXXZ": 0x639633,
    "?RunAlways@Sprite_Record_Player_X1@@UAEXXZ": 0x639707,
    "?GetDropTest@Sprite_Record_Player_X1@@MBE?AW4EDrop@@ABVAlpoSprite@@@Z": 0x6397cd,
    "?MoveAlpoInside@Sprite_Record_Player_X1@@MAE_NAAVAlpoSprite@@PAV2@@Z": 0x6398ef,
    "?RunClicks@Sprite_Record_Player_X1@@UAEXXZ": 0x639b72,
    "?InitToyExtraCode@Sprite_Record_Player_X1@@UAEX_NPAVHost@@@Z": 0x639d9b,
    "?post_init_toy_host_stuff@Sprite_Record_Player_X1@@MAEXXZ": 0x639e6c,
    "?GetPlaying@Sprite_Record_Player_X1@@UAE_NXZ": 0x639f25,
    "?PlayFoleySound@Sprite_Record_Player_X1@@UAEXW4EFoleySound@@W4EFlavor@@@Z": 0x639f7a,
    "?GetRecordOnPlayer@Sprite_Record_Player_X1@@UAEPAVSprite_Record_X1@@XZ": 0x554cd0,
    "?play@DirectMusicEngine@@QAEXXZ": 0x4527f9,
    "?initialize_synthesizer@DirectMusicEngine@@IAEJXZ": 0x452878,
    "?load_music_file@DirectMusicEngine@@QAEXPBD0@Z": 0x452c9e,
    "?Reset@Filmstrip@@QAEX_N@Z": 0x4ab41f,
    "?PushGroup@Filmstrip@@QAEXF_N@Z": 0x4ab297,
    MUSIC_FILTER: 0x54c61d,
    "?Execute@BabyPlanDanceSingOrListen@@UAEXAAVCharacterSprite@@AAVPlanToken@@@Z": 0x56a592,
}
# The slots the pages name: the heard phrases' age, the listening context, the reaction to a concept, a sprite's
# concept and the one found for a concept, the baby's fitness and actions, its control sprite and whether a sprite
# can be photographed, the player's record and the record's music style and deletion.
VTABLES = {
    "??_7BabySprite@@6BXSound@@@": {
        0x44c: "?GetSecondsSinceFrame@CharacterSprite@@UBEHJ@Z",
        0x7b4: "?InCustomListeningContext@BabySprite@@UAE_NXZ",
        0x7a0: "?ReactToVoiceInterpretation@BabySprite@@UAEXW4WordConceptIndex@@@Z",
        0x240: "?GetWordConceptIndex@AlpoSprite@@UBE?BW4WordConceptIndex@@XZ",
        0x9e8: "?GenericFindDesktopConceptMatch@BabySprite@@UAEPAVAlpoSprite@@W4WordConceptIndex@@@Z",
        0x8c8: "?AmIOKToDoStuff@BabySprite@@UAE_NXZ",
        0x814: "?PlayScript3@BabySprite@@UAEXHPAVAlpoSprite@@0@Z",
        0x174: "?GetControlSprite@ScriptSprite@@UBEPAV1@XZ",
        0x1f4: "?GetPhotable@AlpoSprite@@UBE_NXZ",
    },
    "??_7Sprite_Record_Player_X1@@6BXSound@@@": {
        0x3f0: "?GetRecordOnPlayer@Sprite_Record_Player_X1@@UAEPAVSprite_Record_X1@@XZ",
    },
    "??_7Sprite_Record_X1@@6BXSound@@@": {
        0x3f0: "?GetMusicStyle@Sprite_Record_X1@@UAE?AW4EMusicStyle@@XZ",
        0x7c: "?SetShouldIBeDeleted@AlpoSprite@@UAE_N_N@Z",
    },
}
IMPORTS = {0x6c840c: "strcmp", 0x6c842c: "rand", 0x6c85f0: "EnableMenuItem", 0x6c8010: "RegOpenKeyExA",
           0x6c8014: "RegQueryValueExA", 0x6c84bc: "ShellExecuteA", 0x6c86a8: "DialogBoxParamA",
           0x6c8160: "CreateDirectoryA", 0x6c8384: "fscanf", 0x6c8320: "fprintf", 0x6c85c4: "DestroyWindow",
           0x6c8714: "PlaySoundA", 0x6c83e4: "fopen", 0x6c85ac: "CreateDialogParamA"}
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
    # Sprite_BBar_X1::on_pic_button_pressed pushes shell request 9 and plays no sound.
    (0x652c2b, "558bec83ec14894decc745f0090000008d45f050b9d4597c00e862c1ebff8be55dc20400"),
    # BabyPhotos::DoPhotoDialog draws the picture between OpenScreenDrawPort and CloseScreenDrawPort and pushes event
    # 38 to every character.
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
)
# The calls the cited code makes, by call instruction.
CALLS = {
    0x599db7: GET_CONCEPT, 0x4fcece: OPEN_BOOK_FILE, 0x4fd160: FILE_EXISTS, 0x500f4f: PHOTO_FOLDER,
    0x4fdd25: RESOURCE_PHOTO, 0x4fdd85: TAPE,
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
    0x4febe7: "?save_current_page_to_memory@BabyBook@@AAEXXZ",
    0x6743a2: GET_DATA, 0x6743f5: GET_DATA, 0x674431: GET_DATA, 0x674c23: "?Find@FindFiles@@QAEXPBD0H@Z",
    0x6751bb: SET_DATA, 0x6751d7: SET_DATA, 0x6751f3: SET_DATA,
    0x639326: "?does_song_file_exist@Sprite_Record_X1@@KA?B_NPBD@Z",
    0x639419: "?stop_playing@Sprite_Record_Player_X1@@QBEXXZ",
    0x639581: "?load_music_file@DirectMusicEngine@@QAEXPBD0@Z", 0x63959e: "?play@DirectMusicEngine@@QAEXXZ",
    0x6395c3: "?Reset@Filmstrip@@QAEX_N@Z", 0x639610: "?PushGroup@Filmstrip@@QAEXF_N@Z", 0x639627: PUSH_EVENT,
}
# Calls to routines that the executable does not export: the song table's reader, adder and writer and the adder's
# name test and colour pick.
LOCAL_CALLS = {0x5f260f: 0x67436a, 0x5f261a: 0x674b7f, 0x5f2779: 0x675106, 0x674c73: 0x6749dd, 0x674ce7: 0x674a3e}
STRCMP_CALLS = (0x674a1c, 0x6394aa, 0x56ab16, 0x63bfe4, 0x63c003, 0x63c022, 0x63c03c, 0x63c057, 0x63c072, 0x63c08c,
                0x63c0b1, 0x63c0cc, 0x63c0e6, 0x63c101, 0x63c123)
# Calls through import slots, by call instruction.
IMPORT_CALLS = {0x506b66: "EnableMenuItem", 0x50caa0: "RegOpenKeyExA", 0x50cb30: "RegQueryValueExA",
                0x50cd39: "ShellExecuteA", 0x51d40f: "DialogBoxParamA", 0x4fd253: "DialogBoxParamA",
                0x503d09: "CreateDirectoryA", 0x4fcf19: "fscanf", 0x4fd020: "fprintf", 0x5013f8: "DestroyWindow",
                0x502fd9: "DestroyWindow", 0x63950f: "PlaySoundA", 0x674b42: "rand", 0x674b5e: "rand",
                0x4fd180: "fopen", 0x4fd1a2: "fopen", 0x505f72: "CreateDialogParamA"}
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
    0x44b8d7: r"%s%s\voicerec_%s%s", 0x657045: "Mic_%s_L",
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
    0x674398: "Record Color Table Number of Entries", 0x6743eb: "Record Color Table Song Names",
    0x674427: "Record Color Table Colors", 0x6744de: "\\Resource\\Songz\\", 0x674c16: "*.mid",
    0x674c1b: r"\Resource\Songz", 0x6751b1: "Record Color Table Number of Entries",
    0x6751cd: "Record Color Table Song Names", 0x6751e9: "Record Color Table Colors",
    0x63b0b3: "RECORD", 0x63b0b8: "%s %d's Song File", 0x63b17b: "\\Art\\Sprites\\Toyz\\", 0x63b180: r"%s%s\%s.flm",
    0x63b25a: r"%s%s\%s_Away.flm", 0x675c22: 'Song: "%s"', 0x63af12: 'Song: "%s"',
    0x63944d: r"\Resource\Songz", 0x63949e: "wav", 0x6394ec: r"%s\%s", 0x6395e0: "Playing", 0x63966a: "RestingA",
    0x63979d: "Playing",
    0x63bfd6: "Itsy Bitsy.mid", 0x63bff4: "London Bridge.mid", 0x63c013: "Mary Had.mid", 0x63c02e: "Minuet G.mid",
    0x63c048: "Old MacDonald.mid", 0x63c063: "Pop Goes.mid", 0x63c07e: "Row Row.mid", 0x63c0a2: "Brahms.mid",
    0x63c0bd: "Hush.mid", 0x63c0d8: "Rockabye.mid", 0x63c0f2: "Twinkle.mid", 0x63c114: "Good Fellow.mid",
    0x56ab07: "Travolta",
}
# Strings that ConnectToEngine and DoVoiceRec store in locals rather than push: the Family Model's name, the
# connection's keys and the control panel's command line.
DATA_STRINGS = {0x78b660: "family22", 0x78b67c: "userId", 0x78b684: "enrollId", 0x78b690: "task",
                0x78c534: "shell32.dll,Control_RunDLL setnote.cpl,@0,2"}
# The empty user, enrollment and task of the second connection.
EMPTY_NAMES = (0x7c5934, 0x7c5938, 0x7c593c)
# draw_button_bar's meter: the jump at 0x6572c9 goes through the table at 0x657fe1, and each case compares the
# orientation with 1 at +6 and with 3 at +0x15, then pushes the Vert frame at +0xb4 or the Horz frame at +0x173.
METER_JUMP, METER_TABLE = 0x6572c9, 0x657fe1
# WordConceptIndex2String compares the concept with its last case at 0x44d078 and jumps through a table at 0x44d088.
CONCEPT_BOUND, CONCEPT_JUMP = 0x44d078, 0x44d088
CONCEPT_PREFIX = "eWordConceptIndex_"
FIRST_CONCEPTS = ("generalSound", "myName", "otherName", "positiveFeedback", "negativeFeedback", "currentBookPage",
                  "getAttention", "shhh", "shutUp")
BOOK_CONCEPTS = ("apple", "egg", "circle", "oval", "square", "star", "triangle", "one", "two", "three", "four", "five",
                 "letterA", "letterB", "letterC", "letterD", "letterE", "blue", "green", "pink", "red", "yellow")
SPOKEN_CONCEPTS = ("userName", "grandma", "poop", "baby", "babble1", "babble2", "accident", "scare")
FIRST_TOY_CONCEPT, LAST_TOY_CONCEPT = 88, 116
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
# The executable's string table: the photo dialog's text, the camera of an unbought copy, and the Baby Book's
# caption, title, navigation and file prompt.
STRINGS = {
    7006: "Do you want to save this photo?\n  It will take %dK of disk space.",
    7075: "You cannot take photos until you purchase Babyz.",
    7868: "FILL THIS IN!", 7869: "%s for %s", 7870: "Pg %d/%d", 7871: "< Empty Book >", 7872: "Cover Page",
    7874: "Please select file to add to end of babybook",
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
}
# Dialogs by number: the caption and the controls the pages name.
DIALOGS = {
    128: ("General Options", {1016: "Babyz &Sounds On"}),
    135: ("Babyz Photo Shoot", {1052: "Take Another Photo", 1053: "Take Other Babyz Photos",
                                1054: "Take All Babyz Photos", 1: "Save", 1213: "Put in Babyboo&k",
                                1214: "Put in new picture frame", 2: "Cancel", 9: "Help",
                                1055: " &Include background in photo",
                                1051: " &Auto Save Photos  (Turn this Off in General Options)"}),
    199: ("", {1220: ""}),
    201: ("There are multiple Babyz in the picture...", {1233: "Add Photo", 1232: "Cancel"}),
    203: ("Choose Baby Book", {1245: "OK", 1246: "Cancel"}),
    204: ("Where do you want to move page to?", {1249: "OK", 1250: "Cancel"}),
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


@unittest.skipUnless(os.environ.get("BABYZ_GAME_DIR"), "Set BABYZ_GAME_DIR to compare with a Babyz installation")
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
        for address in EMPTY_NAMES:
            self.assertGreaterEqual(address - self.base, data.VirtualAddress + data.SizeOfRawData)
            self.assertLess(address - self.base, data.VirtualAddress + data.Misc_VirtualSize)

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
        self.assertEqual(next(control["class"] for control in dialogs.decode(pe.get("5", "199"))["controls"]
                              if control["id"] == 1220), "Edit")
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

    def test_camera_songs_records_and_player(self):
        library = PeFile(GAME / LIBRARY)
        listing = next(r for r in library.resources if (r.kind, r.name) == ("TXT", "SOUNDS_GLOBAL"))
        self.assertEqual(PureWindowsPath(sound_paths(library, listing)[1][CAMERA_SLOT].strip()).name.lower(),
                         "camera.wav")
        songz = GAME / "Resource/Songz"
        self.assertEqual(sorted(path.name for path in songz.iterdir()), list(SONGS))
        for name in SONGS:
            self.assertEqual((songz / name).read_bytes()[:4], b"MThd", name)
        colours = [self.data_string(struct.unpack("<I", self.code(COLOUR_TABLE + 4 * index, 4))[0])
                   for index in range(len(COLOURS))]
        self.assertEqual(colours, list(COLOURS))
        record, player = PeFile(GAME / RECORD), PeFile(GAME / PLAYER)
        self.assertEqual(string(record, 1002), "RECORD_X1")
        filmstrips = {r.name for r in record.resources if r.kind == "FLH"}
        self.assertLessEqual({colour.upper() + form for colour in COLOURS for form in ("", "_AWAY")}, filmstrips)
        self.assertIn(NEEDLE, {r.name for r in player.resources if r.kind == "FLH"})
        for path, (name, banner) in BANNERS.items():
            module = record if path == RECORD else player
            self.assertEqual(module.get("TXT", name).decode("cp1252").split("\t")[0], banner, path)
        listing = next(r for r in player.resources if (r.kind, r.name) == ("TXT", "SOUNDS_RECORD_PLAYER_X1"))
        self.assertEqual([row.strip().lower() for row in sound_paths(player, listing)[1] if row.strip()], SCRATCHES)
        recordings = {r.name for r in player.resources if r.kind == "WAV"}
        self.assertLessEqual({PureWindowsPath(name).stem.upper() for name in SCRATCHES}, recordings)


if __name__ == "__main__":
    unittest.main()
