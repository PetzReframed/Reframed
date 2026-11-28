# Screen saver activation failed on Windows

Choosing **File > Activate Screen Saver Now** could show WebView2 error `0x8007139F` while Petz was already running. The failure occurred when the game requested a second WebView2 controller.

The File command now presents the saver inside the open game's window. The saver uses the same local storage as the game to find the player's pictures and settings. Dismissing it restores the game window. Windows still uses the installed `.scr` file for its own screen saver and preview.

Showcase also crashed when an adopted pet entered the saver scene. The scene inherits the base room callbacks for adding and removing actors, constraining their movement, checking climbing permissions and looking up the floor material. The port now uses those callbacks for the screen saver.

Showcase could also stop when a pet selected a toy. It now checks whether the downloaded object is a toy, applies that toy's screen saver rules and attaches accepted toys to the pet's mouth.

In the packaged game, selecting the Gray Dog Food Bowl could fail after several hundred updates. Showcase now asks the module that created the object whether it is a toy. Discarding an Enchanted or Haunted Box uses the same removal routine as the original toy. If Showcase stops, its report stays open while the player copies or downloads it. Escape dismisses the saver.

Showcase starts in a regular room before switching to the full monitor. At 2560 × 1440, the Beach could read past its floor map while placing props, before the first frame appeared. Ordinary rooms now use their original startup dimensions. When a floor query falls beyond the authored map, it uses the nearest edge cell.
