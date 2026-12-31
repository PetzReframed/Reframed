import { patchLnzRegions } from "./byte-patches.js";

export const BREED_INSPECTION_MAX_BYTES = 64 * 1024 * 1024;

function peChecksum(bytes, checksumOffset) {
  let sum = 0;
  for (let offset = 0; offset < bytes.length; offset += 2) {
    if (offset === checksumOffset || offset === checksumOffset + 2) continue;
    sum += bytes[offset] + (offset + 1 < bytes.length ? bytes[offset + 1] * 256 : 0);
  }
  while (sum > 0xffff) sum = (sum % 65536) + Math.floor(sum / 65536);
  return sum + bytes.length;
}

function overlaps(left, right) {
  return left.byteLength > 0 && right.byteLength > 0 &&
    left.offset < right.offset + right.byteLength && right.offset < left.offset + left.byteLength;
}

function inspectBreedLayout(bytes, { requireLnz = true } = {}) {
  if (!(bytes instanceof Uint8Array)) throw new Error("Breed inspection requires a byte array.");
  if (bytes.length > BREED_INSPECTION_MAX_BYTES) throw new Error("Breed inspection is limited to 64 MiB.");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  function range(offset, size, label) {
    if (!Number.isSafeInteger(offset) || !Number.isSafeInteger(size) ||
        offset < 0 || size < 0 || offset > bytes.length - size) {
      throw new Error(`Truncated or invalid ${label} at byte ${offset}.`);
    }
    return offset;
  }
  const u16 = offset => view.getUint16(range(offset, 2, "PE field"), true);
  const u32 = offset => view.getUint32(range(offset, 4, "PE field"), true);
  if (u16(0) !== 0x5a4d) throw new Error("Not a Windows PE breed container.");
  const pe = u32(60);
  if (pe < 64 || pe % 4 || u32(pe) !== 0x00004550) throw new Error("Invalid or unaligned PE signature.");
  const optional = pe + 24, optionalSize = u16(pe + 20), sectionCount = u16(pe + 6);
  range(optional, optionalSize, "PE optional header");
  if (u16(pe + 4) !== 0x14c || optionalSize < 224 || u16(optional) !== 0x10b) {
    throw new Error("Only x86 PE32 breed containers with complete data directories are supported.");
  }
  if (!(u16(pe + 22) & 0x2000)) throw new Error("Expected a PE DLL resource container.");
  if (sectionCount < 1 || sectionCount > 96 || u32(optional + 92) !== 16) {
    throw new Error("Unsupported PE section or data-directory count.");
  }
  const sectionTable = optional + optionalSize, headerBytes = u32(optional + 60);
  range(sectionTable, sectionCount * 40, "PE section table");
  if (headerBytes < sectionTable + sectionCount * 40) throw new Error("PE sections overlap the headers.");
  range(0, headerBytes, "PE headers");
  if (u32(optional + 128) || u32(optional + 132)) {
    throw new Error("Signed/certificate-bearing breed containers are not supported for copy editing.");
  }
  const sections = [];
  for (let index = 0; index < sectionCount; index++) {
    const entry = sectionTable + index * 40;
    if (u32(entry + 24) || u32(entry + 28) || u16(entry + 32) || u16(entry + 34)) {
      throw new Error("COFF section relocations/line tables are not supported for copy editing.");
    }
    const section = { rva: u32(entry + 12), virtualSize: u32(entry + 8),
      byteLength: u32(entry + 16), offset: u32(entry + 20), flags: u32(entry + 36) };
    range(section.offset, section.byteLength, "PE section data");
    if (section.byteLength && section.offset < headerBytes) throw new Error("PE section data overlaps the headers.");
    const virtualRange = { offset: section.rva, byteLength: Math.max(section.virtualSize, section.byteLength) };
    if (virtualRange.offset + virtualRange.byteLength > 0x100000000) throw new Error("PE virtual range overflows.");
    if (sections.some(other => overlaps(section, other) || overlaps(virtualRange,
      { offset: other.rva, byteLength: Math.max(other.virtualSize, other.byteLength) }))) {
      throw new Error("Overlapping PE sections are not supported.");
    }
    sections.push(section);
  }
  function mapped(rva, size) {
    const section = sections.find(item => rva >= item.rva &&
      rva - item.rva < item.byteLength && size <= item.byteLength - (rva - item.rva));
    if (!section) throw new Error("PE resource/directory RVA is not backed by section data.");
    return { offset: section.offset + rva - section.rva, byteLength: size, section };
  }
  const resourceRva = u32(optional + 112), resourceSize = u32(optional + 116);
  if (!resourceRva || resourceSize < 16) throw new Error("Missing PE resource directory.");
  const root = mapped(resourceRva, resourceSize);
  if (root.section.flags & 0x20000000) throw new Error("Executable resource sections are not supported.");
  const protectedRanges = [{ offset: 0, byteLength: headerBytes }];
  const symbolOffset = u32(pe + 12), symbolCount = u32(pe + 16);
  if (symbolOffset || symbolCount) {
    if (symbolOffset < headerBytes || !symbolCount) throw new Error("Incomplete or header-overlapping COFF symbol table.");
    range(symbolOffset, symbolCount * 18, "COFF symbol table");
    const strings = symbolOffset + symbolCount * 18, stringBytes = u32(strings);
    if (stringBytes < 4) throw new Error("Invalid COFF string table size.");
    range(strings, stringBytes, "COFF string table");
    protectedRanges.push({ offset: symbolOffset, byteLength: symbolCount * 18 + stringBytes });
  }
  for (let index = 0; index < 16; index++) {
    if (index === 2 || index === 4) continue;
    const rva = u32(optional + 96 + index * 8), size = u32(optional + 100 + index * 8);
    if (rva || size) {
      if (!rva || !size) throw new Error("Incomplete PE data directory.");
      const directory = mapped(rva, size);
      protectedRanges.push(directory);
      if (index === 6) {
        if (size % 28) throw new Error("Unsupported PE debug directory size.");
        for (let offset = directory.offset; offset < directory.offset + size; offset += 28) {
          const length = u32(offset + 16), address = u32(offset + 20), pointer = u32(offset + 24);
          if (!length) continue;
          range(pointer, length, "PE debug payload");
          if (address && mapped(address, length).offset !== pointer) throw new Error("Inconsistent PE debug payload mapping.");
          protectedRanges.push({ offset: pointer, byteLength: length });
        }
      }
    }
  }
  function relative(offset, size) {
    if (offset > resourceSize - size) throw new Error("PE resource metadata exceeds its directory bounds.");
    const position = root.offset + offset;
    protectedRanges.push({ offset: position, byteLength: size });
    return position;
  }
  const decoder = new TextDecoder("utf-16le", { fatal: true, ignoreBOM: true });
  function identifier(value) {
    if (!(value & 0x80000000)) return value;
    const offset = value & 0x7fffffff, size = u16(relative(offset, 2));
    if (!size || size > 1024) throw new Error("Unsupported PE resource name length.");
    const start = relative(offset + 2, size * 2);
    let name;
    try { name = decoder.decode(bytes.subarray(start, start + size * 2)); }
    catch (cause) { throw new Error("Invalid UTF-16 PE resource name.", { cause }); }
    if (name.includes("\0")) throw new Error("NUL in PE resource name.");
    return name;
  }
  const resources = [], dataEntries = new Map(), visited = new Set();
  let entryCount = 0;
  function visit(offset, trail) {
    if (trail.length > 2 || visited.has(offset)) throw new Error("Cyclic, aliased or overdeep PE resource directory.");
    visited.add(offset);
    const directory = relative(offset, 16);
    const named = u16(directory + 12), count = named + u16(directory + 14);
    entryCount += count;
    if (entryCount > 16384) throw new Error("PE resource entry budget exceeded.");
    const entries = relative(offset + 16, count * 8), identities = new Set();
    for (let index = 0; index < count; index++) {
      const rawName = u32(entries + index * 8), child = u32(entries + index * 8 + 4);
      if (Boolean(rawName & 0x80000000) !== (index < named)) throw new Error("Invalid PE named/ordinal entry order.");
      const name = identifier(rawName);
      if (identities.has(name)) throw new Error("Duplicate PE resource identity.");
      identities.add(name);
      const path = [...trail, name];
      if (child & 0x80000000) visit(child & 0x7fffffff, path);
      else {
        if (path.length !== 3) throw new Error("PE resource leaf requires type, name and language.");
        const leaf = relative(child, 16), payload = mapped(u32(leaf), u32(leaf + 4));
        if (payload.section.flags & 0x20000000) throw new Error("Executable resource payloads are unsupported.");
        const resource = { kind: path[0], name: path[1], language: path[2],
          offset: payload.offset, byteLength: payload.byteLength, codePage: u32(leaf + 8) };
        resources.push(resource);
        dataEntries.set(resource, leaf);
      }
    }
  }
  visit(0, []);
  const ordered = resources.filter(resource => resource.byteLength).sort((a, b) => a.offset - b.offset);
  for (let index = 1; index < ordered.length; index++) {
    if (overlaps(ordered[index - 1], ordered[index])) throw new Error("Overlapping/aliased resource payloads are unsupported.");
  }
  const lnz = resources.filter(resource => resource.kind === "LNZ");
  if (requireLnz && !lnz.length) throw new Error("No named LNZ resources in this PE container.");
  for (const resource of lnz) {
    if (protectedRanges.some(protectedRange => overlaps(resource, protectedRange))) {
      throw new Error("LNZ data overlaps PE metadata or another data directory.");
    }
    if (bytes.subarray(resource.offset, resource.offset + resource.byteLength).includes(0)) {
      throw new Error("NUL-bearing LNZ resources are not supported for copy editing.");
    }
  }
  const checksumOffset = optional + 64, stored = u32(checksumOffset), calculated = peChecksum(bytes, checksumOffset);
  if (stored && stored !== calculated) throw new Error("PE checksum mismatch; source is not automatically repaired.");
  return {
    inspection: { scope: "breed-pe-resources", fileBytes: bytes.length, resources, lnz,
      checksum: { offset: checksumOffset, stored, calculated, verified: stored !== 0 } },
    pe, optional, sectionTable, headerBytes, sections, dataEntries, protectedRanges,
  };
}

