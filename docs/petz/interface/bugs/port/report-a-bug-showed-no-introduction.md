# Report a Bug... showed no introduction

[Documentation](../../../../README.md) | [Interface](../../README.md) | [Bugs](../../README.md#bugs)

Help > Report a Bug... opened without its introduction, the line that says what the report holds besides the
player's answers. This page gives the failure and its cause; the dialog is described in
[Report a Bug...](../../help-and-profile.md#report-a-bug).

Port bug, fixed: in [`browser-bug-report-dialog.js`](../../../../../web/shared/browser-bug-report-dialog.js) the
statement that adds the introduction (`bugReport.intro`) had been joined onto the end of a `//` comment, so it never
ran. It is a statement of its own again, and
[`browser-bug-report-dialog.test.mjs`](../../../../../tests/petz/browser-bug-report-dialog.test.mjs) checks that the
introduction is the dialog's first paragraph, above "What happened?".
