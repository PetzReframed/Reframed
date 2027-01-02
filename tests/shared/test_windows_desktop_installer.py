import ctypes
from ctypes import wintypes
import os
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import patch

from tools.shared.check_desktop_installer import check_uninstall_controls, verify
from tools.shared.desktop_updates import installer_name
from tools.shared.check_windows_overlay import client_origin, fit_probe_bounds


EXPANDED_SCRIPT = """
nsDialogs::CreateControl BUTTON 0x40000000|0x10000000 0 120u 0 195u 10u "$(MUI_TEXT_FINISH_RUN)"
Pop $mui.FinishPage.Run
nsDialogs::CreateControl BUTTON 0x40000000|0x10000000 0 120u 20u 195u 10u "$(createDesktop)"
Pop $mui.FinishPage.ShowReadme
System::Call 'user32::CreateWindowEx(i r3, w "BUTTON", w "$(deleteAppData)", i 0x40000000|0x08000000, i r4)'
Section Uninstall
  StrCpy $DeleteAppDataCheckboxState 0
  IntCmp `$DeleteAppDataCheckboxState` `1` 0 skip skip
SectionEnd
"""

GENERATED_TEMPLATE = r"""
!include "installer-hooks.nsh"
!define BUNDLEID "org.reframed.petz"
!define MUI_FINISHPAGE_NOAUTOCLOSE
!define MUI_FINISHPAGE_RUN
!define MUI_FINISHPAGE_SHOWREADME
!insertmacro MUI_PAGE_FINISH
Function RunMainBinary
  nsis_tauri_utils::RunAsUser "$INSTDIR\${MAINBINARYNAME}.exe" ""
FunctionEnd
Function un.ConfirmShow
  System::Call 'user32::CreateWindowEx(i r3, w "BUTTON", w "$(deleteAppData)", i ${__NSD_CheckBox_STYLE}, i r4)'
FunctionEnd
Section Uninstall
  !ifmacrodef NSIS_HOOK_PREUNINSTALL
    !insertmacro NSIS_HOOK_PREUNINSTALL
  !endif
  ${If} $DeleteAppDataCheckboxState = 1
    RmDir /r "$LOCALAPPDATA\${BUNDLEID}"
  ${EndIf}
SectionEnd
"""


