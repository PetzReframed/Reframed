"""Compare the survey of the closets' toys, and the code of the toys the pages carry from them, with a supplied Babyz
installation (babyz/toys.md#the-toys-of-the-closets).

Run with `BABYZ_GAME_DIR` set: `python -m unittest tests.babyz.test_installed_closet_toys`. The cases read each toy
module of the closets' catalogues and the vtables of its class, in the module or in `Babyz.exe`, and compare the bytes
at the addresses the page cites, so a different build fails instead of passing silently. Nothing is written to the
installation.
"""
import json
import math
import os
from pathlib import Path, PureWindowsPath
import re
import struct
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import pefile

from server.petz.assets import AssetError, PeFile
from server.petz.legacy_filmstrip import decode_legacy_filmstrip
from tests.babyz.room_fixture import attic_names, room_records
from tools.babyz.closet import CLOSETS as CLOSETS_BY_KEY, module_string
from tools.babyz.nursery_browser import filmstrip_group, saved_toy_placements
from tools.babyz.record_player import CABINET_CLOSET
from tools.babyz.nursery_preview import centering_offset, named_frame
from tools.babyz.room_browser import write_room_page
from tools.babyz.room_inventory import CLOSETS, catalogue, closet_accepts, coff_symbols, sound_paths
from tools.babyz.room_preview import ROOMS, toy_layer

GAME_DIR = os.environ.get("BABYZ_GAME_DIR")
# The slots of a toy class's main vtable (??_7<class>@@6BXSound@@@) and of its Host part's (??_7<class>@@6BHost@@@)
# that say how the hand takes it, how it is let go, how it leaves Limbo, where the hand holds it, its sounds, its
# motion, its clicks and its update. Each holds ToySprite's or AlpoSprite's routine unless CLOSET_TOYS names another.
MAIN_SLOTS = {0x250: "grab", 0x254: "drop", 0x2dc: "rest", 0x2e8: "hold", 0x384: "foley", 0x398: "physics"}
HOST_SLOTS = {0x0: "clicks", 0x8: "update"}
DEFAULTS = {"grab": "RunClicksGrabbed@ToySprite", "drop": "RunClicksDropped@ToySprite",
            "rest": "RemInHostExtraCode@ToySprite", "hold": "GetHoldMagic@AlpoSprite",
            "foley": "PlayFoleySound@AlpoSprite", "physics": "DoPhysics@AlpoSprite", "clicks": "RunClicks@AlpoSprite",
            "update": "RunUpdate@ToySprite"}
# Classes the modules use only as helpers of their own class.
HELPERS = {"XDownload", "XSmartObject", "XDLink", "Filmstrip", "Match", "ManyMatch", "GoalToken"}
# The modules that build Babyz.exe's own class and define none.
EXE_CLASSES = {"Alphabet Book", "Color Book", "Number Book", "Shape Book", "Toy Book", "Block Bucket", "Record"}
# The Flowers' module defines a butterfly class beside its own.
OTHER_CLASSES = {"Flowers": "Sprite_BFly_X1"}
# Each toy module of the closets' catalogues: its class, the Babyz.exe constructors it calls, whether it is drawn from
# a model (it imports ToySprite3D::Draw), the filmstrip its string 1002 names, the slots that hold other routines than
# DEFAULTS ("own" for the module's own code) and that filmstrip's named groups (None: the module has no filmstrip of
# that name).
CLOSET_TOYS = {
    "Alphabet Book": ("Sprite_PicBook_X1", "Sprite_Picture_Book_Base", False, "PICBOOK_X1",
        {"grab": "RunClicksGrabbed@Sprite_Picture_Book_Base", "drop": "RunClicksDropped@Sprite_Picture_Book_Base",
         "hold": "GetHoldMagic@Sprite_Drum", "foley": "PlayFoleySound@Sprite_PicBook_X1",
         "clicks": "RunClicks@Sprite_Picture_Book_Base", "update": "RunUpdate@Sprite_Picture_Book_Base"},
        ["DroppedA", "p1l", "p1r", "p2l", "p2r", "p3l", "p3r", "p4l", "p4r", "p5l", "p5r", "GrabbedA", "PreGrabbed",
         "ForePage", "BackPage", "FrontRest", "MiddleRest", "BackRest"]),
    "Banana Food Jar": ("Sprite_Jar_X1", "Sprite_Food_Container", False, "JAR_X1",
        {"grab": "RunClicksGrabbed@Sprite_Food_Container", "drop": "RunClicksDropped@Sprite_Food_Container",
         "rest": "RemInHostExtraCode@Sprite_Food_Container", "hold": "own GetHoldMagic@Sprite_Jar_X1",
         "foley": "own PlayFoleySound@Sprite_Jar_X1", "clicks": "RunClicks@Sprite_Bowl",
         "update": "RunUpdate@Sprite_Food_Container"},
        ["Dropped0", "Grabbed0", "Resting0", "Eating0", "Dropped1", "Grabbed1", "Resting1", "Eating1", "Dropped2",
         "Grabbed2", "Resting2", "Eating2", "Dropped3", "Grabbed3", "Resting3"]),
    "Beach Ball": ("Sprite_Ball_B2", "Sprite_Ball", False, "BALL_B2",
        {"drop": "own RunClicksDropped@Sprite_Ball_B2", "foley": "own PlayFoleySound@Sprite_Ball_B2",
         "update": "own RunUpdate@Sprite_Ball_B2"},
        ["GrabbedA", "DroppedA", "RestingA", "UsedA", "UsedB", "UsedC", "UsedD", "UsedE", "UsedF", "UsedG", "UsedH"]),
    "Block Bucket": ("Sprite_Block_Bucket_X1", "ToySprite", False, "BLOCK_BUCKET_X1",
        {"hold": "GetHoldMagic@Sprite_Drum"},
        ["DroppedA", "GrabbedA", "RestingA"]),
    "Blue Brush": ("Sprite_Brus_D1", "Sprite_Brus", False, "BRUS_D1",
        {"foley": "own PlayFoleySound@Sprite_Brus_D1", "update": "RunUpdate@Sprite_Brus"},
        ["GrabbedA", "DroppedA", "RestingA", "UsedA"]),
    "Blue Picture Frame": ("Sprite_Pict_B1", "Sprite_Pict", False, "PICT_B1",
        {"drop": "RunClicksDropped@Sprite_Pict", "rest": "RemInHostExtraCode@Sprite_Pict",
         "foley": "own PlayFoleySound@Sprite_Pict_B1"},
        ["GrabbedA", "DroppedA", "RestingA", "MountedA", "HangingA", "GrabbedB", "DroppedB", "RestingB", "MountedB",
         "HangingB"]),
    "Blue Pillow": ("Sprite_Pill_B1", "Sprite_Pill", False, "PILL_B1",
        {"rest": "RemInHostExtraCode@Sprite_Pill", "update": "RunUpdate@Sprite_Pill"},
        ["TakeOutA", "GrabbedA", "DroppedA", "RestingA", "PickUpA", "UsedA", "UsedB"]),
    "Bowl of Meat With Gravy": ("Sprite_FoodBowl_X2", "Sprite_Food_Container", False, "FOODBOWL_X2",
        {"grab": "RunClicksGrabbed@Sprite_Food_Container", "drop": "RunClicksDropped@Sprite_Food_Container",
         "rest": "RemInHostExtraCode@Sprite_Food_Container", "hold": "own GetHoldMagic@Sprite_FoodBowl_X2",
         "foley": "own PlayFoleySound@Sprite_FoodBowl_X2", "clicks": "RunClicks@Sprite_Bowl",
         "update": "RunUpdate@Sprite_Food_Container"},
        ["Dropped0", "Grabbed0", "Resting0", "Eating0", "Dropped1", "Grabbed1", "Resting1", "Eating1", "Dropped2",
         "Grabbed2", "Resting2", "Eating2", "Dropped3", "Grabbed3", "Resting3"]),
    "Brown Rag Doll": ("Sprite_Doll_T6", "Sprite_Doll", True, "DOLL_T6",
        {"grab": "RunClicksGrabbed@ToySprite3D", "drop": "RunClicksDropped@ToySprite3D",
         "rest": "RemInHostExtraCode@ToySprite3D", "foley": "own PlayFoleySound@Sprite_Doll_T6",
         "clicks": "RunClicks@Sprite_Doll", "update": "RunUpdate@Sprite_Doll"},
        ["InShelfA", "InShelfB", "InShelfC", "InShelfD"]),
    "Bubble Machine": ("Sprite_BMachine_X1", ("Sprite_Bubble", "ToySprite"), False, "BMACHINE_X1",
        {"foley": "own PlayFoleySound@Sprite_BMachine_X1", "update": "own RunUpdate@Sprite_BMachine_X1"},
        ["GrabbedA", "DroppedA", "RestingA", "UsedA"]),
    "Carrot Food Jar": ("Sprite_Jar_X2", "Sprite_Food_Container", False, "JAR_X2",
        {"grab": "RunClicksGrabbed@Sprite_Food_Container", "drop": "RunClicksDropped@Sprite_Food_Container",
         "rest": "RemInHostExtraCode@Sprite_Food_Container", "hold": "own GetHoldMagic@Sprite_Jar_X2",
         "foley": "own PlayFoleySound@Sprite_Jar_X2", "clicks": "RunClicks@Sprite_Bowl",
         "update": "RunUpdate@Sprite_Food_Container"},
        ["Dropped0", "Grabbed0", "Resting0", "Dropped1", "Grabbed1", "Resting1", "Dropped2", "Grabbed2", "Resting2",
         "Dropped3", "Grabbed3", "Resting3", "Eating0", "Eating1", "Eating2"]),
    "Catz Plush": ("Sprite_Chew_C1", "Sprite_Chew", False, "CHEW_C1",
        {"foley": "own PlayFoleySound@Sprite_Chew_C1", "update": "own RunUpdate@Sprite_Chew_C1"},
        ["GrabbedA", "DroppedA", "RestingA", "ChewA", "ChewB", "ChewC"]),
    "Clown Doll": ("Sprite_Doll_T4", "Sprite_Doll", True, "DOLL_T4",
        {"grab": "RunClicksGrabbed@ToySprite3D", "drop": "RunClicksDropped@ToySprite3D",
         "rest": "RemInHostExtraCode@ToySprite3D", "foley": "own PlayFoleySound@Sprite_Doll_T4",
         "clicks": "RunClicks@Sprite_Doll", "update": "RunUpdate@Sprite_Doll"},
        ["InShelfA", "InShelfB", "InShelfC", "InShelfD"]),
    "Color Book": ("Sprite_PicBook_X2", "Sprite_Picture_Book_Base", False, "PICBOOK_X2",
        {"grab": "RunClicksGrabbed@Sprite_Picture_Book_Base", "drop": "RunClicksDropped@Sprite_Picture_Book_Base",
         "hold": "GetHoldMagic@Sprite_Drum", "foley": "PlayFoleySound@Sprite_PicBook_X2",
         "clicks": "RunClicks@Sprite_Picture_Book_Base", "update": "RunUpdate@Sprite_Picture_Book_Base"},
        ["DroppedA", "p1l", "p1r", "p2l", "p2r", "p3l", "p3r", "p4l", "p4r", "p5l", "p5r", "GrabbedA", "PreGrabbed",
         "ForePage", "BackPage", "BackRest", "MiddleRest", "FrontRest"]),
    "Cookie Jar": ("Sprite_Cookie_Jar_X1", ("Sprite_TBox", "Sprite_Trea"), False, "COOKIE_JAR_X1",
        {"hold": "own GetHoldMagic@Sprite_Cookie_Jar_X1", "foley": "own PlayFoleySound@Sprite_Cookie_Jar_X1",
         "clicks": "own RunClicks@Sprite_Cookie_Jar_X1", "update": "own RunUpdate@Sprite_Cookie_Jar_X1"},
        ["DroppedA", "GrabbedA", "FloorLidOpen", "RestingA", "DroppedB", "GrabbedB", "MWaveLidOpen", "RestingB"]),
    "Cracker Box": ("Sprite_Cracker_Box_X1", ("Sprite_TBox", "Sprite_Trea"), False, "CRACKER_BOX_X1",
        {"hold": "own GetHoldMagic@Sprite_Cracker_Box_X1", "foley": "own PlayFoleySound@Sprite_Cracker_Box_X1"},
        ["DroppedA", "GrabbedA", "RestingA"]),
    "Cuckoo Clock": ("Sprite_Cloc_C1", "Sprite_Cloc", False, "CLOC_C1",
        {"drop": "own RunClicksDropped@Sprite_Cloc_C1", "rest": "RemInHostExtraCode@Sprite_Cloc",
         "foley": "own PlayFoleySound@Sprite_Cloc_C1", "update": "own RunUpdate@Sprite_Cloc_C1"},
        ["GrabbedA", "DroppedA", "RestingA", "MountedA", "HangingA", "GrabbedB", "DroppedB", "RestingB", "MountedB",
         "HangingB", "TimeA", "BirdA"]),
    "Daisy Seeds": ("Sprite_SBox_D1", ("Sprite_SBox", "Sprite_Seed"), False, "SBOX_D1",
        {"foley": "own PlayFoleySound@Sprite_SBox_D1"},
        ["GrabbedA", "DroppedA", "RestingA"]),
    "Dogz Plush": ("Sprite_Chew_D1", "Sprite_Chew", False, "CHEW_D1",
        {"foley": "own PlayFoleySound@Sprite_Chew_D1", "update": "own RunUpdate@Sprite_Chew_D1"},
        ["GrabbedA", "DroppedA", "RestingA", "ChewA", "ChewB", "ChewC"]),
    "Drum": ("Sprite_Drum_X1", "ToySprite", False, "DRUM_X1",
        {"hold": "GetHoldMagic@Sprite_Drum", "clicks": "own RunClicks@Sprite_Drum",
         "update": "own RunUpdate@Sprite_Drum"},
        ["GrabbedA", "DroppedA", "RestingA", "Beats"]),
    "Firetruck": ("Sprite_Truk_F1", "ToySprite", False, "TRUK_F1",
        {"foley": "own PlayFoleySound@Sprite_Truk_F1"},
        ["GrabbedA", "DroppedA", "RestingA", "UsedA"]),
    "Floor Piano": ("Sprite_Piano_F1", "ToySprite", False, "PIANO_F1",
        {"clicks": "own RunClicks@Sprite_Piano", "update": "own RunUpdate@Sprite_Piano"},
        ["GrabbedA", "DroppedA", "RestingA", "Key1", "Key2", "Key3", "Key4", "Key5", "Key6", "Key7"]),
    "Flowers": ("Sprite_Bowl_F1", ("Sprite_Bowl", "ToySprite"), False, "BOWL_F1",
        {"grab": "RunClicksGrabbed@Sprite_Bowl", "drop": "RunClicksDropped@Sprite_Bowl",
         "rest": "RemInHostExtraCode@Sprite_Bowl", "clicks": "RunClicks@Sprite_Bowl",
         "update": "own RunUpdate@Sprite_Bowl_F1"},
        ["GrabbedA", "GrabbedB", "GrabbedC", "GrabbedD", "GrabbedE", "GrabbedF", "DroppedA", "DroppedB", "DroppedC",
         "DroppedD", "DroppedE", "DroppedF", "RestingA", "RestingB", "RestingC", "RestingD", "RestingE", "RestingF",
         "UsedA", "UsedB", "UsedC", "UsedD", "UsedE", "UsedF", "GrowB", "GrowA"]),
    "Intercom": ("Sprite_Intercom_X1", "ToySprite", False, "INTERCOM_X1",
        {"grab": "own RunClicksGrabbed@Sprite_Intercom_X1", "drop": "own RunClicksDropped@Sprite_Intercom_X1",
         "rest": "own RemInHostExtraCode@Sprite_Intercom_X1", "hold": "own GetHoldMagic@Sprite_Intercom_X1",
         "clicks": "own RunClicks@Sprite_Intercom_X1"},
        ["OffDropped", "OffGrabbed", "OffResting", "OnDropped", "OnGrabbed", "OnResting"]),
    "Medicine Bottle": ("Sprite_MedBottle_X1", "ToySprite", False, "MEDBOTTLE_X1",
        {"grab": "own RunClicksGrabbed@Sprite_MedBottle_X1", "drop": "own RunClicksDropped@Sprite_MedBottle_X1",
         "rest": "own RemInHostExtraCode@Sprite_MedBottle_X1", "hold": "own GetHoldMagic@Sprite_MedBottle_X1",
         "clicks": "own RunClicks@Sprite_MedBottle_X1", "update": "own RunUpdate@Sprite_MedBottle_X1"},
        ["DroppedCapOn", "DroppedCapOff", "RestingCapOn", "RestingCapOff", "GrabbedCapOn", "GrabbedCapOff"]),
    "Milk Bottle": ("Sprite_Milk_X1", "Sprite_Milk", True, "MILK_X1",
        {"grab": "RunClicksGrabbed@ToySprite3D", "drop": "RunClicksDropped@ToySprite3D",
         "rest": "RemInHostExtraCode@ToySprite3D", "foley": "own PlayFoleySound@Sprite_Milk_X1",
         "update": "RunUpdate@Sprite_Milk"},
        ["InShelfA", "InShelfB", "InShelfC", "InShelfD"]),
    "Number Book": ("Sprite_PicBook_X3", "Sprite_Picture_Book_Base", False, "PICBOOK_X3",
        {"grab": "RunClicksGrabbed@Sprite_Picture_Book_Base", "drop": "RunClicksDropped@Sprite_Picture_Book_Base",
         "hold": "GetHoldMagic@Sprite_Drum", "foley": "PlayFoleySound@Sprite_PicBook_X3",
         "clicks": "RunClicks@Sprite_Picture_Book_Base", "update": "RunUpdate@Sprite_Picture_Book_Base"},
        ["DroppedA", "p1l", "p1r", "p2l", "p2r", "p3l", "p3r", "p4l", "p4r", "p5l", "p5r", "GrabbedA", "PreGrabbed",
         "ForePage", "BackPage", "BackRest", "MiddleRest", "FrontRest"]),
    "Oatmeal Food Bowl": ("Sprite_FoodBowl_X1", "Sprite_Food_Container", False, "FOODBOWL_X1",
        {"grab": "RunClicksGrabbed@Sprite_Food_Container", "drop": "RunClicksDropped@Sprite_Food_Container",
         "rest": "RemInHostExtraCode@Sprite_Food_Container", "hold": "own GetHoldMagic@Sprite_FoodBowl_X1",
         "foley": "own PlayFoleySound@Sprite_FoodBowl_X1", "clicks": "RunClicks@Sprite_Bowl",
         "update": "RunUpdate@Sprite_Food_Container"},
        ["Dropped0", "Grabbed0", "Resting0", "Eating0", "Dropped1", "Grabbed1", "Resting1", "Eating1", "Dropped2",
         "Grabbed2", "Resting2", "Eating2", "Dropped3", "Grabbed3", "Resting3"]),
    "Panda Bear": ("Sprite_Doll_T3", "Sprite_Doll", True, "DOLL_T3",
        {"grab": "RunClicksGrabbed@ToySprite3D", "drop": "RunClicksDropped@ToySprite3D",
         "rest": "RemInHostExtraCode@ToySprite3D", "foley": "own PlayFoleySound@Sprite_Doll_T3",
         "clicks": "RunClicks@Sprite_Doll", "update": "RunUpdate@Sprite_Doll"},
        ["InShelfA", "InShelfB", "InShelfC", "InShelfD"]),
    "Peas Food Jar": ("Sprite_Jar_X3", "Sprite_Food_Container", False, "JAR_X3",
        {"grab": "RunClicksGrabbed@Sprite_Food_Container", "drop": "RunClicksDropped@Sprite_Food_Container",
         "rest": "RemInHostExtraCode@Sprite_Food_Container", "hold": "own GetHoldMagic@Sprite_Jar_X3",
         "foley": "own PlayFoleySound@Sprite_Jar_X3", "clicks": "RunClicks@Sprite_Bowl",
         "update": "RunUpdate@Sprite_Food_Container"},
        ["Dropped0", "Grabbed0", "Resting0", "Eating0", "Dropped1", "Grabbed1", "Resting1", "Eating1", "Dropped2",
         "Grabbed2", "Resting2", "Eating2", "Dropped3", "Grabbed3", "Resting3"]),
    "Pink Rag Doll": ("Sprite_Doll_T5", "Sprite_Doll", True, "DOLL_T5",
        {"grab": "RunClicksGrabbed@ToySprite3D", "drop": "RunClicksDropped@ToySprite3D",
         "rest": "RemInHostExtraCode@ToySprite3D", "foley": "own PlayFoleySound@Sprite_Doll_T5",
         "clicks": "RunClicks@Sprite_Doll", "update": "RunUpdate@Sprite_Doll"},
        ["InShelfA", "InShelfB", "InShelfC", "InShelfD"]),
    "Plane": ("Sprite_Plane_X1", "ToySprite", False, "PLANE_X1",
        {"hold": "own GetHoldMagic@Sprite_Plane_X1", "clicks": "own RunClicks@Sprite_Plane_X1"},
        ["DroppedA", "GrabbedA", "RestingA", "UsedA"]),
    "Rag": ("Sprite_Rag_X1", "ToySprite", False, "RAG_X1",
        {"grab": "own RunClicksGrabbed@Sprite_Rag_X1", "hold": "own GetHoldMagic@Sprite_Rag_X1",
         "foley": "own PlayFoleySound@Sprite_Rag_X1", "update": "own RunUpdate@Sprite_Rag_X1"},
        ["Scrubbing", "DroppedA", "GrabbedA", "RestingA"]),
    "Rattle": ("Sprite_Rattle_X1", "Sprite_Rattle", True, "RATTLE_X1",
        {"grab": "RunClicksGrabbed@ToySprite3D", "drop": "RunClicksDropped@ToySprite3D",
         "rest": "RemInHostExtraCode@ToySprite3D", "foley": "own PlayFoleySound@Sprite_Rattle_X1",
         "update": "RunUpdate@Sprite_Rattle"},
        ["InShelfA", "InShelfB", "InShelfC", "InShelfD"]),
    "Record": ("Sprite_Record_X1", "ToySprite", False, "RECORD_X1",
        {"grab": "RunClicksGrabbed@Sprite_Record_X1", "drop": "RunClicksDropped@Sprite_Record_X1",
         "rest": "RemInHostExtraCode@Sprite_Record_X1", "hold": "GetHoldMagic@Sprite_Drum",
         "foley": "PlayFoleySound@Sprite_Record_X1", "clicks": "RunClicks@Sprite_Record_X1",
         "update": "RunUpdate@Sprite_Record_X1"},
        None),
    "Red Picture Frame": ("Sprite_Pict_R1", "Sprite_Pict", False, "PICT_R1",
        {"drop": "RunClicksDropped@Sprite_Pict", "rest": "RemInHostExtraCode@Sprite_Pict",
         "foley": "own PlayFoleySound@Sprite_Pict_R1"},
        ["GrabbedA", "DroppedA", "RestingA", "MountedA", "HangingA", "GrabbedB", "DroppedB", "RestingB", "MountedB",
         "HangingB"]),
    "Red Toy Car": ("Sprite_Auto_R1", "ToySprite", False, "AUTO_R1",
        {"grab": "own RunClicksGrabbed@Sprite_Auto_R1", "drop": "own RunClicksDropped@Sprite_Auto_R1",
         "rest": "own RemInHostExtraCode@Sprite_Auto_R1", "foley": "own PlayFoleySound@Sprite_Auto_R1",
         "physics": "own DoPhysics@Sprite_Auto_R1", "update": "own RunUpdate@Sprite_Auto_R1"},
        ["GrabbedSE", "DroppedSE", "RestingSE", "DrivingSE", "BeepingSE", "GrabbedSW", "DroppedSW", "RestingSW",
         "DrivingSW", "BeepingSW", "GrabbedNW", "DroppedNW", "RestingNW", "DrivingNW", "BeepingNW", "GrabbedNE",
         "DroppedNE", "RestingNE", "DrivingNE", "BeepingNE", "TurningSESW", "TurningSWNW", "TurningNWNE", "TurningNESE",
         "TurningSENE", "TurningNENW", "TurningNWSW", "TurningSWSE"]),
    "Rose Seeds": ("Sprite_SBox_R1", ("Sprite_SBox", "Sprite_Seed"), False, "SBOX_R1",
        {"foley": "own PlayFoleySound@Sprite_SBox_R1"},
        ["GrabbedA", "DroppedA", "RestingA"]),
    "Rubber Ducky": ("Sprite_Ducky_X1", "Sprite_Chew", False, "DUCKY_X1",
        {"hold": "own GetHoldMagic@Sprite_Ducky_X1", "foley": "own PlayFoleySound@Sprite_Ducky_X1"},
        ["Animating", "DroppedA", "GrabbedA", "RestingA"]),
    "Rubber Duo Ball": ("Sprite_Ball_D1", "Sprite_Ball", False, "BALL_D1",
        {"foley": "own PlayFoleySound@Sprite_Ball_D1", "update": "RunUpdate@Sprite_Ball"},
        ["GrabbedA", "DroppedA", "RestingA", "UsedA", "UsedB", "UsedC", "UsedD", "UsedE", "UsedF", "UsedG", "UsedH"]),
    "Rubber Star Ball": ("Sprite_Ball_S1", "Sprite_Ball", False, "BALL_S1",
        {"foley": "own PlayFoleySound@Sprite_Ball_S1", "update": "RunUpdate@Sprite_Ball"},
        ["GrabbedA", "DroppedA", "RestingA", "UsedA", "UsedB", "UsedC", "UsedD", "UsedE", "UsedF", "UsedG", "UsedH"]),
    "Shape Book": ("Sprite_PicBook_X4", "Sprite_Picture_Book_Base", False, "PICBOOK_X4",
        {"grab": "RunClicksGrabbed@Sprite_Picture_Book_Base", "drop": "RunClicksDropped@Sprite_Picture_Book_Base",
         "hold": "GetHoldMagic@Sprite_Drum", "foley": "PlayFoleySound@Sprite_PicBook_X4",
         "clicks": "RunClicks@Sprite_Picture_Book_Base", "update": "RunUpdate@Sprite_Picture_Book_Base"},
        ["DroppedA", "p1l", "p1r", "p2l", "p2r", "p3l", "p3r", "p4l", "p4r", "p5l", "p5r", "GrabbedA", "PreGrabbed",
         "ForePage", "BackPage", "BackRest", "MiddleRest", "FrontRest"]),
    "Sponge": ("Sprite_Sponge_X1", "ToySprite", False, "SPONGE_X1",
        {"hold": "own GetHoldMagic@Sprite_Sponge_X1", "foley": "own PlayFoleySound@Sprite_Sponge_X1",
         "update": "own RunUpdate@Sprite_Sponge_X1"},
        ["GrabbedA", "DroppedA", "RestingA", "Scrubbing"]),
    "Spoon": ("Sprite_Spoon_X1", "Sprite_Spoon", True, "SPOON_X1",
        {"grab": "RunClicksGrabbed@ToySprite3D", "drop": "RunClicksDropped@ToySprite3D",
         "rest": "RemInHostExtraCode@ToySprite3D", "foley": "own PlayFoleySound@Sprite_Spoon_X1",
         "clicks": "RunClicks@Sprite_Spoon", "update": "RunUpdate@Sprite_Spoon"},
        ["InShelfA", "InShelfB", "InShelfC", "InShelfD"]),
    "Teddy Bear": ("Sprite_Doll_T1", "Sprite_Doll", True, "DOLL_T1",
        {"grab": "RunClicksGrabbed@ToySprite3D", "drop": "RunClicksDropped@ToySprite3D",
         "rest": "RemInHostExtraCode@ToySprite3D", "foley": "own PlayFoleySound@Sprite_Doll_T1",
         "clicks": "RunClicks@Sprite_Doll", "update": "RunUpdate@Sprite_Doll"},
        ["InShelfA", "InShelfB", "InShelfC", "InShelfD"]),
    "Thermometer": ("Sprite_Thermometer_X1", "ToySprite", False, "THERMOMETER_X1",
        {"grab": "own RunClicksGrabbed@Sprite_Thermometer_X1", "drop": "own RunClicksDropped@Sprite_Thermometer_X1",
         "rest": "own RemInHostExtraCode@Sprite_Thermometer_X1", "hold": "own GetHoldMagic@Sprite_Thermometer_X1",
         "update": "own RunUpdate@Sprite_Thermometer_X1"},
        ["Off", "On1", "On2", "On3", "On4", "On5", "On6", "On7", "DroppedA", "RestingA"]),
    "Towel": ("Sprite_Towel_X1", "ToySprite", False, "TOWEL_X1",
        {"grab": "own RunClicksGrabbed@Sprite_Towel_X1", "hold": "own GetHoldMagic@Sprite_Towel_X1",
         "foley": "own PlayFoleySound@Sprite_Towel_X1", "update": "own RunUpdate@Sprite_Towel_X1"},
        ["Scrubbing", "DroppedA", "GrabbedA", "RestingA"]),
    "Toy Book": ("Sprite_PicBook_X5", "Sprite_Picture_Book_Base", False, "PICBOOK_X5",
        {"grab": "RunClicksGrabbed@Sprite_Picture_Book_Base", "drop": "RunClicksDropped@Sprite_Picture_Book_Base",
         "hold": "GetHoldMagic@Sprite_Drum", "foley": "PlayFoleySound@Sprite_PicBook_X5",
         "clicks": "RunClicks@Sprite_Picture_Book_Base", "update": "RunUpdate@Sprite_Picture_Book_Base"},
        ["DroppedA", "p1l", "p1r", "p2l", "p2r", "p3l", "p3r", "p4l", "p4r", "p5l", "p5r", "GrabbedA", "PreGrabbed",
         "ForePage", "BackPage", "BackRest", "MiddleRest", "FrontRest"]),
    "Train": ("Sprite_Train_X1", "ToySprite", False, "TRAIN_X1",
        {"hold": "own GetHoldMagic@Sprite_Train_X1", "clicks": "own RunClicks@Sprite_Train_X1"},
        ["DroppedA", "GrabbedA", "RestingA", "UsedA"]),
    "Tulip Seeds": ("Sprite_SBox_T1", ("Sprite_SBox", "Sprite_Seed"), False, "SBOX_T1",
        {"foley": "own PlayFoleySound@Sprite_SBox_T1"},
        ["GrabbedA", "DroppedA", "RestingA"]),
    "Veggies Food Bowl": ("Sprite_FoodBowl_X3", "Sprite_Food_Container", False, "FOODBOWL_X3",
        {"grab": "RunClicksGrabbed@Sprite_Food_Container", "drop": "RunClicksDropped@Sprite_Food_Container",
         "rest": "RemInHostExtraCode@Sprite_Food_Container", "hold": "own GetHoldMagic@Sprite_FoodBowl_X3",
         "foley": "own PlayFoleySound@Sprite_FoodBowl_X3", "clicks": "RunClicks@Sprite_Bowl",
         "update": "RunUpdate@Sprite_Food_Container"},
        ["Dropped0", "Grabbed0", "Resting0", "Eating0", "Dropped1", "Grabbed1", "Resting1", "Eating1", "Dropped2",
         "Grabbed2", "Resting2", "Eating2", "Dropped3", "Grabbed3", "Resting3"]),
    "Watering Can": ("Sprite_WCan_X1", "Sprite_WCan", False, "WCAN_X1",
        {"foley": "own PlayFoleySound@Sprite_WCan_X1", "update": "RunUpdate@Sprite_WCan"},
        ["GrabbedA", "DroppedA", "RestingA", "PourA", "PourB", "PourC"]),
    "White Pillow": ("Sprite_Pill_W1", "Sprite_Pill", False, "PILL_W1",
        {"rest": "RemInHostExtraCode@Sprite_Pill", "update": "RunUpdate@Sprite_Pill"},
        ["TakeOutA", "GrabbedA", "DroppedA", "RestingA", "PickUpA", "UsedA", "UsedB"]),
    "Yellow Picture Frame": ("Sprite_Pict_Y1", "Sprite_Pict", False, "PICT_Y1",
        {"drop": "RunClicksDropped@Sprite_Pict", "rest": "RemInHostExtraCode@Sprite_Pict",
         "foley": "own PlayFoleySound@Sprite_Pict_Y1"},
        ["GrabbedA", "DroppedA", "RestingA", "MountedA", "HangingA", "GrabbedB", "DroppedB", "RestingB", "MountedB",
         "HangingB"]),
}

