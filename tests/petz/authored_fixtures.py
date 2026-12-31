"""Required authored fixture checks for a checkout without retail game data."""
import os
from pathlib import Path
import sys
import unittest

GAME_DATA_DIRECTORIES = (
    "PETZ_GAME_DIR", "PETZ4_GAME_DIR", "PETZ3_GAME_DIR", "BABYZ_GAME_DIR",
    "ODDBALLZ_DISK_DIR", "ODDBALLZ_ESP_DIR", "ODDBALLZ_BUNDLE_DIR",
    "PETZ_ASSETS_DIR", "PETZ_APPROVED_ASSETS_DIR", "PETZ_INSTALLER_EXTRACT_DIR",
    "PETZ_BUNDLE_V1_DIR", "PETZ_BUNDLE_V2_DIR", "PETZ_TEST_PETS_DIR",
)

SELECTIONS = (
    "tests.babyz.test_nursery_inventory",
    "tests.babyz.test_nursery_props",
    "tests.babyz.test_room_inventory",
    "tests.babyz.test_adoption",
    "tests.babyz.test_adoption_transfer",
    "tests.babyz.test_save_layout",
    "tests.babyz.test_care_fields",
    "tests.babyz.test_kitchen_scene",
    "tests.babyz.test_kitchen_magnets",
    "tests.babyz.test_room_scenes",
    "tests.babyz.test_record_player",
    "tests.babyz.test_fireplace",
    "tests.babyz.test_bathtub",
    "tests.babyz.test_back_yard",
    "tests.babyz.test_closets",
    "tests.babyz.test_clothing",
    "tests.babyz.test_house_travel",
    "tests.babyz.test_house_appearance",
    "tests.babyz.test_food_reactions",
    "tests.babyz.test_nursery_crib",
    "tests.babyz.test_restored_toys",
    "tests.babyz.test_room_toys",
    "tests.babyz.test_picture_books",
    "tests.babyz.test_garden",
    "tests.babyz.test_page_modules",
    "tests.babyz.test_voice_words",
    "tests.babyz.test_baby_voice",
    "tests.babyz.test_baby_book",
    "tests.babyz.test_asset_build",
    "tests.babyz.test_rebuilt_program",
    "tests.babyz.test_sound_bank_format",
    "tests.babyz.test_doll_drawing",
    "tests.babyz.test_baby_drawing",
    "tests.babyz.test_live_models",
    "tests.babyz.test_crawl",
    "tests.babyz.test_face_layers",
    "tests.babyz.test_saved_appearance",
    "tests.oddballz.test_oddballz_ne",
    "tests.oddballz.test_oddballz_formats",
    "tests.petz.test_native_adoption_resources.AuthoredAdoptionResourcesTests",
    "tests.petz.test_native_wood_cat_brush.WoodCatBrushPortRows",
    "tests.petz.test_assets.FootSpriteTests",
    "tests.petz.test_assets.ShadingSpecTests",
    "tests.petz.test_assets.ActorTiltSpecTests",
    "tests.petz.test_assets.DepthOrderSpecTests",
    "tests.petz.test_assets.EyeSpecTests",
    "tests.petz.test_assets.AgeScaleTests",
    "tests.petz.test_assets.AgeAnatomyTests",
    "tests.petz.test_assets.ThinFatTests",
    "tests.petz.test_assets.AddedAnatomyTests",
    "tests.petz.test_assets.SizeOverrideTests",
    "tests.petz.test_assets.DefaultScaleTests",
    "tests.petz.test_assets.PeTests",
    "tests.petz.test_assets.RawFrameDataTests",
    "tests.petz.test_assets.FormatTests",
    "tests.petz.test_assets.FrameSizeTests",
    "tests.petz.test_assets.ExtensionSpecTests",
    "tests.petz.test_assets.LegExtensionSpecTests",
    "tests.petz.test_assets.HeadSpecTests",
    "tests.petz.test_assets.HeadRotationSpecTests",
    "tests.petz.test_assets.FrameCompositionSpecTests",
    "tests.petz.test_assets.EarExtensionSpecTests",
    "tests.petz.test_assets.FeetSpecTests",
    "tests.petz.test_assets.MoveSpecTests",
    "tests.petz.test_assets.ProjectionTests",
    "tests.petz.test_assets.GlueMetadataTests",
    "tests.petz.test_assets.WhiskerTests",
    "tests.petz.test_assets.PaintballTests",
    "tests.petz.test_assets.GeometryTests",
    "tests.petz.test_additional_assets",
    "tests.petz.test_assets_add.AuthoredAddToTreeTests",
    "tests.petz.test_assets_add.AuthoredImportIndexTests",
    "tests.petz.test_assets_add.ImportIntoTreeTests",
    "tests.petz.test_assets_accelerators.AcceleratorTableTests",
    "tests.petz.test_assets_animations.AnimationsTests",
    "tests.petz.test_assets_bitmaps.BitmapFiles",
    "tests.petz.test_assets_cursors.CursorFiles",
    "tests.petz.test_assets_dialogs.DialogTemplateTests",
    "tests.petz.test_assets_edit.AuthoredResourceEditTests",
    "tests.petz.test_assets_edit.ValidateTests",
    "tests.petz.test_assets_filmstrips.FilmstripFiles",
    "tests.petz.test_assets_fonts.FontPacketTests",
    "tests.petz.test_assets_fonts.TakePacketsTests",
    "tests.petz.test_assets_icons.IconFiles",
    "tests.petz.test_assets_lnz.LnzTests",
    "tests.petz.test_assets_load_info.LoadInfoTests",
    "tests.petz.test_assets_menus.MenuTemplateTests",
    "tests.petz.test_assets_palettes.PaletteFiles",
    "tests.petz.test_assets_scripts.ScriptsTests",
    "tests.petz.test_assets_sounds.SoundConversionTests",
    "tests.petz.test_assets_sounds_flac.HeaderTests",
    "tests.petz.test_assets_sounds_flac.TreeFormTests",
    "tests.petz.test_assets_source.AuthoredSourceTests",
    "tests.petz.test_assets_sprites.SpriteFiles",
    "tests.petz.test_assets_state_names.StateNameTableTests",
    "tests.petz.test_assets_strings.StringTableTests",
    "tests.petz.test_assets_surface_maps.SurfaceMapTests",
    "tests.petz.test_assets_text.TextTests",
    "tests.petz.test_assets_version.VersionInfoTests",
    "tests.petz.test_audio.AudioTests",
    "tests.petz.test_authored_breed_age.AuthoredBreedAgeTests",
    "tests.petz.test_ballz_version_conversion.AuthoredBallzVersionConversionTests",
    "tests.petz.test_browser_native_photo_case_press.PhotoCameraTests",
    "tests.petz.test_browser_native_photo_case_press.PostcardFrameTests.test_middle_choice_without_install",
    "tests.petz.test_browser_native_photo_case_press.PressUntilTests",
    "tests.petz.test_import_assets.GameFilesTests.test_authored_project_tree_serves_breed_and_named_scene_resources",
    "tests.petz.test_import_assets.GameFilesTests.test_without_the_tree_there_are_no_game_files",
    "tests.petz.test_import_assets.GameFilesTests.test_bundle_paths_stay_inside_their_root",
    "tests.petz.test_legacy_filmstrip.LegacyFilmstripTests.test_preserves_origins_metadata_padding_and_shared_frames",
    "tests.petz.test_legacy_filmstrip.LegacyFilmstripTests.test_top_down_pixels_omit_padding_and_mask_transparency",
    "tests.petz.test_legacy_filmstrip.LegacyFilmstripTests.test_rejects_truncation_dimensions_offsets_overlap_and_trailing_data",
    "tests.petz.test_legacy_filmstrip.LegacyFilmstripTests.test_authored_legacy_frames_match_independent_spr_art_including_shared_frames",
    "tests.petz.test_legacy_filmstrip_conversion.LegacyFilmstripConversionTests.test_named_groups_keep_order_bounds_and_duplicate_terminal_frames",
    "tests.petz.test_legacy_filmstrip_conversion.LegacyFilmstripConversionTests.test_runs_split_at_128_and_rows_preserving_all_opaque_palette_values",
    "tests.petz.test_legacy_filmstrip_conversion.LegacyFilmstripConversionTests.test_unrepresentable_groups_fail_instead_of_inventing_animation",
    "tests.petz.test_name_filter",
    "tests.petz.test_pig_first_admission",
    "tests.petz.test_native_application_icon_resources.AuthoredApplicationIconTests",
    "tests.petz.test_native_application_splash_resources.AuthoredApplicationSplashTests",
    "tests.petz.test_native_application_ui_resources.AuthoredApplicationUiTests",
    "tests.petz.test_native_case_motion_observer.CaseMotionObserver",
    "tests.petz.test_native_case_resources.AuthoredCaseResourcesTests",
    "tests.petz.test_native_cursor_frame.AuthoredCursorResourcesTests",
    "tests.petz.test_native_cursor_frame.CursorDecoderTests",
    "tests.petz.test_native_enchanted_box_resources.AuthoredEnchantedBoxResourcesTests",
    "tests.petz.test_native_help_resources.NativeHelpDecoderTests",
    "tests.petz.test_native_legacy_toy_resources.AuthoredLegacyToyResourceTests",
    "tests.petz.test_native_mini_game_resources.MiniGameInventoryTests",
    "tests.petz.test_native_obstacle_course_resources.ObstacleCourseInventoryTests",
    "tests.petz.test_native_lnz_resource_provider.NativeLnzResourceProviderTests",
    "tests.petz.test_native_palette_resources.PaletteBundleValidationTests",
    "tests.petz.test_native_shell_media_resources.AuthoredShellMediaTests",
    "tests.petz.test_native_sound_resources.AuthoredNativeSoundResourcesTests",
    "tests.petz.test_native_texture_resources.NativeTextureResourcesTests",
    "tests.petz.test_native_texture_resources.InstalledTextureModuleResolverTests",
    "tests.petz.test_native_startup_resources.NativeStartupResourcesTests",
    "tests.petz.test_native_state_name_resources.StateNameBundleValidationTests",
    "tests.petz.test_rehoming",
    "tests.petz.test_rehoming_name_filter",
    "tests.petz.test_server.ServerTests.test_authored_raw_frame_http_packets_round_trip_and_reject_malformed_group",
    "tests.petz.test_server.ServerTests.test_authored_compact_individual_preview_reconstructs_full_http_response",
    "tests.petz.test_server.ServerTests.test_foot_sprite_route_and_invalid_requests",
    "tests.petz.test_server.ServerTests.test_scene_background_route_selects_named_or_largest_non_icon_bitmap",
    "tests.petz.test_scp.AuthoredScpResourceTests",
    "tests.petz.test_textures.TextureDecoderTests",
    "tests.petz.test_textures.TextureLibraryTests",
    "tests.petz.test_ui_assets.UiSpriteTests",
    "tests.petz.test_ui_assets.ToolboxAccessorTests",
)