export function inspectBreedFile(bytes) {
  return inspectBreedLayout(bytes).inspection;
}

function sealBreedCopy(result, inspection, requireLnz = true) {
  if (inspection.checksum.stored) {
    new DataView(result.buffer).setUint32(inspection.checksum.offset,
      peChecksum(result, inspection.checksum.offset), true);
  }
  inspectBreedLayout(result, { requireLnz });
  return result;
}

export function patchBreedLnz(bytes, patches) {
  const inspection = inspectBreedFile(bytes);
  return sealBreedCopy(patchLnzRegions(bytes, patches, inspection.lnz, "Breed"), inspection);
}

function appendPeResources(bytes, layout, edits, requireLnz = true) {
  const { inspection, pe, optional, sections, protectedRanges } = layout;
  edits.sort((left, right) => left.leaf - right.leaf);
  if (!edits.length) return new Uint8Array(bytes);
  for (const edit of edits) {
    const target = { offset: edit.leaf, byteLength: 8 };
    const aliases = protectedRanges.filter(item => overlaps(target, item));
    if (aliases.length !== 1 || aliases[0].offset !== edit.leaf || aliases[0].byteLength !== 16 ||
        inspection.resources.some(item => overlaps(target, item))) {
      throw new Error("Resource data entry aliases other metadata or payload; replacement is unsupported.");
    }
  }
  const original = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u32 = offset => original.getUint32(offset, true);
  const align = (value, alignment) => Math.ceil(value / alignment) * alignment;
  const fileAlignment = u32(optional + 36), sectionAlignment = u32(optional + 32);
  const powerOfTwo = value => value > 0 && (value & (value - 1)) === 0;
  if (!powerOfTwo(fileAlignment) || fileAlignment < 512 || fileAlignment > 65536 ||
      !powerOfTwo(sectionAlignment) || sectionAlignment < 4096 || sectionAlignment < fileAlignment) {
    throw new Error("Unsupported PE alignment for resource replacement.");
  }
  const imageSize = u32(optional + 56);
  if (layout.headerBytes % fileAlignment || imageSize % sectionAlignment ||
      imageSize < align(layout.headerBytes, sectionAlignment) ||
      sections.some(section => section.rva % sectionAlignment || section.rva < align(layout.headerBytes, sectionAlignment) ||
        section.offset % fileAlignment || section.byteLength % fileAlignment ||
        section.rva + Math.max(section.virtualSize, section.byteLength) > imageSize)) {
    throw new Error("Inconsistent PE section/image alignment for resource replacement.");
  }
  const slot = layout.sectionTable + sections.length * 40;
  if (sections.length >= 96 || slot + 40 > layout.headerBytes ||
      bytes.subarray(slot, slot + 40).some(value => value !== 0)) {
    throw new Error("No unused zero-filled PE section-header slot; existing headers will not be moved.");
  }
  let payloadSize = 0;
  for (const edit of edits) {
    edit.relativeOffset = align(payloadSize, 4);
    // Even an empty resource needs a backed RVA for the bounded resource reader.
    payloadSize = edit.relativeOffset + Math.max(1, edit.after.length);
  }
  const rawOffset = align(bytes.length, fileAlignment), rawSize = align(payloadSize, fileAlignment);
  const newImageSize = align(imageSize + rawSize, sectionAlignment);
  const initializedSize = u32(optional + 8) + rawSize;
  if (newImageSize > 0xffffffff || initializedSize > 0xffffffff) throw new Error("PE image/data size overflows.");
  if (rawOffset + rawSize > BREED_INSPECTION_MAX_BYTES) throw new Error("Resized breed exceeds the 64 MiB copy budget.");
  const result = new Uint8Array(rawOffset + rawSize), view = new DataView(result.buffer);
  result.set(bytes);
  result.set(new TextEncoder().encode(".petzlnz"), slot);
  view.setUint16(pe + 6, sections.length + 1, true);
  view.setUint32(optional + 8, initializedSize, true);
  view.setUint32(optional + 56, newImageSize, true);
  view.setUint32(slot + 8, payloadSize, true);
  view.setUint32(slot + 12, imageSize, true);
  view.setUint32(slot + 16, rawSize, true);
  view.setUint32(slot + 20, rawOffset, true);
  view.setUint32(slot + 36, 0x40000040, true);
  for (const edit of edits) {
    result.set(edit.after, rawOffset + edit.relativeOffset);
    view.setUint32(edit.leaf, imageSize + edit.relativeOffset, true);
    view.setUint32(edit.leaf + 4, edit.after.length, true);
  }
  return sealBreedCopy(result, inspection, requireLnz);
}

