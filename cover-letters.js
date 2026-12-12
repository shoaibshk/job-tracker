((root) => {
 "use strict";
 const MAX_PDF=10*1024*1024, MAX_BUNDLE=30*1024*1024, MAX_LETTERS=2000;
 const idOK=id=>typeof id==="string" && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}$/.test(id);
 const nameOK=name=>typeof name==="string"&&name.length<=150&&/\.pdf$/i.test(name)&&!/[\\/\x00-\x1f\x7f]/.test(name)&&name.trim()===name;
 function parse(bundle){
  if(!bundle||bundle.schemaVersion!==1||!Array.isArray(bundle.letters)||bundle.letters.length<1||bundle.letters.length>MAX_LETTERS)throw Error("Choose a version 1 cover-letter bundle with 1 to 2,000 PDFs.");
  const seen=new Set();
  return bundle.letters.map(item=>{
   const {jobId,filename,pdfBase64:s}=item??{};
   if(!idOK(jobId)||!nameOK(filename)||seen.has(jobId))throw Error("Each cover letter needs one unique job ID and a safe PDF filename.");
   if(typeof s!=="string"||s.length<12||s.length%4||s.length>4*Math.ceil(MAX_PDF/3)||!/^[A-Za-z0-9+/]+={0,2}$/.test(s))throw Error("Invalid cover-letter PDF encoding or file exceeds 10 MB.");
   let bytes;
   try{bytes=atob(s);}catch{throw Error("Invalid cover-letter PDF encoding.");}
   if(bytes.length>MAX_PDF||!bytes.startsWith("%PDF-")||!bytes.slice(-1024).includes("%%EOF"))throw Error("Choose cover-letter PDFs no larger than 10 MB.");
   seen.add(jobId);
   const body=Uint8Array.from(bytes,c=>c.charCodeAt(0));
   return {jobId,filename,pdf:new Blob([body],{type:"application/pdf"})};
  });
 }
 function open(name){
  let pending;
  function db(){
   if(!pending)pending=new Promise((resolve,reject)=>{
    const q=indexedDB.open(name,1);
    q.onupgradeneeded=()=>q.result.createObjectStore("letters",{keyPath:"jobId"});
    q.onsuccess=()=>{const d=q.result;d.onversionchange=()=>{d.close();pending=undefined;};resolve(d);};
    q.onerror=()=>reject(q.error);
    q.onblocked=()=>reject(Error("Browser storage is blocked by another tab."));
   }).catch(e=>{pending=undefined;throw e;});
   return pending;
  }
  async function run(mode,use){
   const d=await db();
   return new Promise((resolve,reject)=>{
    const tx=d.transaction("letters",mode), s=tx.objectStore("letters");
    let q;
    tx.oncomplete=()=>resolve(q?.result);
    tx.onabort=tx.onerror=()=>reject(tx.error??Error("Browser storage could not complete the request."));
    try{q=use(s);}catch(e){tx.abort();reject(e);}
   });
  }
  return {ids:()=>run("readonly",s=>s.getAllKeys()),get:id=>run("readonly",s=>s.get(id)),
   put:items=>run("readwrite",s=>{for(const item of items)s.put(item);}),clear:()=>run("readwrite",s=>s.clear())};
 }
 const api={parse,open,MAX_BUNDLE};
 if(typeof module!=="undefined")module.exports=api;else root.TrackerCoverLetters=api;
})(globalThis);
