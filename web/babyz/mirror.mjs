// The glass of the Clothes Closet's mirror (babyz/rooms.md#the-mirror-on-the-pages). Mirror::Draw fills it with the
// strip of the screen 215 pixels to its left, flipped left to right (Clothes Closet RVA 0x1455-0x14ea), and Oberon::Run
// takes that strip each time the room is drawn (VA 0x5f3347-0x5f33e5). The room's image holds the strip without what
// moves. The scene's drawings show over it in #mirror-image (tools/babyz/mirror.py) through <use> elements, which
// follow a drawing's changes by themselves. Their order is the one the scene draws them in (web/babyz/draw-order.mjs).
const SVG = "http://www.w3.org/2000/svg", NAMED = "mirrored-";

export function bindMirror(doc) {
  const image = doc.getElementById("mirror-image"), glass = image?.ownerSVGElement, scene = glass?.parentNode;
  if (!scene) return;
  const [left, right] = image.dataset.strip.split(",").map(Number);
  // A closet away from the strip would only add its pictures to the page a second time.
  const near = ({dataset: {drop}}) => {
    const [from, , to] = drop?.split(",").map(Number) ?? [left, 0, right];
    return from < right && left < to;
  };
  const uses = new Map();
  let named = 0, order = "";
  function reflect() {
    const drawings = Array.from(scene.children).filter(node => node.localName === "svg" && node !== glass &&
      near(node)).sort((a, b) => a.style.zIndex - b.style.zIndex);
    for (const drawing of uses.keys()) if (!drawings.includes(drawing)) uses.delete(drawing);
    for (const drawing of drawings) {
      if (uses.has(drawing)) continue;
      // A copy of a toy's drawing comes with the name of the drawing it was made from.
      if (!drawing.id || drawing.id.startsWith(NAMED)) drawing.id = NAMED + named++;
      const use = doc.createElementNS(SVG, "use");
      use.setAttribute("href", `#${drawing.id}`);
      uses.set(drawing, use);
    }
    const now = drawings.map(drawing => drawing.id).join(" ");
    if (now === order) return;
    order = now;
    image.replaceChildren(...drawings.map(drawing => uses.get(drawing)));
  }
  reflect();
  new MutationObserver(reflect).observe(scene, {childList: true});
  scene.addEventListener("babyz-draw-order-changed", reflect);
}

if (typeof document !== "undefined") bindMirror(document);
