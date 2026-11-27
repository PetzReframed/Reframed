# Screen saver activation failed on Windows

Choosing **File > Activate Screen Saver Now** could show WebView2 error `0x8007139F` while Petz was already running. The failure occurred when the game requested a second WebView2 controller.

The File command now presents the saver inside the open game's window. The saver uses the same local storage as the game to find the player's pictures and settings. Dismissing it restores the game window. Windows still uses the installed `.scr` file for its own screen saver and preview.
