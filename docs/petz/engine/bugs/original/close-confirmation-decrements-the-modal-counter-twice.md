# Close confirmation can decrement the modal counter twice

[Documentation](../../../../README.md) | [Engine](../../README.md) | [Bugs](../../README.md#bugs)

The original close routine can decrement the modal counter twice when the confirmed window is not the main window, which leaves the counter at -1 and input blocked. This page gives the evidence in the original program, the port's correction and the checks that verify it.

The original Application close routine `0x405240..0x405338` increments
`shell+0x550` once before showing its Yes/No confirmation. On Yes, it decrements
the counter at `0x4052af`. If the current Area does not set bit 5 of `+0x53c`
and the supplied window no longer matches the main window, the branch at
`0x4052e6` reaches another decrement at `0x405328` before returning false.
Starting at zero leaves the counter at -1. The original input gate at
`0x403cea..0x403cf2` requires this counter to be zero, so the unmatched-window
close attempt can leave input blocked.

[Reframed's recovered close routine](../../../../../web/petz/native-application-close.js)
retains the false return and performs no quit or window destruction in that
branch, but decrements the counter only once. Other confirmation branches keep
the original order. The correction is covered by native close regressions. Offline browser checks
also exercise the main-page close control and native File > Exit through
cancellation, confirmation, Application cleanup and CRT shutdown.

[Runtime regressions](../../../../../tests/petz/native-application-close.test.mjs)
cover cancellation, successful main-window close, the Area flag branch,
unmatched windows and failure ordering.
[Original executable evidence](../../../../../tests/petz/test_native_application_close.py)
pins the complete close body, platform imports, offending branch and input
counter gate. No saved-pet or breed format changes are involved.
