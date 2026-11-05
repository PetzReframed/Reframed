"""Read committed native option bytes (inline registry or indirect LKV file)."""
import json


def checkpoint_option(stored, name):
    entries = dict(json.loads(stored)['entries'])
    for key, value in entries.items():
        if value is None or ':80000002:SOFTWARE\\STUDIOMYTHOS\\PETZ 5\\4.00.00' not in key:
            continue
        row = next((r for r in json.loads(value)['values'] if r['name'] == name.upper()), None)
        if row is None:
            continue
        data = bytes(row['bytes'])
        if row['type'] != 1:
            return data
        path = data.rstrip(b'\0').decode('latin1').lower()
        file = next(v for k, v in entries.items() if k.lower().endswith(':lkv:'+path))
        return bytes(json.loads(file))
    return None
