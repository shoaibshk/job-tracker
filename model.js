((root) => {
  "use strict";
  const states = {queued:"Queued",ready:"Ready",applied:"Applied",interview:"Interview",offer:"Offer",rejected:"Rejected",closed:"Closed",skipped:"Skipped",irrelevant:"Irrelevant"};
  const tracks = ["Tech delivery / PMO","Print & production","AI adoption", "Other"];
  const progress = new Set(["applied","interview","offer","rejected"]);
  const remaining = new Set(["queued","ready"]);
  const feedbackStatuses = new Set(["queued","ready","skipped","closed"]);
  const canMarkIrrelevant=j=>!j.submitted&&feedbackStatuses.has(j.status);
  const plain = v => v && typeof v==="object" && !Array.isArray(v);
  function url(value, asset=false){
    const v=String(value??"").trim();
    if(!v)return "";
    if(asset && /^resumes\/[a-zA-Z0-9][a-zA-Z0-9._-]*\.pdf$/.test(v))return v;
    try {const u=new URL(v);return ["https:","http:"].includes(u.protocol)&&!u.username&&!u.password?u.href:"";}catch{return "";}
  }
  const str=(x,n)=>typeof x==="string"?x.trim().slice(0,n):"";
  const metadataKeys=["trackerSyncPreviousStatus","trackerFeedbackPreviousStatus","trackerSyncedAt","postedAt","repostedAt","discoveredAt","deadline","location","pay","workArrangement","fit","requisitionId","referralStatus","recruiterSignal","verificationStatus","documentStatus","applicationUrl","originalUrl","coverLetterUrl"];
  const allowed=(value,list)=>list.includes(value)?value:"";
  function date(value){
    if(typeof value!=="string")return "";
    const t=value.trim(), calendar=t.slice(0,10);
    if(!/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2}))?$/.test(t))return "";
    const d=new Date(calendar+"T00:00:00Z");
    return Number.isFinite(+d)&&d.toISOString().slice(0,10)===calendar&&Number.isFinite(Date.parse(t))?t:"";
  }
  function metadata(v){
    const m={};
    if (remaining.has(v.trackerSyncPreviousStatus)) m.trackerSyncPreviousStatus=v.trackerSyncPreviousStatus;
    if (feedbackStatuses.has(v.trackerFeedbackPreviousStatus)) m.trackerFeedbackPreviousStatus=v.trackerFeedbackPreviousStatus;
    if(typeof v.coverLetterUrl==="string"&&typeof v.id==="string"&&v.coverLetterUrl==="cover-letters/"+v.id+".pdf"&&/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}$/.test(v.id))m.coverLetterUrl=v.coverLetterUrl;
    for(const k of ["postedAt","repostedAt","discoveredAt","deadline","trackerSyncedAt"]){const d=date(v[k]);if(d)m[k]=d;}
    for(const [k,n] of [["location",120],["pay",180],["workArrangement",150],["requisitionId",100]]){const x=str(v[k],n);if(x)m[k]=x;}
    if(Number.isFinite(v.fit)&&v.fit>=0&&v.fit<=100)m.fit=v.fit;
    for(const [k,values] of [
      ["referralStatus",["potential","requested","confirmed"]],
      ["recruiterSignal",["direct_outreach","response_required","interview_requested"]],
      ["verificationStatus",["verified","unverified"]],
      ["documentStatus",["pending","awaiting_confirmation"]]
    ]){const x=allowed(v[k],values);if(x)m[k]=x;}
    for(const k of ["applicationUrl","originalUrl"]){const x=url(v[k]);if(x)m[k]=x;}
    return m;
  }
  const dateValue=(d,absent)=>date(d)?Date.parse(d):absent;
  const publication=j=>Math.max(dateValue(j.postedAt,-Infinity),dateValue(j.repostedAt,-Infinity));
  function freshness(a,b){
    const aTime=publication(a), bTime=publication(b);
    if(aTime===-Infinity&&bTime===-Infinity)return 0;
    const newer=bTime-aTime;
    if(newer)return newer;
    const fit=(b.fit??-1)-(a.fit??-1);
    return fit||dateValue(a.deadline,Infinity)-dateValue(b.deadline,Infinity)||0;
  }
  const readyForNext=j=>j.status==="ready"&&(j.resumeUrl||j.localPdf)&&!j.documentStatus&&j.verificationStatus!=="unverified";
  function record(v){
    if(!plain(v))return null;
    const id=str(v.id,100), company=str(v.company,100), role=str(v.role,150);
    if(!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}$/.test(id)||!company||!role)return null;
    const status=Object.hasOwn(states,v.status)?v.status:"queued";
    const email=str(v.email,160);
    return {id,company,role,url:url(v.url),resumeUrl:url(v.resumeUrl,true),contact:str(v.contact,100),email:/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)?email:"",track:tracks.includes(v.track)?v.track:"Other",status,submitted:v.submitted===true||progress.has(status),localPdf:v.localPdf===true,...metadata(v)};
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
    (!q||[j.company,j.role,j.track,j.contact,j.location,j.requisitionId].join(" ").toLowerCase().includes(q.trim().toLowerCase()));
  }
  function change(prev,status){return {status,submitted:progress.has(status)||(!remaining.has(status)&&prev.submitted===true)};}
  function patch(shared,job){
    if(!shared)return {...job};
    return Object.fromEntries(Object.entries(job).filter(([k,v])=>k!=="id"&&shared[k]!==v));
  }
  const inView=(j,view)=>view==="active"?remaining.has(j.status)&&!j.submitted:view==="applied"?j.submitted:view==="irrelevant"?j.status==="irrelevant":true;
  // Put the most recently discovered vacancies first. Ready-only remains a separate filter.
  const discoveryTime=j=>dateValue(j.discoveredAt,publication(j));
  const viewSort=(view)=>(a,b)=>((view==="active"||view==="all")?(discoveryTime(b)-discoveryTime(a)||0):0)||freshness(a,b)||(view==="active"?(Number(b.status==="ready")-Number(a.status==="ready")):0);
  const api={inView,viewSort,states,tracks,remaining,canMarkIrrelevant,url,record,dataset,effective,totals,matches,change,patch,freshness,readyForNext,metadataKeys};
  if(typeof module!=="undefined") module.exports=api;else root.TrackerModel=api;
})(globalThis);
