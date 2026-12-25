"""Inventory direct source-job selections without importing or executing tests.

python -m tools.shared.test_migration_inventory --area oddballz --list not-direct
"""
import argparse
import ast
from collections import Counter, defaultdict
from pathlib import Path
import re
import shlex
from textwrap import dedent


ROOT = Path(__file__).resolve().parents[2]
STATES = ("whole", "partial", "not-direct", "browser")


def test_areas(root):
    return sorted(p.name for p in (root / "tests").iterdir()
                  if p.is_dir() and p.name.isidentifier() and not p.name.startswith("_"))


def run_commands(job):
    """Read shell commands in inline, literal and folded workflow run steps."""
    rows = job.splitlines()
    lines = iter(enumerate(rows))
    for index, line in lines:
        step = re.match(r"^(\s*)(?:- )?run:\s*(.*)$", line)
        if not step:
            continue
        shell = step[2]
        if shell in {"|", "|-", ">", ">-"}:
            indent = line.index("run:")
            end = index + 1
            while end < len(rows) and (not rows[end].strip() or len(rows[end]) - len(rows[end].lstrip()) > indent):
                next(lines)
                end += 1
            body = dedent("\n".join(rows[index + 1:end]))
            if shell.startswith(">"):
                body = re.sub(r"(?<=\S)\n(?=[^\s])", " ", body)
            shell = body
        yield from shell.replace("\\\n", " ").splitlines()


def source_selections(root):
    workflow = (root / ".github/workflows/game-build.yml").read_text(encoding="utf-8")
    # Only the source job. Another job may run private or hosted browser checks.
    job = re.search(r"^  source:\s*\n(.*?)(?=^  [\w-]+:|\Z)", workflow, re.M | re.S)
    if not job:
        raise ValueError("Missing game-build source job")
    selections = defaultdict(set)
    manifests = {}

    def python(selection):
        parts = selection.split(".")
        if len(parts) >= 3 and parts[0] == "tests":
            selections["/".join(parts[:3]) + ".py"].add(".".join(parts[3:]))
        elif len(parts) >= 2 and parts[0] == "deploy":
            selections["/".join(parts[:2]) + ".py"].add(".".join(parts[2:]))

    def commands():
        for step in re.split(r"(?=^      - )", job[1], flags=re.M):
            setting = re.search(r"^ +REQUIRED_NODE_TEST: '((?:[^'\n]|'')*)' *$", step, re.M)
            required = setting[1].replace("''", "'") if setting else None
            for line in run_commands(step):
                yield line, required

    for line, required in commands():
        command = line.strip()
        if command.startswith(("python -m unittest ", "python -m tools.shared.ci_unittest ")):
            tokens = shlex.split(command)[3:]
            index = 0
            while index < len(tokens):
                token = tokens[index]
                if token == "--manifest" and index + 1 < len(tokens):
                    for row in (root / tokens[index + 1]).read_text(encoding="utf-8").splitlines():
                        selector = row.strip()
                        if selector and not selector.startswith("#"):
                            python(selector)
                    index += 2
                elif token.startswith("--manifest="):
                    for row in (root / token.split("=", 1)[1]).read_text(encoding="utf-8").splitlines():
                        selector = row.strip()
                        if selector and not selector.startswith("#"):
                            python(selector)
                    index += 1
                else:
                    python(token)
                    index += 1
        elif command == "python -m tests.petz.authored_fixtures":
            # Parse the literal roster without importing its unittest/audit-hook runner.
            program = ast.parse((root / "tests/petz/authored_fixtures.py").read_text(encoding="utf-8"))
            assignment = next(n for n in program.body if isinstance(n, ast.Assign)
                              and any(isinstance(t, ast.Name) and t.id == "SELECTIONS" for t in n.targets))
            for selection in ast.literal_eval(assignment.value):
                python(selection)
        elif command == "bash tests/oddballz/authored-fixtures-ci.sh":
            for row in (root / command.split()[1]).read_text(encoding="utf-8").splitlines():
                if row.strip().startswith("check_fixture "):
                    _, pattern, path = shlex.split(row, comments=True)
                    selections[path].add(pattern)
                elif row.strip().startswith("check_whole_file "):
                    _, path = shlex.split(row, comments=True)
                    selections[path].add("")
        elif command.startswith("mapfile -t "):
            _, _, var, redirect, path = shlex.split(command)
            if redirect == "<":
                manifests["${" + var + "[@]}"] = root / path
        elif command.startswith("node --test "):
            args = shlex.split(command)
            pattern = next((arg.partition("=")[2] for arg in args if arg.startswith("--test-name-pattern=")), "")
            if required is not None and pattern in {"$REQUIRED_NODE_TEST", "${REQUIRED_NODE_TEST}"}:
                pattern = required
            for arg in args:
                if arg in manifests:
                    for path in manifests[arg].read_text(encoding="utf-8").splitlines():
                        if path.strip():
                            selections[path.strip()].add(pattern)
                elif arg.startswith("tests/"):
                    selections[arg].add(pattern)
    return selections


