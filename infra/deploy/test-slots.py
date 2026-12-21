import hashlib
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

    def prepare_expansion(self):
        home = self.history.parent
        self.enterContext(patch.object(Path, 'home', return_value=home))
        self.enterContext(patch.object(slots, 'PR74_BEFORE', hashlib.sha256(b'old').hexdigest()))
        self.enterContext(patch.object(slots, 'PR74_AFTER', hashlib.sha256(b'new').hexdigest()))
        self.approval = home / '.config/lumikids/pr74-release'
        self.approval.parent.mkdir(parents=True)
        self.old, self.new = slots.PR74_BASE, 'b' * 40
        self.approval.write_text(f'{self.old} {self.new}\n')
        self.approval.chmod(0o600)
        self.history.write_text(f'{self.old} {"a"*40}\n')
        link = home / 'active.conf'
        link.symlink_to('green.conf')
        self.enterContext(patch.object(slots, 'ROUTE', link))
        self.enterContext(patch.object(slots, 'assets'))
        self.run = self.enterContext(patch.object(slots, 'run'))
        self.manifest = self.enterContext(patch.object(slots, 'migrate_digest'))

    def test_expansion_then_manual_rollback_keeps_new_tables(self):
        self.prepare_expansion()
        self.manifest.side_effect = ['old', 'new', 'new', 'old']
        slots.release('example.org', self.new)
        self.assertEqual(self.history.read_text(), f'{self.new} {self.old}\n')
        slots.ROUTE.unlink()
        slots.ROUTE.symlink_to('blue.conf')
        slots.release('example.org', 'rollback')
        self.assertEqual(self.history.read_text(), f'{self.old} {self.new}\n')
        commands = [c.args[len(slots.COMPOSE):] for c in self.run.call_args_list]
        self.assertEqual([c[0] for c in commands], ['config', 'pull', 'run', 'up', 'config', 'up'])
        self.assertEqual(commands[2], ('run', '--rm', '--no-deps', 'migrate'))

    def test_expansion_requires_exact_pair_manifests_and_private_approval(self):
        self.prepare_expansion()
        for src, dst, before, after in [
                (self.old, 'd' * 40, 'old', 'new'),
                ('e' * 40, self.new, 'old', 'new'),
                (self.old, self.new, 'old+', 'new'),
                (self.old, self.new, 'old', 'new+'),
                (self.new, self.old, 'new', 'old')]:
            self.assertFalse(slots.approved_pr74(src, dst, before, after, False))
        self.approval.chmod(0o644)
        self.assertFalse(slots.approved_pr74(self.old, self.new, 'old', 'new', False))
        self.approval.unlink()
        self.manifest.side_effect = ['old', 'new']
        with self.assertRaisesRegex(RuntimeError, 'Schema'):
            slots.release('example.org', self.new)
        self.assertFalse(any('run' in c.args or 'up' in c.args for c in self.run.call_args_list))
        self.switch.assert_not_called()

    def test_migration_failure_leaves_traffic_and_history_unchanged(self):
        self.prepare_expansion()
        self.manifest.side_effect = ['old', 'new']
        self.run.side_effect = [None, None, RuntimeError('migration failed')]
        previous = self.history.read_text()
        with self.assertRaisesRegex(RuntimeError, 'migration failed'):
            slots.release('example.org', self.new)
        self.assertEqual(previous, self.history.read_text())
        self.switch.assert_not_called()
        self.stop.assert_not_called()


if __name__ == '__main__':
    unittest.main()
