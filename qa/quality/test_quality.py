import contextlib
import io
import tempfile
import unittest
from pathlib import Path

from history import reviewed
from results import counts, summary


class ReviewTests(unittest.TestCase):
    def accepted(self, user='peer', kind='User', state='APPROVED', day='01'):
        return reviewed({
            'author': {'login': 'author'}, 'mergedAt': '2026-12-02T00:00:00Z',
            'reviews': {'nodes': [{
                'author': {'login': user, '__typename': kind}, 'state': state,
                'submittedAt': f'2026-12-{day}T00:00:00Z',
            }]},
        })

    def test_independent_feedback(self):
        self.assertTrue(self.accepted())
        self.assertTrue(self.accepted(state='CHANGES_REQUESTED'))

    def test_unsupported_reviews(self):
        self.assertFalse(self.accepted(day='03'))
        self.assertFalse(self.accepted(user='author'))
        self.assertFalse(self.accepted(kind='Bot'))
        self.assertFalse(self.accepted(state='COMMENTED'))


class ResultTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)

    def report(self, suffix, text):
        path = self.root / ('test.' + suffix)
        path.write_text(text)
        return path

    def test_junit_counts_nested_cases_once(self):
        path = self.report('xml', '<testsuites><testsuite><testcase/>'
                           '<testcase><skipped/></testcase><testcase><failure/></testcase>'
                           '<testcase><error/></testcase></testsuite></testsuites>')
        self.assertEqual(counts(path), (4, 1, 2, 1))

    def test_vitest_pending_is_not_passed(self):
        path = self.report('json', '{"numTotalTests":3,"numPassedTests":2,"numFailedTests":0}')
        self.assertEqual(counts(path), (3, 2, 0, 1))
        with contextlib.redirect_stdout(io.StringIO()):
            self.assertFalse(summary([('suite', path)]))

    def test_tap(self):
        path = self.report('tap', '# tests 2\n# pass 2\n# fail 0\n')
        with contextlib.redirect_stdout(io.StringIO()):
            self.assertTrue(summary([('suite', path)]))
        self.assertRaises(ValueError, counts, self.report('tap', path.read_text() * 2))

    def test_missing_and_invalid_reports(self):
        files = [self.root / 'missing.tap', self.report('xml', '<testsuites/>'),
                 self.report('json', '{}'), self.report('tap', '# tests 2\n')]
        for path in files:
            with contextlib.redirect_stdout(io.StringIO()):
                self.assertFalse(summary([('suite', path)]))
