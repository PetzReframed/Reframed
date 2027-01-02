// Behavior Options for Babyz Reframed: autonomous Goals list with Enable All / Disable All,
// always-on core care locks, Started By The Game reactions, "?" info boxes, and (Reframed) Extra Options.
import {classicReframedMark} from "../shared/browser-classic-dialog-style.js";
import {
  BABYZ_BEHAVIOR_KEY,
  BABYZ_PREVENT_OFFLINE_DRIFT_KEY,
  BABYZ_PREVENT_OFFLINE_ILLNESS_KEY,
} from "./storage.mjs";

export const BABYZ_BEHAVIOR_GOALS = Object.freeze([
  Object.freeze({
    id: 0,
    group: "goals",
    name: "BabyGoalBabble",
    label: "Babble",
    locked: false,
    about: "Your baby turns toward you and babbles or practices sounds it knows.",
  }),
  Object.freeze({
    id: 2,
    group: "goals",
    name: "BabyGoalBringSpriteToSprite",
    label: "Bring Toy To Playmate",
    locked: false,
    about: "A friendly baby picks up a nearby toy and offers it as a gift to a playmate in the room.",
  }),
  Object.freeze({
    id: 4,
    group: "goals",
    name: "BabyGoalChaseSprite",
    label: "Chase Moving Toy Or Visitor",
    locked: false,
    about: "Your baby crawls or toddles after a moving toy, rolling ball, butterfly or visiting bunny.",
  }),
  Object.freeze({
    id: 5,
    group: "goals",
    name: "BabyGoalCry",
    label: "Cry",
    locked: false,
    about: "A hungry, tired, startled or uncomfortable baby cries for comfort or something it wants.",
  }),
  Object.freeze({
    id: 34,
    group: "goals",
    name: "BabyGoalSuckleSprite",
    label: "Drink Bottle Or Medicine",
    locked: true,
    about: "Babies always need to drink from a Milk Bottle, sippy cup or Medicine Dropper, so this cannot be turned off.",
  }),
  Object.freeze({
    id: 7,
    group: "goals",
    name: "BabyGoalEat",
    label: "Eat",
    locked: true,
    about: "Babies always need to eat offered and floor foods, so this cannot be turned off.",
  }),
  Object.freeze({
    id: 11,
    group: "goals",
    name: "BabyGoalFoodFight",
    label: "Food Fight",
    locked: false,
    about: "A playful or mischievous baby scoops food from a bowl on the floor and tosses it.",
  }),
  Object.freeze({
    id: 10,
    group: "goals",
    name: "BabyGoalFaceToFace",
    label: "Greet Playmate",
    locked: false,
    about: "Two babies in the same room approach each other and share a friendly or grumpy greeting.",
  }),
  Object.freeze({
    id: 13,
    group: "goals",
    name: "BabyGoalHoardSprites",
    label: "Hoard Toyz",
    locked: false,
    about: "An older baby gathers several toys together into a little pile.",
  }),
  Object.freeze({
    id: 14,
    group: "goals",
    name: "BabyGoalIdle",
    label: "Idle",
    locked: true,
    about: "This is what a baby does between other activities, so it cannot be turned off.",
  }),
  Object.freeze({
    id: 17,
    group: "goals",
    name: "BabyGoalLookAroundAtToys",
    label: "Look Around At Toyz",
    locked: false,
    about: "Your baby glances around the room to notice toys on the floor.",
  }),
  Object.freeze({
    id: 22,
    group: "goals",
    name: "BabyGoalPlayMusic",
    label: "Play Musical Toy",
    locked: false,
    about: "Your baby crawls over to tap keys, beat a drum or play a noisy musical toy.",
  }),
  Object.freeze({
    id: 21,
    group: "goals",
    name: "BabyGoalPlayBlocks",
    label: "Play With Blocks",
    locked: false,
    about: "Your baby takes blocks from the Block Bucket, stacks a tower or knocks one over.",
  }),
  Object.freeze({
    id: 23,
    group: "goals",
    name: "BabyGoalPlayWithSprite",
    label: "Play With Toy",
    locked: false,
    about: "Your baby picks up, shakes, hugs or plays with a toy in the room or offered in your hand.",
  }),
  Object.freeze({
    id: 20,
    group: "goals",
    name: "BabyGoalPictureBook",
    label: "Read Picture Book",
    locked: false,
    about: "Your baby sits beside a picture book and turns its pages.",
  }),
  Object.freeze({
    id: 32,
    group: "goals",
    name: "BabyGoalSleep",
    label: "Sleep",
    locked: true,
    about: "Babies always need to rest when tired or placed in the crib, so this cannot be turned off.",
  }),
  Object.freeze({
    id: 24,
    group: "goals",
    name: "BabyGoalPoop",
    label: "Soil Diaper",
    locked: false,
    about: "When unticked, your baby does not start a diaper-soiling pause on its own.",
  }),
  Object.freeze({
    id: 35,
    group: "goals",
    name: "BabyGoalTalkAboutSprite",
    label: "Talk About Toy",
    locked: false,
    about: "Your baby points at or holds up a toy and tries saying its word.",
  }),
  Object.freeze({
    id: 37,
    group: "goals",
    name: "BabyGoalThrowSpriteAtSprite",
    label: "Throw Toy",
    locked: false,
    about: "Your baby tosses a held toy across the room or toward a rival playmate.",
  }),
  Object.freeze({
    id: 38,
    group: "goals",
    name: "BabyGoalTryToStandAndWalk",
    label: "Try To Stand And Walk",
    locked: false,
    about: "A growing baby practices pulling up, balancing and taking steps.",
  }),
  Object.freeze({
    id: 39,
    group: "goals",
    name: "BabyGoalWantAndSeekSprite",
    label: "Want And Seek Toy",
    locked: false,
    about: "Your baby asks for a favorite toy or food and crawls over to look for it.",
  }),
  Object.freeze({
    id: 36,
    group: "goals",
    name: "BabyGoalTeach",
    label: "Word Lesson",
    locked: true,
    about: "Teaching words when you speak to your baby is a player interaction, so it cannot be turned off.",
  }),
  Object.freeze({
    id: 27,
    group: "started",
    name: "BabyGoalReactToMusic",
    label: "Dance To Music",
    locked: false,
    about: "Started when a record or musical toy plays. Untick to stop babies from interrupting play to dance.",
  }),
  Object.freeze({
    id: 16,
    group: "started",
    name: "BabyGoalInvestigateSprite",
    label: "Investigate Unfamiliar Toy",
    locked: false,
    about: "Started when your baby spots a toy it has not examined yet. Untick to skip automatic approaches.",
  }),
  Object.freeze({
    id: 25,
    group: "started",
    name: "BabyGoalReactToClothing",
    label: "React To Clothing",
    locked: false,
    about: "Started when you dress your baby in the Clothes Closet. Untick so clothes stay on without a reaction.",
  }),
  Object.freeze({
    id: 28,
    group: "started",
    name: "BabyGoalReactToNo",
    label: "React To Scolding",
    locked: false,
    about: "Started when you say No to your baby. Untick to skip the scolded reaction.",
  }),
  Object.freeze({
    id: 29,
    group: "started",
    name: "BabyGoalReactToSound",
    label: "React To Sound",
    locked: false,
    about: "Started when your baby hears speech or a sudden sound. Untick so your baby carries on undisturbed.",
  }),
]);

