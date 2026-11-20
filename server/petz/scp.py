"""Independent SCP V2.001 reader using imported original command metadata."""

from __future__ import annotations

from dataclasses import asdict, dataclass
from functools import lru_cache
from pathlib import Path
import re

from server.petz.assets import MAX_FRAME_TRACE, AssetError, AssetStore, unpack

OPCODE_BASE = 0x40000000


@dataclass(frozen=True)
class CommandSpec:
    opcode: int
    name: str
    argument_count: int
    type_signature: str
    file_offset: int


def command_table(executable: bytes) -> tuple[CommandSpec, ...]:
    candidates = []
    start = executable.find(b"startPos\0")
    while start != -1:
        if start >= 14 and executable[start + 48:start + 60] == b"actionDone0\0":
            candidates.append(start)
        start = executable.find(b"startPos\0", start + 1)
    if len(candidates) != 1:
        raise AssetError("Cannot uniquely locate the original SCP command descriptor table")
    specs = []
    for ordinal in range(256):
        offset = candidates[0] + ordinal * 48
        count = unpack(executable, "<I", offset - 14)[0]
        unpack(executable, "<34s", offset)
        raw_name = executable[offset:offset + 34]
        raw_types = executable[offset - 10:offset]
        try:
            name = raw_name.split(b"\0", 1)[0].decode("ascii")
            signature = raw_types.split(b"\0", 1)[0].decode("ascii")
        except UnicodeDecodeError as exc:
            raise AssetError("Invalid command descriptor text") from exc
        if (b"\0" not in raw_name or not re.fullmatch(r"[A-Za-z][A-Za-z0-9]*", name)
                or count > 10 or len(signature) < count):
            raise AssetError(f"Malformed command descriptor at byte {offset}")
        specs.append(CommandSpec(OPCODE_BASE + ordinal, name, count, signature, offset))
        if name == "endPos":
            if specs[0].argument_count != 0 or count != 0:
                raise AssetError("SCP boundary descriptors must have no operands")
            return tuple(specs)
    raise AssetError("SCP command descriptor table has no endPos marker")


@dataclass(frozen=True)
class Expression:
    command: str
    arguments: tuple[int | Expression, ...]


@dataclass(frozen=True)
class Instruction:
    word_offset: int
    opcode: int | None
    command: str
    arguments: tuple[int | Expression, ...]


@dataclass(frozen=True)
class Script:
    word_offset: int
    word_count: int
    instructions: tuple[Instruction, ...]


@dataclass(frozen=True)
class Action:
    id: int
    start_state: int
    end_state: int
    metadata: tuple[int, ...]
    scripts: tuple[int, ...]