# The Train's and the Plane's modules hold the same code at the same addresses (babyz/toys.md#the-train-and-the-plane).
TRAIN_AND_PLANE = ("Train", "Plane")
TRAIN_CODE = (
    # The constructor runs ToySprite's, then gives the toy the module's vtables: the main one at 0x10002594 and the Host
    # part's at 0x1000255c. It makes the toy caseable, byte 0x3dcd, with the 1 it keeps in ebx.
    (0x1000114c, "bb01000000"),
    (0x1000118b, "518bceff15582400108b8630010000c70694250010c786503b00005c250010c786883d00004c2500108b48048bc6c784313001"
                 "00003c250010"),
    (0x100011ce, "889ecd3d0000"),
    # GetHoldMagic answers (300, 300).
    (0x100011f0, "8b442404b92c0100008bd18908895004c20400"),
    # RunClicks: while nothing grabs the toy (slot +0x28c), the hand neither holds nor stops a sprite (s_UserGrab,
    # s_UserStop) and it has a host (0x43f0), it casts the host to an Area and keeps nothing of the answer. Every path
    # ends in AlpoSprite::RunClicks.
    (0x10001280, "56578bf98b87b0c4ffff8db7b0c4ffff8bceff908c02000085c0753b8b0d202000108b410c85c0752e8b15242000108b420c85c0"
                 "75218b86f043000085c074176a00683874001068287300106a0050e85e03000083c4148bcfff15282000105f5ec3"),
    # InitToyExtraCode sets adjective 6 to 0, the flavor 8 and the size 100 (SetAdjValue, slot +0x23c), and draws
    # adjective 9 from 60 to 70, the friction from 60 to 64, adjective 19 from 50 to 60, 23 from 15 to 25, 24 from 20 to
    # 30 and the bounce from 50 to 60, each as its lowest value plus (rand() >> 2) % its count. It sets no type.
    (0x100012f0, "8a4424045684c08bf10f84e00000008b0653576a006a06ff903c0200008b166a086a078bceff923c0200008b066a646a088bce"
                 "ff903c0200008b3d882400108b1effd7c1f80299b90b000000f7f98bce83c23c526a09ff933c0200008b1effd7c1f80299b905"
                 "000000f7f98bce83c23c526a0aff933c0200008b1effd7c1f80299b90b000000f7f98bce83c232526a13ff933c0200008b1e"
                 "ffd7c1f80299b90b000000f7f98bce83c20f526a17ff933c0200008b1effd7c1f80299b90b000000f7f98bce83c214526a18"
                 "ff933c0200008b1effd7c1f80299b90b000000f7f983c232526a1a8bceff933c0200005f5b5ec20800"),
    # The thunk of __RTDynamicCast.
    (0x10001632, "ff258c240010"),
)
TRAIN_STRINGS = {0x10007440: ".?AVArea@@", 0x10007330: ".?AVHost@@"}
TRAIN_SLOTS = {0x10002594: {0x2e8: 0x100011f0, 0x3e8: 0x100012f0}, 0x1000255c: {0x0: 0x10001280}}
TRAIN_IMPORTS = {0x10002020: "?s_UserGrab@AlpoSprite@@2V?$XTSmartPtr@PAVAlpoSprite@@@@A",
                 0x10002024: "?s_UserStop@AlpoSprite@@2V?$XTSmartPtr@PAVAlpoSprite@@@@A",
                 0x10002028: "?RunClicks@AlpoSprite@@UAEXXZ", 0x10002458: "??0ToySprite@@QAE@XZ",
                 0x10002488: "rand", 0x1000248c: "__RTDynamicCast"}
