// Toys import the drawing functions before the storage panel has selected a baby.
// Bind the page once, after storage publishes its appearance and clothing.
import {bindLiveModels} from "./live-models.mjs";

bindLiveModels(document, document.babyzSimClock ?? globalThis);
