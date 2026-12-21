import http from 'k6/http';
import { Counter } from 'k6/metrics';
import { check } from 'k6';
import exec from 'k6/execution';

const unavailable = new Counter('http_503');
const errors = new Counter('http_5xx');
const slots = { blue: new Counter('blue'), green: new Counter('green') };
const routes = ['/', '/login', '/api/v1/site-settings', '/ai-health'];
export const options = {
  insecureSkipTLSVerify: true, // Ephemeral, self-signed lab certificate
  scenarios: {
    traffic: {
      executor: 'constant-arrival-rate', rate: Number(__ENV.RATE), timeUnit: '1s',
      duration: '45s', preAllocatedVUs: 20, maxVUs: 60,
    },
  },
  thresholds: {
    http_req_failed: ['rate==0'], http_503: ['count==0'], http_5xx: ['count==0'],
    dropped_iterations: ['count==0'], checks: ['rate==1'], http_req_duration: ['p(95)<500'],
    blue: ['count>0'], green: ['count>0'],
  },
};
export default function () {
  const path = routes[exec.scenario.iterationInTest % routes.length];
  const res = http.get('https://edge' + path, { timeout: '3s', redirects: 0 });
  unavailable.add(Number(res.status === 503));
  errors.add(Number(res.status >= 500));
  const slot = res.headers['X-Slot'];
  if (slot === 'blue' || slot === 'green') slots[slot].add(1);
  check(res, {
    '200 with slot': r => r.status === 200 && (slot === 'blue' || slot === 'green'),
    'expected content': r => {
      if (!r.body || r.status !== 200) return false;
      if (path === '/ai-health') return r.json('status') === 'ok';
      if (path.startsWith('/api/')) return r.json('success') === true && !!r.json('data.siteName');
      return r.body.includes('LumiKids') && r.body.includes('/_next/');
    },
  });
}
export function handleSummary(data) {
  const report = {};
  for (const key of ['http_reqs','http_req_failed','http_503','http_5xx','checks','dropped_iterations','http_req_duration','blue','green']) {
    report[key] = data.metrics[key]?.values;
  }
  return { stdout: JSON.stringify(report) + '\n' };
}
