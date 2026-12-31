// The house page's microphone button and the words the baby hears (babyz/voice-recognition.md#in-the-browser). The
// button sits on the bar where Sprite_BBar_X1 draws it: lit while the pointer is over it or while the microphone is
// on, pressed while a press holds it, with the level meter beside it (draw_button_bar, Babyz.exe VA 0x656414). A press
// plays the bar's sound and turns the microphone on or off, connecting first (on_mic_button_pressed, VA 0x652c4f).
// Here connecting is turning on Petz 5's voice commands (web/shared/browser-voice-capture.js) with Babyz's own
// option, BABYZ_VOICE_KEY, and the words the page carries (tools/babyz/voice_words.py). Where the original warns in a
// message box, and from the Voice Rec... button, the shared Voice Commands panel opens. A heard word becomes its
// concept and the page event babyz-voice-word, detail {word, text, concept, name}: the word's place in the flat list,
// its text and its concept's number and name, and the start and end of a loud sound without a word the event
// babyz-voice-sound. The baby's entry playback reacts to both (web/babyz/entry-playback.mjs).
// The engine runs only from the game server, so the button stays hidden on a page opened from disk or another server.
import {classicFlowDialog} from "../shared/browser-classic-dialog-layout.js";
import {BABYZ_VOICE_KEY} from "./storage.mjs";
import {knowsWord, topicWord} from "./speech.mjs";

const panelOpen = node => Boolean(node && (node.open || node.matches?.(":popover-open")));
const closePanel = node => {
  if (!node) return;
  if (node.open && typeof node.close === "function") node.close();
  else if (node.matches?.(":popover-open")) node.hidePopover();
};

// The player's lines of the page.
const HEARD = text => `Heard “${text}”.`;
// The panel's sentences that name Petz 5 or its File menu, by the names of Babyz's own in web/content/ui-en.json.
const OWN_TEXT = ["voice.intro", "voice.downloadingProgress", "voice.error.storage"];

// RealMicLevelCB turns the engine's level into a meter step: level × 8 / 10, rounded half up, 0 for none (VA
// 0x507895-0x50796a), so level 10 is step 8. The capture's level runs from 0 to 10.
export function meterStep(level) {
  return Math.round(Math.min(10, Math.max(0, level)) * 8 / 10);
}

// The flat list ConstructDictionary defines, concept by concept, entry by entry and word by word, each word with its
// place as its id (babyz/voice-recognition.md#numbers-and-the-flat-list).
// Collect the entries the baby can try to repeat without renumbering the words in the shorter list.
export function voiceWords(data, phrases) {
  const words = [];
  for (const row of data.concepts) {
    for (const entry of row.entries) {
      for (const [, text] of entry.words) {
        const word = {id: words.length, text, concept: row.concept, name: row.name};
        words.push(word);
        if (row.concept > 30 && entry.talk?.length) phrases?.push(word);
      }
    }
  }
  return words;
}

// The word RealRecoWordCB keeps of a recognition: the last of the heard words (VA 0x507f0b-0x508084). Its concept is
// the one of the word at that place, where GetConceptForVoiceRecWordIndex looks the place up as a word's number; the
// two agree for every installed list.
export function heardWord(words, ids) {
  return ids.length ? words[ids.at(-1)] ?? null : null;
}

// The speech engine needs the game server's /api/voice-engine and /shared/ files, a worker, an audio worklet and the
// microphone, which a browser offers only to a secure page.
export function voiceEngineCanRun(view) {
  return /^https?:$/.test(view.location?.protocol ?? "") && view.isSecureContext === true &&
    typeof view.Worker === "function" && typeof view.AudioWorkletNode === "function" &&
    typeof view.navigator?.mediaDevices?.getUserMedia === "function";
}

// RealRecoWordCB checks the dictionary first, then uses 1000 plus the baby's place for a name.
// Keep the places stable when some babies stay in their cribs. Only send the current names to
// the recognizer. The adoption IDs belong to the local Say to control.
function voiceListeners(doc) {
  const audience = doc.getElementById?.("babyz-say-to");
  if (audience && !audience.hidden) {
    return Array.from(audience.children).filter(option => option.value)
      .map((option, index) => ({id: 1000 + index, text: option.textContent, option}))
      .filter(({option}) => !option.disabled);
  }
  if (doc.getElementById?.("room-entry-pose")?.dataset?.babyAbsent === "true") return [];
  const text = doc.getElementById?.("babyz-storage")?.dataset.adoptionName;
  return text ? [{id: 1000, text}] : [];
}

