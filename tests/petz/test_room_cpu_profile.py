import unittest

from tests.petz.room_cpu_profile import analyze, label


def node(index, name, children=(), line=4, script='12', url='game.js', column=2):
    return {'id': index, 'children': children, 'callFrame': dict(functionName=name, scriptId=script, url=url,
                                                                lineNumber=line, columnNumber=column)}


def profile():
    return dict(startTime=900, endTime=106110,
                nodes=[node(1, '(root)', [2, 5]), node(2, 'w.updateNativeApplication402f30Task', [3, 6]),
                       node(3, 'paint', [4]), node(4, 'paint'), node(5, 'paint'), node(6, 'paint', line=9)],
                samples=[3, 4, 5, 6, 2, 4], timeDeltas=[100000, 1000, 700, -2, 500, 3000])


class CPUProfile(unittest.TestCase):
    def test_recursive_sites_count_self_once_and_filter_by_exact_ancestry(self):
        data = analyze(profile(), 'nativeUpdate')
        key = ('paint', 'game.js', '12', 4, 2)
        self.assertEqual(data['rows'][key], dict(count=3, raw=104000, short=1000, long=2))
        self.assertEqual(data['totals']['count'], 5)
        self.assertEqual(data['totals']['short'], 1500)
        self.assertEqual(data['totals']['raw'], 104498)
        self.assertEqual(data['totals']['negativeUs'], -2)
        self.assertEqual(data['deltaSumUs'], 105198)
        self.assertEqual(data['gaps'][0], (100000, 0, 100000, None, key))
        self.assertEqual(data['gaps'][1][1:3], (5, 105198))
        self.assertEqual(data['gaps'][1][3][0], 'w.updateNativeApplication402f30Task')
        self.assertEqual(analyze(profile())['rows'][key]['count'], 4)

    def test_location_uses_script_line_column_and_handles_no_match(self):
        p = profile()
        p['nodes'].extend([node(7, 'paint', script='13'), node(8, 'paint', column=7), node(9, 'paint', url='other.js')])
        p['nodes'][0]['children'].extend([7, 8, 9])
        p['samples'].extend([7, 8, 9])
        p['timeDeltas'].extend([2500]*3)
        result = analyze(p)
        self.assertEqual(len([key for key in result['rows'] if key[0] == 'paint']), 5)
        self.assertEqual(result['rows'][('paint', 'game.js', '13', 4, 2)]['short'], 2500)
        self.assertEqual(label(('paint', 'game.js', '13', 4, 2)), 'paint [13] game.js:5:3')
        self.assertEqual(analyze(p, 'missing')['totals']['count'], 0)

    def test_even_short_start_delta_is_not_charged_to_first_function(self):
        p = profile()
        p.update(samples=[3, 4], timeDeltas=[1200, 1250])
        r = analyze(p)
        self.assertEqual(r['totals']['raw'], 2450)
        self.assertEqual(r['totals']['short'], 1250)
        self.assertFalse(r['gaps'])
        p['timeDeltas'].pop()
        with self.assertRaisesRegex(ValueError, 'per sample'):
            analyze(p)