# The groups of each filmstrip with their frame counts, and the resting frame's rectangle.
TRAIN_FILMS = {"Train": ("TRAIN_X1", {"DroppedA": 5, "GrabbedA": 1, "RestingA": 1, "UsedA": 10}, (230, 311, 332, 389)),
               "Plane": ("PLANE_X1", {"DroppedA": 5, "GrabbedA": 1, "RestingA": 1, "UsedA": 28}, (281, 288, 348, 341))}
# The adjectives InitToyExtraCode sets, with those it leaves at -1, the type (2), the edible (12) and the nice noisy
# adjective (34), and adjective 5 at -1 for a 2D toy, and the ranges of those it draws, which the saved Family Room's
# two toys keep.
TRAIN_ADJECTIVES = {2: -1, 5: -1, 6: 0, 7: 8, 8: 100, 12: -1, 34: -1}
TRAIN_DRAWS = {9: range(60, 71), 10: range(60, 65), 19: range(50, 61), 23: range(15, 26), 24: range(20, 31),
               26: range(50, 61)}

# The Rubber Duo Ball's module, by virtual address at its image base 0x10000000 (babyz/toys.md#the-rubber-duo-ball).
DUO_CODE = (
    # InitToyExtraCode, for a new toy only: type 2, adjective 6 at 6 and flavor 9 (SetAdjValue, slot +0x23c), then the
    # size, adjective 8, and adjective 9 from 35 to 45, 11 from 45 to 55, 19 from 55 to 65, 23 from 15 to 25, 25 and
    # the bounce, 26, from 90 to 100, 27 from 15 to 25 and 36 from 50 to 60, each its lowest value plus
    # (rand() >> 2) % 11. The friction is 1 for (rand() >> 2) % 100 of 0 or 1, 33 for 2 or 3, 99 for 4 and otherwise
    # 1 + (rand() >> 2) % 2. Every path sets field 0x3da8 to 1.
    (0x10001120, "8a44240453565784c08bf10f84c40100008b066a026a02ff903c0200008b166a066a068bceff923c0200008b066a096a078b"
                 "ceff903c0200008b3d802400108b1effd7c1f80299b90b000000f7f98bce83c223526a08ff933c0200008b1effd7c1f80299"
                 "b90b000000f7f98bce83c223526a09ff933c0200008b1effd7c1f80299b90b000000f7f983c22d52518bceff933c0200008b"
                 "1effd7c1f80299b90b000000f7f98bce83c237526a13ff933c0200008b1effd7c1f80299b90b000000f7f98bce83c20f526a"
                 "17ff933c0200008b1effd7c1f80299b90b000000f7f98bce83c25a526a19ff933c0200008b1effd7c1f80299b90b000000f7"
                 "f98bce83c25a526a1aff933c0200008b1effd7c1f80299b90b000000f7f98bce83c20f526a1bff933c0200008b1effd7c1f8"
                 "0299b90b000000f7f98bce83c232526a24ff933c020000ffd7c1f80299b964000000f7f983fa047761ff2495081300108b16"
                 "6a016a0a8bceff923c020000c786a83d0000010000005f5e5bc208008b066a216a0a8bceff903c020000c786a83d00000100"
                 "00005f5e5bc208008b166a636a0a8bceff923c020000c786a83d0000010000005f5e5bc208008b1effd7c1f8022501000080"
                 "79054883c8fe40408bce506a0aff933c020000c786a83d0000010000005f5e5bc20800"),
    # The friction's jump table.
    (0x10001308, "7c1200107c1200109a1200109a120010b8120010"),
    # PlayFoleySound plays foley types 1 and 4 itself, PlaySurfaceContactSound (slot +0x388) and then slot 0 of its
    # own list (PlaySoundIndex, slot +0x380), and passes the others to AlpoSprite::PlayFoleySound.
    (0x10001320, "83ec14568bf18b4c241c8bc148741a83e80374158b44242050518bceff15282000105e83c414c208008b168bceff92880300"
                 "008b066a006a006a646a008d4c24146a00518bceff90800300005e83c414c20800"),
    # The constructor runs Sprite_Ball's, then gives the toy the module's vtables, the main one at 0x100025a0.
    (0x10001423, "ff15402200108b8630010000c706a0250010c786503b000068250010c786883d0000582500108b4804c78431300100004825"
                 "0010"),
)
DUO_SLOTS = {0x100025a0: {0x384: 0x10001320, 0x3e8: 0x10001120}}
DUO_IMPORTS = {0x10002028: "?PlayFoleySound@AlpoSprite@@UAEXW4EFoleySound@@W4EFlavor@@@Z",
               0x1000206c: "?RunUpdate@Sprite_Ball@@UAEXXZ", 0x10002240: "??0Sprite_Ball@@QAE@XZ", 0x10002480: "rand"}
# The Rubber Star Ball's module holds the same code from InitToyExtraCode to the end of PlayFoleySound but for three
# literals: adjective 6 at 4, and the size and adjective 9 from 40.
STAR_DIFFERENCES = {0x10001140: (6, 4), 0x10001172: (0x23, 0x28), 0x1000118f: (0x23, 0x28)}
DUO_RANGE = range(0x10001120, 0x10001373)
# The adjectives InitToyExtraCode sets, with those it leaves at -1, and the ranges of those it draws, which the saved
# Back Yard's Duo Ball keeps.
DUO_ADJECTIVES = {2: 2, 5: -1, 6: 6, 7: 9, 12: -1, 34: -1}
DUO_DRAWS = {8: range(35, 46), 9: range(35, 46), 10: (1, 2, 33, 99), 11: range(45, 56), 19: range(55, 66),
             23: range(15, 26), 25: range(90, 101), 26: range(90, 101), 27: range(15, 26), 36: range(50, 61)}

# The Beach Ball's module, by virtual address at its image base 0x10000000 (babyz/toys.md#the-beach-ball).
BEACH_CODE = (
    # The constructor runs Sprite_Ball's and clears the kept speed class and quarter, 0x4530 and 0x4534.
    (0x100011c7, "89be3045000089be34450000"),
    # InitToyExtraCode, for a new toy only: type 2, adjective 6 at 0, flavor 8 and the size 100 (SetAdjValue, slot
    # +0x23c), adjective 9 from 15 to 25, the friction 10, adjectives 19 and 23 from 45 to 55, 25, the bounce (26), 27
    # and 36 from 90 to 100, each its lowest value plus (rand() >> 2) % 11, and the gravity, 21, at 30.
    (0x10001230, "8a4424045684c08bf10f84270100008b0653576a026a02ff903c0200008b166a006a068bceff923c0200008b066a086a078b"
                 "ceff903c0200008b166a646a088bceff923c0200008b3d9c3400108b1effd7c1f80299b90b000000f7f98bce83c20f526a09"
                 "ff933c0200008b166a0a6a0a8bceff923c0200008b1effd7c1f80299b90b000000f7f98bce83c22d526a13ff933c0200008b"
                 "1effd7c1f80299b90b000000f7f98bce83c22d526a17ff933c0200008b1effd7c1f80299b90b000000f7f98bce83c25a526a"
                 "19ff933c0200008b1effd7c1f80299b90b000000f7f98bce83c25a526a1aff933c0200008b1effd7c1f80299b90b000000f7"
                 "f98bce83c25a526a1bff933c0200008b1effd7c1f80299b90b000000f7f98bce83c25a526a24ff933c0200008b166a1e6a15"
                 "8bceff923c0200005f5b5ec20800"),
    # RunUpdate, in the Host part: AlpoSprite::RunUpdate, then for a toy nothing grabs (slot +0x28c) the friction, 10
    # below a speed of 20 and 20 otherwise. With frames to come, a still toy whose flag at 0x9d8 is clear resets its
    # filmstrip, and otherwise the flag is cleared. Without, a moving toy in an Area takes the speed class, 0 up to 1,
    # 1 up to 10 and 2 above, and the quarter trunc(2 * (pi + heading) / pi) raised to at least 3. While the quarter
    # differs from the kept one it steps the kept class down, and takes the quarter once the class reaches 0, and
    # otherwise it steps the class one toward the speed's. It pushes RestingA five times at class 0 and otherwise the
    # group the table at 0x100080f0 names at the class plus twice the quarter. Each path ends in UpdateFilmstripAndRect
    # (slot +0x2d4).
    (0x10001370, "83ec0c535556578bf1ff152c3000108b86b0c4ffff8daeb0c4ffff8bcd896c2418ff908c02000085c00f8529020000dd8610"
                 "090000dc1dc0390010dfe0f6c401b80a0000007505b8140000008b5500506a0a8bcdff923c0200008b8e64090000dd861009"
                 "00008b4118dc1db83900108b90900000008bb8980000003bd7dfe00f8fa2010000f6c4410f85ca0100008b85f043000085c0"
                 "0f84bc0100006a0068c884001068888300106a0050e87805000083c41485c00f849d010000dd8610090000dc1db0390010df"
                 "e0f6c4417521dd8610090000dc1da8390010dfe0f6c4417507bf02000000eb09bf01000000eb0233ffdd0508850010dc8618"
                 "090000c744241403000000dcc0dc3508850010e81c0500008944241083f8038d4424107f048d4424148b008b8ee40900003b"
                 "c174258b96e00900004a8bca8996e009000085c97f34c786e0090000000000008986e4090000eb228b86e00900003bc77d07"
                 "408986e00900008b86e00900003bc77e07488986e00900008b86e009000085c0744d8b8ee40900008bb6640900008b1d5032"
                 "00108d14488bce8b3c95f080001057ffd36685c00f8cae0000006a00578bceffd3508bceff15543200108b45008bcdff90d4"
                 "0200005f5e5d5b83c40cc38b1d503200108b2d54320010c7442410050000008bbe6409000068b88400108bcfffd36685c07c"
                 "106a0068b88400108bcfffd3508bcfffd58b442410488944241075d18b6c24188bcd8b4500ff90d40200005f5e5d5b83c40c"
                 "c3f6c44074258a86d809000084c0751b6a00ff15303000108b45008bcdff90d40200005f5e5d5b83c40cc3c686d809000000"
                 "8b45008bcdff90d40200005f5e5d5b83c40cc3"),
    # RunClicksDropped sets the friction, the speed class and the quarter from the speed and heading the release
    # left, as RunUpdate does, then runs ToySprite's.
    (0x100015e0, "83ec08568bf1dd8660440000dc1dc0390010dfe0f6c401b80a0000007505b8140000008b16506a0a8bceff923c020000dd86"
                 "60440000dc1db0390010dfe0f6c4417521dd8660440000dc1da8390010dfe0f6c4417507b802000000eb09b801000000eb02"
                 "33c0898630450000c744240803000000dd0508850010dc8668440000dcc0dc3508850010e8310300008944240483f8038d44"
                 "24047f048d4424088b4c24148b5424108b0051528bce898634450000ff15283000105e83c408c20800"),
    # PlayFoleySound plays slot (rand() >> 2) % 2 of its own list (PlaySoundIndex, slot +0x380) for types 0 and 2, and
    # PlaySurfaceContactSound (slot +0x388) and then slot 2 plus that draw for types 1 and 4. Type 3 and the others go
    # to AlpoSprite::PlayFoleySound. Its jump table follows.
    (0x100016a0, "8b44240483ec2883f80456578bf1777eff2485441700108b068bceff90880300008b3e6a006a006a646a00ff159c340010c1"
                 "f802250100008079054883c8fe4083c0028d4c241850518bceff97800300005f5e83c428c208008b3e6a006a006a646a00ff"
                 "159c340010c1f802250100008079054883c8fe408d54242c50528bceff97800300005f5e83c428c208008b4c243851508bce"
                 "ff15243000105f5e83c428c20800"),
    (0x10001744, "f9160010b7160010f91600102e170010b7160010"),
    # A start-up routine copies pi from 0x10003510 to 0x10008508, where RunUpdate and RunClicksDropped read it.
    (0x10001010, "a1103500108b0d14350010a308850010890d0c850010c3"),
)
# The constants the code compares with.
BEACH_CONSTANTS = {0x100039a8: 10.0, 0x100039b0: 1.0, 0x100039b8: 0.0, 0x100039c0: 20.0, 0x10003510: math.pi}
# The table of group names at 0x100080f0, entry by entry: entries 1 to 8 are rolling groups, and entries 9 and 10, which
# a quarter of 4 reaches, are the class's and a helper's names.
BEACH_GROUPS = ["Reflective", "UsedA", "UsedB", "UsedE", "UsedF", "UsedC", "UsedD", "UsedG", "UsedH", "Sprite_Ball_B2",
                "XDownload"]
BEACH_STRINGS = {0x100084b8: "RestingA", 0x100084d0: ".?AVArea@@", 0x10008390: ".?AVHost@@"}
# Its own routines in the main table and the Host part's.
BEACH_SLOTS = {0x100035a4: {0x0: 0x100011f0, 0x254: 0x100015e0, 0x384: 0x100016a0, 0x3e8: 0x10001230},
               0x1000356c: {0x8: 0x10001370}}
BEACH_IMPORTS = {0x10003024: "?PlayFoleySound@AlpoSprite@@UAEXW4EFoleySound@@W4EFlavor@@@Z",
                 0x10003028: "?RunClicksDropped@ToySprite@@UAEXPBD0@Z", 0x1000302c: "?RunUpdate@AlpoSprite@@UAEXXZ",
                 0x10003030: "?Reset@Filmstrip@@QAEX_N@Z", 0x10003250: "?GetCommentIndex@Filmstrip@@QBEFPBD@Z",
                 0x10003254: "?PushGroup@Filmstrip@@QAEXF_N@Z", 0x10003448: "??0Sprite_Ball@@QAE@XZ",
                 0x10003474: "__RTDynamicCast", 0x1000349c: "rand"}
BEACH_GROUP_COUNTS = {"GrabbedA": 1, "DroppedA": 1, "RestingA": 1, "UsedA": 48, "UsedB": 24, "UsedC": 48, "UsedD": 24,
                      "UsedE": 48, "UsedF": 24, "UsedG": 48, "UsedH": 24}
# The adjectives InitToyExtraCode sets and the ranges of those it draws, which the saved Back Yard's Beach Ball keeps.
BEACH_ADJECTIVES = {2: 2, 6: 0, 7: 8, 8: 100, 10: 10, 21: 30}
BEACH_DRAWS = {9: range(15, 26), 19: range(45, 56), 23: range(45, 56), 25: range(90, 101), 26: range(90, 101),
               27: range(90, 101), 36: range(90, 101)}

# The Sponge's module, by virtual address at its image base 0x10000000 (babyz/toys.md#the-sponge).
SPONGE_CODE = (
    # GetHoldMagic answers (300, 300).
    (0x100011f0, "8b442404b92c0100008bd18908895004c20400"),
    # InitToyExtraCode, for a new toy only: type 49, adjective 6 at 0, flavor 8 and the size 100 (SetAdjValue, slot
    # +0x23c), and each its lowest value plus (rand() >> 2) % 11, but the friction's % 5: adjective 9 from 4, the
    # friction (10) from 80, adjective 19 from 90, 23 from 80, 24 from 40 and the bounce (26) from 10.
    (0x10001250, "8a4424045684c08bf10f84ee0000008b0653576a316a02ff903c0200008b166a006a068bceff923c0200008b066a086a078b"
                 "ceff903c0200008b166a646a088bceff923c0200008b3da43400108b1effd7c1f80299b90b000000f7f98bce83c204526a09"
                 "ff933c0200008b1effd7c1f80299b905000000f7f98bce83c250526a0aff933c0200008b1effd7c1f80299b90b000000f7f9"
                 "8bce83c25a526a13ff933c0200008b1effd7c1f80299b90b000000f7f98bce83c250526a17ff933c0200008b1effd7c1f802"
                 "99b90b000000f7f98bce83c228526a18ff933c0200008b1effd7c1f80299b90b000000f7f98bce83c20a526a1aff933c0200"
                 "005f5b5ec20800"),
    # RunUpdate, in the Host part: ToySprite::RunUpdate, then, while something holds the Sponge (slot +0x28c), the
    # stains of the world's list (StainMatch) whose draw point lies in its rectangle less 5 on each side. For each
    # stain whose byte 0x4510 is set it pushes Scrubbing and plays foley type 5 under a test of its filmstrip's
    # position, and with a 25 percent chance (slot +0x394) calls the stain's slot +0x7c with 1.
    (0x10001360, "6aff68b123001064a100000000506489250000000083ec28558be9896c2404ff15283000108b85b0c4ffff81c5b0c4ffff8b"
                 "cdff908c02000085c00f84bc010000535633db5753895c2420895c2424895c2428ff152c30001083c4048944241c538d4c24"
                 "2c895c2444ff15583200108b0d50320010895c2434894c24288b1570340010538d4c242c538b42108d542424515250c64424"
                 "5401e82304000083c4148d4c2428885c2440ff15503400108b45008bcdff50388bd033ff8b3283c6058b42048974242883c0"
                 "058b4a088944242c8b44242083e9058b520c894c243083ea053bc3895424340f8ef3000000eb048b7424288b44241c8b0cb8"
                 "3bcb0f84d10000008b018d54241452ff50408b083bce0f8cbd0000003b4c24300f8db30000008b40048b4c242c3bc10f8ca4"
                 "0000003b4424340f8d9a0000008b44241c53684884001068e08300108b0cb85351e8460600008a881045000083c4143acb74"
                 "748b5424108bb2640900008b46188b88900000008b90980000003bca7f3868388400108bceff156c3400106685c07c175368"
                 "388400108bceff156c340010508bceff15683400108b55006aff6a058bcdff92840300008b45006a198bcdff909403000084"
                 "c0740e8b4c241c6a018b0cb98b11ff527c8b442420473bf80f8c0fffffff8b44241c5f5e3bc3c7442438ffffffff5b740a50"
                 "ff156034001083c4048b4c242c5d64890d0000000083c434c3"),
    # PlayFoleySound plays slot (rand() >> 2) % 5 of its own list (PlaySoundIndex, slot +0x380) for types 0 and 1, and
    # slot 5 plus (rand() >> 2) % 6 for type 5. The other types go to AlpoSprite::PlayFoleySound.
    (0x10001570, "8b44240483ec2885c056578bf17c6f83f8017e3983f80575658b3e6a006a006a646a00ff15a4340010c1f80299b906000000"
                 "f7f98bce83c205528d54241c52ff97800300005f5e83c428c208008b3e6a006a006a646a00ff15a4340010c1f80299b90500"
                 "0000f7f98bce528d54243052ff97800300005f5e83c428c208008b4c243851508bceff15243000105f5e83c428c20800"),
)
SPONGE_STRINGS = {0x10008438: "Scrubbing"}
SPONGE_SLOTS = {0x100035b4: {0x2e8: 0x100011f0, 0x384: 0x10001570, 0x3e8: 0x10001250}, 0x1000357c: {0x8: 0x10001360}}
SPONGE_IMPORTS = {0x10003024: "?PlayFoleySound@AlpoSprite@@UAEXW4EFoleySound@@W4EFlavor@@@Z",
                  0x10003028: "?RunUpdate@ToySprite@@UAEXXZ", 0x10003250: "??_7StainMatch@@6B@",
                  0x10003468: "?PushGroup@Filmstrip@@QAEXF_N@Z", 0x1000346c: "?GetCommentIndex@Filmstrip@@QBEFPBD@Z",
                  0x100034a4: "rand"}
