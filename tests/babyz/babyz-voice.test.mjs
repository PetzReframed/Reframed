// The house page's microphone button and heard words (web/babyz/voice.mjs) on a document model of the page that
// tools/babyz/house_browser.py prepares with --voice, with a stand-in capture and panel, and once with the shared
// capture itself over a stand-in server (babyz/voice-recognition.md#in-the-browser).
import assert from "node:assert/strict";
import test from "node:test";
import {createBrowserVoiceCommands} from "../../web/shared/browser-voice-capture.js";
import {createBrowserI18n} from "../../web/shared/browser-i18n.js";
import {BABYZ_VOICE_KEY} from "../../web/babyz/storage.mjs";
import {babySound, genericBabySound, speechAction, talkActions} from "../../web/babyz/speech.mjs";
import {babyzVoiceGame, bindBabyzVoice, heardWord, meterStep, voiceEngineCanRun, voiceWords}
  from "../../web/babyz/voice.mjs";

// Two concepts in the converted form: places 0 and 1 hold words numbered 0 and 3, as a dropped entry would leave
// them, and place 2 the word numbered 4.
const WORDS = {syllables: ["ba", "ma"], concepts: [
  {concept: 31, name: "userName", entries: [{talk: [[0, [1, 1]]], words: [[0, "mama"], [3, "mommy"]]}]},
  {concept: 88, name: "ball", entries: [{talk: [[1, [0]]], words: [[4, "ball"]]}]}]};
const settle = () => new Promise(resolve => setTimeout(resolve, 0));

function node(extra = {}) {
  const target = new EventTarget();
  target.hidden = true;
  target.attributes = new Map();
  target.setAttribute = (name, value) => target.attributes.set(name, String(value));
  target.textContent = "";
  return Object.assign(target, extra);
}

const SERVED = {location: {protocol: "https:"}, isSecureContext: true, Worker: class {}, AudioWorkletNode: class {},
  navigator: {mediaDevices: {getUserMedia() {}}}};

// The page's parts: the bar with the button, its two frames and the meter's eight, the voice line and the words.
function page({words = WORDS} = {}) {
  const lit = node({dataset: {micState: "lit"}}), held = node({dataset: {micState: "pressed"}});
  const meter = Array.from({length: 8}, (_, index) => node({dataset: {micLevel: String(index + 1)}}));
  const bar = node({
    querySelector: selector => ({'img[data-mic-state="lit"]': lit, 'img[data-mic-state="pressed"]': held})[selector],
    querySelectorAll: selector => (assert.equal(selector, "img[data-mic-level]"), meter),
  });
  const button = node({parentElement: bar}), line = node(), options = node(), heard = node();
  const scene = node({dataset: {}, querySelector: () => null});
  const ids = {"babyz-voice-words": node({textContent: JSON.stringify(words)}), "babyz-mic-button": button,
    "babyz-voice": line, "babyz-voice-options": options, "babyz-voice-heard": heard};
  const say = node(), yes = node(), no = node(), shh = node();
  Object.assign(ids, {"babyz-say": say, "babyz-say-yes": yes, "babyz-say-no": no, "babyz-say-shh": shh});
  const events = [];
  const visible = "section.house-room:not([hidden]) .scene";
  const doc = node({body: node(), getElementById: id => ids[id] ?? null,
                    querySelector: selector => (assert.equal(selector, visible), scene)});
  for (const type of ["babyz-voice-word", "babyz-house-bar-press"]) {
    doc.addEventListener(type, event => events.push([type, event.detail ?? null]));
  }
  const shown = () => ({lit: !lit.hidden, pressed: !held.hidden,
                        step: meter.findIndex(image => !image.hidden) + 1});
  return {doc, button, line, options, heard, scene, events, shown, say, yes, no, shh};
}

// A stand-in for the shared capture: it records the options and calls, and its state follows them.
function fakeShared({enable = {enabled: true, engine: "ready"}, micOn = {mic: "on"}} = {}) {
  const calls = [], listeners = new Set();
  let state = {enabled: false, engine: "unknown", mic: "off", level: 0};
  const set = values => {
    state = {...state, ...values};
    for (const listener of listeners) listener(state);
    return state;
  };
  const voice = {
    snapshot: () => state,
    enable: async () => (calls.push("enable"), set(enable)),
    micOn: async () => (calls.push("micOn"), set(micOn)),
    micOff: () => (calls.push("micOff"), set({mic: "off", level: 0})),
    subscribe: listener => listeners.add(listener),
  };
  const shared = {
    createBrowserVoiceCommands: options => (calls.push(["commands", options]), voice),
    createBrowserVoicePanel: options => (calls.push(["panel", options.container]),
                                         {open: () => calls.push("open")}),
    createBrowserI18n,
  };
  return {shared, calls, set, voice};
}

