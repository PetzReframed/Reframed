# File Manager could open a different first baby

Every stock house uses the same roster slot for its first baby. A [backup restore](../../storage.md#restore) in another tab could replace that baby with one of the same name. A File Manager window left open on the old list could download the replacement or bring that baby home from Grandma's House.

The [storage panel](../../../../web/babyz/storage-page.mjs) checks the first baby's saved identity before downloading or playing with a listed baby. This uses the same check as Switch Baby and Grandma's House. If the identity has changed, reload the house before choosing again.

The [storage test](../../../../tests/babyz/babyz-storage.test.mjs) generates a household, lists its first baby at home and at Grandma's House, and replaces the saved identity without changing the name. Both actions must stop without changing the selection or ending the visit.
