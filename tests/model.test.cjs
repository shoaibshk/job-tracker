const {test}=require("node:test");
const a=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const M=require("../model.js");
const raw=require("../jobs.json");
const data=M.dataset(raw);
test("real listings, one confirmed submission and distinct active queue",()=>{
 const t=M.totals(data.jobs);
 a.equal(t.total,data.jobs.length);a.ok(t.applied>=2);a.equal(t.remaining,t.status.queued+t.status.ready);
 a.ok(t.status.closed>=1);a.ok(t.status.ready>=6);
 a.ok(data.jobs.some(x=>x.submitted&&x.company==="WeVend"));
});
test("required fields, duplicate IDs and unsafe URL schemes",()=>{
 a.throws(()=>M.dataset({schemaVersion:1,jobs:[raw.jobs[0],raw.jobs[0]]}));
 a.throws(()=>M.dataset({schemaVersion:1,jobs:[{id:"1",company:"Example"}]}));
 for(const s of ["javascript:alert(1)","data:text/html,<b>x","//example.org","resumes/../x.pdf","https://token@example.org"])a.equal(M.url(s,true),"");
});
test("local status changes preserve new published details and records",()=>{
 const job=data.jobs[0], p=M.patch(job,{...job,...M.change(job,"applied")});
 const newer={...job,resumeUrl:"resumes/revised.pdf"};
 const jobs=M.effective([newer,...data.jobs.slice(1),{...job,id:"new-role"}],{[job.id]:p});
 a.equal(jobs[0].status,"applied");a.equal(jobs[0].resumeUrl,"resumes/revised.pdf");a.equal(jobs.length,data.jobs.length+1);
 a.equal(M.change(jobs[0],"closed").submitted,true);a.equal(M.change(jobs[0],"queued").submitted,false);
});
test("filters compose; published résumé links resolve to one PDF each",()=>{
 const example=M.record({id:"filter-test",company:"Example Tech",role:"Coordinator",status:"queued",track:"Tech delivery / PMO"});
 a.equal(M.matches(example,"example","remaining","Tech delivery / PMO"),true);
 a.equal(M.matches(example,"example","applied","Tech delivery / PMO"),false);
 a.equal(M.matches(example,"example","remaining","Print & production"),false);
 for(const j of data.jobs.filter(x=>x.resumeUrl)){
  const b=fs.readFileSync(path.join(__dirname,"..",j.resumeUrl));
  a.equal(b.subarray(0,5).toString(),"%PDF-");
 }
});

test("Irrelevant feedback remains a separate, non-active view",()=>{
 const ready=M.record({id:"feedback-test",company:"Example",role:"Sales-heavy",status:"ready"});
 const feedback=M.record({...ready,...M.change(ready,"irrelevant")});
 a.equal(feedback.status,"irrelevant");
 a.equal(feedback.submitted,false);
 a.equal(M.inView(feedback,"active"),false);
 a.equal(M.inView(feedback,"applied"),false);
 a.equal(M.inView(feedback,"irrelevant"),true);
 a.equal(M.inView(feedback,"all"),true);
 a.equal(M.matches(feedback,"example","irrelevant",""),true);
 a.equal(M.readyForNext(feedback),false);
 a.equal(M.totals([feedback]).remaining,0);
 a.equal(M.canMarkIrrelevant(ready),true);
 a.equal(M.canMarkIrrelevant({...ready,submitted:true}),false);
 a.equal(M.record({...feedback,trackerFeedbackPreviousStatus:"ready"}).trackerFeedbackPreviousStatus,"ready");
});