const press = (button, extra = {}) => button.dispatchEvent(Object.assign(new Event("pointerdown"),
  {isPrimary: true, button: 0, pointerId: 1, ...extra}));
const release = doc => doc.dispatchEvent(Object.assign(new Event("pointerup"), {pointerId: 1}));

test("the meter's step is the level times 8 over 10, rounded half up, as RealMicLevelCB gives it", () => {
  assert.deepEqual(Array.from({length: 11}, (_, level) => meterStep(level)), [0, 1, 2, 2, 3, 4, 5, 6, 6, 7, 8]);
  assert.deepEqual([meterStep(-1), meterStep(12)], [0, 8]);
});

test("a heard word is the last of the recognition, and its concept is the one of the word at its place", () => {
  const words = voiceWords(WORDS);
  assert.deepEqual(words, [{id: 0, text: "mama", concept: 31, name: "userName"},
    {id: 1, text: "mommy", concept: 31, name: "userName"}, {id: 2, text: "ball", concept: 88, name: "ball"}]);
  // Place 2's word is numbered 4: the port answers by the place, the word's own concept.
  assert.equal(heardWord(words, [0, 2]).name, "ball");
  assert.equal(heardWord(words, []), null);
  assert.equal(heardWord(words, [7]), null);
});

test("the game side lists the words without names and announces a heard word, or a loud sound without one", () => {
  const doc = new EventTarget(), heard = [], sounds = [];
  doc.addEventListener("babyz-voice-word", event => heard.push(event.detail));
  doc.addEventListener("babyz-voice-sound", event => sounds.push(event.detail.loud));
  const {voiceOptions} = babyzVoiceGame(doc, voiceWords(WORDS));
  assert.deepEqual(voiceOptions.enable({resources: undefined}), {words: [{id: 0, text: "mama", concept: 31},
    {id: 1, text: "mommy", concept: 31}, {id: 2, text: "ball", concept: 88}], names: [], focus: null});
  // The capture's level reaching 3 without a word starts a loud sound, and its drop below 3 ends it.
  assert.equal(voiceOptions.words({ids: [], level: 4}), true);
  voiceOptions.words({ids: [], level: 2});
  voiceOptions.words({ids: [2, 1], level: 4});
  assert.deepEqual(sounds, [true, false]);
  assert.deepEqual(heard, [{word: 1, text: "mommy", concept: 31, name: "userName"}]);
});

test("the engine can run only on a secure page served over HTTP with a worker, a worklet and a microphone", () => {
  assert.equal(voiceEngineCanRun(SERVED), true);
  assert.equal(voiceEngineCanRun({...SERVED, location: {protocol: "http:"}}), true);
  assert.equal(voiceEngineCanRun({...SERVED, location: {protocol: "file:"}}), false);
  assert.equal(voiceEngineCanRun({...SERVED, isSecureContext: false}), false);
  assert.equal(voiceEngineCanRun({...SERVED, AudioWorkletNode: undefined}), false);
  assert.equal(voiceEngineCanRun({...SERVED, navigator: {}}), false);
});

test("the house can send praise, no and shh using its dictionary without loading the microphone", async () => {
  const words = {concepts: [{concept: 3, name: "positiveFeedback", entries: [{words: [[8, "yes"], [9, "yeah"]]}]},
    {concept: 4, name: "negativeFeedback", entries: [{words: [[15, "no"]]}]},
    {concept: 7, name: "shhh", entries: [{words: [[19, "shh"]]}]}]};
  for (const view of [SERVED, {location: {protocol: "file:"}}]) {
    const p = page({words});
    await bindBabyzVoice(p.doc, {view, load: async () => { throw Error("404"); }});
    assert.equal(p.button.hidden, true);
    assert.equal(p.say.hidden, false);
    for (const button of [p.yes, p.no, p.shh]) {
      assert.equal(button.hidden, false);
      button.dispatchEvent(new Event("click"));
    }
    assert.deepEqual(p.events.map(([type, {word, text, concept}]) => [type, word, text, concept]),
      [["babyz-voice-word", 0, "yes", 3], ["babyz-voice-word", 2, "no", 4], ["babyz-voice-word", 3, "shh", 7]]);
  }
  const p = page();
  await bindBabyzVoice(p.doc, {view: {}});
  assert.equal(p.say.hidden, true);
});

test("without the engine, or without the shared files, the button and the voice line stay hidden", async () => {
  let loads = 0;
  const local = page();
  assert.equal(await bindBabyzVoice(local.doc, {view: {...SERVED, location: {protocol: "file:"}},
                                               load: async () => (loads++, fakeShared().shared)}), null);
  assert.equal(loads, 0);
  const missing = page();
  assert.equal(await bindBabyzVoice(missing.doc, {view: SERVED, load: async () => { throw Error("404"); }}), null);
  for (const {button, line} of [local, missing]) assert.deepEqual([button.hidden, line.hidden], [true, true]);
});