export function inspectBreedLayoutForModule(bytes) {
  return inspectBreedLayout(bytes, { requireLnz: false });
}

function compareResourceKeys(left, right) {
  const ls = typeof left === "string", rs = typeof right === "string";
  if (ls !== rs) return ls ? -1 : 1;
  if (!ls) return left - right;
  const lu = left.toUpperCase(), ru = right.toUpperCase();
  return lu < ru ? -1 : lu > ru ? 1 : 0;
}

function validResourceKey(key) {
  return (typeof key === "string" && key.length >= 1 && key.length <= 255 && !key.includes("\0")) ||
    (Number.isInteger(key) && key >= 0 && key <= 0x7fffffff);
}

// Append a self-contained .rsrc section built from validated resource entries,
// leaving all code, data, export, import and relocation RVAs untouched.
export function replaceModuleResourceTree(bytes, entries) {
  const layout = inspectBreedLayout(bytes, { requireLnz: false });
  const { inspection, pe, optional, sectionTable, sections } = layout;
  if (!Array.isArray(entries) || !entries.length || entries.length > 4096) {
    throw new Error("Module resource replacement requires 1 to 4096 entries.");
  }
  const original = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u32 = offset => original.getUint32(offset, true);
  const align = (value, alignment) => Math.ceil(value / alignment) * alignment;
  const fileAlignment = u32(optional + 36), sectionAlignment = u32(optional + 32);
  const powerOfTwo = value => value > 0 && (value & (value - 1)) === 0;
  if (!powerOfTwo(fileAlignment) || fileAlignment < 512 || fileAlignment > 65536 ||
      !powerOfTwo(sectionAlignment) || sectionAlignment < 4096 || sectionAlignment < fileAlignment) {
    throw new Error("Unsupported PE alignment for resource replacement.");
  }
  const imageSize = u32(optional + 56);
  if (layout.headerBytes % fileAlignment || imageSize % sectionAlignment ||
      imageSize < align(layout.headerBytes, sectionAlignment) ||
      sections.some(section => section.rva % sectionAlignment || section.rva < align(layout.headerBytes, sectionAlignment) ||
        section.offset % fileAlignment || section.byteLength % fileAlignment ||
        section.rva + Math.max(section.virtualSize, section.byteLength) > imageSize)) {
    throw new Error("Inconsistent PE section/image alignment for resource replacement.");
  }
  const slot = sectionTable + sections.length * 40;
  if (sections.length >= 96 || slot + 40 > layout.headerBytes ||
      bytes.subarray(slot, slot + 40).some(value => value !== 0)) {
    throw new Error("No unused zero-filled PE section-header slot; existing headers will not be moved.");
  }
  const types = new Map();
  let totalPayload = 0;
  for (const entry of entries) {
    const { kind, name, language, codePage = 0, bytes: payload } = entry ?? {};
    if (!validResourceKey(kind) || !validResourceKey(name) ||
        !Number.isInteger(language) || language < 0 || language > 65535 ||
        !Number.isInteger(codePage) || codePage < 0 || codePage > 0xffffffff ||
        !(payload instanceof Uint8Array) || !payload.length) {
      throw new Error("Invalid module resource entry.");
    }
    totalPayload += payload.length;
    if (totalPayload > BREED_INSPECTION_MAX_BYTES) throw new Error("Resized module exceeds the 64 MiB copy budget.");
    const tk = typeof kind === "string" ? "S:" + kind.toUpperCase() : "N:" + kind;
    if (!types.has(tk)) types.set(tk, { key: kind, names: new Map() });
    const typeNode = types.get(tk);
    const nk = typeof name === "string" ? "S:" + name.toUpperCase() : "N:" + name;
    if (!typeNode.names.has(nk)) typeNode.names.set(nk, { key: name, leaves: new Map() });
    const nameNode = typeNode.names.get(nk);
    if (nameNode.leaves.has(language)) throw new Error("Duplicate PE resource identity.");
    nameNode.leaves.set(language, { key: language, codePage, bytes: payload });
  }
  const typeNodes = [...types.values()].sort((a, b) => compareResourceKeys(a.key, b.key));
  for (const typeNode of typeNodes) {
    typeNode.children = [...typeNode.names.values()].sort((a, b) => compareResourceKeys(a.key, b.key));
    for (const nameNode of typeNode.children) {
      nameNode.children = [...nameNode.leaves.values()].sort((a, b) => a.key - b.key);
    }
  }
  let cursor = 16 + typeNodes.length * 8;
  for (const typeNode of typeNodes) {
    typeNode.dirOffset = cursor;
    cursor += 16 + typeNode.children.length * 8;
  }
  for (const typeNode of typeNodes) for (const nameNode of typeNode.children) {
    nameNode.dirOffset = cursor;
    cursor += 16 + nameNode.children.length * 8;
  }
  const allLeaves = [];
  for (const typeNode of typeNodes) for (const nameNode of typeNode.children) for (const leaf of nameNode.children) {
    leaf.leafOffset = cursor;
    cursor += 16;
    allLeaves.push(leaf);
  }
  const stringOffsets = new Map();
  const addString = key => {
    if (typeof key !== "string" || stringOffsets.has(key)) return;
    stringOffsets.set(key, cursor);
    cursor += 2 + key.length * 2;
  };
  for (const typeNode of typeNodes) {
    addString(typeNode.key);
    for (const nameNode of typeNode.children) addString(nameNode.key);
  }
  cursor = align(cursor, 4);
  for (const leaf of allLeaves) {
    leaf.dataOffset = cursor;
    cursor = align(cursor + leaf.bytes.length, 4);
  }
  const sectionVirtualSize = cursor;
  const rawOffset = align(bytes.length, fileAlignment), rawSize = align(sectionVirtualSize, fileAlignment);
  const newImageSize = align(imageSize + rawSize, sectionAlignment);
  const initializedSize = u32(optional + 8) + rawSize;
  if (newImageSize > 0xffffffff || initializedSize > 0xffffffff) throw new Error("PE image/data size overflows.");
  if (rawOffset + rawSize > BREED_INSPECTION_MAX_BYTES) throw new Error("Resized module exceeds the 64 MiB copy budget.");
  const result = new Uint8Array(rawOffset + rawSize), view = new DataView(result.buffer);
  result.set(bytes);
  const encoder = new TextEncoder();
  for (let index = 0; index < sections.length; index++) {
    const entry = sectionTable + index * 40;
    let label = "";
    for (let i = 0; i < 8 && result[entry + i]; i++) label += String.fromCharCode(result[entry + i]);
    if (label === ".rsrc") {
      result.fill(0, entry, entry + 8);
      result.set(encoder.encode(".rsrc0"), entry);
    }
  }
  result.set(encoder.encode(".rsrc"), slot);
  view.setUint16(pe + 6, sections.length + 1, true);
  view.setUint32(optional + 8, initializedSize, true);
  view.setUint32(optional + 56, newImageSize, true);
  view.setUint32(optional + 112, imageSize, true);
  view.setUint32(optional + 116, sectionVirtualSize, true);
  view.setUint32(slot + 8, sectionVirtualSize, true);
  view.setUint32(slot + 12, imageSize, true);
  view.setUint32(slot + 16, rawSize, true);
  view.setUint32(slot + 20, rawOffset, true);
  view.setUint32(slot + 36, 0x40000040, true);
  function writeDir(dirOffset, children, leafLevel) {
    const named = children.filter(item => typeof item.key === "string").length;
    view.setUint16(rawOffset + dirOffset + 12, named, true);
    view.setUint16(rawOffset + dirOffset + 14, children.length - named, true);
    children.forEach((child, index) => {
      const at = rawOffset + dirOffset + 16 + index * 8;
      const nameId = typeof child.key === "string" ? (0x80000000 + stringOffsets.get(child.key)) >>> 0 : child.key;
      const target = leafLevel ? child.leafOffset : (0x80000000 + child.dirOffset) >>> 0;
      view.setUint32(at, nameId, true);
      view.setUint32(at + 4, target, true);
    });
  }
  writeDir(0, typeNodes, false);
  for (const typeNode of typeNodes) {
    writeDir(typeNode.dirOffset, typeNode.children, false);
    for (const nameNode of typeNode.children) writeDir(nameNode.dirOffset, nameNode.children, true);
  }
  for (const [text, strOffset] of stringOffsets) {
    view.setUint16(rawOffset + strOffset, text.length, true);
    for (let i = 0; i < text.length; i++) view.setUint16(rawOffset + strOffset + 2 + i * 2, text.charCodeAt(i), true);
  }
  for (const leaf of allLeaves) {
    view.setUint32(rawOffset + leaf.leafOffset, imageSize + leaf.dataOffset, true);
    view.setUint32(rawOffset + leaf.leafOffset + 4, leaf.bytes.length, true);
    view.setUint32(rawOffset + leaf.leafOffset + 8, leaf.codePage, true);
    result.set(leaf.bytes, rawOffset + leaf.dataOffset);
  }
  return sealBreedCopy(result, inspection, false);
}

