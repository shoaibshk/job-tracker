const test=require('node:test'), assert=require('node:assert/strict'), A=require('../analytics.js');
const now=new Date('2026-12-21T04:30:00Z'); // Dec 20 in Toronto
const fixture=[
 {id:"late",track:"Print & production",status:"ready",resumeUrl:"resume.pdf",originalUrl:"https://ca.indeed.com/viewjob",url:"https://employer.example",discoveredAt:"2026-12-18",deadline:"2026-12-20"},
 {id:"past",track:"Print & production",status:"ready",url:"https://employer.example",discoveredAt:"2026-12-01",deadline:"2026-12-20T20:30:00-05:00"},
 {id:"applied",track:"Tech delivery / PMO",status:"interview",submitted:true,url:"https://linkedin.com/jobs/view",discoveredAt:"2026-12-20T03:00:00Z",deadline:"2026-12-21"},
 {id:"unknown",track:"Tech delivery / PMO",status:"ready",deadline:"2026-12-21",verificationStatus:"unverified"},
 {id:"waiting",track:"AI adoption",status:"queued",documentStatus:"awaiting_confirmation",legacy:"irrelevant",deadline:"2026-12-22"}
];
const ids=x=>x.map(j=>j.id);
test('ISO day stamps stay calendar dates; instants use Toronto time',()=>{
 assert.equal(A.day(now),"2026-12-20");
 assert.equal(A.day("2026-12-21"),"2026-12-21");
 assert.equal(A.day("2026-02-30"),"");
 assert.equal(A.day("2026-12-20T03:00:00Z"),"2026-12-19");
});
test('source matches original board without relying on a substring of an unrelated domain',()=>{
 assert.equal(A.source(fixture[0]),"Indeed");
 assert.equal(A.source({url:"https://notlinkedin.com"}),"Employer / other");
 assert.equal(A.source({url:"https://ca.linkedin.com/jobs"}),"LinkedIn");
 assert.equal(A.source({}),"Unknown");
});
test('scoping composes and published records remain byte-for-byte unchanged in memory',()=>{
 const before=JSON.stringify(fixture);
 const a=A.analyze(fixture,{track:"Print & production",source:"Indeed",period:"7",status:"ready"},now);
 assert.deepEqual(ids(a.scoped),["late"]);assert.deepEqual(ids(a.weeks.at(-1).jobs),["late"]);
 assert.equal(JSON.stringify(fixture),before);
});
test('deadlines omit expired, unverified and submitted rows; no fabricated dates',()=>{
 const a=A.analyze(fixture,{},now);
 assert.deepEqual(ids(a.deadlines[0].jobs),["late"]);
 assert.deepEqual(ids(a.deadlines[1].jobs),[]);
 assert.deepEqual(ids(a.deadlines[2].jobs),["waiting"]);
 assert.deepEqual(ids(a.ages[4].jobs),["unknown"]);
 assert(!ids(a.attention).includes("applied"));
 assert.equal(a.undated,2);
});
test('comparison is grouped by real statuses, not reconstructed history',()=>{
 const a=A.analyze(fixture,{group:"source"},now),l=a.groups.find(x=>x.label==="LinkedIn");
 assert.deepEqual(ids(l.submitted),["applied"]);assert.deepEqual(ids(l.interview),["applied"]);
});
