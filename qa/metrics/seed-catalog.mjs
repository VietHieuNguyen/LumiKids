import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PrismaService } from '../../apps/api/dist/prisma/prisma.service.js';
import { ACTIVITY_CATALOG, gameContentSchema } from '../../packages/shared/dist/index.js';
const url=new URL(process.env.DATABASE_URL);
if(process.env.DISPOSABLE_C6!=='1'||process.env.NODE_ENV!=='test'||url.hostname!=='127.0.0.1'||Number(url.port)<10000||url.pathname!=='/lumikids_db')throw Error('Disposable local database required');
const fixtures=JSON.parse(readFileSync(new URL('./catalog-fixtures.json',import.meta.url),'utf8'));
const db=new PrismaService({url:url.href},{key:Buffer.from(process.env.CHILD_DATA_KEY,'base64')});
await db.onModuleInit();
try {
 const {userId}=await db.user.findUniqueOrThrow({where:{email:'teacher1@lumikids.local'}});
 let number=100;
 for(const a of ACTIVITY_CATALOG)for(const age of ['3-4','4-5','5-6'])for(const difficulty of ['EASY','MEDIUM','HARD']){
  if(a.gameType==='CLOCK_TIME'&&age==='3-4')continue;
  const raw=structuredClone(fixtures[a.gameType]);
  if(a.gameType==='NON_STANDARD_MEASUREMENT'){
   raw.difficulty=difficulty;const n={EASY:3,MEDIUM:6,HARD:9}[difficulty];
   raw.stages=raw.stages.map(s=>({...s,...(s.kind==='CAPACITY'?{capacityCups:n}:{units:n}),options:[n-1,n,n+1]}));
  }
  const content=gameContentSchema.parse(raw);
  await db.activityVersion.create({data:{activityId:a.activityId,versionNumber:number++,createdBy:userId,ageGroupId:'AGE_'+age.replace('-','_'),difficulty,gameType:a.gameType,content,instruction:content.instruction,completionRule:content.completionRule,saveRequestId:randomUUID(),saveFingerprint:'c'.repeat(64),criterions:{create:{criterionCode:a.criterionCode}}}});
 }
 console.log(JSON.stringify({created:96,scope:'Synthetic local fixtures. Age and difficulty metadata except measurement do not establish pedagogical suitability.'}));
}finally{await db.onModuleDestroy();}
