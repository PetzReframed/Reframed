"""SCP behaviour script libraries as structured JSON: scripts/<NAME>.json.

Handles both 32-bit V2.001 script libraries (Petz 5 and Babyz, header/footer "PFM_[V2.001]...", opcodes 0x40000000 + n)
and 16-bit V1 script libraries (Oddballz, NUL-terminated copyright signature, opcodes 30000 + n). Each action names its
state transition, metadata words, script count and starting script index; each script lists its opcode ("op:<n>") and
integer tokens without external command-table dependencies, automatically recalculating pool word offsets on encode.
Any resource that does not decode and rebuild byte for byte stays raw (<NAME>.raw) with its reason in note["raw"].
"""

from __future__ import annotations

import json
import struct

from tools.petz.assets.kinds import _json_or_raw

KIND = "scripts"
TYPES = ("SCP",)
README = (
    "| `scripts/<NAME>.json` | Structured behaviour script libraries (`reframed-scp-v1`), reconstructed byte for "
    "byte by the build. See the [Petz/Babyz SCP decoder](../../server/petz/scp.py) and "
    "[Oddballz SCP decoder](../../server/oddballz/scp.py). |"
)
FORMAT = "reframed-scp-v1"
V2_OPCODE_BASE = 0x40000000
V2_OPCODE_LIMIT = 0x40010000
V1_OPCODE_BASE = 30000
V1_OPCODE_LIMIT = 31000


def _decode_token_32(word: int) -> int | str:
    if V2_OPCODE_BASE <= word < V2_OPCODE_LIMIT:
        return f"op:{word - V2_OPCODE_BASE}"
    return word if word < 0x80000000 else word - 0x100000000


def _encode_token_32(token: int | str) -> int:
    if isinstance(token, str):
        if not token.startswith("op:"):
            raise ValueError(f"invalid 32-bit SCP token {token!r}")
        ordinal = int(token[3:])
        if not 0 <= ordinal < (V2_OPCODE_LIMIT - V2_OPCODE_BASE):
            raise ValueError(f"32-bit SCP opcode ordinal out of range: {ordinal}")
        return V2_OPCODE_BASE + ordinal
    if type(token) is not int or not -0x80000000 <= token <= 0xFFFFFFFF:
        raise ValueError(f"invalid 32-bit SCP literal {token!r}")
    return token & 0xFFFFFFFF


def _decode_token_16(word: int) -> int | str:
    if V1_OPCODE_BASE <= word < V1_OPCODE_LIMIT:
        return f"op:{word - V1_OPCODE_BASE}"
    return word


def _encode_token_16(token: int | str) -> int:
    if isinstance(token, str):
        if not token.startswith("op:"):
            raise ValueError(f"invalid 16-bit SCP token {token!r}")
        ordinal = int(token[3:])
        if not 0 <= ordinal < (V1_OPCODE_LIMIT - V1_OPCODE_BASE):
            raise ValueError(f"16-bit SCP opcode ordinal out of range: {ordinal}")
        return V1_OPCODE_BASE + ordinal
    if type(token) is not int or not -0x8000 <= token <= 0xFFFF:
        raise ValueError(f"invalid 16-bit SCP literal {token!r}")
    return token & 0xFFFF


def _decode_v2(data: bytes) -> dict:
    if len(data) < 148 or data[61] != 0 or data[-62:] != data[:62]:
        raise ValueError("truncated or mismatched SCP V2.001 header/footer")
    head = data[:62]
    nul = head.find(0)
    if nul <= 0 or any(head[nul:]):
        raise ValueError("SCP V2.001 header has non-zero bytes after NUL")
    signature = head[:nul].decode("cp1252")
    state_count, start_state, h0, h1, action_count = struct.unpack_from("<5I", data, 62)
    if action_count > (len(data) - 148) // 32:
        raise ValueError("SCP V2.001 action table exceeds bounds")
    pool_offset = 86 + action_count * 32
    pool_words, = struct.unpack_from("<I", data, pool_offset - 4)
    if pool_offset + pool_words * 4 + 62 != len(data):
        raise ValueError("SCP V2.001 pool length disagrees with resource size")
    words = struct.unpack_from(f"<{pool_words}I", data, pool_offset)

    script_list = []
    index_by_offset: dict[int, int] = {}
    pos = 0
    while pos < pool_words:
        size = words[pos]
        if size < 2 or pos + size > pool_words or words[pos + 1] != V2_OPCODE_BASE:
            raise ValueError(f"invalid V2.001 script boundary at word {pos}")
        idx = len(script_list)
        index_by_offset[pos] = idx
        tokens = [_decode_token_32(w) for w in words[pos + 1:pos + size]]
        script_list.append({"index": idx, " tokens": tokens})
        pos += size

    actions = []
    for rec in range(action_count):
        aid, scount, sstart, send, m0, m1, m2, m3, m4, m5, soff = struct.unpack_from("<4I6HI", data, 82 + rec * 32)
        row: dict = {
            "id": aid,
            "startState": sstart,
            "endState": send,
            "metadata": [m0, m1, m2, m3, m4, m5],
            "scriptCount": scount,
        }
        if soff in index_by_offset:
            row["firstScript"] = index_by_offset[soff]
            if row["firstScript"] + scount > len(script_list):
                raise ValueError(f"action {aid} script range exceeds script pool")
        elif scount == 0:
            row["rawWordOffset"] = soff
        else:
            raise ValueError(f"action {aid} points to non-script word offset {soff}")
        actions.append(row)

    return {
        "format": FORMAT,
        "wordBits": 32,
        "signature": signature,
        "stateCount": state_count,
        "startState": start_state,
        "headerWords": [h0, h1],
        "actions": actions,
        "scripts": [{"index": item["index"], "tokens": item[" tokens"]} for item in script_list],
    }


