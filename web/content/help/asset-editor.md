# AI Asset Editor

Choose **Build for**, then click **Open File** to see the file types for that game. Open a .pet file or a Reframed JSON pet save to play with a copy of your pet.

You can open toys (.toy or .toyz), clothes (.clo) and breeds (.cat, .dog, .pig or .bunny), as well as Reframed JSON and ZIP packages for breeds, toys, clothes, palettes (including .act), voices and playscenes. Supported custom toys can play in the Test Pen without installing them. Other custom or cross-game toys, clothes and breeds open as a read-only picture preview.

For a .bmp file, select **Palettes**, **Skinz** or **Wallpapers** first if available. In other folders the editor opens it as a texture. For Reframed and Petz 5, **Open File** also accepts 800 × 600 .png Case skins.

**Save Draft** shows the exact numbered copy and its folder in **File Manager**. Your open workbench sessions are saved automatically between editor runs and MCP restarts.

## Ask the creator first

Use your own work or the built-in game assets. Get the creator's explicit permission before using anyone else's work with generative AI. This includes pets, breeds, textures and sounds. If the creator hasn't approved that use, leave the file out.

Your AI app can choose from built-in breeds. To share a custom breed, use **Open File** to open its .cat or .dog file with Reframed or Petz 5 selected. Installing a breed in File Manager alone does not share it.

Your AI app can read open drafts, save local copies in File Manager and send files and previews to its provider. Petz has no built-in AI model and does not train on your files. Results depend on the model you connect.

## Connect your AI app

1. Under **Build for**, choose Reframed, Petz 5 or Petz 4. Optionally click **Options…** beside **Build for** to set **Your Name** and the default **Creation Date** (which defaults to today) written into pets created over MCP.
2. Click **Start MCP**. Read the terms and check **I have read and agree to these terms** to continue. Choose **Cancel** to keep working without connecting.
3. To skip this notice on future starts, check **Don't show this again on this device**. Click **Start MCP** to confirm.
4. Click **Copy Config**. Paste the configuration into the MCP server settings of an AI app on this computer. If it asks for two separate values, use **Copy URL** and **Copy Token**.
5. Under **MCP Work Folder**, the editor sets up an mcp folder inside your game installation folder with an exports subfolder inside it. Use **Browse…** to pick another work folder, **Open** to view exported files, or **Reset** to return to the default folder. Connected AI apps can read input files from this work folder and save exported packages directly into exports.

Keep the token private.

## Try a first request

“Make a blue Calico with green eyes. Show me the kitten and the adult. Then try a red sweater.”

## Check the result

Choose a folder in **Folders** to see one kind of file. **All Drafts** shows every open file. The number after a filename tells you which draft it is, even if several have the same name. Click **Folders** to give the list more room.

- Choose a pet or toy under **Drafts** to play with a copy for up to five minutes. You can play with a toy on its own.
- Choose **Case Picture** to compare a toy’s icon with how it looks in the room. Choose **Run in Game** to play with it again.
- Click the pause icon beside **Test Pen** to freeze the action. Click the play icon to resume. The five-minute limit still applies.
- If a connected client locks the Test Pen for a trial, click **Unlock Pen** to play with the pet or toy again. You can also end the trial.
- Click the speaker to mute the game and recording previews. Click again to unmute. Closing the editor restores your usual sound settings.
- Choose **Rotate View** to see the pet at game size. Drag to turn or tilt it. Hold Shift to spin it.
- Click **Child** or **Adult** beside Zoom to compare life stages. **Saved Age** returns to the pet's actual age. These buttons end a live trial and open Rotate View. **Run in Game** starts the next trial at the selected age. They keep a preview animation playing and leave the draft unchanged.
- Ask your AI app to play a numbered clip from the Basic Petz Editor. It can loop the clip, slow it down or hold one frame.
- Ask your AI app to turn the head independently, aim the eyes, adjust each eyelid or apply the game's depth order and shading to a still or moving pet.
- Ask for a pet’s size in game pixels, then resize a copy by percentage or target height. Check the same pose again at **100%**. Rounding and the game’s size limits can affect the final height.
- Use **+**, **−** or the mouse wheel to zoom. Click the percentage to return to **100%**.
- Click **Background…** to pick a solid backdrop color or switch back to **Transparent** (the default). Transparent shows a checkerboard on screen and gives pictures taken over MCP a transparent background.
- **End Trial** stops play and keeps the draft.

