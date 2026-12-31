# An interrupted cache write could stop startup

The [application loader](../../../../../web/petz/native-application-loader.js) streams large,
verified downloads into the browser cache. A cache write could fail or return before it read
the whole file. Cleanup then rejected the abandoned reader with `Symbol(cache operation ended)`.
That rejection could reach the game worker and stop startup during image reconstruction.

Once the write settles, the loader closes any abandoned reader normally. If streaming is
unsupported or the write returned early, the loader retries with a copy of the verified bytes.
If the cache is full, the game uses the downloaded bytes and skips further writes.

A write still pending at timeout or cancellation loses access to the original buffer.
A later read fails with `AbortError` so the cache cannot mistake a partial file for a complete one.

The [loader tests](../../../../../tests/petz/native-application-loader.test.mjs) check the reader,
the reconstructed bytes and the cache contents after interrupted writes. They also cover late
reads after timeout and cancellation.
