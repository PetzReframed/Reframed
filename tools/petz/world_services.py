"""Host services the game's modules require that no host provides, checked against a reviewed baseline.

A ported module reaches its host through one shared object, `world`: `world.name(...)`, or a name handed to a
small helper that throws "... requires <name>." when `world[name]` is missing. A name nothing defines stops the
game the first time that line runs, while the module's own unit test passes because the test supplies a function
of that name. This scan reads every `web/*.js` module (no browser, no assets) and lists each name that a module
reachable from `web/petz/app.js` requires and no host provides. Every such name has a reviewed entry in
`tools/petz/world_services_baseline.json`: its status, a one-line reason, and the modules that require it.

  python tools/petz/world_services.py            compare the scan with the baseline; exit 1 on any difference
  python tools/petz/world_services.py --update   rewrite the baseline: reviews kept, new names and requesters added
                                            as 'unreviewed' (the check refuses them), gone ones dropped
  python tools/petz/world_services.py --list     print the unprovided names and the modules that require them

Requests, on the identifier `world`: a call not behind a test of the same name (`world.name(...)`), a string
passed to a helper that throws when `world[parameter]` is missing, a name a loop over a string list checks, or a
value captured from `world.name` that the module never tests. Behind a test (`if(world.name)`, `world.name?.()`)
or through a helper that falls back to its own body, the request is optional and not listed.
A name counts as provided when a module reachable from app.js defines it in any form: on the world
(`world.name = ...`, `Object.assign(world, {...})`, a computed `world[...]` pattern) or on another object (an object
key, `host.name = ...`), because hosts reach the world through platform objects, routing tables and the host objects
an importer passes as `world`, which a reading of the text cannot follow. So the check finds names nothing in the game
defines; a name defined only on an object that never reaches the requester is a blind spot (the browser probe in
Petz5Reframed-Docs petz/testing/petz-photo.md, "Host services no host provides", compares the running world).
"""
import argparse, json, re, sys
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BASELINE = ROOT / 'tools' / 'petz' / 'world_services_baseline.json'
STATUSES = {
    'unreachable': 'no player path reaches the request (the reason says why)',
    'guarded': 'a test before the request keeps the shipped game off it',
    'served': 'served without the shared world: the module itself or the host object its importer passes',
    'boundary': 'a deliberate stop for a class, slot or case the port does not route',
    'open': 'a player can reach it; not fixed yet (the reason says how and what is missing)',
    'not-established': 'reviewed, reachability not settled (the reason says what remains)',
}
# Modules that are not the game: their definitions are on their own objects, not on the shared world.
NOT_THE_GAME = {'tug-execution-probe.js', 'toy-probe.js'}