SPONGE_GROUPS = {"GrabbedA": 8, "DroppedA": 21, "RestingA": 1, "Scrubbing": 15}
# The Rag, the Cracker Box and the Cookie Jar: their own slots, the names their code reads and the routines cited by
# their bytes (babyz/toys.md#the-rag, babyz/toys.md#the-cracker-box-and-the-cookie-jar).
UNCARRIED_SLOTS = {
    "Rag": {0x100035b4: {0x250: 0x10001250, 0x2e8: 0x100011f0, 0x354: 0x100016e0, 0x384: 0x10001640,
                         0x3e8: 0x10001300}, 0x1000357c: {0x8: 0x10001410}},
    "Cracker Box": {0x10005770: {0x2e8: 0x100025c0, 0x384: 0x100021a0, 0x3e8: 0x100020c0, 0x3f4: 0x10002080}},
    "Cookie Jar": {0x10003620: {0x268: 0x10001780, 0x2e8: 0x10001600, 0x384: 0x10001bf0, 0x3e8: 0x10001b10,
                                0x3f4: 0x10001750},
                   0x100035e8: {0x0: 0x10001930, 0x4: 0x10001660, 0x8: 0x10001730},
                   # The cookie's own hold anchor and InitToyExtraCode.
                   0x10003a90: {0x2e8: 0x10001e90, 0x3e8: 0x100011f0}}}
UNCARRIED_STRINGS = {"Rag": {0x100084c4: "GrabbedA", 0x100084d0: "Scrubbing"},
                     "Cracker Box": {0x1000a7b4: "\\Resource\\Toyz\\Cracker Box.toy"},
                     "Cookie Jar": {0x1000858c: "RestingA", 0x10008598: "FloorLidOpen",
                                    0x100085a8: "\\Resource\\Toyz\\Cookie Jar.toy"}}
RAG_IMPORTS = {0x10003020: "?PlayFoleySound@AlpoSprite@@UAEXW4EFoleySound@@W4EFlavor@@@Z",
               0x10003024: "?RunUpdate@ToySprite@@UAEXXZ", 0x10003028: "?g_CursorSprite@@3PAVCursorSprite@@A",
               0x10003008: "?GetHostList@Host@@QAEHAAV?$pfvector@PAVAlpoSprite@@PBD@@ABVMatch@@H@Z",
               0x10003470: "?g_Oberon@@3VOberon@@A", 0x10003474: "??_7ChrzMatch@@6B@",
               0x1000345c: "?RunClicksGrabbed@ToySprite@@UAEXPBD@Z", 0x10003460: "?PushGroup@Filmstrip@@QAEXF_N@Z",
               0x10003464: "?GetCommentIndex@Filmstrip@@QBEFPBD@Z", 0x100034a4: "rand"}
RAG_GROUPS = {"Scrubbing": 10, "DroppedA": 10, "GrabbedA": 1, "RestingA": 1}
UNCARRIED_CODE = {
    "Rag": (
        # RunClicksGrabbed: ToySprite's, then, with byte 0x3ddc set, a filmstrip and adjective 5 at -1, a reset of the
        # filmstrip and the group it was given, GrabbedA without one, shown at once (slot +0x2d4).
        (0x10001250, "538b5c240856578bf153ff155c3400108a86dc3d000084c074648b86b444000085c0745a8b066a058bceff9038"
                     "02000083f8ff75498b8eb44400006a01ff156834001085db7505bbc48400108bbeb4440000558b2d6434001053"
                     "8bcfffd56685c07c106a00538bcfffd5508bcfff15603400108b168bceff92d40200005d8b86903d000085c074"
                     "138bb68c3d00008b3d38340010b98f000000f3a55f5e5bc20400"),
        # GetHoldMagic answers (300, 300), as the Sponge's does.
        (0x100011f0, "8b442404b92c0100008bd18908895004c20400"),
        # InitToyExtraCode, for a new toy only: type 44, adjective 6 at 0 and flavor 8 (SetAdjValue, slot +0x23c),
        # then each its lowest value plus (rand() >> 2) % 11, but the friction's % 5: the size, 8, from 10, adjective
        # 9 from 4, the friction, 10, from 80, 19 from 90, 23 from 80, 24 from 40 and the bounce, 26, from 10.
        (0x10001300, "8a4424045684c08bf10f84fd0000008b0653576a2c6a02ff903c0200008b166a006a068bceff923c0200008b066a086a078b"
                     "ceff903c0200008b3da43400108b1effd7c1f80299b90b000000f7f98bce83c20a526a08ff933c0200008b1effd7c1f80299"
                     "b90b000000f7f98bce83c204526a09ff933c0200008b1effd7c1f80299b905000000f7f98bce83c250526a0aff933c020000"
                     "8b1effd7c1f80299b90b000000f7f98bce83c25a526a13ff933c0200008b1effd7c1f80299b90b000000f7f98bce83c25052"
                     "6a17ff933c0200008b1effd7c1f80299b90b000000f7f983c228526a188bceff933c0200008b1effd7c1f80299b90b000000"
                     "f7f98bce83c20a526a1aff933c0200005f5b5ec20800"),
        # RunUpdate, in the Host part: ToySprite::RunUpdate, then, when the filmstrip's stack has no frame to come, its
        # count at 0x90 not above its read position at 0x98, and the hand (g_CursorSprite) holds the Rag (slot
        # +0x28c), the room's characters (ChrzMatch) other than the holder that are shown (slot +0x1c). For each whose
        # draw rectangle (slot +0x38), with its bottom at the middle when the sprite at its field 0x5444 is of type 3
        # and less 5 on each side, overlaps the Rag's, edges apart, it pushes Scrubbing and plays foley type 5.
        (0x10001410, "6aff688124001064a100000000506489250000000083ec24538bd9895c2404ff15243000108b83640900008b40188b889000"
                     "00008b90980000003bca0f8fd70100008b93b0c4ffff8d8bb0c4ffffff928c0200008b0d283000103b010f85b70100005633"
                     "f65689742414897424188974241cff155432001083c40489442410568d4c242089742438ff15783400108b15743400108974"
                     "24288954241ca170340010568d4c24206a088b40108d542418515250c644244801e83404000083c4148d4c241cc644243400"
                     "ff15443400108b4424148974240c3bc60f8e2001000055578b4424188b93b0c4ffff8d8bb0c4ffff8b3cb0ff928c0200003b"
                     "f80f84e80000008b078bcfff501c84c00f84d90000008b4c24188b0cb18b11ff52388b188b4c24148b68048b70088b780c8b"
                     "4424188b04888b884454000085c974198b116a02ff923802000083f803750a8d042f992bc2d1f88bf88b44241083c30583c5"
                     "0583ee058b90b0c4ffff8d88b0c4ffff83ef05ff523839307d133978047d0e3958087e0939680c7e0433c0eb05b801000000"
                     "85c00f94c084c074488b7c24108b1d6434001068d08400108bb7640900008bceffd36685c07c146a0068d08400108bceffd3"
                     "508bceff15603400108b87b0c4ffff8d8fb0c4ffff6aff6a05ff90840300008b5c24108b7424148b44241c463bf089742414"
                     "0f8ce6feffff5f33f65d8b442410c7442434ffffffff3bc65e740a50ff155434001083c4048b4c24285b64890d0000000083"
                     "c430c3"),
        # PlayFoleySound is the Sponge's, and SetUsed plays foley type 1.
        (0x10001640, "8b44240483ec2885c056578bf17c6f83f8017e3983f80575658b3e6a006a006a646a00ff15a4340010c1f80299"
                     "b906000000f7f98bce83c205528d54241c52ff97800300005f5e83c428c208008b3e6a006a006a646a00ff15a4"
                     "340010c1f80299b905000000f7f98bce528d54243052ff97800300005f5e83c428c20800"),
        (0x100016e0, "8b016aff6a01ff9084030000c20400"),
    ),
    "Cracker Box": (
        # The treat: a new sprite of class 1 to 4 of its own module, rand2(1, 4), through XDownload::DLLNew.
        (0x10002080, "6a046a01ff156440001083c4086a0068d8a700106870a500106a005068b4a700106a02ff156040001083c40c50"
                     "e84608000083c414c3"),
        # PlayFoleySound: for types 1 and 4 PlaySurfaceContactSound (slot +0x388) and slot (rand() >> 2) % 4 of its
        # own list, for type 0 slot 4 plus (rand() >> 2) % 2, and the others to AlpoSprite::PlayFoleySound.
        (0x100021a0, "83ec28568bf18b4c2430578bc183e800745d48741b83e80374168b44243850518bceff15684000105f5e83c428"
                     "c208008b168bceff92880300008b3e6a006a006a646a00ff15cc440010c1f802250300008079054883c8fc4050"
                     "8d44241c508bceff97800300005f5e83c428c208008b3e6a006a006a646a00ff15cc440010c1f8022501000080"
                     "79054883c8fe4083c0048d4c242c50518bceff97800300005f5e83c428c20800"),
    ),
    "Cookie Jar": (
        # The treat: a new sprite of class 1 of its own module.
        (0x10001750, "6a00683085001068408300106a006a0168a88500106a02ff159c34001083c40c50e82209000083c414c3"),
        # RunAlways, in the Host part: ToySprite::RunAlways, then, while something holds the jar (slot +0x28c), the
        # lid flag at field 0x4538 cleared.
        (0x10001660, "568bf1ff158c3400108b86b0c4ffff8d8eb0c4ffffff908c02000085c07407c686e8090000005ec3"),
        # FixRects: Sprite_TBox::FixRects, then by the lid flag. Open: the top third shuts the lid, the treat band
        # starts below it with 3/10 of the height, and the rectangle at 0x443c is empty. Shut: the upper half opens
        # the lid, the lower half is the rectangle at 0x443c and the band is empty.
        (0x10001780, "8b4424045356578bf150ff15a03400108a863845000033db3ac30f84ce000000899e4c450000899e50450000899e54450000"
                     "899e584500008b168bceff52388b08898e3c4500008b50088996444500008b4804898e404500008b500c8996484500008bfa"
                     "8bd1b8565555552bfaf7ef8bc2c1e81f03d003ca898e48450000899e3c440000899e40440000899e44440000899e48440000"
                     "8b168bceff52388b08898e284500008b50088996304500008b4804898e2c4500008b500c8996344500008d147fb867666666"
                     "8b8e48450000f7eac1fa028bc2898e2c450000c1e81f03d05f03d18996344500005e5bc20400899e3c450000899e40450000"
                     "899e44450000899e484500008b168bceff52388b08898e4c4500008b50088996544500008b4804898e504500008b500c8bc2"
                     "8996584500002bc18bf9992bc28bced1f803c78986584500008b06ff50388b085f898e3c4400008b50088996444400008b48"
                     "04898e404400008b500c8996484400008bc28bd18b8e484400002bc2992bc2d1f82bc8898e40440000899e28450000899e2c"
                     "450000899e30450000899e344500005e5bc20400"),
        # RunClicks, in the Host part: for a new press (shell bytes 0x5f6 and 0x5f7) while nothing holds the stop, a
        # press in the lid's rectangle of its state shuts or opens the lid, pushes RestingA or FloorLidOpen, calls slot
        # +0x58 with 1 and takes the stop. Any other press goes to AlpoSprite::RunClicks.
        (0x10001930, "a1a83400105356578b500c85d20f85bb0100008b15a43400108b028a90f605000084d20f84a50100008a90f705000084d20f"
                     "85970100008a91e809000084d28b90140600000f84bf0000003b91ec0900000f8c770100003b91f40900000f8d6b0100008b"
                     "80180600008b91f00900003bc20f8c570100003b81f80900000f8d4b0100008bb9640900008b1d943400108db1b0c4ffff68"
                     "8c8500108bcfc6863845000000ffd36685c07c146a00688c8500108bcfffd3508bcfff156c3400108b066a018bceff50588b"
                     "3da83400103b770c0f84fe000000397f0474088bcfff156430001085f689770c0f84e60000008b86300100008b178b48048d"
                     "8431300100008bcf50ff52045f5e5bc33b91fc0900000f8cb80000003b91040a00000f8dac0000008b80180600008b91000a"
                     "00003bc20f8c980000003b81080a00000f8d8c0000008bb9640900008b1d943400108db1b0c4ffff68988500108bcfc68638"
                     "45000001ffd36685c07c146a0068988500108bcfffd3508bcfff156c3400108b166a018bceff52588b0da83400103b710c74"
                     "438b41043bc174158b51088950088b41088b510489500489490889490485f689710c74208b96300100008b018b52048d9432"
                     "3001000052ff50045f5e5bc3ff15903400105f5e5bc3"),
        # GetHoldMagic answers (300, 300), and the cookie's (315, 308).
        (0x10001600, "8b442404b92c0100008bd18908895004c20400"),
        (0x10001e90, "8b442404b93b010000ba340100008908895004c20400"),
        # InitToyExtraCode, for a new jar only: type 53, adjective 6 at 9 and the size, 8, at 100, then each its lowest
        # value plus (rand() >> 2) % 11, but the friction's % 5: adjective 9 from 55, the friction, 10, from 28, 11
        # from 90, 19 from 15 and the bounce, 26, from 5.
        (0x10001b10, "8a4424045684c08bf10f84c20000008b0653576a356a02ff903c0200008b166a096a068bceff923c0200008b066a646a088b"
                     "ceff903c0200008b3de43400108b1effd7c1f80299b90b000000f7f98bce83c237526a09ff933c0200008b1effd7c1f80299"
                     "b905000000f7f98bce83c21c526a0aff933c0200008b1effd7c1f80299b90b000000f7f983c25a52518bceff933c0200008b"
                     "1effd7c1f80299b90b000000f7f98bce83c20f526a13ff933c0200008b1effd7c1f80299b90b000000f7f98bce83c205526a"
                     "1aff933c0200005f5b5ec20800"),
        # PlayFoleySound: for types 1 and 4 PlaySurfaceContactSound (slot +0x388) and slot (rand() >> 2) % 8 of its
        # own list, for type 0 slot 8 plus (rand() >> 2) % 4, and the others to AlpoSprite::PlayFoleySound.
        (0x10001bf0, "83ec28568bf18b4c2430578bc183e800745d48741b83e80374168b44243850518bceff15ac3400105f5e83c428c208008b16"
                     "8bceff92880300008b3e6a006a006a646a00ff15e4340010c1f802250700008079054883c8f840508d44241c508bceff9780"
                     "0300005f5e83c428c208008b3e6a006a006a646a00ff15e4340010c1f802250300008079054883c8fc4083c0088d4c242c50"
                     "518bceff97800300005f5e83c428c20800"),
    ),
}

