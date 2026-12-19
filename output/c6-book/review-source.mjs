import fs from 'node:fs';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
const requireApi=createRequire(new URL('../../apps/api/package.json',import.meta.url));
const ts=requireApi('typescript');
const printer=ts.createPrinter({removeComments:true});
const expected=new Map([
 ['apps/api/src/modules/users/users.service.ts',new Set(['requireActivePrincipal'])],
 ['apps/api/src/modules/auth/guards/jwt-auth.guard.ts',new Set(['constructor','canActivate'])],
 ['apps/api/src/modules/classrooms/classrooms.repository.ts',new Set(['listClassrooms'])],
 ['apps/api/src/modules/lesson-plans/lesson-plans.repository.ts',new Set(['list'])],
 ['apps/api/src/prisma/prisma.service.ts',new Set(['constructor'])],
]);
function members(path,text){
 text=text.replaceAll('\r\n','\n');
 const file=ts.createSourceFile(path,text,ts.ScriptTarget.Latest,true,ts.ScriptKind.TS);
 assert.equal(file.parseDiagnostics.length,0,path);
 const result=new Map();
 for(const declaration of file.statements.filter(s=>ts.isClassDeclaration(s)))for(const member of declaration.members){
  const name=member.name?.getText(file)??(ts.isConstructorDeclaration(member)?'constructor':String(member.kind));
  const printed=printer.printNode(ts.EmitHint.Unspecified,member,file);
  const scanner=ts.createScanner(ts.ScriptTarget.Latest,true,ts.LanguageVariant.Standard,printed);
  const tokens=[];
  for(let kind=scanner.scan();kind!==ts.SyntaxKind.EndOfFileToken;kind=scanner.scan())tokens.push([kind,kind===ts.SyntaxKind.StringLiteral?scanner.getTokenValue():scanner.getTokenText()]);
  result.set(name,JSON.stringify(tokens));
 }
 return result;
}
const review=[];
for(const [path,allowed] of expected){
 const before=members(path,execFileSync('git',['show','HEAD:'+path],{encoding:'utf8'}));
 const after=members(path,fs.readFileSync(path,'utf8'));
 const changed=[...new Set([...before.keys(),...after.keys()])].filter(n=>before.get(n)!==after.get(n));
 const unexpected=changed.filter(n=>!allowed.has(n));
 review.push({path,changed,unexpected});assert.deepEqual(unexpected,[],path);
}
fs.writeFileSync('output/c6-round5/source-review.json',JSON.stringify({basis:'Class members compared with HEAD, TypeScript printer and tokens normalize formatting. Top-level declarations reviewed separately.',head:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),review},null,2)+'\n');
console.log('Reviewed class-member scope in',review.length,'production files');
