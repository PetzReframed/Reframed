// The house page's microphone button and heard words (web/babyz/voice.mjs) on a document model of the page that
// tools/babyz/house_browser.py prepares with --voice, with a stand-in capture and panel, and once with the shared
// capture itself over a stand-in server (babyz/voice-recognition.md#in-the-browser).
import assert from "node:assert/strict";
import test from "node:test";
import {createBrowserVoiceCommands} from "../../web/shared/browser-voice-capture.js";
import {createBrowserI18n} from "../../web/shared/browser-i18n.js";
import {BABYZ_VOICE_KEY} from "../../web/babyz/storage.mjs";
import {createBabyState, sendBabyEvent} from "../../web/babyz/entry-playback.mjs";
import {BABY_NAMES} from "./kept-baby-fixture.mjs";
import {aboutSprite, adjustVocalization, babySound, beginTeaching, feedingWord, genericBabySound, practiceWord,
        speechAction, speechMemory, talkToken, teachWord, topicWord, wantedToken}
  from "../../web/babyz/speech.mjs";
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

test("the room's voice line offers words without the house menu or microphone", async () => {
  const words = {concepts: [
    {concept: 3, name: "positiveFeedback", entries: [{words: [[0, "good"]]}]},
    {concept: 88, name: "ball", entries: [{talk: [[1, [0]]], words: [[1, "ball"]]}]},
    {concept: 108, name: "milkBottle", entries: [{talk: [[1, [1, 0]]], words: [[2, "milk bottle"]]}]},
  ]};
  const p = page({words});
  delete p.ids["babyz-mic-button"];
  p.ids["babyz-say-calls"] = node();
  p.ids["babyz-say-progress"] = node();
  await bindBabyzVoice(p.doc);
  assert.deepEqual(p.select.options.map(option => option.textContent), ["ball", "milk bottle"]);
  p.select.value = "2";
  p.go.dispatchEvent(new Event("click"));
  assert.deepEqual(p.events.at(-1), ["babyz-voice-word", {word: 2, text: "milk bottle", concept: 108, name: "milkBottle"}]);
});

// The page's parts: the bar with the button, its two frames and the meter's eight, the voice line and the words.
function page({words = WORDS, books = false} = {}) {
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
  const say = node({dataset: {}}), yes = node(), no = node(), shh = node();
  const select = node({options: [], append(option) { this.options.push(option); }}), go = node(), teach = node();
  Object.assign(ids, {"babyz-say": say, "babyz-say-yes": yes, "babyz-say-no": no, "babyz-say-shh": shh,
                      "babyz-say-word": select, "babyz-say-go": go, "babyz-teach": teach});
  const events = [];
  const visible = "section.house-room:not([hidden]) .scene";
  const doc = node({body: node(), getElementById: id => ids[id] ?? null,
                    createElement: tag => (assert.ok(["option", "button"].includes(tag)), node({hidden: false})),
                    querySelector: selector => selector === "[data-book-lessons]" ? books :
                      (assert.equal(selector, visible), scene)});
  for (const type of ["babyz-voice-word", "babyz-house-bar-press"]) {
    doc.addEventListener(type, event => events.push([type, event.detail ?? null]));
  }
  const shown = () => ({lit: !lit.hidden, pressed: !held.hidden,
                        step: meter.findIndex(image => !image.hidden) + 1});
  return {doc, ids, button, line, options, heard, scene, events, shown, say, yes, no, shh, select, go, teach};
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

test("a page with no baby lists only the words and announces a heard word, or a loud sound without one", () => {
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
    assert.ok(p.select.hidden && p.go.hidden && p.teach.hidden);
    for (const button of [p.yes, p.no, p.shh]) {
      assert.equal(button.hidden, false);
      button.dispatchEvent(new Event("click"));
    }
    assert.deepEqual(p.events.map(([type, {word, text, concept}]) => [type, word, text, concept]),
      [["babyz-voice-word", 0, "yes", 3], ["babyz-voice-word", 2, "no", 4], ["babyz-voice-word", 3, "shh", 7]]);
  }
  const p = page({words: {concepts: []}});
  await bindBabyzVoice(p.doc, {view: {}});
  assert.equal(p.say.hidden, true);
});