class WindowsDesktopInstallerTests(TestCase):
    def test_overlay_fixture_fits_work_area_before_measuring_menu_changes(self):
        for bounds, work, expected in [
            ((100, 100, 1140, 881), (0, 0, 1280, 680), (100, 0, 1140, 680)),
            ((100, 100, 1140, 881), (0, 0, 800, 600), (0, 0, 800, 600)),
            ((100, 100, 1140, 881), (0, 0, 1920, 1040), (100, 100, 1140, 881)),
            ((-1900, 100, -340, 1272), (-1920, 0, 0, 1040), (-1900, 0, -340, 1040)),
        ]:
            with self.subTest(bounds=bounds, work=work):
                self.assertEqual(fit_probe_bounds(bounds, work), expected)

    def test_fullscreen_origin_after_windowed_poll(self):
        # Win32 adds the current window offset to the caller's input point.
        for fullscreen in [(0, 0), (-1920, 120)]:
            with self.subTest(fullscreen=fullscreen):
                for x, y in [(8, 31), fullscreen, fullscreen]:
                    def to_screen(window, address):
                        point = ctypes.cast(address, ctypes.POINTER(wintypes.POINT)).contents
                        self.assertEqual((point.x, point.y), (0, 0))
                        point.x += x
                        point.y += y
                        return True

                    origin = client_origin(1, to_screen)
                    self.assertEqual((origin.x, origin.y), (x, y))

    def setUp(self):
        temporary = TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name).resolve()
        package = self.root / 'release/bundle/nsis/setup.exe'
        package.parent.mkdir(parents=True)
        package.write_bytes(b'package')
        self.output = self.root / 'out'

        generated = self.root / 'release/nsis/x64/installer.nsi'
        generated.parent.mkdir(parents=True)
        generated.write_text(GENERATED_TEMPLATE, encoding='utf-8')

    def test_expanded_controls_reject_visible_delete_option_and_changed_install_controls(self):
        check_uninstall_controls(EXPANDED_SCRIPT)
        for before, after in [
            ('0x08000000,', '0x10000000,'),
            ('0x08000000,', '0,'),
            ('0x10000000 0 120u 0', '0x08000000 0 120u 0'),
            ('0x10000000 0 120u 20u', '0x08000000 0 120u 20u'),
            ('  StrCpy $DeleteAppDataCheckboxState 0', ''),
        ]:
            script = EXPANDED_SCRIPT.replace(before, after)
            with self.subTest(before=before), self.assertRaises(ValueError):
                check_uninstall_controls(script)

    def test_clearing_delete_state_after_branch_is_too_late(self):
        clear = 'StrCpy $DeleteAppDataCheckboxState 0'
        script = EXPANDED_SCRIPT.replace(clear, '').replace('SectionEnd', clear + '\nSectionEnd')
        with self.assertRaisesRegex(ValueError, 'before checking'):
            check_uninstall_controls(script)

    def test_developer_profile_only_runs_the_install_and_smoke_check(self):
        def run(command, *args, timeout=180):
            if command.name == 'setup.exe':
                installed = Path(args[-1].removeprefix('/D='))
                installed.mkdir()
                (installed / 'oddballz-reframed.exe').touch()
            else:
                self.assertEqual(args, ('--smoke-test',))

        with patch.dict(os.environ, RUNNER_ENVIRONMENT='self-hosted'), patch(
            'tools.shared.check_desktop_installer.run', side_effect=run
        ) as commands:
            verify('oddballz', 'windows-x64', self.root, self.output)
        self.assertEqual(commands.call_count, 2)

    def test_release_requires_removed_executables_and_intact_player_data(self):
        for game in ('petz', 'oddballz', 'babyz', 'image-maker'):
            failures = ['executable', 'profile', 'roaming profile']
            if game != 'babyz':
                failures.extend(['install resource', 'local resource'])
            if game == 'petz':
                failures.append('screen saver')
            for failure in [*failures, None]:
                with self.subTest(game=game, failure=failure), TemporaryDirectory() as profile:
                    local = Path(profile) / 'Local'
                    roaming = Path(profile) / 'Roaming'

                    def run(command, *args, timeout=180):
                        if command.name == 'setup.exe':
                            installed = Path(args[-1].removeprefix('/D='))
                            installed.mkdir()
                            (installed / f'{game}-reframed.exe').write_bytes(b'game')
                            (installed / 'uninstall.exe').write_bytes(b'uninstaller')
                            if game == 'petz':
                                (installed / 'Petz Reframed.scr').write_bytes(b'game')
                        elif '--smoke-test' in args:
                            self.assertEqual(command.name, f'{game}-reframed.exe')
                        elif isinstance(args[0], Path) and args[0].name in ('check_windows_overlay.py', 'check_windows_saver_activation.py'):
                            self.assertEqual(game, 'petz')
                            self.assertEqual(args[1].name, 'petz-reframed.exe')
                        else:
                            self.assertEqual(command.read_bytes(), b'uninstaller')
                            self.assertEqual(args[0], '/S')
                            installed = Path(args[1].removeprefix('_?='))
                            if failure != 'executable':
                                (installed / f'{game}-reframed.exe').unlink()
                            if game == 'petz' and failure != 'screen saver':
                                (installed / 'Petz Reframed.scr').unlink()
                            app_data = local / f'org.reframed.{game}'
                            checks = [
                                ('profile', app_data / 'EBWebView/retention-check'),
                                ('roaming profile', roaming / app_data.name / 'retention-check'),
                            ]
                            if game == 'babyz':
                                self.assertFalse((installed / 'resources').exists())
                                self.assertFalse((app_data / 'resources').exists())
                            else:
                                resource = Path('resources') / game / (
                                    'Adopted Petz/retention.pet' if game == 'petz'
                                    else 'Animations/retention.json' if game == 'image-maker'
                                    else 'Eggz/retention.egg'
                                )
                                checks.extend([('install resource', installed / resource),
                                               ('local resource', app_data / resource)])
                            for case, path in checks:
                                self.assertTrue(path.is_file())
                                if failure == case:
                                    path.write_bytes(b'changed')

                    with patch.dict(os.environ, LOCALAPPDATA=str(local),
                                    APPDATA=str(roaming)), patch('tools.shared.check_desktop_installer.run', run), patch(
                        'tools.shared.check_desktop_installer.subprocess.run'
                    ) as preprocess:
                        preprocess.return_value.stdout = EXPANDED_SCRIPT
                        output = self.output / installer_name(game, 'windows-x64')
                        if failure:
                            with self.assertRaisesRegex(ValueError, 'Uninstall'):
                                verify(game, 'windows-x64', self.root, self.output, check_windows_uninstall=True)
                            self.assertFalse(output.exists())
                        else:
                            verify(game, 'windows-x64', self.root, self.output, check_windows_uninstall=True)
                            self.assertEqual(output.read_bytes(), b'package')
                        self.assertIn('-PPO', preprocess.call_args.args[0])
                        self.assertEqual(preprocess.call_args.kwargs['cwd'], self.root / 'release/nsis/x64')
                        source = preprocess.call_args.kwargs['input']
                        self.assertNotIn('nsis_tauri_utils::', source)
                        self.assertIn('!include "installer-hooks.nsh"', source)
                        self.assertLess(source.index('!insertmacro NSIS_HOOK_PREUNINSTALL'),
                                        source.index('${If} $DeleteAppDataCheckboxState'))
