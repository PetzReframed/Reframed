export function validateTextureSource(source) {
  if (!source || !Number.isInteger(source.width) || !Number.isInteger(source.height) ||
      source.width < 1 || source.height < 1 || source.width > 256 || source.height > 256 ||
      !(source.indices instanceof Uint8Array) || source.indices.length !== source.width * source.height ||
      !(source.remaps instanceof Uint8Array) || source.remaps.length !== 140 * 256) {
    throw new Error("Individual remapping requires a bounded indexed tile and all 140 native color mappings.");
  }
}

export function remapIndividualTexture(source, color, palette) {
  validateTextureSource(source);
  if (!Number.isInteger(color) || color < 10 || color >= 150 ||
      !Array.isArray(palette) || palette.length < 1 || palette.length > 256 ||
      !Array.from(palette).every(value => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value))) {
    throw new Error("Individual remapping requires a color from 10 through 149 and an explicit RGB palette.");
  }
  const colors = palette.map(value => [1, 3, 5].map(offset => parseInt(value.slice(offset, offset + 2), 16)));
  const data = new Uint8ClampedArray(source.indices.length * 4), offset = (color - 10) * 256;
  source.indices.forEach((index, pixel) => {
    const mapped = source.remaps[offset + index], rgb = colors[mapped];
    if (!rgb) throw new Error("Individual remapped index exceeds the breed palette.");
    data.set([...rgb, mapped === source.transparentIndex ? 0 : 255], pixel * 4);
  });
  return new ImageData(data, source.width, source.height);
}
