"use strict";
(()=>{
 const panel=document.querySelector("#resizable-jobs");
 const grip=document.querySelector(".resize-handle");
 const wrapper=grip.parentElement;
 const rows=document.querySelector("#rows");
 const min=160,max=3600;
 let custom=null,drag=null,frame=0;
 const narrow=matchMedia("(max-width: 780px)");
 const prefKey=()=>"job-tracker-list-height:"+location.pathname.replace(/index\.html$/,"")+(narrow.matches?":narrow":":wide");
 function readPreference(){
  try{const height=Number(localStorage.getItem(prefKey()));return height>=min&&height<=max?height:null;}
  catch{return null;}
 }
 function savePreference(){
  try{if(custom===null)localStorage.removeItem(prefKey());else localStorage.setItem(prefKey(),String(custom));}
  catch{}
 }
 custom=readPreference();
 function size(){
  if(!panel.getClientRects().length)return;
  const available=[...rows.querySelectorAll("tr[data-jobid]")];
  wrapper.hidden=!available.length;
  if(!available.length){panel.style.setProperty("--job-list-panel-height","470px");return;}
  const last=available[Math.min(4,available.length-1)];
  const height=Math.ceil(last.getBoundingClientRect().bottom-panel.getBoundingClientRect().top+panel.scrollTop);
  const target=custom??height;
  panel.style.setProperty("--job-list-panel-height",target+"px");
  grip.setAttribute("aria-valuenow",String(Math.max(min,Math.min(max,target))));
  grip.setAttribute("aria-valuetext",target+" pixels high");
 }
 const schedule=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(size);};
 new MutationObserver(schedule).observe(rows,{childList:true});
 if(typeof ResizeObserver==="function")new ResizeObserver(schedule).observe(panel.querySelector("table"));
 narrow.addEventListener?.("change",()=>{custom=readPreference();schedule();});
 addEventListener("resize",schedule);
 grip.addEventListener("pointerdown",e=>{
   if(e.button!==0||drag)return;
   e.preventDefault();
   grip.focus({preventScroll:true});
   grip.setPointerCapture(e.pointerId);
   drag={id:e.pointerId,top:e.clientY+scrollY,height:panel.clientHeight};
   grip.dataset.dragging="";
   document.documentElement.classList.add("resizing-jobs");
 });
 const adjust=height=>{custom=Math.round(Math.max(min,Math.min(max,height)));size();};
 grip.addEventListener("pointermove",e=>{
   if(drag?.id===e.pointerId)adjust(drag.height+e.clientY+scrollY-drag.top);
 });
 const done=e=>{
   if(drag?.id!==e.pointerId)return;
   drag=null;delete grip.dataset.dragging;savePreference();
   document.documentElement.classList.remove("resizing-jobs");
 };
 ["pointerup","pointercancel","lostpointercapture"].forEach(type=>grip.addEventListener(type,done));
 grip.addEventListener("keydown",e=>{
  if(!["ArrowUp","ArrowDown","Home","End"].includes(e.key))return;
  e.preventDefault();
  if(e.key==="Home"){custom=null;size();savePreference();return;}
  adjust(e.key==="End"?max:panel.clientHeight+(e.key==="ArrowDown"?1:-1)*(e.shiftKey?120:32));savePreference();
 });
 grip.addEventListener("dblclick",()=>{custom=null;size();savePreference();});
 size();
})();
