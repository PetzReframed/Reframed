"""SCP resources of Oddballz: the script libraries, in 16-bit words.

The design is Petz 5's SCP (server/petz/scp.py) one generation earlier: a NUL-ended text, a header, one record per action
and a pool of scripts. Here everything is 16-bit, an action's number is its place in the table, opcodes are
30000 + n, and there is no footer.

  text, NUL
  4 words: state count, start state, a word that is 0 in every file, action count
  per action 16 bytes: script count, start state, end state, three words (unknown), the 32-bit word offset of its
    first script in the pool
  32-bit word count of the pool, then the pool
A script is its size in words (itself included), 30000 (startPos), its instructions, and the endPos opcode. An
action's scripts follow one another. Instructions are not decoded here: that needs the program's command table.
"""

from __future__ import annotations

import struct

START_POS = 30000
MAX_ACTIONS = 8192


class ScpError(ValueError):
    """Not an Oddballz script library, or damaged."""


def read(data: bytes) -> dict:
    """A script library: {"text", "states", "startState", "word", "actions": [{"scripts": [pool offsets], "start",
    "end", "words"}], "pool": the pool's words, "scripts": {pool offset: size in words}, "endPos": the closing
    opcode, "size": the library's length in bytes}. Bytes after "size" (resource padding) are ignored."""
    end_of_text = data.find(b"\0")
    if end_of_text < 0:
        raise ScpError("SCP text is not closed")
    at = end_of_text + 1
    try:
        states, start_state, word, action_count = struct.unpack_from("<4H", data, at)
        if action_count > MAX_ACTIONS:
            raise ScpError("SCP action count is out of range")
        rows = [struct.unpack_from("<6HI", data, at + 8 + 16 * index) for index in range(action_count)]
        pool_at = at + 8 + 16 * action_count
        pool_words, = struct.unpack_from("<I", data, pool_at)
        if pool_at + 4 + 2 * pool_words > len(data):
            raise ScpError("SCP script pool runs past the end")
        pool = struct.unpack_from(f"<{pool_words}H", data, pool_at + 4)
    except struct.error as error:
        raise ScpError(f"SCP is truncated ({error})") from error
    scripts, position, end_pos = {}, 0, None
    while position < pool_words:
        size = pool[position]
        if size < 3 or position + size > pool_words or pool[position + 1] != START_POS:
            raise ScpError(f"invalid script at pool word {position}")
        last = pool[position + size - 1]
        if end_pos is None:
            end_pos = last
        if last != end_pos or last <= START_POS:
            raise ScpError(f"script at pool word {position} does not end with endPos")
        scripts[position] = size
        position += size
    actions = []
    for number, (count, start, end, *words, offset) in enumerate(rows):
        offsets = []
        for _ in range(count):
            if offset not in scripts:
                raise ScpError(f"action {number} does not start at a script")
            offsets.append(offset)
            offset += scripts[offset]
        actions.append({"scripts": offsets, "start": start, "end": end, "words": words})
    return {"text": data[:end_of_text].decode("cp1252"), "states": states, "startState": start_state, "word": word,
            "actions": actions, "pool": pool, "scripts": scripts, "endPos": end_pos,
            "size": pool_at + 4 + 2 * pool_words}
