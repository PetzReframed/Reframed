# A baby with a partial word list could miss a toy's name

[Documentation](../../../README.md) · [Babyz](../../README.md)

An imported baby could remember one way to say a toy's name and still be unable to use it in a lesson. Choosing a pronunciation requires the complete set for that object. The house loaded only the saved sounds and never filled in the missing ones during play.

An accepted [goal for the object](../../voice-recognition.md#learning-an-objects-name) now adds its missing pronunciations at strength zero. The [save writer](../../../../web/babyz/care-fields.mjs) preserves the original word order, indices and sounds. Only the first matching score can change. Unknown sounds and duplicate scores stay intact.

[Generated tests](../../../../tests/babyz/babyz-storage.test.mjs) exercise an accepted and a refused goal, practice, a later visit, a ZIP backup, File Manager and a new import. They compare the bytes after the list, including a dependent, and check that Restore accepts a valid copy and rejects incomplete additions or edits to protected records.
