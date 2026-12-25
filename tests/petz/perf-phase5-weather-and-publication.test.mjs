import assert from 'node:assert/strict';
import test from 'node:test';
import { createNativeWasmKernels, nativeWasmKernels, nativeWasmKernelsLoaded } from '../../web/petz/native-wasm-kernels.js';
import { rareWeatherShader } from '../../web/petz/native-rare-weather-drawing.js';
import { registerNativeScenePropTables } from '../../web/petz/native-kitchen-prop-tables.js';
import { composeBrowserFrameMotion } from '../../web/petz/browser-frame-motion.js';
import { createBrowserFrameGpu } from '../../web/petz/browser-frame-gpu.js';
import { createBrowserFrameDisplay } from '../../web/petz/browser-frame-display.js';

let nativeGetImageDataCalls = 0;
const nativeMethod = method => new Proxy(method, {});
class MockImageData {
  #colorSpace = 'srgb';
  constructor(dataOrW, wOrH, hOpt) {
    if (typeof dataOrW === 'number') {
      this.width = dataOrW;
      this.height = wOrH;
      this.data = new Uint8ClampedArray(dataOrW * wOrH * 4);
    } else {
      this.data = dataOrW;
      this.width = wOrH;
      this.height = hOpt;
    }
  }
  get colorSpace() { return this.#colorSpace; }
}
class MockOffscreen2D {
  constructor(canvas) {
    this.canvas = canvas;
    this._buf = new Uint8ClampedArray(canvas.width * canvas.height * 4);
  }
}
Object.assign(MockOffscreen2D.prototype, {
  createImageData: nativeMethod(function (w, h) { return new MockImageData(w, h); }),
  putImageData: nativeMethod(function (img, dx, dy) {
    if (this._buf.length !== this.canvas.width * this.canvas.height * 4) {
      this._buf = new Uint8ClampedArray(this.canvas.width * this.canvas.height * 4);
    }
    for (let r = 0; r < img.height; r++) {
      const src = r * img.width * 4;
      const dst = ((dy + r) * this.canvas.width + dx) * 4;
      this._buf.set(img.data.subarray(src, src + img.width * 4), dst);
    }
  }),
  getImageData: nativeMethod(function (x, y, w, h) {
    nativeGetImageDataCalls++;
    const out = new Uint8ClampedArray(w * h * 4);
    for (let r = 0; r < h; r++) {
      const src = ((y + r) * this.canvas.width + x) * 4;
      out.set(this._buf.subarray(src, src + w * 4), r * w * 4);
    }
    return new MockImageData(out, w, h);
  }),
});
class MockOffscreenCanvas {
  constructor(w, h) { this.width = w; this.height = h; this._ctx = null; }
  getContext(kind) {
    if (kind !== '2d') return null;
    return this._ctx ??= new MockOffscreen2D(this);
  }
}
globalThis.OffscreenCanvas = MockOffscreenCanvas;
globalThis.OffscreenCanvasRenderingContext2D = MockOffscreen2D;
const { createBrowserWorkerCanvases, WORKER_CANVAS } = await import('../../web/petz/browser-worker-canvas.js');

function referenceRareWeatherShade(pixels, info, origin, rect, mode, night, light, wind, bounds, copy = null, before = null) {
  const fog = mode === 'fog';
  const red = fog ? (night ? 108 : 210) : 24 + light * 165;
  const green = fog ? (night ? 133 : 223) : 39 + light * 170;
  const blue = fog ? (night ? 161 : 229) : 71 + light * 180;
  const minX = Math.max(-origin.x, bounds?.field0 ?? -origin.x);
  const minY = Math.max(-origin.y, bounds?.field4 ?? -origin.y);
  const maxX = Math.min(info.width - origin.x, bounds?.field8 ?? info.width);
  const maxY = Math.min(info.height - origin.y, bounds?.fieldc ?? info.height);
  const rowStart = y => (info.topDown ? y + origin.y : info.height - 1 - y - origin.y) * info.stride;
  const density = (x, y) => {
    const far = (y - 232 - 38 * Math.sin((x + wind) / 152) - 14 * Math.sin((x + wind) / 67)) / 147;
    const near = (y - 414 - 36 * Math.cos((x + wind * 1.6) / 121) - 19 * Math.sin((x + wind * 1.6) / 77)) / 56;
    return 0.07 + 0.57 * Math.max(0, 1 - y / 690) + 0.28 / (1 + far * far) + 0.21 / (1 + near * near);
  };
  const target = copy ?? pixels;
  const left = copy ? rect.field0 : Math.max(minX, rect.field0);
  const right = copy ? rect.field8 : Math.min(maxX, rect.field8);
  const top = copy ? rect.field4 : Math.max(minY, rect.field4);
  const bottom = copy ? rect.fieldc : Math.min(maxY, rect.fieldc);
  for (let y = top; y < bottom; y++) {
    let i = copy ? (y - top) * (right - left) * 3 : rowStart(y) + (left + origin.x) * 3;
    const storm = 0.14 + 0.34 * Math.max(0, 1 - y / 780);
    for (let x = left; x < right;) {
      const grid = x & ~31;
      const end = fog ? Math.min(grid + 32, right) : right;
      const a = fog ? Math.round(density(grid, y) * 256) : Math.round(storm * 256);
      const delta = fog ? Math.round(density(grid + 32, y) * 256) - a : 0;
      for (; x < end; x++, i += 3) {
        if (before) {
          const j = ((y - top) * (right - left) + x - left) * 3;
          if (target[i] === before[j] && target[i + 1] === before[j + 1] && target[i + 2] === before[j + 2]) continue;
        }
        const alpha = a + ((delta * (x - grid) + 16) >> 5);
        const keep = 256 - alpha;
        target[i] = (target[i] * keep + blue * alpha + 128) >> 8;
        target[i + 1] = (target[i + 1] * keep + green * alpha + 128) >> 8;
        target[i + 2] = (target[i + 2] * keep + red * alpha + 128) >> 8;
      }
    }
  }
}

test('WASM SIMD and scalar rare weather shaders match JS reference byte-for-byte including clipped scenery fixtures', async () => {
  await nativeWasmKernelsLoaded;
  const scalar = await createNativeWasmKernels({ simd: false });
  assert.equal(nativeWasmKernels.ready, true);
  assert.ok(scalar?.ready);

  const width = 224, height = 96, stride = width * 3 + 4;
  const origin = { x: 64, y: 0 };
  const bounds = { field0: -64, field4: 0, field8: width - 64, fieldc: height };
  let seed = 0x51a7e;
  const nextByte = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed >>> 24;
  };
  const basePixels = new Uint8Array(stride * height);
  for (let i = 0; i < basePixels.length; i++) basePixels[i] = nextByte();

  for (const topDown of [false, true]) {
    const info = { width, height, bitsPerPixel: 24, stride: topDown ? width * 3 : stride, topDown };
    for (const [mode, night, light, wind] of [
      ['fog', false, 0, 35],
      ['fog', true, 0, 125],
      ['thunderstorm', false, 0, 0],
      ['thunderstorm', true, 0.673, 0],
    ]) {
      for (const rect of [
        bounds,
        { field0: -51, field4: 7, field8: 93, fieldc: 71 },
      ]) {
        const expected = basePixels.slice();
        referenceRareWeatherShade(expected, info, origin, rect, mode, night, light, wind, bounds);

        // SIMD WASM path
        const gotSimd = basePixels.slice();
        const surfaceSimd = {
          bitmapForSurface: () => 1,
          describeBitmap: () => info,
          bitmapPixels: () => gotSimd,
          bitmapOriginForSurface: () => origin,
        };
        rareWeatherShader(surfaceSimd, {}, mode, night, light, wind, bounds)(rect);
        assert.deepEqual(gotSimd, expected, `SIMD mismatch for ${mode} topDown=${topDown}`);

        // Scalar WASM path
        const savedFog = nativeWasmKernels.shadeWeatherFogRect;
        const savedStorm = nativeWasmKernels.shadeWeatherStormRect;
        const savedReserve = nativeWasmKernels.reserve;
        try {
          nativeWasmKernels.shadeWeatherFogRect = scalar.shadeWeatherFogRect;
          nativeWasmKernels.shadeWeatherStormRect = scalar.shadeWeatherStormRect;
          nativeWasmKernels.reserve = scalar.reserve;
          const gotScalar = basePixels.slice();
          const surfaceScalar = {
            bitmapForSurface: () => 1,
            describeBitmap: () => info,
            bitmapPixels: () => gotScalar,
            bitmapOriginForSurface: () => origin,
          };
          rareWeatherShader(surfaceScalar, {}, mode, night, light, wind, bounds)(rect);
          assert.deepEqual(gotScalar, expected, `Scalar WASM mismatch for ${mode} topDown=${topDown}`);

          // JS fallback path
          nativeWasmKernels.ready = false;
          const gotJs = basePixels.slice();
          const surfaceJs = {
            bitmapForSurface: () => 1,
            describeBitmap: () => info,
            bitmapPixels: () => gotJs,
            bitmapOriginForSurface: () => origin,
          };
          rareWeatherShader(surfaceJs, {}, mode, night, light, wind, bounds)(rect);
          assert.deepEqual(gotJs, expected, `JS fallback mismatch for ${mode} topDown=${topDown}`);
        } finally {
          nativeWasmKernels.ready = true;
          nativeWasmKernels.shadeWeatherFogRect = savedFog;
          nativeWasmKernels.shadeWeatherStormRect = savedStorm;
          nativeWasmKernels.reserve = savedReserve;
        }
      }

      // Clipped beforeFixture parity against unclipped full-room beforeFixture
      const propBounds = { field0: 12, field4: 18, field8: 49, fieldc: 55 };
      const paintProp = (buf) => {
        const rowStart = y => (info.topDown ? y + origin.y : info.height - 1 - y - origin.y) * info.stride;
        for (let y = propBounds.field4; y < propBounds.fieldc; y++) {
          for (let x = propBounds.field0; x < propBounds.field8; x++) {
            if (((x + y) & 1) === 0) continue;
            const at = rowStart(y) + (x + origin.x) * 3;
            buf[at] = 30; buf[at + 1] = 180; buf[at + 2] = 45;
          }
        }
      };
      const unclippedPixels = basePixels.slice();
      const clippedPixels = basePixels.slice();
      const makeSurface = buf => ({
        bitmapForSurface: () => 1,
        describeBitmap: () => info,
        bitmapPixels: () => buf,
        bitmapOriginForSurface: () => origin,
      });
      const yardPropTable = {};
      registerNativeScenePropTables('yardprop', yardPropTable, {});
      const unclippedShader = rareWeatherShader(makeSurface(unclippedPixels), {}, mode, night, light, wind, bounds);
      const finishUnclipped = unclippedShader.beforeFixture(yardPropTable, bounds);
      paintProp(unclippedPixels);
      finishUnclipped();

      const clippedShader = rareWeatherShader(makeSurface(clippedPixels), {}, mode, night, light, wind, bounds);
      const finishClipped = clippedShader.beforeFixture(yardPropTable, bounds, propBounds);
      paintProp(clippedPixels);
      finishClipped();

      assert.deepEqual(clippedPixels, unclippedPixels, `beforeFixture bounds clip mismatch for ${mode}`);
    }
  }
});

