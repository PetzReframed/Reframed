// Stack::Compress, 0048d730..0048d77e inclusive RET (79 bytes).
// SHA-256: aa890bf2f4ca9ed12fc5b13514fd8f4a2056de3f2ee15bda88364c0cdadce902
// Pins: 0048d739=7442; 0048d74c=8d34b8; 0048d74f=7e0d;
// 0048d751=8b3e83c604893883c0044a75f3;
// 0048d75e=8b81980000008b91900000002bd0;
// 0048d76c=c7819800000000000000899190000000.
//
// words models the DWORD allocation at +9c, not just its live prefix.
// field90 is the signed logical end; field98 is the signed read cursor.
// No other raw fields are required or initialized. In particular, field94,
// field84 and savedPositions are neither read nor rebased. Neither array is
// replaced, shortened, or cleared, and words outside the copy remain intact.
// Arithmetic and scaled source offsets wrap as x86 DWORDs. Addresses outside
// words are malformed memory, not permission to grow the backing allocation.
// A positive copy exceeding 1,048,576 words fails before copying (host budget).
export function compressNativeStack(stack) {
  const integer = (value, name) => {
    if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) {
      throw new Error(`Native stack compress malformed memory: ${name} must be a signed DWORD.`);
    }
    return value;
  };
  if (!stack || typeof stack !== "object" || Array.isArray(stack)) {
    throw new Error("Native stack compress malformed memory: stack record is required.");
  }
  const cursor = integer(stack.field98, "field98");
  if (cursor === 0) return;

  const end = integer(stack.field90, "field90");
  const words = stack.words;
  const count = (end - cursor) | 0;
  // LEA uses the low 32 bits of cursor * 4; the allocation's base is words[0].
  let source = (cursor >>> 0) % 0x40000000;
  if (count > 1048576) {
    throw new Error("Native stack compress copy exceeded the 1048576-word budget.");
  }
  if (count > 0 && !Array.isArray(words)) {
    throw new Error("Native stack compress malformed memory: words allocation is required.");
  }
  for (let destination = 0; destination < count; destination++) {
    if (source >= words.length) {
      throw new Error(`Native stack compress malformed memory: source words[${source}] is outside allocation.`);
    }
    const word = integer(words[source], `words[${source}]`);
    source = (source + 1) % 0x40000000;
    if (destination >= words.length) {
      throw new Error(`Native stack compress malformed memory: destination words[${destination}] is outside allocation.`);
    }
    words[destination] = word;
  }
  // Native reloads BOTH scalars after copying, before either scalar write.
  const finalCursor = integer(stack.field98, "field98");
  const finalEnd = integer(stack.field90, "field90");
  const remaining = (finalEnd - finalCursor) | 0;
  stack.field98 = 0;
  stack.field90 = remaining;
}
