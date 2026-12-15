import http from 'k6/http';
import { check, sleep } from 'k6';

const profile = __ENV.PROFILE || 'smoke';
const vus = { smoke: 1, baseline: 10, load: 50 }[profile];
if (!vus) throw new Error('Expected smoke, baseline or load');

export const options = {
  vus,
  duration: profile === 'smoke' ? '5s' : '60s',
  thresholds: {
    http_req_duration: ['p(95)<=2000'],
    checks: ['rate==1'],
  },
};

export default function () {
  const response = http.get('http://127.0.0.1:4000/api/v1/site-settings', {
    redirects: 0, timeout: '5s',
  });
  check(response, {
    'public settings loaded': r => r.status === 200 && r.json('success') === true,
  });
  sleep(1);
}

export function handleSummary(data) {
  return { stdout: JSON.stringify({
    profile, vus,
    endpoint: '/api/v1/site-settings',
    requests: data.metrics.http_reqs.values.count,
    successRate: data.metrics.checks.values.rate,
    p95Ms: data.metrics.http_req_duration.values['p(95)'],
  }, null, 2) + '\n' };
}
