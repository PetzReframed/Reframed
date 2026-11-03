// Pig and bunny icons (port addition, owner-approved 2026-11-03; always on). Port-drawn
// art in the style of the species icons, made here from the masks below; no original
// image is copied or modified.
// - Bitmap 1050 of Pig.dog and Bunny.cat, which the special-breed cache 4d6950 loads
//   for PetzIcons::GetIcon 4d70a0 (Pick A Pet and Case rows): a 16x16 4-bit black
//   full-body silhouette on white, like the cat and dog bitmaps 504/505. It replaces
//   Petz 4's star (restored row) and is there with or without the Petz 4 bundle.
// - The modules' own Adoption and Case icon sprites that their GetAdptIcon (+478)
//   films load (Pig \PtzFiles\dog\pg\AdptIcon_pg?.spr and CaseIcon_pg?.spr, Bunny
//   \PtzFiles\cat\bn\AdptIcon_NewBreed?.spr and CaseIcon_NewBreed?.spr), which show
//   a star: a 19x18 full-body silhouette, pink for F and blue for M, on the blue
//   NormA ground and the dithered PushA ground of the cat and dog icon sprites.
const PIG16 = [
  '................', '................', '................', '..........#.....',
  '.........###....', '.#......#####...', '#.#.##########..', '#..###########.#',
  '.##############.', '..#############.', '..############..', '..###########...',
  '...##.##.##.##..', '...##.##.##.##..', '...##.##.##.##..', '................'];
const BUNNY16 = [
  '.........#.#....', '........##.##...', '........##.##...', '.........####...',
  '........######..', '.......#######..', '........#####...', '......######....',
  '....#########...', '...##########...', '..###########...', '..###########...',
  '.############...', '.##.##########..', '..##..#########.', '................'];
const PIG19 = [
  '...................', '...................', '...................', '............#......',
  '...........###.....', '..#.......######...', '.#.#..##########...', '.#..############...',
  '..##############.#.', '...###############.', '...##############..', '...#############...',
  '...############....', '....##.##..##.##...', '....##.##..##.##...', '....##.##..##.##...',
  '...................', '...................'];
const BUNNY19 = [
  '..........#.#......', '.........##.##.....', '.........##.##.....', '.........##.##.....',
  '..........####.....', '.........######....', '........########...', '.........######....',
  '.......######......', '.....#########.....', '....##########.....', '...###########.....',
  '..############.....', '..############.....', '..##.#########.....', '...##..#########...',
  '...................', '...................'];
// The standard 16-colour table of the 4-bit species bitmaps (black 0, white 15).
const VGA16 = [[0,0,0],[191,0,0],[0,191,0],[191,191,0],[0,0,191],[191,0,191],[0,191,191],[192,192,192],
  [128,128,128],[255,0,0],[0,255,0],[255,255,0],[0,0,255],[255,0,255],[0,255,255],[255,255,255]];
function bitmap(mask) {
  const stride = 8, bytes = new Uint8Array(40 + 64 + stride * 16), d = new DataView(bytes.buffer);
  d.setUint32(0, 40, true); d.setInt32(4, 16, true); d.setInt32(8, 16, true); d.setUint16(12, 1, true); d.setUint16(14, 4, true);
  d.setUint32(20, stride * 16, true); d.setUint32(32, 16, true); d.setUint32(36, 16, true);
  VGA16.forEach(([r, g, b], i) => bytes.set([b, g, r, 0], 40 + i * 4));
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const index = mask[y][x] === '#' ? 0 : 15, at = 104 + (15 - y) * stride + (x >> 1);
    bytes[at] |= x & 1 ? index : index << 4;
  }
  return bytes;
}
// Game palette indices of the cat and dog icon sprites: ground 140; pushed ground
// 149/224 above the diagonal and 147/140 below; F fill 70 (pushed 72), M fill 152 (pushed 154).
function frame(name, mask, female, pushed) {
  const fill = female ? (pushed ? 72 : 70) : (pushed ? 154 : 152), rows = [];
  for (let y = 0; y < 18; y++) {
    const row = [19];
    for (let x = 0; x < 19; x++) {
      const sx = pushed ? x - 1 : x, sy = pushed ? y - 1 : y;
      const shape = sx >= 0 && sy >= 0 && mask[sy][sx] === '#';
      row.push(shape ? fill : !pushed ? 140 : x + y < 18 ? ((x + y) & 1 ? 224 : 149) : ((x + y) & 1 ? 140 : 147));
    }
    rows.push(...row);
  }
  const header = [0, 8, 0, 0, 0, 1, 0, 0, 0, 0x87, 0, 0x7a, 0, 0, 0, 0, 0, 18, 0, 19, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0];
  const size = rows.length + 4, words = [size & 255, size >> 8, 0, 0];
  return [name.length, ...[...name].map(c => c.charCodeAt(0)), ...header, ...words, ...words, ...rows];
}
function sprite(mask, female) {
  const normal = frame('NormA', mask, female, false), pushed = frame('PushA', mask, female, true);
  return Uint8Array.from([2, 0, 0, 0, 0, 0, 0, 0, normal.length & 255, normal.length >> 8, 0, 0, ...normal, ...pushed]);
}
const icons = (small, large, prefixes) => {
  const rows = new Map([['2:1050', bitmap(small)]]);
  for (const prefix of prefixes) for (const sex of ['F', 'M']) rows.set(`SPR:${prefix}${sex}`, sprite(large, sex === 'F'));
  return rows;
};
// By the installed module's whole-file SHA-256 (the same pins as the restored rows).
export const NATIVE_PIG_BUNNY_ICONS = Object.freeze({
  "be9ef0311d2a7bea351b88704f6e7d54b755f94a323e281e4751ae8589ccd6e8": icons(PIG16, PIG19, ['ADPTICON_PG', 'CASEICON_PG']),
  "8b41c1f2082bd1412e63945f289c2eca797df7cdf7fcb602faab90c3efdb243a": icons(BUNNY16, BUNNY19, ['ADPTICON_NEWBREED', 'CASEICON_NEWBREED']),
});