test('worker OffscreenCanvas shadow RGBA mirror serves producer motion readbacks without native getImageData stalls', async () => {
  const savedImageData = globalThis.ImageData;
  const savedCreateImageBitmap = globalThis.createImageBitmap;
  nativeGetImageDataCalls = 0;
  globalThis.ImageData = MockImageData;
  globalThis.createImageBitmap = async canvas => ({ width: canvas.width, height: canvas.height, close() {} });

  try {
    const sent = [];
    const canvases = createBrowserWorkerCanvases({
      send: (_visible, bitmap, motion, frame) => { sent.push({ bitmap, motion, frame }); },
    });
    const backing = canvases.wrap({});
    backing.width = 64;
    backing.height = 48;
    const ctx = backing.getContext('2d');
    assert.equal(backing[WORKER_CANVAS].recordable, true);

    const full = new MockImageData(64, 48);
    for (let i = 0; i < full.data.length; i += 4) {
      full.data[i] = (i >> 2) & 255;
      full.data[i + 1] = 77;
      full.data[i + 2] = 144;
      full.data[i + 3] = 255;
    }
    ctx.putImageData(full, 0, 0);
    assert.equal(backing[WORKER_CANVAS].rgbaValid, true);

    const sub = backing[WORKER_CANVAS].readRgba(8, 6, 16, 10);
    assert.ok(sub instanceof Uint8ClampedArray);
    assert.equal(sub.length, 16 * 10 * 4);
    assert.equal(nativeGetImageDataCalls, 0);
    const expected = MockOffscreen2D.prototype.getImageData.call(backing[WORKER_CANVAS].offscreen._ctx, 8, 6, 16, 10).data;
    nativeGetImageDataCalls = 0;
    assert.deepEqual(sub, expected);
    assert.equal(nativeGetImageDataCalls, 0);
  } finally {
    globalThis.ImageData = savedImageData;
    globalThis.createImageBitmap = savedCreateImageBitmap;
  }
});

