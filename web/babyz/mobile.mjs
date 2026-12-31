// Nursery mobile RunClicks queues Spin twice followed by Normal.
const button = document.getElementById("spin-mobile");
if (button) {
  const timers = button.closest(".scene")?.babyzTimers ?? globalThis;
  const normal = document.querySelectorAll('[data-mobile-frame="normal"]');
  const spin = document.querySelectorAll('[data-mobile-frame="spin"]');
  const sequence = [...spin, ...spin, ...normal];
  let playing = false;
  let current = normal[0];
  button.addEventListener("click", () => {
    if (playing) return;
    playing = true;
    document.dispatchEvent(new Event("babyz-mobile-spin"));
    let index = 0;
    function advance() {
      current.hidden = true;
      current = sequence[index++];
      current.hidden = false;
      if (index < sequence.length) timers.setTimeout(advance, 30);
      else playing = false;
    }
    advance();
  });
}
