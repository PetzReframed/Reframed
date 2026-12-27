// Yarn 10001ab0..10001d47. Ten successive displacements lead back to
// the previous ball centres. The path and colour picks share one stream.
export function walkNativeYarnStrand(state, samples, x, y, visit) {
  const half = n => ((n - (n >> 31)) | 0) >> 1;
  const quarter = n => ((n + ((n >> 31) & 3)) | 0) >> 2;
  function rng() {
    const next = ((Math.imul(state.field3c70, 32154) + 1) >>> 0) % 12345;
    state.field3c70 = next;
    return next;
  }
  function walk(endX, endY) {
    const stepX = x >= endX ? -1 : 1, stepY = y >= endY ? -1 : 1;
    let remainingX = Math.imul((endX - x) | 0, stepX);
    while (x !== endX || y !== endY) {
      const remaining = (Math.imul((endY - y) | 0, stepY) + remainingX) | 0, value = rng();
      if (!remaining) throw Object.assign(Error("Native Yarn integer divide by zero."), { nativeCode: 0xc0000094 });
      if (value % remaining >= remainingX) y = (y + stepY) | 0;
      else {
        x = (x + stepX) | 0;
        remainingX--;
      }
      visit(x, y, rng);
    }
  }
  let total = 0;
  for (let index = 0; index < 10; index++) {
    const dy = samples.getInt32(index * 8 + 4, true), dx = samples.getInt32(index * 8, true);
    total = (total + Math.abs(dx) + Math.abs(dy)) | 0;
    if (total >= state.field3cc8) break;
    const endX = (x + dx) | 0, endY = (y + dy) | 0;
    const side = (state.field3ccc + index) & 1 ? 1 : -1;
    walk((x + half(dx) + side * quarter(dy)) | 0, (y + half(dy) - side * quarter(dx)) | 0);
    walk(endX, endY);
  }
}
