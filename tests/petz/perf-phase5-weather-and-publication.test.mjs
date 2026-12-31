import assert from 'node:assert/strict';
import test from 'node:test';
import { createNativeWasmKernels, nativeWasmKernels, nativeWasmKernelsLoaded } from '../../web/petz/native-wasm-kernels.js';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeActorStorage, createNativeActorRetainedStorage, createNativeHeapRecordViews } from '../../web/petz/native-actor-storage.js';
import { createNativeWeatherDormancy } from '../../web/petz/native-weather-dormancy.js';
import { NATIVE_WEATHER_PARTICLE_TABLES } from '../../web/petz/native-weather-particles.js';
import { createNativePetDrawing } from '../../web/petz/native-pet-drawing.js';
import { createNativeFrameReference } from '../../web/petz/native-frame-reference.js';
import { rareWeatherShader, shadeWeatherRgba } from '../../web/petz/native-rare-weather-drawing.js';
import { composeBrowserFrameMotion, composeBrowserFramePoses } from '../../web/petz/browser-frame-motion.js';
import { createBrowserFrameGpu, browserFrameGpuSample } from '../../web/petz/browser-frame-gpu.js';
import { createBrowserFrameDisplay } from '../../web/petz/browser-frame-display.js';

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

test('WASM SIMD and scalar rare weather shaders match JS reference and RGBA presentation shader byte-for-byte', async () => {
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

      // Overlapping dirty-rect decomposition and RGBA presentation shader parity against full-bounds 24-bit shader.
      const fullPixels = basePixels.slice();
      const splitPixels = basePixels.slice();
      const makeSurface = buf => ({
        bitmapForSurface: () => 1,
        describeBitmap: () => info,
        bitmapPixels: () => buf,
        bitmapOriginForSurface: () => origin,
      });
      rareWeatherShader(makeSurface(fullPixels), {}, mode, night, light, wind, bounds)(bounds);
      rareWeatherShader(makeSurface(splitPixels), {}, mode, night, light, wind, bounds).shadeRects([
        { field0: -64, field4: 0, field8: 40, fieldc: 60 },
        { field0: 0, field4: 20, field8: width - 64, fieldc: height },
        { field0: -64, field4: 50, field8: 20, fieldc: height },
        { field0: 20, field4: 0, field8: width - 64, fieldc: 30 },
      ]);
      assert.deepEqual(splitPixels, fullPixels, `shadeRects overlap parity mismatch for ${mode}`);

      const subX = 13, subY = 9, subW = 97, subH = 53;
      const rgba = new Uint8ClampedArray(subW * subH * 4);
      const rowStart = y => (info.topDown ? y : info.height - 1 - y) * info.stride;
      for (let ry = 0; ry < subH; ry++) {
        for (let rx = 0; rx < subW; rx++) {
          const s = rowStart(subY + ry) + (subX + rx) * 3;
          const d = (ry * subW + rx) * 4;
          rgba[d] = basePixels[s + 2];
          rgba[d + 1] = basePixels[s + 1];
          rgba[d + 2] = basePixels[s];
          rgba[d + 3] = (rx === 0 && ry === 0) ? 0 : 255;
        }
      }
      shadeWeatherRgba(rgba, subX + 10, subY + 20, subW, subH, {
        mode, night, light, wind,
        dx: 10 + origin.x, dy: 20 + origin.y,
        minX: bounds.field0, minY: bounds.field4, maxX: bounds.field8, maxY: bounds.fieldc,
      }, true);
      assert.equal(rgba[0], basePixels[rowStart(subY) + subX * 3 + 2]);
      assert.equal(rgba[1], basePixels[rowStart(subY) + subX * 3 + 1]);
      assert.equal(rgba[2], basePixels[rowStart(subY) + subX * 3]);
      assert.equal(rgba[3], 0);
      for (let ry = 0; ry < subH; ry++) {
        for (let rx = 0; rx < subW; rx++) {
          if (rx === 0 && ry === 0) continue;
          const s = rowStart(subY + ry) + (subX + rx) * 3;
          const d = (ry * subW + rx) * 4;
          assert.equal(rgba[d], fullPixels[s + 2], `RGBA R mismatch at (${rx},${ry}) for ${mode}`);
          assert.equal(rgba[d + 1], fullPixels[s + 1], `RGBA G mismatch at (${rx},${ry}) for ${mode}`);
          assert.equal(rgba[d + 2], fullPixels[s], `RGBA B mismatch at (${rx},${ry}) for ${mode}`);
        }
      }
    }
  }
});

