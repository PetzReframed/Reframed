# A missing selected supply-case skin blocked startup

A saved `Case SkinName` can remain after its imported file is removed or is no
longer mounted. Starting the game then failed while loading the supply case,
before pets or rooms were initialized. Reinstalling the application does not
necessarily remove the saved selection.

[Case initialization](../../../../../web/petz/native-case-initialization.js)
already retried the bundled default when a skin loader returned false. The
[memory loader](../../../../../web/petz/native-memory-loading.js) instead throws
native error 14 when neither its file nor resource lookup succeeds. That throw
bypassed the fallback. This error describes a failed resource load, rather than
establishing that the computer ran out of RAM.

Startup now catches error 14 from the persisted selection, clears the handled
native error state, and loads the default skin. A failure loading the bundled
default still stops startup. Other exceptions propagate unchanged. Pet files,
imported resources and unrelated options are retained.

[Focused tests](../../../../../tests/petz/native-case-initialization.test.mjs)
reproduce the real missing-file error and verify the default's 47 cropped frames,
continued initialization, balanced temporary storage and closed file handles.
They also cover an invalid skin returning false and failures that must remain
fatal. These component checks do not establish desktop upgrade acceptance.
