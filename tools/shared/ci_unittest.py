"""Run unittest selectors and list failures and skips in the GitHub job summary."""
from collections import defaultdict
from html import escape
import os
from pathlib import Path
import sys
import unittest


def load_manifest(path):
    selectors = []
    for raw in Path(path).read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if line and not line.startswith("#"):
            selectors.append(line)
    if not selectors:
        raise SystemExit(f"Empty unittest manifest: {path}")
    return selectors


def expand_argv(argv):
    expanded = [argv[0]]
    index = 1
    while index < len(argv):
        arg = argv[index]
        if arg == "--manifest":
            if index + 1 >= len(argv):
                raise SystemExit("--manifest requires a file path")
            expanded.extend(load_manifest(argv[index + 1]))
            index += 2
        elif arg.startswith("--manifest="):
            expanded.extend(load_manifest(arg.split("=", 1)[1]))
            index += 1
        else:
            expanded.append(arg)
            index += 1
    return expanded


class SummaryRunner(unittest.TextTestRunner):
    def run(self, suite):
        result = super().run(suite)
        summary = os.environ.get("GITHUB_STEP_SUMMARY")
        if summary and not result.wasSuccessful():
            failures = [f"FAIL {test.id()}" for test, _ in result.failures]
            failures.extend(f"ERROR {test.id()}" for test, _ in result.errors)
            failures.extend(f"UNEXPECTED SUCCESS {test.id()}" for test in result.unexpectedSuccesses)
            with Path(summary).open("a", encoding="utf-8") as out:
                print(f"\n### Python test failures ({len(failures)})\n", file=out)
                print("<pre>" + escape("\n".join(line[:300] for line in failures[:20])) + "</pre>", file=out)
                if len(failures) > 20:
                    print(f"\nSee the step log for {len(failures) - 20} more.", file=out)
        if summary and result.skipped:
            by_reason = defaultdict(list)
            for test, reason in result.skipped:
                by_reason[str(reason)].append(test.id())
            with Path(summary).open("a", encoding="utf-8") as out:
                print(f"### Skipped Python tests ({len(result.skipped)} skip records)", file=out)
                for reason, names in sorted(by_reason.items()):
                    print(f"\n<details><summary>{escape(reason)} ({len(names)})</summary>\n", file=out)
                    print("<pre>" + escape("\n".join(sorted(names))) + "</pre>\n</details>", file=out)
        return result


if __name__ == "__main__":
    unittest.main(module=None, argv=expand_argv(sys.argv), testRunner=SummaryRunner)
