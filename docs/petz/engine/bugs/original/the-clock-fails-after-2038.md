# The clock fails after 2038-01-19

[Documentation](../../../../README.md) | [Engine](../../README.md) | [Bugs](../../README.md#bugs)

The original uses 32-bit time and uses the result of `localtime` without a check, so every launch, history update and clock repaint after 2038-01-19 would fault. This page gives the evidence in the original program, the port's correction and the checks that verify it.

*Verified, and corrected in the port.* The original stores time as a signed
32-bit `time_t`. After 19 January 2038, `localtime` returns NULL and the game
dereferences it at launch, in daily history and on the clock face.

The original imports MSVCRT `_time32` (IAT `5a740c`) and `_localtime32`
(IAT `5a73a4`). After `0x7fffffff` (2038-01-19 03:14:07 UTC), `time` returns
`-1` and `localtime` returns NULL. The original dereferences those `tm` results
without a null check at launch (`479aa5`, both results), in the daily history
snapshot (`4ee789`, previous and current day) and on the clock face (`496339`).
Every launch, history update and clock repaint after that date would fault. The
port reproduced this by throwing at startup, on save and on import.

[Browser system time](../../../../../web/shared/browser-system-time.js)
now wraps later clocks modulo 2^32 into the same signed four-byte `time_t`.
`localtime` maps a stored value to the 2^32-second window nearest the current
clock, so both wrapped post-2038 values and stored pre-2038 values convert to
the correct calendar date. Native `difftime` callers receive the wrapped DWORD
difference. Ages, pregnancy due dates, elapsed-day gates, the saved-pet away
shift (`4d8150`) and daily history therefore continue across the boundary.
Application time, PET save heads, `fstat` file times and imports use the same
conversion. Values before 2038 are unchanged, so saved files keep their
four-byte layout and remain readable by the original game until 2038. The
49.7-day millisecond tick wrap is unchanged because it only affects a tab left
open that long.

[Clock regressions](../../../../../tests/petz/native-time-2038.test.mjs)
run the launch-day check, daily history, pregnancy, aging, the away shift and
saved-file times with 2040 clocks and with pregnancies conceived before the
boundary. [Executable evidence](../../../../../tests/petz/test_native_time_2038.py)
pins the 32-bit imports and the three unchecked dereferences.