def original_asset_roots(root):
    excluded = [root / "resources", root / "build" / "resources",
                root / "local" / "test-pets", root / "local" / "bundle-v2" / "v1"]
    excluded.extend(Path(os.environ[key]).resolve() for key in GAME_DATA_DIRECTORIES
                    if os.environ.get(key))
    return excluded


def selected_fixtures(areas=None):
    if not areas:
        return SELECTIONS
    wanted = {area.strip() for area in areas.split(",") if area.strip()}
    if not wanted:
        return SELECTIONS
    return tuple(selection for selection in SELECTIONS
                 if len(selection.split(".")) >= 2 and selection.split(".")[1] in wanted)


def main():
    if not SELECTIONS:
        raise SystemExit("The required fixture inventory is empty")
    areas = os.environ.get("PETZ_TEST_AREAS", "")
    active = selected_fixtures(areas)
    if not active:
        print(f"No authored fixtures in selected areas ({areas}).")
        return 0
    excluded = original_asset_roots(Path(__file__).resolve().parents[2])
    denied = set()

    def guard(event, args):
        if event in {"open", "os.listdir", "os.scandir"} and isinstance(args[0], (str, bytes, os.PathLike)):
            path = Path(os.fsdecode(args[0])).resolve()
            if any(path.is_relative_to(directory) for directory in excluded):
                denied.add(path)
                raise PermissionError(f"Required fixture tried to access an original asset: {path}")

    # The CLI owns this process. Authored PE files generated in temporary folders are valid inputs.
    sys.addaudithook(guard)
    loader = unittest.TestLoader()
    suites = []
    for selection in active:
        suite = loader.loadTestsFromName(selection)
        if not suite.countTestCases():
            raise SystemExit(f"Empty required fixture selection: {selection}")
        suites.append(suite)
    result = unittest.TextTestRunner().run(unittest.TestSuite(suites))
    for case, reason in result.skipped:
        print(f"Required fixture skipped: {case} ({reason})")
    for case, detail in result.expectedFailures:
        print(f"Required fixture recorded an expected failure: {case}", file=sys.stderr)
        print(detail, end="", file=sys.stderr)
    for path in sorted(denied):
        print(f"Unexpected asset access: {path}", file=sys.stderr)
    return 0 if result.wasSuccessful() and not result.skipped and not result.expectedFailures and not denied else 1


if __name__ == "__main__":
    raise SystemExit(main())
