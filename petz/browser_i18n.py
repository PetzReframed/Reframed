"""Materialize editable English JSON as ordinary browser JavaScript."""
import json
from pathlib import Path

IMPORT = "import english from '../content/ui-en.json' with {type:'json'};"


def browser_i18n_module(web_root: Path) -> bytes:
    source = (web_root / 'shared' / 'browser-i18n.js').read_text(encoding='utf-8')
    if not source.startswith(IMPORT + '\n') or source.count(IMPORT) != 1:
        raise ValueError('Browser i18n JSON import guard changed')
    raw = (web_root / 'content' / 'ui-en.json').read_text(encoding='utf-8')
    def invalid_constant(value):
        raise ValueError('Invalid JSON constant: ' + value)
    catalog = json.loads(raw, parse_constant=invalid_constant)
    if not isinstance(catalog, dict):
        raise ValueError('Browser English catalog must be an object')
    # Parse the original JSON text in JS: object-literal __proto__ semantics must
    # not replace JSON's own property semantics. ASCII escaping also preserves
    # lone surrogates and Unicode line separators without executable text.
    declaration = 'const english=JSON.parse(' + json.dumps(raw, ensure_ascii=True) + ');'
    return (declaration + source[len(IMPORT):]).encode('utf-8')
