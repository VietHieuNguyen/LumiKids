import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import { Workbook, SpreadsheetFile, FileBlob } from '@oai/artifact-tool';
import {rows,format,forms,checks} from './tables.mjs';
const dir='outputs/01a28c7e-bcd3-70e2-b0b7-d7d127b0435c',temp='output/c6-book';
const out=dir+'/LumiKids-Chuong-6.xlsx';
await fs.mkdir(dir,{recursive:true});
const names=['Test Plan','Commitment Metrics','Requirements','Business Rules','Test Cases','Traceability Matrix','Test Execution','Defect Log','Test Summary'];
const wb=Workbook.create({defaultFont:'Helvetica Neue'});
const sheets=names.map(n=>wb.worksheets.add(n));
const font={name:'Helvetica Neue',size:10,color:'#162F4D'};
const C=x=>String.fromCharCode(66+x);
const lengths=(v,w)=>String(v??'').split('\n').reduce((tot,s)=>tot+Math.max(1,Math.ceil(s.length*7.3/(w-20))),0);
for(const [i,s] of sheets.entries()){
 const {title,details,header,width,body,height,status}=rows[i];
 const end=body.length+5,last=C(header.length-1);
 const range=a=>s.getRange(a);
 assert.equal(header.length,width.length);
 assert.ok(body.every(row=>row.length===width.length),s.name);
 s.showGridLines=false;
 s.tabColor=i===8?'#143452':i<2?'#177F80':'#7492AD';
 range('A1').format.columnWidth=2;
 range('A1').format.rowHeight=6;
 range('B2:'+last+'2').format.borders={bottom:{style:'thin',color:'#86B9C5'}};
 range('B2').values=[[title]];range('B2').format.font={...font,size:14,bold:true};
 range('B2').format.rowHeight=26;
 range('B3').values=[[names[i]]];range('B3').format.font={...font,color:'#176B73',bold:true};
 range('D3').values=[[details]];range('D3').format.font={...font,italic:true,color:'#435B73'};
 range('B3').format.rowHeight=21;
 range('B4').format.rowHeight=6;
 range('A5').values=[['x']];range('A5').format.font={...font,color:'#BFCCD6'};
 const grid=range('B5:'+last+end);grid.values=[header,...body];
 if(i!==8){
  const tab=s.tables.add('B5:'+last+end,true,'LumiData'+(i+1));tab.style='TableStyleLight1';tab.showFilterButton=true;tab.showBandedRows=false;
 }
 grid.format.font=font;grid.format.verticalAlignment='center';grid.format.wrapText=true;
 for(const [x,w] of width.entries())range(C(x)+'5').format.columnWidthPx=w;
 const h=range('B5:'+last+'5');
 h.format.fill='#203B64';h.format.font={...font,bold:true,color:'#FFFFFF'};h.format.horizontalAlignment='center';h.format.rowHeight=35;
 h.format.borders={insideVertical:{style:'thin',color:'#FFFFFF'}};
 const data=range('B6:'+last+end);
 data.format.rowHeightPx=height;
 range('B6:B'+end).format.font={...font,bold:true,color:'#155E69'};
 const bands=[0,1,2,3,4,5,6,7,8];
 if(bands.includes(i)){
  const parts=i===2?['B:H']:i===8?['B:H']:status?['B:'+String.fromCharCode(status.charCodeAt(0)-1),...(last>status[0]?[String.fromCharCode(status.charCodeAt(0)+1)+':'+last]:[])]:['B:'+last];
  for(const part of parts)range(part[0]+'6:'+part[2]+(i===8?11:end)).conditionalFormats.addCustom('=MOD(ROW(),2)=0',{fill:'#F0F5FA'});
 }
 for(let k=0;k<body.length;k++){
   const lines=Math.max(...body[k].map((v,x)=>lengths(v,width[x])));
   const size=Math.min(520,lines*20+13);
   if(size>height)range('B'+(6+k)).format.rowHeightPx=size;
 }
 if(status){
   const r=range(status);const start=status.split(':')[0];
   r.conditionalFormats.addCustom('=OR('+start+'="Chưa đạt",'+start+'="Fail",'+start+'="Mở")',{fill:'#FDE1DC',font:{color:'#982F24',bold:true}});
   r.conditionalFormats.addCustom('=OR('+start+'="Thiếu dữ liệu",'+start+'="Một phần",'+start+'="Chưa đo",'+start+'="Chờ duyệt",'+start+'="Chưa chạy")',{fill:'#FFF1D5',font:{color:'#7D5205'}});
 }
 if(i===2){
  range('I6:I119').dataValidation={rule:{type:'list',values:['Chờ duyệt','Đạt','Chưa đạt','Thiếu minh chứng']}};
  range('J6:J119').format.fill='#FFF3CE';
 }
 if(i===1||i===8)range('E6:G'+end).format.horizontalAlignment='right';
 if(status)range(status).format.horizontalAlignment='center';
 if(i===8){
  range('C6:G'+end).format.horizontalAlignment='right';
  for(const r of [12,21]){
   const band=range('B'+r+':H'+r);band.format.fill='#D7E9EB';band.format.font={...font,bold:true};
  }
 }
 s.freezePanes.freezeRows(5);s.freezePanes.freezeColumns(2);
 console.log(i,names[i],body.length);
}
for(const [i,addr,f] of forms)sheets[i].getRange(addr).formulas=[[f]];
for(const [i,addr,fmt] of format)sheets[i].getRange(addr).setNumberFormat(fmt);
wb.recalculate();
function validate(book){
 const sheet=book.worksheets.getItem('Test Summary');
 const v=addr=>sheet.getRange(addr).values[0][0];
 console.log('summary',JSON.stringify(sheet.getRange('C12:G12').values),v('C13'),v('C14'),v('C15'),v('C18'));
 for(const [addr,n] of Object.entries({C12:checks.expected,D12:checks.auto,E12:checks.passed,F12:checks.count,G12:checks.failedRuns,C13:checks.auto/checks.expected,C14:checks.passed/checks.expected,C15:checks.coverageRatio,C16:checks.count,C17:checks.failedRuns,C18:0,C19:checks.expected,C20:checks.auto})){
   assert.ok(typeof v(addr)==='number'&&Math.abs(v(addr)-n)<1e-8,addr+' = '+v(addr)+' expected '+n);
 }
 for(const [i,a] of forms)assert.ok(book.worksheets.getItem(names[i]).getRange(a).formulas[0][0],a);
 const m=book.worksheets.getItem('Commitment Metrics');
 for(const [addr,status] of Object.entries({H38:'Đạt',H39:'Đạt trên mẫu',H40:'Chưa đạt',H19:'Đạt trên mẫu'}))assert.equal(m.getRange(addr).values[0][0],status);
}
validate(wb);
const info=await wb.inspect({kind:'table',range:"'Test Summary'!B10:H15",include:'values,formulas',tableMaxRows:6,tableMaxCols:7,maxChars:1800});
await fs.writeFile(temp+'/inspect.txt',info.ndjson);
const errors=await wb.inspect({kind:'match',searchTerm:'#REF!|#DIV/0!|#VALUE!|#NAME\\?|#N/A|#NUM!|#NULL!|#SPILL!|#CALC!',options:{useRegex:true,maxResults:10},maxChars:900});
console.log(errors.ndjson);
const file=await SpreadsheetFile.exportXlsx(wb);await file.save(out);console.log('saved');
for(const [i,s] of sheets.entries()){
 const blob=await wb.render({sheetName:s.name,range:'A1:'+C(rows[i].header.length-1)+(i===8?'21':'8'),scale:0.78,format:'png'});
 await fs.writeFile(temp+'/preview'+i+'.png',new Uint8Array(await blob.arrayBuffer()));
}
const back=await SpreadsheetFile.importXlsx(await FileBlob.load(out));
for(const [sheetName,range,name] of [['Commitment Metrics','A29:K34','perf-preview'],['Defect Log','A8:H12','defect-preview']]){
 const blob=await wb.render({sheetName,range,scale:0.78,format:'png'});
 await fs.writeFile(temp+'/'+name+'.png',new Uint8Array(await blob.arrayBuffer()));
}
for(let i=0;i<9;i++){
 const sheet=back.worksheets.getItemAt(i);
 assert.equal(sheet.name,names[i]);
 for(const row of [0,Math.floor(rows[i].body.length/2),rows[i].body.length-1]){
   assert.equal(sheet.getRange('B'+(6+row)).values[0][0],rows[i].body[row][0]);
 }
}
validate(back);
const met=back.worksheets.getItem('Commitment Metrics');
const check=()=>{
 back.recalculate();return back.worksheets.getItem('Test Summary').getRange('C15').values[0][0];
};
met.getRange('E38').values=[[0]];assert.equal(check(),0);
met.getRange('F38').values=[[0]];assert.equal(check(),'n.a.');
met.getRange('E38').values=[[null]];met.getRange('F38').values=[[1572]];assert.equal(check(),'n.a.');
met.getRange('E38').values=[[1265]];assert.ok(Math.abs(check()-1265/1572)<1e-8);
const req=back.worksheets.getItem('Requirements');
req.getRange('I6').values=[['Đạt']];check();
const approved=()=>back.worksheets.getItem('Test Summary').getRange('C18').values[0][0];
assert.equal(approved(),0);req.getRange('J6').values=[['Test']];check();assert.equal(approved(),1);
console.log('reopened, verified, input tests passed');
