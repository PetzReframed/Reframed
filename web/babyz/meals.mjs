// The meals of the Kitchen's feeding loop (babyz/feeding.md#the-feeding-loop-in-the-browser). The page keeps the
// baby's fullness, fatness and time of the last meal on #baby-care, whose data attributes the preparer fills, and shows
// the fullness there. Each babyz-meal event applies BabySprite::BabyJustAteSomething to them and hands the new values
// on in a babyz-care-fields event, which the page's storage writes into the baby's save (babyz/storage.md).
export function babyJustAteSomething(care, flavor, rand15, now) {
  // Fullness +4, then fatness +3, or for flavor 5 +1 when percentChance(50) passes and otherwise nothing, then time()
  // as the last meal time (Babyz.exe 0x5a19e4-0x5a1abd). Increment keeps both values from 0 to 100.
  const clamp = value => Math.max(0, Math.min(100, value));
  const fatter = flavor === 5 ? Number((rand15() >> 2) % 100 < 50) : 3;
  return {fullness: clamp(care.fullness + 4), fatness: clamp(care.fatness + fatter), lastMealTime: now};
}

export function bindMeals(doc, clock = globalThis) {
  // Each playmate eats and saves through its own document, which follows the baby between rooms.
  if (!doc.mainDocument) doc.addEventListener("babyz-bind-playmate", ({detail}) => bindMeals(detail.doc, clock));
  const output = doc.getElementById("baby-care");
  if (!output) return;
  const show = () => { output.textContent = `Fullness: ${output.dataset.fullness}`; };
  doc.addEventListener("babyz-meal", event => {
    const {fullness, fatness, lastMealTime} = output.dataset;
    const fed = babyJustAteSomething({fullness: Number(fullness), fatness: Number(fatness),
                                      lastMealTime: Number(lastMealTime)}, event.detail.flavor,
                                     () => Math.floor(clock.Math.random() * 32768), Math.floor(clock.Date.now() / 1000));
    for (const [name, value] of Object.entries(fed)) output.dataset[name] = String(value);
    show();
    doc.dispatchEvent(new CustomEvent("babyz-care-fields", {detail: fed}));
  });
  show();
}

if (typeof document !== "undefined") bindMeals(document);
