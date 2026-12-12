"use strict";
const M=TrackerModel,$=s=>document.querySelector(s), tabs=[...document.querySelectorAll("[role=tab]")];
const key="shoaib-job-tracker-v2:"+location.pathname.replace(/index\.html$/,"");
let shared=[],over=Object.create(null),editing=null,timer,booted=false,revision="",storageOK=true;
const blank=Object.freeze({company:"",role:"",url:"",contact:"",email:"",resumeUrl:"",status:"queued",track:M.tracks[0],localPdf:false,submitted:false});
const colors={queued:"#b6a3f4",ready:"#724fe1",applied:"#248d7a",interview:"#2783bb",offer:"#5e6abe",rejected:"#ae5872",closed:"#80728e",skipped:"#d2cadf"};
const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
function tell(s){$("#toast").textContent=s;clearTimeout(timer);timer=setTimeout(()=>$("#toast").textContent="",4500);}
function getLocal(){try{const d=JSON.parse(localStorage.getItem(key)||"{}");for(const [id,p] of Object.entries(d)){if(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}$/.test(id))over[id]=p;}}catch{storageOK=false;}}
function saveLocal(){try{localStorage.setItem(key,JSON.stringify(over));return true;}catch{storageOK=false;tell("Browser storage is unavailable. Changes may not survive a refresh.");return false;}}
const coverStore=TrackerCoverLetters.open("portfolio-job-cover-letters:"+key);
let coverIds=new Set();
const coverStatus=$("#cover-letter-status"),coverInput=$("#cover-letter-file");
const setCoverStatus=s=>{coverStatus.textContent=s;};
function paintCoverState(){
 const n=coverIds.size;
 $("#clear-cover-letters").hidden=!n;
 setCoverStatus(n?(n===1?"1 cover letter saved in this browser.":n+" cover letters saved in this browser."):"No cover letters imported on this browser.");
 if(booted&&!$("#jobs-panel").hidden)renderTable();
}
async function checkCoverState(){
 try{coverIds=new Set(await coverStore.ids());paintCoverState();}
 catch{setCoverStatus("Local cover-letter storage is unavailable in this browser.");}
}
function openCoverImport(){coverInput.click();}
$("#import-cover-letters").onclick=openCoverImport;
coverInput.onchange=async()=>{
 const f=coverInput.files[0];if(!f)return;
 const importButton=$("#import-cover-letters"),clearButton=$("#clear-cover-letters");
 importButton.disabled=clearButton.disabled=true;
 try{
  if(f.size>TrackerCoverLetters.MAX_BUNDLE)throw Error("Choose a cover-letter bundle no larger than 30 MB.");
  let bundle;
  try{bundle=JSON.parse(await f.text());}catch{throw Error("Choose a valid cover-letter JSON bundle.");}
  const files=TrackerCoverLetters.parse(bundle);
  await coverStore.put(files);
  coverIds=new Set(await coverStore.ids());
  paintCoverState();
  tell("Imported "+files.length+" cover "+(files.length===1?"letter.":"letters."));
 }catch(e){setCoverStatus(e.message||"Could not import cover letters into this browser.");}
 finally{coverInput.value="";importButton.disabled=clearButton.disabled=false;}
};
$("#clear-cover-letters").onclick=async()=>{
 if(!confirm("Remove all imported cover letters from this browser? You can import the private bundle again."))return;
 try{await coverStore.clear();coverIds.clear();paintCoverState();$("#import-cover-letters").focus();}
 catch{setCoverStatus("Could not remove the imported cover letters.");}
};
async function downloadCover(j){
 try{
  const item=await coverStore.get(j.id);
  if(!item?.pdf)throw Error();
  download(item.pdf,item.filename);
 }catch{await checkCoverState();tell("Cover letter unavailable locally. Import the private bundle again.");}
}
function coverCell(j){
 if(coverIds.has(j.id)&&j.coverLetterAvailable){
  const b=button("Download PDF ↓",()=>downloadCover(j));b.setAttribute("aria-label","Download cover letter PDF for "+j.company+" "+j.role);return b;
 }
 if(j.coverLetterAvailable){
  const b=button("Import to download",openCoverImport);b.setAttribute("aria-label","Import private cover letters to download "+j.company+" "+j.role);
  const wrap=node("div",null,"cover-row");wrap.append(node("small","Private · not imported","job-meta"),b);return wrap;
 }
 const empty=node("span","—","empty");empty.setAttribute("aria-label","Cover letter not prepared");return empty;
}
const all=()=>M.effective(shared,over);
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
  if(id==="jobs")renderTable();
  const pane=$("#"+id+"-panel");pane.classList.remove("reveal");requestAnimationFrame(()=>pane.classList.add("reveal"));
}
function jump(status){$("#search").value="";$("#status-filter").value=status;$("#track-filter").value="";selectTab("jobs",true);$("#workspace").scrollIntoView({block:"start"});}
function render(){
  const jobs=all(), t=M.totals(jobs);
  $("#tab-count").textContent=t.total;
  const tiles=[["Tracked jobs",t.total,"All records","▦",""],["Applied",t.applied,"Confirmed submissions","↗","submitted"],["Remaining",t.remaining,t.status.queued+" queued · "+t.status.ready+" ready","→","remaining"]];
  $("#metric-grid").replaceChildren(...tiles.map(([name,n,note,icon,status])=>{const b=node("button",null,"metric");b.type="button";const i=node("span",icon,"mi");i.setAttribute("aria-hidden","true");b.append(node("b",n),node("strong",name),node("small",note),i);b.onclick=()=>jump(status);return b;}));
  let offset=0;const stops=[];
  const meaningful=Object.entries(t.status).filter(([,n])=>n>0);
  for(const [s,n] of meaningful){const v=offset+100*n/(t.total||1);stops.push(colors[s]+" "+offset+"% "+v+"%");offset=v;}
  $("#donut").style.background=stops.length?"conic-gradient("+stops.join(",")+")":"#eeeaf6";
  $("#donut").setAttribute("aria-label",t.total?meaningful.map(([s,n])=>M.states[s]+": "+n).join(", "):"No tracked jobs");
  $("#donut-total").textContent=t.total;
  $("#legend").replaceChildren(...Object.entries(t.status).filter(([s,n])=>n>0||["queued","ready","applied"].includes(s)).map(([s,n])=>{const b=node("button");b.type="button";const i=node("i");i.style.background=colors[s];i.setAttribute("aria-hidden","true");b.append(i,node("span",M.states[s]),node("b",n));b.onclick=()=>jump(s);return b;}));
  const ready=jobs.filter(M.readyForNext).sort(M.freshness).slice(0,4);
  $("#ready-list").replaceChildren(...(ready.length?ready.map(j=>{const row=node("div",null,"next-row");const wrap=node("div");wrap.append(node("strong",j.company),node("small",j.role));if(j.deadline)wrap.append(node("small","Closes "+formatDate(j.deadline),"job-meta"));const referral=badgeLabels.referralStatus[j.referralStatus];if(referral)wrap.append(node("span",referral,"job-tag referralStatus"));row.append(wrap);const link=j.applicationUrl||j.url||j.originalUrl;if(link)row.append(anchor("Job ↗",link));return row;}):[node("p","No applications with a résumé attached yet.","empty")]));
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
 const rows=all().filter(j=>M.matches(j,$("#search").value,shortStatus(),$("#track-filter").value)).sort(M.freshness);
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
   for(const [s,l] of Object.entries(M.states))sel.add(new Option(l,s));sel.value=j.status;
   sel.onchange=()=>{const ok=persist({...j,...M.change(j,sel.value)});render();if(ok)tell(j.company+" status saved on this device.");};
   const edit=button("Edit",()=>openForm(j),"icon-btn");edit.setAttribute("aria-label","Edit "+j.company+" "+j.role);controls.append(sel,edit);
   tr.append(cell("Company",company),cell("Job link",role),cell("Résumé",resumeCell(j)),cell("Cover Letter",coverCell(j)),cell("Hiring contact",contact),cell("Status",controls));return tr;
 });
 if(!els.length){const tr=node("tr"),td=node("td","No jobs match these filters.","empty");td.colSpan=6;tr.append(td);els.push(tr);}
 $("#rows").replaceChildren(...els);
 $("#results-count").textContent="Showing "+rows.length+" of "+all().length+" jobs";
 if(active)document.querySelector('[data-jobstatus="'+CSS.escape(active)+'"]')?.focus();
}
let dbPromise;
function db(){
 if(!dbPromise)dbPromise=new Promise((ok,no)=>{const req=indexedDB.open("portfolio-job-pdfs:"+key,1);req.onupgradeneeded=()=>req.result.createObjectStore("files");req.onerror=()=>no(req.error);req.onsuccess=()=>ok(req.result);}).catch(e=>{dbPromise=undefined;throw e;});
 return dbPromise;
}
async function pdfOp(mode,op){const d=await db();return new Promise((ok,no)=>{const t=d.transaction("files",mode),q=op(t.objectStore("files"));t.oncomplete=()=>ok(q.result);t.onabort=t.onerror=()=>no(t.error);});}
function download(blob,name){const u=URL.createObjectURL(blob),a=node("a");a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000);}
async function readPdf(j){try{const f=await pdfOp("readonly",x=>x.get(j.id));if(!f)throw Error();download(f,f.name||"Resume.pdf");}catch{tell("Local PDF not found. Attach it again from Edit.");}}
const dialog=$("#job-dialog"),form=$("#job-form"),field=n=>form.elements.namedItem(n);
function openForm(j){
 if(!booted){tell("Loading the tracker. Try again in a moment.");return;}
 editing=j?.id??null;form.reset();$("#form-error").textContent="";$("#dialog-title").textContent=j?"Edit job":"Add a job";
 $("#delete-job").hidden=!j;$("#clear-file-wrap").hidden=!j?.localPdf;
 $("#file-hint").textContent=j?.localPdf?"A local PDF is attached. Select a file to replace it.":"PDF up to 10 MB. Files are never uploaded.";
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
  const job=M.record({...old,...data,...M.change(old,field("status").value),id,localPdf});
  if(!job)throw Error("Enter a company and a role title.");
  const ok=persist(job);dialog.close();selectTab("jobs");$("#search").value="";$("#status-filter").value="";$("#track-filter").value="";render();$("#workspace").scrollIntoView({block:"start"});if(ok)tell("Job saved on this device.");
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
for(const s of ["#search","#status-filter","#track-filter"])$(s).addEventListener(s==="#search"?"input":"change",renderTable);
for(const t of tabs){t.onclick=()=>selectTab(t.id.split("-")[0]);t.onkeydown=e=>{const k=e.key;if(!["ArrowLeft","ArrowRight","Home","End"].includes(k))return;e.preventDefault();const next=k==="Home"?0:k==="End"?tabs.length-1:(tabs.indexOf(t)+(k==="ArrowLeft"?-1:1)+tabs.length)%tabs.length;selectTab(tabs[next].id.split("-")[0],true);};}
$("#view-queue").onclick=()=>jump("remaining");
async function boot(){
 getLocal();
 try{
  const response=await fetch("./jobs.json",{cache:"no-cache"});if(!response.ok)throw Error("Listings file unavailable");
  const data=M.dataset(await response.json());
  shared=data.jobs.map(j=>({...j,localPdf:false}));revision=data.updatedAt;
  $("#sync-badge").textContent="Listings updated "+(revision.slice(0,10)||"recently");
 }catch{$("#sync-badge").textContent="Published listings unavailable";tell("Couldn’t load published listings. If previewing locally, open the tracker through a local web server.");}
 booted=true;render();void checkCoverState();
 if("IntersectionObserver" in window){const o=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add("reveal");o.unobserve(e.target);}}));for(const d of [$("#workspace"),$("#about")])o.observe(d);}
}
boot();