export function replaceModuleLabels(bytes, labels) {
  const layout = inspectBreedLayout(bytes, { requireLnz: false });
  const { inspection, dataEntries, protectedRanges } = layout;
  const blocks = inspection.resources.filter(item => item.kind === 6 && item.name === 63);
  const [resource] = blocks;
  if (blocks.length !== 1 || !(labels instanceof Uint8Array) || !labels.length ||
      labels.length > Math.min(8192, resource.byteLength + 6 * 96) ||
      protectedRanges.some(range => overlaps(range, resource))) {
    throw new Error("Invalid module label block.");
  }
  if (labels.length <= resource.byteLength) {
    const result = new Uint8Array(bytes);
    result.fill(0, resource.offset, resource.offset + resource.byteLength);
    result.set(labels, resource.offset);
    return sealBreedCopy(result, inspection, false);
  }
  return appendPeResources(bytes, layout, [{ resource, after: labels, leaf: dataEntries.get(resource) }], false);
}

export function replaceBreedLnz(bytes, replacements, labels) {
  const layout = inspectBreedLayout(bytes);
  const { inspection, dataEntries, protectedRanges } = layout;
  if (!Array.isArray(replacements) || replacements.length > 4096) {
    throw new Error("Breed LNZ replacements require an array of at most 4096 resources.");
  }
  const seen = new Set();
  const edits = Array.from(replacements, replacement => {
    if (!replacement || !(replacement.before instanceof Uint8Array) ||
        !(replacement.after instanceof Uint8Array)) {
      throw new Error("Each breed LNZ replacement requires name, language and before/after byte arrays.");
    }
    const { name, language, before, after } = replacement;
    const resource = inspection.lnz.find(item => item.name === name && item.language === language);
    if (!resource) throw new Error("No LNZ resource matches the exact typed name and language.");
    if (seen.has(resource)) throw new Error("Duplicate breed LNZ replacement.");
    seen.add(resource);
    if (before.length !== resource.byteLength ||
        !before.every((value, index) => bytes[resource.offset + index] === value)) {
      throw new Error("Stale breed LNZ replacement: expected complete resource bytes do not match.");
    }
    if (after.length > BREED_INSPECTION_MAX_BYTES) throw new Error("Replacement exceeds the 64 MiB copy budget.");
    if (after.includes(0)) throw new Error("Breed LNZ replacements cannot contain NUL bytes.");
    return { resource, after, leaf: dataEntries.get(resource) };
  }).filter(edit => edit.after.length !== edit.resource.byteLength ||
    !edit.after.every((value, index) => bytes[edit.resource.offset + index] === value));
  // Block 63 carries the breed name and display label. A longer name can
  // share the data section with resized LNZ rows, preserving the other strings.
  if (labels !== undefined) {
    const blocks = inspection.resources.filter(item => item.kind === 6 && item.name === 63);
    const [resource] = blocks;
    if (blocks.length !== 1 || !(labels instanceof Uint8Array) || labels.length <= resource.byteLength ||
        labels.length > resource.byteLength + 4 * 63 || protectedRanges.some(range => overlaps(range, resource))) {
      throw new Error("Invalid expanded breed label block.");
    }
    edits.push({ resource, after: labels, leaf: dataEntries.get(resource) });
  }
  return appendPeResources(bytes, layout, edits, true);
}