def _decode_v1(data: bytes) -> dict:
    nul = data.find(0)
    if nul <= 0:
        raise ValueError("SCP V1 signature is not NUL-terminated")
    signature = data[:nul].decode("cp1252")
    at = nul + 1
    if at + 12 > len(data):
        raise ValueError("truncated SCP V1 header")
    state_count, start_state, reserved_word, action_count = struct.unpack_from("<4H", data, at)
    pool_at = at + 8 + 16 * action_count
    if action_count > 8192 or pool_at + 4 > len(data):
        raise ValueError("SCP V1 action table exceeds bounds")
    pool_words, = struct.unpack_from("<I", data, pool_at)
    if pool_at + 4 + 2 * pool_words != len(data):
        raise ValueError("SCP V1 pool length disagrees with resource size")
    words = struct.unpack_from(f"<{pool_words}H", data, pool_at + 4)

    script_list = []
    index_by_offset: dict[int, int] = {}
    pos = 0
    while pos < pool_words:
        size = words[pos]
        if size < 3 or pos + size > pool_words or words[pos + 1] != V1_OPCODE_BASE:
            raise ValueError(f"invalid V1 script boundary at word {pos}")
        idx = len(script_list)
        index_by_offset[pos] = idx
        tokens = [_decode_token_16(w) for w in words[pos + 1:pos + size]]
        script_list.append({"index": idx, "tokens": tokens})
        pos += size

    actions = []
    for rec in range(action_count):
        scount, sstart, send, m0, m1, m2, soff = struct.unpack_from("<6HI", data, at + 8 + rec * 16)
        row: dict = {
            "id": rec,
            "startState": sstart,
            "endState": send,
            "metadata": [m0, m1, m2],
            "scriptCount": scount,
        }
        if soff in index_by_offset:
            row["firstScript"] = index_by_offset[soff]
            if row["firstScript"] + scount > len(script_list):
                raise ValueError(f"action {rec} script range exceeds script pool")
        elif scount == 0:
            row["rawWordOffset"] = soff
        else:
            raise ValueError(f"action {rec} points to non-script word offset {soff}")
        actions.append(row)

    return {
        "format": FORMAT,
        "wordBits": 16,
        "signature": signature,
        "stateCount": state_count,
        "startState": start_state,
        "reservedWord": reserved_word,
        "actions": actions,
        "scripts": script_list,
    }


def decode_scp(data: bytes) -> dict:
    if data.startswith(b"PFM_[V2.001]"):
        return _decode_v2(data)
    return _decode_v1(data)


