"""Keeps every browser a test launches off the machine's GPU.

Importing the `tests` package installs this guard (tests/__init__.py), and a test file that never imports the package
imports this module itself, so it holds for `python -m tests.<name>` and for `python tests/<name>.py` alike:

- every Chromium launch (`launch`, `launch_persistent_context`) gets `--disable-gpu` unless it already has it;
- a WebKit or Firefox launch is refused: Playwright's Windows WebKit has no option that keeps it off the GPU (its ANGLE
  has only the Direct3D 11 back end), and `--disable-gpu` is not a flag of either engine.

Two environment switches, read at each launch:

- `PETZ_CHECK_GPU=1`: the machine may use its GPU; every launch is left exactly as the test wrote it;
- `PETZ_CHECK_WEBKIT=1`: a WebKit or Firefox launch is allowed, as written (Chromium launches still get the flag).

Headless or headed is left as the test asked. A Python without Playwright has nothing to guard. A Playwright whose
launch class is not where the guard looks is an error at import: a guard that silently did nothing would leave every
launch on the GPU.
"""
import importlib
import importlib.util
import os

GPU_SWITCH = 'PETZ_CHECK_GPU'
WEBKIT_SWITCH = 'PETZ_CHECK_WEBKIT'
FLAG = '--disable-gpu'


def guarded(engine, options, environ=None):
    """The launch options for `engine` ('chromium', 'webkit', 'firefox') with the guard applied; raises for an engine
    that cannot be kept off the GPU."""
    environ = os.environ if environ is None else environ
    if environ.get(GPU_SWITCH) == '1': return options
    if engine != 'chromium':
        if environ.get(WEBKIT_SWITCH) == '1': return options
        raise RuntimeError(f"A {engine} launch was refused by tests/shared/browser_launch_guard.py: only Chromium can be told to stay off "
                           f"the GPU ({FLAG}); Playwright's {engine} has no such option. Set {WEBKIT_SWITCH}=1 to launch it anyway, "
                           f"or {GPU_SWITCH}=1 on a machine that may use its GPU.")
    args = list(options.get('args') or [])
    return options if FLAG in args else {**options, 'args': [*args, FLAG]}


# Playwright keeps the class behind `playwright.chromium` in a private module, which it has renamed once.
LAUNCH_MODULES = ('playwright._impl.browser_type', 'playwright._impl._browser_type')


def launch_class():
    """Playwright's BrowserType class, or None in a Python without Playwright."""
    if importlib.util.find_spec('playwright') is None: return None
    for name in LAUNCH_MODULES:
        try: return importlib.import_module(name).BrowserType
        except (ImportError, AttributeError): continue
    raise RuntimeError('tests/shared/browser_launch_guard.py cannot guard this Playwright: none of ' + ', '.join(LAUNCH_MODULES) +
                       f' has its BrowserType class, so a launch would not get {FLAG}. Name the module there.')


def install():
    """Wraps Playwright's launch methods once; True when the guard is in place."""
    BrowserType = launch_class()
    if BrowserType is None: return False
    if getattr(BrowserType, '_petz_launch_guard', False): return True
    def wrap(method):
        original = getattr(BrowserType, method)
        async def launch(self, *positional, **options): return await original(self, *positional, **guarded(self.name, options))
        launch.__wrapped__ = original; setattr(BrowserType, method, launch)
    wrap('launch'); wrap('launch_persistent_context'); BrowserType._petz_launch_guard = True
    return True


install()