// The game side the capture talks to (browser-voice-capture.js).
// The capture also reports, without ids, when its level reaches 3 or drops below it: the page event babyz-voice-sound,
// detail {loud}. With no word and a level of 3 or more, HandleVoiceRec pushes event 42 after
// more than 28 frames since the last one (VA 0x611a74-0x611af6). Entry playback counts the frames.
export function babyzVoiceGame(doc, words) {
  const listed = words.map(({id, text, concept}) => ({id, text, concept}));
  const snapshot = () => ({words: listed, names: voiceListeners(doc).map(({id, text}) => ({id, text})), focus: null});
  return {voiceOptions: {
    enable: snapshot,
    disable: snapshot,
    snapshot,
    words({ids = [], level = 0, teach = false} = {}) {
      const name = ids.findLast(id => id >= 1000 && id < 10000);
      if (name !== undefined) {
        const listener = voiceListeners(doc).find(row => row.id === name);
        // The worker can still be using the vocabulary of the previous room.
        if (!listener) return true;
        const {text, option} = listener;
        if (name === ids.at(-1)) {
          doc.dispatchEvent(new CustomEvent("babyz-voice-word", {
            detail: {word: name, text, concept: 1, address: option?.value},
          }));
        }
        if (option) {
          const audience = doc.getElementById("babyz-say-to");
          if (audience.value !== option.value) {
            audience.value = option.value;
            audience.dispatchEvent(new Event("change"));
          }
        }
        if (name === ids.at(-1)) return true;
      }
      const word = heardWord(words, ids);
      if (word) {
        const detail = {word: word.id, text: word.text, concept: word.concept, name: word.name};
        if (teach) detail.teach = true;
        doc.dispatchEvent(new CustomEvent("babyz-voice-word", {detail}));
      } else if (!ids.length) doc.dispatchEvent(new CustomEvent("babyz-voice-sound", {detail: {loud: level > 2}}));
      return true;
    },
  }};
}

// Calling a name reaches the previous listener too (GetConceptForVoiceRecWordIndex, 0x44e3cd).
// A change of Say to alone stays silent. Use the same name event as a microphone recognition.
function bindCalls(doc, voiceOptions) {
  const calls = doc.getElementById("babyz-say-calls");
  const panel = doc.getElementById("house-speech");
  if (!calls || !panel) return;
  function show() {
    if (!panelOpen(panel)) return;
    const listeners = voiceListeners(doc);
    calls.hidden = !listeners.length;
    calls.replaceChildren(...listeners.map(({id, text}) => {
      const button = doc.createElement("button");
      button.type = "button";
      button.textContent = "Call " + text;
      button.addEventListener("click", () => voiceOptions.words({ids: [id]}));
      return button;
    }));
  }
  panel.addEventListener("toggle", show);
  doc.addEventListener("babyz-room-enter", show);
  doc.addEventListener("babyz-house-visit", show);
  doc.addEventListener("babyz-house-reselect", show);
}

// The shared modules, from the game server.
async function loadShared() {
  const [capture, panel, i18n] = await Promise.all([import("/shared/browser-voice-capture.js"),
    import("/shared/browser-voice-panel.js"), import("/shared/browser-i18n.js")]);
  return {createBrowserVoiceCommands: capture.createBrowserVoiceCommands,
          createBrowserVoicePanel: panel.createBrowserVoicePanel, createBrowserI18n: i18n.createBrowserI18n};
}

// The catalog with Babyz's sentences in place of Petz 5's. The placeholders are handed back as themselves.
function babyzCatalog(createBrowserI18n) {
  const {t} = createBrowserI18n();
  const kept = {percent: "{percent}", detail: "{detail}"};
  return createBrowserI18n({messages: Object.fromEntries(OWN_TEXT.map(key => [key, t("babyz." + key, kept)]))});
}

