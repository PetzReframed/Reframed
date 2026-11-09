"""Wait for Docker health readiness, retaining useful diagnostics before cleanup."""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
import time


def docker(*args: str, timeout: float = 10) -> str:
    result = subprocess.run(
        ["docker", *args], capture_output=True, text=True, timeout=timeout,
    )
    if result.returncode:
        raise RuntimeError(result.stderr.strip() or result.stdout.strip()
                           or f"docker {args[0]} exited {result.returncode}")
    return result.stdout


def diagnostics(container: str, reason: str, state: dict | None) -> None:
    print(f"Container readiness failed: {reason}", file=sys.stderr)
    if state is not None:
        # Never inspect Config or Env: deployment credentials do not belong here.
        summary = {key: state.get(key) for key in
                   ("Status", "Running", "ExitCode", "OOMKilled", "Error")}
        print("Container state: " + json.dumps(summary), file=sys.stderr)
        health = state.get("Health") or {}
        print(f"Health status: {health.get('Status', 'missing')}", file=sys.stderr)
        for probe in health.get("Log", []):
            print("Health probe: " + json.dumps({key: probe.get(key) for key in
                  ("Start", "End", "ExitCode", "Output")}), file=sys.stderr)
    print("Container logs (last 80 lines):", file=sys.stderr)
    try:
        # Docker sends application stderr to its own stderr even on success.
        result = subprocess.run(
            ["docker", "logs", "--tail", "80", container],
            stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, timeout=10,
        )
        print(result.stdout, file=sys.stderr)
        if result.returncode:
            print(f"docker logs exited {result.returncode}", file=sys.stderr)
    except (OSError, subprocess.TimeoutExpired) as exc:
        print(f"Cannot read container logs: {exc}", file=sys.stderr)


def wait_container(container: str, timeout: float = 180) -> bool:
    deadline = time.monotonic() + timeout
    state = None
    reason = "readiness deadline exceeded"
    while time.monotonic() < deadline:
        try:
            state = json.loads(docker(
                "inspect", "--format", "{{json .State}}", container,
                timeout=min(10, max(0.001, deadline - time.monotonic())),
            ))
            if not isinstance(state, dict):
                state = None
                raise ValueError("Docker returned no container state")
        except (OSError, RuntimeError, ValueError, subprocess.TimeoutExpired) as exc:
            reason = f"cannot inspect container: {exc}"
            break
        health = (state.get("Health") or {}).get("Status")
        if state.get("OOMKilled") or state.get("Status") in ("exited", "dead"):
            reason = "container stopped or was OOM-killed"
            break
        if health not in ("starting", "healthy"):
            reason = f"health status is {health or 'missing'}"
            break
        if health == "healthy" and state.get("Running"):
            print(f"Container {container} is healthy")
            return True
        time.sleep(min(2, max(0, deadline - time.monotonic())))
    diagnostics(container, reason, state)
    return False


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("container")
    args = parser.parse_args()
    return 0 if wait_container(args.container) else 1


if __name__ == "__main__":
    raise SystemExit(main())