test("Babyz's voice option, its words and its own sentences reach the shared capture and panel", async () => {
  const p = page(), {shared, calls} = fakeShared();
  await bindBabyzVoice(p.doc, {view: SERVED, load: async () => shared});
  const [, options] = calls.find(call => call[0] === "commands");
  assert.equal(BABYZ_VOICE_KEY, "babyz:voice");
  assert.deepEqual([options.storageKey, options.vocabularyPath, options.view], [BABYZ_VOICE_KEY, null, SERVED]);
  assert.deepEqual(options.application.voiceOptions.snapshot().words.map(word => word.text), ["mama", "mommy", "ball"]);
  assert.deepEqual(calls.find(call => call[0] === "panel"), ["panel", p.doc.body]);
  assert.deepEqual([p.button.hidden, p.line.hidden, p.button.attributes.get("aria-pressed")], [false, false, "false"]);
});

test("the panel's sentences that name Petz 5 have Babyz's own, with the same placeholders", () => {
  const {t} = createBrowserI18n();
  for (const key of ["voice.intro", "voice.downloadingProgress", "voice.error.storage"]) {
    const own = t("babyz." + key, {percent: "{percent}", detail: "{detail}"});
    assert.doesNotThrow(() => createBrowserI18n({messages: {[key]: own}}), key);
    assert.doesNotMatch(own, /Petz|Local Files|File Manager/, key);
  }
});

test("a press shows the pressed frame, plays the bar's sound and turns the microphone on, and the meter follows",
  async () => {
  const p = page(), {shared, calls, set} = fakeShared();
  await bindBabyzVoice(p.doc, {view: SERVED, load: async () => shared});
  p.button.dispatchEvent(new Event("pointerenter"));
  assert.deepEqual(p.shown(), {lit: true, pressed: false, step: 0});
  press(p.button);
  assert.deepEqual(p.shown(), {lit: false, pressed: true, step: 0});
  await settle();
  assert.deepEqual(calls.filter(call => typeof call === "string"), ["enable", "micOn"]);
  assert.deepEqual(p.events, [["babyz-house-bar-press", null]]);
  p.button.dispatchEvent(new Event("pointerleave"));
  release(p.doc);
  // Not lit by the pointer, the button stays lit while the microphone is on.
  assert.deepEqual(p.shown(), {lit: true, pressed: false, step: 0});
  assert.equal(p.button.attributes.get("aria-pressed"), "true");
  set({level: 5});
  assert.equal(p.shown().step, 4);
  set({level: 10});
  assert.equal(p.shown().step, 8);
  // The second press turns it off, and the meter goes out with it.
  press(p.button);
  await settle();
  release(p.doc);
  assert.deepEqual(calls.filter(call => typeof call === "string"), ["enable", "micOn", "micOff"]);
  assert.deepEqual(p.shown(), {lit: false, pressed: false, step: 0});
});

test("a press that cannot connect opens the panel with the reason and does not open the microphone", async () => {
  const p = page(), {shared, calls} = fakeShared({enable: {enabled: false, engine: "missing", errorCode: "missing"}});
  await bindBabyzVoice(p.doc, {view: SERVED, load: async () => shared});
  press(p.button);
  await settle();
  assert.deepEqual(calls.filter(call => typeof call === "string"), ["enable", "open"]);
  const refused = page(), other = fakeShared({micOn: {mic: "off", error: "Microphone: NotAllowedError"}});
  await bindBabyzVoice(refused.doc, {view: SERVED, load: async () => other.shared});
  press(refused.button);
  await settle();
  assert.deepEqual(other.calls.filter(call => typeof call === "string"), ["enable", "micOn", "open"]);
});

test("a press with another button, a held toy or a second pointer does nothing; the Voice Rec button opens the panel",
  async () => {
    const p = page(), {shared, calls} = fakeShared();
    await bindBabyzVoice(p.doc, {view: SERVED, load: async () => shared});
    press(p.button, {button: 2});
    press(p.button, {isPrimary: false});
    p.scene.dataset.heldToy = "Rattle";
    press(p.button);
    await settle();
    assert.deepEqual(calls.filter(call => typeof call === "string"), []);
    p.options.dispatchEvent(new Event("click"));
    assert.deepEqual(calls.filter(call => typeof call === "string"), ["open"]);
  });

test("a heard word becomes the page's babyz-voice-word event and the line that says what was heard", async () => {
  const p = page(), {shared, calls} = fakeShared();
  await bindBabyzVoice(p.doc, {view: SERVED, load: async () => shared});
  const [, options] = calls.find(call => call[0] === "commands");
  options.application.voiceOptions.words({ids: [2], level: 6});
  assert.deepEqual(p.events, [["babyz-voice-word", {word: 2, text: "ball", concept: 88, name: "ball"}]]);
  assert.equal(p.heard.textContent, "Heard “ball”.");
});

