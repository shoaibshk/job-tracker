const test=require("node:test"),a=require("node:assert/strict"),{overlay}=require("../cloud-sync.js");
const job={id:"example",status:"ready",submitted:false};
const cloud=(status,submitted=false)=>new Map([[job.id,{status,submitted,updated_at:"2026-12-21T00:00:00Z"}]]);
test("cloud Applied moves an existing published item and retains job fields",()=>{
 a.deepEqual(overlay([job],[{...job,title:"PMO"}],cloud("applied",true)),[{...job,title:"PMO",status:"applied",submitted:true}]);
});
test("never hide a confirmed local application behind an older unsubmitted cloud state",()=>{
 const sent={...job,status:"applied",submitted:true};
 a.deepEqual(overlay([job],[sent],cloud("ready")),[sent]);
});
test("never override a later shared update or restore Rejected to Applied",()=>{
 const newer={...job,status:"closed",trackerSyncedAt:"2026-12-22T00:00:00Z"};
 a.deepEqual(overlay([newer],[newer],cloud("ready")),[newer]);
 const rejected={...job,status:"rejected",submitted:true};
 a.deepEqual(overlay([rejected],[rejected],cloud("applied",true)),[rejected]);
});
test("no cloud status for local-only or unmodified rows",()=>{
 a.deepEqual(overlay([],[job],cloud("applied",true)),[job]);
 a.deepEqual(overlay([job],[job],new Map()),[job]);
});