test("Say repeats a word from a talk entry by its original place in the full list, even from disk", async () => {
  const words = {concepts: [
    {concept: 30, name: "command", entries: [{talk: [[3, [0]]], words: [[0, "here"]]}]},
    {concept: 31, name: "userName", entries: [{talk: [], words: [[1, "parent"]]},
      {talk: [[0, [1, 1]]], words: [[2, "mama"], [5, "mommy"]]}]},
    {concept: 88, name: "ball", entries: [{talk: [[1, [0]]], words: [[6, "ball"]]}]},
  ]};
  const p = page({words});
  let loads = 0;
  await bindBabyzVoice(p.doc, {view: {location: {protocol: "file:"}}, load: () => { loads++; }});
  for (const control of [p.say, p.select, p.go, p.teach]) assert.equal(control.hidden, false);
  for (const control of [p.button, p.yes, p.no, p.shh]) assert.equal(control.hidden, true);
  assert.deepEqual(p.select.options.map(o => [o.value, o.textContent]), [["2", "mama"], ["3", "mommy"], ["4", "ball"]]);
  p.select.value = p.select.options[1].value;
  p.select.dispatchEvent(new Event("change"));
  assert.deepEqual(p.events, []);
  for (let i = 0; i < 2; i++) p.go.dispatchEvent(new Event("click"));
  const event = ["babyz-voice-word", {word: 3, text: "mommy", concept: 31, name: "userName"}];
  assert.deepEqual(p.events, [event, event]);
  p.select.value = p.select.options[2].value;
  p.teach.dispatchEvent(new Event("click"));
  assert.deepEqual(p.events.at(-1), ["babyz-voice-word",
    {word: 4, text: "ball", concept: 88, name: "ball", teach: true}]);
  p.go.dispatchEvent(new Event("click"));
  assert.equal(p.events.at(-1)[1].teach, undefined);
  assert.equal(p.say.dataset.mic, undefined);
  assert.equal(loads, 0);
});

function practicePage(adoptionId, dataset = {}, learnObjectWord) {
  const p = page({words: {concepts: [
    {concept: 21, entries: [{talk: [], words: [[0, "a"]]}]},
    {concept: 88, entries: [{talk: [[1, [0]]], words: [[1, "ball"]]}, {talk: [[2, [1]]], words: [[2, "ballie"]]}]},
    {concept: 3, entries: [{talk: [], words: [[3, "yes"]]}]},
    {concept: 4, entries: [{talk: [], words: [[4, "no"]]}]},
  ]}, books: true});
  const menu = node({matches: selector => selector === ":popover-open" && !menu.hidden});
  const hint = node(), audience = node({value: "", children: []});
  const calls = node({children: [], replaceChildren(...buttons) { this.children = buttons; }});
  Object.assign(p.ids, {"baby-voice": node({dataset: {babble: "27,28"}}), "babyz-say-to": audience,
    "babyz-say-calls": calls,
    "house-speech": menu, "babyz-say-progress": hint, "babyz-storage": node({dataset: {adoptionId, ...dataset}, learnObjectWord})});
  p.select.value = "1";
  const state = createBabyState(p.doc, () => 0, () => null);
  return {...p, hint, calls, audience, state, toggle() { menu.hidden = !menu.hidden; menu.dispatchEvent(new Event("toggle")); }};
}

test("calling a playmate without a microphone reaches the previous learner before changing Say to", async () => {
  const p = practicePage("primary"), {audience, calls} = p;
  const first = {value: "primary", textContent: BABY_NAMES.kept}, guest = {value: "guest", textContent: BABY_NAMES.other};
  audience.hidden = false;
  audience.children = [{value: ""}, first, guest];
  const heard = [];
  p.doc.addEventListener("babyz-voice-word", () => heard.push(audience.value));
  await bindBabyzVoice(p.doc, {view: {location: {protocol: "file:"}}});
  p.toggle();
  assert.equal(calls.hidden, false);
  assert.deepEqual(calls.children.map(button => button.textContent), [first, guest].map(baby => "Call " + baby.textContent));
  audience.value = first.value;
  audience.dispatchEvent(new Event("change"));
  assert.deepEqual(p.events, []);
  calls.children[1].dispatchEvent(new Event("click"));
  assert.deepEqual(p.events, [["babyz-voice-word", {word: 1001, text: guest.textContent, concept: 1, address: guest.value}]]);
  assert.equal(audience.value, guest.value);
  p.yes.dispatchEvent(new Event("click"));
  assert.deepEqual(heard, [first.value, guest.value]);
  // The baby who stayed in the crib still occupies the first slot.
  first.disabled = true;
  p.doc.dispatchEvent(new Event("babyz-house-visit"));
  assert.deepEqual(calls.children.map(button => button.textContent), ["Call " + guest.textContent]);
  calls.children[0].dispatchEvent(new Event("click"));
  assert.equal(p.events.at(-1)[1].word, 1001);
  assert.equal(p.say.dataset.mic, undefined);
});

test("a solo call follows a rename, disappears while the baby stays behind and returns in the Nursery", async () => {
  const p = practicePage("primary", {adoptionName: BABY_NAMES.kept});
  const pose = p.ids["room-entry-pose"] = {dataset: {}};
  const {voiceOptions} = babyzVoiceGame(p.doc, []);
  await bindBabyzVoice(p.doc, {view: {}});
  p.toggle();
  assert.equal(p.calls.children[0].textContent, "Call " + BABY_NAMES.kept);
  p.toggle();
  p.ids["babyz-storage"].dataset.adoptionName = BABY_NAMES.other;
  p.toggle();
  const [button] = p.calls.children;
  assert.equal(button.textContent, "Call " + BABY_NAMES.other);
  pose.dataset.babyAbsent = "true";
  p.doc.dispatchEvent(new Event("babyz-house-visit"));
  assert.equal(p.calls.hidden, true);
  assert.deepEqual(voiceOptions.snapshot().names, []);
  button.dispatchEvent(new Event("click"));
  assert.deepEqual(p.events, []);
  delete pose.dataset.babyAbsent;
  p.doc.dispatchEvent(new Event("babyz-house-visit"));
  p.calls.children[0].dispatchEvent(new Event("click"));
  assert.deepEqual(p.events, [["babyz-voice-word", {word: 1000, text: BABY_NAMES.other, concept: 1, address: undefined}]]);
});

