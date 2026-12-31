# Two copies could inherit the same introduction

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

An imported baby can remember a playmate by the identifier in a `.baby` file. When the house had two copies of that playmate, both could receive the same first impression, recent greeting and hit history. A new interaction could then save a mistaken impression to one of the copies.

The [meeting lookup](../../../../web/babyz/storage.mjs) checks the browser's individual record first. A file record applies only if one baby in the house has the matching identifier and a readable meeting list. Copies at Grandma's House still count. A private copy outside the house does not. The [storage panel](../../../../web/babyz/storage-page.mjs) shares the lookup across the playgroup and refreshes it when File Manager adds another baby or another tab changes the roster.

The [storage tests](../../../../tests/babyz/babyz-storage.test.mjs) generate two imports from one file, rename the first and keep the second at Grandma's House. They check that a meeting in this house survives ZIP recovery and stays with the right baby. Another check changes the roster in a second tab.
