# Host services

[Documentation](../../README.md) | [Engine](README.md)

Small services the original program expects from Windows and that the port supplies: the thread's last error, error-report diagnostics and audio position bookkeeping.

## Error report diagnostics

Error reports include the last time g_Case (`66ab54`) was cleared to null by a
reference unlink or assign while the Case kept its own table, that is, not by
Case destruction. The report gives the update, the scene and the clearing stack
(`web/petz/native-case-null-watch.js`, reported as `caseNull` in the runtime
context). Reference-array rows destroyed by Alpo physics, Alpo destruction,
Ballz destruction and Sprite boundary go through the shared row helper
`nativeReferenceRow` (`native-reference-link.js`), so row 0 of a published
vector is never written as a plain JS property. These are port diagnostics and
port changes, not behaviour of the original. A stop in the Snow Scene that
they were added to investigate had another cause, a local reference view used
while the global Case remained alive; see [the corrected Case selection
path](../world/case-and-door.md#case-kick-and-dog-case-action-selection).

## Win32 thread last error

Win32 keeps one last-error value per thread (`GetLastError`/`SetLastError`).
The port keeps one slot, `{value}`, that `browser-native-application.js` creates
once (or takes from a passed-in filesystem as `filesystem.lastError`) and passes
to the runtime heap, filesystem, surface, process, palette and device platforms;
read-file and directory-watch platforms write it through
`filesystem.setLastError`. Every platform's `getLastError` reads the same slot,
so the order of `Object.assign` in world assembly does not decide the value.
Only failing calls write it, except where kernel32 itself writes on success:
measured on Windows 11 (SetLastError(1234), call, GetLastError), CreateFileA
OPEN_EXISTING success and GlobalUnlock reaching zero locks set 0, while
MoveFileA, CreateDirectoryA and GlobalReAlloc success keep the previous value.
The startup `MMouse.VxD` open sets 50 (ERROR_NOT_SUPPORTED), so a later failed
MoveFileA or CopyFileA (the runaway pet's error 0x28, the Petz Profile's Return
0x11 and Copy 0x12) reads its own 2, 3 or 183 and FormatMessageA formats it.
One value is shared by all platforms. With a value kept per platform, the device platform,
assembled last, would win: a failed move would read 50 and FormatMessageA would stop the game.
Not verified on Windows 9x/XP. CRT `fopen` and `FindFirstFileA` failures do not
set the slot; no native caller reads it after them. FormatMessageA knows only
codes 2, 3, 5, 32, 112 and 183; the invalid-handle failures (WaveFile close,
shell CloseHandle) would still stop the game but need an invalid handle.

## Audio rewind and Case saved-object references

The browser DirectSound adapter implements buffer `+34` (`SetCurrentPosition`) in byte units, flooring valid positions to the format block boundary. Invalid offsets preserve the cursor and playback; a primary buffer returns the original invalid-call result. Seeking during playback replaces the source at the requested frame without emitting a false stop notification, and stale completion callbacks cannot retire the replacement. Seven adapter tests cover rewind, alignment, error preservation, looping, rate/gain retention and notification lifetime. A read-only Windows DirectSound oracle independently confirms aligned positions, out-of-range rejection and the primary-buffer error. The populated native File > Exit check passes the Family Room ambient-sound stop/rewind boundary and completes shutdown with zero audio interfaces and COM initializations.

Case `+2e0` (`4e3d20..4e3e16`) saves its two retained slots into the actual saved-object vector supplied by Area exit. It destroys the previous rows using their captured count and backing, preserves available capacity, constructs two original SpriteReferences, and reloads the destination backing and Case slot for each assignment. Native failures retain the completed prefix because the original body installs no cleanup handler. The Area default accepts the canonical Case table and preserves explicit overrides. Sixteen component tests cover shared reference rings, reserve/free ownership, callback mutations, native failure prefixes and the actual Area automatic-reference call path. Original evidence pins the complete snapshot, reserve and row-constructor bodies and the Case vtable slot. The populated-roster File > Exit regression passes this path, with independently validated durable output and a fresh native reload as recorded in the shutdown evidence below.

Goal47, `investigateSprite` (`541a40..541b33`, descriptor `5be588`), executes the original target-access gates and selects Plan96 or42. An inaccessible ordinary target completes the goal; the retry phase resets the live first goal before reloading its manager, and terminal phases retain the original signed comparisons. Status is captured before the token flag write, and targets are reloaded after virtual callbacks. Thirty-nine goal-dispatch tests and nine original-source checks pass, including the complete execution body and descriptor table. The implementation was reached through unfamiliar-target reaction during the extended main-page run; sustained execution of its selected plans remains subject to the next browser run.

The original sound pool has a separate process lifetime from its mixers. Static initializer `432df0` constructs 80 rows at `65b398`, using the original `432b20` stores, unique handle IDs and untouched byte padding. It registers `432e20`, whose `6620b4` guard precedes reverse destruction through `432ba0` and WaveFile `43c0e0`. Mixer cleanup releases DirectSound interfaces; the later CRT callback frees each row's data, format and original-input allocations. Native array unwind continues through earlier rows, preserves the failed row's prefix, and retains the original C++-specific second-exception termination boundary. Five focused lifetime tests and complete original constructor/destructor/CRT evidence pass, together with fourteen existing playback/mixer tests. This connects missing reconstructed ownership; it is not a correction to an original-game leak. The populated shutdown audit that previously retained four WaveFile ownership groups finishes with zero heap allocations.

Plan42 `investigateSprite` (`55d6f0..55de8f`) follows all35 original phase entries: approach and accessibility gates, captured shared RNG calls, docking and action requests, personality learning, event21, cursor reference replacement, movement snapshots and bounded retries. It retains the original signed completion remainder and callback-sensitive plan identity. Temporary learning references and44-byte automatic storage are retired on normal/native exits; host failures retain the reached diagnostic prefix. Pet `+68c` (`4f4270`) forwards the original gaze arguments through the live owner table. Ten focused tests include the complete phase map, real intrusive references, RNG and table captures, learning cleanup, source-target initialization order and native/host failure differences. Two source audits pin the complete plan/switch/unwind tables and all32 breed gaze imports. Plan96 `swatSprite` (`56be60..56c15f`) is also connected at its canonical descriptor, with seven focused tests and original evidence including Labrador speed and Pig state overrides. The combined plan/goal group passes56 tests and both production HTTP dependency checks; continued gameplay remains a separate browser validation.

## Bugs

- [The clock fails after 2038-01-19](bugs/original/the-clock-fails-after-2038.md) (original game): 32-bit time makes every launch and clock repaint fault after 2038-01-19.
