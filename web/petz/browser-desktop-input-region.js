// Linux window input regions use logical viewport pixels, including on scaled displays.
const columns = 160;
const rows = 120;
const maxRects = 512;
const interval = 125;
const controls = '[role="menubar"],[role="menu"],[role="dialog"],[role="alertdialog"],[data-native-popup],'
  + '[data-native-track-popup],[data-native-submenu-panel],[data-native-window-class]:not([data-petz-main-window]),'
  + 'button,input,select,textarea,a[href],[role="button"]';

function runs(mask, width, height, viewWidth, viewHeight) {
  const result = [];
  let previous = new Map();
  for (let y = 0; y < height; y++) {
    const current = new Map();
    for (let x = 0; x < width;) {
      if (!mask[y * width + x]) { x++; continue; }
      const left = x++;
      while (x < width && mask[y * width + x]) x++;
      const key = left * (width + 1) + x;
      const top = Math.floor(y * viewHeight / height);
      const bottom = Math.ceil((y + 1) * viewHeight / height);
      const region = previous.get(key);
      if (region) region[3] = bottom - region[1];
      else {
        const start = Math.floor(left * viewWidth / width);
        const rect = [start, top, Math.ceil(x * viewWidth / width) - start, bottom - top];
        result.push(rect);
        if (result.length > maxRects) return null;
        current.set(key, rect);
      }
      if (region) current.set(key, region);
    }
    previous = current;
  }
  return result;
}

export function desktopInputRects(pixels, width, height, viewWidth, viewHeight, elements) {
  let mask = new Uint8Array(width * height);
  for (let i = 0; i < mask.length; i++) {
    const p = i * 4;
    mask[i] = pixels[p + 3] !== 0 && (pixels[p] !== 1 || pixels[p + 1] !== 254 || pixels[p + 2] !== 3);
  }
  for (const box of elements) {
    const left = Math.max(0, Math.floor(box.left * width / viewWidth));
    const right = Math.min(width, Math.ceil(box.right * width / viewWidth));
    const bottom = Math.min(height, Math.ceil(box.bottom * height / viewHeight));
    if (left >= right) continue;
    for (let y = Math.max(0, Math.floor(box.top * height / viewHeight)); y < bottom; y++)
      mask.fill(1, y * width + left, y * width + right);
  }
  for (;;) {
    const result = runs(mask, width, height, viewWidth, viewHeight);
    if (result) return result;
    // Coarsen an unusually fragmented frame without dropping small actors or controls.
    const nextWidth = Math.ceil(width / 2), nextHeight = Math.ceil(height / 2);
    const next = new Uint8Array(nextWidth * nextHeight);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++)
      if (mask[y * width + x]) next[(y >> 1) * nextWidth + (x >> 1)] = 1;
    mask = next;
    width = nextWidth;
    height = nextHeight;
  }
}

export function startDesktopInputRegion(workspace, view) {
  const doc = workspace.ownerDocument;
  const sample = doc.createElement('canvas');
  sample.width = columns;
  sample.height = rows;
  const ctx = sample.getContext('2d', {willReadFrequently: true});
  const abort = new AbortController();
  let lastBody, timer;
  async function publish() {
    let delay = interval;
    try {
      const width = view.innerWidth, height = view.innerHeight;
      if (!width || !height) return;
      const stage = workspace.querySelector('[data-petz-main-window] canvas');
      if (!stage || !stage.width || !stage.height) return;
      const stageBox = stage.getBoundingClientRect();
      const sx = columns / width, sy = rows / height;
      ctx.clearRect(0, 0, columns, rows);
      ctx.drawImage(stage, stageBox.left * sx, stageBox.top * sy, stageBox.width * sx, stageBox.height * sy);
      const elements = [];
      for (const node of doc.querySelectorAll(controls)) {
        if (!node.getClientRects().length || view.getComputedStyle(node).visibility !== 'visible') continue;
        elements.push(node.getBoundingClientRect());
      }
      const pixels = ctx.getImageData(0, 0, columns, rows).data;
      const rects = desktopInputRects(pixels, columns, rows, width, height, elements);
      const body = JSON.stringify({width, height, rects});
      if (body !== lastBody) {
        const reply = await view.fetch('/__desktop/background/input', {
          method: 'POST', headers: {'Content-Type': 'application/json'}, body, signal: abort.signal,
        });
        if (reply.ok) lastBody = body;
        else delay = 1000;
      }
    } catch {
      delay = 1000;
    } finally {
      if (!abort.signal.aborted) timer = view.setTimeout(publish, delay);
    }
  }
  // The native enter navigation must run before the first region reaches the host.
  timer = view.setTimeout(publish, interval);
  return () => { abort.abort(); view.clearTimeout(timer); };
}
