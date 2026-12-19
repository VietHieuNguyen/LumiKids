// Local diagnostics only. Never retain arguments, identities, payloads or tokens.
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { UsersService } from '../../apps/api/dist/modules/users/users.service.js';
import { ClassroomsRepository } from '../../apps/api/dist/modules/classrooms/classrooms.repository.js';
import { LessonPlansRepository } from '../../apps/api/dist/modules/lesson-plans/lesson-plans.repository.js';
import { SiteSettingsRepository } from '../../apps/api/dist/modules/site-settings/site-settings.repository.js';

export function attachProfile(app) {
 const timings=new Map();
 function record(label,ms){
  const values=timings.get(label)??[];
  if(values.length<10000)values.push(ms);
  timings.set(label,values);
 }
 for(const [token,method,label] of [[UsersService,'requireActivePrincipal','principal'],[ClassroomsRepository,'listClassrooms','classrooms'],[LessonPlansRepository,'list','lessons'],[SiteSettingsRepository,'find','settings']]){
  const service=app.get(token);const original=service[method].bind(service);
  service[method]=async(...args)=>{
   const start=performance.now();
   try{return await original(...args);}finally{record(label,performance.now()-start);}
  };
 }
 const paths=new Set(['/api/v1/teacher/classrooms','/api/v1/teacher/lesson-plans','/api/v1/site-settings']);
 app.use((req,res,next)=>{
  if(req.method==='GET'&&paths.has(req.path)){
   const path=req.path;const start=performance.now();
   res.once('finish',()=>record('http '+path,performance.now()-start));
  }
  next();
 });
 const delay=monitorEventLoopDelay({resolution:10});delay.enable();
 let previous=process.cpuUsage();let last=performance.now();
 setInterval(()=>{
  const now=performance.now();const used=process.cpuUsage(previous);previous=process.cpuUsage();
  const stages=[...timings.entries()].map(([label,values])=>{
   values.sort((a,b)=>a-b);const count=values.length;
   return {label,count,meanMs:values.reduce((a,b)=>a+b,0)/count,p95Ms:values[Math.ceil(count*.95)-1],maxMs:values.at(-1)};
  });
  console.log(JSON.stringify({kind:'c6-process',at:new Date().toISOString(),cpuPercent:(used.user+used.system)/(now-last)/10,rssMiB:process.memoryUsage().rss/1048576,eventLoopP95Ms:delay.percentile(95)/1e6,eventLoopMaxMs:delay.max/1e6,stagePercentile:'nearest rank, per 10-second interval',stages}));
  last=now;delay.reset();timings.clear();
 },10000).unref();
}