def browser_jobs(root):
    """Find direct Python probe invocations in this repository's workflow run steps."""
    jobs = defaultdict(set)
    workflow_dir = root / ".github/workflows"
    for workflow in sorted(workflow_dir.glob("*.y*ml")):
        text = workflow.read_text(encoding="utf-8")
        section = re.search(r"^jobs:[ \t]*\n(.*?)(?=^\S|\Z)", text, re.M | re.S)
        if not section:
            continue
        for job in re.finditer(r"^  ([\w-]+):[^\n]*\n(.*?)(?=^  \S|\Z)", section[1], re.M | re.S):
            for command in run_commands(job[2]):
                try:
                    args = shlex.split(command, comments=True)
                except ValueError:
                    continue
                for pos, arg in enumerate(args):
                    if arg.rsplit("/", 1)[-1] not in {"python", "python3"}:
                        continue
                    if pos and args[0] not in {"docker", "timeout", "env"} and "=" not in args[0]:
                        continue
                    tail = args[pos + 1:]
                    while tail and tail[0] in {"-u", "-B", "-m"}:
                        tail = tail[1:]
                    if not tail:
                        continue
                    name = tail[0]
                    path = name if name.endswith(".py") else name.replace(".", "/") + ".py"
                    if re.fullmatch(r"tests/\w+/check_[\w]+\.py", path):
                        jobs[path].add(f"{workflow.name} / {job[1]}")
    return jobs


def inventory(root):
    selected = source_selections(root)
    probes = browser_jobs(root)
    for area in test_areas(root):
        for file in sorted((root / "tests" / area).iterdir()):
            name = file.name
            if name.startswith("test_") and name.endswith(".py"):
                kind = "Python"
            elif name.endswith((".test.mjs", ".test.js", ".test.cjs")):
                kind = "Node"
            elif name.startswith("check_") and "browser" in name and name.endswith(".py"):
                path = file.relative_to(root).as_posix()
                yield area, "probe", "browser", path, sorted(probes[path])
                continue
            else:
                continue
            path = file.relative_to(root).as_posix()
            selectors = selected.get(path, set())
            state = "whole" if "" in selectors else "partial" if selectors else "not-direct"
            yield area, kind, state, path, sorted(selectors - {""})


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    areas = test_areas(ROOT)
    parser.add_argument("--area", choices=areas)
    parser.add_argument("--list", choices=STATES, help="also print matching file paths and named selections")
    args = parser.parse_args()
    rows = [r for r in inventory(ROOT) if not args.area or r[0] == args.area]
    counts = Counter((area, kind, state) for area, kind, state, _, _ in rows)
    print("Direct source-job selection by file. Test results and indirect coverage are unmeasured.")
    print("area      kind   whole  partial  not-direct  browser")
    for area in (args.area,) if args.area else areas:
        for kind in ("Python", "Node", "probe"):
            print(f"{area:9} {kind:6}", *[f"{counts[area, kind, status]:7}" for status in STATES])
    print("Browser probes with a direct workflow invocation (any job):")
    for area in (args.area,) if args.area else areas:
        probes = [jobs for group, kind, _, _, jobs in rows if group == area and kind == "probe"]
        print(f"{area}: {sum(bool(jobs) for jobs in probes)} of {len(probes)}")
    if args.list:
        for _, _, state, path, selectors in rows:
            if state == args.list:
                print(path, *selectors, sep="\t")


if __name__ == "__main__":
    main()
