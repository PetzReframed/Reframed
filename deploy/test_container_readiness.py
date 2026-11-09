from contextlib import redirect_stderr, redirect_stdout
import io
import json
import subprocess
import unittest
from unittest.mock import patch

from deploy.wait_container import docker, wait_container


def state(status="running", health="healthy", **extra):
    value = {"Status": status, "Running": status == "running", "ExitCode": 0,
             "OOMKilled": False, **extra}
    if health is not None:
        value["Health"] = {"Status": health, "Log": [
            {"ExitCode": 1, "Output": "PermissionError: gzip unreadable"}]}
    return value


class ContainerReadinessTests(unittest.TestCase):
    def run_wait(self, states, timeout=180, inspect_error=None, logs_error=None):
        output = io.StringIO()
        current = [0.0]
        remaining = iter(states)

        def run(command, **kwargs):
            self.assertGreater(kwargs["timeout"], 0)
            self.assertLessEqual(kwargs["timeout"], 10)
            if command[1] == "inspect":
                self.assertEqual(command[2:4], ["--format", "{{json .State}}"])
                if inspect_error:
                    raise inspect_error
                return subprocess.CompletedProcess(command, 0, json.dumps(next(remaining)), "")
            self.assertEqual(command, ["docker", "logs", "--tail", "80", "ci-app"])
            if logs_error:
                raise logs_error
            self.assertEqual(kwargs["stderr"], subprocess.STDOUT)
            return subprocess.CompletedProcess(command, 0, "server startup traceback", "")

        def sleep(seconds):
            current[0] += seconds

        with patch("deploy.wait_container.subprocess.run", side_effect=run) as calls, \
             patch("deploy.wait_container.time.monotonic", side_effect=lambda: current[0]), \
             patch("deploy.wait_container.time.sleep", side_effect=sleep), \
             redirect_stderr(output), redirect_stdout(output):
            result = wait_container("ci-app", timeout)
        return result, output.getvalue(), calls.call_count, current[0]

    def test_starting_then_healthy(self):
        ok, output, calls, elapsed = self.run_wait([state(health="starting"), state()])
        self.assertTrue(ok)
        self.assertEqual(calls, 2)
        self.assertEqual(elapsed, 2)
        self.assertNotIn("logs", output)

    def test_terminal_states_fail_without_waiting_and_print_diagnostics(self):
        for value in [state("exited", ExitCode=1), state("dead"),
                      state(OOMKilled=True), state(health="unhealthy"), state(health=None)]:
            with self.subTest(value=value):
                ok, output, calls, elapsed = self.run_wait([value])
                self.assertFalse(ok)
                self.assertEqual(calls, 2)
                self.assertEqual(elapsed, 0)
                self.assertIn('"ExitCode":', output)
                self.assertIn('"OOMKilled":', output)
                self.assertIn("server startup traceback", output)
                if value.get("Health"):
                    self.assertIn("gzip unreadable", output)

    def test_timeout_is_bounded_and_prints_last_probe(self):
        ok, output, calls, elapsed = self.run_wait([state(health="starting")]*2, timeout=3)
        self.assertFalse(ok)
        self.assertEqual(elapsed, 3)
        self.assertEqual(calls, 3)
        self.assertIn("deadline exceeded", output)
        self.assertIn("gzip unreadable", output)

    def test_inspect_failure_still_reads_logs(self):
        for error in [RuntimeError("No such container"),
                      subprocess.TimeoutExpired("docker", 10), OSError("docker unavailable")]:
            with self.subTest(error=error):
                ok, output, calls, _ = self.run_wait([], inspect_error=error)
                self.assertFalse(ok)
                self.assertEqual(calls, 2)
                self.assertIn("cannot inspect", output)
                self.assertIn("server startup traceback", output)

    def test_diagnostic_log_failure_does_not_hide_state(self):
        ok, output, _, _ = self.run_wait([state("exited", ExitCode=2)],
                                        logs_error=subprocess.TimeoutExpired("docker", 10))
        self.assertFalse(ok)
        self.assertIn('"ExitCode": 2', output)
        self.assertIn("Cannot read container logs", output)

    def test_docker_inspect_nonzero_reports_daemon_error(self):
        result = subprocess.CompletedProcess([], 1, "", "No such container: ci-app")
        with patch("deploy.wait_container.subprocess.run", return_value=result):
            with self.assertRaisesRegex(RuntimeError, "No such container"):
                docker("inspect", "--format", "{{json .State}}", "ci-app")

    def test_inspect_timeout_respects_remaining_readiness_budget(self):
        with patch("deploy.wait_container.subprocess.run") as run, \
             patch("deploy.wait_container.time.monotonic", return_value=0), \
             patch("deploy.wait_container.diagnostics"):
            run.side_effect = subprocess.TimeoutExpired("docker", 0.5)
            self.assertFalse(wait_container("ci-app", timeout=0.5))
            self.assertEqual(run.call_args.kwargs["timeout"], 0.5)

    def test_unexpected_state_fails_closed(self):
        ok, output, _, _ = self.run_wait([None])
        self.assertFalse(ok)
        self.assertIn("no container state", output)


if __name__ == "__main__":
    unittest.main()
