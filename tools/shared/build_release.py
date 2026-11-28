"""Build the release copy of the browser game from web/.

web/ stays the canonical, evidence-backed source; tests and the checked
development server use it. This tool copies web/ into build/web-release/ and
applies source-to-source passes that keep JavaScript semantics but give V8
better type feedback or fewer checked operations. Every pass matches an exact
source snippet; when the source changes so that a snippet no longer matches,
the build fails instead of emitting a partially transformed copy.

    python -m tools.shared.build_release            # build into build/web-release
    python -m tools.shared.build_release --check    # report whether the build is current

Passes (see release_passes below):

record-accessors  native-actor-storage.js. Every record field accessor is a
    closure made by one of two function literals (byte names and the rest),
    so they share a feedback vector: the receiver's state lookup sees every
    record shape in the program and is megamorphic. The release copy gives
    each canonical field name that appears in web/ its own getter and setter
    literal, with the same body and the offset and flag as constants
    (flag names are bytes, so their width needs no layout lookup). Every check
    stays: receiver state, owner lifetime, layout width and range, live
    pointer-slot membership and pointer promotion, in the source order.
    Accessors are still defined lazily, on the same link, at the same moment
    as before; names that are not in the table keep the generic closure.
fudger-aliases    native-actor-storage.js. The 2,714 Fudger alias accessors,
    likewise one literal each instead of one shared closure body.

No check is removed, so the release build fails exactly where the checked
source fails. tests/petz/check_release_lockstep.py compares the two update by
update; MUTATIONS are deliberately wrong transforms it must report.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import shutil
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WEB_ROOT = ROOT / "web"
RELEASE_ROOT = ROOT / "build" / "web-release"
MANIFEST = "release-manifest.json"
BUILD_VERSION = 1
RENAME_ATTEMPTS = 20


class BuildError(RuntimeError):
    pass


def replace_once(text: str, old: str, new: str, where: str) -> str:
    count = text.count(old)
    if count != 1:
        raise BuildError(f"{where}: expected exactly one source match, found {count}: {old[:80]!r}")
    return text.replace(old, new)


# Canonical names only: the runtime defines an accessor for property P only
# when P == ("flag" if flag else "field") + offset.toString(16).
FIELD_NAME = re.compile(r"(?<![\w$])(field|flag)(0|[1-9a-f][0-9a-f]*)(?![\w$])")


def field_names(sources: dict[str, str]) -> list[tuple[str, int, bool]]:
    names = set()
    for text in sources.values():
        for prefix, digits in FIELD_NAME.findall(text):
            names.add((prefix + digits, int(digits, 16), prefix == "flag"))
    return sorted(names, key=lambda item: (item[2], item[1]))


STATE_LOOKUP = ('let s;if(typeof this==="object"&&this!==null)s=this[STATE];'
                'if(s===undefined)return fail("native heap record receiver");')
# access(s, property, relative, flag) of the source, with its constants.
LIFE = 'const life=s.life;if(life===null||life.freed)s.access();'


def kind_and_range(name: str, relative: int, flag: bool) -> str:
    if flag:
        return f'if({relative}+1>s.layout.length)fail("allocated {name} backing");'
    return (f'const layout=s.layout,kind=layout.kinds?({relative}<layout.length?layout.kinds[{relative}]:BYTE):kindOf(layout,{relative},false);'
            f'if({relative}+(kind&7)>layout.length)fail("allocated {name} backing");')


def accessor_table(names: list[tuple[str, int, bool]]) -> str:
    # Each getter and setter is its own literal and contains the bodies of
    # stateOf, access and read/write, so its feedback covers only the records
    # that use this name and an unoptimized accessor makes no further calls.
    rows = []
    for name, relative, flag in names:
        f = "true" if flag else "false"
        head = STATE_LOOKUP + LIFE + kind_and_range(name, relative, flag) + f'const absolute=s.offset+{relative};'
        if flag:
            get = head + 'return s.data.getUint8(absolute);'
            put = head + 's.data.setUint8(absolute,value);'
        else:
            get_head = (STATE_LOOKUP + LIFE + f'const kinds=s.kinds,kind=kinds!==null?({relative}<s.length?kinds[{relative}]:BYTE):kindOf(s.layout,{relative},false);'
                        + f'if({relative}+(kind&7)>s.length)fail("allocated {name} backing");const absolute=s.offset+{relative};')
            get = (get_head + 'if(kind===BYTE)return s.data.getUint8(absolute);if(kind===WORD)return s.data.getInt16(absolute,true);'
                   'if(pointerMember(s.pointers,absolute))return readPointerSlot(s,absolute);'
                   'return kind===UNSIGNED?s.data.getUint32(absolute,true):s.data.getInt32(absolute,true);')
            put = (head + 'if(kind===BYTE)s.data.setUint8(absolute,value);else if(kind===WORD)s.data.setInt16(absolute,value,true);'
                   'else if(value===null||typeof value==="object"||pointerMember(s.pointers,absolute)){s.pointers.add(absolute);s.memory.writePointer(s.backing,absolute,value);}'
                   'else s.data.setInt32(absolute,value,true);')
        rows.append(f'["{name}",{{relative:{relative},flag:{f},get(){{{get}}},set(value){{{put}}}}}]')
    return ("// Release build: one accessor literal per canonical field name (tools/shared/build_release.py).\n"
            "const RELEASE_FIELD_ACCESSORS = new Map([\n" + ",\n".join(rows) + "]);\n")


# The source's pointer-slot read, which the generated getters call.
READ_POINTER_SLOT = """function readPointerSlot(s, absolute) {
  const base = s.base;
  if (base && s.memory.readPointer === base.readPointer && !(absolute & 3) && absolute + 4 <= s.slotLimit) return base.resolvePointer(s.data.getUint32(absolute, true));
  if (base && s.slotLimit < 0 && s.memory.readPointer === base.readPointer && !(absolute & 3) && !(typedOffset.call(s.backing) & 3) && absolute + 4 <= typedLength.call(s.backing)) return base.resolvePointer(s.data.getUint32(absolute, true));
  return s.memory.readPointer(s.backing, absolute);
}
"""


# Exact canonical bodies inlined by accessor_table; drift must fail closed.
ACCESSOR_BODIES = """const byteAccessor = (property, relative) => ({ configurable: true, enumerable: false,
  get() {
    let s; if (typeof this === "object" && this !== null) s = this[STATE];
    if (s === undefined) return fail("native heap record receiver");
    const life = s.life; if (life === null || life.freed) s.access();
    if (relative + 1 > s.layout.length) fail(`allocated ${property} backing`);
    return s.data.getUint8(s.offset + relative);
  },
  set(value) {
    let s; if (typeof this === "object" && this !== null) s = this[STATE];
    if (s === undefined) return fail("native heap record receiver");
    const life = s.life; if (life === null || life.freed) s.access();
    if (relative + 1 > s.layout.length) fail(`allocated ${property} backing`);
    s.data.setUint8(s.offset + relative, value);
  },
});
const fieldAccessor = (property, relative) => ({ configurable: true, enumerable: false,
  get() {
    let s; if (typeof this === "object" && this !== null) s = this[STATE];
    if (s === undefined) return fail("native heap record receiver");
    const life = s.life; if (life === null || life.freed) s.access();
    const kinds = s.kinds, kind = kinds !== null ? (relative < s.length ? kinds[relative] : BYTE) : kindOf(s.layout, relative, false);
    if (relative + (kind & 7) > s.length) fail(`allocated ${property} backing`);
    const absolute = s.offset + relative;
    if (kind === BYTE) return s.data.getUint8(absolute);
    if (kind === WORD) return s.data.getInt16(absolute, true);
    if (pointerMember(s.pointers, absolute)) return readPointerSlot(s, absolute);
    return kind === UNSIGNED ? s.data.getUint32(absolute, true) : s.data.getInt32(absolute, true);
  },
  set(value) {
    let s; if (typeof this === "object" && this !== null) s = this[STATE];
    if (s === undefined) return fail("native heap record receiver");
    const life = s.life; if (life === null || life.freed) s.access();
    const layout = s.layout, kind = layout.kinds ? (relative < layout.length ? layout.kinds[relative] : BYTE) : kindOf(layout, relative, false);
    if (relative + (kind & 7) > layout.length) fail(`allocated ${property} backing`);
    const absolute = s.offset + relative;
    if (kind === BYTE) s.data.setUint8(absolute, value);
    else if (kind === WORD) s.data.setInt16(absolute, value, true);
    else if (value === null || typeof value === "object" || pointerMember(s.pointers, absolute)) { s.pointers.add(absolute); s.memory.writePointer(s.backing, absolute, value); }
    else s.data.setInt32(absolute, value, true);
  },
});
"""


DEFINE_ACCESSOR = """  Object.defineProperty(fieldLinks[fieldLink], property, flag ? byteAccessor(property, relative) : fieldAccessor(property, relative));"""
DEFINE_ACCESSOR_RELEASE = """  const generated = RELEASE_FIELD_ACCESSORS.get(property);
  if (generated !== undefined && generated.relative === relative && generated.flag === flag) {
    Object.defineProperty(fieldLinks[fieldLink], property, { configurable: true, enumerable: false, get: generated.get, set: generated.set });
    return;
  }
