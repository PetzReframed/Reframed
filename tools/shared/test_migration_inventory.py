"""Inventory direct source-job selections without importing or executing tests.

python -m tools.shared.test_migration_inventory --area oddballz --list not-direct
"""
import argparse
import ast
from collections import Counter, defaultdict
from pathlib import Path
import re
import shlex


AREAS = ("petz", "oddballz", "shared")
ROOT = Path(__file__).resolve().parents[2]
STATES = ("whole", "partial", "not-direct", "browser")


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
        if len(parts) >= 3 and parts[0] == "tests" and parts[1] in AREAS:
            selections["/".join(parts[:3]) + ".py"].add(".".join(parts[3:]))

    for line in job[1].splitlines():
        command = line.strip()
        if command.startswith(("python -m unittest ", "python -m tools.shared.ci_unittest ")):
            for selection in shlex.split(command)[3:]:
                python(selection)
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
        elif command.startswith("mapfile -t "):
            _, _, var, redirect, path = shlex.split(command)
            if redirect == "<":
                manifests["${" + var + "[@]}"] = root / path
        elif command.startswith("node --test "):
            args = shlex.split(command)
            pattern = next((arg.partition("=")[2] for arg in args if arg.startswith("--test-name-pattern=")), "")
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
            lines = job[2].splitlines()
            for index, line in enumerate(lines):
                step = re.match(r"^(\s*)(?:- )?run:\s*(.*)$", line)
                if not step:
                    continue
                shell = step[2]
                if shell in {"|", "|-", ">", ">-"}:
                    commands = []
                    indent = line.index("run:")
                    for row in lines[index + 1:]:
                        if row.strip() and len(row) - len(row.lstrip()) <= indent:
                            break
                        commands.append(row)
                    shell = "\n".join(commands)
                for command in shell.replace("\\\n", " ").splitlines():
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
                        if re.fullmatch(r"tests/(?:petz|oddballz|shared)/check_[\w]+\.py", path):
                            jobs[path].add(f"{workflow.name} / {job[1]}")
    return jobs


def inventory(root):
    selected = source_selections(root)
    probes = browser_jobs(root)
    for area in AREAS:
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
    parser.add_argument("--area", choices=AREAS)
    parser.add_argument("--list", choices=STATES, help="also print matching file paths and named selections")
    args = parser.parse_args()
    rows = [r for r in inventory(ROOT) if not args.area or r[0] == args.area]
    counts = Counter((area, kind, state) for area, kind, state, _, _ in rows)
    print("Direct source-job selection by file. Test results and indirect coverage are unmeasured.")
    print("area      kind   whole  partial  not-direct  browser")
    for area in (args.area,) if args.area else AREAS:
        for kind in ("Python", "Node", "probe"):
            print(f"{area:9} {kind:6}", *[f"{counts[area, kind, status]:7}" for status in STATES])
    print("Browser probes with a direct workflow invocation (any job):")
    for area in (args.area,) if args.area else AREAS:
        probes = [jobs for group, kind, _, _, jobs in rows if group == area and kind == "probe"]
        print(f"{area}: {sum(bool(jobs) for jobs in probes)} of {len(probes)}")
    if args.list:
        for _, _, state, path, selectors in rows:
            if state == args.list:
                print(path, *selectors, sep="\t")


if __name__ == "__main__":
    main()