// Dialog 242 is practice for the player. Compare the last ordinary recognition with the
// prompted word (UpdateVoiceRecPracticeDialog, 0x51d135), without starting a baby's lesson.
function microphonePractice(doc, words, state) {
  const dialog = doc.createElement("dialog"), title = doc.createElement("h2");
  dialog.className = "house-panel";
  title.textContent = "Voice Recognition Practice Mode";
  dialog.setAttribute("aria-label", title.textContent);
  const prompt = doc.createElement("p"), result = doc.createElement("p");
  prompt.setAttribute("aria-live", "polite");
  result.setAttribute("role", "status");
  const another = doc.createElement("button"), done = doc.createElement("button");
  another.type = done.type = "button";
  another.textContent = "Try another word";
  done.textContent = "Done";
  done.autofocus = true;
  let index = -1, tries = 0;
  function choose() {
    // The original redraws while the new place equals the old one (0x51d022).
    // Draw from the remaining places directly, including the single-word case.
    const skip = index >= 0 && words.length > 1;
    const place = Math.floor(Math.random() * (words.length - Number(skip)));
    index = skip && place >= index ? place + 1 : place;
    prompt.textContent = "Try speaking the word: " + words[index].text;
  }
  if (!state.enabled || state.engine !== "ready") prompt.textContent = "Enable Voice Commands before practicing.";
  else if (state.mic !== "on") prompt.textContent = "Turn on the microphone with Mic On, then choose Practice.";
  else if (!words.length) prompt.textContent = "This page has no words to practice.";
  else choose();
  another.hidden = index < 0;
  another.addEventListener("click", choose);
  done.addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => dialog.remove());
  dialog.append(title, prompt, result, another, done);
  if (doc.defaultView?.CSSStyleSheet && Array.isArray(doc.adoptedStyleSheets)) {
    const footer = doc.createElement("div");
    footer.className = "house-dialog-footer";
    footer.append(another, done);
    dialog.append(footer);
    classicFlowDialog(dialog, {heading: title, closeLabel: "Close window", buttons: [another, done], width: 340});
    done.classList.add("nd-default");
  }
  doc.body.append(dialog);
  dialog.showModal();
  function hear(ids) {
    if (index < 0 || !ids?.length) return;
    const heard = heardWord(words, ids), match = heard?.text === words[index].text;
    result.textContent = "Try " + tries++ + ": " + (heard ? "Recognized " + heard.text + "!" :
      "Failed to recognize anything.") + (match ? " Now let's try another word." : "");
    if (match) choose();
  }
  return {dialog, running: index >= 0, hear};
}

// Read the same in-memory pronunciations the baby uses. Looking up a word must never
// make the baby learn it, vary the choice or change a saved score.
function practiceHint({words, development}, index) {
  const phrase = words.heard.get(index);
  if (phrase?.id == null) return "Try this with a picture book.";
  const best = topicWord(words, phrase.concept, 0);
  if (!best) return "A sound is missing. Try showing the matching toy.";
  const stage = development[1];
  if (!stage) return "Still babbling. Choose Say to practice.";
  if (!best.strength) return "A new word. Choose Say to practice.";
  if (!phrase.entry.talk.some(([id]) => id === best.id)) {
    const other = phrase.entries.find(entry => entry.talk.some(([id]) => id === best.id));
    if (other?.words.length) return "More familiar with “" + other.words[0][1] + "”.";
  }
  if (!knowsWord(stage, best)) return "Still learning. Say it again after the reply.";
  return stage === 1 ? "Ready to try a syllable." : "Ready to use this word.";
}

function bindPractice(doc, select) {
  const panel = doc.getElementById("house-speech"), hint = doc.getElementById("babyz-say-progress");
  if (!panel || !hint) return;
  const audience = doc.getElementById("babyz-say-to"), babies = new Map();
  const yes = doc.getElementById("babyz-say-yes"), no = doc.getElementById("babyz-say-no");
  function update() {
    if (!panelOpen(panel)) return;
    const index = Number(select.value);
    const lines = [];
    let waiting = 0;
    function describe(speech, name = "") {
      if (!speech) return;
      let line = name + practiceHint(speech, index);
      if (speech.lesson) {
        const {word, turn} = speech.lesson;
        if (turn === "ready") line += " Choose Yes or No now for “" + word + "”.";
        else {
          waiting++;
          if (turn === "yes" || turn === "no") line += turn === "yes" ? " Heard Yes." : " Heard No.";
          line += " Wait for the baby to try “" + word + "”.";
        }
      }
      lines.push(line);
    }
    if (audience.hidden) {
      describe(doc.getElementById("babyz-storage")?.liveSpeech);
    } else {
      for (const {text, option} of voiceListeners(doc)) {
        if (audience.value && audience.value !== option.value) continue;
        describe(babies.get(option.value)?.liveSpeech, text + " — ");
      }
    }
    // An ordinary Yes or No still belongs to other listeners in a mixed group.
    yes.disabled = no.disabled = waiting > 0 && waiting === lines.length;
    const text = lines.join("\n");
    if (hint.textContent !== text) hint.textContent = text;
  }
  function listen(actor) {
    const section = actor.getElementById("babyz-storage");
    if (!section) return;
    babies.set(section.dataset.adoptionId, section);
    actor.addEventListener("babyz-lesson-turn", ({detail}) => {
      section.liveSpeech.lesson = detail.turn ? detail : null;
      update();
    });
    for (const type of ["babyz-development", "babyz-word-strength", "babyz-new-word"]) actor.addEventListener(type, update);
  }
  listen(doc);
  doc.addEventListener("babyz-bind-playmate", event => listen(event.detail.doc));
  panel.addEventListener("toggle", update);
  audience.addEventListener("change", update);
  select.addEventListener("change", update);
}