# The Rubber Ducky's module, by virtual address at its image base 0x10000000 (babyz/toys.md#the-rubber-ducky).
DUCKY_CODE = (
    # InitToyExtraCode, for a new toy only: type 14, adjective 6 at 0 and flavor 10 (SetAdjValue, slot +0x23c), then
    # the size, adjective 8, and adjective 9 from 35 to 45, the friction, 10, from 28 to 32, 11 from 65 to 75, 19 from
    # 90 to 100, 23 from 15 to 25, 24 from 35 to 45 and the bounce, 26, from 15 to 25, each its lowest value plus
    # (rand() >> 2) % its count, and adjective 29 at 50. Every path sets field 0x3e08 to 95, field 0x3da8 to 1 and
    # byte 0x3dd3 to 1.
    (0x10001120, "8a4424045684c08bf10f84270100008b0653576a0e6a02ff903c0200008b166a006a068bceff923c0200008b066a0a6a078b"
                 "ceff903c0200008b3d782400108b1effd7c1f80299b90b000000f7f98bce83c223526a08ff933c0200008b1effd7c1f80299"
                 "b90b000000f7f98bce83c223526a09ff933c0200008b1effd7c1f80299b905000000f7f98bce83c21c526a0aff933c020000"
                 "8b1effd7c1f80299b90b000000f7f983c24152518bceff933c0200008b1effd7c1f80299b90b000000f7f98bce83c25a526a"
                 "13ff933c0200008b1effd7c1f80299b90b000000f7f983c20f526a178bceff933c0200008b1effd7c1f80299b90b000000f7"
                 "f98bce83c223526a18ff933c0200008b1effd7c1f80299b90b000000f7f98bce83c20f526a1aff933c0200008b166a326a1d"
                 "8bceff923c0200005f5bb801000000c786083e00005f0000008986a83d00008886d33d00005ec20800"),
    # PlayFoleySound plays, for every foley type, slot (rand() >> 2) % 5 of its own list at volume 100
    # (PlaySoundIndex, slot +0x380). It plays no surface contact.
    (0x10001280, "83ec1456576a008bf16a006a648b3e6a00ff1578240010c1f80299b905000000f7f98bce528d54241c52ff97800300005f5e"
                 "83c414c20800"),
    # The constructor runs Sprite_Chew's, then gives the toy the module's vtables, the main one at 0x10002590.
    (0x10001363, "ff153c2200108b8630010000c70690250010c786503b000058250010c786883d0000482500108b4804c78431300100003825"
                 "0010"),
    # GetHoldMagic answers (300, 300).
    (0x10001410, "8b442404b92c0100008bd18908895004c20400"),
)
DUCKY_SLOTS = {0x10002590: {0x2e8: 0x10001410, 0x384: 0x10001280, 0x3e8: 0x10001120}}
DUCKY_IMPORTS = {0x1000223c: "??0Sprite_Chew@@QAE@XZ", 0x10002478: "rand"}
# Sprite_Chew's main vtable differs from ToySprite's only in its destructor and in SetUsed, which pushes UsedA, a group
# the Ducky's filmstrip lacks, and plays foley type 5. Its Host part's clicks and update are ToySprite's.
CHEW_DIFFERENCES = {0x0, 0x354}
DUCKY_ADJECTIVES = {2: 14, 5: -1, 6: 0, 7: 10, 12: -1, 29: 50, 34: -1}
# The Dogz Plush's and the Catz Plush's modules, by virtual address at their image base 0x10000000
# (babyz/toys.md#the-dogz-and-catz-plush).
PLUSH_CODE = {
    "Dogz Plush": (
        # InitToyExtraCode sets field 0x3e08 to 106 on every path and, for a new toy only, type 23, adjective 6 at 9,
        # flavor 10 and the size 100 (SetAdjValue, slot +0x23c). It draws adjective 9 from 65 to 75, the friction from
        # 28 to 32, adjective 11 from 65 to 75, 19 from 90 to 100, 23 and 24 from 55 to 65 and the bounce from 25 to
        # 35, each its lowest value plus (rand() >> 2) % its count, and sets adjective 29 to 50.
        (0x10001230, "8a442404568bf184c0c786083e00006a0000000f84180100008b0655576a176a02ff903c0200008b166a096a068bceff923c"
                     "0200008b066a0a6a078bceff903c0200008b166a646a088bceff923c0200008b3db43400108b2effd7c1f80299b90b000000"
                     "f7f98bce83c241526a09ff953c0200008b2effd7c1f80299b905000000f7f98bce83c21c526a0aff953c0200008b2effd7c1"
                     "f80299b90b000000f7f983c24152518bceff953c0200008b2effd7c1f80299b90b000000f7f98bce83c25a526a13ff953c02"
                     "00008b2effd7c1f80299b90b000000f7f98bce83c237526a17ff953c0200008b2effd7c1f80299b90b000000f7f98bce83c2"
                     "37526a18ff953c0200008b2effd7c1f80299b90b000000f7f98bce83c219526a1aff953c0200008b166a326a1d8bceff923c"
                     "0200005f5d33c0"),
        # RunUpdate, after ToySprite::RunUpdate: while the quiet count, field 0x4530, is not 0, it takes one from it.
        (0x100013d6, "8b87e00900003bc6740c488987e0090000e9a2010000"),
        # Both GetDrawRect calls precede four strict edge tests. No overlap resets the count.
        (0x10001475, "8b5424108b0c9a8b01ff50388b55008bcd8bf0ff52388b088b56083bca7d338b50048b4e0c3bd17d29"
                     "8b48088b163bca7e208b500c8b46043bd07e16"),
        (0x10001531, "89b7dc090000"),
        # At type 9, the Blue Brush, the count must already be 14. The next overlap plays slot 5
        # and sends event 13. The count stays at 14 during the 45 quiet updates.
        (0x100014b1, "8b4424106a028b0c988b11ff923802000083f80974054b7865eba98b87dc09000083f80e7d0e4033f68987dc090000e9a900"
                     "0000c787e409000005000000a15c3500106a006a008987e00900008b55006a646a008d44242c6a05508bcdff92800300008b"
                     "0d703400106a008b1152556a0dff156c34001083c41033f6eb5f"),
        # PlayFoleySound: for a pickup, a slow drop or type 5, at a 20 percent chance (percentChance, slot +0x394) and
        # with the quiet count spent, it plays slot (rand() >> 2) % 6 of its own list at volume 100, sets the quiet
        # count from that slot's entry of the table at 0x10003548 and sends event 13. Every type then goes to
        # AlpoSprite::PlayFoleySound.
        (0x10001640, "83ec14538b5c241c568bf185db7c7583fb017e0583fb05756b8b066a148bceff909403000084c0745b8b863045000085c07f"
                     "5157ff15b4340010c1f80299b9060000006a00f7f96a006a646a008d44241c8bce8bfa8b165750ff92800300008b0cbd4835"
                     "00106a00898e304500008b15703400108b0250566a0dff156c34001083c4105f8b4c242451538bceff15603200105e5b83c4"
                     "14c20800"),
    ),
    "Catz Plush": (
        # The quiet count is field 0x4534.
        (0x100013d6, "8b85e40900003bc7740c488985e4090000e9a9010000"),
        # The same edge tests and reset for the Catz Plush.
        (0x1000144a, "8b4424108b0cb08b11ff52388bf88b038bcbff50388b088b57083bca7d5f8b50048b4f0c3bd17d55"
                     "8b48088b173bca7e4c8b500c8b47043bd07e42"),
        (0x10001534, "89bde0090000"),
        # Of the overlapping sprites, a toy (adjective 0 at 6) of type 9 gives slot 5 and a sprite with adjective 0 at 0
        # that answers yes to slot +0x2c, which only MouseSprite overrides, slot 0. Update 15 plays
        # that slot and sends event 13. Slot 5 gives this plush 20 quiet updates.
        (0x10001485, "8b4424106a008b0cb08b11ff923802000085c0741d83f80675288b4424106a028b0cb08b11ff923802000083f809741aeb10"
                     "8b4424108b0cb08b11ff522c84c0750f4e7868e97bffffffbe05000000eb0233f68b85e009000083f80e7d09408985e00900"
                     "00eb4289b5e80900008b04b5483500106a006a008985e40900008b136a646a008d44242c56508bcbff92800300008b0d7034"
                     "00106a008b1152536a0dff156c34001083c410"),
        (0x10001650, "83ec14538b5c241c568bf185db7c7583fb017e0583fb05756b8b066a148bceff909403000084c0745b8b863445000085c07f"
                     "5157ff15b4340010c1f80299b9060000006a00f7f96a006a646a008d44241c8bce8bfa8b165750ff92800300008b0cbd4835"
                     "00106a00898e344500008b15703400108b0250566a0dff156c34001083c4105f8b4c242451538bceff15643200105e5b83c4"
                     "14c20800"),
    ),
}
# The Catz Plush's InitToyExtraCode is the Dogz Plush's but for field 0x3e08 at 107, type 13 and adjective 6 at 8.
CATZ_DIFFERENCES = {0x1000123f: (0x6a, 0x6b), 0x1000124e: (0x17, 0x0d), 0x1000125a: (9, 8)}
PLUSH_INIT = range(0x10001230, 0x10001363)
# The main vtable's SetUsed, foley and InitToyExtraCode, and the Host part's update.
PLUSH_SLOTS = {"Dogz Plush": {0x100035dc: {0x354: 0x100015c0, 0x384: 0x10001640, 0x3e8: 0x10001230},
                              0x100035a4: {0x8: 0x10001390}},
               "Catz Plush": {0x100035dc: {0x354: 0x100015d0, 0x384: 0x10001650, 0x3e8: 0x10001230},
                              0x100035a4: {0x8: 0x10001390}}}
PLUSH_IMPORTS = {
    "Dogz Plush": {0x10003260: "?PlayFoleySound@AlpoSprite@@UAEXW4EFoleySound@@W4EFlavor@@@Z",
                   0x1000346c: "?PushEventToAllChrz@@YAXW4EventName@@PAVAlpoSprite@@11@Z",
                   0x10003470: "?g_EmptySprite@@3PAVSprite_Util@@A",
                   0x10003480: "?RunUpdate@ToySprite@@UAEXXZ", 0x100034b4: "rand"},
    "Catz Plush": {0x10003264: "?PlayFoleySound@AlpoSprite@@UAEXW4EFoleySound@@W4EFlavor@@@Z",
                   0x1000346c: "?PushEventToAllChrz@@YAXW4EventName@@PAVAlpoSprite@@11@Z",
                   0x10003470: "?g_EmptySprite@@3PAVSprite_Util@@A",
                   0x1000347c: "?RunUpdate@ToySprite@@UAEXXZ", 0x100034b4: "rand"}}
# The updates each slot of the plush's own list keeps it quiet for, its list, and its resting frame.
PLUSH_QUIET = {"Dogz Plush": (65, 20, 35, 45, 15, 45), "Catz Plush": (50, 30, 35, 35, 20, 20)}
PLUSH_SOUNDS = {"Dogz Plush": ("SOUNDS_CHEW_D1", ["dogbone1.wav", "dogbone2.wav", "dogbowl1.wav", "dogbowl2.wav",
                                                  "dogbowl3.wav", "dogbrus1.wav"]),
                "Catz Plush": ("SOUNDS_CHEW_C1", ["catmouse1.wav", "catmouse2.wav", "catbowl1.wav", "catbowl2.wav",
                                                  "catbowl3.wav", "catbrus1.wav"])}
PLUSH_FILMS = {"Dogz Plush": ("CHEW_D1", (93, 38, 157, 143)), "Catz Plush": ("CHEW_C1", (94, 58, 171, 148))}
PLUSH_GROUPS = {"GrabbedA": 1, "DroppedA": 6, "RestingA": 1, "ChewA": 9, "ChewB": 9, "ChewC": 10}
# Flavor 10's branch of AlpoSprite::PlayFoleySound: a pickup plays global slot 35 + (rand() >> 2) % 4, a slow drop and
# a contact 16 + (rand() >> 2) % 7.
CLOTH_CODE = (
    (0x64398a, "6a008b95a4fdffff83c20852ff152c846c00c1f802250300008079054883c8fc4083c023508d458850b920847c00e842f0ea"
               "ffe9d20000006a008b8da4fdffff83c10851ff152c846c00c1f80299b907000000f7f983c210528d9574ffffff52b920847c"
               "00e80bf0eaffe99b000000"),
    (0x643a62, "6a008b95a4fdffff83c20852ff152c846c00c1f80299b907000000f7f983c210528d9538ffffff52b920847c00e86befeaff"),
)
CLOTH_ROWS = {**{slot: f"fo_dropcloth0{slot - 15}.wav" for slot in range(16, 23)},
              **{slot: f"fo_pickcloth0{slot - 34}.wav" for slot in range(35, 39)}}
DUCKY_DRAWS = {8: range(35, 46), 9: range(35, 46), 10: range(28, 33), 11: range(65, 76), 19: range(90, 101),
               23: range(15, 26), 24: range(35, 46), 26: range(15, 26)}

# The Flowers' module, by virtual address at its image base 0x10000000 (babyz/toys.md#the-flowers-and-the-butterflies).
FLOWERS_CODE = (
    # The constructor runs Sprite_Bowl's, keeps rand in edi and gives the bowl the module's vtables, the main one at
    # 0x10005ba4 and the Host part's at 0x10005b6c. It sets fields 0x4528 to 100 and 0x452c to 98, the level 0x4530 to
    # 2, byte 0x4534 to 1 and field 0x4540 to 10, and draws 0xe0 + (rand() >> 2) % 0x380 into 0x453c and 0x46 +
    # (rand() >> 2) % 0x46 into 0x4558, which only the butterfly branch of the update reads.
    (0x10002c5d, "ff153c5500108b86300100008b3d78550010c706a45b0010c786503b00006c5b0010c786883d00005c5b00108b4804c78431"
                 "300100004c5b0010c7862845000064000000c7863045000002000000c7862c45000062000000c6863445000001ffd7c1f802"
                 "99b980030000c786404500000a000000f7f981c2e000000089963c450000ffd7c1f80299b9460000005ff7f98bc603d18b4c"
                 "240c899658450000"),
    # IsThisAFoodContainer answers false.
    (0x10002d10, "32c0c3"),
    # InitToyExtraCode, for a new bowl only: type 8 (adjective 2), adjective 6 at 3, flavor 12 and size 100
    # (SetAdjValue, slot +0x23c), adjective 9 from 55 to 65 and the friction from 30 to 34, each its lowest value plus
    # (rand() >> 2) % its count, then adjective 12 at 0 and 28 at 100. It sets no bounce, adjective 26.
    (0x10002d90, "8a4424045684c08bf10f84960000008b0653576a086a02ff903c0200008b166a036a068bceff923c0200008b066a0c6a078b"
                 "ceff903c0200008b166a646a088bceff923c0200008b3d785500108b1effd7c1f80299b90b000000f7f98bce83c237526a09"
                 "ff933c0200008b1effd7c1f80299b905000000f7f98bce83c21e526a0aff933c0200008b166a006a0c8bceff923c0200008b"
                 "066a646a1c8bceff903c0200005f5b5ec20800"),
    # RunUpdate of the Host part, 0x3b50 into the bowl: AlpoSprite::RunUpdate, then while something grabs the bowl
    # (slot +0x28c) that is g_CursorSprite, or field 0x3a10 is set, and its filmstrip (0x44b4) has no frame to come,
    # its count at 0x90 not above its read position at 0x98, it pushes its level's name in the table at 0x1000b144,
    # GrabbedA. Otherwise only a bowl below level 2 runs the butterfly branch.
    (0x10002e40, "6aff68d347001064a100000000506489250000000083ec40535556578bf1ff15e85400108b86b0c4ffff8d9eb0c4ffff8bcb"
                 "895c2410ff908c02000085c074718b138bcbff928c0200008b0dd45400103b01740a8b86c0feffff85c074538bbe64090000"
                 "8b47188b90900000008b88980000003bd10f8f730200008b86e00900008b2d805400108bcf8b348544b1001056ffd56685c0"
                 "0f8c520200006a00568bcfffd5508bcfff157c540010e93d02000083bee0090000020f8d30020000"),
    # Every path ends in UpdateFilmstripAndRect (slot +0x2d4).
    (0x1000312e, "8b138bcbff92d4020000"),
    # The thunks of Sprite_Bowl::SetUsed and Sprite_Bowl::Draw.
    (0x100045a8, "ff2518550010"),
    (0x100045de, "ff2538550010"),
    # The table of the six levels' grab names, each GrabbedA.
    (0x1000b144, "c0b10010" * 6),
)
FLOWERS_STRINGS = {0x1000b1c0: "GrabbedA"}
FLOWERS_SLOTS = {0x10005ba4: {0x84: 0x100045de, 0x354: 0x100045a8, 0x3e8: 0x10002d90, 0x3fc: 0x10002d10},
                 0x10005b6c: {0x8: 0x10002e40}}
FLOWERS_IMPORTS = {0x1000547c: "?PushGroup@Filmstrip@@QAEXF_N@Z", 0x10005480: "?GetCommentIndex@Filmstrip@@QBEFPBD@Z",
                   0x100054d4: "?g_CursorSprite@@3PAVCursorSprite@@A", 0x100054e8: "?RunUpdate@AlpoSprite@@UAEXXZ",
                   0x10005518: "?SetUsed@Sprite_Bowl@@UAEXPAVAlpoSprite@@@Z", 0x1000553c: "??0Sprite_Bowl@@QAE@XZ",
                   0x10005538: "?Draw@Sprite_Bowl@@UAEXPAU?$XTRect@HJ@@0PAVXDrawPort@@W4EStackDraw@@@Z",
                   0x10005578: "rand"}
