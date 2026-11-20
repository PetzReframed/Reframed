// Stack::Skip 0048d680: 59 bytes through RET 4, excluding alignment;
// SHA256 22723141e9f27e084f8fcf95ad7bcc55e89640f1f27e459345771630982989be.
// ResetStack count lookup at 0047e952 and 0047ec1f: identical 12-byte spans,
// 8d0c40c1e1048b91e01a6400; SHA256
// d021c33f0d9528256555ae8635826d2d7c702ac77fb223f74da77f3746c83f19.
// LEA opcode*3; SHL 4; MOV [00641ae0+offset] reads the descriptor's DWORD
// argument_count, NOT its name suffix or type-signature length (see ordinal 55).
// world.stackCommands is the existing /api/scripts/... summary.commands array
// (server/petz/scp.py CommandSpec), in native ordinal order: {opcode, name,
// argument_count, type_signature, file_offset}. Only reached argument_count is
// read; all other descriptor fields are informational. No separate arity table.
// Stack words are signed DWORDs, with the mutable native-stack-reset.js schema.
// Skip reads only operand heads: RAND skips exactly two opaque payload words,
// without dereferencing them, recursively decoding groups, or drawing RNG.
export function createNativeStackOperands(world) {
  const integer = (value, name, low = -2147483648, high = 2147483647) => {
    if (!Number.isInteger(value) || value < low || value > high) {
      throw new Error(`Native stack operands requires ${name} in ${low}..${high}.`);
    }
    return value;
  };
  function skipStackOperands(stack, count) {
    integer(count, "count");
    if (count <= 0) return;
    // Native loads the backing pointer once, before the first cursor read.
    const words = stack?.words;
    if (!Array.isArray(words)) throw new Error("Native stack operands requires stack.words.");
    for (let remaining = count; remaining > 0; remaining--) {
      const cursor = integer(stack.field98, "stack.field98");
      integer(cursor, "stack word index", 0, words.length - 1);
      const word = integer(words[cursor], "stack word");
      stack.field98 = (cursor + 1) | 0;
      if (word === 0x4000002f) stack.field98 = (cursor + 3) | 0;
    }
  }
  function getStackVerbOperandCount(opcode) {
    integer(opcode, "opcode", 0x40000000);
    // Both instructions wrap to 32 bits. The base opcode cancels modulo 2^32,
    // as do aliases spaced by 0x10000000. Not every wrapped address names a
    // count field; fail explicitly instead of fabricating unmodeled memory.
    const byteOffset = Math.imul(opcode, 48) >>> 0;
    if (byteOffset % 48 !== 0) {
      throw new Error("Native stack operands lookup does not address a descriptor count.");
    }
    const commands = world?.stackCommands;
    if (!Array.isArray(commands)) throw new Error("Native stack operands requires world.stackCommands.");
    const index = byteOffset / 48;
    const descriptor = commands[index];
    if (!descriptor || typeof descriptor !== "object" || Array.isArray(descriptor)) {
      throw new Error(`Native stack operands requires stackCommands[${index}].`);
    }
    return integer(descriptor.argument_count, `stackCommands[${index}].argument_count`);
  }
  return { skipStackOperands, getStackVerbOperandCount };
}