class ScpFile:
    def __init__(self, data: bytes, specs: tuple[CommandSpec, ...]):
        if len(data) < 148 or not data.startswith(b"PFM_[V2.001]") or data[61] != 0:
            raise AssetError("Unsupported or truncated SCP V2.001 header")
        self.state_count, self.start_state, *header_words = unpack(data, "<4I", 62)
        self.header_words = tuple(header_words)
        action_count = unpack(data, "<I", 78)[0]
        if action_count > (len(data) - 148) // 32:
            raise AssetError("SCP action table exceeds resource bounds")
        pool_offset = 86 + action_count * 32
        pool_words = unpack(data, "<I", pool_offset - 4)[0]
        if pool_offset + pool_words * 4 + 62 != len(data):
            raise AssetError("SCP script-pool size does not match resource length")
        if data[-62:] != data[:62]:
            raise AssetError("SCP footer does not match its header")
        words = unpack(data, f"<{pool_words}I", pool_offset)
        by_opcode = {spec.opcode: spec for spec in specs}
        if not specs or specs[0].name != "startPos" or specs[-1].name != "endPos":
            raise AssetError("Invalid SCP command metadata")
        self.scripts: dict[int, Script] = {}
        position = 0
        while position < pool_words:
            size = words[position]
            end = position + size
            if size < 3 or end > pool_words:
                raise AssetError(f"Invalid SCP script size at word {position}")
            cursor = position + 1

            def operand(depth: int = 0) -> int | Expression:
                nonlocal cursor
                if cursor >= end or depth >= 16:
                    raise AssetError(f"Truncated or excessively nested SCP operand at word {cursor}")
                word = words[cursor]
                cursor += 1
                if OPCODE_BASE <= word < 0x80000000:
                    spec = by_opcode.get(word)
                    if spec is None or spec.name != "rand2" or spec.argument_count != 2:
                        raise AssetError(f"Unsupported SCP operand expression 0x{word:08x}")
                    return Expression(spec.name, tuple(operand(depth + 1) for _ in range(2)))
                return word if word < 0x80000000 else word - 0x100000000

            instructions = []
            while cursor < end:
                instruction_offset = cursor
                word = words[cursor]
                cursor += 1
                if word < OPCODE_BASE:
                    instructions.append(Instruction(instruction_offset, None, "frame", (word,)))
                    continue
                spec = by_opcode.get(word)
                if spec is None:
                    raise AssetError(f"Unknown SCP opcode 0x{word:08x} at word {instruction_offset}")
                arguments = tuple(operand() for _ in range(spec.argument_count))
                instructions.append(Instruction(instruction_offset, word, spec.name, arguments))
            if (instructions[0].command != "startPos" or instructions[-1].command != "endPos"
                    or any(item.command in ("startPos", "endPos") for item in instructions[1:-1])):
                raise AssetError(f"Invalid SCP script boundary markers at word {position}")
            self.scripts[position] = Script(position, size, tuple(instructions))
            position = end
        self.actions: dict[int, Action] = {}
        for record in range(action_count):
            row = unpack(data, "<4I6HI", 82 + record * 32)
            action_id, script_count, start_state, end_state = row[:4]
            if action_id in self.actions or script_count > len(self.scripts):
                raise AssetError("Duplicate SCP action ID or invalid script count")
            offset = row[-1]
            offsets = []
            for _ in range(script_count):
                script = self.scripts.get(offset)
                if script is None:
                    raise AssetError(f"Action {action_id} references a non-script boundary at word {offset}")
                offsets.append(offset)
                offset += script.word_count
            self.actions[action_id] = Action(action_id, start_state, end_state, tuple(row[4:10]), tuple(offsets))
        self.pool_offset = pool_offset
        self.pool_words = pool_words


def motion_frames(script: Script, maximum_frames: int = MAX_FRAME_TRACE) -> list[int]:
    """Build only side-effect-free linear frame traces; never skip unknown actions."""
    frames = []
    for instruction in script.instructions:
        name = instruction.command
        args = instruction.arguments
        if name in ("startPos", "endPos"):
            continue
        if name not in ("frame", "sequence2") or any(not isinstance(arg, int) for arg in args):
            raise AssetError(f"Motion preview cannot execute {name}; no commands were skipped")
        literals: list[int] = []
        for arg in args:
            if isinstance(arg, int):
                literals.append(arg)
        if len(literals) != (1 if name == "frame" else 2):
            raise AssetError(f"Invalid operand count for {name}")
        if name == "frame":
            start = stop = literals[0]
        else:
            start, stop = literals
        if start < 0 or stop < 0:
            raise AssetError("Motion preview supports only non-negative frame sequences")
        if len(frames) + abs(stop - start) + 1 > maximum_frames:
            raise AssetError(f"Motion preview exceeds the {maximum_frames}-frame limit")
        step = 1 if stop >= start else -1
        frames.extend(range(start, stop + step, step))
    if not frames:
        raise AssetError("This script has no animation frames to preview")
    return frames


def _random_words(arguments: tuple[int | Expression, ...]) -> list[int]:
    if len(arguments) != 2:
        raise AssetError("rand2 requires two literal signed bounds")
    words = [OPCODE_BASE + 0x2f]
    for bound in arguments:
        if type(bound) is not int or not -0x80000000 <= bound <= 0x7fffffff:
            raise AssetError("rand2 requires two literal signed bounds; nested expressions are unsupported")
        words.append(bound)
    return words