# Babyz.exe, by virtual address: the routines the bowl keeps from Sprite_Bowl.
BOWL_CODE = (
    # Sprite_Bowl's constructor sets the level 0x4530 to 0, clears byte 0x4534 and field 0x4538 and draws 0x380 +
    # (rand() >> 2) % 0x70 into 0x453c, before the Flowers' constructor runs.
    (0x6963d5, "c78030450000000000008b4de8c68134450000008b55e8c7823845000000000000ff152c846c00c1f80299b970000000f7f981"
               "c2800300008b45e889903c450000"),
    # RunClicksGrabbed passes its level's name in the table at 0x7b1658 to ToySprite::RunClicksGrabbed.
    (0x696572, "558bec51894dfc8b45fc8b88304500008b148d58167b00528b4dfce83c37feff8be55dc20400"),
    # RunClicksDropped passes its level's names at 0x7b165c and 0x7b1660 to ToySprite::RunClicksDropped.
    (0x696598, "558bec51894dfc8b45fc8b88304500008b148d60167b00528b45fc8b88304500008b148d5c167b00528b4dfce8f837feff8be5"
               "5dc20800"),
    # SetUsed: when its filmstrip has no frame to come, it pushes those of its level's names at 0x7b165c and 0x7b1660
    # that the filmstrip holds (GetCommentIndex, PushGroup). Either way it plays foley type 1 (slot +0x384).
    (0x6965cf, "558bec83ec18894de88b45e88b88b44400008b51188955fc8b45fc8b4dfc8b909000000033c03b91980000000f9ec025ff00"
               "000085c00f84920000008b4de88b91304500008b04955c167b008945f48b4de88b91b44400008955f88b45f4508b4df8e83d"
               "4ae1ff0fbfc885c97c176a008b55f4528b4df8e8284ae1ff508b4df8e8434ce1ff8b45e88b88304500008b148d60167b0089"
               "55ec8b45e88b88b4440000894df08b55ec528b4df0e8f449e1ff0fbfc085c07c176a008b4dec518b4df0e8df49e1ff508b4d"
               "f0e8fa4be1ff6aff6a018b55e88b028b4de8ff90840300008be55dc20400"),
    # RemInHostExtraCode passes its level's names at 0x7b1658 and 0x7b1660 to ToySprite::RemInHostExtraCode.
    (0x696940, "558bec51894dfc8b45fc8b88304500008b148d60167b00528b45fc8b88304500008b148d58167b00528b4508508b4dfce834"
               "38feff8be55dc20c00"),
    # The table the four routines read: none of its names ends in a letter.
    (0x7b1658, "c4187b00d0187b00d8187b00e0187b00ec187b00f8187b0004197b0010197b001c197b00"),
    # Filmstrip::GetCommentIndex compares a name with _stricmp, so Grabbed does not find GrabbedA.
    (0x4ab0e6, "518b550852ff156c846c0083c40885c0"),
    # ToySprite::InitToyResources shows the filmstrip's first frame.
    (0x6792e0, "8b91b44400008995dcfdffff8b85dcfdffff66c7401e0000"),
    # Draw runs AlpoSprite::Draw for stacked layers 0 and 1, and for layer 2 looks up FrontA and RestingA to draw
    # FrontA over a bowl that shows RestingA or a later frame.
    (0x69697b, "558bec83ec2456894de08b45148945dc837ddc000f8cf0000000837ddc017e0b837ddc027422e9df0000008b4d14518b5510"
               "528b450c508b4d08518b4de0e8842ffbffe9c20000008b55e08b82b4440000668b481e66894dec6828197b008b55e08b8ab4"
               "440000e88c46e1ff668945e80fbf75ec6830197b008b45e08b88b4440000e87146e1ff0fbfc83bf17c7c0fbf55e883faff"
               "7473"),
    # Filmstrip::Reset sets the count at 0x90 and the read position at 0x98 to 0, which drops the frames to come, and
    # keeps the frame shown, field 0x1e.
    (0x4ab41f, "558bec83ec08894df88b45f88b4818894dfc8b55fcc78298000000000000008b45fcc78090000000000000008b4df88a5508"
               "88511c8be55dc20400"),
    # ToySprite::RunClicksGrabbed drops the frames to come and pushes the name it is given only when GetCommentIndex
    # finds it. ToySprite::RunClicksDropped does the same with its two names, and RemInHostExtraCode with the hand's
    # name for a toy the hand holds and the rest's name for any other.
    (0x679d19, "6a018b45ec8b88b4440000e8f616e3ff837d080074088b4d08894df8eb07c745f82ca57a008b55ec8b82b44400008945fc8b"
               "4df8518b4dfce81d13e3ff0fbfd085d27c176a008b45f8508b4dfce80813e3ff508b4dfce82315e3ff"),
    (0x679e16, "6a008b4dec8b89b4440000e8f915e3ff837d080074088b55088955f8eb07c745f838a57a008b45ec8b88b4440000894dfc8b"
               "55f8528b4dfce82012e3ff0fbfc085c07c176a008b4df8518b4dfce80b12e3ff508b4dfce82614e3ff837d0c0074088b550c"
               "8955f0eb07c745f044a57a008b45ec8b88b4440000894df48b55f0528b4df4e8d511e3ff0fbfc085c07c176a008b4df0518b"
               "4df4e8c011e3ff508b4df4e8db13e3ff"),
    (0x67a25d, "6a008b55e88b8ab4440000e8b211e3ff837d0c0074088b450c8945f4eb07c745f458a57a008b4de88b91b44400008955f88b"
               "45f4508b4df8e8d90de3ff0fbfc885c97c176a008b55f4528b4df8e8c40de3ff508b4df8e8df0fe3ff8b45e88b108b4de8ff"
               "928c0200003b05a0717c00750e8b45e88b108b4de8ff9258020000eb5b6a008b45e88b88b4440000e83111e3ff837d100074"
               "088b4d10894deceb07c745ec64a57a008b55e88b82b44400008945f08b4dec518b4df0e8580de3ff0fbfd085d27c176a008b"
               "45ec508b4df0e8430de3ff508b4df0e85e0fe3ff"),
    # AlpoSprite::RunClicks makes g_CursorSprite the grabber (slot +0x290) and then runs the grab (slot +0x250).
    (0x640641, "6a00a1a0717c00508b8d18ffffff81e9503b00008b9518ffffff8b82b0c4ffffff9090020000"),
    (0x640bab, "6a008b8d18ffffff81e9503b00008b8518ffffff8b90b0c4ffffff9250020000"),
    # Oberon::Run calls slots +0x0, +0x4 and +0x8 of the host at its field 0x10: the clicks, RunAlways and RunUpdate.
    (0x5f32a3, "8b4db88b51108955b48b45b48b108b4db4ff128b45d08945b08b4db88b51108955b08b45b08b108b4db0ff52048b45cc8945ac"
               "8b4db88b51108955ac8b45ac8b108b4dacff5208"),
)
BOWL_STRINGS = {0x7b18c4: "Grabbed", 0x7b18d0: "Dropped", 0x7b18d8: "Resting",
                **{address: "Dropped" for address in range(0x7b18e0, 0x7b1928, 12)},
                0x7b1928: "FrontA", 0x7b1930: "RestingA"}
BOWL_IMPORTS = {0x6c842c: "rand", 0x6c846c: "_stricmp"}
BOWL_EXPORTS = {"??0Sprite_Bowl@@QAE@XZ": 0x6962b8, "?RunClicksGrabbed@Sprite_Bowl@@UAEXPBD@Z": 0x696572,
                "?RunClicksDropped@Sprite_Bowl@@UAEXPBD0@Z": 0x696598,
                "?SetUsed@Sprite_Bowl@@UAEXPAVAlpoSprite@@@Z": 0x6965cf,
                "?RemInHostExtraCode@Sprite_Bowl@@UAEXAAVHost@@PBD1@Z": 0x696940,
                "?GetCommentIndex@Filmstrip@@QBEFPBD@Z": 0x4ab073, "?InitToyResources@ToySprite@@UAEXXZ": 0x6791ac,
                "?load_contained_sprites@Host@@UAEXXZ": 0x5e4ce8, "?Reset@Filmstrip@@QAEX_N@Z": 0x4ab41f,
                "?RunClicksGrabbed@ToySprite@@UAEXPBD@Z": 0x679cce, "?RunClicksDropped@ToySprite@@UAEXPBD0@Z": 0x679dc1,
                "?RemInHostExtraCode@ToySprite@@UAEXAAVHost@@PBD1@Z": 0x67a1a9,
                "?RunClicks@AlpoSprite@@UAEXXZ": 0x64029f, "?Run@Oberon@@QAEXXZ": 0x5f3287,
                "?Draw@Sprite_Bowl@@UAEXPAU?$XTRect@HJ@@0PAVXDrawPort@@W4EStackDraw@@@Z": 0x69697b}
# The bowl's filmstrip: its frames, the groups the page reads with their first frames and counts, and GrabbedA's
# rectangles.
BOWL_FRAMES = 243
BOWL_GROUPS = {"GrabbedA": (0, 12), "DroppedA": (61, 15), "RestingA": (144, 1), "UsedA": (150, 12)}
BOWL_GRABBED = [(102, 18, 158, 104), (102, 18, 160, 104), (103, 19, 161, 104), (103, 20, 162, 104),
                (103, 21, 162, 104), (102, 21, 162, 104), (100, 21, 159, 104), (98, 21, 157, 104), (97, 21, 155, 104),
                (97, 19, 154, 104), (98, 18, 155, 104), (99, 18, 156, 104)]


def short(name: str) -> str:
    return name[1:].split("@@")[0]


@unittest.skipUnless(GAME_DIR and (Path(GAME_DIR) / "Babyz.exe").is_file(),
                     "Set BABYZ_GAME_DIR to a Babyz installation with Babyz.exe.")
