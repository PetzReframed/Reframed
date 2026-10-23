import { nativeRuntimeMemoryFor } from './native-runtime-memory.js';
// Original EXE 458310..458719: 450669bf1760d56ee0e6bdf802195215c1e391f627b9e56d20a6438dd528637a.
// Adjacent depth exchanges, shading hysteresis, then iris/feet constraints.
// The inverse map uses caller-supplied stack bytes, never zero-filled defaults.
const fail = name => { throw new Error(`Native Ballz draw order requires ${name}.`); };
const integer = value => Number.isInteger(value) ? value | 0 : fail('signed DWORD storage');
function depth(storage, index) {
  const memory = nativeRuntimeMemoryFor(storage), bytes = memory ? memory.bytes(storage) : storage?.bytes;
  if (bytes instanceof Uint8Array) return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getInt16(index * 10 + 4, true);
  return integer(storage?.points?.[index]?.[2]);
}
function round(value) {
  // 45b320..45b395; its _ftol boundary is explicit outside signed conversion range.
  if (Number.isNaN(value)) fail('finite native shading conversion');
  const truncated = Math.trunc(value);
  if (truncated < -2147483648 || truncated > 2147483647 || !Number.isFinite(value)) fail('representable native shading conversion');
  return (truncated + (value > 0 && value - truncated >= .5 ? 1 : value < 0 && truncated - value >= .5 ? -1 : 0)) | 0;
}
export function createNativeBallzDrawOrder(world) {
  function sort(ballz, frame, tolerance) {
    tolerance = integer(tolerance);
    const total = (integer(ballz.field10c0) + integer(ballz.field150)) | 0, denominator = integer(frame.field12c);
    let model = ballz.field184, enabled = false, midpoint = -1;
    const first = integer(model.field878);
    if (first >= 0) {
      const second = integer(model.field894);
      if (second >= 0 && denominator !== 0) {
        const points = frame.field544; enabled = true;
        midpoint = Math.trunc((depth(points, second) + depth(points, first)) / 2);
      }
    }
    const order = ballz.field9a20;
    let swapped;
    do {
      swapped = false;
      for (let i = 0; i < total - 1; i++) {
        const next = integer(order[i + 1]), points = frame.field544, current = integer(order[i]);
        if ((depth(points, next) - depth(points, current) | 0) > tolerance) {
          order[i + 1] = current; order[i] = next; swapped = true;
        }
      }
    } while (swapped);
    const factor = integer(ballz.field184.field3230) * .02 + 2.2;
    for (let i = 0; i < total; i++) {
      const base = integer(ballz.field150);
      if (i >= base && integer(ballz.field9cc[i - base]) <= 0) continue;
      if (!enabled) continue;
      const current = (depth(frame.field544, i) - midpoint) | 0;
      let difference = (current - integer(ballz.fieldaa20[i])) | 0;
      if (difference < 0) difference = -difference | 0;
      if (difference <= 10) continue;
      const value = round(Math.imul(current, 6) * factor / denominator);
      ballz.fielda220[i] = value;
      if (value > 6) ballz.fielda220[i] = 6;
      if (ballz.fielda220[i] < -6) ballz.fielda220[i] = -6;
      ballz.fieldaa20[i] = current;
    }
    model = ballz.field184;
    let head = integer(model.field874);
    if (head < 0 || integer(model.field8a0) < 0) return;
    let iris = integer(model.field8a4);
    if (iris < 0 || integer(model.field880) < 0) return;
    const bytes = world.getNativeBallzDrawOrderStackBytes?.(0x828);
    if (!(bytes instanceof Uint8Array) || bytes.length < 0x828) fail('getNativeBallzDrawOrderStackBytes(0x828)');
    // Native array begins at esp+38 after four pushes: local allocation offset28.
    const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const get = i => data.getInt32(0x28 + i * 4, true), set = (i, n) => data.setInt32(0x28 + i * 4, n, true);
    const xorSwap = (a, b) => { set(a, get(a) ^ get(b)); set(b, get(b) ^ get(a)); set(a, get(a) ^ get(b)); };
    for (let i = 0; i < total; i++) set(integer(order[i]), i);
    for (const key of ['field8a4', 'field8a0']) {
      let points;
      if (key === 'field8a0') { model = ballz.field184; points = frame.field544; iris = integer(model[key]); head = integer(model.field874); }
      else points = frame.field544;
      if (depth(points, iris) < depth(points, head) && get(iris) < get(head)) {
        order[get(iris)] = head;
        model = ballz.field184;
        head = integer(model.field874); iris = integer(model[key]); order[get(head)] = iris;
        model = ballz.field184; iris = integer(model[key]); head = integer(model.field874);
        xorSwap(iris, head);
      }
    }
    model = ballz.field184;
    if (!(integer(model.flag89e) & 255) || !(integer(model.flag89d) & 255)) return;
    const sequence = [model.field880, model.field88c, model.field884, model.field888].map(integer);
    for (let pass = 0; pass < 4; pass++) for (let j = 0; j < pass; j++) {
      const second = sequence[j + 1], first = sequence[j], a = get(first), b = get(second);
      if (a > b) { order[a] = second; order[b] = first; xorSwap(first, second); }
    }
  }
  return Object.freeze({ sort });
}

