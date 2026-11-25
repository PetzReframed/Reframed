# Green Carpet is described as blue

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The original Green Carpet writes the colour adjective blue, as the Blue Carpet does, although its art is green. This page gives the evidence in the original program, the port's correction and the checks that verify it.

The original Blue and Green Carpet modules have identical code. Both assign
color adjective 6 as blue 5 at `10001138..1000113e`, although `CRPT_G1` is
green. The original Green Flying Disk independently assigns green 3 at
`1000112f..10001135`. The executable's original palette decodes both carpets
and the comparator artwork; their module and sprite hashes and exact color
instructions are pinned in `tests/petz/test_native_toy_color_corrections.py`.

[`native-sprite-carpet.js`](../../../../../web/petz/native-sprite-carpet.js)
assigns green 3 only during first initialization of Green Carpet. Blue remains
5. The other descriptors, write order and two native random draws are
unchanged. Restoration preserves all 37 saved descriptors, including legacy
blue and custom values, consumes no random draws, and still reads the original
rolled-state option. Original resources and pet/breed formats are unchanged.

The canonical factory regression fails before correction with actual 5 versus
expected 3. Twenty carpet construction, behavior and checkpoint tests pass;
eight original-source checks also pass. This validates initialization and
restoration, not an autonomous color-preference learning outcome.