test("the selected word follows practice, a new speech stage and correction while the Say panel is open", async () => {
  const p = practicePage("primary");
  await bindBabyzVoice(p.doc, {view: {}});
  assert.equal(p.hint.textContent, "");
  p.toggle();
  assert.match(p.hint.textContent, /babbling/i);
  const {voice, development} = p.state;
  const advance = stage => {
    development[1] = stage;
    sendBabyEvent(p.doc, "development", {stages: [...development]});
  };
  const phrase = voice.words.heard.get(1);
  const practice = () => sendBabyEvent(p.doc, "word-strength", {changes: practiceWord(phrase, development[1])});
  advance(1);
  practice();
  assert.match(p.hint.textContent, /still learning/i);
  practice();
  assert.match(p.hint.textContent, /syllable/i);
  advance(4);
  assert.match(p.hint.textContent, /still learning/i);
  practice();
  practice();
  assert.match(p.hint.textContent, /ready to use/i);
  const reply = teachWord(phrase, phrase.alternatives[0], {concept: 4}, 4, [], () => 0);
  sendBabyEvent(p.doc, "word-strength", reply);
  assert.match(p.hint.textContent, /still learning/i);
  p.toggle();
  practice();
  assert.doesNotMatch(p.hint.textContent, /ready to use/i);
  p.toggle();
  assert.match(p.hint.textContent, /ready to use/i);
  p.select.value = "0";
  p.select.dispatchEvent(new Event("change"));
  assert.match(p.hint.textContent, /picture book/i);
  assert.deepEqual(p.events, []);
});

test("word practice shows each present listener's own memory and preferred word", async () => {
  const host = practicePage("primary", {development: "0,7,0,0", wordStrengths: "[[1,[0],90]]"},
                            concept => concept === 88 && [[2, [1], 0]]);
  const guest = practicePage("guest", {development: "0,7,0,0", wordStrengths: "[[1,[0],20],[2,[1],90]]"});
  await bindBabyzVoice(host.doc, {view: {}});
  host.doc.dispatchEvent(new CustomEvent("babyz-bind-playmate", {detail: {doc: guest.doc}}));
  const {audience, hint} = host;
  audience.hidden = false;
  audience.children = [{value: ""}, {value: "primary", textContent: BABY_NAMES.kept},
                       {value: "guest", textContent: BABY_NAMES.other}];
  host.toggle();
  const [first, second] = hint.textContent.split("\n");
  assert.ok(first.includes(BABY_NAMES.kept));
  assert.match(first, /missing/i);
  assert.ok(second.includes(BABY_NAMES.other));
  assert.match(second, /ballie/);
  audience.value = "guest";
  audience.dispatchEvent(new Event("change"));
  assert.ok(!hint.textContent.includes(BABY_NAMES.kept));
  host.select.value = "2";
  host.select.dispatchEvent(new Event("change"));
  assert.match(hint.textContent, /ready to use/i);
  audience.children[2].disabled = true;
  audience.value = "";
  audience.dispatchEvent(new Event("change"));
  assert.equal(hint.textContent, first);
  host.select.value = "1";
  assert.equal(host.state.voice.words.objectWord(88), true);
  sendBabyEvent(host.doc, "new-word");
  assert.match(hint.textContent, /ready to use/i);
});

test("Say gates toy feedback for the addressed learner and reports the accepted reply", async () => {
  const host = practicePage("primary"), guest = practicePage("guest");
  await bindBabyzVoice(host.doc, {view: {}});
  host.doc.dispatchEvent(new CustomEvent("babyz-bind-playmate", {detail: {doc: guest.doc}}));
  const {audience, hint, yes, no} = host;
  audience.hidden = false;
  audience.children = [{value: ""}, {value: "primary", textContent: BABY_NAMES.kept},
                       {value: "guest", textContent: BABY_NAMES.other}];
  const turn = state => sendBabyEvent(guest.doc, "lesson-turn", {turn: state, word: "ball"});
  const choose = id => {
    audience.value = id;
    audience.dispatchEvent(new Event("change"));
  };
  const feedback = enabled => assert.deepEqual([yes.disabled, no.disabled], [!enabled, !enabled]);
  host.toggle();
  choose("guest");
  turn("wait");
  assert.match(hint.textContent, /wait.*ball/i);
  feedback(false);
  choose("primary");
  feedback(true);
  assert.doesNotMatch(hint.textContent, /wait/i);
  choose("");
  feedback(true); // Ordinary praise is still possible with another listener.
  assert.ok(hint.textContent.includes(BABY_NAMES.other));
  choose("guest");
  feedback(false);
  host.toggle();
  turn("ready");
  assert.doesNotMatch(hint.textContent, /Yes or No/);
  host.toggle();
  assert.match(hint.textContent, /Yes or No/);
  feedback(true);
  yes.dispatchEvent(new Event("click"));
  assert.deepEqual(host.events.map(([, detail]) => detail.concept), [3]);
  turn("yes");
  assert.match(hint.textContent, /heard Yes/i);
  feedback(false);
  turn("no");
  assert.match(hint.textContent, /heard No/i);
  turn("");
  feedback(true);
  assert.doesNotMatch(hint.textContent, /heard|wait|Yes or No/i);
});

