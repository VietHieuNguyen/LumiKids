import unittest
from autoheal import assess


class RecoveryTests(unittest.TestCase):
    def setUp(self):
        self.state = {}

    def sample(self, t, status="unhealthy", generation="a", service="api"):
        return assess(self.state, service, generation, status, t)

    def test_three_spaced_checks_required(self):
        self.assertFalse(self.sample(100))
        self.assertFalse(self.sample(101))
        self.assertFalse(self.sample(161))
        self.assertTrue(self.sample(221))

    def test_recovery_replacement_stop_or_gap_reset(self):
        for change in ({"status": "healthy"}, {"status": "exited"},
                       {"generation": "b"}, {"status": "starting"}):
            self.state.clear()
            self.sample(0)
            self.sample(60)
            self.assertFalse(self.sample(120, **change))
            self.assertFalse(self.sample(180))
        self.assertFalse(self.sample(900))

    def test_stateful_services_ignored(self):
        for name in ("postgres", "minio", "storage-init", "migrate", "grafana"):
            self.assertFalse(any(self.sample(t, service=name) for t in (0, 60, 120)))

    def test_cooldown_and_hourly_limit_survive_restarts(self):
        actions = [t for t in range(0, 3601, 60) if self.sample(t)]
        self.assertEqual(len(actions), 2)
        self.assertGreaterEqual(actions[1] - actions[0], 900)


if __name__ == "__main__":
    unittest.main()
