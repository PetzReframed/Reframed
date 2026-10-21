// Shared with the C-locale stream in native-lnz-texture-row.js. Callers establish
// that locale before reading. Installed x86 MSVCIRT5ce0→6730 (28-byte decimal
// scanner)→strtod; hashes/import ABI are in test_native_lnz_lines_paint.py.
// Unlike >>int, a zero-length token leaves the destination unchanged. The
// incomplete-exponent putback reads an UNWRITTEN token[count] byte: explicit
// boundary, not modern strtod's rollback rule. 28 consumed bytes set failbit
// and overwrite the28th token byte with NUL before conversion (27 retained).
export function readNativeLnzDouble(stream, destination, offset) {
  if (!stream.prefix() || !stream.prefix()) return;
  const token = [];
  let exponent = 0, decimal = 0, digits = 0;
  while (token.length < 28) {
    const byte = stream.peek();
    if (byte === -1) { stream.state |= 1; break; }
    if ((token.length === 0 || exponent === 1) && (byte === 43 || byte === 45)) {
      // Repeated exponent signs are accepted by the scanner; strtod decides
      // how much of the resulting token is convertible.
    } else if (byte === 46 && exponent === 0 && decimal === 0) decimal = 1;
    else if ((byte === 69 || byte === 101) && exponent === 0) { decimal++; exponent++; }
    else if (byte >= 48 && byte <= 57) {
      if (exponent) exponent++; else digits++;
    } else break;
    token.push(byte); stream.position++;
  }
  if (token.length === 28) { stream.state |= 2; token.length = 27; }
  else if (exponent === 1) {
    throw new Error("Native LnZ double requires initialized incomplete-exponent putback scratch byte.");
  }
  if (!digits) stream.state |= 2;
  if (token.length) {
    const text = String.fromCharCode(...token), converted = Number.parseFloat(text);
    destination.setFloat64(offset, Number.isNaN(converted) ? 0 : converted, true);
  }
}
