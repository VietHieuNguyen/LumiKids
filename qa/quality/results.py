"""Summarize test executions per CI job. Never print test output or credentials."""
import json
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path


def counts(path):
    if path.suffix == '.xml':
        cases = ET.parse(path).findall('.//testcase')
        skipped = sum(c.find('skipped') is not None for c in cases)
        failed = sum(c.find('failure') is not None or c.find('error') is not None for c in cases)
        total = len(cases)
        passed = total - skipped - failed
    elif path.suffix == '.json':
        data = json.loads(path.read_text())
        total, passed, failed = (data['num' + key + 'Tests'] for key in ('Total', 'Passed', 'Failed'))
    elif path.suffix == '.tap':
        lines = path.read_text()
        def counter(name):
            matches = re.findall(r'^# ' + name + r' (\d+)$', lines, re.M)
            if len(matches) != 1:
                raise ValueError('Expected one complete TAP report')
            return int(matches[0])
        total, passed, failed = map(counter, ('tests', 'pass', 'fail'))
    else:
        raise ValueError('Unknown report format')
    if total <= 0 or min(passed, failed, total-passed-failed) < 0:
        raise ValueError('Empty or inconsistent report')
    return total, passed, failed, total-passed-failed


def summary(files):
    print('## Test executions · TC2.5\n')
    print('| Suite | Total | Passed | Failed | Skipped / other | Pass rate |')
    print('|---|---:|---:|---:|---:|---:|')
    complete = True
    for name, filename in files:
        try:
            total, passed, failed, other = counts(Path(filename))
        except (OSError, ValueError, ET.ParseError, KeyError, TypeError):
            print(f'| {name} | Missing or invalid report | — | — | — | — |')
            complete = False
            continue
        print(f'| {name} | {total} | {passed} | {failed} | {other} | {passed/total:.2%} |')
        complete &= total == passed
    return complete


if __name__ == '__main__':
    if len(sys.argv) < 2 or not summary(item.split('=', 1) for item in sys.argv[1:]):
        sys.exit('Check failed, skipped or missing test results.')
