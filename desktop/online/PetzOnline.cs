using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Windows.Forms;

[assembly: AssemblyTitle("Petz Reframed Online")]
[assembly: AssemblyProduct("Petz Reframed Online")]

public static class PetzOnline
{
    const string Lobby = "https://reframed.petzonline.party/online/";
    const string ProductId = "org.reframed.petzonline";

    // The browser handles the whole Discord round trip. The launcher has no
    // callback listener, game server or scripting interface for the remote page.
    public static IEnumerable<ProcessStartInfo> LaunchOptions()
    {
        string local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        if (local.Length > 0)
        {
            string profile = Path.Combine(local, ProductId, "Edge");
            foreach (var folder in new[] { Environment.SpecialFolder.ProgramFilesX86, Environment.SpecialFolder.ProgramFiles })
            {
                string root = Environment.GetFolderPath(folder);
                if (root.Length == 0) continue;
                yield return new ProcessStartInfo {
                    FileName = Path.Combine(root, @"Microsoft\Edge\Application\msedge.exe"),
                    Arguments = "--no-first-run --user-data-dir=\"" + profile + "\" --app=" + Lobby,
                    UseShellExecute = false
                };
            }
        }
        yield return new ProcessStartInfo(Lobby) { UseShellExecute = true };
    }

    [STAThread]
    static int Main()
    {
        foreach (var option in LaunchOptions())
        {
            if (!option.UseShellExecute && !File.Exists(option.FileName)) continue;
            try
            {
                Process.Start(option);
                return 0;
            }
            catch (Win32Exception)
            {
                // A blocked or unavailable browser can still have a valid install path.
            }
        }
        MessageBox.Show("Could not open a browser. Visit " + Lobby, "Petz Reframed Online",
                        MessageBoxButtons.OK, MessageBoxIcon.Error);
        return 1;
    }
}
