const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const M=require("../model.js");
const data=M.dataset(require("../jobs.json"));
test("direct cover-letter PDFs are mapped to exact tracker IDs",()=>{
 const rows=data.jobs.filter(j=>j.coverLetterUrl);
 assert.ok(rows.length>=50);
 assert.equal(new Set(rows.map(j=>j.coverLetterUrl)).size,rows.length);
 for(const j of rows){
  assert.equal(j.coverLetterUrl,"cover-letters/"+j.id+".pdf");
  const buffer=fs.readFileSync(path.join(__dirname,"..",j.coverLetterUrl));
  assert.equal(buffer.subarray(0,5).toString(),"%PDF-");
 }
});
test("cover-letter links reject traversal, external paths and wrong IDs",()=>{
 const base={id:"job-1",company:"Test",role:"Role",status:"skipped"};
 const valid=M.record({...base,coverLetterUrl:"cover-letters/job-1.pdf"});
 assert.equal(valid.coverLetterUrl,"cover-letters/job-1.pdf");assert.equal(valid.status,"skipped");
 for (const v of ["cover-letters/job-2.pdf","cover-letters/../job-1.pdf","https://example.com/a.pdf","javascript:alert(1)","cover-letters/job-1.pdf?x=1"])assert.equal(M.record({...base,coverLetterUrl:v}).coverLetterUrl,undefined);
});
