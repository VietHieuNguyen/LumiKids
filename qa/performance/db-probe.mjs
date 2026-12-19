import assert from 'node:assert/strict';
import { PrismaPg } from '../../apps/api/node_modules/@prisma/adapter-pg/dist/index.mjs';
import { PrismaService } from '../../apps/api/dist/prisma/prisma.service.js';
const url=new URL(process.env.DATABASE_URL);
assert.ok(process.env.DISPOSABLE_C6==='1'&&process.env.NODE_ENV==='test'&&url.hostname==='127.0.0.1'&&Number(url.port)>10000&&url.pathname==='/lumikids_db');
const max=Number(process.env.DATABASE_POOL_MAX||10);
const db=new PrismaService({url:url.href,poolMax:max},{key:Buffer.from(process.env.CHILD_DATA_KEY,'base64')});
const adapter=await new PrismaPg({connectionString:url.href,max,options:'-c timezone=UTC',connectionTimeoutMillis:5000}).connect();
const pool=adapter.underlyingDriver();
try{
 await db.onModuleInit();
 for(const [kind,query] of [['prisma',async()=>db.$queryRaw`SELECT 1 AS result`],['pg',async()=>(await pool.query('SELECT 1 AS result')).rows]]){
  await Promise.all(Array.from({length:10},()=>query()));
  for(const concurrency of [1,10,50]){
   const samples=[];
   for(let done=0;done<100;done+=concurrency)await Promise.all(Array.from({length:Math.min(concurrency,100-done)},async()=>{
    const start=performance.now();const rows=await query();
    assert.equal(rows[0].result,1);samples.push(performance.now()-start);
   }));
   samples.sort((a,b)=>a-b);
   console.log(JSON.stringify({kind,concurrency,poolMax:max,count:samples.length,meanMs:samples.reduce((a,b)=>a+b,0)/samples.length,p95Ms:samples[Math.ceil(samples.length*.95)-1],maxMs:samples.at(-1),percentile:'nearest rank'}));
  }
 }
 if(process.env.C6_COMPLEX_PROBE==='1')await (await import('./plan-probe.mjs')).probePlans(pool,max);
}finally{await db.onModuleDestroy();await adapter.dispose();}