## Try custom colors and textures

Ask your AI app to “Make a sea-green palette, use it to make a scale texture with clear gaps, and apply both to my cat at both ages.”

The Test Pen can try these effects without changing your settings. When you install a pet, the editor turns on **Enable Transparency**, **Textured Irises** or **Enable Palette Swaps** automatically when that pet uses them, and you can adjust those switches later in **File Manager → Petz**. The original games may need a patch for these effects and custom palettes.

## Name a breed and choose its picture

Editing a toy or garment for Reframed, Petz 5 or Petz 4 always creates a new standalone file with its own name and ID rather than replacing the built-in original. For Reframed and Petz 5, editing a built-in breed also creates a new standalone breed file. Ask your connected app to set a custom breed name, item name or Pick a Pet display label, or let the editor choose an unused name and ID automatically.

Ask for an Adoption Center picture from a pet draft at its saved age, as a child or as an adult. You can also supply a PNG up to 256 by 256 pixels. Check the breed draft in the Test Pen before installing it. Petz 4 breed templates can change pictures and keep their original names.

## Reopen a draft

You can ask your AI app to save the draft in File Manager. Each save makes a separate copy. It stays out of the game until you approve installation. Custom toys opened for a Test Pen preview stay preview-only.

The app can set a toy or garment’s game traits, including color, material and weight, separately from its artwork. **Save Draft** keeps these changes. They apply to new items in the Test Pen and to approved Reframed appearances. A .toy or .clo export keeps the original game traits.

When you open a breed, **Breeds** expands to show the species folders. Saving a pet keeps its breed with it under **Petz → Editor**. To keep a separate breed file, select the breed draft and choose **Save Draft**. You can also ask your connected app to save the linked breed separately.

Click **Save Draft** to keep the selected version with its linked files. In **File → File Manager**, open the matching category and then **Editor**. Open **Breeds** to choose **Catz**, **Dogz**, **Pigz** or **Bunnyz**. Each has its own **Editor** folder. Look for garments in **Clothes → Editor** and Petz 4 Playpen wallpapers in **Wallpapers → Editor**. Double-click a saved draft or an installed item to open a copy. Choose **All Drafts** to see its linked files. MCP stays off until you start it.

Use the collapsible **Sessions** list above **Drafts** to switch between saved workbench sessions, start a **New** session, **Rename** the active session or **Delete** a session and its Recycle Bin. Reopening the editor restores your last active session automatically. Opening a saved draft from File Manager starts a fresh session for that file while keeping your earlier sessions in the list. Connected AI apps can check the active session or target a session by ID, and switching sessions in the editor will not silently redirect an app's pending edits into the new session.

Select multiple drafts or Recycle Bin items with **Ctrl/Cmd+Click**, **Shift+Click**, **Ctrl+A** or **Select All** to **Save Draft**, **Discard**, **Restore**, **Delete** or **Move…** several items at once. **Move…** moves the selected drafts (including copies of any linked files they need) or selected Recycle Bin items into another saved session or a newly created session, with an option to switch to that session right away. Connected AI apps can also move drafts or Recycle Bin items between sessions over MCP. In **Drafts → Recycle Bin**, use **Restore**, **Delete** or **Empty Bin** to manage the active session’s discarded copies. If you deleted a saved draft in File Manager, restore it from **File Manager → Recycle Bin**. Each item stays in its bin for 3 days.

## Export or install

- **Export…** downloads a ZIP package of the selected draft or drafts for your chosen game and saves a copy in the exports subfolder of your **MCP Work Folder**. When a draft uses linked files, choose **Include files** to pack them together in the ZIP or **File only** to include only the selected files.
- **Install…** adds the selected drafts together with all required linked breeds, textures, palettes, clothes and voices into Reframed’s File Manager after you confirm, leaving built-in toys, clothes and breeds untouched.
- New toys and clothes appear on the shelves during play and can be managed in **File Manager → Toyz** or **Clothes**. Any earlier appearance replacements can still be undone with **Restore Original**.

The Test Pen runs Reframed. To change **Build for**, click **Stop MCP** first. Use **Copy Config** again when you reconnect.