def sequence_words(script: Script, maximum_words: int = MAX_FRAME_TRACE) -> list[int]:
    """Encode frame programs while preserving deferred runtime random tokens."""
    code = script.instructions
    if (len(code) < 3 or code[0].command != "startPos" or code[-1].command != "endPos"
            or code[0].arguments or code[-1].arguments):
        raise AssetError("Frame programs require nonempty content between startPos and endPos")
    words = []
    for instruction in code[1:-1]:
        args = instruction.arguments
        if instruction.command == "frame" and len(args) == 1 and type(args[0]) is int and 0 <= args[0] < OPCODE_BASE:
            words.append(args[0])
        elif instruction.command == "rand2":
            token = _random_words(args)
            if any(bound >= OPCODE_BASE for bound in token[1:]):
                raise AssetError("Runtime random bounds must be literal signed words below the command threshold")
            words.extend(token)
        elif (instruction.command in ("sequence2", "sequenceToEnd1", "sequenceToStart1")
              and len(args) == (2 if instruction.command == "sequence2" else 1)):
            words.append(OPCODE_BASE + {"sequence2": 0x33, "sequenceToEnd1": 0x34, "sequenceToStart1": 0x35}[instruction.command])
            for argument in args:
                if type(argument) is int and 0 <= argument < OPCODE_BASE:
                    words.append(argument)
                elif isinstance(argument, Expression) and argument.command == "rand2":
                    words.extend(_random_words(argument.arguments))
                else:
                    raise AssetError("Sequence endpoints require plain nonnegative frame literals or rand2 with two literal signed bounds")
        else:
            raise AssetError(f"Frame programs cannot prepare {instruction.command}; no commands were skipped")
        if len(words) > maximum_words:
            raise AssetError(f"Frame program exceeds the remaining {maximum_words}-word import limit")
    return words


