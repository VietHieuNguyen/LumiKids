import http from 'k6/http';
import { check, sleep } from 'k6';
import { Trend } from 'k6/metrics';

const root = 'http://127.0.0.1:4415/api/v1';
const vus = Number(__ENV.VUS);
if (![1, 10, 50].includes(vus)) throw Error('Use 1, 10 or 50 VUs');
const paths = ['/teacher/classrooms', '/teacher/lesson-plans', '/site-settings'];
const latency = new Trend('application_ms', true);
const endpointLatency = paths.map((_, i) => new Trend('endpoint_' + i + '_ms', true));
const initialLatency = new Trend('initial_10s_ms', true);
const steadyLatency = new Trend('after_10s_ms', true);
let vuStartedAt;
export const options = {
  vus,
  duration: vus === 1 ? '5s' : '60s',
  thresholds: { application_ms: ['p(95)<=2000'], checks: ['rate==1'] },
};
export function setup() {
  if (__ENV.TEACHER_SESSIONS) return JSON.parse(__ENV.TEACHER_SESSIONS);
  const res = http.post(
    root + '/auth/login',
    JSON.stringify({ email: 'teacher1@lumikids.local', password: __ENV.SEED_TEACHER_PASSWORD }),
    {
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Protection': '1',
        Origin: 'http://127.0.0.1:3415',
      },
      redirects: 0,
    },
  );
  if (res.status !== 200 || !res.json('data.accessToken')) throw Error('Login status ' + res.status);
  return res.json('data.accessToken');
}
export default function (token) {
  if (vuStartedAt === undefined) vuStartedAt = Date.now();
  if (Array.isArray(token)) token = token[__VU - 1];
  const path = paths[(__ITER + __VU) % paths.length];
  const res = http.get(root + path, {
    headers: { Authorization: 'Bearer ' + token },
    timeout: '5s',
    redirects: 0,
  });
  latency.add(res.timings.duration, { path });
  endpointLatency[paths.indexOf(path)].add(res.timings.duration);
  (Date.now() - vuStartedAt < 10000 ? initialLatency : steadyLatency).add(res.timings.duration);
  check(res, { [path]: (r) => r.status === 200 && r.json('success') === true });
  sleep(1);
}
export function handleSummary(data) {
  const m = data.metrics;
  return {
    stdout:
      JSON.stringify({
        vus,
        paths,
        sharedTeacher: !__ENV.TEACHER_SESSIONS,
        requests: m.checks?.values,
        latency: m.application_ms?.values,
        poolMax: Number(__ENV.DATABASE_POOL_MAX || 10),
        endpoints: paths.map((path,i)=>({path,latency:m['endpoint_'+i+'_ms']?.values})),
        initial10s: m.initial_10s_ms?.values,
        after10s: m.after_10s_ms?.values,
        checks: data.root_group.checks,
      }) + '\n',
  };
}
