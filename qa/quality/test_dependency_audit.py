import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path

from dependency_audit import audit_pip, audit_pnpm


class DependencyAuditTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)

    def write(self, name, content):
        path = self.root / name
        path.write_text(content if isinstance(content, str) else json.dumps(content), encoding='utf-8')
        return path

    def test_pnpm_allows_migrate_only_advisories_and_reports_them(self):
        report = self.write('pnpm.json', {
            'metadata': {'vulnerabilities': {'high': 1}},
            'advisories': {
                '1': {
                    'severity': 'high',
                    'module_name': 'mysql2',
                    'title': 'Unused MySQL driver in Prisma CLI',
                    'patched_versions': '>=3.25.0',
                    'findings': [{'paths': ['packages__migrate>prisma>mysql2']}],
                },
            },
        })
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf):
            self.assertTrue(audit_pnpm(report))
        self.assertIn('PASS', buf.getvalue())
        self.assertIn('mysql2', buf.getvalue())

    def test_pnpm_blocks_served_runtime_high_or_critical(self):
        report = self.write('pnpm.json', {
            'metadata': {'vulnerabilities': {'critical': 1}},
            'advisories': {
                '2': {
                    'severity': 'critical',
                    'module_name': 'next',
                    'title': 'Runtime issue',
                    'patched_versions': '>=16.2.0',
                    'findings': [{'paths': ['apps__web>next']}],
                },
            },
        })
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf):
            self.assertFalse(audit_pnpm(report))
        self.assertIn('FAIL', buf.getvalue())

    def test_pnpm_rejects_invalid_json_structure(self):
        report = self.write('bad.json', {'error': 'registry timeout'})
        with self.assertRaises(ValueError):
            audit_pnpm(report)

    def test_pip_passes_when_direct_runtime_clean_even_with_transitive_note(self):
        reqs = self.write('requirements.txt', 'fastapi==0.162.2\nhttpx==0.28.1\n')
        report = self.write('pip.json', {
            'dependencies': [
                {'name': 'fastapi', 'version': '0.162.2', 'vulns': []},
                {'name': 'httpx', 'version': '0.28.1', 'vulns': []},
                {'name': 'urllib3', 'version': '2.0.0', 'vulns': [{'id': 'GHSA-test', 'fix_versions': ['2.2.2']}]},
            ],
        })
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf):
            self.assertTrue(audit_pip(report, reqs))
        self.assertIn('PASS', buf.getvalue())
        self.assertIn('GHSA-test', buf.getvalue())

    def test_pip_blocks_vulnerable_direct_runtime_package(self):
        reqs = self.write('requirements.txt', 'fastapi==0.162.2\n')
        report = self.write('pip.json', {
            'dependencies': [
                {'name': 'FastAPI', 'version': '0.162.2', 'vulns': [{'id': 'CVE-2026-9999', 'fix_versions': ['0.163.0']}]},
            ],
        })
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf):
            self.assertFalse(audit_pip(report, reqs))
        self.assertIn('FAIL', buf.getvalue())

    def test_pip_rejects_empty_report(self):
        reqs = self.write('requirements.txt', 'fastapi==0.162.2\n')
        report = self.write('empty.json', {'dependencies': []})
        with self.assertRaises(ValueError):
            audit_pip(report, reqs)
