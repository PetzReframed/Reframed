# Compressed Time resumes after switching late in the hour

[Documentation](../../../../README.md) | [Interface](../../README.md) | [Bugs](../../README.md#bugs)

Switching to Compressed Time during minutes 40 to 59 stores a deadline of 60 to 79 in the original, which the minute never reaches, so the day and night cycle stops. This page gives the evidence in the original program, the port's correction and the checks that verify it.

Switching to Compressed Time during minutes 40 through 59 could leave the
original day/night cycle stuck. The mode-entry branch at `4acf95..4acfa2`
stores `minute + 20` without wrapping it, producing deadlines 60 through 79.
The update at `4ad071..4ad07f` compares that value with a minute in 0 through
59, so it cannot reach the first transition. Construction already wraps
(`4acf32..4acf40`), as do later cycles (`4ad081..4ad08f`).

Reframed applies the same wrap to mode entry in `native-area-animation.js`.
Other modes, the current day/night state, RNG and update cadence are unchanged.
The original equality-based minute check remains: skipping the scheduled
minute does not trigger an immediate catch-up transition.

A regression test fails on the unwrapped deadline and passes with the wrap; the original-source test pins the
instructions quoted above. Both browser runtimes also pass
switching in General Options at 12:50 from Always Night to Compressed
Time: night remains at 13:09, changes to day at 13:10 and returns to night at
13:30. Both finish native Close with zero owners and unchanged source hashes.
This uses a disclosed controlled platform clock, not a natural twenty-minute
wait; see [the browser check](../../../testing/options-and-windows.md#compressed-time-mode-switch-across-the-hour).
