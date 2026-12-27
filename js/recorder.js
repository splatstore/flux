// Record (or import) a clip of 30 seconds at most, then add a caption and a link.
// MediaRecorder's WebM files have no duration: seeking far past the end makes the browser work it out.
function realDuration(v){
 return new Promise(ok=>{
  if(isFinite(v.duration))return ok(v.duration);
  const h=()=>{if(!isFinite(v.duration))return;v.removeEventListener("durationchange",h);v.currentTime=0;ok(v.duration)};
  v.addEventListener("durationchange",h);v.currentTime=1e7;
 });
}

const Recorder=(()=>{
 const MAX=30,MB=50,TYPES=["video/mp4;codecs=avc1.42E01F,mp4a.40.2","video/mp4","video/webm;codecs=vp9,opus","video/webm;codecs=vp8,opus","video/webm"];
 const box=$("#recorder"),cam=$("#rcam"),play=$("#rplay"),time=$("#rtime"),msg=$("#rmsg"),ctl=$("#rctl"),go=$("#rgo"),ring=$("#rring"),flip=$("#rflip"),file=$("#rfile"),form=$("#rform"),cap=$("#rcap"),link=$("#rlink"),err=$("#rerr"),prevw=$("#rprev"),name=$("#rname"),pub=$("#rpub");
 let stream=null,mr=null,clip=null,facing="user",session=0,limit=0,resume=false,busy=false;

 const clock=s=>fmtT(s)+" / "+fmtT(MAX);
 const show=(t)=>{msg.textContent=t||"";msg.hidden=!t};
 const recording=()=>!!mr&&mr.state=="recording";
 function stopCam(){if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;cam.srcObject=null}
 function dropClip(){play.pause();play.removeAttribute("src");play.load();if(clip)URL.revokeObjectURL(clip.url);clip=null}
 function progress(s){time.textContent=clock(s);ring.style.strokeDashoffset=1-s/MAX}

 async function camera(){
  const id=++session;
  stopCam();dropClip();form.hidden=true;play.hidden=true;cam.hidden=false;ctl.hidden=false;time.hidden=false;progress(0);
  go.disabled=true;flip.hidden=true;show("Starting the camera…");
  if(!navigator.mediaDevices||!window.MediaRecorder)return show("This browser can’t record here. You can still choose a video from your device.");
  const video={facingMode:facing,width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30}},audio={echoCancellation:true,noiseSuppression:true};
  let s,silent=false;
  try{s=await navigator.mediaDevices.getUserMedia({video,audio})}
  catch(e){
   // No microphone: still record the picture.
   if(e.name=="NotFoundError")try{s=await navigator.mediaDevices.getUserMedia({video});silent=true}catch(e2){e=e2}
   if(!s){
    if(id!=session)return;
    return show(e.name=="NotAllowedError"?"Camera access is blocked. Allow the camera and microphone in your browser settings, or choose a video from your device.":e.name=="NotFoundError"?"No camera found. You can choose a video from your device.":"The camera couldn’t start. Close other apps using it, or choose a video from your device.");
   }
  }
  if(id!=session)return s.getTracks().forEach(t=>t.stop());
  stream=s;cam.srcObject=s;cam.classList.toggle("mir",(s.getVideoTracks()[0].getSettings().facingMode||facing)=="user");
  cam.play().catch(()=>{});
  show(silent?"No microphone found: the video will have no sound.":"");go.disabled=false;
  try{const d=await navigator.mediaDevices.enumerateDevices();if(id==session)flip.hidden=d.filter(x=>x.kind=="videoinput").length<2}catch(e){}
 }

 function start(){
  if(!stream||recording())return;
  const id=session,chunks=[],type=TYPES.find(t=>MediaRecorder.isTypeSupported(t));
  let t0=0,failed=false;
  try{mr=new MediaRecorder(stream,{...(type?{mimeType:type}:{}),videoBitsPerSecond:2500000,audioBitsPerSecond:128000})}
  catch(e){return show("Recording isn’t available with this camera.")}
  const me=mr;
  me.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
  me.onerror=()=>{failed=true};
  me.onstart=()=>{
   t0=performance.now();limit=setTimeout(stop,MAX*1000-300); // encoders add a few frames after stop()
  
   const f=()=>{if(me.state!="recording"||id!=session)return;progress(Math.min(MAX,(performance.now()-t0)/1000));requestAnimationFrame(f)};f();
  };
  me.onstop=()=>{
   clearTimeout(limit);box.classList.remove("on");
   go.setAttribute("aria-label","Start recording");
   if(id!=session)return;
   const dur=t0?Math.min(MAX,(performance.now()-t0)/1000):0;
   if(failed||!chunks.length){camera();return toast("The recording failed. Please try again.")}
   if(dur<.7){progress(0);flip.disabled=false;return toast("Too short: record for at least a second.")}
   review(new Blob(chunks,{type:me.mimeType||type||"video/webm"}),dur);
  };
  show("");flip.disabled=true;box.classList.add("on");go.setAttribute("aria-label","Stop recording");
  me.start();
 }
 function stop(){if(recording())mr.stop()}

 function review(blob,dur){
  session++;stopCam();dropClip();
  clip={blob,dur,url:URL.createObjectURL(blob)};
  cam.hidden=true;ctl.hidden=true;time.hidden=true;show("");play.hidden=false;form.hidden=false;flip.disabled=false;
  play.src=clip.url;play.muted=false;play.play().catch(()=>{play.muted=true;play.play().catch(()=>{})});
  name.value=S.name||"";
 }

 function probe(blob){
  return new Promise((ok,no)=>{
   const v=el("video"),u=URL.createObjectURL(blob);
   const end=(f,x)=>{clearTimeout(t);v.onerror=v.onloadedmetadata=null;v.removeAttribute("src");v.load();URL.revokeObjectURL(u);f(x)};
   const t=setTimeout(()=>end(no),10000);
   v.preload="metadata";v.muted=true;v.playsInline=true;
   v.onerror=()=>end(no);
   v.onloadedmetadata=()=>v.videoWidth?realDuration(v).then(d=>end(ok,d)):end(no);
   v.src=u;
  });
 }
 async function importFile(){
  const f=file.files[0];file.value="";if(!f)return;
  const id=session;
  if(Store.shared&&f.size>MB*1048576)return toast(`Videos are limited to ${MB} MB. This one is ${Math.ceil(f.size/1048576)} MB.`);
  try{
   const d=await probe(f);if(id!=session)return;
   if(d>MAX+.5)return toast(`Videos are limited to ${MAX} seconds. This one lasts ${fmtT(d)}.`);
   review(f,d);
  }catch(e){toast("This browser can’t read that video.")}
 }

 let lt,shown=null;
 function linkPreview(){
  const u=Links.norm(link.value);err.hidden=true;
  if(u===shown)return;
  shown=u;prevw.replaceChildren(...(u?[Links.card(u)]:[]));
 }
 link.oninput=()=>{clearTimeout(lt);lt=setTimeout(linkPreview,600)};
 link.onchange=()=>{clearTimeout(lt);linkPreview()};

 form.onsubmit=async e=>{
  e.preventDefault();if(!clip||busy)return;
  const u=Links.norm(link.value);
  if(link.value.trim()&&!u){err.hidden=false;link.focus();return}
  const user=cleanName(name.value),ar=play.videoWidth?play.videoWidth/play.videoHeight:.5625;
  busy=pub.disabled=true;pub.textContent="Publishing…";
  try{
   // Usually ready already: the lookup starts as soon as the link is typed.
   const p=u&&await Promise.race([Links.preview(u),new Promise(r=>setTimeout(r,15000))])||{};
   const v=await Store.add({user:"@"+user,cap:cap.value.trim(),link:u||"",linkTitle:p.title||"",linkImage:p.image||"",pic:S.pic||"",blob:clip.blob,dur:clip.dur,ar:Math.max(.2,Math.min(5,ar))});
   S.name=user;persist();resume=false;shut();cap.value=link.value="";linkPreview();
   addVideo(v);toast("Video published");
  }catch(x){console.error(x);toast(Store.shared?"Couldn’t publish the video. Check your connection and try again.":"Couldn’t save the video: this browser’s storage is full or blocked.")}
  busy=pub.disabled=false;pub.textContent="Publish";
 };

 function open(){
  if(!box.hidden)return;
  close();closeMenu();
  const it=items[cur];resume=!!it&&!it.paused;if(it)setP(it,true);
  box.hidden=false;$(".row").inert=true;$("#rx").focus();camera();
 }
 function shut(){
  session++;if(recording())mr.stop();
  clearTimeout(limit);box.classList.remove("on");stopCam();dropClip();
  box.hidden=true;$(".row").inert=false;$("#new").focus({preventScroll:true});
  if(resume&&items[cur])setP(items[cur],false);
 }
 const leave=()=>{if(busy)return;if((clip||recording())&&!confirm("Discard this video?"))return;shut()};

 $("#rnote").textContent=Store.shared?"Everyone visiting the site will see it.":"Saved on this device only: shared storage isn’t set up yet.";
 $("#rwho").prepend(face());
 $("#new").onclick=open;
 $("#rx").onclick=leave;
 go.onclick=()=>recording()?stop():start();
 flip.onclick=()=>{facing=facing=="user"?"environment":"user";camera()};
 $("#rimp").onclick=()=>{if(!recording())file.click()};
 file.onchange=importFile;
 $("#ragain").onclick=()=>{if(!busy)camera()};
 play.onclick=()=>play.paused?play.play().catch(()=>{}):play.pause();
 addEventListener("keydown",e=>{if(e.key=="Escape"&&!box.hidden)leave()});
 return{isOpen:()=>!box.hidden};
})();