class ScriptLibrary:
    def __init__(self, assets: AssetStore):
        self.assets = assets

    @lru_cache(maxsize=1)
    def specs(self) -> tuple[CommandSpec, ...]:
        return command_table(self.assets.command_file.read_bytes())

    def sources(self, breed_id: str) -> dict[str, tuple[Path, str]]:
        species, breed_path = self.assets.breeds[breed_id]
        base = self.assets.resource_root / ("Catz 5 Rez.dll" if species == "cat" else "Dogz 5 Rez.dll")
        return {
            f"{scope}:{resource.name}": (path, resource.name)
            for scope, path in (("species", base), ("breed", breed_path))
            for resource in self.assets.pe(path).resources if resource.kind == "SCP"
        }

    @lru_cache(maxsize=6)
    def read(self, path: Path, resource: str) -> ScpFile:
        return ScpFile(self.assets.pe(path).get("SCP", resource), self.specs())

    def describe(self, breed_id: str, source: str | None, action_id: int | None, script_index: int = 0) -> dict:
        sources = self.sources(breed_id)
        if source is None:
            return {
                "sources": [{"id": key, "container": path.name, "resource": resource}
                            for key, (path, resource) in sources.items()],
                "commands": [asdict(spec) for spec in self.specs()],
                "descriptorNotes": [
                    f"{spec.name}: operand count {spec.argument_count}, raw type signature {spec.type_signature!r}; "
                    "the decoder uses the explicit operand count."
                    for spec in self.specs() if len(spec.type_signature) != spec.argument_count
                ],
            }
        if source not in sources:
            raise AssetError("Unknown SCP source for this breed")
        path, resource = sources[source]
        scp = self.read(path, resource)
        if action_id is None:
            return {
                "source": source, "stateCount": scp.state_count, "startState": scp.start_state,
                "headerWords": scp.header_words, "actionCount": len(scp.actions),
                "scriptCount": len(scp.scripts), "poolWords": scp.pool_words,
                "actions": [{"id": action.id, "startState": action.start_state,
                             "endState": action.end_state, "scriptCount": len(action.scripts),
                             "transitionEligible": action.metadata[2] != 0}
                            for action in scp.actions.values()],
            }
        if action_id not in scp.actions:
            raise AssetError(f"Unknown action {action_id} in {source}")
        action = scp.actions[action_id]
        if not 0 <= script_index < len(action.scripts):
            raise AssetError(f"Script index out of range for action {action_id}")
        script = scp.scripts[action.scripts[script_index]]
        try:
            trace = motion_frames(script)
            preview = {"available": True, "frameCount": len(trace),
                       "firstFrame": trace[0], "lastFrame": trace[-1]}
        except AssetError as exc:
            preview = {"available": False, "reason": str(exc)}
        return {
            "source": source, "action": asdict(action), "scriptIndex": script_index,
            "scriptCount": len(action.scripts), "script": asdict(script),
            "byteOffset": scp.pool_offset + script.word_offset * 4,
            "motionPreview": preview,
            "limitations": [
                "Read-only decoding and optional control-flow tracing, not original pet AI.",
                "Species and breed resources are shown separately; action override/merge rules are not applied.",
                "Action metadata stays available as raw fields; its third word controls transition eligibility.",
                "Frame-only previews accept literal frames and inclusive sequence2 ranges in either direction.",
                "Optional state-aware traces insert eligible transitions; positional alignment and other actor effects remain unsupported.",
                "Explicit glue traces preserve a projected base-ball point; automatic glue and depth correction remain unsupported.",
                "Sound-play events can be previewed with converted original audio; sound queues, pitch/pan/volume controls and cue consumers remain unsupported.",
                "Random choices use a research RNG, not original random state.",
            ],
        }

    def _resolve_secondary_action(self, breed_id: str, source: str, action_id: int) -> tuple[ScpFile, Action]:
        sources = self.sources(breed_id)
        if source not in sources:
            raise AssetError("Unknown SCP source for this breed")
        if type(action_id) is not int or not 0 <= action_id <= 0x7fffffff:
            raise AssetError("Secondary action ID must be a non-negative signed 32-bit integer")
        path, resource = sources[source]
        scp = self.read(path, resource)
        action = scp.actions.get(action_id)
        if action is None:
            raise AssetError(f"Unknown action {action_id} in {source}; no resource fallback")
        if not 1 <= len(action.scripts) <= 256:
            raise AssetError("Secondary actions require 1 through 256 variants")
        return scp, action

    def secondary_action(self, breed_id: str, source: str, action_id: int) -> dict:
        scp, action = self._resolve_secondary_action(breed_id, source, action_id)
        variants = []
        remaining = MAX_FRAME_TRACE
        for index, offset in enumerate(action.scripts):
            try:
                frames = motion_frames(scp.scripts[offset], maximum_frames=remaining)
            except AssetError as exc:
                raise AssetError(f"Secondary action {action_id} variant {index}: {exc}") from exc
            variants.append(frames)
            remaining -= len(frames)
        return {"source": source, "id": action_id, "variants": variants}

    def secondary_sequence_action(self, breed_id: str, source: str, action_id: int) -> dict:
        scp, action = self._resolve_secondary_action(breed_id, source, action_id)
        variants = []
        remaining = MAX_FRAME_TRACE
        for index, offset in enumerate(action.scripts):
            try:
                words = sequence_words(scp.scripts[offset], maximum_words=remaining)
            except AssetError as exc:
                raise AssetError(f"Secondary action {action_id} variant {index}: {exc}") from exc
            variants.append(words)
            remaining -= len(words)
        return {"source": source, "id": action_id, "sequenceVariants": variants}

    def preview(self, breed_id: str, source: str, action_id: int, script_index: int) -> dict:
        sources = self.sources(breed_id)
        if source not in sources:
            raise AssetError("Unknown SCP source for this breed")
        path, resource = sources[source]
        scp = self.read(path, resource)
        if action_id not in scp.actions:
            raise AssetError(f"Unknown action {action_id}")
        action = scp.actions[action_id]
        if not 0 <= script_index < len(action.scripts):
            raise AssetError("Script index out of range")
        frames = motion_frames(scp.scripts[action.scripts[script_index]])
        return self.assets.model(breed_id, frame_ids=frames)
