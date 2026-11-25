# Closing Petz Photo leaks its camera icon bitmap

[Documentation](../../../../README.md) | [Interface](../../README.md) | [Bugs](../../README.md#bugs)

The original Petz Photo dialog loads its camera icon bitmap at every opening and never releases it when the dialog closes. This page gives the evidence in the original program, the port's correction and the checks that verify it.

Each original Petz Photo initialization loads bitmap resource `0xea` through
`43d350` and stores its owned HBITMAP at `658fcc` (`418067`). Painting only
borrows that bitmap through a temporary device context, restoring the prior
selection before deleting the context (`41a361..41a368`). The original
WM_DESTROY path (`417e75..417eef`) frees the photo DIB at `65975c` but never
releases the icon. Reopening the dialog overwrites the previous icon handle.

`web/petz/native-photo-dialog.js` releases and clears the camera icon during
WM_DESTROY, independently of whether a photo DIB exists. Repeated destruction
is harmless. Photo content, camera behavior and compatible save files are
unchanged.

The regression in `tests/petz/native-photo-dialog.test.mjs` uses actual browser
bitmap ownership through four open/close cycles, alternates present and absent
photo DIBs, rejects access to each released icon and checks repeated destruction.
It reproduces the retained 42-by-42, 24-bit bitmap before the fix: 5,376 bytes
per dialog in the browser runtime.
The camera control checks each open four photo dialogs and reach
native Close with no owned graphics or allocations on both runtimes. See the
[Case camera checks](../../../testing/petz-photo.md#case-camera-toolbar).
