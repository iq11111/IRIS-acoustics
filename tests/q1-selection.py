"""Headless selector and verdict tests. No Git, browser or archived result required."""
# SPDX-License-Identifier: AGPL-3.0-only
import copy
from pathlib import Path
import runpy
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
q = runpy.run_path(str(ROOT/'tools/q0/select-tests.py'))
h = runpy.run_path(str(ROOT/'tools/q1/history.py'))


class Scope(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.state=q['index']()

    def ask(self,*paths,mode='FAST'):
        result=q['report'](mode,paths,self.state)
        self.assertTrue(result['reportOnly'])
        self.assertFalse(result['executesTests'] or result['canSkip'] or result['reuseResults'])
        self.assertIsNone(result['cacheKey'])
        return result

    def test_shared_and_unresolved(self):
        for paths in [(),('layout.json',),('contracts/sealed-si.schema.json',),('package-lock.json',),
                      ('src/core/acoustic-ops.cjs',),('src/ui/wizard.05.inc.js',),
                      ('src/ui/driver-input.03.inc.js',),('tests/q1_history.py',),
                      ('src/ui/wizard.01.inc.js','new.js'),('old.js','src/core/webster.cjs'),
                      ('../outside',),('tools/q1/webster-contract.cjs',)]:
            r=self.ask(*paths)
            self.assertEqual(r['effective'],'RELEASE',paths)
            self.assertEqual(r['cache'],'uncached')
            self.assertIn('Q1-history',r['engineeringGates'])
            self.assertIn('npm run q1:types',r['typeChecks'])
            self.assertTrue(q['inventory']() <= set(r['tests']))
        self.assertEqual(self.ask('src/core/webster.cjs',mode='RELEASE')['cache'],'uncached')

    def test_types_reached_through_geometry(self):
        for path in [r'src\core\webster.cjs','src/geometry/taper.cjs']:
            fast=self.ask(path)
            deep=self.ask(path,mode='MODULE')
            self.assertEqual(fast['effective'],'FAST')
            self.assertEqual(deep['effective'],'MODULE')
            self.assertIn('tests/q1-contract.cjs',fast['direct'])
            self.assertIn('tests/taper.cjs',fast['tests'])
            self.assertEqual(fast['typeChecks'],['npm run q1:types'])
            self.assertTrue(set(fast['tests']) < set(deep['tests']))
            self.assertIn('Q1-types',deep['engineeringGates'])
            self.assertIn('src/core/taper.cjs',fast['consumers'])
        self.assertFalse(self.ask('src/core/plate-dkt.cjs')['typeChecks'])

    def test_missing_prerequisite(self):
        real=Path.is_file
        with patch.object(Path,'is_file',lambda p: False if p.name=='q1_history.py' else real(p)):
            r=self.ask('src/ui/wizard.01.inc.js')
        self.assertEqual(r['effective'],'RELEASE')
        self.assertIn('tests/q1_history.py',r['missing'])

    def test_always_selected_independently_of_outcome(self):
        files=['src/ui/wizard.01.inc.js','src/ui/view.03.inc.js','src/ui/driver-input.01.inc.js']
        for case,path in zip(('YT-01','YT-07','IR169'),files):
            for mode in ('FAST','MODULE'):
                plan=self.ask(path,mode=mode)
                test=h['check_plan'](case,plan,mode)
                for key in ('direct','tests'):
                    bad=copy.deepcopy(plan)
                    bad[key].remove(test)
                    with self.assertRaises(ValueError):
                        h['check_plan'](case,bad,mode)
                with self.assertRaises(ValueError):
                    h['check_plan'](case,{**plan,'canSkip':True},mode)
        self.assertEqual(self.ask(*files)['tests'],sorted(set().union(*(self.ask(p)['tests'] for p in files))))

    def test_false_positives_refused(self):
        for case,(_,test,code,old,new) in h['CASES'].items():
            result=dict(trace=case,test=Path(test).name,code=code,htmlSHA256=h['HTML']['bad'][1],
                        status='fail',observed=old)
            h['judge'](case,'bad',17,result)
            for rc,wrong in [(0,{}),(1,{}),(17,dict(code='TimeoutError')),(17,dict(observed=new)),
                             (17,dict(trace='other')),(17,dict(test='not-selected.py')),
                             (17,dict(htmlSHA256='0'*64)),(17,dict(observed={**old,'extra':True}))]:
                with self.assertRaises(ValueError):
                    h['judge'](case,'bad',rc,{**result,**wrong})
            with self.assertRaises(ValueError):
                h['judge'](case,'fixed',17,result)


if __name__=='__main__':
    unittest.main()
