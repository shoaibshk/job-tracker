((root)=>{
"use strict";
const DAY=86400000, parts=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Toronto",year:"numeric",month:"2-digit",day:"2-digit"});
function day(v){
 if(typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)){
   const d=new Date(v+"T00:00:00Z");return Number.isFinite(+d)&&d.toISOString().slice(0,10)===v?v:"";
 }
 if(!v)return "";
 const d=new Date(v);if(!Number.isFinite(+d))return "";
 const p=Object.fromEntries(parts.formatToParts(d).map(x=>[x.type,x.value]));return p.year+"-"+p.month+"-"+p.day;
}
const dnum=d=>Date.parse(d+"T00:00:00Z");
const offset=(d,n)=>new Date(dnum(d)+n*DAY).toISOString().slice(0,10);
const diff=(a,b)=>Math.round((dnum(a)-dnum(b))/DAY);
function source(j){
 for(const link of [j.originalUrl,j.url,j.applicationUrl]){
   if(!link)continue;
   try{
     const h=new URL(link).hostname.toLowerCase();
     if(h==="linkedin.com"||h.endsWith(".linkedin.com"))return "LinkedIn";
     if(["indeed.com","indeed.ca"].some(d=>h===d||h.endsWith("."+d)))return "Indeed";
   }catch{}
 }
 return j.url||j.applicationUrl||j.originalUrl?"Employer / other":"Unknown";
}
const active=j=>!j.submitted&&(j.status==="ready"||j.status==="queued");
const visibleDeadline=(j,today,now)=>active(j)&&j.verificationStatus!=="unverified"&&day(j.deadline)>=today&&(j.deadline.length===10||Date.parse(j.deadline)>=+now);
function analyze(jobs,filters={},now=new Date()){
 const today=day(now), cutoff=filters.period?offset(today,1-Number(filters.period)):"";
 const scoped=jobs.filter(j=>{
  const d=day(j.discoveredAt);
  return (!cutoff||d&&d>=cutoff&&d<=today)&&(!filters.track||j.track===filters.track)&&(!filters.source||source(j)===filters.source)&&(!filters.status||(filters.status==="submitted"?j.submitted:j.status===filters.status));
 });
 const latestMonday=offset(today,-((new Date(dnum(today)).getUTCDay()+6)%7));
 const weeks=Array.from({length:8},(_,i)=>{
  const start=offset(latestMonday,(i-7)*7),end=offset(start,6);
  return {start,end,jobs:scoped.filter(j=>{const d=day(j.discoveredAt);return d>=start&&d<=end&&d<=today;})};
 });
 const grouped=new Map;
 for(const j of scoped){
  const k=filters.group==="source"?source(j):j.track||"Other";
  if(!grouped.has(k))grouped.set(k,[]);
  grouped.get(k).push(j);
 }
 const groups=[...grouped].map(([label,list])=>{const submitted=list.filter(j=>j.submitted);return {label,list,submitted,interview:submitted.filter(j=>["interview","offer"].includes(j.status))};}).sort((a,b)=>b.list.length-a.list.length||a.label.localeCompare(b.label));
 const due=scoped.filter(j=>visibleDeadline(j,today,now));
 const deadlines=Array.from({length:7},(_,i)=>{const date=offset(today,i);return {date,jobs:due.filter(j=>day(j.deadline)===date)};});
 const ready=scoped.filter(j=>active(j)&&j.status==="ready");
 const ages=[{label:"0–3 days",min:0,max:3},{label:"4–7 days",min:4,max:7},{label:"8–14 days",min:8,max:14},{label:"15+ days",min:15,max:Infinity},{label:"Date unknown"}].map(a=>({...a,jobs:ready.filter(j=>{const d=day(j.discoveredAt),n=d?diff(today,d):NaN;return a.min==null?(!Number.isFinite(n)||n<0):n>=a.min&&n<=a.max;})}));
 const attention=scoped.filter(j=>active(j)&&(j.documentStatus==="pending"||j.documentStatus==="awaiting_confirmation"||!j.resumeUrl&&!j.localPdf||j.verificationStatus==="unverified"||visibleDeadline(j,today,now)&&diff(day(j.deadline),today)<=2));
 return {scoped,weeks,groups,deadlines,ages,attention,undated:scoped.filter(j=>!day(j.discoveredAt)).length};
}
const api={analyze,source,day}; if(typeof module!=="undefined")module.exports=api;else root.TrackerAnalytics=api;
})(globalThis);
