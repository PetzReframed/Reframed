// Window regions use logical viewport pixels, including on scaled displays.
const maxRects = 512;
const controls = '[role="menubar"],[role="menu"],[role="dialog"],[role="alertdialog"],[data-native-popup],'
  + '[data-native-track-popup],[data-native-submenu-panel],[data-native-window-class]:not([data-petz-main-window]),'
  + 'button,input,select,textarea,a[href],[role="button"]';

function runs(mask, width, height, viewWidth, viewHeight) {
  const result = [];
  let previous = new Map();
  let current = new Map();
  for (let y = 0; y < height; y++) {
    current.clear();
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
    const recycled = previous;
    previous = current;
    current = recycled;
  }
  return result;
}

export function desktopInputRects(pixels, width, height, viewWidth, viewHeight, elements, mask = new Uint8Array(width * height)) {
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
  // Windows clips the displayed window to the same shape that receives input.
  // Track moving sprites at presentation speed and allow a small margin between updates.
  const clipsDrawing = view.__REFRAMED_WIN32_WINDOW_REGION__ === true;
  const columns = clipsDrawing ? 320 : 160, rows = clipsDrawing ? 240 : 120;
  const interval = clipsDrawing ? 24 : 125;
  const inputMask = new Uint8Array(columns * rows);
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
      if (clipsDrawing) {
        for (const canvas of doc.querySelectorAll('[data-petz-main-window] canvas[data-name-tags]')) {
          if (canvas.hidden || !canvas.petzNameTagBounds?.length || !canvas.getClientRects().length ||
              view.getComputedStyle(canvas).visibility !== 'visible') continue;
          const box = canvas.getBoundingClientRect();
          const scaleX = box.width / canvas.width, scaleY = box.height / canvas.height;
          for (const label of canvas.petzNameTagBounds) {
            const left = box.left + label.left * scaleX, top = box.top + label.top * scaleY;
            elements.push({left, top, right: left + label.width * scaleX, bottom: top + label.height * scaleY});
          }
        }
      }
      for (const node of doc.querySelectorAll(controls)) {
        if (!node.getClientRects().length || view.getComputedStyle(node).visibility !== 'visible') continue;
        elements.push(node.getBoundingClientRect());
      }
      const pixels = ctx.getImageData(0, 0, columns, rows).data;
      const rects = desktopInputRects(pixels, columns, rows, width, height, elements, inputMask);
      if (clipsDrawing) {
        // Keep eight source pixels around moving art at every presentation scale.
        // The transparency filter still clears keyed pixels inside this margin.
        const margin = Math.ceil(8 * Math.max(stageBox.width / stage.width, stageBox.height / stage.height));
        for (const rect of rects) {
          const [x, y, w, h] = rect;
          rect[0] = Math.max(0, x - margin);
          rect[1] = Math.max(0, y - margin);
          rect[2] = Math.min(width, x + w + margin) - rect[0];
          rect[3] = Math.min(height, y + h + margin) - rect[1];
        }
      }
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
