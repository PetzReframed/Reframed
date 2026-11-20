"""Test HTTP instrumentation. No production source or callback is modified."""
import hashlib,json
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2]
RULES=json.loads((ROOT/'tests/petz/native-peer-reinforcement-trace-rules.json').read_text(encoding='utf-8'))

def instrument_module(name,source):
    if '__petzTrace' in source:raise ValueError(f'{name}: already instrumented')
    for old,new in RULES['modules'][name]:
        count=source.count(old)
        if count!=1:raise ValueError(f'{name}: expected one diagnostic anchor, found {count}: {old}')
        source=source.replace(old,new,1)
    return RULES['prefix']+source

def snapshot_trace_modules():
    modules={}
    for name in RULES['modules']:
        modules['/'+name]=instrument_module(name,(ROOT/'web'/('shared' if (ROOT/'web'/'shared'/name).is_file() else 'petz')/name).read_text(encoding='utf-8')).encode('utf-8')
    modules['/tests/petz/native-peer-reinforcement-trace.js']=(ROOT/'tests/petz/native-peer-reinforcement-trace.js').read_bytes()
    digest=hashlib.sha256(b''.join(k.encode()+b'\0'+modules[k] for k in sorted(modules))).hexdigest()
    return modules,digest
