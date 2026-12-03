// Install in the Application's realm for an untimed sample. Each observation contains
// numbers only. The presenter receives the original patch and owns all of its buffers.
export default function installMotionVolumeCensus(capture, limit) {
  const original = capture.take;
  if (typeof original !== 'function' || !Number.isInteger(limit) || limit < 1) {
    throw Error('Motion census requires a capture and a positive patch limit.');
  }
  const patches = [];
  let calls = 0, error = null;
  // The renderer compares beforeClip === before to select lazy capture. Keep
  // that identity and forward inactive/null and delegated callbacks unchanged.
  const before = capture.before, clipDescriptor = Object.getOwnPropertyDescriptor(capture, 'beforeClip');
  const prepaint = new Map();
  let observations = 0;
  function intercept(actor, destination, rect, ...rest) {
    if (observations >= 10000) return before.call(this, actor, destination, rect, ...rest);
    observations++;
    const state = actor?.execution, table = state?.field0;
    const module = table?.module?.container ?? 'EXE', address = table?.rva ?? table?.address;
    // These are state candidates. Native module identity still decides which
    // +74 implementation a real actor dispatches to.
    const pet = /\.(cat|dog)$/i.test(module) || [0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address);
    const idle = pet && !(Number(state.flag4918)&255) && (state.field3d04===14 || state.field3d04===72);
    let key = module+'@'+address+(idle?' (14/72)':'');
    if (!prepaint.has(key) && prepaint.size >= 95) key = 'other tables';
    let row = prepaint.get(key);
    if (!row) prepaint.set(key, row = {requested:0, callbacks:0, callbackMs:0, logicalBgrBytes:0, logicalRows:0, immediate:0});
    row.requested++;
    const rows = Math.max(0, rect.fieldc-rect.field4), bytes = rows*Math.max(0, rect.field8-rect.field0)*3;
    const callback = before.call(this, actor, destination, rect, ...rest);
    if (typeof callback !== 'function') { row.immediate++; return callback; }
    let first = true;
    return function(...args) {
      if (!first) return callback.apply(this,args);
      first=false;
      const start=performance.now();
      try { return callback.apply(this,args); }
      finally { row.callbackMs+=performance.now()-start;row.callbacks++;row.logicalBgrBytes+=bytes;row.logicalRows+=rows; }
    };
  }
  const getClip = function() {const value=clipDescriptor.get.call(this);return value===before?intercept:value;};
  if (typeof before==='function' && clipDescriptor?.get && clipDescriptor.configurable) {
    capture.before=intercept;
    Object.defineProperty(capture,'beforeClip',{...clipDescriptor,get:getClip});
  }

  function union(a, b) {
    if (!a) return b;
    if (!b) return a;
    return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
  }
  function area(r) {
    return r ? Math.max(0, r[2] - r[0]) * Math.max(0, r[3] - r[1]) : 0;
  }
  function clip(r, bounds) {
    if (!r) return null;
    const intersection = [Math.max(r[0], bounds[0]), Math.max(r[1], bounds[1]),
      Math.min(r[2], bounds[2]), Math.min(r[3], bounds[3])];
    return area(intersection) ? intersection : null;
  }
  function sweep(r, dx, dy) {
    return r && union(r, [r[0] + dx, r[1] + dy, r[2] + dx, r[3] + dy]);
  }
  function describe(p, canvas) {
    const layers = [], buffers = new Set([p.owner.buffer]);
    const viewport = [0, 0, canvas.width, canvas.height];
    const patch = [p.x, p.y, p.x + p.width, p.y + p.height];
    let layerSweep = null, inkSweep = null, planeBytes = 0, cropPlaneBytes = 0, underlayCopyBytes = 0;
    let staticPlaneBytes = 0;
    for (const l of p.layers) {
      const bytes = l.mask.byteLength + l.color.byteLength + l.under.byteLength;
      for (const plane of [l.mask, l.color, l.under]) buffers.add(plane.buffer);
      if (!l.moving) { staticPlaneBytes += bytes; continue; }
      const {width, height, dx, dy, z} = l;
      const x = p.x + l.left, y = p.y + l.top;
      const rect = [x, y, x + width, y + height];
      let x0 = width, y0 = height, x1 = 0, y1 = 0, changed = 0, rows = 0, columns = 0;
      const seen = new Uint8Array(width);
      for (let j = 0; j < height; j++) {
        let touched = false;
        for (let i = 0; i < width; i++) {
          if (!l.mask[j * width + i]) continue;
          changed++; touched = true;
          if (!seen[i]) { seen[i] = 1; columns++; }
          x0 = Math.min(x0, i); x1 = Math.max(x1, i + 1);
        }
        if (touched) { rows++; y0 = Math.min(y0, j); y1 = j + 1; }
      }
      const ink = changed ? [x + x0, y + y0, x + x1, y + y1] : null;
      const inkPixels = area(ink), pixels = width * height;
      // A dense layer can retain its original underlay without a copy.
      const extraUnder = inkPixels < pixels ? inkPixels * 3 : 0;
      const endpoints = sweep(ink, dx, dy);
      layers.push({z, dx, dy, rect, ink, inkSweep: endpoints, changed, rows, columns, pixels, inkPixels,
        planeBytes: bytes, cropPlaneBytes: inkPixels * 7, extraUnderlayCopyBytes: extraUnder});
      layerSweep = union(layerSweep, sweep(rect, dx, dy)); inkSweep = union(inkSweep, endpoints);
      planeBytes += bytes; cropPlaneBytes += inkPixels * 7; underlayCopyBytes += extraUnder;
    }
    // The capture may already clip its patch to the source bitmap and canvas.
    // Keep raw endpoint bounds separately from bytes actually inside those limits.
    const visible = clip(patch, viewport), cropped = clip(inkSweep, patch);
    return {viewport, patch, layerSweep, inkSweep, layers, planeBytes, staticPlaneBytes, cropPlaneBytes,
      extraUnderlayCopyBytes: underlayCopyBytes, ownerBytes: p.owner.byteLength,
      ownerAndLayerBackingBytes: Array.from(buffers).reduce((n, b) => n + b.byteLength, 0),
      fullBaseBytes: area(patch) * 4, visibleBaseBytes: area(visible) * 4,
      cropBaseBytes: area(cropped) * 4, cropVisibleBaseBytes: area(clip(cropped, viewport)) * 4,
      cropOwnerBytes: area(cropped) * 2};
  }
  function stop() {
    if (capture.take === observe) capture.take = original;
    if (capture.before === intercept) capture.before=before;
    if (Object.getOwnPropertyDescriptor(capture,'beforeClip')?.get===getClip) Object.defineProperty(capture,'beforeClip',clipDescriptor);
    return {calls, patches, error,prepaint:{observations,limit:10000,byTable:Object.fromEntries(prepaint)}};
  }
  function observe(canvas, ...args) {
    const patch = original.call(this, canvas, ...args);
    calls++;
    if (patch) {
      try { patches.push(describe(patch, canvas)); }
      catch (cause) { error = String(cause); stop(); }
      if (patches.length === limit) stop();
    }
    return patch;
  }
  capture.take = observe;
  return stop;
}