test('worker OffscreenCanvas shadow RGBA mirror serves producer motion readbacks without native getImageData stalls', async () => {
  const savedOffscreen = globalThis.OffscreenCanvas;
  const savedOffscreen2D = globalThis.OffscreenCanvasRenderingContext2D;
  const savedImageData = globalThis.ImageData;
  const savedCreateImageBitmap = globalThis.createImageBitmap;
  let nativeGetImageDataCalls = 0;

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
  const own = method => new Proxy(method, {});
  class MockOffscreen2D {
    constructor(canvas) {
      this.canvas = canvas;
      this._buf = new Uint8ClampedArray(canvas.width * canvas.height * 4);
    }
  }
  Object.assign(MockOffscreen2D.prototype, {
    createImageData: own(function (w, h) { return new MockImageData(w, h); }),
    putImageData: own(function (img, dx, dy) {
      if (this._buf.length !== this.canvas.width * this.canvas.height * 4) {
        this._buf = new Uint8ClampedArray(this.canvas.width * this.canvas.height * 4);
      }
      for (let r = 0; r < img.height; r++) {
        const src = r * img.width * 4;
        const dst = ((dy + r) * this.canvas.width + dx) * 4;
        this._buf.set(img.data.subarray(src, src + img.width * 4), dst);
      }
    }),
    getImageData: own(function (x, y, w, h) {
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
  globalThis.ImageData = MockImageData;
  globalThis.createImageBitmap = async canvas => ({ width: canvas.width, height: canvas.height, close() {} });

  try {
    const { createBrowserWorkerCanvases, WORKER_CANVAS } = await import('../../web/petz/browser-worker-canvas.js');
    const canvases = createBrowserWorkerCanvases({ send() {} });
    const backing = canvases.wrap({});
    backing.width = 64;
    backing.height = 48;
    const ctx = backing.getContext('2d');
    assert.equal(backing[WORKER_CANVAS].recordable, true);
    assert.equal(backing[WORKER_CANVAS].rgbaValid, true);

    // Partial widescreen strip writes after resize (without any full-canvas putImageData)
    // must keep shadow readbacks valid and exact against transparent-black cleared regions.
    const strip = new MockImageData(24, 16);
    for (let i = 0; i < strip.data.length; i += 4) {
      strip.data[i] = 200;
      strip.data[i + 1] = 110;
      strip.data[i + 2] = 45;
      strip.data[i + 3] = 255;
    }
    ctx.putImageData(strip, 12, 8);
    assert.equal(backing[WORKER_CANVAS].rgbaValid, true);
    const partialSub = backing[WORKER_CANVAS].readRgba(8, 6, 16, 10);
    const expectedPartial = MockOffscreen2D.prototype.getImageData.call(backing[WORKER_CANVAS].offscreen._ctx, 8, 6, 16, 10).data;
    nativeGetImageDataCalls = 0;
    assert.deepEqual(partialSub, expectedPartial);
    assert.equal(nativeGetImageDataCalls, 0);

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
    globalThis.OffscreenCanvas = savedOffscreen;
    globalThis.OffscreenCanvasRenderingContext2D = savedOffscreen2D;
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
  let startupQueue = [];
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
    readPixels(_x, _y, w, h, _f, _t, dst) {
      const expected = startupQueue.shift();
      for (let y = 0; y < h; y++) {
        const srcRow = y * w * 4;
        const dstRow = (h - 1 - y) * w * 4;
        dst.set(expected.subarray(srcRow, srcRow + w * 4), dstRow);
      }
    },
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
  assert.equal(subUploads, 5);
  assert.equal(instancedCalls, 1);
  assert.equal(gpu.state().draws, 2);
  gpu.dispose();
});

test('weather dormancy re-parks fallen particles with heap-backed ShlGlobals and widescreen bottom overlap', () => {
  const heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) });
  const shellRaw = heap.registerStaticStorage(new Uint8Array(0x400));
  const sd = new DataView(shellRaw.buffer);
  sd.setInt32(0x2ac, 0, true); // field2ac === 0 (integer, not embedded object)
  sd.setInt32(0x2b0, 0, true);
  sd.setInt32(0x2b4, 1024, true);
  sd.setInt32(0x2b8, 768, true);
  const shell = createNativeHeapRecordViews(heap, shellRaw).record(0, 0x400);
  let wide = false;
  const world = {
    ...heap.hostServices,
    getShlGlobals: () => shell,
    wideRoomActive: () => wide,
  };
  const dormancy = createNativeWeatherDormancy(world, { enabled: true });

  const makeSettledParticle = (left, top, right, bottom) => {
    const raw = heap.registerStaticStorage(new Uint8Array(0x3c84));
    const actor = createNativeActorStorage(heap, raw, 'alpo');
    const s = actor.execution;
    s.field0 = NATIVE_WEATHER_PARTICLE_TABLES.rain.root;
    const d = new DataView(raw.buffer);
    raw[0x3666] = 1; raw[0x3690] = 1;
    d.setInt32(0x3ac4, 4, true);
    d.setInt32(0x3c10, 1, true);
    d.setInt32(0x140, left, true); d.setInt32(0x144, top, true); d.setInt32(0x148, right, true); d.setInt32(0x14c, bottom, true);
    d.setInt32(0x150, left, true); d.setInt32(0x154, top, true); d.setInt32(0x158, right, true); d.setInt32(0x15c, bottom, true);
    d.setInt32(0x3ba4, 8, true);
    const ring = heap.registerStaticStorage(new Uint8Array(128));
    const rd = new DataView(ring.buffer);
    for (let e = 0; e < 128; e += 16) {
      rd.setInt32(e, left, true); rd.setInt32(e + 4, top, true); rd.setInt32(e + 8, right, true); rd.setInt32(e + 12, bottom, true);
    }
    s.field3ba0 = ring;
    const makeList = () => {
      const l = createNativeActorRetainedStorage(heap, heap.registerStaticStorage(new Uint8Array(0x1c)));
      l.fieldc.field4 = l.fieldc; l.fieldc.field8 = l.fieldc;
      return l;
    };
    s.field3168 = makeList();
    s.field329c = makeList();
    raw[0x2d48] = 1; raw[0x2d49] = 1;
    d.setInt32(0x3088, 10, true); d.setInt32(0x31bc, 11, true);
    return actor;
  };

  // Classic off-bottom landed particle (top = 770 >= 768) re-parks with heap-backed ShlGlobals (field2ac === 0).
  const pClassic = makeSettledParticle(120, 770, 122, 784);
  assert.equal(dormancy.why(pClassic), null);
  for (let i = 0; i < 10; i++) dormancy.observe(pClassic);
  assert.equal(dormancy.parked(pClassic), true);

  // Widescreen idle particle whose final step stopped at top = 766 (< 768) draws nothing when !flag3c75 and wideRoomActive().
  const pWide = makeSettledParticle(200, 766, 202, 780);
  assert.equal(dormancy.why(pWide), 'visible');
  wide = true;
  assert.equal(dormancy.why(pWide), null);
  for (let i = 0; i < 10; i++) dormancy.observe(pWide);
  assert.equal(dormancy.parked(pWide), true);
});

test('direct byte AfterDraw and empty BallState advance match checked record retirement byte-for-byte', () => {
  const buildPair = () => {
    const heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) });
    const raw = heap.registerStaticStorage(new Uint8Array(0x3c84));
    const actor = createNativeActorStorage(heap, raw, 'alpo');
    const makeList = () => {
      const l = createNativeActorRetainedStorage(heap, heap.registerStaticStorage(new Uint8Array(0x1c)));
      l.fieldc.field4 = l.fieldc; l.fieldc.field8 = l.fieldc;
      return l;
    };
    actor.execution.field3168 = makeList();
    actor.execution.field329c = makeList();
    const d = new DataView(raw.buffer);
    raw[0x137] = 1; raw[0x13c] = 1;
    d.setInt32(0x140, 12, true); d.setInt32(0x144, 34, true); d.setInt32(0x148, 56, true); d.setInt32(0x14c, 78, true);
    d.setInt32(0x178, 3, true); d.setInt32(0x17c, 10, true); d.setInt32(0x180, 20, true); d.setInt32(0x184, 30, true); d.setInt32(0x188, 40, true);
    const rSrc = heap.registerStaticStorage(new Uint8Array(32));
    for (let i = 0; i < 32; i++) rSrc[i] = i + 1;
    const rDst = heap.registerStaticStorage(new Uint8Array(32));
    heap.writePointer(raw, 0x160, rSrc);
    heap.writePointer(raw, 0x194, rDst);
    d.setInt32(0x164, 2, true); d.setInt32(0x19c, 2, true);
    for (let i = 0; i < 77; i++) if (i !== 57) d.setInt32(0x31b8 + i * 4, 1000 + i, true);
    return { heap, raw, actor, rDst };
  };

  const fast = buildPair();
  const checked = buildPair();
  // Installing a benign custom hook forces checked fallback on the reference instance.
  const checkedWorld = { ...checked.heap.hostServices, ballStateCapacity: (_l, c) => c };
  Object.defineProperty(checked.actor.execution, 'flag137', {
    configurable: true,
    get() { return checked.raw[0x137]; },
    set(v) { checked.raw[0x137] = v & 255; },
  });

  createNativePetDrawing(fast.heap.hostServices).afterDrawRegions(fast.actor);
  createNativeFrameReference(fast.actor, fast.heap.hostServices).advanceToNextBallState(true);

  createNativePetDrawing(checkedWorld).afterDrawRegions(checked.actor);
  createNativeFrameReference(checked.actor, checkedWorld).advanceToNextBallState(true);

  assert.deepEqual(fast.rDst, checked.rDst);
  // Mask pointer tokens at retained list slots before comparing raw actor bytes.
  const aBytes = fast.raw.slice(), bBytes = checked.raw.slice();
  for (const off of [0x160, 0x194, 0x3168, 0x329c]) {
    aBytes.fill(0, off, off + 4);
    bBytes.fill(0, off, off + 4);
  }
  assert.deepEqual(aBytes, bBytes);
});
