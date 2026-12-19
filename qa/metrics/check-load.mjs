import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const files = process.argv.slice(2);
assert.ok(files.length, 'Provide the k6-teachers.log file for each run');
for (const file of files) {
  const samples = readFileSync(file, 'utf8').split(/\r?\n/).filter(s => s.startsWith('{')).map(s => JSON.parse(s));
  const select = vus => {
    const group = samples.filter(s => s.vus === vus);
    assert.equal(group.length, 1, 'Expected exactly one sample at ' + vus + ' VUs');
    const [s] = group;
    assert.equal(s.sharedTeacher, false);
    assert.ok(s.requests.passes > 0 && s.requests.fails === 0);
    assert.ok(s.checks.length === 3 && s.checks.every(c => c.passes > 0 && c.fails === 0));
    assert.ok(Number.isFinite(s.latency['p(95)']) && s.latency['p(95)'] > 0);
    return s;
  };
  const baseline = select(10);
  const load = select(50);
  assert.deepEqual(load.paths, baseline.paths);
  if (baseline.profile === 'steady' || load.profile === 'steady') {
    for(const s of [baseline,load]) {
      assert.equal(s.profile,'steady');
      assert.deepEqual(s.measurement,{rampSeconds:20,settleSeconds:10,holdSeconds:60,downSeconds:5,basis:'request start time relative to scenario start'});
      assert.ok(s.measuredRequests>0);
      assert.equal(s.activeVus.min,s.vus);
      assert.equal(s.activeVus.max,s.vus);
    }
  }
  const p95_10 = baseline.latency['p(95)'];
  const p95_50 = load.latency['p(95)'];
  const growth = (p95_50 - p95_10) / p95_10;
  const result = { file, p95_10, p95_50, growth, 'TECH-01': p95_50 <= 2000, 'TECH-02': growth <= 0.2 };
  console.log(JSON.stringify(result));
  if (!result['TECH-01'] || !result['TECH-02']) process.exitCode = 1;
}
