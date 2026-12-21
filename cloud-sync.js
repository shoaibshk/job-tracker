((root)=>{
"use strict";
function overlay(base,offline,cloud){
  const pub=new Map(base.map(j=>[j.id,j]));
  return offline.map(j=>{
    const saved=cloud.get(j.id), b=pub.get(j.id);
    if(!saved||!b)return j;
    // Preserve evidence of a submission on any source, and never replace newer confirmed outcomes.
    if(j.submitted&&!saved.submitted)return j;
    if(b.status==="rejected"&&saved.status==="applied")return {...j,status:b.status,submitted:true};
    if(Date.parse(b.trackerSyncedAt)>Date.parse(saved.updated_at))return j;
    return {...j,status:saved.status,submitted:j.submitted||saved.submitted};
  });
}
function start(sdk,panel,changed){
  if(!sdk?.createClient)return null;
  const api=sdk.createClient("https://umrkrtgjjcxmgweyezfu.supabase.co","sb_publishable_G7cHOUDVavHcpSbMc-f5Lw_VzgrIfGI",{auth:{storageKey:"squeegy-tracker-auth-v1"}});
  const out=panel.querySelector("output"),form=panel.querySelector("form"),signout=panel.querySelector("[data-signout]");
  let user=null, channel=null, epoch=0, refreshing=0, ready=false, rows=new Map(), busy=new Set();
  const setStatus=msg=>{out.textContent=msg;};
  function accept(row){
    if(!row?.job_id||row.owner_id!==user?.id||!Number.isInteger(row.version))return;
    if(!rows.has(row.job_id)||rows.get(row.job_id).version<=row.version)rows.set(row.job_id,row);
  }
  async function refresh(){
    if(!user)return;
    const stamp=epoch, attempt=++refreshing;
    try{
      for(let from=0;;from+=500){
        const {data,error}=await api.from("job_tracker_status").select("owner_id,job_id,status,submitted,version,updated_at").order("job_id").range(from,from+499);
        if(stamp!==epoch||attempt!==refreshing)return;
        if(error)throw error;
        data.forEach(accept);
        if(data.length<500)break;
      }
      ready=true; setStatus("Owner signed in · status sync connected"); changed();
    }catch{
      if(stamp===epoch&&attempt===refreshing){ready=false;setStatus("Can’t reach status sync. Try refreshing.");changed();}
    }
  }
  async function bind(session){
    if(user?.id===session?.user?.id&&user)return;
    const stamp=++epoch;
    if(channel){void api.removeChannel(channel);channel=null;}
    rows=new Map();user=null;ready=false;busy=new Set();
    form.hidden=!!session;signout.hidden=!session;
    if(!session){setStatus("Sign in to sync status changes across devices.");changed();return;}
    setStatus("Verifying tracker owner…");changed();
    try{
      const {data,error}=await api.rpc("job_tracker_can_edit");
      if(stamp!==epoch)return;
      if(error||data!==true){setStatus("This session cannot edit the tracker. Sign out and try the owner account.");return;}
      user=session.user;
      channel=api.channel("tracker-owner-status").on("postgres_changes",{event:"*",schema:"public",table:"job_tracker_status",filter:"owner_id=eq."+user.id},
        p=>{if(stamp===epoch&&p.new?.job_id){accept(p.new);changed();}}
      ).subscribe(state=>{if(stamp===epoch&&state==="SUBSCRIBED")void refresh();});
      await refresh();
    }catch{if(stamp===epoch)setStatus("Sign-in verification failed. Sign out and try again.");}
  }
  api.auth.onAuthStateChange((_event,session)=>setTimeout(()=>void bind(session),0));
  form.onsubmit=async e=>{
    e.preventDefault();const b=form.querySelector("button");b.disabled=true;
    try{
      const email=form.elements.email.value.trim().toLowerCase();
      const {error}=await api.auth.signInWithOtp({email,options:{shouldCreateUser:false,emailRedirectTo:"https://shoaibshk.com/job-tracker/sync-preview.html"}});
      setStatus(error?"Could not send the sign-in link. Check the email or try later.":"Check your email for the sign-in link.");
    }catch{setStatus("Could not send the sign-in link.");}finally{b.disabled=false;}
  };
  signout.onclick=async()=>{
    const {error}=await api.auth.signOut({scope:"local"});
    if(error)setStatus("Could not sign out. Please try again.");
  };
  window.addEventListener("focus",()=>void refresh());
  setInterval(()=>{if(!document.hidden)void refresh();},45000);
  panel.hidden=false;
  return {rows:()=>rows,owner:()=>!!user,ready:()=>ready,refresh,async save(job,status){
    if(!user||!ready)throw Error("Status sync is not connected. Nothing was changed.");
    if(busy.has(job.id))throw Error("A change is already being saved for this job.");
    const stamp=epoch, guard=busy;
    guard.add(job.id);
    try{
      const {data,error}=await api.rpc("job_tracker_set_status",{p_job_id:job.id,p_status:status,p_expected_version:rows.get(job.id)?.version??0,p_previously_submitted:job.submitted});
      if(stamp!==epoch)throw Error("Your session changed. Sign back in to check the result.");
      if(error){
        if(error.code==="40001"){await refresh();throw Error("This job changed on another device. Review its current status and try again.");}
        throw Error("Status was not saved. Refresh before trying again.");
      }
      const row=Array.isArray(data)?data[0]:data;
      if(!row||row.job_id!==job.id||row.owner_id!==user.id)throw Error("Save not confirmed. Refresh to check the result.");
      accept(row);
    }finally{guard.delete(job.id);}
  }};
}
const api={overlay,start};
if(typeof module!=="undefined")module.exports=api;else root.TrackerCloud=api;
})(globalThis);