test("picture words include letters and numbers with no pronunciation and keep their microphone indexes", async () => {
  const words = {concepts: [
    {concept: 3, entries: [{talk: [], words: [[0, "yes"]]}]},
    {concept: 17, name: "two", entries: [{talk: [], words: [[1, "two"]]}]},
    {concept: 21, name: "a", entries: [{talk: [], words: [[2, "a"]]}]},
    {concept: 30, name: "yellow", entries: [{talk: [[0, [1]]], words: [[3, "yellow"]]}]},
    {concept: 88, name: "ball", entries: [{talk: [[1, [0]]], words: [[4, "ball"]]}]},
  ]};
  const p = page({words, books: true});
  await bindBabyzVoice(p.doc, {view: {location: {protocol: "file:"}}});
  assert.deepEqual(p.select.options.map(o => [o.value, o.textContent]),
    [["4", "ball"], ["1", "two"], ["2", "a"], ["3", "yellow"]]);
  p.select.value = p.select.options[1].value;
  p.go.dispatchEvent(new Event("click"));
  assert.deepEqual(p.events, [["babyz-voice-word", {word: 1, text: "two", concept: 17, name: "two"}]]);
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
  assert.equal(p.say.dataset.mic, "on");
  set({level: 5});
  assert.equal(p.shown().step, 4);
  set({level: 10});
  assert.equal(p.shown().step, 8);
  // The second press turns it off, and the meter goes out with it.
  press(p.button);
  await settle();
  release(p.doc);
  assert.deepEqual(calls.filter(call => typeof call === "string"), ["enable", "micOn", "micOff"]);
  assert.equal(p.say.dataset.mic, "off");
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

async function microphonePage(words = WORDS) {
  const p = page({words}), {shared, set, calls} = fakeShared();
  const create = p.doc.createElement;
  let box, panel;
  p.doc.createElement = tag => tag === "option" ? create(tag) : node({
    hidden: false, children: [], append(...nodes) { this.children.push(...nodes); },
    showModal() { this.open = true; },
    close() { this.open = false; this.dispatchEvent(new Event("close")); },
    remove() { box = null; },
  });
  p.doc.body.append = dialog => { box = dialog; };
  const menu = p.ids["house-speech"] = node({hidden: false,
    matches: name => name === ":popover-open" && !menu.hidden, hidePopover() { this.hidden = true; }});
  shared.createBrowserVoicePanel = ({voice}) => ({open() {
    assert.ok(menu.hidden);
    panel = voice;
  }});
  await bindBabyzVoice(p.doc, {view: SERVED, load: async () => shared});
  p.options.dispatchEvent(new Event("click"));
  const [, {application}] = calls.find(call => call[0] === "commands");
  const listen = (ids, level = 0) => application.voiceOptions.words({ids, level});
  const start = () => {
    panel.practice(true);
    assert.ok(box.open);
    assert.equal(box.attributes.get("aria-label"), "Voice Recognition Practice Mode");
    const [, prompt, result, another, done] = box.children;
    assert.equal(another.textContent, "Try another word");
    assert.equal(done.textContent, "Done");
    return {prompt, result, another, done, dialog: box};
  };
  return {...p, panel, start, set, listen, open: () => Boolean(box)};
}

test("microphone practice listens to the last word, skips to a different one and leaves the babies alone", async () => {
  const p = await microphonePage();
  const audience = p.ids["babyz-say-to"] = node({value: "primary", hidden: false,
    children: [{value: ""}, {value: "primary", textContent: BABY_NAMES.kept},
      {value: "guest", textContent: BABY_NAMES.other}]});
  const sounds = [];
  p.doc.addEventListener("babyz-voice-sound", event => sounds.push(event.detail.loud));
  await p.panel.enable();
  await p.panel.micOn();
  p.set({level: 6});
  p.listen([], 6);
  const {prompt, result, another, done} = p.start();
  const target = () => voiceWords(WORDS).find(word => prompt.textContent === "Try speaking the word: " + word.text);
  const first = target();
  assert.ok(first);
  another.dispatchEvent(new Event("click"));
  const second = target();
  assert.notEqual(first.id, second.id);
  p.listen([], 0);
  p.listen([], 9);
  p.listen([-2]);
  assert.equal(result.textContent, "Try 0: Failed to recognize anything.");
  p.listen([second.id, first.id]);
  assert.equal(result.textContent, "Try 1: Recognized " + first.text + "!");
  assert.equal(target().id, second.id);
  p.listen([1001, second.id]);
  assert.equal(result.textContent, "Try 2: Recognized " + second.text + "! Now let's try another word.");
  assert.notEqual(target().id, second.id);
  assert.equal(audience.value, "primary");
  assert.deepEqual(sounds, [true, false]);
  assert.deepEqual(p.events, []);
  assert.equal(p.heard.textContent, "");
  done.dispatchEvent(new Event("click"));
  assert.ok(!p.open());
  assert.equal(p.panel.snapshot().mic, "on");
  p.listen([1001, second.id]);
  assert.equal(audience.value, "guest");
  assert.equal(p.events[0][1].word, second.id);
});

test("practice needs an active microphone and returns to ordinary speech on close or mute", async () => {
  const p = await microphonePage({concepts: [WORDS.concepts[1]]});
  await p.panel.enable();
  const warning = p.start();
  assert.match(warning.prompt.textContent, /Mic On/);
  assert.ok(warning.another.hidden);
  warning.done.dispatchEvent(new Event("click"));
  assert.equal(p.panel.snapshot().mic, "off");
  await p.panel.micOn();
  const practice = p.start();
  practice.another.dispatchEvent(new Event("click"));
  p.listen([0]);
  assert.equal(practice.prompt.textContent, "Try speaking the word: ball");
  assert.match(practice.result.textContent, /Recognized ball/);
  practice.dialog.close();
  p.listen([0]);
  assert.equal(p.events.length, 1);
  const again = p.start();
  assert.equal(again.result.textContent, "");
  p.panel.micOff();
  assert.ok(!p.open());
  await p.panel.micOn();
  p.listen([0]);
  assert.equal(p.events.length, 2);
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
    drawnSound(words, random => talkToken(stage, [0, 1, 0], [27, 120], random, 25, tones, tone, 50).actions);
  for (const [tone, final] of [75, 76, 78, 77, 215, 27].entries()) {
    assert.deepEqual(speak(2, tone, 200), [74, 124, final]);
    assert.deepEqual(speak(3, tone, 196), [74, 124, tone === 1 || tone === 4 ? 75 : final]);
  }
  assert.deepEqual(speak(0, 4, 12, 0), [24]);
  assert.deepEqual(speak(1, 4, 0, 0), [27]);
  assert.deepEqual(drawnSound([0], random => talkToken(2, [1], [27, 120], random, 25, null, 4, 50).actions), [25]);
});

test("stage 4 can replace a word by an attempt or by its first syllable before the tiredness draw", () => {
  const tones = [[74, 75, 76, 78, 77, 215], [124, 121, 122, 119, 123, 221]];
  const speak = (syllables, ...words) =>
    drawnSound(words, random => talkToken(4, syllables, [27, 120], random, 25, tones, 4, 50).actions);
  assert.deepEqual(speak([1, 0], 276, 196, 0), [120]);
  assert.deepEqual(speak([1, 0], 276, 200, 0), [124]);
  assert.deepEqual(speak([1], 276, 200, 0), [221]);
  assert.deepEqual(speak([1, 0], 280, 0), [124, 75]);
});

const phrases = {concepts: [
  {concept: 3, entries: [{words: [[0, "yes"], [1, "good"], [2, "yay"]], talk: []}]},
  {concept: 31, entries: [{words: [[3, "hello"]], talk: [[0, [3, 4]], [1, [5]]]},
                          {words: [[4, "hi"], [5, "hey"]], talk: [[2, [7]]]}]},
  {concept: 88, entries: [{words: [[6, "bird"]], talk: [[3, [2]]]}]},
  {concept: 94, entries: [{words: [[7, "block"]], talk: [[4, [9]]]}]},
]};

test("speech memory uses flat recognition order for skipped or reordered words and saves by talk ID", () => {
  const dictionary = {concepts: [{concept: 88, entries: [
    {words: [[8, "ball"], [2, "bounce"]], talk: [[19, [3, 4]]]},
    {words: [[0, "roll"]], talk: [[9, [5]]]},
  ]}]};
  const memory = speechMemory(dictionary, {wordStrengths: "[[9,[5],12],[19,[3,4],44]]"}).heard;
  const words = voiceWords(dictionary);
  assert.deepEqual(words.map(({id}) => memory.get(id).id), [19, 19, 9]);
  assert.equal(memory.has(8), false);
  assert.deepEqual(practiceWord(memory.get(words[2].id), 7), [
    {id: 19, phonemes: [3, 4], strength: 39}, {id: 9, phonemes: [5], strength: 32},
  ]);
});

test("practice strengthens the matched pronunciation and weakens its alternatives within the baby's limits", () => {
  const memory = speechMemory(phrases).heard;
  const word = memory.get(5);
  assert.equal(word.id, 2);
  assert.deepEqual(memory.get(6).alternatives.map(w => w.strength), [0]);
  assert.deepEqual(memory.get(7).alternatives.map(w => w.strength), [50]);
  assert.deepEqual(practiceWord(word, 0), []);
  const first = practiceWord(word, 1);
  assert.deepEqual(first.map(w => w.strength), [45, 15, 40]);
  assert.deepEqual(practiceWord(memory.get(4), 1).map(w => w.strength), [40, 10, 50]);
  for (let i = 0; i < 6; i++) practiceWord(word, 7);
  assert.deepEqual(memory.get(3).alternatives.map(w => w.strength), [10, 0, 100]);
  assert.deepEqual(first.map(w => w.strength), [45, 15, 40]);
  assert.deepEqual(practiceWord(memory.get(3), 7).map(w => w.id), [0, 2]);
});

test("a baby's saved word list limits practice while a browser-only change keeps the dictionary defaults", () => {
  const saved = JSON.stringify([[1, [5], 7]]);
  const native = speechMemory(phrases, {wordStrengths: saved}).heard;
  assert.deepEqual(practiceWord(native.get(3), 7), [{id: 1, phonemes: [5], strength: 2}]);
  assert.deepEqual(native.get(7).alternatives, []);
  const fresh = speechMemory(phrases, {wordStrengthChanges: saved}).heard;
  assert.deepEqual(practiceWord(fresh.get(3), 7).map(w => w.strength), [70, 2, 15]);
});

const teachingTones = [];
teachingTones[3] = [84, 86, 87, 85, 88, 217];
teachingTones[5] = [136, 133, 134, 131, 135, 223];
teachingTones[7] = [142, 139, 140, 137, 141, 224];

test("teaching starts from the strongest entry in memory and speaks its first pronunciation", () => {
  const phrase = speechMemory(phrases).heard.get(4);
  const begin = (...draws) => drawnSound(draws, random => beginTeaching(phrase, teachingTones, random));
  assert.deepEqual(begin(), {word: phrase.alternatives[0], token: {syllables: [3, 4], tone: 0}, changes: []});
  phrase.alternatives[2].strength = 50;
  assert.equal(begin().word.id, 0);
  phrase.alternatives[2].strength = 51;
  assert.equal(begin().word.id, 2);
  phrase.alternatives[1].strength = 75;
  assert.deepEqual(begin(196).token, {syllables: [3, 4], tone: 4});
  assert.deepEqual(begin(200).token, {syllables: [3, 4], tone: 0});
  const sparse = speechMemory(phrases, {wordStrengths: "[[0,[3,4],70]]"}).heard;
  assert.equal(drawnSound([], random => beginTeaching(sparse.get(3), teachingTones, random)), null);
});

test("an uncertain baby tries the first syllable as a final sound and can keep the whole word from 30", () => {
  const phrase = speechMemory(phrases).heard.get(3);
  const attempt = (strength, ...draws) => {
    phrase.alternatives[0].strength = strength;
    return drawnSound(draws, random => beginTeaching(phrase, teachingTones, random)).token;
  };
  assert.deepEqual(attempt(29, 196), {action: 87});
  assert.deepEqual(attempt(29, 200), {action: 86});
  assert.deepEqual(attempt(30, 196, 200), {action: 86});
  assert.deepEqual(attempt(49, 200), {syllables: [3, 4], tone: 1});
  assert.deepEqual(attempt(50), {syllables: [3, 4], tone: 0});
  assert.deepEqual(attempt(74), {syllables: [3, 4], tone: 0});
});

test("correction changes the attempted pronunciation and praise uses its strength before training", () => {
  const memory = speechMemory(phrases).heard, phrase = memory.get(3);
  const word = phrase.alternatives[0];
  const corrected = drawnSound([], random => teachWord(phrase, word, memory.get(5), 1, teachingTones, random));
  assert.deepEqual(corrected.token, {action: 111});
  assert.equal(corrected.word.id, 2);
  assert.deepEqual(corrected.changes.map(w => w.strength), [30, 25, 25]);
  const praise = drawnSound([196], random =>
    teachWord(phrase, corrected.word, {concept: 3}, 1, teachingTones, random));
  assert.deepEqual(praise.token, {action: 140});
  assert.deepEqual(praise.changes.map(w => w.strength), [25, 20, 45]);
  assert.equal(corrected.changes[2].strength, 25);
  const repeat = drawnSound([200], random => teachWord(phrase, praise.word, memory.get(4), 1, teachingTones, random));
  assert.deepEqual(repeat.token, {syllables: [7], tone: 1});
  assert.equal(repeat.word.strength, 50);
});

test("No skips a drawn position equal to the talk ID and the same entry accepts a second pronunciation", () => {
  const phrase = speechMemory(phrases).heard.get(3);
  const no = drawnSound([0], random => teachWord(phrase, phrase.alternatives[0], {concept: 4}, 7, teachingTones, random));
  assert.equal(no.word.id, 1);
  assert.deepEqual(no.token, {action: 111});
  const repeat = drawnSound([200], random => teachWord(phrase, no.word, phrase, 7, teachingTones, random));
  assert.deepEqual(repeat.token, {action: 133});
  assert.equal(repeat.word.strength, 45);
  assert.deepEqual(repeat.changes.map(w => w.strength), [25, 45, 20]);
});

test("unknown words, unrelated words and the end of a lesson leave a beginner's strengths alone", () => {
  const memory = speechMemory(phrases).heard, phrase = memory.get(6);
  const first = drawnSound([], random => beginTeaching(phrase, teachingTones, random));
  assert.deepEqual(first.token, {action: 117});
  const answer = (concept, ...draws) => drawnSound(draws, random =>
    teachWord(phrase, first.word, {concept}, 0, teachingTones, random));
  assert.deepEqual(answer(4), {word: first.word, token: {action: 111}, changes: []});
  assert.deepEqual(answer(3), first);
  assert.deepEqual(answer(31), first);
  first.word.strength = 20;
  assert.deepEqual(answer(31, 196).token, {syllables: [2], tone: 1});
  assert.deepEqual(answer(31, 200, 16).token, {action: 25});
  assert.equal(answer(2), null);
});

const wants = {concepts: [
  {concept: 32, entries: [{words: [], talk: [[0, [3, 7]]]}]},
  {concept: 88, entries: [{words: [[0, "ball"]], talk: [[1, [7, 5]], [2, [3]]]},
                          {words: [[1, "bounce"]], talk: [[3, [5]]]}]},
]};

function wanted(memory, concept, vary, stage, ...draws) {
  return drawnSound(draws, random => wantedToken(memory, concept, vary, stage, [27, 120, 28, 33],
                                                 teachingTones, 50, random).actions);
}

test("talking about a toy needs a positive strength and uses the first strongest pronunciation without training", () => {
  const saved = rows => topicWord(speechMemory(wants, {wordStrengths: JSON.stringify(rows)}), 88);
  const word = strength => saved([[1, [7, 5], 0], [2, [3], strength], [3, [5], strength]]);
  assert.equal(saved([[1, [7, 5], 50]]), null);
  assert.equal(word(0), null);
  const attempt = (strength, ...words) => drawnSound(words, random =>
    adjustVocalization(word(strength), teachingTones, random, 2));
  assert.deepEqual(attempt(1, 196), {action: 87});
  assert.deepEqual(attempt(30, 200), {syllables: [3], tone: 1});
  assert.deepEqual(attempt(50), {syllables: [3], tone: 2});
  assert.deepEqual(attempt(75, 196), {syllables: [3], tone: 4});
  assert.deepEqual(attempt(75, 200), {syllables: [3], tone: 2});
});

test("a wanted word keeps the first pronunciation in a tie and follows practice across entries", () => {
  const memory = speechMemory(wants);
  assert.deepEqual(wanted(memory, 88, false, 7, 0), [142, 133]);
  practiceWord(memory.heard.get(1), 7);
  assert.deepEqual(wanted(memory, 88, false, 7, 0), [133]);
  const saved = speechMemory(wants, {wordStrengthChanges: "[[2,[3],30],[3,[5],30]]"});
  assert.deepEqual(wanted(saved, 88, false, 7, 0), [86]);
  assert.deepEqual(wanted(saved, 88, true, 7, 0, 0), [142, 133]);
  assert.deepEqual(wanted(saved, 88, true, 7, 11, 0), [133]);
});

test("a single talk-only word skips the variation draw and still follows the baby's speech stage", () => {
  const memory = speechMemory(wants);
  assert.equal(memory.heard.size, 2);
  assert.deepEqual(wanted(memory, 32, true, 0, 12, 0), [24]);
  assert.deepEqual(wanted(memory, 32, true, 1, 356, 0), [33]);
  assert.deepEqual(wanted(memory, 32, true, 4, 276, 200, 0), [84]);
  assert.deepEqual(wanted(memory, 32, true, 7, 0), [84, 139]);
});

test("a search can change the tone of a full word but cannot recover syllables from an attempt", () => {
  const memory = speechMemory(wants);
  const request = (stage, ...draws) => drawnSound(draws, random =>
    wantedToken(memory, 32, false, stage, [27, 120, 28, 33], teachingTones, 50, random));
  assert.deepEqual(request(1, 356, 0), {actions: [33]});
  assert.deepEqual(request(4, 276, 200, 0), {actions: [84]});
  assert.deepEqual(request(4, 280, 0), {actions: [84, 139], word: true, syllables: [3, 7]});
});

test("hearing no gives a one-syllable player word tone 3 before stage 4 shortens it", () => {
  const memory = speechMemory({concepts: [{concept: 31, entries: [{words: [], talk: [[0, [3]]]}]}]});
  const token = drawnSound([276, 200, 0], random =>
    wantedToken(memory, 31, false, 4, [27, 120, 28, 33], teachingTones, 50, random, 3));
  assert.deepEqual(token, {actions: [88]});
});

test("a missing wanted pronunciation gives a generic sound even when stage 1 can babble for concept zero", () => {
  const memory = speechMemory(wants, {wordStrengths: "[[1,[7,5],50],[3,[5],40]]"});
  assert.deepEqual(wanted(memory, 88, true, 1, 16, 0), [22]);
  assert.deepEqual(wanted(memory, 32, false, 7, 12, 0), [24]);
  assert.deepEqual(wanted(memory, 36, true, 1, 12, 0), [24]);
  assert.deepEqual(wanted(undefined, 33, true, 7, 12, 0), [24]);
  assert.deepEqual(wanted(memory, 0, false, 1, 200, 4, 0), [28]);
});

function nameFood({strength = 75, stage = 2, disliked = false, favorite = 75, token = -1} = {}, ...draws) {
  const foods = {concepts: [
    {concept: 109, entries: [{words: [], talk: [[0, [7, 5]], [1, [3]]]}]},
    {concept: 111, entries: [{words: [], talk: [[2, [3]]]}]},
  ]};
  const wordStrengths = JSON.stringify([[0, [7, 5], strength], [1, [3], 10], [2, [3], favorite]]);
  const voice = {words: speechMemory(foods, {wordStrengths}), tones: teachingTones, babble: [], token};
  voice.babble[7] = 120;
  return drawnSound(draws, random => feedingWord(voice, 109, 111, disliked, stage, 50, random));
}

test("a baby names a learned food only at the current speech threshold", () => {
  assert.equal(nameFood({stage: 0, strength: 100}), null);
  assert.equal(nameFood({stage: 1, strength: 39}), null);
  assert.equal(nameFood({strength: 74, disliked: true}), null);
  assert.deepEqual(nameFood({stage: 1, strength: 40}, 0, 0, 0, 0), {lookAtUser: false, actions: [120]});
  assert.deepEqual(nameFood({}, 0, 0, 200), {lookAtUser: false, actions: [142, 133]});
  assert.deepEqual(nameFood({}, 4, 0, 200), {lookAtUser: false, actions: [142, 223]});
  assert.deepEqual(nameFood({}, 4, 0, 196), {lookAtUser: false, actions: [142, 133]});
});

test("a disliked food can prompt a refusal sound, a complaint or a request for a favorite", () => {
  const dislike = {disliked: true};
  assert.equal(nameFood(dislike, 196), null);
  assert.deepEqual(nameFood(dislike, 200, 200, 0, 0), {lookAtUser: false, actions: [142, 131]});
  assert.deepEqual(nameFood({...dislike, favorite: 74}, 200, 196, 0, 0), {lookAtUser: false, actions: [142, 131]});
  assert.deepEqual(nameFood(dislike, 200, 196, 0, 0), {lookAtUser: true, actions: [88]});
});

test("a request for a favorite adjusts speech on creation and once more if the voice is free", () => {
  const dislike = {disliked: true, stage: 4};
  // A stage four attempt on either pass. The second pass keeps an earlier attempt.
  assert.deepEqual(nameFood(dislike, 200, 0, 276, 200, 0, 0), {lookAtUser: true, actions: [88]});
  assert.deepEqual(nameFood(dislike, 200, 0, 280, 0, 276, 0, 0), {lookAtUser: true, actions: [31]});
  assert.deepEqual(nameFood({...dislike, token: 22}, 200, 0, 280, 0), {lookAtUser: true});
  assert.deepEqual(nameFood({token: 22}, 4, 0), {lookAtUser: false});
});

test("naming a target uses the whole word at strength 40 for stage one or 75 later, with tone two for dislikes", () => {
  const say = (stage, strength, hates = false) => {
    const memory = speechMemory(wants, {wordStrengthChanges: JSON.stringify([[1, [7, 5], strength]])});
    return drawnSound([0], random => aboutSprite(memory, 88, stage, 12, teachingTones, hates, random));
  };
  assert.deepEqual(say(0, 100), {changes: []});
  assert.deepEqual(say(1, 39), {changes: []});
  assert.deepEqual(say(1, 40), {token: {actions: [142, 133], word: true}});
  assert.deepEqual(say(7, 74), {changes: []});
  assert.deepEqual(say(7, 75, true), {token: {actions: [142, 131], word: true}});
});

test("after twelve days out an uncertain baby practices before it can name a toy next time", () => {
  const memory = speechMemory(wants, {wordStrengthChanges: "[[1,[7,5],60]]"});
  const speak = (stage, days) => drawnSound([0], r => aboutSprite(memory, 88, stage, days, teachingTones, false, r));
  assert.deepEqual(speak(7, 12), {changes: []});
  assert.deepEqual(speak(4, 13), {changes: []});
  assert.deepEqual(speak(7, 13), {changes: [{id: 1, phonemes: [7, 5], strength: 80}]});
  assert.deepEqual(speak(7, 13), {token: {actions: [142, 133], word: true}});
  assert.deepEqual(drawnSound([0, 12, 0], r => aboutSprite(memory, undefined, 7, 13, teachingTones, false, r)),
                   {token: {actions: [24]}});
});