@patch("tools.babyz.closet.closet_names", attic_names)
class InstalledClosetToyTests(unittest.TestCase):
    def test_closet_toys_classes_slots_and_filmstrips(self):
        game = Path(GAME_DIR)
        exe = pefile.PE(str(game / "Babyz.exe"))
        base = exe.OPTIONAL_HEADER.ImageBase
        exports = {symbol.name.decode(): base + symbol.address for symbol in exe.DIRECTORY_ENTRY_EXPORT.symbols
                   if symbol.name}
        ordinals = {symbol.ordinal: symbol.name.decode() for symbol in exe.DIRECTORY_ENTRY_EXPORT.symbols
                    if symbol.name}
        found = set()
        for path in sorted((game / "Resource/Toyz").glob("*.toy")):
            try:
                records = catalogue(PeFile(path)) or ()
            except AssetError:
                continue
            if not any(closet_accepts(record, bit, clothing) for record in records
                       for bit, _, _, clothing in CLOSETS.values()):
                continue
            found.add(path.stem)
            with self.subTest(toy=path.stem):
                cls, constructors, model, film, slots, groups = CLOSET_TOYS[path.stem]
                self.assertEqual(records[0]["name"], cls)
                module = pefile.PE(str(path))
                own_base = module.OPTIONAL_HEADER.ImageBase
                imports = {item.address: item.name.decode() if item.name else
                           ordinals.get(item.ordinal, "") if entry.dll.lower() == b"babyz.exe" else ""
                           for entry in module.DIRECTORY_ENTRY_IMPORT for item in entry.imports}
                called = sorted({name[3:].partition("@@")[0] for name in imports.values()
                                 if name.startswith("??0")} - HELPERS)
                self.assertEqual(called, [constructors] if isinstance(constructors, str) else list(constructors))
                self.assertEqual(any(name.startswith("?Draw@ToySprite3D@@") for name in imports.values()), model)
                toy = PeFile(path)
                self.assertEqual(module_string(toy, 1002).upper(), film)
                symbols = coff_symbols(toy)
                tables = {symbol["name"]: symbol["rva"] for symbol in symbols}
                self.assertEqual(f"??_7{cls}@@6BXSound@@@" in tables, path.stem not in EXE_CLASSES)
                if path.stem in OTHER_CLASSES:
                    self.assertIn(f"??_7{OTHER_CLASSES[path.stem]}@@6BXSound@@@", tables)
                functions = {}
                for symbol in symbols:
                    if symbol["function"]:
                        functions.setdefault(symbol["rva"], symbol["name"])
                for suffix, table_slots in (("XSound", MAIN_SLOTS), ("Host", HOST_SLOTS)):
                    table = f"??_7{cls}@@6B{suffix}@@@"
                    for slot, role in table_slots.items():
                        expected = slots.get(role, DEFAULTS[role])
                        if table in tables:
                            target, = struct.unpack("<I", module.get_data(tables[table] + slot, 4))
                            code = module.get_data(target - own_base, 6)
                            if code[:2] == b"\xff\x25":
                                actual = short(imports[struct.unpack("<I", code[2:6])[0]])
                            else:
                                actual = f"own {short(functions[target - own_base])}"
                            self.assertEqual(actual, expected, role)
                        else:
                            # The module builds Babyz.exe's own class, so the slot holds an exported routine.
                            target, = struct.unpack("<I", exe.get_data(exports[table] - base + slot, 4))
                            self.assertIn(target, {address for name, address in exports.items()
                                                   if name.startswith(f"?{expected}@@")}, role)
                try:
                    frames = decode_legacy_filmstrip(toy.get("FLH", film), toy.get("FLM", film))["frames"]
                except AssetError:
                    frames = None
                self.assertEqual(frames and [frame["name"] for frame in frames if frame["name"]], groups)
        self.assertEqual(found, set(CLOSET_TOYS))

    def test_potted_plants_use_the_shared_grab_and_dodge_the_crawling_baby(self):
        game = Path(GAME_DIR)
        with pefile.PE(str(game / "Babyz.exe"), fast_load=True) as exe:
            # AlpoSprite starts grabable. Its getters read the plant's grab and dodge flags.
            self.assertEqual(exe.get_data(0x63f0f5 - 0x400000, 7).hex(), "c680dd3d000001")
            for address, offset in ((0x40fe40, 0x3ddd), (0x40f0f0, 0x3dd9)):
                self.assertEqual(exe.get_data(address - 0x400000 + 12, 4), struct.pack("<I", offset))
        for name, film, drops in (("Tall Green Plant", "PLANT_X1", 7), ("Yellow Flowers Plant", "PLANT_X2", 8)):
            path = game / "Resource/Toyz" / f"{name}.toy"
            with self.subTest(plant=name), pefile.PE(str(path)) as module:
                def target(slot):
                    return struct.unpack("<I", module.get_data(0x25c4 + slot, 4))[0] - 0x10000000

                imports = {i.address: short(i.name.decode()) for entry in module.DIRECTORY_ENTRY_IMPORT
                           for i in entry.imports if i.name}
                for slot, method in ((0x250, "RunClicksGrabbed@ToySprite"), (0x254, "RunClicksDropped@ToySprite"),
                                     (0x2dc, "RemInHostExtraCode@ToySprite"), (0x384, "PlayFoleySound@AlpoSprite"),
                                     (0x22c, "GetDodgeable@AlpoSprite"), (0x294, "GetGrabable@AlpoSprite")):
                    thunk = module.get_data(target(slot), 6)
                    self.assertEqual(thunk[:2], b"\xff\x25")
                    self.assertEqual(imports[struct.unpack_from("<I", thunk, 2)[0]], method)
                self.assertEqual(target(0x2e8), 0x1160)
                self.assertEqual(module.get_data(0x1160, 19).hex(), "8b442404b92c0100008bd18908895004c20400")
                # InitToyExtraCode clears the bump flags, sets dodgeable and draws friction and bounce.
                for rva, code in ((0x11bc, "889ed73d0000889ed83d0000c686d93d000001"),
                                  (0x123c, "b905000000f7f98bce83c246526a0a"),
                                  (0x12b0, "b90b000000f7f98bce83c205526a1a")):
                    self.assertEqual(module.get_data(rva, len(code) // 2).hex(), code)
                toy = PeFile(path)
                frames = decode_legacy_filmstrip(toy.get("FLH", film), toy.get("FLM", film))["frames"]
                self.assertEqual([len(filmstrip_group(frames, named_frame(frames, film, group)))
                                  for group in ("RestingA", "GrabbedA", "DroppedA")], [1, 1, drops])

    def test_train_and_plane_by_their_own_code_and_on_the_family_room_page(self):
        game = Path(GAME_DIR)
        base = 0x10000000
        for name in TRAIN_AND_PLANE:
            with self.subTest(toy=name):
                module = pefile.PE(str(game / "Resource/Toyz" / f"{name}.toy"))
                self.assertEqual(module.OPTIONAL_HEADER.ImageBase, base)
                for address, expected in TRAIN_CODE:
                    self.assertEqual(module.get_data(address - base, len(expected) // 2).hex(), expected, hex(address))
                for address, text in TRAIN_STRINGS.items():
                    self.assertEqual(module.get_data(address - base, len(text) + 1), text.encode("ascii") + b"\0")
                for table, slots in TRAIN_SLOTS.items():
                    for slot, routine in slots.items():
                        self.assertEqual(struct.unpack("<I", module.get_data(table - base + slot, 4))[0], routine,
                                         f"{table:#x}+{slot:#x}")
                imports = {item.address: item.name.decode() for entry in module.DIRECTORY_ENTRY_IMPORT
                           for item in entry.imports if item.name}
                self.assertEqual({address: imports.get(address) for address in TRAIN_IMPORTS}, TRAIN_IMPORTS)
                toy = PeFile(game / "Resource/Toyz" / f"{name}.toy")
                # Its LoadInfo flags share the Playroom closet's category, 0x1000, and not the record cabinet's,
                # 0x20000, so only the Playroom's closet takes it back.
                record, = catalogue(toy)
                self.assertEqual(record["flags"], 0x1083)
                self.assertEqual((record["flags"] & CLOSETS_BY_KEY["playroom-closet"].category,
                                  record["flags"] & CABINET_CLOSET.category), (0x1000, 0))
                film, counts, rect = TRAIN_FILMS[name]
                frames = decode_legacy_filmstrip(toy.get("FLH", film), toy.get("FLM", film))["frames"]
                self.assertEqual({group: len(filmstrip_group(frames, named_frame(frames, film, group))) for group in counts},
                                 counts)
                rest = frames[named_frame(frames, film, "RestingA")]
                self.assertEqual((rest["left"], rest["top"], rest["right"], rest["bottom"]), rect)
                # The list holds bang.wav alone, which no code of the module plays.
                own = next(r for r in toy.resources if (r.kind, r.name) == ("TXT", f"SOUNDS_{film}"))
                self.assertEqual([PureWindowsPath(row.strip()).name.lower() for row in sound_paths(toy, own)[1]],
                                 ["bang.wav"])
        # The two modules' code is the same.
        texts = []
        for name in TRAIN_AND_PLANE:
            module = pefile.PE(str(game / "Resource/Toyz" / f"{name}.toy"))
            section, = [section for section in module.sections if section.Name.rstrip(b"\0") == b".text"]
            texts.append((section.VirtualAddress, section.get_data()[:section.Misc_VirtualSize]))
        self.assertEqual(texts[0], texts[1])
        points = dict(ROOMS["Family Room"].larger)
        # The larger Family Room's page carries both at their first-fill points, with the size 100, their resting,
        # grabbed and dropped frames and flavor 8's plastic sounds.
        with TemporaryDirectory() as temp:
            page = Path(temp) / "family-room.html"
            write_room_page(game, "Family Room", page)
            html = page.read_text(encoding="utf-8")
        for name in TRAIN_AND_PLANE:
            with self.subTest(page=name):
                kind = name.lower()
                start = html.index(f'id="family-room-{kind}"')
                element = html[start:html.index("</svg>", start)]
                self.assertIn(f'data-toy-kind="{kind}" tabindex="0" role="button" aria-label="{name}" aria-pressed="false" '
                              f'data-room="Family Room" data-toy-size="100" ', element)
                toy = PeFile(game / "Resource/Toyz" / f"{name}.toy")
                film, counts, _ = TRAIN_FILMS[name]
                frames = decode_legacy_filmstrip(toy.get("FLH", film), toy.get("FLM", film))["frames"]
                dx, dy = centering_offset(frames[named_frame(frames, film, "RestingA")], points[name])
                self.assertIn(f'transform="translate({dx} {dy})"', element)
                self.assertEqual(re.findall(r'data-toy-frame="([^"]+)"', element),
                                 ["RestingA", *["GrabbedA"] * counts["GrabbedA"], *["DroppedA"] * counts["DroppedA"],
                                  *["UsedA"] * counts["UsedA"]])
        # Host::FixZOrder draws the Plane, whose rectangle ends higher, before the Train.
        self.assertLess(html.index('id="family-room-plane"'), html.index('id="family-room-train"'))
        sounds = json.loads(re.search(r'id="family-room-toy-audio">(.*?)</script>', html)[1])
        # The plant shares the Train and Plane's plastic recordings, while the clock and bear add their own.
        self.assertIn('toyScene.addEventListener("babyz-tall-green-plant-pickup",', html)
        self.assertEqual({bank: len(sounds[bank]["clips"]) for bank in sounds},
                         {"plastic": 3, "plasticPickup": 3, "cuckooClock": 5, "wood": 3, "woodPickup": 3,
                          "teddy-bear": 7})

    def test_duo_ball_by_its_own_code(self):
        game = Path(GAME_DIR)
        base = 0x10000000
        modules = {name: pefile.PE(str(game / "Resource/Toyz" / f"{name}.toy"))
                   for name in ("Rubber Duo Ball", "Rubber Star Ball")}
        duo = modules["Rubber Duo Ball"]
        self.assertEqual(duo.OPTIONAL_HEADER.ImageBase, base)
        for address, expected in DUO_CODE:
            self.assertEqual(duo.get_data(address - base, len(expected) // 2).hex(), expected, hex(address))
        for table, slots in DUO_SLOTS.items():
            for slot, routine in slots.items():
                self.assertEqual(struct.unpack("<I", duo.get_data(table - base + slot, 4))[0], routine,
                                 f"{table:#x}+{slot:#x}")
        imports = {item.address: item.name.decode() for entry in duo.DIRECTORY_ENTRY_IMPORT
                   for item in entry.imports if item.name}
        self.assertEqual({address: imports.get(address) for address in DUO_IMPORTS}, DUO_IMPORTS)
        # The Star Ball's code differs from the Duo Ball's by three literals only.
        codes = {name: module.get_data(DUO_RANGE.start - base, len(DUO_RANGE)) for name, module in modules.items()}
        self.assertEqual({address: (codes["Rubber Duo Ball"][address - DUO_RANGE.start],
                                    codes["Rubber Star Ball"][address - DUO_RANGE.start])
                          for address in DUO_RANGE
                          if codes["Rubber Duo Ball"][address - DUO_RANGE.start]
                          != codes["Rubber Star Ball"][address - DUO_RANGE.start]}, STAR_DIFFERENCES)
        toy = PeFile(game / "Resource/Toyz/Rubber Duo Ball.toy")
        # Its LoadInfo flags hold the Playroom closet's category, 0x1000.
        record, = catalogue(toy)
        self.assertEqual(record["flags"] & CLOSETS_BY_KEY["playroom-closet"].category, 0x1000)
        # Its own list holds ball.wav alone, slot 0 of foley types 1 and 4.
        own = next(r for r in toy.resources if (r.kind, r.name) == ("TXT", "SOUNDS_BALL_D1"))
        self.assertEqual([PureWindowsPath(row.strip()).name.lower() for row in sound_paths(toy, own)[1]],
                         ["ball.wav"])

    def test_beach_ball_by_its_own_code_and_on_the_back_yard_page(self):
        game = Path(GAME_DIR)
        base = 0x10000000
        beach = pefile.PE(str(game / "Resource/Toyz/Beach Ball.toy"))
        self.assertEqual(beach.OPTIONAL_HEADER.ImageBase, base)
        for address, expected in BEACH_CODE:
            self.assertEqual(beach.get_data(address - base, len(expected) // 2).hex(), expected, hex(address))
        for address, value in BEACH_CONSTANTS.items():
            self.assertEqual(struct.unpack("<d", beach.get_data(address - base, 8))[0], value, hex(address))
        def text(address):
            return beach.get_data(address - base, 32).partition(b"\0")[0].decode("ascii")
        self.assertEqual([text(pointer) for pointer in struct.unpack("<11I", beach.get_data(0x100080f0 - base, 44))],
                         BEACH_GROUPS)
        for address, expected in BEACH_STRINGS.items():
            self.assertEqual(text(address), expected, hex(address))
        for table, slots in BEACH_SLOTS.items():
            for slot, routine in slots.items():
                self.assertEqual(struct.unpack("<I", beach.get_data(table - base + slot, 4))[0], routine,
                                 f"{table:#x}+{slot:#x}")
        imports = {item.address: item.name.decode() for entry in beach.DIRECTORY_ENTRY_IMPORT
                   for item in entry.imports if item.name}
        self.assertEqual({address: imports.get(address) for address in BEACH_IMPORTS}, BEACH_IMPORTS)
        toy = PeFile(game / "Resource/Toyz/Beach Ball.toy")
        record, = catalogue(toy)
        self.assertEqual((record["id"], record["flags"]), (10001, 0x1083))
        self.assertTrue(record["flags"] & CLOSETS_BY_KEY["playroom-closet"].category)
        own = next(r for r in toy.resources if (r.kind, r.name) == ("TXT", "SOUNDS_BALL_B2"))
        self.assertEqual([PureWindowsPath(row.strip()).name.lower() for row in sound_paths(toy, own)[1]],
                         ["bbgrab1.wav", "bbgrab2.wav", "bbdrop1.wav", "bbdrop2.wav"])
        frames = decode_legacy_filmstrip(toy.get("FLH", "BALL_B2"), toy.get("FLM", "BALL_B2"))["frames"]
        self.assertEqual({group: len(filmstrip_group(frames, named_frame(frames, "BALL_B2", group)))
                          for group in BEACH_GROUP_COUNTS}, BEACH_GROUP_COUNTS)
        rest = frames[named_frame(frames, "BALL_B2", "RestingA")]
        self.assertEqual((rest["left"], rest["top"], rest["right"], rest["bottom"]), (94, 56, 163, 124))
        points = dict(ROOMS["Back Yard"].larger)
        # The larger Back Yard's page carries the Beach Ball with the size 100 and the gravity 30, its hand's groups and
        # only UsedG and UsedH of its rolling groups, before the Duo Ball, which holds every rolling group, and the
        # sandy contacts of its ground.
        with TemporaryDirectory() as temp:
            page = Path(temp) / "back-yard.html"
            write_room_page(game, "Back Yard", page)
            html = page.read_text(encoding="utf-8")
        start = html.index('id="back-yard-beach-ball"')
        element = html[start:html.index("</svg>", start)]
        self.assertIn('data-toy-kind="beach-ball" tabindex="0" role="button" aria-label="Beach Ball" '
                      'aria-pressed="false" data-room="Back Yard" data-toy-size="100" data-gravity="30" ', element)
        dx, dy = centering_offset(rest, points["Beach Ball"])
        self.assertIn(f'transform="translate({dx} {dy})"', element)
        self.assertEqual(re.findall(r'data-toy-frame="([^"]+)"', element),
                         ["RestingA", "GrabbedA", "DroppedA", *["UsedG"] * 48, *["UsedH"] * 24, *["UsedA"] * 48])
        start = html.index('id="back-yard-duo-ball"')
        element = html[start:html.index("</svg>", start)]
        self.assertIn('data-room="Back Yard" data-toy-size="39" ', element)
        rolls = {"UsedA": 30, "UsedB": 15, "UsedC": 30, "UsedD": 15, "UsedE": 30, "UsedF": 15, "UsedG": 30,
                 "UsedH": 15}
        self.assertEqual(re.findall(r'data-toy-frame="([^"]+)"', element),
                         ["RestingA", "GrabbedA", "DroppedA", *[group for group, count in rolls.items()
                                                                for _ in range(count)]])
        self.assertLess(html.index('id="back-yard-beach-ball"'), html.index('id="back-yard-duo-ball"'))
        # The page also holds the sounds of the room's Watering Can and Tulip Seeds (tests/babyz/test_installed_garden.py).
        sounds = json.loads(re.search(r'id="back-yard-toy-audio">(.*?)</script>', html)[1])
        balls = ("pickup", "duoBall", "beachBall", "ground")
        self.assertEqual(set(sounds), {*balls, "wateringCan", "tulipSeeds"})
        self.assertEqual({bank: {key: value for key, value in sounds[bank].items() if key != "clips"}
                          for bank in balls},
                         {"pickup": {"pickup": [0, 1]}, "duoBall": {"drop": [0]},
                          "beachBall": {"pickup": [0, 1], "drop": [2, 3]}, "ground": {"sandy": list(range(7))}})
        self.assertEqual({bank: len(sounds[bank]["clips"]) for bank in balls},
                         {"pickup": 2, "duoBall": 1, "beachBall": 4, "ground": 7})

    def test_sponge_by_its_own_code(self):
        game = Path(GAME_DIR)
        base = 0x10000000
        sponge = pefile.PE(str(game / "Resource/Toyz/Sponge.toy"))
        self.assertEqual(sponge.OPTIONAL_HEADER.ImageBase, base)
        for address, expected in SPONGE_CODE:
            self.assertEqual(sponge.get_data(address - base, len(expected) // 2).hex(), expected, hex(address))
        for address, expected in SPONGE_STRINGS.items():
            self.assertEqual(sponge.get_data(address - base, 32).partition(b"\0")[0].decode("ascii"), expected)
        for table, slots in SPONGE_SLOTS.items():
            for slot, routine in slots.items():
                self.assertEqual(struct.unpack("<I", sponge.get_data(table - base + slot, 4))[0], routine,
                                 f"{table:#x}+{slot:#x}")
        imports = {item.address: item.name.decode() for entry in sponge.DIRECTORY_ENTRY_IMPORT
                   for item in entry.imports if item.name}
        self.assertEqual({address: imports.get(address) for address in SPONGE_IMPORTS}, SPONGE_IMPORTS)
        toy = PeFile(game / "Resource/Toyz/Sponge.toy")
        self.assertEqual([record["flags"] for record in catalogue(toy)], [0x8003])
        own = next(r for r in toy.resources if (r.kind, r.name) == ("TXT", "SOUNDS_SPONGE_X1"))
        self.assertEqual([PureWindowsPath(row.strip()).name.lower() for row in sound_paths(toy, own)[1]],
                         [*(f"spongedrop{n}.wav" for n in range(1, 6)), *(f"spongewipe{n}.wav" for n in range(1, 7))])
        frames = decode_legacy_filmstrip(toy.get("FLH", "SPONGE_X1"), toy.get("FLM", "SPONGE_X1"))["frames"]
        self.assertEqual({group: len(filmstrip_group(frames, named_frame(frames, "SPONGE_X1", group)))
                          for group in SPONGE_GROUPS}, SPONGE_GROUPS)
        rest = frames[named_frame(frames, "SPONGE_X1", "RestingA")]
        self.assertEqual((rest["left"], rest["top"], rest["right"], rest["bottom"]), (249, 315, 304, 344))

    def test_treat_and_seed_boxes_stop_a_mismatched_drop_in_a_room(self):
        # Both GetDropTest routines use the draw point (+0x40) and the half-open band at +0x4528. Inside it
        # they return 2 for an eligible sprite with room (+0x264), otherwise 1 for an Area host and 0 elsewhere.
        with pefile.PE(str(Path(GAME_DIR) / "Babyz.exe"), fast_load=True) as exe:
            for address, flag, cast in ((0x6aa08f, "dc01", "69ae"), (0x6a970e, "d801", "eab7")):
                code = (
                    "558bec83ec24894de48d45f8508b4d088b118b4d08ff52408945f08b45e405284500008945f48b4df08b55f48b013b027c32"
                    "8b4df08b55f48b013b42087d258b4df08b55f48b41043b42047c178b4df08b55f48b41043b420c7d09c745e001000000eb07"
                    f"c745e0000000008b4de081e1ff00000085c90f84860000008b55088b028b4d08ff90{flag}000025ff00000085c0741e8b4de4"
                    "8b118b4de4ff926402000025ff00000085c07407b802000000eb538b45e48b88f0430000894dec837dec00742b8b55e48b82"
                    f"f04300008945e86a0068d0b877006848b777006a008b4de851e8{cast}000083c4148945dceb07c745dc00000000837ddc0074"
                    "07b801000000eb0233c08be55dc20400")
                self.assertEqual(exe.get_data(address - 0x400000, len(code) // 2).hex(), code, hex(address))

    def test_rag_and_treat_boxes_by_their_own_slots_and_code(self):
        game = Path(GAME_DIR)
        base = 0x10000000
        for toy, tables in UNCARRIED_SLOTS.items():
            with self.subTest(toy=toy):
                module = pefile.PE(str(game / "Resource/Toyz" / f"{toy}.toy"))
                self.assertEqual(module.OPTIONAL_HEADER.ImageBase, base)
                for table, slots in tables.items():
                    for slot, routine in slots.items():
                        self.assertEqual(struct.unpack("<I", module.get_data(table - base + slot, 4))[0], routine,
                                         f"{table:#x}+{slot:#x}")
                for address, expected in UNCARRIED_STRINGS[toy].items():
                    self.assertEqual(module.get_data(address - base, 48).partition(b"\0")[0].decode("ascii"),
                                     expected)
                for address, expected in UNCARRIED_CODE[toy]:
                    self.assertEqual(module.get_data(address - base, len(expected) // 2).hex(), expected,
                                     hex(address))
        # The Rag's imports that its update and grab call, its flags, which hold the food closet's and the medicine
        # cabinet's categories, its own list of five drops and six wipes, and its groups (babyz/toys.md#the-rag).
        rag = pefile.PE(str(game / "Resource/Toyz/Rag.toy"))
        imports = {item.address: item.name.decode() for entry in rag.DIRECTORY_ENTRY_IMPORT
                   for item in entry.imports if item.name}
        self.assertEqual({address: imports.get(address) for address in RAG_IMPORTS}, RAG_IMPORTS)
        toy = PeFile(game / "Resource/Toyz/Rag.toy")
        self.assertEqual([record["flags"] for record in catalogue(toy)], [0xC003])
        own = next(r for r in toy.resources if (r.kind, r.name) == ("TXT", "SOUNDS_RAG_X1"))
        self.assertEqual([PureWindowsPath(row.strip()).name.lower() for row in sound_paths(toy, own)[1]],
                         [*(f"ragdrop{n}.wav" for n in range(1, 6)), *(f"ragwipe{n}.wav" for n in range(1, 7))])
        frames = decode_legacy_filmstrip(toy.get("FLH", "RAG_X1"), toy.get("FLM", "RAG_X1"))["frames"]
        self.assertEqual({group: len(filmstrip_group(frames, named_frame(frames, "RAG_X1", group)))
                          for group in RAG_GROUPS}, RAG_GROUPS)
        # The Cracker Box's own list: four drops, then two pickups.
        box = PeFile(game / "Resource/Toyz/Cracker Box.toy")
        own = next(r for r in box.resources if (r.kind, r.name) == ("TXT", "SOUNDS_CRACKER_BOX_X1"))
        self.assertEqual([PureWindowsPath(row.strip()).name.lower() for row in sound_paths(box, own)[1]],
                         [*(f"ty_dropbox0{n}.wav" for n in range(1, 5)), "ty_pickbox01.wav", "ty_pickbox02.wav"])
        # The Cookie Jar's own list: eight drops, then four pickups, and its groups and its cookie's.
        jar = PeFile(game / "Resource/Toyz/Cookie Jar.toy")
        own = next(r for r in jar.resources if (r.kind, r.name) == ("TXT", "SOUNDS_COOKIE_JAR_X1"))
        self.assertEqual([PureWindowsPath(row.strip()).name.lower() for row in sound_paths(jar, own)[1]],
                         [*(f"cjardrop{n}.wav" for n in range(1, 9)), *(f"cjarpick{n}.wav" for n in range(1, 5))])
        for name, groups in (("COOKIE_JAR_X1", {"RestingA": 1, "GrabbedA": 1, "DroppedA": 10, "FloorLidOpen": 1}),
                             ("COOKIE_X1", {"RestingA": 1, "GrabbedA": 1, "DroppedA": 13})):
            frames = decode_legacy_filmstrip(jar.get("FLH", name), jar.get("FLM", name))["frames"]
            self.assertEqual({group: len(filmstrip_group(frames, named_frame(frames, name, group)))
                              for group in groups}, groups, name)

    def test_rubber_ducky_by_its_own_code_and_on_the_clothes_closet_page(self):
        game = Path(GAME_DIR)
        base = 0x10000000
        ducky = pefile.PE(str(game / "Resource/Toyz/Rubber Ducky.toy"))
        self.assertEqual(ducky.OPTIONAL_HEADER.ImageBase, base)
        for address, expected in DUCKY_CODE:
            self.assertEqual(ducky.get_data(address - base, len(expected) // 2).hex(), expected, hex(address))
        for table, slots in DUCKY_SLOTS.items():
            for slot, routine in slots.items():
                self.assertEqual(struct.unpack("<I", ducky.get_data(table - base + slot, 4))[0], routine,
                                 f"{table:#x}+{slot:#x}")
        imports = {item.address: item.name.decode() for entry in ducky.DIRECTORY_ENTRY_IMPORT
                   for item in entry.imports if item.name}
        self.assertEqual({address: imports.get(address) for address in DUCKY_IMPORTS}, DUCKY_IMPORTS)
        exe = pefile.PE(str(game / "Babyz.exe"))
        exe_base = exe.OPTIONAL_HEADER.ImageBase
        exports = {symbol.name.decode(): exe_base + symbol.address for symbol in exe.DIRECTORY_ENTRY_EXPORT.symbols
                   if symbol.name}

        def slot_of(table: str, slot: int) -> int:
            return struct.unpack("<I", exe.get_data(exports[table] - exe_base + slot, 4))[0]

        self.assertEqual({slot for slot in range(0, 0x3f0, 4) if slot_of("??_7Sprite_Chew@@6BXSound@@@", slot)
                          != slot_of("??_7ToySprite@@6BXSound@@@", slot)}, CHEW_DIFFERENCES)
        for slot in HOST_SLOTS:
            self.assertEqual(slot_of("??_7Sprite_Chew@@6BHost@@@", slot), slot_of("??_7ToySprite@@6BHost@@@", slot))
        self.assertEqual(slot_of("??_7Sprite_Chew@@6BXSound@@@", 0x354),
                         exports["?SetUsed@Sprite_Chew@@UAEXPAVAlpoSprite@@@Z"])
        toy = PeFile(game / "Resource/Toyz/Rubber Ducky.toy")
        # Its LoadInfo flags hold the medicine cabinet's category, 0x4000, and no other
        # closet's (babyz/rooms.md#the-medicine-cabinet).
        record, = catalogue(toy)
        self.assertEqual(record["flags"], 0x4083)
        # Its own list holds its five squeaks.
        own = next(r for r in toy.resources if (r.kind, r.name) == ("TXT", "SOUNDS_DUCKY_X1"))
        self.assertEqual([PureWindowsPath(row.strip()).name.lower() for row in sound_paths(toy, own)[1]],
                         [f"ducky{n}.wav" for n in range(1, 6)])
        frames = decode_legacy_filmstrip(toy.get("FLH", "DUCKY_X1"), toy.get("FLM", "DUCKY_X1"))["frames"]
        counts = {"RestingA": 1, "GrabbedA": 6, "DroppedA": 21, "Animating": 19}
        self.assertEqual({group: len(filmstrip_group(frames, named_frame(frames, "DUCKY_X1", group))) for group in counts},
                         counts)
        rest = frames[named_frame(frames, "DUCKY_X1", "RestingA")]
        self.assertEqual((rest["left"], rest["top"], rest["right"], rest["bottom"]), (269, 293, 314, 337))
        point = dict(ROOMS["Clothes Closet"].larger)["Rubber Ducky"]
        dx, dy = centering_offset(rest, point)
        # The larger Clothes Closet's page carries it at that point with the size 35, its resting, grabbed and dropped
        # frames and its own squeaks, and leaves it out of the room's image.
        with TemporaryDirectory() as temp:
            page = Path(temp) / "clothes-closet.html"
            write_room_page(game, "Clothes Closet", page)
            html = page.read_text(encoding="utf-8")
        start = html.index('id="clothes-closet-ducky"')
        element = html[start:html.index("</svg>", start)]
        self.assertIn('data-toy-kind="ducky" tabindex="0" role="button" aria-label="Rubber Ducky" aria-pressed="false" '
                      'data-room="Clothes Closet" data-toy-size="35" ', element)
        self.assertIn(f'transform="translate({dx} {dy})"', element)
        self.assertEqual(re.findall(r'data-toy-frame="([^"]+)"', element),
                         ["RestingA", *["GrabbedA"] * 6, *["DroppedA"] * 21])
        sounds = json.loads(re.search(r'id="clothes-closet-toy-audio">(.*?)</script>', html)[1])
        self.assertEqual((sounds["ducky"]["squeak"], len(sounds["ducky"]["clips"])), ([0, 1, 2, 3, 4], 5))

    def test_plushes_by_their_own_code(self):
        game = Path(GAME_DIR)
        base = 0x10000000
        modules = {name: pefile.PE(str(game / "Resource/Toyz" / f"{name}.toy")) for name in PLUSH_CODE}
        for name, module in modules.items():
            with self.subTest(toy=name):
                self.assertEqual(module.OPTIONAL_HEADER.ImageBase, base)
                for address, expected in PLUSH_CODE[name]:
                    self.assertEqual(module.get_data(address - base, len(expected) // 2).hex(), expected, hex(address))
                for table, slots in PLUSH_SLOTS[name].items():
                    for slot, routine in slots.items():
                        self.assertEqual(struct.unpack("<I", module.get_data(table - base + slot, 4))[0], routine,
                                         f"{table:#x}+{slot:#x}")
                imports = {item.address: item.name.decode() for entry in module.DIRECTORY_ENTRY_IMPORT
                           for item in entry.imports if item.name}
                self.assertEqual({address: imports.get(address) for address in PLUSH_IMPORTS[name]},
                                 PLUSH_IMPORTS[name])
                self.assertEqual(struct.unpack("<6i", module.get_data(0x10003548 - base, 24)), PLUSH_QUIET[name])
                toy = PeFile(game / "Resource/Toyz" / f"{name}.toy")
                # Its LoadInfo flags hold the Playroom closet's category, 0x1000.
                record, = catalogue(toy)
                self.assertEqual(record["flags"], 0x1083)
                listing, rows = PLUSH_SOUNDS[name]
                own = next(r for r in toy.resources if (r.kind, r.name) == ("TXT", listing))
                self.assertEqual([PureWindowsPath(row.strip()).name.lower() for row in sound_paths(toy, own)[1]], rows)
                film, rect = PLUSH_FILMS[name]
                frames = decode_legacy_filmstrip(toy.get("FLH", film), toy.get("FLM", film))["frames"]
                self.assertEqual({group: len(filmstrip_group(frames, named_frame(frames, film, group)))
                                  for group in PLUSH_GROUPS}, PLUSH_GROUPS)
                rest = frames[named_frame(frames, film, "RestingA")]
                self.assertEqual((rest["left"], rest["top"], rest["right"], rest["bottom"]), rect)
        # The two InitToyExtraCodes differ by three literals only.
        codes = {name: module.get_data(PLUSH_INIT.start - base, len(PLUSH_INIT)) for name, module in modules.items()}
        self.assertEqual({address: (codes["Dogz Plush"][address - PLUSH_INIT.start],
                                    codes["Catz Plush"][address - PLUSH_INIT.start])
                          for address in PLUSH_INIT
                          if codes["Dogz Plush"][address - PLUSH_INIT.start]
                          != codes["Catz Plush"][address - PLUSH_INIT.start]}, CATZ_DIFFERENCES)
        # Flavor 10's cloth sounds in Babyz.exe and the global list, and the 20 percent chance.
        exe = pefile.PE(str(game / "Babyz.exe"))
        exe_base = exe.OPTIONAL_HEADER.ImageBase
        for address, expected in CLOTH_CODE:
            self.assertEqual(exe.get_data(address - exe_base, len(expected) // 2).hex(), expected, hex(address))
        exports = {symbol.name.decode(): exe_base + symbol.address for symbol in exe.DIRECTORY_ENTRY_EXPORT.symbols
                   if symbol.name}
        self.assertEqual(exports["?percentChance@AlpoSprite@@UBE_NH@Z"], 0x4113d0)
        # percentChance answers whether (rand() >> 2) % 100 lies below its argument.
        self.assertEqual(exe.get_data(0x4113d0 - exe_base, 38).hex(),
                         "558bec51894dfcff152c846c00c1f80299b964000000f7f933c03b55080f9cc08be55dc20400")
        rez = PeFile(game / "Resource/BabyzRez.dll")
        listing = next(r for r in rez.resources if (r.kind, r.name) == ("TXT", "SOUNDS_GLOBAL"))
        rows = [PureWindowsPath(row.strip()).name.lower() for row in sound_paths(rez, listing)[1]]
        self.assertEqual({slot: rows[slot] for slot in CLOTH_ROWS}, CLOTH_ROWS)

    def test_flowers_bowl_by_its_own_code_and_from_the_attic_closet(self):
        game = Path(GAME_DIR)
        base = 0x10000000
        module = pefile.PE(str(game / "Resource/Toyz/Flowers.toy"))
        self.assertEqual(module.OPTIONAL_HEADER.ImageBase, base)
        for address, expected in FLOWERS_CODE:
            self.assertEqual(module.get_data(address - base, len(expected) // 2).hex(), expected, hex(address))
        for address, text in FLOWERS_STRINGS.items():
            self.assertEqual(module.get_data(address - base, len(text) + 1), text.encode("ascii") + b"\0")
        for table, slots in FLOWERS_SLOTS.items():
            for slot, routine in slots.items():
                self.assertEqual(struct.unpack("<I", module.get_data(table - base + slot, 4))[0], routine,
                                 f"{table:#x}+{slot:#x}")
        imports = {item.address: item.name.decode() for entry in module.DIRECTORY_ENTRY_IMPORT
                   for item in entry.imports if item.name}
        self.assertEqual({address: imports.get(address) for address in FLOWERS_IMPORTS}, FLOWERS_IMPORTS)
        exe = pefile.PE(str(game / "Babyz.exe"))
        exe_base = exe.OPTIONAL_HEADER.ImageBase
        for address, expected in BOWL_CODE:
            self.assertEqual(exe.get_data(address - exe_base, len(expected) // 2).hex(), expected, hex(address))
        for address, text in BOWL_STRINGS.items():
            self.assertEqual(exe.get_data(address - exe_base, len(text) + 1), text.encode("ascii") + b"\0",
                             hex(address))
        exe_imports = {item.address: item.name.decode() for entry in exe.DIRECTORY_ENTRY_IMPORT
                       for item in entry.imports if item.name}
        self.assertEqual({address: exe_imports.get(address) for address in BOWL_IMPORTS}, BOWL_IMPORTS)
        exports = {symbol.name.decode(): exe_base + symbol.address for symbol in exe.DIRECTORY_ENTRY_EXPORT.symbols
                   if symbol.name}
        self.assertEqual({name: exports.get(name) for name in BOWL_EXPORTS}, BOWL_EXPORTS)
        toy = PeFile(game / "Resource/Toyz/Flowers.toy")
        # The bowl's LoadInfo flags hold the Attic closet's category, 0x40000, and the butterfly's no closet's.
        bowl, butterfly = catalogue(toy)
        self.assertEqual((bowl["name"], bowl["id"], bowl["flags"]), ("Sprite_Bowl_F1", 10008, 0x40083))
        self.assertEqual(bowl["flags"] & CLOSETS_BY_KEY["attic-closet"].category, 0x40000)
        self.assertEqual((butterfly["name"], butterfly["id"], butterfly["flags"]), ("Sprite_BFly_X1", 10009, 1))
        # Its own list names no recording.
        own = next(r for r in toy.resources if (r.kind, r.name) == ("TXT", "SOUNDS_BOWL_F1"))
        self.assertEqual(sound_paths(toy, own)[1], [])
        # GrabbedA starts the filmstrip, and no name of the filmstrip is one of Sprite_Bowl's table or FrontA, which
        # Sprite_Bowl::Draw draws over the bowl.
        frames = decode_legacy_filmstrip(toy.get("FLH", "BOWL_F1"), toy.get("FLM", "BOWL_F1"))["frames"]
        self.assertEqual(len(frames), BOWL_FRAMES)
        self.assertEqual({group: (named_frame(frames, "BOWL_F1", group),
                                  len(filmstrip_group(frames, named_frame(frames, "BOWL_F1", group))))
                          for group in BOWL_GROUPS}, BOWL_GROUPS)
        self.assertFalse({frame["name"].lower() for frame in frames} & {"grabbed", "dropped", "resting", "fronta"})
        self.assertEqual([(frame["left"], frame["top"], frame["right"], frame["bottom"])
                          for frame in filmstrip_group(frames, 0)], BOWL_GRABBED)
        # The Attic's page carries a hidden bowl with the size 100 and GrabbedA alone, the closet's slot gives the hand
        # one, and flavor 12's wooden sounds play for it.
        with TemporaryDirectory() as temp:
            page = Path(temp) / "attic.html"
            write_room_page(game, "Attic", page)
            html = page.read_text(encoding="utf-8")
        start = html.index('id="attic-flowers"')
        element = html[start:html.index("</svg>", start)]
        self.assertIn('display="none"', html[html.rindex("<svg", 0, start):start])
        self.assertIn('data-toy-kind="flowers" tabindex="0" role="button" aria-label="Flowers" aria-pressed="false" '
                      'data-room="Attic" data-toy-size="100" ', element)
        self.assertEqual(re.findall(r'data-toy-frame="([^"]+)"', element), ["GrabbedA"] * len(BOWL_GRABBED))
        self.assertIn('data-closet-item="flowers"', html)
        self.assertIn('data-takes="flowers"', html)
        sounds = json.loads(re.search(r'id="attic-toy-audio">(.*?)</script>', html)[1])
        self.assertEqual((len(sounds["woodPickup"]["clips"]), len(sounds["wood"]["clips"])), (3, 3))
        for event, call in (("pickup", 'toySounds.woodPickup, "pickup"'), ("drop", 'toySounds.wood, "contact"'),
                            ("contact", 'toySounds.wood, "contact"')):
            self.assertIn(f'toyScene.addEventListener("babyz-flowers-{event}", () => playFoley({call}));', html)


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to rebuilt Babyz files or an installation.")
class RebuiltClosetToyTests(unittest.TestCase):
    @patch("tools.babyz.closet.closet_names", attic_names)
    def test_playroom_closet_duo_ball_and_plush_models(self):
        # These slot, filmstrip and sound checks need the toys but no baby animation bank.
        # The larger Playroom's page carries a hidden Duo Ball model without a size, with its resting, grabbed and
        # dropped frames and every rolling group, and the closet's slot gives the hand one.
        with TemporaryDirectory() as temp:
            page = Path(temp) / "playroom.html"
            write_room_page(Path(GAME_DIR), "Playroom", page, pose_view="")
            html = page.read_text(encoding="utf-8")
        start = html.index('id="playroom-duo-ball"')
        element = html[start:html.index("</svg>", start)]
        self.assertNotIn("data-toy-size", element)
        self.assertIn('display="none"', html[html.rindex("<svg", 0, start):start])
        rolls = {"UsedA": 30, "UsedB": 15, "UsedC": 30, "UsedD": 15, "UsedE": 30, "UsedF": 15, "UsedG": 30,
                 "UsedH": 15}
        self.assertEqual(re.findall(r'data-toy-frame="([^"]+)"', element),
                         ["RestingA", "GrabbedA", "DroppedA", *[group for group, count in rolls.items()
                                                                for _ in range(count)]])
        self.assertIn('data-closet-item="rubber-duo-ball"', html)
        self.assertIn('data-takes="duo-ball"', html)
        sounds = json.loads(re.search(r'id="playroom-toy-audio">(.*?)</script>', html)[1])
        self.assertEqual((sounds["duoBall"]["drop"], len(sounds["duoBall"]["clips"])), ([0], 1))
        clips = {"cloth": 7, "clothPickup": 4, "dogzPlush": 6, "catzPlush": 6}
        self.assertEqual({bank: len(sounds[bank]["clips"]) for bank in clips}, clips)
        for kind in ("dogz-plush", "catz-plush"):
            with self.subTest(page=kind):
                start = html.index(f'id="playroom-{kind}"')
                element = html[start:html.index("</svg>", start)]
                self.assertIn('display="none"', html[html.rindex("<svg", 0, start):start])
                self.assertIn('data-toy-size="100"', element[:element.index(">")])
                self.assertEqual(re.findall(r'data-toy-frame="([^"]+)"', element),
                                 ["RestingA", "GrabbedA", *["DroppedA"] * 6,
                                  *(group for group in ("ChewA", "ChewB", "ChewC") for _ in range(PLUSH_GROUPS[group]))])
                self.assertIn(f'data-takes="{kind}"', html)

    def test_stored_plants_and_closet_toys_restore_their_positions_and_physics(self):
        # Representative draws within the modules' InitToyExtraCode ranges. The size and gravity come from
        # the same stock first fill as a fresh room, including the Beach Ball's lower gravity.
        train = {6: 0, 7: 8, 9: 65, 10: 62, 19: 55, 23: 20, 24: 25, 26: 55}
        plant = {2: 41, 7: 8, 10: 72, 26: 10}
        plant_fields = {2: 41, 7: 8, 8: 100}
        plant_draws = {10: range(70, 75), 26: range(5, 16)}
        duo = {2: 2, 6: 6, 7: 9, 9: 43, 10: 1, 11: 48, 19: 57, 23: 20, 25: 93, 26: 98, 27: 21, 36: 56}
        beach = {2: 2, 6: 0, 7: 8, 9: 18, 10: 10, 19: 48, 23: 50, 25: 97, 26: 94, 27: 98, 36: 93}
        duck = {2: 14, 6: 0, 7: 10, 9: 40, 10: 31, 11: 70, 19: 95, 23: 20, 24: 41, 26: 16, 29: 50}
        rectangles = {"Rubber Ducky": (635, 597, 680, 641)}
        for room, toy, values, fixed, draws in (
                ("Family Room", "Tall Green Plant", plant, plant_fields, plant_draws),
                ("Kitchen", "Yellow Flowers Plant", plant, plant_fields, plant_draws),
                ("Family Room", "Train", train, TRAIN_ADJECTIVES, TRAIN_DRAWS),
                ("Family Room", "Plane", train, TRAIN_ADJECTIVES, TRAIN_DRAWS),
                ("Back Yard", "Rubber Duo Ball", duo, DUO_ADJECTIVES, DUO_DRAWS),
                ("Back Yard", "Beach Ball", beach, BEACH_ADJECTIVES, BEACH_DRAWS),
                ("Clothes Closet", "Rubber Ducky", duck, DUCKY_ADJECTIVES, DUCKY_DRAWS)):
            with self.subTest(room=room, toy=toy):
                data = room_records(room, adjectives={toy: values}, rectangles=rectangles)
                record, = saved_toy_placements(data, [toy], room)[toy]
                fields = struct.unpack_from("<39i", data, record.record * 736 + 0x220)
                self.assertEqual({i: fields[i] for i in fixed}, fixed)
                for number, allowed in draws.items():
                    self.assertIn(fields[number], allowed, number)
                self.assertEqual((record.size, record.friction, record.gravity, record.elasticity),
                                 tuple(fields[i] for i in (8, 10, 21, 26)))
                if toy == "Tall Green Plant":
                    self.assertEqual(record.rect, (939, 278, 939, 278))
                if toy == "Yellow Flowers Plant":
                    self.assertEqual(record.rect, (311, 45, 376, 190))
                    continue
                point = dict(ROOMS[room].larger)[toy]
                layer = toy_layer(Path(GAME_DIR), [], toy, point, 1024, 768, saved_rect=record.rect)
                left, top, right, bottom = layer["rect"]
                self.assertEqual(((left + right) // 2, (top + bottom) // 2), point)
                if toy == "Rubber Ducky":
                    self.assertEqual(record.rect, layer["rect"])
                    self.assertEqual((record.size, record.friction, record.elasticity), (35, 31, 16))
                else:
                    self.assertEqual(record.rect, point * 2)
                if toy == "Rubber Duo Ball":
                    self.assertEqual((record.size, fields[9], record.friction, record.elasticity), (39, 43, 1, 98))


if __name__ == "__main__":
    unittest.main()
