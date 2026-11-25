# Mr Bonez never shows the Yellow tile

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The original Mr Bonez draws colours from 0 to 4 only, so the Yellow tile (5) never lights, and a step on it loses the round. This page gives the evidence in the original program, the port's correction and the checks that verify it.

*Verified for the bytes, and corrected in the port.* There are six tiles,
but the sequence draws `(rand>>2)%5` (`58ddc0`), so Yellow (tile 5) is
never shown.

Mr Bonez's Simon game (`MG_MrBonez`, the Haunted Mansion) has six tiles:
Blue, Orange, Red, Purple, Green and Yellow, numbered 0 to 5. Its sequence
state (`58ddc0`) picks each colour with `rand`, `sar 2` and `idiv 5`
(`58ddef..58ddfa`). The redraw that keeps a colour from repeating
(`58de10..58de1b`) uses the same division. The draw only gives 0 to 4, so the
Yellow tile (5) never lights up. Stepping on it can only enter a colour that
was not shown, so the round is lost. The port fixes it.

The rest of the game handles Yellow correctly:

- `58dae0` makes six tiles, numbered 0 to 5.
- Tile Init (`5898f0`, its switch bounded by 5) gives tile 5 the
  `YellowTilestill` group and the hit rectangle [836,500,980,560].
- The colour-entry state (`58e000`) checks all six rectangles. Its sound and
  note switches (`58e358`, `58e370`, both bounded by 5) give Yellow `HM_la`
  (`0x1b`) and music note 3, `MusNoteYelAnim` at (900,525).
- The round check (`58e390`) compares the colour numbers.

`YellowTilestill` and `MusNoteYelAnim` are both in `Petz 5 Rez.dll`.

[The game](../../../../../web/petz/native-mini-game-mr-bonez.js)
now draws both colours as `(rand>>2)%6`. Each draw still makes one `rand`
call, so only the range changes: all six tiles can be shown, and stepping on
the lit Yellow tile enters Yellow. Nothing else changes: the four rounds of
1 to 4 colours, no colour twice in a row, entry, judging, prizes and
statistics.

`tests/petz/native-mini-game-mr-bonez-original.test.mjs` runs the real game,
tiles and note with the original art. For CRT seed 23 the four rounds are
`[4]`, `[5,2]`, `[5,2,4]` and `[3,2,5,0]`, the original rule with `%6`.
Yellow lights in rounds 1, 2 and 3. Each step on it enters 5, with
`HM_la` and note 3. Every round passes the check (state 5), and the game is
won with one prize. `tests/petz/test_native_mr_bonez.py` pins the original
`mov ecx, 5` / `idiv ecx` at both `58ddf5` and `58de16`, and the bound of 5
in the switches. It also checks that the port's state 1 uses `%6` twice, with
no extra `rand` call. `tests/petz/check_browser_native_mr_bonez.py` plays the game
with the real mouse in the main and worker runtimes. When Yellow is shown,
it checks that the page draws the lit Yellow tile and that each round
holding Yellow passes the check, which needs a step on Yellow;
`--require-yellow` fails a run in which Yellow is not shown.

Save layouts are unchanged. Only the shown sequences differ. They come from
the time-seeded `rand`, so they never matched the original's anyway.