def encode_scp(doc: dict) -> bytes:
    if not isinstance(doc, dict) or doc.get("format") != FORMAT:
        raise ValueError("not a reframed-scp-v1 script library")
    word_bits = doc.get("wordBits")
    scripts_doc = doc.get("scripts")
    actions_doc = doc.get("actions")
    if word_bits not in (16, 32) or not isinstance(scripts_doc, list) or not isinstance(actions_doc, list):
        raise ValueError("invalid SCP wordBits, scripts or actions")

    pool_words: list[int] = []
    offsets_by_index: list[int] = []
    token_encoder = _encode_token_32 if word_bits == 32 else _encode_token_16
    for idx, item in enumerate(scripts_doc):
        if not isinstance(item, dict) or not isinstance(item.get("tokens"), list) or len(item["tokens"]) < 1:
            raise ValueError(f"invalid script entry {idx}")
        offsets_by_index.append(len(pool_words))
        encoded_tokens = [token_encoder(tok) for tok in item["tokens"]]
        pool_words.append(1 + len(encoded_tokens))
        pool_words.extend(encoded_tokens)

    def resolve_offset(action_row: dict) -> int:
        if "firstScript" in action_row:
            sidx = int(action_row["firstScript"])
            if not 0 <= sidx < len(offsets_by_index):
                raise ValueError(f"action firstScript {sidx} out of range")
            return offsets_by_index[sidx]
        if int(action_row.get("scriptCount", 0)) == 0 and "rawWordOffset" in action_row:
            return int(action_row["rawWordOffset"])
        raise ValueError("action missing firstScript")

    sig_raw = str(doc["signature"]).encode("cp1252")
    if b"\x00" in sig_raw:
        raise ValueError("SCP signature cannot contain NUL")

    if word_bits == 32:
        if len(sig_raw) >= 62:
            raise ValueError("SCP V2.001 signature exceeds 61 bytes")
        head62 = sig_raw.ljust(62, b"\x00")
        hwords = doc.get("headerWords", [0, 0])
        if not isinstance(hwords, list) or len(hwords) != 2:
            raise ValueError("SCP V2.001 headerWords requires 2 integers")
        out = bytearray()
        out += head62
        out += struct.pack("<5I", int(doc["stateCount"]), int(doc["startState"]), int(hwords[0]), int(hwords[1]), len(actions_doc))
        for row in actions_doc:
            meta = row.get("metadata", [0, 0, 0, 0, 0, 0])
            if not isinstance(meta, list) or len(meta) != 6:
                raise ValueError("SCP V2.001 action metadata requires 6 words")
            out += struct.pack(
                "<4I6HI",
                int(row["id"]),
                int(row["scriptCount"]),
                int(row["startState"]),
                int(row["endState"]),
                int(meta[0]), int(meta[1]), int(meta[2]), int(meta[3]), int(meta[4]), int(meta[5]),
                resolve_offset(row),
            )
        out += struct.pack("<I", len(pool_words))
        out += struct.pack(f"<{len(pool_words)}I", *pool_words)
        out += head62
        return bytes(out)

    # 16-bit Oddballz SCP
    out = bytearray()
    out += sig_raw + b"\x00"
    out += struct.pack(
        "<4H",
        int(doc["stateCount"]),
        int(doc["startState"]),
        int(doc.get("reservedWord", 0)),
        len(actions_doc),
    )
    for idx, row in enumerate(actions_doc):
        meta = row.get("metadata", [0, 0, 0])
        if not isinstance(meta, list) or len(meta) != 3:
            raise ValueError(f"SCP V1 action {idx} metadata requires 3 words")
        out += struct.pack(
            "<6HI",
            int(row["scriptCount"]),
            int(row["startState"]),
            int(row["endState"]),
            int(meta[0]), int(meta[1]), int(meta[2]),
            resolve_offset(row),
        )
    out += struct.pack("<I", len(pool_words))
    out += struct.pack(f"<{len(pool_words)}H", *pool_words)
    return bytes(out)


def dump_scp(doc: dict) -> bytes:
    """Format an SCP JSON document compactly with one readable line per action and per script."""
    lines = [
        "{",
        f'  "format": {json.dumps(doc["format"])},',
        f'  "wordBits": {json.dumps(doc["wordBits"])},',
        f'  "signature": {json.dumps(doc["signature"], ensure_ascii=False)},',
        f'  "stateCount": {json.dumps(doc["stateCount"])},',
        f'  "startState": {json.dumps(doc["startState"])},',
    ]
    if doc["wordBits"] == 32:
        lines.append(f'  "headerWords": {json.dumps(doc["headerWords"])},')
    else:
        lines.append(f'  "reservedWord": {json.dumps(doc["reservedWord"])},')
    actions = doc["actions"]
    if not actions:
        lines.append('  "actions": [],')
    else:
        lines.append('  "actions": [')
        lines.append(",\n".join("    " + json.dumps(row, ensure_ascii=False) for row in actions))
        lines.append("  ],")
    scripts_list = doc["scripts"]
    if not scripts_list:
        lines.append('  "scripts": []')
    else:
        lines.append('  "scripts": [')
        lines.append(",\n".join("    " + json.dumps(row, ensure_ascii=False) for row in scripts_list))
        lines.append("  ]")
    lines.append("}\n")
    return "\n".join(lines).encode("utf-8")


def scp_bytes_from_file(path: str, raw: bytes) -> bytes:
    return encode_scp(json.loads(raw)) if path.endswith(".json") else raw


def to_files(entries: list) -> dict:
    return _json_or_raw.to_files(entries, decode_scp, encode_scp, dump_scp, _json_or_raw.folder_path(KIND))


def from_files(files: dict, entries: list) -> dict:
    out = {}
    for entry in entries:
        raw = files[entry.file]
        if entry.file.endswith(".json"):
            out[entry] = encode_scp(json.loads(raw))
        else:
            out[entry] = raw
    return out
