// The original host writes separate 736-byte AlpoInfo records even for two copies of one toy.
export function roomRecord(name, rect, {session = 1, elasticity = 85, friction = 40, gravity = 50, floorOffset = 0,
  type = 0} = {}) {
  const record = new DataView(new ArrayBuffer(736));
  new Uint8Array(record.buffer).set(new TextEncoder().encode("\\Resource\\Toyz\\" + name + ".toy"));
  record.setInt32(0x208, type, true);
  record.setInt16(0x20c, session, true);
  rect.forEach((value, i) => record.setInt32(0x210 + i * 4, value, true));
  record.setInt32(0x220 + 10 * 4, friction, true);
  record.setInt32(0x220 + 21 * 4, gravity, true);
  record.setInt32(0x220 + 22 * 4, floorOffset, true);
  record.setInt32(0x220 + 26 * 4, elasticity, true);
  return record;
}

export function roomFile(room, ...records) {
  return new File(records, "Host " + room + "'s AlpoInfo.lkv");
}

export function toyModel(room, id, module, extra) {
  const box = {x: -9, y: 4, width: 23, height: 15};
  return {id, dataset: {room, toyModule: module, toyKind: id, ...extra},
    ownerSVGElement: {viewBox: {baseVal: {width: 1024, height: 768}}},
    querySelector: selector => selector === "[data-toy-rest]" ? {getAttribute: name => String(box[name])} : null};
}
