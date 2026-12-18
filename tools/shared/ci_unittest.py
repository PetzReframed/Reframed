"""Run unittest selectors and list failures and skips in the GitHub job summary."""
from collections import defaultdict
from html import escape
import os
from pathlib import Path
import unittest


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
    unittest.main(module=None, testRunner=SummaryRunner)