""" + DEFINE_ACCESSOR
DEFINE_ACCESSOR_HEAD = "function defineAccessor(property, relative, flag) {"

FUDGER_LOOP = """    Object.defineProperty(fudgerAliasLinks[Math.floor(count++ / 1000)], name, { configurable: true, enumerable: true,
      get() { return fudgerRecords.get(stateOf(this))[index][target]; },
      set(value) { fudgerRecords.get(stateOf(this))[index][target] = value; },
    });"""
FUDGER_LOOP_RELEASE = """    const generated = RELEASE_FUDGER_ALIASES[count];
    if (generated.name !== name || generated.index !== index || generated.target !== target) throw new Error("Release Fudger alias table does not match the source.");
    Object.defineProperty(fudgerAliasLinks[Math.floor(count++ / 1000)], name, { configurable: true, enumerable: true, get: generated.get, set: generated.set });"""
FUDGER_LOOP_HEAD = "for (let index = 0, count = 0; index < 59; index++) {"


def fudger_table() -> str:
    # Mirrors the source loop: Fudger i at 0x1e0 + i*0xb8, 46 DWORDs, byte
    # members (flag names) at relative 4, 0x34, 0x70 and 0x7c.
    rows = []
    for index in range(59):
        for relative in range(0, 0xb8, 4):
            offset = 0x1e0 + index * 0xb8 + relative
            name = ("flag" if relative in (4, 0x34, 0x70, 0x7c) else "field") + format(offset, "x")
            target = "field" + format(relative, "x")
            state = ('let s;if(typeof this==="object"&&this!==null)s=this[STATE];'
                     'if(s===undefined)s=fail("native heap record receiver");')
            rows.append(f'{{name:"{name}",index:{index},target:"{target}",'
                        f'get(){{{state}return fudgerRecords.get(s)[{index}].{target};}},'
                        f'set(value){{{state}fudgerRecords.get(s)[{index}].{target}=value;}}}}')
    return ("// Release build: one literal per Fudger alias (tools/shared/build_release.py).\n"
            "const RELEASE_FUDGER_ALIASES = [\n" + ",\n".join(rows) + "];\n")


def pass_record_accessors(files: dict[str, str]) -> None:
    where = "petz/native-actor-storage.js"
    text = files[where]
    if text.count(ACCESSOR_BODIES) != 1:
        raise BuildError(f"{where}: accessor bodies changed; update ACCESSOR_BODIES and accessor_table")
    text = replace_once(text, DEFINE_ACCESSOR, DEFINE_ACCESSOR_RELEASE, where)
    if text.count(READ_POINTER_SLOT) != 1:
        raise BuildError(f"{where}: readPointerSlot changed; update READ_POINTER_SLOT")
    text = replace_once(text, DEFINE_ACCESSOR_HEAD, accessor_table(field_names(files)) + DEFINE_ACCESSOR_HEAD, where)
    files[where] = text


def pass_fudger_aliases(files: dict[str, str]) -> None:
    where = "petz/native-actor-storage.js"
    text = files[where]
    text = replace_once(text, FUDGER_LOOP, FUDGER_LOOP_RELEASE, where)
    text = replace_once(text, FUDGER_LOOP_HEAD, fudger_table() + FUDGER_LOOP_HEAD, where)
    files[where] = text


release_passes = [("record-accessors", pass_record_accessors), ("fudger-aliases", pass_fudger_aliases)]


# Deliberately wrong transforms for tests/petz/check_release_lockstep.py: the
# lockstep gate must report each of them. Applied after the release passes.
def _mutate(where: str, old: str, new: str):
    def transform(files: dict[str, str]) -> None:
        files[where] = replace_once(files[where], old, new, f"mutation in {where}")
    return transform


MUTATIONS = {
    # The field1c getter reads the next DWORD.
    "getter-offset": _mutate("petz/native-actor-storage.js", 'const absolute=s.offset+28;if(kind===BYTE)return',
                             'const absolute=s.offset+32;if(kind===BYTE)return'),
    # Every Fudger alias reads and writes the next Fudger (an off-by-one table).
    "fudger-index": lambda files: files.__setitem__("petz/native-actor-storage.js", re.sub(
        r"fudgerRecords\.get\(s\)\[(\d+)\]", lambda m: f"fudgerRecords.get(s)[{(int(m.group(1)) + 1) % 59}]",
        files["petz/native-actor-storage.js"])),
    # The field3c setter stores one more than asked.
    "setter-value": _mutate("petz/native-actor-storage.js", 'const absolute=s.offset+60;if(kind===BYTE)s.data.setUint8',
                            'if(typeof value==="number")value+=1;const absolute=s.offset+60;if(kind===BYTE)s.data.setUint8'),
}


def source_digest(web_root: Path) -> str:
    digest = hashlib.sha256()
    digest.update(Path(__file__).read_bytes())
    for path in sorted(p for p in web_root.rglob("*") if p.is_file()):
        digest.update(path.relative_to(web_root).as_posix().encode() + b"\0")
        digest.update(path.read_bytes())
    return digest.hexdigest()


def build_current(web_root: Path = WEB_ROOT, out: Path = RELEASE_ROOT) -> bool:
    try:
        manifest = json.loads((out / MANIFEST).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return False
    return manifest.get("version") == BUILD_VERSION and manifest.get("source") == source_digest(web_root)


def build(web_root: Path = WEB_ROOT, out: Path = RELEASE_ROOT, passes=None) -> dict:
    passes = release_passes if passes is None else passes
    digest = source_digest(web_root)
    files = {p.relative_to(web_root).as_posix(): p.read_text(encoding="utf-8") for p in web_root.glob("petz/*.js")}
    original = dict(files)
    for _name, transform in passes:
        transform(files)
    staging = out.with_name(out.name + ".staging")
    if staging.exists():
        shutil.rmtree(staging)
    shutil.copytree(web_root, staging, ignore=shutil.ignore_patterns("__pycache__"))
    changed = sorted(name for name in files if files[name] != original[name])
    for name in changed:
        (staging / name).write_text(files[name], encoding="utf-8", newline="")
    manifest = {"version": BUILD_VERSION, "source": digest, "passes": [name for name, _ in passes], "changed": changed}
    (staging / MANIFEST).write_text(json.dumps(manifest, indent=1), encoding="utf-8")
    if out.exists():
        shutil.rmtree(out)
    # On Windows the freshly written tree can stay locked for a moment (a virus scanner or the search indexer reading
    # the new files), and the rename is then refused with "Access is denied". It is tried again for about two seconds
    # before that error stands.
    for attempt in range(RENAME_ATTEMPTS):
        try:
            staging.rename(out)
            break
        except PermissionError:
            if attempt == RENAME_ATTEMPTS - 1:
                raise
            time.sleep(0.1)
    return manifest


def ensure_built(web_root: Path = WEB_ROOT, out: Path = RELEASE_ROOT) -> Path:
    if not build_current(web_root, out):
        build(web_root, out)
    return out


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--web", type=Path, default=WEB_ROOT, help="source directory (default: web/)")
    parser.add_argument("--out", type=Path, default=RELEASE_ROOT, help="output directory (default: build/web-release/)")
    parser.add_argument("--check", action="store_true", help="only report whether the output is current")
    parser.add_argument("--passes", help="comma-separated subset of passes (default: all)")
    parser.add_argument("--mutation", choices=sorted(MUTATIONS), help="add a deliberately wrong transform (gate self-test only)")
    args = parser.parse_args(argv)
    if args.check:
        current = build_current(args.web, args.out)
        print("current" if current else "stale")
        return 0 if current else 1
    passes = release_passes
    if args.passes is not None:
        wanted = [name for name in args.passes.split(",") if name]
        known = dict(release_passes)
        unknown = [name for name in wanted if name not in known]
        if unknown:
            parser.error(f"unknown passes: {', '.join(unknown)}")
        passes = [(name, known[name]) for name in wanted]
    if args.mutation:
        passes = [*passes, ("mutation:" + args.mutation, MUTATIONS[args.mutation])]
    try:
        manifest = build(args.web, args.out, passes)
    except BuildError as exc:
        print(f"Release build failed: {exc}", file=sys.stderr)
        return 1
    print(f"Release build: {args.out} ({', '.join(manifest['passes']) or 'no passes'}; changed {', '.join(manifest['changed']) or 'nothing'})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