test("with the shared capture, turning the voice on keeps Babyz's option under babyz:voice and fetches no word list",
  async () => {
    const values = new Map([["petz-port.voice", JSON.stringify({version: 1, enabled: false})]]), fetched = [];
    class Worker { postMessage() {} terminate() {} }
    const view = {...SERVED, Worker, console, addEventListener() {}, removeEventListener() {}, setInterval: () => 0,
      clearInterval() {},
      localStorage: {getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value)},
      fetch: async path => (fetched.push(path), path === "/api/voice-engine" ?
        Response.json({engines: {vosk: {available: true, model: "m", files: [], store: []},
                                 moonshine: {available: false}}}) :
        new Response("", {status: 404}))};
    const p = page();
    const voice = await bindBabyzVoice(p.doc, {view, load: async () => ({createBrowserVoiceCommands, createBrowserI18n,
      createBrowserVoicePanel: () => ({open() {}})})});
    const state = await voice.enable();
    assert.equal(state.enabled, true);
    assert.deepEqual(JSON.parse(values.get("babyz:voice")), {version: 1, enabled: true, engine: "vosk"});
    assert.deepEqual(JSON.parse(values.get("petz-port.voice")), {version: 1, enabled: false});
    assert.ok(!fetched.includes("/api/voice-vocabulary"));
    voice.dispose();
  });

// A sound's draws include the tiredness check even when no word remains to change tone.
function drawnSound(words, choose) {
  const sound = choose(() => {
    assert.ok(words.length, "unexpected speech draw");
    return words.shift();
  });
  assert.deepEqual(words, []);
  return sound;
}

test("a fresh baby's sound uses one generic choice followed by the tiredness draw", () => {
  for (const [choice, action] of [25, 25, 25, 24, 22].entries()) {
    assert.equal(drawnSound([4 * choice + 3], random => genericBabySound(random)), action);
    assert.equal(drawnSound([4 * choice, 8], random => babySound(random)), action);
    assert.equal(drawnSound([4 * choice, 8], random => babySound(random, 2)), action);
  }
});

test("only stage 1 can answer with one of six babbling sounds in place of a generic sound", () => {
  assert.equal(drawnSound([196, 12, 0], random => babySound(random, 1)), 24);
  for (const [choice, action] of [27, 28, 33, 29, 30, 31].entries()) {
    assert.equal(drawnSound([200, 4 * choice + 3, 0], random => babySound(random, 1)), action);
  }
});

test("a requested word uses the current speech stage and at stage 1 usually attempts the first syllable", () => {
  const babble = [27, 120, 28];
  const request = (stage, syllables, ...words) =>
    drawnSound(words, random => speechAction(stage, syllables, babble, random, 25));
  assert.equal(request(0, [1, 2], 16, 0), 22);
  assert.equal(request(1, [1, 2], 356, 0), 120);
  assert.equal(request(1, [2, 0], 360, 12, 0), 24);
  assert.equal(request(1, [-1], 0, 0), 31);
  assert.equal(request(0, null, 0), 25);
  assert.equal(request(1, null, 0), 25);
});

test("each spoken syllable gets an action and only the last one takes the word's tone", () => {
  const tones = [[74, 75, 76, 78, 77, 215], [124, 121, 122, 119, 123, 221]];
  const speak = (stage, tone, ...words) =>
    drawnSound(words, random => talkActions(stage, [0, 1, 0], [27, 120], random, 25, tones, tone, 50));
  for (const [tone, final] of [75, 76, 78, 77, 215, 27].entries()) {
    assert.deepEqual(speak(2, tone, 200), [74, 124, final]);
    assert.deepEqual(speak(3, tone, 196), [74, 124, tone === 1 || tone === 4 ? 75 : final]);
  }
  assert.deepEqual(speak(0, 4, 12, 0), [24]);
  assert.deepEqual(speak(1, 4, 0, 0), [27]);
  assert.deepEqual(drawnSound([0], random => talkActions(2, [1], [27, 120], random, 25, null, 4, 50)), [25]);
});

test("stage 4 can replace a word by an attempt or by its first syllable before the tiredness draw", () => {
  const tones = [[74, 75, 76, 78, 77, 215], [124, 121, 122, 119, 123, 221]];
  const speak = (syllables, ...words) =>
    drawnSound(words, random => talkActions(4, syllables, [27, 120], random, 25, tones, 4, 50));
  assert.deepEqual(speak([1, 0], 276, 196, 0), [120]);
  assert.deepEqual(speak([1, 0], 276, 200, 0), [124]);
  assert.deepEqual(speak([1], 276, 200, 0), [221]);
  assert.deepEqual(speak([1, 0], 280, 0), [124, 75]);
});
