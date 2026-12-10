((root) => {
  "use strict";
  const states = {queued:"Queued",ready:"Ready",applied:"Applied",interview:"Interview",offer:"Offer",rejected:"Rejected",closed:"Closed",skipped:"Skipped"};
  const tracks = ["Tech delivery / PMO","Print & production","AI adoption", "Other"];
  const progress = new Set(["applied","interview","offer","rejected"]);
  const remaining = new Set(["queued","ready"]);
  const plain = v => v && typeof v==="object" && !Array.isArray(v);
  function url(value, asset=false){
    const v=String(value??"").trim();
    if(!v)return "";
    if(asset && /^resumes\/[a-zA-Z0-9][a-zA-Z0-9._-]*\.pdf$/.test(v))return v;
    try {const u=new URL(v);return ["https:","http:"].includes(u.protocol)&&!u.username&&!u.password?u.href:"";}catch{return "";}
  }
  const str=(x,n)=>typeof x==="string"?x.trim().slice(0,n):"";
  function record(v){
    if(!plain(v))return null;
    const id=str(v.id,100), company=str(v.company,100), role=str(v.role,150);
    if(!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}$/.test(id)||!company||!role)return null;
    const status=Object.hasOwn(states,v.status)?v.status:"queued";
    const email=str(v.email,160);
    return {id,company,role,url:url(v.url),resumeUrl:url(v.resumeUrl,true),contact:str(v.contact,100),email:/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)?email:"",track:tracks.includes(v.track)?v.track:"Other",status,submitted:v.submitted===true||progress.has(status),localPdf:v.localPdf===true};
  }
  function dataset(v){
    if(!plain(v)||v.schemaVersion!==1||!Array.isArray(v.jobs)||v.jobs.length>2000)throw Error("Choose a version 1 tracker JSON file with up to 2,000 jobs.");
    const ids=new Set();
    const jobs=v.jobs.map(x=>{const r=record(x);if(!r||ids.has(r.id))throw Error("Every job needs a unique ID, company and title.");ids.add(r.id);return r;});
    return {updatedAt:str(v.updatedAt,40),jobs};
  }
  function effective(shared,overrides){
    const merged=new Map(shared.map(j=>[j.id,j]));
    for(const [id,p] of Object.entries(overrides??{})){
      if(p===null)merged.delete(id);
      else if(plain(p)){const j=record({...merged.get(id),...p,id});if(j)merged.set(id,j);}
    }
    return [...merged.values()];
  }
  function totals(jobs){return {total:jobs.length,applied:jobs.filter(j=>j.submitted).length,remaining:jobs.filter(j=>remaining.has(j.status)).length,status:Object.fromEntries(Object.keys(states).map(s=>[s,jobs.filter(j=>j.status===s).length]))};}
  function matches(j,q,status,track){
    return (!track||j.track===track)&&(!status||(status==="remaining"?remaining.has(j.status):status==="submitted"?j.submitted:j.status===status))&&
    (!q||[j.company,j.role,j.track,j.contact].join(" ").toLowerCase().includes(q.trim().toLowerCase()));
  }
  function change(prev,status){return {status,submitted:progress.has(status)||(!remaining.has(status)&&prev.submitted===true)};}
  function patch(shared,job){
    if(!shared)return {...job};
    return Object.fromEntries(Object.entries(job).filter(([k,v])=>k!=="id"&&shared[k]!==v));
  }
  const api={states,tracks,remaining,url,record,dataset,effective,totals,matches,change,patch};
  if(typeof module!=="undefined") module.exports=api;else root.TrackerModel=api;
})(globalThis);
