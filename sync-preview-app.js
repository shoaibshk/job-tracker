"use strict";
const M=TrackerModel,$=s=>document.querySelector(s), tabs=[...document.querySelectorAll("[role=tab]")];
const workspace=$("#workspace"), jobList=$(".jobs .table-wrap");
const key="shoaib-job-tracker-v2:"+location.pathname.replace(/index\.html$/,"");
const remoteJobs="https://raw.githubusercontent.com/shoaibshk/job-tracker/main/jobs.json";
const deployed=["shoaibshk.com","www.shoaibshk.com","shoaibshk.github.io"].includes(location.hostname)&&location.pathname.startsWith("/job-tracker");
let view="active", awaiting=null, checking=false, scanState=null;
let shared=[],over=Object.create(null),editing=null,timer,booted=false,revision="",storageOK=true;
const blank=Object.freeze({company:"",role:"",url:"",contact:"",email:"",resumeUrl:"",status:"queued",track:M.tracks[0],localPdf:false,submitted:false});
const colors={queued:"#b6a3f4",ready:"#724fe1",applied:"#248d7a",interview:"#2783bb",offer:"#5e6abe",rejected:"#ae5872",closed:"#80728e",skipped:"#d2cadf",irrelevant:"#aa734f"};
const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
const A=TrackerAnalytics;
const dashKey=key+":analytics";
const dashFields=["period","track","source","status","group"];
let chartSelection=null,savedChart=null;
try{savedChart=JSON.parse(localStorage.getItem(dashKey)||"null");}catch{}
function dashParams(){return Object.fromEntries(dashFields.map(k=>[k,$("#dash-"+k).value]));}
function chartJobs(label,jobs){
 $("#search").value="";$("#track-filter").value="";
 selectTab("jobs",true);setView("all");
 chartSelection={label,ids:new Set(jobs.map(j=>j.id))};renderTable();workspace.scrollIntoView({block:"start"});
}
function chartDate(date,fields={month:"short",day:"numeric"}){
 return new Intl.DateTimeFormat("en-CA",{...fields,timeZone:"UTC"}).format(new Date(date+"T00:00:00Z"));
}
function chartButton(label,n,fn,classes=""){
 const b=button(label,fn,"chart-btn "+classes);
 b.disabled=n===0;return b;
}
function bars(target,items){
 const max=Math.max(1,...items.map(x=>x.jobs.length));
 $(target).replaceChildren(...items.map(({label,jobs})=>{
   const b=chartButton(label,jobs.length,()=>chartJobs(label,jobs));
   const line=node("i",null,"bar-track"),fill=node("i",null,"bar-fill");
   line.setAttribute("aria-hidden","true");fill.style.width=(jobs.length/max*100)+"%";
   line.append(fill);b.replaceChildren(node("span",label),line,node("strong",jobs.length));return b;
 }));
}
function renderAnalytics(jobs){
 const f=dashParams(),a=A.analyze(jobs,f),t=M.totals(a.scoped);
 $("#dash-scope").textContent=a.scoped.length+" of "+jobs.length+" jobs in this dashboard view"+(a.undated?" · "+a.undated+" without a date added":"");
 const needs=$("#dash-attention");needs.textContent="Needs attention · "+a.attention.length;needs.disabled=!a.attention.length;
 needs.onclick=()=>chartJobs("Needs attention",a.attention);
 bars("#dash-weeks",a.weeks.map(w=>({label:"Week of "+chartDate(w.start),jobs:w.jobs})));
 bars("#dash-ages",a.ages);
 const max=Math.max(1,...a.groups.map(g=>g.list.length));
 $("#dash-groups").replaceChildren(...(a.groups.length?a.groups.map(g=>{
   const el=node("section",null,"group-row");el.append(node("strong",g.label));
   const stack=node("div",null,"group-series");
   for(const [label,list,kind] of [["Tracked",g.list,"tracked"],["Submitted",g.submitted,"sent"],["Interview / offer",g.interview,"interview"]]){
     const b=chartButton(g.label+" · "+label,list.length,()=>chartJobs(g.label+" · "+label,list),"series-btn "+kind);
     b.setAttribute("aria-label",g.label+", "+label+": "+list.length);
     b.style.setProperty("--bar-w",list.length/max*100+"%");
     b.replaceChildren(node("span",String(list.length))); stack.append(b);
   }
   el.append(stack);return el;
 }):[node("p","No jobs match these dashboard filters.","empty")]));
 $("#dash-deadlines").replaceChildren(...a.deadlines.map((w,i)=>{
    const label=i===0?"Today":chartDate(w.date,{weekday:"short"}), d=chartDate(w.date);
    const b=chartButton(label,w.jobs.length,()=>chartJobs("Closes "+d,w.jobs),"day-btn");
    b.setAttribute("aria-label",label+" "+d+": "+w.jobs.length+" closing");
    b.replaceChildren(node("span",label),node("strong",w.jobs.length),node("small",d));return b;
 }));
 const meaningful=Object.entries(t.status).filter(([,n])=>n>0);
 let offset=0;const stops=meaningful.map(([s,n])=>{const end=offset+100*n/(t.total||1),v=colors[s]+" "+offset+"% "+end+"%";offset=end;return v;});
 $("#donut").style.background=stops.length?"conic-gradient("+stops.join(",")+")":"#eeeaf6";
 $("#donut").setAttribute("aria-label",t.total?meaningful.map(([s,n])=>M.states[s]+": "+n).join(", "):"No jobs match these filters");
 $("#donut-total").textContent=t.total;$("#donut-scope").textContent=t.total===jobs.length?"All tracked roles":"Filtered jobs";
 $("#legend").replaceChildren(...meaningful.map(([s,n])=>{
   const b=button(M.states[s],()=>chartJobs(M.states[s]+" jobs",a.scoped.filter(j=>j.status===s)),"");
   const dot=node("i");dot.style.background=colors[s];dot.setAttribute("aria-hidden","true");
   b.replaceChildren(dot,node("span",M.states[s]),node("b",n));return b;
 }));
}
function applyDashboard(settings={}){
 for(const k of dashFields){
   const input=$("#dash-"+k), v=settings[k]??(k==="group"?"track":"");
   input.value=[...input.options].some(o=>o.value===v)?v:(k==="group"?"track":"");
 }
 renderAnalytics(all());
}
function tell(s){$("#toast").textContent=s;clearTimeout(timer);timer=setTimeout(()=>$("#toast").textContent="",4500);}
function getLocal(){try{const d=JSON.parse(localStorage.getItem(key)||"{}");for(const [id,p] of Object.entries(d)){if(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}$/.test(id))over[id]=p;}}catch{storageOK=false;}}
function saveLocal(){try{localStorage.setItem(key,JSON.stringify(over));return true;}catch{storageOK=false;tell("Browser storage is unavailable. Changes may not survive a refresh.");return false;}}
function coverCell(j){
 if(j.coverLetterUrl){
  const a=anchor("Download PDF ↓",j.coverLetterUrl);
  a.download="Shoaib-Shaikh-Cover-Letter-"+j.id+".pdf";
  a.setAttribute("aria-label","Download cover letter PDF for "+j.company+" "+j.role);
  return a;
 }
 const empty=node("span","—","empty");empty.setAttribute("aria-label","Cover letter not available");return empty;
}
let cloud=null;
const syncCheckId="cloud-sync-preview-check";
const syncCheck=M.record({id:syncCheckId,company:"Sync check",role:"Preview only — not a job listing",status:"queued",track:"Other"});
const all=()=>{const local=M.effective(shared,over);return cloud?TrackerCloud.overlay(shared,local,cloud.rows()):local;};
function reconcileStatus(oldRows,newRows){
 const previous=new Map(oldRows.map(j=>[j.id,j]));
 let changed=false;
 for(const j of newRows){
   const prior=previous.get(j.id), local=over[j.id];
   if(!local)continue;
   // An intake or shortlist update must not erase a submission recorded on this device.
   if(local.submitted===true&&!j.submitted)continue;
   const changedSharedStatus=j.trackerSyncedAt&&(!prior||prior.trackerSyncedAt!==j.trackerSyncedAt);
   const feedbackPending=local.status==="irrelevant";
   if(feedbackPending ? (j.status!=="irrelevant"&&!j.submitted) : !changedSharedStatus)continue;
   if(Object.hasOwn(local,"status")||Object.hasOwn(local,"submitted")){
      delete local.status;delete local.submitted;
      if(!Object.keys(local).length)delete over[j.id];
      changed=true;
   }
 }
 if(changed)saveLocal();
}
function persist(job){const delta=M.patch(shared.find(j=>j.id===job.id),job);if(Object.keys(delta).length)over[job.id]=delta;else delete over[job.id];return saveLocal();}
function anchor(name,href){const a=node("a",name);a.href=href;a.target="_blank";a.rel="noopener noreferrer";return a;}
const dateOnly=new Intl.DateTimeFormat("en-CA",{year:"numeric",month:"short",day:"numeric",timeZone:"UTC"});
const dateTime=new Intl.DateTimeFormat("en-CA",{year:"numeric",month:"short",day:"numeric",hour:"numeric",minute:"2-digit",timeZone:"America/Toronto",timeZoneName:"short"});
function formatDate(value){return (value.length===10?dateOnly:dateTime).format(new Date(value));}
const badgeLabels={
  referralStatus:{potential:"Potential referral",requested:"Referral requested",confirmed:"Referral confirmed"},
  documentStatus:{pending:"Documents pending",awaiting_confirmation:"Awaiting confirmation"},
  verificationStatus:{unverified:"Opening unverified"},
  recruiterSignal:{direct_outreach:"Direct recruiter outreach",response_required:"Recruiter response required",interview_requested:"Interview requested"}
};
function badges(j){
  return Object.entries(badgeLabels).flatMap(([k,labels])=>labels[j[k]]?[node("span",labels[j[k]],"job-tag "+k)]:[]);
}
function jobCell(j){
  const wrap=node("div",null,"job-detail"), link=j.applicationUrl||j.url||j.originalUrl;
  wrap.append(link?anchor(j.role+" ↗",link):node("span",j.role));
  const original=j.originalUrl||(j.applicationUrl?j.url:"");
  if(original&&original!==link){const a=anchor("Original posting ↗",original);a.className="original-link";wrap.append(a);}
  const details=[j.location,j.workArrangement,j.pay,j.fit!=null?"Estimated fit: "+j.fit+"%":"",j.requisitionId?"Req. "+j.requisitionId:""].filter(Boolean);
  if(details.length)wrap.append(node("small",details.join(" · "),"job-meta"));
  const dates=[["Posted",j.postedAt],["Reposted",j.repostedAt],["Found",j.discoveredAt],["Closes",j.deadline]].filter(([,v])=>v);
  if(dates.length)wrap.append(node("small",dates.map(([label,v])=>label+" "+formatDate(v)).join(" · "),"job-meta"));
  const tags=badges(j);
  if(tags.length){const line=node("div",null,"job-tags");line.append(...tags);wrap.append(line);}
  return wrap;
}
function shortStatus(){return $("#status-filter").value;}
function selectTab(id,focus=false){
  for(const t of tabs){const on=t.id===id+"-tab";t.setAttribute("aria-selected",String(on));t.tabIndex=on?0:-1;document.getElementById(t.getAttribute("aria-controls")).hidden=!on;if(on&&focus)t.focus();}
  $("#page-scroll").hidden=id!=="jobs";
  if(id==="jobs")renderTable();
  else renderAnalytics(all());
  const pane=$("#"+id+"-panel");pane.classList.remove("reveal");requestAnimationFrame(()=>pane.classList.add("reveal"));
}
function setView(next,updateHash=true){
 view=next;chartSelection=null;
 $("#status-filter").value="";
 $("#feedback-hint").hidden=next!=="irrelevant";
 $("#status-filter").closest("label").hidden=next==="irrelevant";
 jobList.scrollTop=0;
 for(const el of document.querySelectorAll("[data-view]"))el.setAttribute("aria-pressed",String(el.dataset.view===next));
 for(const option of $("#status-filter").options)option.hidden=!!option.value&&(next==="active"?!["queued","ready","remaining"].includes(option.value):next==="applied"?["queued","ready","remaining","skipped","irrelevant"].includes(option.value):false);
 if(updateHash)history.replaceState(null,"","#"+view);
 renderTable();
}
for(const el of document.querySelectorAll("[data-view]"))el.onclick=()=>setView(el.dataset.view);
function jump(status){
 $("#search").value="";$("#track-filter").value="";
 selectTab("jobs",true);
 setView(status==="submitted"||status==="applied"?"applied":M.remaining.has(status)||status==="remaining"?"active":status==="irrelevant"?"irrelevant":"all");
 $("#status-filter").value=["submitted","irrelevant"].includes(status)?"":status;
 renderTable();
 if(status==="ready"||status==="queued")history.replaceState(null,"","#"+status);
 workspace.scrollIntoView({block:"start"});
}
function render(){
  const jobs=all(), t=M.totals(jobs);
  $("#tab-count").textContent=t.total;
  $("#active-count").textContent=jobs.filter(j=>M.inView(j,"active")).length;
  $("#applied-count").textContent=t.applied;
  $("#irrelevant-count").textContent=t.status.irrelevant;
  $("#all-count").textContent=t.total;
  const counts=state=>jobs.filter(j=>j.status===state&&M.inView(j,"active")).length;
  const tiles=[["Ready",counts("ready"),"Open ready jobs","ready"],["Queued",counts("queued"),"Open queued jobs","queued"],["Applied",t.applied,"Open submitted jobs","submitted"]];
  $("#metric-grid").replaceChildren(...tiles.map(([name,n,label,status])=>{const b=node("button",null,"metric metric-"+status);b.type="button";b.setAttribute("aria-label",label+": "+n);b.append(node("b",String(n)),node("strong",name),node("span","→","metric-arrow"));b.onclick=()=>jump(status);return b;}));
  renderFreshness();
  if(!$("#overview-panel").hidden)renderAnalytics(jobs);
  const day=torontoDay(), now=Date.now();
  const ends=j=>j.deadline&&(j.deadline.length===10?j.deadline<day:Date.parse(j.deadline)<now);
  const due=j=>j.verificationStatus==="verified"&&j.deadline?Date.parse(j.deadline):Infinity;
  const recency=j=>Math.max(...[j.postedAt,j.repostedAt].filter(Boolean).map(Date.parse));
  const ready=jobs.filter(j=>M.inView(j,"active")&&M.readyForNext(j)&&!ends(j)&&(j.applicationUrl||j.url||j.originalUrl)).sort((a,b)=>(due(a)-due(b))||(recency(b)-recency(a))||((b.fit??-1)-(a.fit??-1))||a.id.localeCompare(b.id)).slice(0,3);
  $("#ready-list").replaceChildren(...(ready.length?ready.map(j=>{
    const row=node("article",null,"priority-card");
    row.append(node("div",j.company,"priority-company"),node("h3",j.role));
    if(j.pay)row.append(node("p",j.pay,"priority-pay"));
    if(j.verificationStatus==="verified"&&j.deadline)row.append(node("small","Closes "+formatDate(j.deadline),"priority-deadline"));
    const actions=node("div",null,"priority-actions"), job=anchor("View job ↗",j.applicationUrl||j.url||j.originalUrl);
    const resume=j.localPdf?button("Résumé PDF ↓",()=>readPdf(j)):anchor("Résumé PDF ↗",j.resumeUrl);
    job.setAttribute("aria-label","View posting: "+j.company+" "+j.role);
    resume.setAttribute("aria-label","Open résumé PDF: "+j.company+" "+j.role);
    actions.append(job,resume); row.append(actions); return row;
  }):[node("p",revision?"No open jobs with a résumé ready to show.":"Published listings are unavailable.","empty")]));
  if(!$("#jobs-panel").hidden)renderTable();
}
function cell(label,...children){const c=node("td");c.dataset.label=label;c.append(...children);return c;}
function button(s,fn,cls="link-btn"){const b=node("button",s,cls);b.type="button";b.onclick=fn;return b;}
function resumeCell(j){
 if(j.localPdf)return button("Download PDF ↓",()=>readPdf(j));
 if(j.resumeUrl)return anchor("Open PDF ↗",j.resumeUrl);
 return button("Attach résumé",()=>openForm(j));
}
function renderTable(){
 const active=document.activeElement?.dataset?.jobstatus;
 const jobs=all(), scope=jobs.filter(j=>M.inView(j,view)&&(!chartSelection||chartSelection.ids.has(j.id)));
 $("#chart-selection").hidden=!chartSelection;
 $("#chart-selection-text").textContent=chartSelection?"Dashboard: "+chartSelection.label+" ("+scope.length+")":"";
 const rows=scope.filter(j=>M.matches(j,$("#search").value,shortStatus(),$("#track-filter").value)).sort(M.viewSort(view));
 const els=rows.map(j=>{
   const tr=node("tr");tr.dataset.jobid=j.id;
   const company=node("div",null,"company"),cn=node("div");
   cn.append(node("strong",j.company),node("small",j.track));const mon=node("span",j.company.split(/\s+/).slice(0,2).map(s=>s[0]).join("").slice(0,2).toUpperCase(),"monogram");mon.setAttribute("aria-hidden","true");company.append(mon,cn);
   const role=jobCell(j);
   const contact=node("span");
   if(j.contact)contact.append(node("span",j.contact));
   if(j.contact&&j.email)contact.append(node("br"));
   if(j.email){const a=node("a",j.email);a.href="mailto:"+j.email;contact.append(a);}
   if(!j.contact&&!j.email)contact.append(node("span","Not listed","empty"));
   const controls=node("div",null,"row-actions"),sel=node("select");
   sel.dataset.jobstatus=j.id;sel.setAttribute("aria-label","Status for "+j.company+" "+j.role);
   const pub=shared.find(x=>x.id===j.id);
   for(const [s,l] of Object.entries(M.states)){
      if(j.id===syncCheckId&&!["queued","ready"].includes(s))continue;
      if(s==="irrelevant"&&j.status!=="irrelevant"&&(j.submitted||pub?.submitted))continue;
      if(!cloud&&pub?.status==="irrelevant"&&s!=="irrelevant"&&s!==pub.trackerFeedbackPreviousStatus)continue;
      sel.add(new Option(l,s));
   }
   sel.value=j.status;
   sel.disabled=j.id!==syncCheckId;
   sel.onchange=async()=>{
      const next=sel.value;
      if(pub&&cloud){
         sel.value=j.status;
         if(!cloud.owner()){tell("Sign in as the tracker owner to change a published status.");return;}
         if(next===j.status||j.id!==syncCheckId)return;
         sel.disabled=true;
         try{await cloud.save({...j,submitted:j.submitted||pub.submitted},next);tell(j.company+" status synced.");}
         catch(err){tell(err.message);}
         finally{render();}
         return;
      }
      if(pub?.status==="irrelevant"&&next!=="irrelevant"){
         sel.value=j.status;
         if(next===pub.trackerFeedbackPreviousStatus)openSync(pub,"restore-feedback");
         return;
      }
      const ok=persist({...j,...M.change(j,next)});render();
      if(next==="irrelevant"&&pub&&M.canMarkIrrelevant(pub))openSync(pub,"irrelevant");
      else if(ok)tell(next==="irrelevant"?"Moved to Irrelevant on this device.":j.company+" status saved on this device.");
   };
   const edit=button("Edit",()=>openForm(j),"icon-btn");edit.hidden=true;edit.setAttribute("aria-label","Edit "+j.company+" "+j.role);controls.append(sel,edit);
   if(false&&j.status==="irrelevant"&&pub&&M.canMarkIrrelevant(pub)){
      const sync=button(awaiting?.id===j.id?"Sync pending":"Sync feedback",()=>openSync(pub,"irrelevant"),"btn soft small feedback-sync");
      sync.disabled=awaiting?.id===j.id;
      controls.append(sync);
   }
   tr.append(cell("Company",company),cell("Job link",role),cell("Résumé",resumeCell(j)),cell("Cover Letter",coverCell(j)),cell("Hiring contact",contact),cell("Status",controls));return tr;
 });
 if(!els.length){const tr=node("tr"),td=node("td","No jobs match these filters.","empty");td.colSpan=6;tr.append(td);els.push(tr);}
 const scroll=jobList.scrollTop;
 $("#rows").replaceChildren(...els);
 jobList.scrollTop=scroll;
 $("#results-count").textContent="Showing "+rows.length+" of "+scope.length+" jobs in this view";
 if(active)(document.querySelector('[data-jobstatus="'+CSS.escape(active)+'"]')||jobList).focus({preventScroll:true});
}
let dbPromise;
function db(){
 if(!dbPromise)dbPromise=new Promise((ok,no)=>{const req=indexedDB.open("portfolio-job-pdfs:"+key,1);req.onupgradeneeded=()=>req.result.createObjectStore("files");req.onerror=()=>no(req.error);req.onsuccess=()=>ok(req.result);}).catch(e=>{dbPromise=undefined;throw e;});
 return dbPromise;
}
async function pdfOp(mode,op){const d=await db();return new Promise((ok,no)=>{const t=d.transaction("files",mode),q=op(t.objectStore("files"));t.oncomplete=()=>ok(q.result);t.onabort=t.onerror=()=>no(t.error);});}
function download(blob,name){const u=URL.createObjectURL(blob),a=node("a");a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000);}
async function readPdf(j){try{const f=await pdfOp("readonly",x=>x.get(j.id));if(!f)throw Error();download(f,f.name||"Resume.pdf");}catch{tell("Local PDF not found. Attach it again from Edit.");}}
const syncDialog=$("#sync-dialog");
function openSync(job,action) {
 $("#sync-title").textContent=action==="restore-feedback"?"Restore prior shared status":"Sync Irrelevant feedback";
 $("#sync-job").textContent=job.company+" · "+job.role;
 $("#sync-command").value=action+":"+job.id;
 syncDialog.dataset.id=job.id;syncDialog.dataset.action=action;
 syncDialog.showModal();
}
$("#close-sync").onclick=$("#close-feedback").onclick=()=>syncDialog.close();
$("#copy-command").onclick=async()=>{
 const field=$("#sync-command");field.focus();field.select();
 try{await navigator.clipboard.writeText(field.value);tell("Command copied.");}
 catch{tell("Command selected. Copy it before opening GitHub.");}
};
$("#open-workflow").onclick=()=>{
 awaiting={id:syncDialog.dataset.id,action:syncDialog.dataset.action,until:Date.now()+180000};
 syncDialog.close();renderTable();setTimeout(()=>refresh(true),4000);
};
$("#refresh-shared").onclick=()=>{void cloud?.refresh();refresh(false);refreshScan();};
window.addEventListener("focus",()=>{if(booted){refresh(true);refreshScan();}});
document.addEventListener("keydown",e=>{
 if(e.key!=="/"||e.metaKey||e.ctrlKey||e.altKey||e.target.matches("input,select,textarea,[contenteditable]")||document.querySelector("dialog[open]"))return;
 e.preventDefault();goSearch();
});
const dialog=$("#job-dialog"),form=$("#job-form"),field=n=>form.elements.namedItem(n);
function openForm(j){
 tell("Real listings cannot be edited in the sync preview."); return;
 editing=j?.id??null;form.reset();$("#form-error").textContent="";$("#dialog-title").textContent=j?"Edit job":"Add a job";
 $("#delete-job").hidden=!j;$("#clear-file-wrap").hidden=!j?.localPdf;
 $("#file-hint").textContent=j?.localPdf?"A local PDF is attached. Select a file to replace it.":"PDF up to 10 MB. Files are never uploaded.";
 const pub=j&&shared.find(x=>x.id===j.id);
 field("status").disabled=!!(pub&&cloud);
 for(const option of field("status").options)option.disabled=(option.value==="irrelevant"&&!!(j?.submitted||pub?.submitted))||(pub?.status==="irrelevant"&&option.value!=="irrelevant");
 const v=j??blank;for(const k of ["company","role","url","track","status","contact","email","resumeUrl"])field(k).value=v[k]||"";
 dialog.showModal();field("company").focus();
}
for(const b of document.querySelectorAll("[data-add]"))b.onclick=()=>openForm();
for(const b of document.querySelectorAll("[data-close]"))b.onclick=()=>dialog.close();
form.onsubmit=async e=>{
 e.preventDefault();const save=form.querySelector('[type="submit"]');save.disabled=true;$("#form-error").textContent="";
 try{
  const old=all().find(j=>j.id===editing)??blank;
  const id=editing??"local-"+(crypto.randomUUID?.()??(Date.now()+"-"+Math.random().toString(16).slice(2)));
  const data=Object.fromEntries(["company","role","url","track","contact","email","resumeUrl"].map(k=>[k,field(k).value]));
  if((data.url&&!M.url(data.url))||(data.resumeUrl&&!M.url(data.resumeUrl,true)))throw Error("Use an https:// or http:// link.");
  let localPdf=old.localPdf, file=field("resumeFile").files[0];
  if(file){
    if(file.size>10*1024*1024||!file.name.toLowerCase().endsWith(".pdf")||!(await file.slice(0,5).text()).startsWith("%PDF-"))throw Error("Choose a valid PDF up to 10 MB.");
    await pdfOp("readwrite",x=>x.put(file,id));localPdf=true;
  }else if(field("clearFile").checked){await pdfOp("readwrite",x=>x.delete(id));localPdf=false;}
  const job=M.record({...old,...data,...(field("status").disabled?{status:old.status,submitted:old.submitted}:M.change(old,field("status").value)),id,localPdf});
  if(!job)throw Error("Enter a company and a role title.");
  const pub=shared.find(j=>j.id===id);
  const ok=persist(pub&&cloud?{...job,status:over[id]?.status??pub.status,submitted:over[id]?.submitted??pub.submitted}:job);dialog.close();selectTab("jobs");setView("all");$("#search").value="";$("#status-filter").value="";$("#track-filter").value="";render();$("#workspace").scrollIntoView({block:"start"});if(job.status==="irrelevant"&&pub&&M.canMarkIrrelevant(pub))openSync(pub,"irrelevant");else if(ok)tell("Job saved on this device.");
 }catch(err){$("#form-error").textContent=err.message||"Could not save. Please try again.";}
 finally{save.disabled=false;}
};
$("#delete-job").onclick=async()=>{
 if(!editing||!confirm("Remove this job from this browser?"))return;
 try{if(all().find(j=>j.id===editing)?.localPdf)await pdfOp("readwrite",x=>x.delete(editing));}catch{tell("Unable to remove the local PDF.");return;}
 if(shared.some(j=>j.id===editing))over[editing]=null;else delete over[editing];
 const ok=saveLocal();dialog.close();render();if(ok)tell("Job removed from this browser.");
};
$("#reset").onclick=async()=>{
 if(!confirm("Clear all local edits and PDFs from this browser? Published listings will remain."))return;
 try{if(all().some(j=>j.localPdf))await pdfOp("readwrite",x=>x.clear());}catch{tell("Unable to clear local PDFs.");return;}
 over=Object.create(null);const ok=saveLocal();render();if(ok)tell("Local edits cleared.");
};
$("#export").onclick=()=>download(new Blob([JSON.stringify({schemaVersion:1,updatedAt:new Date().toISOString(),jobs:all().map(({localPdf,...j})=>j)},null,2)],{type:"application/json"}),"job-tracker-backup.json");
$("#import").onclick=()=>$("#import-file").click();
$("#import-file").onchange=async e=>{
 const file=e.target.files[0];if(!file)return;
 try{if(file.size>2*1024*1024)throw Error("Choose a JSON file under 2 MB.");const d=M.dataset(JSON.parse(await file.text())),prev=new Map(all().map(j=>[j.id,j]));for(const j of d.jobs){const old=prev.get(j.id);const kept=Object.fromEntries(M.metadataKeys.filter(k=>old?.[k]!==undefined).map(k=>[k,old[k]]));persist({...kept,...j,localPdf:old?.localPdf===true});}render();if(storageOK)tell("Imported "+d.jobs.length+" jobs. PDF files are not included in a JSON backup.");}
 catch(err){tell(err.message||"Could not import that file.");}finally{e.target.value="";}
};
for(const [s,l] of Object.entries(M.states)){$("#status-filter").add(new Option(l,s));field("status").add(new Option(l,s));}
$("#status-filter").add(new Option("Confirmed submissions","submitted"));
for(const t of M.tracks){$("#track-filter").add(new Option(t,t));field("track").add(new Option(t,t));}
for(const s of ["#search","#status-filter","#track-filter"])$(s).addEventListener(s==="#search"?"input":"change",()=>{jobList.scrollTop=0;renderTable();});
for(const t of tabs){t.onclick=()=>selectTab(t.id.split("-")[0]);t.onkeydown=e=>{const k=e.key;if(!["ArrowLeft","ArrowRight","Home","End"].includes(k))return;e.preventDefault();const next=k==="Home"?0:k==="End"?tabs.length-1:(tabs.indexOf(t)+(k==="ArrowLeft"?-1:1)+tabs.length)%tabs.length;selectTab(tabs[next].id.split("-")[0],true);};}
for(const t of M.tracks)$("#dash-track").add(new Option(t,t));
for(const [st,label] of Object.entries(M.states))$("#dash-status").add(new Option(label,st));
for(const k of dashFields)$("#dash-"+k).onchange=()=>{$("#dash-view").value="";renderAnalytics(all());};
$("#dash-saved-option").hidden=!savedChart;
$("#dash-view").onchange=e=>{
 const presets={print:{track:"Print & production"},recent:{period:"7"},saved:savedChart};
 if(e.target.value)applyDashboard(presets[e.target.value]||{});
};
$("#dash-save").onclick=()=>{
 try{savedChart=dashParams();localStorage.setItem(dashKey,JSON.stringify(savedChart));$("#dash-saved-option").hidden=false;$("#dash-view").value="saved";tell("Dashboard filters saved on this device.");}
 catch{tell("Could not save dashboard filters on this device.");}
};
$("#dash-reset").onclick=()=>{$("#dash-view").value="";applyDashboard();};
$("#clear-chart-selection").onclick=()=>{chartSelection=null;renderTable();};
const dayParts=new Intl.DateTimeFormat("en-CA",{year:"numeric",month:"2-digit",day:"2-digit",timeZone:"America/Toronto"});
function torontoDay(){const p=Object.fromEntries(dayParts.formatToParts(new Date()).map(x=>[x.type,x.value]));return p.year+"-"+p.month+"-"+p.day;}
function renderFreshness(){
 const scan=$("#last-scan"), updated=$("#last-tracker-update");
 updated.textContent=revision&&Number.isFinite(Date.parse(revision))?formatDate(revision):"Unavailable";
 if(!scanState)return;
 if(!scanState.completedAt){scan.textContent="No scan recorded";return;}
 const summary=scanState.coverage==="partial"?"Partial search":scanState.newMatches===0?"No new matches":scanState.newMatches+" new "+(scanState.newMatches===1?"match":"matches");
 scan.textContent=formatDate(scanState.completedAt)+" · "+summary;
 if(Date.now()-Date.parse(scanState.completedAt)>14*60*60*1000)scan.textContent+=" · No recent scan logged";
}
async function refreshScan(){
 const sources=deployed?[remoteJobs.replace(/jobs\.json$/,"scan-status.json")+"?refresh="+Math.floor(Date.now()/10000),"./scan-status.json"]:["./scan-status.json"];
 for(const url of sources){
   try{
     const res=await fetch(url,{cache:"no-store",signal:AbortSignal.timeout(4500)});
     if(!res.ok)continue;
     const d=await res.json(), when=typeof d?.completedAt==="string"?Date.parse(d.completedAt):NaN;
     if(d?.schemaVersion!==1||!Number.isFinite(when)||when>Date.now()+300000||!Number.isInteger(d.newMatches)||d.newMatches<0||!["completed","partial"].includes(d.coverage))continue;
     if(!scanState?.completedAt||when>=Date.parse(scanState.completedAt))scanState=d;
     renderFreshness();return;
   }catch{}
 }
 if(!scanState)scanState={};renderFreshness();
}
function goSearch(){
 $("#search").value="";$("#track-filter").value="";
 selectTab("jobs");setView("active",false);history.replaceState(null,"","#search-jobs");
 workspace.scrollIntoView({block:"start"});$("#search").focus({preventScroll:true});
}
$("#open-ready").onclick=e=>{e.preventDefault();jump("ready");};
$("#open-search").onclick=e=>{e.preventDefault();goSearch();};
async function getPublished(){
 const sources=deployed?[remoteJobs,"./jobs.json"]:["./jobs.json"];
 for(const url of sources){
   try{
     const target=url===remoteJobs?url+"?refresh="+Math.floor(Date.now()/10000):url;
     const response=await fetch(target,{cache:"no-store",signal:AbortSignal.timeout(5500)});
     if(response.ok)return {data:M.dataset(await response.json()),latest:url===remoteJobs||!deployed};
   }catch{}
 }
 throw Error("Couldn’t load published listings.");
}
async function refresh(quiet){
 if(checking)return;
 checking=true;$("#refresh-shared").disabled=true;
 try{
   const {data,latest}=await getPublished();
   // Do not overwrite a fresher in-memory snapshot with a cached Pages deployment.
   if(!latest&&shared.length&&revision>=data.updatedAt){if(!quiet)tell("Live GitHub sync is temporarily unavailable.");return;}
   reconcileStatus(shared,data.jobs);
   shared=[syncCheck,...data.jobs.map(j=>({...j,localPdf:false}))];revision=data.updatedAt;
   $("#sync-badge").textContent=latest?"Listings updated "+(revision.slice(0,10)||"recently"):"Showing last published copy";
   if(latest&&awaiting&&shared.some(j=>j.id===awaiting.id&&(awaiting.action==="irrelevant"?j.status==="irrelevant":j.status!=="irrelevant"))){
      tell(awaiting.action==="irrelevant"?"Feedback synced. Squeegy can now read it.":"Prior status restored across devices.");
      awaiting=null;
   }else if(!quiet)tell(latest?"Checked GitHub for shared updates.":"Live GitHub sync is temporarily unavailable.");
   render();
 }catch{if(!shared.length)$("#sync-badge").textContent="Published listings unavailable";if(!quiet)tell("Live GitHub sync is temporarily unavailable.");}
 finally{
   checking=false;$("#refresh-shared").disabled=false;
   if(awaiting&&Date.now()>=awaiting.until){awaiting=null;render();tell("No shared change seen yet. Check the GitHub workflow result.");}
   else if(awaiting&&quiet){clearTimeout(refresh.timer);refresh.timer=setTimeout(()=>refresh(true),8500);}
 }
}
async function boot(){
 for(const el of document.querySelectorAll("[data-add], #import, #reset"))el.hidden=true;
 getLocal();
 cloud=globalThis.TrackerCloud?.start(globalThis.supabase,$("#cloud-sync"),render);
 const target=location.hash.slice(1);
 if(target==="overview")selectTab("overview");
 else if(["ready","queued"].includes(target))jump(target);
 else if(target==="search-jobs")goSearch();
 else{selectTab("jobs");setView(["active","applied","irrelevant","all"].includes(target)?target:"active",false);}
 if(["active","applied","irrelevant","all","overview"].includes(target))$("#workspace").scrollIntoView({block:"start"});
 refreshScan();
 await refresh(true);booted=true;render();
 if("IntersectionObserver" in window){const o=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add("reveal");o.unobserve(e.target);}}));for(const d of [$("#workspace"),$("#about")])o.observe(d);}
}
boot();
