"""Required Petz fixture checks for a checkout without a retail installation."""
import os
from pathlib import Path
import sys
import unittest

SELECTIONS = (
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
    "tests.petz.test_legacy_filmstrip.LegacyFilmstripTests.test_preserves_origins_metadata_padding_and_shared_frames",
    "tests.petz.test_legacy_filmstrip.LegacyFilmstripTests.test_top_down_pixels_omit_padding_and_mask_transparency",
    "tests.petz.test_legacy_filmstrip.LegacyFilmstripTests.test_rejects_truncation_dimensions_offsets_overlap_and_trailing_data",
    "tests.petz.test_legacy_filmstrip.LegacyFilmstripTests.test_authored_legacy_frames_match_independent_spr_art_including_shared_frames",
    "tests.petz.test_legacy_filmstrip_conversion.LegacyFilmstripConversionTests.test_named_groups_keep_order_bounds_and_duplicate_terminal_frames",
    "tests.petz.test_legacy_filmstrip_conversion.LegacyFilmstripConversionTests.test_runs_split_at_128_and_rows_preserving_all_opaque_palette_values",
    "tests.petz.test_legacy_filmstrip_conversion.LegacyFilmstripConversionTests.test_unrepresentable_groups_fail_instead_of_inventing_animation",
    "tests.petz.test_name_filter",
    "tests.petz.test_native_application_icon_resources.AuthoredApplicationIconTests",
    "tests.petz.test_native_application_splash_resources.AuthoredApplicationSplashTests",
    "tests.petz.test_native_application_ui_resources.AuthoredApplicationUiTests",
    "tests.petz.test_native_case_motion_observer.CaseMotionObserver",
    "tests.petz.test_native_case_resources.AuthoredCaseResourcesTests",
    "tests.petz.test_native_cursor_frame.AuthoredCursorResourcesTests",
    "tests.petz.test_native_cursor_frame.CursorDecoderTests",
    "tests.petz.test_native_enchanted_box_resources.AuthoredEnchantedBoxResourcesTests",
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
    "tests.petz.test_scp.AuthoredScpResourceTests",
    "tests.petz.test_textures.TextureDecoderTests",
    "tests.petz.test_textures.TextureLibraryTests",
    "tests.petz.test_ui_assets.UiSpriteTests",
    "tests.petz.test_ui_assets.ToolboxAccessorTests",
)


def main():
    if not SELECTIONS:
        raise SystemExit("The required fixture inventory is empty")
    root = Path(__file__).resolve().parents[2]
    excluded = [root / "resources", root / "build" / "resources"]
    excluded.extend(Path(os.environ[key]).resolve() for key in ("PETZ_GAME_DIR", "PETZ4_GAME_DIR", "PETZ3_GAME_DIR")
                    if os.environ.get(key))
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
    for selection in SELECTIONS:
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
