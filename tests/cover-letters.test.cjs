const {test}=require('node:test');
const assert=require('node:assert/strict');
const Cover=require('../cover-letters.js');
const M=require('../model.js');
const bytes=Buffer.from('%PDF-1.4\n%%EOF\n');
const letter={jobId:'test-job-123',filename:'Cover Letter.pdf',pdfBase64:bytes.toString('base64')};
const bundle=(...letters)=>({schemaVersion:1,letters});
test('imports bytes locally and preserves exact job IDs',async()=>{
  const [a,b]=Cover.parse(bundle(letter,{...letter,jobId:'Test-Job-123'}));
  assert.notEqual(a.jobId,b.jobId);
  assert.equal(a.pdf.type,'application/pdf');
  assert.deepEqual(Buffer.from(await a.pdf.arrayBuffer()),bytes);
});
test('rejects duplicates, unsafe names, invalid data and unknown versions',()=>{
  assert.throws(()=>Cover.parse(bundle(letter,letter)));
  assert.throws(()=>Cover.parse(bundle({...letter,filename:'../letter.pdf'})));
  assert.throws(()=>Cover.parse(bundle({...letter,pdfBase64:'YWFhYWFhYWFh'})));
  assert.throws(()=>Cover.parse({schemaVersion:2,letters:[letter]}));
});
test('public row metadata only reads the availability boolean',()=>{
  const row=M.record({id:'k',company:'Employer',role:'Role',status:'skipped',coverLetterAvailable:true,pdfBase64:letter.pdfBase64,coverLetterUrl:'private'});
  assert.equal(row.coverLetterAvailable,true);
  assert.equal(row.status,'skipped');
  assert.equal(row.pdfBase64,undefined);
  assert.equal(row.coverLetterUrl,undefined);
});
