import tempfile
import unittest
from pathlib import Path
from unittest.mock import call, patch

import slots


class Cutover(unittest.TestCase):
    def setUp(self):
        work = tempfile.TemporaryDirectory()
        self.addCleanup(work.cleanup)
        self.history = Path(work.name) / 'history'
        self.history.write_text('old previous\n')
        for key in ('check_slot', 'check_https', 'switch', 'notify', 'stop', 'time'):
            setattr(self, key, self.enterContext(patch.object(slots, key)))
        self.enterContext(patch.object(slots, 'HISTORY', self.history))

    def cutover(self):
        slots.rollback_on_failure('example.org', 'blue', 'old', 'green', 'new', False)

    def test_healthy(self):
        self.cutover()
        self.assertEqual(self.history.read_text(), 'new old\n')
        self.assertEqual(self.check_https.call_count, 10)
        self.stop.assert_called_once_with('blue')

    def test_failed_https_restores_previous_without_stopping_it(self):
        self.check_https.side_effect = [None, RuntimeError('503')]
        with self.assertRaises(RuntimeError):
            self.cutover()
        self.assertEqual(self.switch.call_args_list, [call('example.org', 'green'), call('example.org', 'blue')])
        self.assertEqual(self.history.read_text(), 'old previous\n')
        self.stop.assert_not_called()
        self.assertIn('rollback', self.notify.call_args.args[0])

    def test_unhealthy_candidate(self):
        self.check_slot.side_effect = [RuntimeError('bad'), None]
        with self.assertRaises(RuntimeError):
            self.cutover()
        self.switch.assert_called_with('example.org', 'blue')
        self.stop.assert_not_called()

    def test_manual_rollback_does_not_require_healthy_current_or_run_migrations(self):
        link = self.history.parent / 'active.conf'
        link.symlink_to('green.conf')
        self.history.write_text('a' * 40 + ' ' + 'b' * 40 + '\n')
        with patch.object(slots, 'ROUTE', link), patch.object(slots, 'run') as run, \
                patch.object(slots, 'migrate_digest', return_value='same'), patch.object(slots, 'assets'):
            slots.release('example.org', 'rollback')
        self.assertTrue(all(c.args[0] == 'blue' for c in self.check_slot.call_args_list))
        self.assertFalse(any('migrate' in c.args for c in run.call_args_list))
        self.assertEqual(self.history.read_text(), 'b' * 40 + ' ' + 'a' * 40 + '\n')

    def test_schema_drift_stops_before_starting_candidate(self):
        link = self.history.parent / 'active.conf'
        link.symlink_to('green.conf')
        self.history.write_text('a' * 40 + ' ' + 'b' * 40 + '\n')
        with patch.object(slots, 'ROUTE', link), patch.object(slots, 'run') as run, \
                patch.object(slots, 'migrate_digest', side_effect=['old', 'changed']):
            with self.assertRaisesRegex(RuntimeError, 'Schema'):
                slots.release('example.org', 'c' * 40)
        self.assertFalse(any('up' in c.args or 'run' in c.args for c in run.call_args_list))
        self.switch.assert_not_called()

    def test_router_failure_alerts(self):
        self.switch.side_effect = RuntimeError('unavailable')
        with self.assertRaises(RuntimeError):
            self.cutover()
        self.assertIn('thất bại', self.notify.call_args.args[0])
        self.stop.assert_not_called()


if __name__ == '__main__':
    unittest.main()
