# Loading the Back Yard ant model stopped the game

[Documentation](../../../../README.md) | [World](../../README.md) | [Back Yard](../../back-yard-and-asian-temple.md#ants-port-addition)

Entering the Back Yard, or starting an update there before its ant model had
loaded, could stop the game with `Unknown native save intent`. The model loader
returned a Promise where the native task driver requires a typed platform
intent.

The [world update](../../../../../web/petz/native-world-update.js) yields room
asset waits through the existing native continuation. The
[task driver](../../../../../web/petz/browser-native-task-driver.js) passes that
continuation to the
[persistence dispatcher](../../../../../web/petz/browser-native-pet-persistence.js),
which also resolves non-save platform operations by their `kind`. A raw Promise
has no asset-intent kind, so it reached the dispatcher's unsupported-intent
error before the native update could resume.

The [ant adapter](../../../../../web/petz/native-backyard-ants.js) now returns
its own frozen `{kind:'assets', room:'Back Yard'}` intent. The scene gate does
not start a fetch. `resolveAssetWait` accepts only that exact intent object and
starts the model load when the platform resolver handles it. Repeated waits
share one pending load. A rejected load clears that pending operation so a
later wait can retry, and a copied intent cannot claim the adapter's operation.

The [application resolver](../../../../../web/petz/browser-native-application.js)
routes the adapter's owned intent to this loader and balances game-speed
freeze and thaw across success or failure. Other asset intents continue
through the existing asset store. The native driver still rejects unsupported
intents instead of accepting arbitrary Promises.

The focused
[adapter tests](../../../../../tests/petz/native-backyard-ants.test.mjs) cover
the frozen intent, strict identity, deferred fetch, shared pending load and
retry after failure. All five
[asset-wait component regressions](../../../../../tests/petz/browser-backyard-ant-asset-wait.test.mjs)
pass with the actual message platform, native task driver, save boundary,
persistence dispatcher and game-speed clock, using injected model loads.
They cover continuation ownership and resumption, failure cleanup and retry,
ordinary asset-store delegation, and rejection of copied or unknown intents.
Browser travel and deployed-build acceptance remain pending.
