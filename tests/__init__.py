"""The project's tests. Importing the package installs the browser launch guard: every Chromium a test launches gets
--disable-gpu, and a WebKit launch is refused unless a switch allows it (tests/browser_launch_guard.py)."""
from . import browser_launch_guard  # noqa: F401
