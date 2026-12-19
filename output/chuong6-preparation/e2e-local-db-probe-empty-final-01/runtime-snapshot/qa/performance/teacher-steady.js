import http from 'k6/http';
import execution from 'k6/execution';
import { check, sleep } from 'k6';
import { Counter, Trend } from 'k6/metrics';

const root='http://127.0.0.1:4415/api/v1';
const vus=Number(__ENV.VUS);
if(![1,10,50].includes(vus))throw Error('Use 1, 10 or 50 VUs');
const paths=['/teacher/classrooms','/teacher/lesson-plans','/site-settings'];
const measured=new Trend('application_ms',true);
const wholeRun=new Trend('whole_run_ms',true);
const active=new Trend('measured_active_vus');
const measuredRequests=new Counter('measured_requests');
const perPath=paths.map((_,i)=>new Trend('endpoint_'+i+'_ms',true));
export const options={
 ...(vus===1?{vus:1,duration:'5s'}:{scenarios:{load:{executor:'ramping-vus',startVUs:0,stages:[{duration:'20s',target:vus},{duration:'70s',target:vus},{duration:'5s',target:0}],gracefulRampDown:'5s'}}}),
 thresholds:{application_ms:['p(95)<=2000'],whole_run_ms:['p(95)<=2000'],checks:['rate==1']},
};
export function setup(){
 const tokens=JSON.parse(__ENV.TEACHER_SESSIONS||'null');
 if(!Array.isArray(tokens)||tokens.length<vus)throw Error('Distinct fixture sessions required');
 return tokens;
}
export default function(tokens){
 const elapsed=Date.now()-execution.scenario.startTime;
 const measure=vus===1||(elapsed>=30000&&elapsed<90000);
 const activeAtStart=execution.instance.vusActive;
 const path=paths[(__ITER+__VU)%paths.length];
 const res=http.get(root+path,{headers:{Authorization:'Bearer '+tokens[__VU-1]},timeout:'5s',redirects:0});
 wholeRun.add(res.timings.duration);
 check(res,{[path]:r=>r.status===200&&r.json('success')===true});
 if(measure){
  measured.add(res.timings.duration);measuredRequests.add(1);
  active.add(activeAtStart);
  perPath[paths.indexOf(path)].add(res.timings.duration);
 }
 sleep(1);
}
export function handleSummary(data){
 const m=data.metrics;
 return {stdout:JSON.stringify({vus,paths,sharedTeacher:false,profile:'steady',poolMax:Number(__ENV.DATABASE_POOL_MAX||10),measurement:{rampSeconds:vus===1?0:20,settleSeconds:vus===1?0:10,holdSeconds:vus===1?5:60,downSeconds:vus===1?0:5,basis:'request start time relative to scenario start'},requests:m.checks?.values,measuredRequests:m.measured_requests?.values.count,activeVus:m.measured_active_vus?.values,latency:m.application_ms?.values,wholeRunLatency:m.whole_run_ms?.values,endpoints:paths.map((path,i)=>({path,latency:m['endpoint_'+i+'_ms']?.values})),checks:data.root_group.checks})+'\n'};
}