export async function bindBabyzVoice(doc, {view = globalThis, load = loadShared} = {}) {
  const data = doc.getElementById("babyz-voice-words"), button = doc.getElementById("babyz-mic-button");
  const line = doc.getElementById("babyz-voice");
  if (!data) return null;
  const phrases = [], words = voiceWords(JSON.parse(data.textContent), phrases);
  const application = babyzVoiceGame(doc, words);
  // The house can be opened from disk. Let the same word reach the baby even without a speech engine.
  const say = doc.getElementById("babyz-say");
  if (say) {
    bindCalls(doc, application.voiceOptions);
    for (const [concept, text] of [[3, "yes"], [4, "no"], [7, "shh"]]) {
      const word = words.find(w => w.concept === concept && w.text.toLowerCase() === text);
      if (!word) continue;
      const option = doc.getElementById("babyz-say-" + text);
      option.addEventListener("click", () => application.voiceOptions.words({ids: [word.id]}));
      option.hidden = say.hidden = false;
    }
    const select = doc.getElementById("babyz-say-word"), go = doc.getElementById("babyz-say-go");
    // A book also understands letters, numbers and shapes that have no baby pronunciation.
    if (doc.querySelector?.("[data-book-lessons]")) {
      phrases.push(...words.filter(word => word.concept >= 9 && word.concept <= 30));
    }
    if (select && go && phrases.length) {
      for (const word of phrases) {
        const option = doc.createElement("option");
        option.value = String(word.id);
        option.textContent = word.text;
        select.append(option);
      }
      go.addEventListener("click", () => application.voiceOptions.words({ids: [Number(select.value)]}));
      select.hidden = go.hidden = say.hidden = false;
      bindPractice(doc, select);
      const teach = doc.getElementById("babyz-teach");
      if (teach) {
        teach.addEventListener("click", () => application.voiceOptions.words({ids: [Number(select.value)], teach: true}));
        teach.hidden = false;
      }
    }
  }
  if (!button || !line || !voiceEngineCanRun(view)) return null;
  let shared;
  try {
    shared = await load();
  } catch {
    // A server without the shared voice files: the page goes on without the button.
    return null;
  }
  let practice;
  const microphone = {...application.voiceOptions, words(message) {
    if (!practice?.dialog.open) {
      if (Array.isArray(message?.ids) && message.ids.length) {
        const nameId = message.ids.findLast(id => id >= 1000 && id < 10000);
        const listener = nameId !== undefined ? voiceListeners(doc).find(row => row.id === nameId) : null;
        const word = heardWord(words, message.ids);
        const matched = listener && nameId === message.ids.at(-1)
          ? `${listener.text} (name)`
          : word?.text ?? null;
        const text = matched ? `Heard: \u201c${matched}\u201d` : null;
        if (text) doc.dispatchEvent(new CustomEvent("babyz-voice-feedback", {detail: {text}}));
      }
      return application.voiceOptions.words(message);
    }
    practice.hear(message.ids);
    return true;
  }};
  const voice = shared.createBrowserVoiceCommands({view, application: {voiceOptions: microphone},
    storageKey: BABYZ_VOICE_KEY, vocabularyPath: null});
  // The panel's Practice button opens the game's own exercise. The microphone
  // returns to the baby as soon as the dialog closes, including Escape.
  const panelVoice = {...voice, practice() {
    if (practice?.dialog.open) return;
    const state = voice.snapshot();
    // Volume changes come only at the threshold. End any loud sound already in progress.
    if (state.level > 2) application.voiceOptions.words({level: 0});
    practice = microphonePractice(doc, words, state);
  }};
  const panel = shared.createBrowserVoicePanel({container: doc.body, voice: panelVoice,
    i18n: babyzCatalog(shared.createBrowserI18n)});
  const bar = button.parentElement;
  const lit = bar.querySelector('img[data-mic-state="lit"]'), held = bar.querySelector('img[data-mic-state="pressed"]');
  const meter = Array.from(bar.querySelectorAll("img[data-mic-level]"));
  const heard = doc.getElementById("babyz-voice-heard");
  // The button's state as do_highlighting_detection and do_depression_detection set it: 0, 1 lit, 2 pressed.
  let state = 0, pointer = null, over = false;

  function render() {
    const s = voice.snapshot(), on = s.mic === "on", step = on ? meterStep(s.level) : 0;
    if (practice?.running && practice.dialog.open && (!on || !s.enabled || s.engine !== "ready")) practice.dialog.close();
    // draw_button_bar shows Mic_<corner>_L in state 1, and in state 0 while the microphone is on, and Mic_<corner>_D
    // in state 2. It shows the meter's frame of steps 1 to 8 and none at 0.
    lit.hidden = !(state === 1 || (state === 0 && on));
    held.hidden = state !== 2;
    for (const image of meter) image.hidden = Number(image.dataset.micLevel) !== step;
    button.setAttribute("aria-pressed", String(on));
    // Goal 36 checks IsMicOn before a named object can start a teaching conversation.
    if (say) say.dataset.mic = on ? "on" : "off";
  }
  function handFree() {
    // The bar acts only for a free hand (house-travel.mjs).
    const scene = doc.querySelector("section.house-room:not([hidden]) .scene");
    return !scene || (!scene.dataset.heldToy && !scene.querySelector('[data-held="true"]'));
  }
  async function press() {
    doc.dispatchEvent(new CustomEvent("babyz-house-bar-press"));
    let s = voice.snapshot();
    if (s.mic !== "off") {
      voice.micOff();
      return;
    }
    if (!s.enabled) {
      s = await voice.enable();
      // The original warns when it cannot connect; the panel also shows the first download's progress.
      if (s.engine !== "ready") panel.open();
      if (!s.enabled) return;
    }
    s = await voice.micOn();
    if (s.mic !== "on") panel.open();
  }

  button.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0 || !handFree()) return;
    pointer = event.pointerId;
    state = 2;
    render();
    void press();
  });
  button.addEventListener("pointerenter", () => {
    over = true;
    if (pointer === null && handFree()) {
      state = 1;
      render();
    }
  });
  button.addEventListener("pointerleave", () => {
    over = false;
    if (pointer === null) {
      state = 0;
      render();
    }
  });
  doc.addEventListener("pointerup", event => {
    if (event.pointerId !== pointer) return;
    pointer = null;
    state = over ? 1 : 0;
    render();
  });
  // Keyboard presses: Enter or Space on the button, which the original's mouse-only bar does not have.
  button.addEventListener("click", event => {
    if (event.detail === 0 && handFree()) void press();
  });
  doc.getElementById("babyz-voice-options").addEventListener("click", () => {
    // Close the Speak to Baby panel so the Voice Commands window stands clearly on top.
    closePanel(doc.getElementById("house-speech"));
    panel.open();
  });
  doc.addEventListener("babyz-voice-word", event => {
    heard.textContent = HEARD(event.detail.text);
  });
  voice.subscribe(render);
  button.hidden = false;
  line.hidden = false;
  const menuCommand = doc.getElementById("house-voice-commands-open");
  if (menuCommand) menuCommand.hidden = false;
  const optionsCommand = doc.getElementById("babyz-options-voice-commands");
  if (optionsCommand) optionsCommand.hidden = false;
  const practiceCommand = doc.getElementById("house-voice-practice-open");
  if (practiceCommand) {
    practiceCommand.hidden = false;
    practiceCommand.addEventListener("click", () => {
      closePanel(doc.getElementById("house-speech"));
      panelVoice.practice();
    });
  }
  render();
  return voice;
}

if (typeof document !== "undefined") void bindBabyzVoice(document, {view: window});