const LOCKED_GOAL_IDS = new Set(BABYZ_BEHAVIOR_GOALS.filter(goal => goal.locked).map(goal => goal.id));
const UNLOCKED_GOAL_IDS = new Set(BABYZ_BEHAVIOR_GOALS.filter(goal => !goal.locked).map(goal => goal.id));

export const BABYZ_BEHAVIOR_EXTRA_SWITCHES = Object.freeze([
  Object.freeze({
    name: "preventOfflineIllness",
    storageKey: BABYZ_PREVENT_OFFLINE_ILLNESS_KEY,
    labelKey: "babyz.behavior.preventOfflineIllness",
    infoKey: "babyz.behavior.info.preventOfflineIllness",
  }),
  Object.freeze({
    name: "preventOfflineDrift",
    storageKey: BABYZ_PREVENT_OFFLINE_DRIFT_KEY,
    labelKey: "babyz.behavior.preventOfflineDrift",
    infoKey: "babyz.behavior.info.preventOfflineDrift",
  }),
]);

function normalizeOffIds(list) {
  if (!Array.isArray(list)) return [];
  const valid = new Set();
  for (const id of list) {
    if (Number.isInteger(id) && UNLOCKED_GOAL_IDS.has(id) && !LOCKED_GOAL_IDS.has(id)) valid.add(id);
  }
  return [...valid].sort((a, b) => a - b);
}

