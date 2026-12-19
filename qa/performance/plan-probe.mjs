import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { PrismaPg } from '../../apps/api/node_modules/@prisma/adapter-pg/dist/index.mjs';
import { PrismaClient } from '../../apps/api/dist/generated/prisma/client.js';
import { ClassroomsRepository } from '../../apps/api/dist/modules/classrooms/classrooms.repository.js';
import { LessonPlansRepository } from '../../apps/api/dist/modules/lesson-plans/lesson-plans.repository.js';

export async function probePlans(pool,max){
 const client=new PrismaClient({adapter:new PrismaPg({connectionString:process.env.DATABASE_URL,max}),log:[{emit:'event',level:'query'}]});
 const queries=[];client.$on('query',e=>queries.push({text:e.query,values:JSON.parse(e.params)}));
 try{
  const {rows:[actor]}=await pool.query('SELECT "userId" FROM "User" WHERE email=$1',['teacher1@lumikids.local']);
  const userId=process.env.C6_EMPTY_PLAN==='1'?randomUUID():actor.userId;
  for(const [label,run] of [['classrooms',()=>new ClassroomsRepository(client).listClassrooms({teacherUserId:userId})],['lessons',()=>new LessonPlansRepository(client).list(userId,{search:''})]]){
   queries.length=0;await run();
   const current=[...queries];
   console.log(JSON.stringify({kind:'query-count',label,emptyOwner:process.env.C6_EMPTY_PLAN==='1',count:current.length}));
   for(const [index,q] of current.entries()){
    const plan=await pool.query('EXPLAIN (ANALYZE, FORMAT JSON) '+q.text,q.values);
    const timing=plan.rows[0]['QUERY PLAN'][0];
    console.log(JSON.stringify({kind:'plan',label,index,planningMs:timing['Planning Time'],executionMs:timing['Execution Time']}));
    for(const named of [false,true]){
     const options={...q,...(named?{name:'c6_'+label+'_'+index}:{})};
     await Promise.all(Array.from({length:max},()=>pool.query(options)));
     const samples=[];
     for(let i=0;i<4;i++)await Promise.all(Array.from({length:50},async()=>{const start=performance.now();await pool.query(options);samples.push(performance.now()-start);}));
     samples.sort((a,b)=>a-b);assert.equal(samples.length,200);
     console.log(JSON.stringify({kind:'plan-batch',label,index,named,poolMax:max,concurrency:50,count:200,meanMs:samples.reduce((a,b)=>a+b,0)/200,p95Ms:samples[189],maxMs:samples.at(-1)}));
    }
   }
  }
 }finally{await client.$disconnect();}
}
