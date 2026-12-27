// Where published videos live. Two versions with the same methods:
//   Local:  IndexedDB, visible on this device only
//   Shared: Supabase, visible to every visitor (setup in supabase.sql)
const Local=(()=>{
 let db;
 const open=()=>db||(db=new Promise((ok,no)=>{
  const r=indexedDB.open("video-feed",1);
  r.onupgradeneeded=()=>r.result.createObjectStore("videos",{keyPath:"id"});
  r.onsuccess=()=>ok(r.result);
  r.onerror=()=>no(r.error);
 }).catch(e=>{db=null;throw e}));
 const run=async(mode,fn)=>{
  const d=await open();
  return new Promise((ok,no)=>{
   const tx=d.transaction("videos",mode),rq=fn(tx.objectStore("videos"));
   tx.oncomplete=()=>ok(rq.result);
   tx.onerror=tx.onabort=()=>no(tx.error||rq.error);
  });
 };
 const item=v=>({...v,src:URL.createObjectURL(v.blob),own:true});
 return{
  shared:false,
  all:async()=>(await run("readonly",s=>s.getAll())).sort((a,b)=>b.at-a.at).map(item),
  add:async v=>{
   const r={...v,id:"u"+Date.now().toString(36),at:Date.now()};
   await run("readwrite",s=>s.put(r));
   if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
   return item(r);
  },
  remove:async v=>{await run("readwrite",s=>s.delete(v.id));URL.revokeObjectURL(v.src)}
 };
})();

const Shared=(()=>{
 const base=CONFIG.supabaseUrl.replace(/\/+$/,""),key=CONFIG.supabaseKey;
 // Old "anon" keys are JWTs and go in both headers; new publishable keys only in "apikey".
 const auth={apikey:key,...(key.startsWith("eyJ")?{Authorization:"Bearer "+key}:{})};
 const call=async(path,o={})=>{
  const r=await fetch(base+path,{...o,headers:{...auth,...o.headers}});
  if(!r.ok)throw new Error(r.status+" "+(await r.text()).slice(0,200));
  return r;
 };
 const rpc=async(fn,args={})=>{
  const t=await(await call("/rest/v1/rpc/"+fn,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(args)})).text();
  return t?JSON.parse(t):null;
 };
 const keys=()=>S.keys||(S.keys={});
 const item=v=>({id:v.id,user:"@"+v.username,pic:v.avatar,cap:v.caption,link:v.link,linkTitle:v.link_title,linkImage:v.link_image,dur:v.dur,ar:v.ar,n:v.comments||0,path:v.path,
  src:base+"/storage/v1/object/public/videos/"+v.path,remote:true,own:!!keys()[v.id]});
 const drop=path=>call("/storage/v1/object/videos/"+path,{method:"DELETE"}).catch(()=>{});
 return{
  shared:true,
  all:async()=>(await rpc("feed")||[]).map(item),
  add:async v=>{
   const type=/webm/.test(v.blob.type)?"video/webm":/quicktime/.test(v.blob.type)?"video/quicktime":"video/mp4";
   const path=crypto.randomUUID()+{"video/webm":".webm","video/quicktime":".mov","video/mp4":".mp4"}[type],secret=crypto.randomUUID();
   await call("/storage/v1/object/videos/"+path,{method:"POST",headers:{"Content-Type":type,"cache-control":"max-age=31536000"},body:v.blob});
   try{
    const row={username:v.user.slice(1),avatar:v.pic,caption:v.cap,link:v.link,link_title:v.linkTitle,link_image:v.linkImage.length>2000?"":v.linkImage,path,dur:v.dur,ar:v.ar};
    const id=await rpc("publish_video",{p_username:row.username,p_caption:row.caption,p_link:row.link,p_link_title:row.link_title,p_link_image:row.link_image,p_path:path,p_dur:row.dur,p_ar:row.ar,p_key:secret,p_avatar:row.avatar});
    keys()[id]=secret;persist();
    return item({...row,id});
   }catch(e){drop(path);throw e}
  },
  // No accounts: the secret kept by the publishing browser is what allows deleting.
  remove:async v=>{
   if(!await rpc("delete_video",{p_id:v.id,p_key:keys()[v.id]||""}))throw new Error("not allowed");
   await drop(v.path);delete keys()[v.id];persist();
  },
  comments:v=>rpc("comments_of",{p_video:v.id}),
  comment:(v,c)=>rpc("add_comment",{p_video:v.id,p_username:c.u,p_body:c.t,p_avatar:c.p}),
  report:(v,reason)=>rpc("report_video",{p_video:v.id,p_reason:reason})
 };
})();

const Store=CONFIG.supabaseUrl&&CONFIG.supabaseKey?Shared:Local;
