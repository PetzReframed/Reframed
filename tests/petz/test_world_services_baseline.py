"""tools/petz/world_services.py: every name a game module requires and no host provides has a reviewed entry in
tools/petz/world_services_baseline.json (Petz5Reframed-Docs petz/testing/petz-photo.md, "Host services no host provides").

A name nothing defines stops the game the first time its line runs ("Native ... requires <name>."), while the
module's own unit test passes with a function of that name it supplies itself. A new such name, or a new module
that requires a reviewed one, fails here until it is provided or reviewed; an entry whose name or requester is gone
fails until it is removed, so the baseline stays exact. Reads only web/*.js and the baseline: no assets."""
import json
from pathlib import Path
import tempfile
import unittest

from tools.petz import world_services as tool

HOW = ('\nProvide each new name on the shared world, or review it: python tools/petz/world_services.py --update, then set '
       'its status and a one-line reason in tools/petz/world_services_baseline.json (testing.md, "Host services no host '
       'provides").')


class GameBaselineTests(unittest.TestCase):
    def test_every_unprovided_required_name_is_reviewed(self):
        problems = tool.compare(tool.scan(), tool.load_baseline())
        self.assertEqual(problems, [], '\n'.join(problems[:60]) + HOW)

    def test_baseline_file_is_in_its_written_form(self):
        text = tool.BASELINE.read_text(encoding='utf-8')
        self.assertEqual(text, tool.dump(json.loads(text)), 'write the baseline with tools/petz/world_services.py --update')


class ScanTests(unittest.TestCase):
    def scan(self, modules):
        directory = tempfile.TemporaryDirectory(); self.addCleanup(directory.cleanup)
        web = Path(directory.name)
        for name, text in modules.items(): (web / name).write_text(text, encoding='utf-8')
        return tool.scan(web)

    def test_required_names_nothing_defines_are_listed_with_their_modules(self):
        found = self.scan({
            'app.js': "import {make} from './a.js';import './b.js';",
            'a.js': "export function make(world){const call=(name,...args)=>{if(typeof world[name]!=='function')throw new Error(`A requires ${name}.`);return world[name](...args);};\n"
                    "call('askedByHelper',1);\nworld.askedDirectly(2);\nif(world.tested)world.tested();\nworld.maybe?.();\ncall('defined');}",
            'b.js': "export const install=world=>Object.assign(world,{defined(){}});",
            'unreached.js': "export const f=world=>world.notLoaded();",
        })
        self.assertEqual(found, {'askedByHelper': {'a.js': [2]}, 'askedDirectly': {'a.js': [3]}})

    def test_a_key_of_any_game_object_counts_as_provided_and_a_probe_does_not(self):
        found = self.scan({
            'app.js': "import './a.js';import './c.js';import './tug-execution-probe.js';",
            'a.js': "export const f=world=>{world.servedByHost();world.onlyInProbe();};",
            'c.js': "export const host={servedByHost(){return 1;}};",
            'tug-execution-probe.js': "export const probe={onlyInProbe(){}};",
        })
        self.assertEqual(found, {'onlyInProbe': {'a.js': [1]}})

    def test_compare_reports_new_and_gone_names_and_requesters_and_unreviewed_entries(self):
        found = {'kept': {'a.js': [1]}, 'fresh': {'b.js': [7]}, 'moved': {'c.js': [2], 'd.js': [3]}}
        baseline = {'kept': {'status': 'unreachable', 'reason': 'why', 'requesters': ['a.js']},
                    'moved': {'status': 'guarded', 'reason': 'why', 'requesters': ['c.js', 'e.js']},
                    'gone': {'status': 'boundary', 'reason': 'why', 'requesters': ['f.js']},
                    'bare': {'status': 'unreviewed', 'reason': '', 'requesters': []}}
        problems = tool.compare(found, baseline)
        self.assertEqual(problems, [
            'new: fresh is required by b.js:7 and no host provides it',
            'new requester: d.js:3 requires moved (guarded for its other requesters)',
            'gone requester: e.js no longer requires moved',
            'gone: bare is provided now or no longer required',
            'gone: gone is provided now or no longer required',
            "unreviewed: bare has status 'unreviewed'; use one of " + ', '.join(tool.STATUSES)])
        self.assertEqual(tool.compare({'kept': {'a.js': [9]}}, {'kept': baseline['kept']}), [])

    def test_update_keeps_reviews_drops_gone_entries_and_marks_new_ones_unreviewed(self):
        found = {'kept': {'a.js': [1]}, 'fresh': {'b.js': [7]}, 'moved': {'c.js': [2], 'd.js': [3]}}
        baseline = {'kept': {'status': 'unreachable', 'reason': 'why', 'requesters': ['a.js']},
                    'moved': {'status': 'guarded', 'reason': 'test', 'requesters': ['c.js']},
                    'gone': {'status': 'boundary', 'reason': 'why', 'requesters': ['f.js']}}
        result = tool.updated(found, baseline)
        self.assertEqual(result, {
            'fresh': {'status': 'unreviewed', 'reason': '', 'requesters': ['b.js']},
            'kept': {'status': 'unreachable', 'reason': 'why', 'requesters': ['a.js']},
            'moved': {'status': 'unreviewed', 'reason': 'new requester; was guarded: test', 'requesters': ['c.js', 'd.js']}})
        self.assertEqual(json.loads(tool.dump(result)), result)


if __name__ == '__main__':
    unittest.main()
