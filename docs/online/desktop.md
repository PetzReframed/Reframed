# Petz Reframed Online for Windows

Run `Petz-Reframed-Online-windows-x64.exe` from the [desktop releases](https://github.com/PetzReframed/Reframed/releases)
to open the [Petz Reframed Online lobby](https://reframed.petzonline.party/online/) in a separate window. The launcher needs
an internet connection. You can also open the lobby directly in a browser.

## Signing in

Choose Discord sign-in in the lobby and finish in the same window. On a standard Windows installation, the
[launcher](../../desktop/online/PetzOnline.cs) asks Microsoft Edge to use a separate browser profile for
`org.reframed.petzonline`. You may need to sign in even if Discord is already open in another browser.
On managed devices, [Edge policy](https://learn.microsoft.com/en-us/deployedge/microsoft-edge-policies/userdatadir)
can override the profile directory. If the launcher cannot start Edge, it opens the same address in your default browser.

The launcher exits after starting the browser. The browser and the hosted service handle the session.
The executable accepts no destination from the command line, starts no local game server and provides no
native file or command interface to the page. Petz Reframed and Oddballz Reframed keep their own installations.

## Building the executable

From the repository root on 64-bit Windows, run the [build script](../../tools/shared/build_online_desktop.ps1)
in Windows PowerShell with the .NET Framework [C# compiler](https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/compiler-options/).

```powershell
./tools/shared/build_online_desktop.ps1
```

The script writes `build/online/Petz-Reframed-Online-windows-x64.exe` and checks its launch arguments and browser fallback.
It does not open a browser. To verify sign-in, launch the executable, approve Discord access and check that the
same window returns to the signed-in lobby. Close and reopen it to check session persistence.

The [desktop release workflow](../../.github/workflows/desktop-release.yml) includes the portable executable
alongside the nine game installers. The [release publisher](../../tools/shared/publish_desktop_release.py)
checks its digest. The launcher uses the hosted lobby directly and has no offline assets or game update feed.
