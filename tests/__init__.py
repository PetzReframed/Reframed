"""The project's tests. Importing the package installs the browser launch guard: every Chromium a test launches gets
--disable-gpu, and a WebKit launch is refused unless a switch allows it (tests/shared/browser_launch_guard.py)."""
import os
# A developer's private .env never reaches the tests: they read no settings file unless one names its own
# (server/shared/runtime_config.py PETZ_ENV_FILE). Set before any test imports the settings.
os.environ.setdefault('PETZ_ENV_FILE', '')
from .shared import browser_launch_guard  # noqa: F401
