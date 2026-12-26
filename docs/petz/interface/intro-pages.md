# Intro pages

[Documentation](../../README.md) | [Interface](README.md)

The Intro pages are Petz 5's startup screens: the Welcome page, the gift page and How To Order. This page describes how the port fills them; the page around the game, which both games share, is described in [The page around the game and its windows](../../interface/page-and-windows.md).

A start decides whether to open them as the original does, on its First Time Run or when the species changed, and at
every start with the deployment's `PETZ_INTRO_ALWAYS` ([deployment settings](../../setup/deployment-settings.md)).
Instead of minimizing the main window before the first room exists, the port finishes initializing the main window,
starts the world timer and builds and draws the opening room (`Adoption Center` or the saved room) first, then hides
the loading splash and opens the Intro sequence inside the live, updating game (`native-application-initialization.js`,
`browser-native-application.js`, `native-application-page.js`). While the modal Welcome dialog is open, `WM_TIMER`
continues updating and drawing the room behind it and pointer clicks stay inside the dialog until **Play** closes it.
A player who ticked General Options > Skip the intro (port addition) gets none of them at a start
([Options windows](options-windows.md)), and **Help > Startup Screens** still shows them.
Neither shows the gift page: the port leaves it out of the original's page lists (port change,
`native-application-intro-sequence.js`), and How To Order is left out of Startup Screens while the pages' How to
Order button is hidden ([Help > Startup Screens](help-and-profile.md#how-to-order-and-startup-screens)).

Port addition. The caption, text lines and pictures of the Intro pages come
from one file per page in the code repository, numbered in the Startup Screens
order: `web/content/intro-page-1.md` for the Welcome page ("Welcome to Petz 5";
the Petz Reframed logo in the file as shipped), `intro-page-2.md` for "Dogz
5 and Catz 5 are Great Gifts!" (the two boxes, one picture) and
`intro-page-3.md` for "How To Order". Edit a file and reload the page. Its
front matter `title:` sets the caption, its paragraphs fill the page's text
lines in order, and an image line such as `![logo](images/my-logo.png)`
replaces the page's picture with a file from `web/content/images` (PNG, JPG,
GIF or JPEG XL), centred and
shrunk to fit when larger. A missing file, or a blank title, body or no image
line, keeps the original caption, text or picture, except the Welcome page's
text lines, which never show. No Intro page has a Help button, and Done reads
Play (`intro.play` in `web/content/ui-en.json`): the port's choices, for every
page and without a setting. The page's How to Order button can be hidden or
disabled with the `intro.how_to_order` key, and its Next button with
`intro.next`, which makes the Welcome page the only startup page. The Previous
button uses `intro.previous`. Hiding both navigation buttons keeps Play and the
remaining actions centred in the bottom row.

The Welcome page's changelog reader, its port layout (the larger page, the Help
button's place, the smaller logo) and its panel (the box, Discord, Files, Games) are
in `web/shared/browser-intro-welcome.js`, shared with
[Oddballz's Welcome page](../../oddballz/page-and-dialogs.md#the-welcome-page) and
[Babyz's Welcome window](../../babyz/travel.md#the-prepared-house-page).
`web/petz/browser-intro-pages.js` re-exports them for Petz 5. The shared code takes the dialog's control numbers (Petz 5's by default),
the changelog's address (Petz 5's by default) and, for a page-owned dialog, the
client's width.

The Welcome page is larger than its template, about 200 pixels wider and 180
taller (two constants in dialog units, `INTRO_WELCOME_EXTRA_WIDTH` and
`INTRO_WELCOME_EXTRA_HEIGHT`, exported by `web/petz/browser-intro-pages.js`), and opens centred
in the visible browser game area, excluding the cropped native caption strip. It draws its logo two thirds as large as before (one constant,
`INTRO_WELCOME_LOGO_SCALE`), centred, and the box below it takes the room: 16
pixels in from each side of the page, from just below the logo to 8 pixels above
the buttons. The box shows its file's paragraphs, if it has any, and then the
whole history combined from `web/content/changelog/`, newest first: each date as a
heading, "YYYY-MM-DD - Summary", its change lines below it, each after the mark
of its type in a column
of its own (🆕 new, 🐛 fix, ⚒️ change, ❌ removed, the marks of the
[Discord announcement](../../setup/ci.md#changelog-on-discord)), and a space before the
next. The box keeps
its place between the logo and the buttons and has the dialog's classic scroll
bar at its right edge, always shown: the wheel, the bar's arrows and thumb, the keyboard (the box
takes the focus) and touch on a phone scroll it, and a long history never grows
the dialog. A missing or invalid changelog leaves the history blank, and the
console says why. The bottom row's shown buttons are centred, evenly apart:
after Play, of the other buttons' size and style, **Files** opens File > Local
Files... over the page, and a Discord push button (the `action.discord` text)
opens the project's Discord invitation in a new tab, in either runtime; the Run overlay has no link. With the
[game chooser](../../setup/deployment-menus-and-routes.md#game-chooser) on, a **Games** button (the
`intro.games` text) follows Discord: an ordinary link that opens the chooser's
page, `/games/`, in the same tab; without that setting the page has no such
button and is exactly as described here. On a phone the page is one column:
the picture, the box at 16 pixels, as tall as the room above the buttons allows,
then the buttons as 44-pixel targets, Files and Discord (and Games) after Play. See
[deployment settings](../../setup/deployment-settings.md#intro-pages-webcontentintro-page-nmd)
for the details and
[the changelog](../../setup/deployment-settings.md#changelog-on-the-welcome-page)
for its format.

## Bugs

- [Intro centered in a stale work area](bugs/port/intro-centered-in-stale-work-area.md)
