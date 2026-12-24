// drawModel at unit scale with all native surfaces enabled only translates
// and draws opaque or transparent pixels. Compose in the same draw order
// without uploading a canvas for each ball, eye, line and whisker.
export class PosePixels {
  constructor(image) {
    this.image = image;
    this.words = new Uint32Array(image.data.buffer);
    this.x = this.y = 0;
    this.stack = [];
  }
  save() { this.stack.push(this.x, this.y); }
  restore() {
    this.y = this.stack.pop();
    this.x = this.stack.pop();
  }
  translate(x, y) {
    this.x += x;
    this.y += y;
  }
  drawImage({ data, width, height }, x, y, w, h) {
    if (width !== w || height !== h) throw Error("A player layer requires unit scale.");
    x = Math.round(x + this.x);
    y = Math.round(y + this.y);
    const stride = this.image.width, source = new Uint32Array(data.buffer, data.byteOffset, width * height);
    const start = Math.max(0, -x), end = Math.min(width, stride - x);
    const bottom = Math.min(height, this.image.height - y);
    for (let row = Math.max(0, -y); row < bottom; row++) {
      let from = row * width + start, to = (y + row) * stride + x + start;
      for (let col = start; col < end; col++, from++, to++) {
        if (data[from * 4 + 3]) this.words[to] = source[from];
      }
    }
  }
  hit(x, y) {
    const { width, height, data } = this.image;
    return x >= 0 && x < width && y >= 0 && y < height &&
      data[(Math.floor(y) * width + Math.floor(x)) * 4 + 3] > 48;
  }
}