export function createBabyzBehaviorSettings({storage = null, doc = null} = {}) {
  let off = new Set();
  const switches = {
    preventOfflineIllness: false,
    preventOfflineDrift: false,
  };

  try {
    const raw = storage?.getItem?.(BABYZ_BEHAVIOR_KEY) ?? null;
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      off = new Set(normalizeOffIds(parsed?.off));
    }
    for (const item of BABYZ_BEHAVIOR_EXTRA_SWITCHES) {
      switches[item.name] = storage?.getItem?.(item.storageKey) === "true";
    }
  } catch {
    off = new Set();
  }

  const listeners = new Set();

  function snapshot() {
    return {
      off: [...off].sort((a, b) => a - b),
      switches: {...switches},
    };
  }

  function apply(next) {
    const nextOff = normalizeOffIds(next?.off ?? [...off]);
    off = new Set(nextOff);
    try {
      storage?.setItem?.(BABYZ_BEHAVIOR_KEY, JSON.stringify({version: 1, off: nextOff}));
    } catch {
      // Keep session goal selection when storage throws.
    }
    if (next?.switches && typeof next.switches === "object") {
      for (const item of BABYZ_BEHAVIOR_EXTRA_SWITCHES) {
        if (typeof next.switches[item.name] === "boolean") {
          switches[item.name] = next.switches[item.name];
          try {
            storage?.setItem?.(item.storageKey, String(switches[item.name]));
          } catch {
            // Keep session extra switch when storage throws.
          }
        }
      }
    }
    const current = snapshot();
    for (const listener of [...listeners]) listener(current);
    return current;
  }

  const isGoalAllowed = id => !off.has(id);
  const controller = Object.freeze({
    snapshot,
    apply,
    isGoalAllowed,
    get switches() { return {...switches}; },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  });

  if (doc) {
    doc.babyzBehaviorAllowed = isGoalAllowed;
    doc.babyzBehaviorSettings = controller;
  }
  return controller;
}

