// The Kitchen's two faucets share one water filmstrip and one looping recording (babyz/kitchen.md#sink-and-windows).
// Addresses are RVAs of Kitchen.env unless marked as Babyz.exe VAs.
// The branch at 0x4565 skips only the compressor. The faucets at 0x4735 run every active frame.
const UPDATE = 30;

export function bindKitchenSink(doc, clock = globalThis) {
  const svg = doc.getElementById("kitchen-sink");
  if (!svg) return;
  const scene = svg.closest(".scene"), section = scene.closest("section.house-room");
  const faucets = Array.from(scene.querySelectorAll("button[data-faucet]"));
  const sounds = JSON.parse(doc.getElementById("sink-audio").textContent);
  const frames = name => Array.from(svg.querySelectorAll(`[data-water-frame="${name}"]`));
  const start = frames("Water_Start"), flow = frames("Water_State1");
  const stop = [...frames("Water_Stop"), ...frames("Water_Dripping"), ...frames("Water_Fix")];
  const stopWithoutDrip = [...frames("Water_Stop"), ...frames("Water_Fix")];
  const dripDisabled = () => doc?.documentElement?.dataset?.babyzDisableFaucetDrip === "true";
  const queue = [];
  let shown = null, running = false, now = 0, flowAt = -1, dripAt = -1, timer = null, loop = null;

  const isOn = button => button.getAttribute("aria-pressed") === "true";
  function setFaucet(button, on) {
    button.setAttribute("aria-pressed", String(on));
    const image = svg.querySelector(`[data-faucet-on="${button.dataset.faucet}"]`);
    if (on) image.removeAttribute("display");
    else image.setAttribute("display", "none");
  }

  function startFlow() {
    loop = clock.playFoley(sounds, "flow", 0, "area");
    if (loop) loop.loop = true;
  }

  function show(frame) {
    shown?.setAttribute("display", "none");
    frame?.removeAttribute("display");
    shown = frame;
  }

  // Sprite_Bi_State_Alpo::RunUpdate refills an empty queue before testing the two linked faucets. switch_state
  // appends transition groups after any remaining frames (VAs 0x659883-0x659aa9, 0x6583e8-0x6585fc).
  function update() {
    now++;
    if (running && !queue.length) queue.push(...flow);
    const on = faucets.some(isOn);
    if (on !== running) {
      running = on;
      if (on) {
        queue.push(...start);
        clock.playFoley(sounds, "on", 0, "area");
        flowAt = now + 2;
        dripAt = -1;
      } else {
        const noDrip = dripDisabled();
        queue.push(...(noDrip ? stopWithoutDrip : stop));
        clock.playFoley(sounds, "off", undefined, "area");
        loop?.pause();
        loop = null;
        flowAt = -1;
        dripAt = noDrip ? -1 : now + 13;
      }
    }
    // The loop starts once the chosen update has passed. The drop sounds on its chosen update (0x4794-0x4921).
    if (flowAt !== -1 && now > flowAt) {
      startFlow();
      flowAt = -1;
    }
    if (dripAt !== -1 && dripDisabled()) dripAt = -1;
    if (now === dripAt) {
      clock.playFoley(sounds, "drip", undefined, "area");
      dripAt = -1;
    }
    if (queue.length) show(queue.shift());
    timer = running || queue.length || dripAt !== -1 ? clock.setTimeout(update, UPDATE) : null;
  }

  for (const button of faucets) {
    // The original restores each faucet's state separately (Sprite_Bi_State_Alpo::Init, VA 0x658de1).
    const key = "babyz:Kitchen:faucet:" + button.dataset.faucet;
    try {
      setFaucet(button, clock.localStorage.getItem(key) === "1");
    } catch {
      // A local page can run without storage.
    }
    function turn() {
      if (section?.hidden || scene.dataset.heldToy || scene.querySelector('[data-held="true"]')) return;
      setFaucet(button, !isOn(button));
      try {
        clock.localStorage.setItem(key, isOn(button) ? "1" : "0");
      } catch {
        // The faucet still works for this visit.
      }
      if (running === faucets.some(isOn)) return;
      clock.clearTimeout(timer);
      update();
    }
    button.addEventListener("pointerdown", event => {
      if (event.isPrimary && event.button === 0) turn();
    });
    // Keyboard and assistive activation have no pointer press.
    button.addEventListener("click", event => { if (!event.detail) turn(); });
  }

  // InitTempAlpo resumes the loop immediately if either faucet was on (0x5f47-0x5fc2). Entering a room
  // rebuilds the water, so a pending drip from the last visit cannot follow the player.
  function enter() {
    if (!faucets.some(isOn)) return;
    running = true;
    update();
    if (clock.navigator?.userActivation?.hasBeenActive !== false) startFlow();
    else {
      // A page reloaded with running water must wait for a gesture before playing audio.
      const unlock = () => {
        doc.removeEventListener("pointerdown", unlock);
        doc.removeEventListener("keydown", unlock);
        if (running && !loop && flowAt === -1) startFlow();
      };
      doc.addEventListener("pointerdown", unlock);
      doc.addEventListener("keydown", unlock);
    }
  }
  if (!section?.hidden) enter();
  if (section) {
    new clock.MutationObserver(() => {
      if (!section.hidden) return enter();
      clock.clearTimeout(timer);
      loop?.pause();
      loop = null;
      running = false;
      flowAt = dripAt = -1;
      queue.length = 0;
      show(null);
    }).observe(section, {attributes: true, attributeFilter: ["hidden"]});
  }
}

if (typeof document !== "undefined") bindKitchenSink(document, document.babyzSimClock ?? globalThis);