SKIP = re.compile(r'(inventory|-data|evidence)\.js$')
KEYWORDS = set('if for while switch catch function return typeof new delete void in of instanceof else do try finally throw case default var let const class extends super this null true false undefined async await yield import export from as static get set break continue with debugger'.split())
PUNCT = sorted(['>>>=', '...', '===', '!==', '**=', '<<=', '>>=', '>>>', '&&=', '||=', '??=', '=>', '==', '!=', '<=', '>=', '&&', '||', '??', '?.', '++', '--', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<', '>>', '**'], key=len, reverse=True)
IDENT = re.compile(r'[A-Za-z_$][A-Za-z0-9_$]*')
NUMBER = re.compile(r'0[xX][0-9a-fA-F_]+n?|0[bB][01_]+n?|0[oO][0-7_]+n?|(?:\d[\d_]*\.?[\d_]*|\.\d[\d_]*)(?:[eE][+-]?\d+)?n?')
REGEX_AFTER = set('( , = : [ ! & | ? { ; => == === != !== && || ?? + - * % < > <= >= ... += -= *= ~ ^'.split())
REGEX_WORDS = ('return', 'typeof', 'case', 'in', 'of', 'void', 'delete', 'throw', 'new', 'else', 'do')
OBJECT_BEFORE = set('= ( , : [ ? || && ?? ... => += ||= ??= &&= ! == === != !=='.split())
OBJECT_WORDS = ('return', 'case', 'default', 'typeof', 'in', 'of', 'yield', 'await', 'throw', 'new')
ASSIGN = ('=', '||=', '??=', '&&=')
PUNCT_AT = re.compile('|'.join(map(re.escape, PUNCT)) + r'|[^\sA-Za-z0-9_$\'"`/]|/')
BLANK = re.compile(r'[ \t\r\f\v\x00﻿]+')
DATA = re.compile(r'^(global|field|flag|byte|word|dword)[0-9a-f]{2,}')
MODULE_REFERENCE = re.compile(r'[\'"`](?:\./|\.\./shared/|\.\./petz/|/petz/|/shared/|/)?([A-Za-z0-9_.-]+\.js)[\'"`]')


def tokenize(text):
    """Tokens (kind, value, line); kind is id, str, tpl, num, re or p. A template literal's expressions follow it,
    each wrapped in parentheses."""
    out = []; i = 0; n = len(text); line = 1
    while i < n:
        c = text[i]
        if c == '\n': line += 1; i += 1; continue
        if c in ' \t\r\f\v\x00﻿': i = BLANK.match(text, i).end(); continue
        if c == '/' and i + 1 < n and text[i + 1] == '/':
            j = text.find('\n', i); i = n if j < 0 else j; continue
        if c == '/' and i + 1 < n and text[i + 1] == '*':
            j = text.find('*/', i + 2); j = n if j < 0 else j + 2; line += text.count('\n', i, j); i = j; continue
        if c in '\'"':
            j = i + 1
            while j < n and text[j] != c and text[j] != '\n':
                if text[j] == '\\': j += 1
                j += 1
            out.append(('str', text[i + 1:j], line)); i = j + 1; continue
        if c == '`':
            j = i + 1; depth = 0; inner = []; start = 0; first = line
            while j < n:
                d = text[j]
                if d == '\\': j += 2; continue
                if d == '\n': line += 1
                if depth == 0:
                    if d == '`': break
                    if d == '$' and j + 1 < n and text[j + 1] == '{': depth = 1; start = j + 2; j += 2; continue
                elif d == '{': depth += 1
                elif d == '}':
                    depth -= 1
                    if depth == 0: inner.append(text[start:j])
                elif d == '`':  # a template inside an expression: step over it whole
                    k = j + 1; deep = 0
                    while k < n:
                        if text[k] == '\\': k += 2; continue
                        if text[k] == '`' and deep == 0: break
                        if text[k] == '$' and k + 1 < n and text[k + 1] == '{': deep += 1; k += 2; continue
                        if text[k] == '}' and deep: deep -= 1
                        k += 1
                    j = k
                j += 1
            out.append(('tpl', text[i + 1:j], first))
            for piece in inner:
                out.append(('p', '(', first)); out.extend((k, v, first) for k, v, _ in tokenize(piece)); out.append(('p', ')', first))
            i = j + 1; continue
        m = IDENT.match(text, i)
        if m: out.append(('id', m.group(), line)); i = m.end(); continue
        if c.isdigit() or (c == '.' and i + 1 < n and text[i + 1].isdigit()):
            m = NUMBER.match(text, i); out.append(('num', m.group(), line)); i = m.end() if m.end() > i else i + 1; continue
        if c == '/':
            p = out[-1] if out else None
            if p is None or (p[0] == 'p' and p[1] in REGEX_AFTER) or (p[0] == 'id' and p[1] in REGEX_WORDS):
                j = i + 1; cls = False
                while j < n and text[j] != '\n':
                    d = text[j]
                    if d == '\\': j += 2; continue
                    if d == '[': cls = True
                    elif d == ']': cls = False
                    elif d == '/' and not cls: break
                    j += 1
                if j < n and text[j] == '/':
                    j += 1
                    while j < n and text[j].isalpha(): j += 1
                    out.append(('re', text[i:j], line)); i = j; continue
        m = PUNCT_AT.match(text, i)
        if m: out.append(('p', m.group(), line)); i = m.end()
        else: out.append(('p', c, line)); i += 1
    return out


class Module:
    def __init__(self, text):
        t = tokenize(text); self.n = n = len(t)
        self.kind = kind = [x[0] for x in t]; self.val = val = [x[1] for x in t]; self.ln = [x[2] for x in t]
        self.match = match = {}; stack = []
        for i in range(n):
            if kind[i] != 'p': continue
            v = val[i]
            if v in ('(', '[', '{'): stack.append(i)
            elif v in (')', ']', '}') and stack:
                j = stack.pop(); match[j] = i; match[i] = j
        self.role = role = {}  # each brace: an object literal, a destructuring pattern or a block
        for i in range(n):
            if kind[i] == 'p' and val[i] == '{' and i in match:
                b = i - 1; e = match[i]
                before = val[b] if b >= 0 else ';'; bk = kind[b] if b >= 0 else 'p'
                after = val[e + 1] if e + 1 < n else ';'
                if bk == 'id' and before in ('const', 'let', 'var'): role[i] = 'pattern'
                elif after == '=' and e + 1 < n and kind[e + 1] == 'p': role[i] = 'pattern'
                elif (bk == 'p' and before in OBJECT_BEFORE and before != '=>') or (bk == 'id' and before in OBJECT_WORDS):
                    role[i] = 'object'
                    if after == ')' and e + 2 < n and val[e + 2] in ('=>', '{') and kind[e + 2] == 'p' and before in ('(', ','): role[i] = 'pattern'
                else: role[i] = 'block'
        self.enclosing = enclosing = [None] * n; cur = []
        for i in range(n):
            if kind[i] == 'p' and val[i] in ('{', '(', '[') and i in match: enclosing[i] = cur[-1] if cur else None; cur.append(i)
            elif kind[i] == 'p' and val[i] in ('}', ')', ']') and i in match:
                if cur: cur.pop()
                enclosing[i] = cur[-1] if cur else None
            else: enclosing[i] = cur[-1] if cur else None
        self.throwers = set()  # local functions that start by throwing: fail = m => { throw ... }, function fail(m) { throw ... }
        for i in range(n):
            if not (kind[i] == 'id' and val[i] == 'throw'): continue
            j = i - 1
            if j >= 0 and val[j] == '{' and kind[j] == 'p': j -= 1
            if j >= 0 and val[j] == '=>':
                j -= 1
                j = match[j] - 1 if val[j] == ')' and j in match else j - 1
                if j >= 1 and val[j] == '=' and kind[j - 1] == 'id': self.throwers.add(val[j - 1])
            elif j >= 0 and val[j] == ')' and j in match and match[j] >= 2 and kind[match[j] - 1] == 'id' and val[match[j] - 2] == 'function': self.throwers.add(val[match[j] - 1])
        self.words = set()
        for i in range(n):
            if kind[i] in ('str', 'tpl'): self.words.update(IDENT.findall(val[i]))

    def world_at(self, i):
        return i >= 0 and self.kind[i] == 'id' and self.val[i] == 'world' and not (i > 0 and self.kind[i - 1] == 'p' and self.val[i - 1] in ('.', '?.'))

    def strong_object(self, brace):
        """An object literal handed to Object.assign(world, ...) or stored as hostServices."""
        kind, val, n = self.kind, self.val, self.n; b = brace - 1
        if b >= 1 and kind[b] == 'p' and val[b] in (':', '=') and val[b - 1] == 'hostServices': return True
        e = self.enclosing[brace]
        return e is not None and val[e] == '(' and e >= 3 and val[e - 1] == 'assign' and val[e - 3] == 'Object' and e + 1 < n and val[e + 1] == 'world'

    def string_array(self, open_index):
        e = self.match.get(open_index)
        if e is None: return None
        out = []
        for x in range(open_index + 1, e):
            if self.kind[x] == 'str': out.append((self.val[x], self.ln[x]))
            elif not (self.kind[x] == 'p' and self.val[x] == ','): return None
        return out

    def find_array(self, ident):
        kind, val = self.kind, self.val
        for x in range(self.n - 2):
            if kind[x] == 'id' and val[x] == ident and val[x + 1] == '=' and kind[x + 1] == 'p' and val[x + 2] == '[' and kind[x + 2] == 'p': return self.string_array(x + 2)
        return None

    def loop_values(self, at, p):
        """Strings the for-of variable or array-method parameter p takes at token `at`, or None."""
        kind, val, n = self.kind, self.val, self.n
        for x in range(at - 1, max(-1, at - 8000), -1):
            if not (kind[x] == 'id' and val[x] == p): continue
            pv = val[x - 1] if x else ''; nv = val[x + 1] if x + 1 < n else ''
            if pv in ('const', 'let', 'var') and nv == 'of':
                head = self.enclosing[x]  # the parenthesis of for(...)
                if head is None or head not in self.match: return None
                body = self.match[head] + 1; stop = body
                if body < n and val[body] == '{' and body in self.match: stop = self.match[body]
                else:
                    while stop < n and not (kind[stop] == 'p' and val[stop] in (';', '}')):
                        if kind[stop] == 'p' and val[stop] in ('(', '[', '{') and stop in self.match: stop = self.match[stop]
                        stop += 1
                if not (body <= at <= stop): continue
                if val[x + 2] == '[' and kind[x + 2] == 'p': return self.string_array(x + 2)
                if kind[x + 2] == 'id': return self.find_array(val[x + 2])
                return None
            if nv == '=>' and pv == '(' and x >= 4 and kind[x - 2] == 'id' and val[x - 3] in ('.', '?.'):
                stop = self.match.get(x - 1, -1)
                if not (x < at <= stop): continue
                source = x - 4
                if kind[source] == 'p' and val[source] == ']' and source in self.match: return self.string_array(self.match[source])
                if kind[source] == 'id': return self.find_array(val[source])
                return None
        return None

    def helper_of(self, at, p):
        """The function whose parameter p is used at `at`: (name, position, body start, body end, parameter list) or None."""
        kind, val, n, match = self.kind, self.val, self.n, self.match
        for x in range(at - 1, max(-1, at - 4000), -1):
            if not (kind[x] == 'id' and val[x] == p): continue
            pv = val[x - 1] if x else ''; nv = val[x + 1] if x + 1 < n else ''
            open_paren = None; position = 0; arrow = 0
            if nv == '=>' and pv not in ('.', '?.', '('): open_paren = -1; arrow = x + 1
            else:
                y = x - 1; ok = True
                while y >= 0:
                    if kind[y] == 'p' and val[y] == ',': position += 1
                    elif kind[y] == 'p' and val[y] == '(': break
                    elif kind[y] == 'p' and val[y] in ('...', '='): pass
                    elif kind[y] == 'id' and val[y] not in KEYWORDS: pass
                    elif kind[y] in ('num', 'str'): pass
                    else: ok = False; break
                    y -= 1
                if ok and y >= 0 and y in match and match[y] > x and match[y] + 1 < n and val[match[y] + 1] in ('=>', '{') and match[y] < at: open_paren = y; arrow = match[y] + 1
            if open_paren is None: continue
            head = (x - 1) if open_paren == -1 else (open_paren - 1)
            helper = None
            if kind[head] == 'p' and val[head] == '=' and head >= 1 and kind[head - 1] == 'id': helper = val[head - 1]
            elif kind[head] == 'id' and val[head] == 'async' and head >= 2 and val[head - 1] == '=' and kind[head - 2] == 'id': helper = val[head - 2]
            elif kind[head] == 'id' and val[head] not in KEYWORDS and open_paren != -1: helper = val[head]
            elif kind[head] == 'p' and val[head] == ':' and head >= 1 and kind[head - 1] == 'id': helper = val[head - 1]
            if helper is None: return None
            if val[arrow] == '{' and arrow in match: start, end = arrow, match[arrow]
            elif val[arrow] == '=>' and arrow + 1 < n and val[arrow + 1] == '{' and arrow + 1 in match: start, end = arrow + 1, match[arrow + 1]
            else:
                start = end = arrow + 1
                while end < n and not (kind[end] == 'p' and val[end] in (',', ';', ')', ']', '}')):
                    if kind[end] == 'p' and val[end] in ('(', '[', '{') and end in match: end = match[end]
                    end += 1
            if not (start <= at <= end): continue
            return helper, position, start, end, open_paren
        return None

    def helper_kind(self, p, start, end):
        """('required' | 'fallback' | 'forward' | 'defaults', names the body serves itself)."""
        kind, val = self.kind, self.val; own = set(); throws = False
        for x in range(start, min(end + 1, self.n)):
            if kind[x] == 'id' and (val[x] == 'throw' or (val[x] in self.throwers and x + 1 < self.n and val[x + 1] == '(')): throws = True
            if kind[x] == 'str' and x >= 2 and val[x - 1] in ('===', '==') and val[x - 2] == p: own.add(val[x])
        text = ''.join(val[start:end + 1]); index = r'world\??\.?\[' + re.escape(p) + r'\]'
        m = re.search(index + r'(===undefined|==null|===null)(?:&&[^?:;]*)?\?([A-Za-z_$][\w$]*)', text)
        if m: return ('required' if m.group(2) in self.throwers else 'fallback'), own
        # if(world[p]===undefined&&defaults[p])return defaults[p](...): the module's own table of defaults
        if throws and re.search(index + r'===undefined&&[A-Za-z_$][\w$]*\[' + re.escape(p) + r'\]', text): return 'defaults', own
        if re.search(r'(' + index + r'(!==undefined|!=null)?|typeof' + index + r'===function)\?', text) and not throws: return 'fallback', own
        return ('required' if throws else 'forward'), own

    def call_sites(self, helper, position, open_paren):
        kind, val, n, match = self.kind, self.val, self.n, self.match
        for c in range(n - 2):
            if kind[c] == 'id' and val[c] == helper and kind[c + 1] == 'p' and val[c + 1] == '(' and c + 1 in match and c + 1 != open_paren and not (c and kind[c - 1] == 'id' and val[c - 1] == 'function') and not (c and kind[c - 1] == 'p' and val[c - 1] in ('.', '?.')):
                a = c + 2; index = 0; end = match[c + 1]
                while a < end and index < position:
                    if kind[a] == 'p' and val[a] in ('(', '[', '{') and a in match: a = match[a]
                    elif kind[a] == 'p' and val[a] == ',': index += 1
                    a += 1
                if a < end: yield c, a, end

    def tested_before(self, at, name, reach=160):
        """world.name read as a value (a test, not a call) within `reach` tokens before `at`."""
        kind, val, n = self.kind, self.val, self.n
        for x in range(at - 1, max(1, at - reach), -1):
            if kind[x] == 'id' and val[x] == name and val[x - 1] in ('.', '?.') and self.world_at(x - 2) and not (x + 1 < n and val[x + 1] == '('): return True
            if kind[x] == 'str' and val[x] == name and x + 2 < n and val[x + 1] == 'in' and val[x + 2] == 'world': return True
            if kind[x] == 'str' and val[x] == name and val[x - 1] == '[' and (self.world_at(x - 2) or (val[x - 2] == '?.' and self.world_at(x - 3))) and not (x + 2 < n and val[x + 2] == '('): return True
        return False


def analyse(text):
    """Requests (name, line, need) and definitions (name, strong), plus computed definition patterns."""
    M = Module(text); kind, val, ln, n, match, enclosing, role = M.kind, M.val, M.ln, M.n, M.match, M.enclosing, M.role
    defs = []; templates = []; reqs = []
    for i in range(n):
        k = kind[i]; v = val[i]
        prevv = val[i - 1] if i else ''; prevk = kind[i - 1] if i else 'p'
        nextv = val[i + 1] if i + 1 < n else ''; nextk = kind[i + 1] if i + 1 < n else 'p'
        enc = enclosing[i]
        in_object = enc is not None and val[enc] == '{' and role.get(enc) == 'object'
        if k == 'id' and v not in KEYWORDS:
            if prevk == 'p' and prevv in ('.', '?.') and i >= 2:
                if nextk == 'p' and nextv in ASSIGN: defs.append((v, M.world_at(i - 2)))
                elif M.world_at(i - 2):
                    after = val[i + 2] if i + 2 < n else ''
                    if (nextk == 'p' and nextv == '(') or (nextv == '.' and after in ('call', 'apply')): reqs.append((v, ln[i], 'optional' if M.tested_before(i - 2, v) else 'required'))
                    elif nextk == 'p' and nextv == '?.' and after == '(': reqs.append((v, ln[i], 'optional'))
                    elif prevv == '.' and i >= 4 and val[i - 3] == '=' and kind[i - 4] == 'id' and nextv in (',', ';') and v in M.words and not DATA.match(v):
                        # const fn = world.name; ...: required unless the module goes on to test fn
                        local = val[i - 4]; tested = any(val[x] == local and kind[x] == 'id' and ((val[x + 1] in ('===', '!==', '==', '!=') and val[x + 2] in ('undefined', 'null')) or val[x + 1] in ('?', '??', '&&', '||', '?.') or (val[x - 1] == '(' and val[x - 2] == 'if' and val[x + 1] == ')')) for x in range(i + 1, min(n - 2, i + 80)))
                        reqs.append((v, ln[i], 'optional' if tested else 'required'))
            elif in_object and prevk == 'p' and prevv in ('{', ','):
                if nextk == 'p' and nextv in (':', ',', '}'): defs.append((v, M.strong_object(enc)))
                elif nextk == 'p' and nextv == '(' and i + 1 in match and match[i + 1] + 1 < n and val[match[i + 1] + 1] == '{': defs.append((v, M.strong_object(enc)))
            elif in_object and prevk == 'id' and prevv in ('async', 'get') and nextv == '(': defs.append((v, M.strong_object(enc)))
            elif in_object and prevk == 'p' and prevv == '*' and i >= 2 and val[i - 2] in ('{', ',') and nextv == '(': defs.append((v, M.strong_object(enc)))  # *generator(){}
        elif k == 'str' and IDENT.fullmatch(v):
            if in_object and prevk == 'p' and prevv in ('{', ',') and nextv == ':': defs.append((v, M.strong_object(enc)))
            elif prevv == '[' and nextv == ']' and i >= 2 and i + 2 < n:
                assigned = val[i + 2] in ASSIGN and kind[i + 2] == 'p'
                if M.world_at(i - 2) or (i >= 3 and val[i - 2] == '?.' and M.world_at(i - 3)):
                    if assigned: defs.append((v, True))
                    elif val[i + 2] == '(': reqs.append((v, ln[i], 'optional' if M.tested_before(i - 2, v) else 'required'))
                elif assigned: defs.append((v, False))
            elif prevv == ',' and i >= 4 and val[i - 2] == 'world' and val[i - 3] == '(' and val[i - 4] == 'defineProperty': defs.append((v, True))

    done = set()
    for i in range(n):  # world[expression]
        if not M.world_at(i): continue
        j = i + 1
        if j < n and val[j] == '?.' and kind[j] == 'p': j += 1
        if not (j < n and kind[j] == 'p' and val[j] == '[' and j in match): continue
        e = match[j]
        if e == j + 2 and kind[j + 1] == 'str': continue
        assigned = e + 1 < n and kind[e + 1] == 'p' and val[e + 1] in ASSIGN
        called = e + 1 < n and kind[e + 1] == 'p' and val[e + 1] == '('
        inner = range(j + 1, e); parts = None
        idents = [x for x in inner if kind[x] == 'id']
        if len(inner) > 1 and len(idents) == 1 and all(kind[x] in ('str', 'id') or (kind[x] == 'p' and val[x] == '+') for x in inner):  # 'prefix' + x + 'suffix'
            parts = (''.join(val[x] for x in inner if kind[x] == 'str' and x < idents[0]), val[idents[0]], ''.join(val[x] for x in inner if kind[x] == 'str' and x > idents[0]))
        elif kind[j + 1] == 'tpl' and e == j + 5 and val[j + 2] == '(' and kind[j + 3] == 'id' and val[j + 4] == ')' and val[j + 1].count('${') == 1:  # `prefix${x}suffix`
            before, rest = val[j + 1].split('${', 1); parts = (before, val[j + 3], rest.split('}', 1)[1])
        if parts:
            values = M.loop_values(j + 1, parts[1])
            if values is not None:
                for s, l in values:
                    if assigned: defs.append((parts[0] + s + parts[2], True))
                    elif called: reqs.append((parts[0] + s + parts[2], l, 'required'))
                continue
        if kind[j + 1] == 'tpl':
            if assigned: templates.append(re.sub(r'\\\$\\\{.*?\\\}', '[A-Za-z0-9_$]*', re.escape(val[j + 1])))
            continue
        if e == j + 2 and kind[j + 1] == 'id':
            p = val[j + 1]; values = M.loop_values(j + 1, p)
            if values is not None:
                checked = called or 'requires' in ' '.join(val[e:e + 40])
                for s, l in values:
                    if not IDENT.fullmatch(s): continue
                    if assigned: defs.append((s, True))
                    elif checked: reqs.append((s, l, 'required'))
                continue
            if assigned: continue
            found = M.helper_of(j + 1, p)
            if found is None: continue
            helper, position, start, end, open_paren = found
            if (helper, open_paren) in done: continue
            done.add((helper, open_paren))
            how, own = M.helper_kind(p, start, end)
            for c, a, close in M.call_sites(helper, position, open_paren):
                if start <= c <= end: continue
                single = a + 1 == close or (kind[a + 1] == 'p' and val[a + 1] == ',')
                if kind[a] == 'str' and single and IDENT.fullmatch(val[a]):
                    s = val[a]; reqs.append((s, ln[a], 'optional' if how == 'fallback' or s in own or M.tested_before(c, s) else 'required'))
    return reqs, defs, templates


def scan(web=ROOT / 'web'):
    """{name: {module: [lines]}} for every name a live module requires and no host provides."""
    web = Path(web); requested = defaultdict(list); defined = defaultdict(list); templates = []; texts = {}
    # The modules are in web/petz and web/shared (a test's small folder holds them at its top); names are unique.
    for p in sorted([*web.glob('*.js'), *web.glob('petz/*.js'), *web.glob('shared/*.js')], key=lambda p: p.name):
        text = p.read_bytes().decode('latin-1'); texts[p.name] = text
        if SKIP.search(p.name): continue
        reqs, defs, tpls = analyse(text)
        for name, line, need in reqs: requested[name].append((p.name, line, need))
        for name, strong in defs: defined[name].append((p.name, strong))
        templates.extend(tpls)
    edges = {name: set(MODULE_REFERENCE.findall(text)) & texts.keys() for name, text in texts.items()}
    live = set(); todo = ['app.js']
    while todo:
        x = todo.pop()
        if x in live or x not in edges: continue
        live.add(x); todo.extend(edges[x])
    patterns = [re.compile(t) for t in templates]; out = {}
    for name, sites in requested.items():
        if DATA.match(name): continue
        required = defaultdict(list)
        for module, line, need in sites:
            if need == 'required' and module in live: required[module].append(line)
        if not required: continue
        if any(module in live and module not in NOT_THE_GAME for module, _ in defined.get(name, [])): continue
        if any(p.fullmatch(name) for p in patterns): continue
        out[name] = {module: sorted(set(lines)) for module, lines in sorted(required.items())}
    return out


def load_baseline(path=BASELINE):
    return json.loads(Path(path).read_text(encoding='utf-8'))


def compare(found, baseline):
    """Problems, each one line: a name or requester the baseline lacks, an entry or requester that is gone, an entry
    whose status or reason is not a review."""
    problems = []
    for name in sorted(found):
        where = ', '.join(f'{m}:{found[name][m][0]}' for m in found[name])
        entry = baseline.get(name)
        if entry is None: problems.append(f'new: {name} is required by {where} and no host provides it'); continue
        for module in sorted(set(found[name]) - set(entry.get('requesters', []))): problems.append(f'new requester: {module}:{found[name][module][0]} requires {name} ({entry.get("status")} for its other requesters)')
        for module in sorted(set(entry.get('requesters', [])) - set(found[name])): problems.append(f'gone requester: {module} no longer requires {name}')
    for name in sorted(set(baseline) - set(found)): problems.append(f'gone: {name} is provided now or no longer required')
    for name, entry in sorted(baseline.items()):
        if entry.get('status') not in STATUSES: problems.append(f'unreviewed: {name} has status {entry.get("status")!r}; use one of {", ".join(STATUSES)}')
        elif not str(entry.get('reason', '')).strip(): problems.append(f'unreviewed: {name} has no reason')
    return problems


def updated(found, baseline):
    out = {}
    for name in sorted(found):
        entry = dict(baseline.get(name) or {'status': 'unreviewed', 'reason': ''})
        if set(found[name]) - set(entry.get('requesters', [])) and name in baseline: entry['status'] = 'unreviewed'; entry['reason'] = ('new requester; was ' + baseline[name].get('status', '') + ': ' + baseline[name].get('reason', '')).strip()
        entry['requesters'] = sorted(found[name]); out[name] = entry
    return out


def dump(baseline):
    """One entry per line, sorted, so a review shows as a one-line diff."""
    rows = [json.dumps(name) + ': ' + json.dumps({k: baseline[name][k] for k in ('status', 'reason', 'requesters') if k in baseline[name]}, ensure_ascii=False) for name in sorted(baseline)]
    return '{\n' + ',\n'.join(rows) + '\n}\n'


def main(argv=None):
    a = argparse.ArgumentParser(description=__doc__.split('\n')[0]); g = a.add_mutually_exclusive_group()
    g.add_argument('--update', action='store_true', help='rewrite the baseline (reviews kept, new names unreviewed)')
    g.add_argument('--list', action='store_true', help='print the unprovided names and their requesting modules')
    a.add_argument('--web', default=str(ROOT / 'web')); a.add_argument('--baseline', default=str(BASELINE)); o = a.parse_args(argv)
    found = scan(o.web)
    if o.list:
        for name, modules in sorted(found.items()): print(name, ' '.join(f'{m}:{",".join(map(str, l))}' for m, l in modules.items()))
        return 0
    baseline = load_baseline(o.baseline) if Path(o.baseline).exists() else {}
    if o.update:
        result = updated(found, baseline); Path(o.baseline).write_text(dump(result), encoding='utf-8', newline='\n')
        print(len(result), 'entries;', sum(e['status'] == 'unreviewed' for e in result.values()), 'need a review (status and reason)'); return 0
    problems = compare(found, baseline)
    for p in problems: print(p)
    print(f'{len(found)} unprovided names, {len(baseline)} baseline entries, {len(problems)} problems')
    return 1 if problems else 0


if __name__ == '__main__': sys.exit(main())