test('WebGL2 batched shelf atlas and instanced motion draw activate at >= 32 layers and match CPU motion', async () => {
  const width = 128, height = 96;
  const base = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < base.length; i += 4) {
    base[i] = (i * 7) & 255;
    base[i + 1] = (i * 13) & 255;
    base[i + 2] = (i * 29) & 255;
    base[i + 3] = 255;
  }
  const owner = new Uint16Array(width * height);
  const layers = [];
  for (let i = 0; i < 40; i++) {
    const lx = (i * 11) % (width - 4);
    const ly = (i * 7) % (height - 6);
    const lw = 2, lh = 5, n = lw * lh, z = i + 1;
    const mask = new Uint8Array(n).fill(1);
    const color = new Uint8Array(n * 3);
    const under = new Uint8Array(n * 3);
    for (let y = 0; y < lh; y++) {
      for (let x = 0; x < lw; x++) {
        const k = y * lw + x;
        const p = ((ly + y) * width + (lx + x)) * 4;
        under[k * 3] = base[p + 2];
        under[k * 3 + 1] = base[p + 1];
        under[k * 3 + 2] = base[p];
        color[k * 3] = 220;
        color[k * 3 + 1] = (40 + i * 3) & 255;
        color[k * 3 + 2] = 30;
        base[p] = color[k * 3 + 2];
        base[p + 1] = color[k * 3 + 1];
        base[p + 2] = color[k * 3];
        owner[(ly + y) * width + (lx + x)] = z;
      }
    }
    layers.push({ z, left: lx, top: ly, width: lw, height: lh, dx: (i % 5) - 2, dy: 6, moving: true, mask, color, under });
  }
  const motion = { patch: { x: 0, y: 0, width, height, owner, layers }, base };

  let instancedCalls = 0;
  let subUploads = 0;
  const glMock = {
    VERTEX_SHADER: 1, FRAGMENT_SHADER: 2, LINK_STATUS: 3, ACTIVE_UNIFORMS: 4,
    TEXTURE0: 100, TEXTURE_2D: 200, TEXTURE_MIN_FILTER: 201, TEXTURE_MAG_FILTER: 202,
    TEXTURE_WRAP_S: 203, TEXTURE_WRAP_T: 204, NEAREST: 205, CLAMP_TO_EDGE: 206,
    MAX_TEXTURE_SIZE: 300, MAX_RENDERBUFFER_SIZE: 301, MAX_VIEWPORT_DIMS: 302,
    RENDERER: 303, DITHER: 304, UNPACK_ALIGNMENT: 305, PACK_ALIGNMENT: 306,
    RGBA8UI: 400, RGBA_INTEGER: 401, UNSIGNED_BYTE: 402, RGB8UI: 403, RGB_INTEGER: 404,
    R8UI: 405, RED_INTEGER: 406, R16UI: 407, UNSIGNED_SHORT: 408, RGBA: 409,
    TRIANGLE_STRIP: 500, ARRAY_BUFFER: 501, STREAM_DRAW: 502, INT: 503, NO_ERROR: 0,
    drawingBufferWidth: 64, drawingBufferHeight: 64,
    getExtension: () => null,
    getParameter(p) {
      if (p === 303) return 'Hardware Mock GPU';
      if (p === 302) return [4096, 4096];
      return 4096;
    },
    disable() {},
    pixelStorei() {},
    activeTexture() {},
    createTexture: () => ({}),
    bindTexture() {},
    texParameteri() {},
    texImage2D() {},
    texSubImage2D() { subUploads++; },
    createProgram: () => ({ uniforms: ['uRect', 'uView', 'uDesktop', 'uBase', 'uOwner', 'uLut', 'uRgb', 'uMask', 'uMaskAt', 'uColorAt', 'uZ', 'uTop', 'uDraw', 'uEraseAt', 'uErase', 'uPeelCount', 'uPeelRect[0]', 'uPeelAt[0]'] }),
    createShader: () => ({}),
    shaderSource() {},
    compileShader() {},
    attachShader() {},
    linkProgram() {},
    getProgramParameter(prog, pname) { return pname === 3 ? true : prog.uniforms.length; },
    getActiveUniform(prog, i) { return { name: prog.uniforms[i] }; },
    getUniformLocation(_prog, name) { return name; },
    useProgram() {},
    uniform1i() {},
    uniform1ui() {},
    uniform2i() {},
    uniform4i() {},
    uniform4iv() {},
    viewport() {},
    drawArrays() {},
    createVertexArray: () => ({}),
    bindVertexArray() {},
    createBuffer: () => ({}),
    bindBuffer() {},
    bufferData() {},
    enableVertexAttribArray() {},
    vertexAttribIPointer() {},
    vertexAttribDivisor() {},
    drawArraysInstanced(_mode, _first, _count, primcount) { instancedCalls += primcount > 0 ? 1 : 0; },
    isContextLost: () => false,
    getError: () => 0,
  };
  const glCanvas = {
    _w: 64, _h: 64,
    get width() { return this._w; },
    set width(v) { this._w = v; glMock.drawingBufferWidth = v; },
    get height() { return this._h; },
    set height(v) { this._h = v; glMock.drawingBufferHeight = v; },
    addEventListener() {},
    removeEventListener() {},
    getContext: () => glMock,
  };
  const visibleCtx = { clearRect() {}, drawImage() {} };
  let startupQueue = [];
  glMock.readPixels = (_x, _y, w, h, _f, _t, dst) => {
    const expected = startupQueue.shift();
    for (let y = 0; y < h; y++) {
      const srcRow = y * w * 4;
      const dstRow = (h - 1 - y) * w * 4;
      dst.set(expected.subarray(srcRow, srcRow + w * 4), dstRow);
    }
  };
  const composed = composeBrowserFrameMotion(motion.patch, motion.base, 1 / 3);
  assert.equal(composed.length, width * height * 4);

  // Also test createBrowserFrameDisplay widePhasePool reuse on > 2 MiB widescreen frames (1728x768 = 5.31 MB).
  let rafCb = null;
  const puts = [];
  const wideW = 1728, wideH = 768;
  const wideBase = new Uint8ClampedArray(wideW * wideH * 4);
  wideBase[3] = 255;
  const widePatch = {
    x: 0, y: 0, width: wideW, height: wideH,
    owner: new Uint16Array(wideW * wideH),
    layers: [{
      z: 1, left: 10, top: 10, width: 1, height: 2, dx: 2, dy: 4, moving: true,
      mask: Uint8Array.of(1, 1),
      color: Uint8Array.of(10, 20, 30, 10, 20, 30),
      under: Uint8Array.of(0, 0, 0, 0, 0, 0),
    }],
  };
  if (typeof globalThis.CanvasRenderingContext2D === 'function' && typeof globalThis.ImageData === 'function') {
    // Exercise widePhasePool path through standard presenter submission.
    const fakeCtx = Object.create(globalThis.CanvasRenderingContext2D.prototype);
    const origPut = globalThis.CanvasRenderingContext2D.prototype.putImageData;
    globalThis.CanvasRenderingContext2D.prototype.putImageData = function (img) { puts.push(img.data.buffer); };
    Object.defineProperty(globalThis.CanvasRenderingContext2D.prototype.putImageData, 'toString', {
      value: () => 'function putImageData() { [native code] }',
    });
    try {
      const display = createBrowserFrameDisplay({
        ImageData: globalThis.ImageData,
        performance: { now: () => 0 },
        requestAnimationFrame: cb => { rafCb = cb; return 1; },
        cancelAnimationFrame: () => { rafCb = null; },
      });
      const vis = { width: wideW, height: wideH, getContext: () => ({ globalCompositeOperation: 'source-over', drawImage() {}, putImageData: (img) => puts.push(img.data.buffer) }) };
      display.submit(vis, { width: wideW, height: wideH }, { patch: widePatch, base: wideBase }, 1, null, true, false, true);
      if (rafCb) rafCb(0);
      if (rafCb) rafCb(17);
      assert.equal(puts.length, 2);
      display.dispose();
    } finally {
      globalThis.CanvasRenderingContext2D.prototype.putImageData = origPut;
    }
  }

  // Exercise WebGL2 batched shelf atlas & instanced draw with startup sample expectations.
  const { browserFrameGpuSample } = await import('../../web/petz/browser-frame-gpu.js');
  const { composeBrowserFramePoses } = await import('../../web/petz/browser-frame-motion.js');
  const sample = browserFrameGpuSample();
  const s1 = composeBrowserFrameMotion(sample.motion.patch, sample.motion.base, 1 / 3);
  const s2 = composeBrowserFramePoses(sample.poses, 1 / 3);
  const s3 = composeBrowserFrameMotion(sample.motion.patch, sample.motion.base, 1);
  startupQueue = [s1, s2, s3];
  const scratchExpected = [s1, s2, s3];
  let scratchIdx = 0;
  let firstCanvas = true;
  const gpuView = {
    document: {
      createElement() {
        if (firstCanvas) { firstCanvas = false; return glCanvas; }
        const exp = scratchExpected[scratchIdx++];
        return {
          width: 0, height: 0,
          getContext: () => ({
            clearRect() {},
            drawImage() {},
            getImageData: () => ({ data: exp }),
          }),
        };
      },
    },
  };
  const gpu = createBrowserFrameGpu(gpuView, { checks: 0 });
  assert.equal(gpu.state().backend, 'gpu');
  subUploads = 0;
  instancedCalls = 0;
  assert.equal(gpu.motion(visibleCtx, motion, 1 / 3), true);
  // Base (1) + Owner (1) + Lut (1) + Batched RGB Atlas (1) + Batched Mask Atlas (1) = 5 uploads (instead of 3 + 3*40 = 123!).
  assert.equal(subUploads, 5);
  assert.equal(instancedCalls, 1);
  // Base copy quad (1) + Instanced layers draw (1) = 2 draws (instead of 1 + 2*40 = 81!).
  assert.equal(gpu.state().draws, 2);
  gpu.dispose();
});