export function buildBabyzBehaviorPanel({behavior, i18n, browserLatestWrites}) {
  const {t} = i18n;
  const writes = browserLatestWrites(value => behavior.apply(value));

  return {
    title: () => t("behavior.title"),
    async build(p, {node, footer, isActive, close}) {
      let initial = null;
      let edited = false;
      let cancel = false;
      const goalBoxes = new Map();
      const switchBoxes = new Map();
      const lockedBoxes = new Set();
      const bulkButtons = [];

      const currentValues = () => ({
        off: [...goalBoxes.entries()].filter(([, box]) => !box.checked).map(([id]) => id),
        switches: Object.fromEntries([...switchBoxes.entries()].map(([name, box]) => [name, box.checked])),
      });

      const changed = control => {
        if (!isActive() || control.disabled || p.closing || !initial) return;
        edited = true;
        void writes.write(currentValues()).then(
          () => { if (isActive()) p.error.textContent = ""; },
          error => { if (isActive()) p.error.textContent = String(error?.message ?? error); },
        );
      };

      let marks = 0;
      function checkRow(parent, label, port = false) {
        const row = node("label");
        const box = node("input");
        const text = node("span", label);
        box.type = "checkbox";
        box.style.font = "inherit";
        box.disabled = true;
        box.setAttribute("aria-label", label);
        Object.assign(row.style, {display: "flex", alignItems: "center", gap: "4px", margin: "4px 0"});
        row.appendChild(box);
        row.appendChild(text);
        if (port) {
          const mark = classicReframedMark(node, t("dialog.reframed"), "babyz-behavior-reframed-" + (++marks));
          row.appendChild(mark);
          row.dataset.reframed = "true";
          box.setAttribute("aria-describedby", mark.id);
        }
        parent.appendChild(row);
        box.addEventListener("change", () => changed(box));
        return {row, box, text};
      }

      let notes = 0;
      function infoButton(row, parent, name, lines) {
        const btn = node("button", "?");
        const box = node("div");
        const id = "babyz-behavior-info-" + (++notes);
        btn.type = "button";
        btn.className = "nd-push";
        btn.dataset.behaviorInfo = "true";
        btn.setAttribute("aria-label", t("behavior.infoButton", {name}));
        btn.setAttribute("aria-expanded", "false");
        btn.setAttribute("aria-controls", id);
        Object.assign(btn.style, {
          flex: "none",
          width: "17px",
          height: "15px",
          minWidth: "0",
          marginLeft: row.dataset.reframed === "true" ? "0" : "auto",
          padding: "0",
          lineHeight: "13px",
        });
        box.id = id;
        box.dataset.behaviorAbout = "true";
        box.hidden = true;
        Object.assign(box.style, {
          display: "none",
          margin: "0 0 4px 21px",
          padding: "2px 4px",
          background: "#ffffe1",
          border: "1px solid #000",
        });
        for (const line of lines) box.appendChild(node("div", line));
        btn.addEventListener("click", event => {
          event.preventDefault();
          const open = box.hidden;
          box.hidden = !open;
          box.style.display = open ? "block" : "none";
          btn.setAttribute("aria-expanded", String(open));
        });
        row.appendChild(btn);
        parent.appendChild(box);
        return box;
      }

      Object.assign(p.dialog.style, {width: "430px", maxHeight: "min(620px, var(--nd-options-height, 100%))"});
      Object.assign(p.body.style, {display: "flex", flexDirection: "column"});

      const intro = node("p", t("babyz.behavior.note"));
      intro.style.flex = "none";
      p.body.appendChild(intro);

      const goalsGroup = node("fieldset");
      Object.assign(goalsGroup.style, {display: "flex", flexDirection: "column", flex: "1 1 auto", minHeight: "180px", margin: "0 0 8px"});
      goalsGroup.appendChild(node("legend", t("behavior.goals")));
      p.body.appendChild(goalsGroup);

      const bulkRow = node("div");
      Object.assign(bulkRow.style, {display: "flex", gap: "6px", margin: "2px 0 6px", flex: "none"});
      for (const [label, on] of [[t("behavior.enableAll"), true], [t("behavior.disableAll"), false]]) {
        const btn = node("button", label);
        btn.type = "button";
        btn.className = "nd-push";
        btn.disabled = true;
        btn.dataset.behaviorAll = on ? "on" : "off";
        Object.assign(btn.style, {height: "23px", minWidth: "75px", padding: "0 8px"});
        btn.addEventListener("click", () => {
          if (!isActive() || btn.disabled || p.closing || !initial) return;
          for (const box of goalBoxes.values()) {
            if (!lockedBoxes.has(box)) box.checked = on;
          }
          changed(btn);
        });
        bulkRow.appendChild(btn);
        bulkButtons.push(btn);
        p.controls.push({element: btn, allowed: () => initial !== null});
      }
      goalsGroup.appendChild(bulkRow);

      const list = node("div");
      list.className = "nd-scroll";
      list.dataset.behaviorList = "babyz";
      Object.assign(list.style, {flex: "1 1 auto", minHeight: "140px", maxHeight: "260px", overflowY: "auto"});
      goalsGroup.appendChild(list);

      let currentPart = "goals";
      for (const goal of BABYZ_BEHAVIOR_GOALS) {
        if (goal.group !== currentPart) {
          currentPart = goal.group;
          const head = node("div", t("behavior.group." + currentPart));
          head.dataset.behaviorGroup = currentPart;
          Object.assign(head.style, {fontWeight: "bold", margin: "10px 0 2px"});
          list.appendChild(head);
        }
        const {row, box, text} = checkRow(list, goal.label, false);
        box.dataset.behaviorGoal = String(goal.id);
        box.checked = true;
        row.title = goal.name;
        goalBoxes.set(goal.id, box);
        if (goal.locked) {
          lockedBoxes.add(box);
          row.dataset.behaviorLocked = "true";
          text.className = "nd-disabled";
        }
        infoButton(row, list, goal.label, [goal.about]);
        p.controls.push({element: box, allowed: () => initial !== null && !goal.locked});
      }

      const extraGroup = node("fieldset");
      extraGroup.dataset.behaviorReframed = "all";
      Object.assign(extraGroup.style, {flex: "none", margin: "0 0 8px"});
      extraGroup.appendChild(node("legend", t("behavior.extraOptions")));
      for (const item of BABYZ_BEHAVIOR_EXTRA_SWITCHES) {
        const label = t(item.labelKey);
        const {row, box} = checkRow(extraGroup, label, true);
        box.dataset.behaviorSwitch = item.name;
        switchBoxes.set(item.name, box);
        infoButton(row, extraGroup, label, [t(item.infoKey)]);
        p.controls.push({element: box, allowed: () => initial !== null});
      }
      p.body.appendChild(extraGroup);

      const setEnabled = on => {
        for (const box of goalBoxes.values()) box.disabled = !on || lockedBoxes.has(box);
        for (const box of switchBoxes.values()) box.disabled = !on;
        for (const btn of bulkButtons) btn.disabled = !on;
      };

      footer(p, {cancel: true, cancelLabel: t("behavior.cancel")});

      p.dismiss = () => {
        if (!isActive() || p.closing) return;
        cancel = true;
        return close();
      };
      p.beforeClose = () => {
        setEnabled(false);
        p.dialog.setAttribute("aria-busy", "true");
        return cancel && edited ? writes.write(initial) : writes.flush();
      };
      p.closeFailed = () => {
        cancel = false;
        setEnabled(initial !== null);
        p.dialog.setAttribute("aria-busy", "false");
      };

      await writes.flush();
      const snap = await behavior.snapshot();
      if (!isActive()) return;
      for (const [id, box] of goalBoxes) box.checked = !snap.off.includes(id);
      for (const [name, box] of switchBoxes) box.checked = Boolean(snap.switches?.[name]);
      initial = snap;
      setEnabled(true);
    },
  };
}
