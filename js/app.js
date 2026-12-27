const V=[
{id:"a",user:"@light",cap:"Evening light orbs ✨ #vibes",hue:280,mode:0,likes:12430,link:"https://en.wikipedia.org/wiki/Bokeh",cm:[["marie","Gorgeous, those colors!"],["tom","Hypnotic 😍"]]},
{id:"b",user:"@waves",cap:"Looping waves to unwind 🌊",hue:200,mode:1,likes:8921,cm:[["lea","I could watch this for hours."]]},
{id:"c",user:"@circles",cap:"Concentric circles #motion",hue:340,mode:2,r:1,likes:530,cm:[["sam","Nice look"]]},
{id:"d",user:"@dawn",cap:"Dawn gradient 🌅",hue:20,mode:0,likes:3204,cm:[["nina","Makes me want to get up early"],["hugo","Superb"]]},
{id:"e",user:"@neon",cap:"Neon and waves #night",hue:150,mode:1,r:16/9,likes:987,cm:[]},
{id:"f",user:"@cosmos",cap:"Cosmic rings 🪐",hue:240,mode:2,likes:25100,cm:[["yan","Best of the week"]]}
];
const L={like:"Like",cmt:"Comments",save:"Save",more:"More options"},I={like:"heart",cmt:"msg",save:"bm",more:"dots"};
const $=s=>document.querySelector(s);
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x)e.textContent=x;return e};
const ic=n=>`<svg class="ic"><use href="#i-${n}"/></svg>`;
const fmt=n=>n>=1000?(n/1000).toFixed(1).replace(".0","")+"K":String(n);
let S={liked:{},saved:{},flag:{},cm:{},cl:{},follow:{}};
try{S=Object.assign(S,JSON.parse(localStorage.getItem("fv")||"{}"))}catch(e){}
const persist=()=>{try{localStorage.setItem("fv",JSON.stringify(S))}catch(e){}};
const cleanName=s=>s.replace(/[@\s]/g,"").slice(0,24)||"guest";
const feed=$("#feed"),side=$("#side"),panel=$(".panel"),mob=matchMedia("(max-width:760px),(orientation:portrait)"),sh=$("#sheet"),pt=$("#pt"),pl=$("#pl"),pb=$("#pb"),pc=$("#pc"),pf=$("#pf"),prev=$("#prev"),next=$("#next");
let items=[],cur=0,tt;

function toast(m){const t=$("#toast");t.textContent=m;t.classList.add("on");clearTimeout(tt);tt=setTimeout(()=>t.classList.remove("on"),2400+m.length*20)}

// Profile photo in a circle, or the username's first letter without one.
function avatar(user,pic){
 const a=el("span","av");a.setAttribute("aria-hidden","true");
 if(/^data:image\/jpeg;base64,/.test(pic||""))a.append(Object.assign(el("img"),{src:pic,alt:""}));
 else a.textContent=([...user.replace("@","")][0]||"").toUpperCase();
 return a;
}
// Button next to a username field to choose one's photo, remembered like the username.
function face(){const b=el("button","av pick");b.type="button";b.onclick=()=>S.pic?popup(b,[["user","Change photo",()=>$("#pic").click()],["trash","Remove photo",()=>setPic("")]]):$("#pic").click();return paintFace(b)}
function paintFace(b){
 const t=S.pic?"Your profile photo":"Add a profile photo";b.title=t;b.setAttribute("aria-label",t);
 if(S.pic)b.replaceChildren(Object.assign(el("img"),{src:S.pic,alt:""}));else b.innerHTML=ic("user");
 return b;
}
function setPic(p){S.pic=p;persist();document.querySelectorAll(".pick").forEach(paintFace)}
// Published with every video and comment: cropped to a small square.
$("#pic").onchange=e=>{
 const f=e.target.files[0];e.target.value="";if(!f)return;
 const i=new Image(),u=URL.createObjectURL(f),N=96,fail=()=>{URL.revokeObjectURL(u);toast("Couldn’t read that image.")};
 i.onerror=fail;
 i.onload=()=>{
  const n=Math.min(i.width,i.height),c=el("canvas"),x=c.getContext("2d");if(!n)return fail();
  c.width=c.height=N;x.fillStyle="#fff";x.fillRect(0,0,N,N);x.imageSmoothingQuality="high";
  x.drawImage(i,(i.width-n)/2,(i.height-n)/2,n,n,0,0,N,N);URL.revokeObjectURL(u);setPic(c.toDataURL("image/jpeg",.8));
 };
 i.src=u;
};

function draw(c,v,t){
 const x=c.getContext("2d"),w=c.width,h=c.height,H=v.hue,g=x.createLinearGradient(0,0,0,h);
 g.addColorStop(0,`hsl(${H},70%,16%)`);g.addColorStop(1,`hsl(${H+50},75%,34%)`);
 x.fillStyle=g;x.fillRect(0,0,w,h);
 for(let k=0;k<7;k++){
  const p=t*.5+k*1.7,col=`hsla(${H+k*14},90%,68%,`;
  if(v.mode==0){x.fillStyle=col+".35)";x.beginPath();x.arc(w/2+Math.sin(p)*w*.36,h/2+Math.cos(p*.8+k)*h*.34,Math.min(w,h)*(.07+k*.016),0,7);x.fill()}
  else if(v.mode==1){x.strokeStyle=col+".6)";x.lineWidth=3;x.beginPath();for(let y=0;y<=h;y+=16){const xx=w/2+Math.sin(y/90+p)*(w*.17+k*12);y?x.lineTo(xx,y):x.moveTo(xx,y)}x.stroke()}
  else{x.strokeStyle=col+".6)";x.lineWidth=4;x.beginPath();x.arc(w/2,h/2,Math.min(w,h)*(.07+k*.06)+Math.sin(p)*14,0,7);x.stroke()}
 }
}

function render(){
 io.disconnect();items.forEach(it=>it.vid&&it.vid.pause());
 feed.innerHTML="";items=[];cur=0;
 if(!V.length){feed.append(el("p","none","No videos yet. Tap + to publish the first one."));prev.disabled=next.disabled=true}
 V.forEach((v,i)=>{
  const s=el("section","slide"),r=v.ar||v.r||9/16,cw=r>=1?640:Math.round(640*r),ch=r>=1?Math.round(640/r):640;s.dataset.i=i;s.style.setProperty("--ar",r);
  s.innerHTML=`<div class="player">${v.src?`<video class="media" loop playsinline preload="${i<2?"auto":"none"}"></video>`:`<canvas class="media" width="${cw}" height="${ch}"></canvas>`}<div class="pp">${ic("play")}</div><div class="info"><b class="usr"></b><span class="cap"></span></div><div class="track" aria-label="Progress bar"><div class="bar"></div></div></div><div class="actions">${["like","cmt","save","more"].map(k=>`<button class="act ${k}" data-k="${k}" aria-label="${L[k]}"><i>${ic(I[k])}</i>${k=="like"||k=="cmt"?"<span></span>":""}</button>`).join("")}</div>`;
  s.querySelector(".usr").textContent=v.user;s.querySelector(".cap").textContent=v.cap;
  // No "+" on one's own videos.
  const fo=el(v.own?"div":"button","act follow");fo.dataset.k="follow";fo.append(avatar(v.user,v.pic));if(!v.own)fo.append(el("span","fb"));
  s.querySelector(".actions").prepend(fo);
  const lk=v.link&&Links.card(v.link,{title:v.linkTitle,image:v.linkImage});if(lk)s.querySelector(".info").prepend(lk);
  feed.append(s);
  const cv=s.querySelector("canvas.media"),vd=s.querySelector("video");
  if(vd){vd.onloadedmetadata=()=>{if(vd.videoWidth)s.style.setProperty("--ar",vd.videoWidth/vd.videoHeight);realDuration(vd)};vd.src=v.src}
  items.push({el:s,v,cv,vid:vd,bar:s.querySelector(".bar"),paused:true,t:i*3});
  if(cv)draw(cv,v,i*3);
  upd(i);io.observe(s);
 });
}

function upd(i){
 const {el:s,v}=items[i],q=k=>s.querySelector("."+k),n=v.remote?v.n:own(v).length+v.cm.length;
 q("like").classList.toggle("on",!!S.liked[v.id]);q("like span").textContent=fmt(v.likes+(S.liked[v.id]?1:0));
 q("cmt span").textContent=fmt(n);
 q("save").classList.toggle("on",!!S.saved[v.id]);
 if(!v.own){
  const on=!!S.follow[v.user],f=q("follow");q("fb").innerHTML=ic(on?"ok":"plus");
  f.title=(on?"Unfollow ":"Follow ")+v.user;f.setAttribute("aria-label",f.title);
 }
}

function setP(it,p){
 it.paused=p;it.el.classList.toggle("paused",p);
 if(it.vid){if(p)it.vid.pause();else{it.vid.muted=muted;it.vid.volume=vol;it.vid.play().catch(e=>{if(e.name!="NotAllowedError")return;muted=true;snd();it.vid.play().catch(()=>{})})}}
 tone();
}
function go(i){
 cur=i;
 items.forEach((it,j)=>{
  if(j==i){it.t=0;if(it.vid)it.vid.currentTime=0;setP(it,Recorder.isOpen())}
  else{it.paused=true;it.el.classList.remove("paused");if(it.vid)it.vid.pause()}
 });
 const nx=items[i+1];if(nx&&nx.vid)nx.vid.preload="auto";
 prev.disabled=i==0;next.disabled=i==items.length-1;if(side.classList.contains("open"))comments(i);
}
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting)go(+e.target.dataset.i)}),{root:feed,threshold:.6});
let anim=0,wl=0;
const scrollTo=i=>{
 if(i<0||i>=items.length)return;
 const a=feed.scrollTop,b=i*feed.clientHeight,t0=performance.now(),D=220,id=++anim;
 feed.style.scrollSnapType="none";
 const f=t=>{if(id!==anim)return;const k=Math.min(1,(t-t0)/D);feed.scrollTop=a+(b-a)*(1-Math.pow(1-k,3));if(k<1)requestAnimationFrame(f);else feed.style.scrollSnapType=""};
 requestAnimationFrame(f);
};
feed.addEventListener("touchstart",()=>{anim++;feed.style.scrollSnapType=""},{passive:true});
feed.addEventListener("wheel",e=>{
 e.preventDefault();
 const n=performance.now(),ok=n>wl&&Math.abs(e.deltaY)>8;
 wl=Math.max(wl,n+(ok?300:150));
 if(ok)scrollTo(cur+(e.deltaY>0?1:-1));
},{passive:false});
prev.onclick=()=>scrollTo(cur-1);next.onclick=()=>scrollTo(cur+1);
addEventListener("keydown",e=>{
 if(!sh.hidden||Recorder.isOpen()||/INPUT/.test(e.target.tagName))return;
 if(e.key=="ArrowDown"){e.preventDefault();scrollTo(cur+1)}
 if(e.key=="ArrowUp"){e.preventDefault();scrollTo(cur-1)}
});

let ac,mg,tn=[],muted=true,vol=.8;
function wake(){if(!ac){ac=new (window.AudioContext||window.webkitAudioContext)();mg=ac.createGain();mg.connect(ac.destination)}ac.resume();tone()}
function tone(){
 tn.forEach(o=>{try{o.stop()}catch(e){}});tn=[];
 const it=items[cur];if(!ac||!it||it.vid||it.paused)return;
 const f=110+it.v.hue/360*110;
 [1,1.5,2].forEach((m,k)=>{const o=ac.createOscillator(),g=ac.createGain();o.type="sine";o.frequency.value=f*m;g.gain.value=.08/(k+1);o.connect(g);g.connect(mg);o.start();tn.push(o)});
}
function snd(){
 items.forEach(x=>{if(x.vid){x.vid.muted=muted;x.vid.volume=vol}});
 if(mg)mg.gain.value=muted?0:vol;
 $("#mute use").setAttribute("href",muted?"#i-mute":"#i-vol");
 $("#mute").setAttribute("aria-label",muted?"Turn sound on":"Turn sound off");
 $("#vol").value=muted?0:vol;
}
$("#mute").onclick=()=>{muted=!muted;if(!muted&&vol<.05)vol=.6;if(!muted)wake();snd()};
$("#vol").oninput=e=>{vol=+e.target.value;muted=vol==0;if(!muted)wake();snd()};
const durOf=it=>it.vid?(isFinite(it.vid.duration)&&it.vid.duration)||it.v.dur||0:12;
function seek(i,r,x){
 const it=items[i],f=Math.max(0,Math.min(1,(x-r.left)/r.width));
 if(it.vid)it.vid.currentTime=f*durOf(it);
 else{it.t=f*12;draw(it.cv,it.v,it.t)}
 it.bar.style.width=f*100+"%";
}
const fmtT=s=>Math.floor(s/60)+":"+String(Math.floor(s%60)).padStart(2,"0");
function pvOpen(it,tr){
 const ar=it.vid?(it.vid.videoWidth?it.vid.videoWidth/it.vid.videoHeight:.5625):it.cv.width/it.cv.height;
 const h=Math.min(120,160/ar),w=h*ar,p=el("div","pv"),m=it.vid?el("video"):el("canvas");
 if(it.vid){m.src=it.vid.currentSrc||it.vid.src;m.muted=true;m.playsInline=true;m.preload="auto"}else{m.width=it.cv.width;m.height=it.cv.height}
 m.style.cssText=`width:${w}px;height:${h}px;display:block;object-fit:cover`;
 p.append(m,el("span"));it.pm=m;it.pv=p;
 it.el.querySelector(".player").append(p);
 tr.classList.add("hold");
 requestAnimationFrame(()=>p.classList.add("on"));
}
function pvClose(it,tr){
 tr.classList.remove("hold");
 const p=it.pv;it.pv=it.pm=null;if(!p)return;
 p.classList.remove("on");setTimeout(()=>p.remove(),200);
}
function scrub(it,tr,f){
 it.bar.style.width=f*100+"%";
 const tm=f*durOf(it);
 if(!it.vid){it.t=tm;draw(it.cv,it.v,tm)}
 const p=it.pv;if(!p)return;
 const pr=it.el.querySelector(".player").getBoundingClientRect(),r=tr.getBoundingClientRect(),half=p.offsetWidth/2;
 p.style.left=Math.max(half+8,Math.min(pr.width-half-8,r.left-pr.left+f*r.width))+"px";
 p.lastChild.textContent=fmtT(tm);
 if(it.vid){const m=it.pm;if(m.readyState>0)m.currentTime=tm;else m.onloadedmetadata=()=>{m.currentTime=tm}}else draw(it.pm,it.v,tm);
}
feed.addEventListener("pointerdown",e=>{
 const tr=e.target.closest(".track");if(!tr)return;
 const i=+tr.closest(".slide").dataset.i,it=items[i];
 let on=false,x=e.clientX;const x0=x;
 const pos=()=>{const r=tr.getBoundingClientRect();return Math.max(0,Math.min(1,(x-r.left)/r.width))};
 const st=()=>{if(on)return;on=true;it.scrub=true;if(it.vid)it.vid.pause();pvOpen(it,tr);scrub(it,tr,pos())};
 const mv=ev=>{x=ev.clientX;if(!on&&Math.abs(x-x0)>5)st();if(on)scrub(it,tr,pos())};
 const tm=setTimeout(st,120);
 const end=()=>{
  clearTimeout(tm);removeEventListener("pointermove",mv);removeEventListener("pointerup",end);removeEventListener("pointercancel",end);
  if(!on)return;
  seek(i,tr.getBoundingClientRect(),x);pvClose(it,tr);it.scrub=false;
  if(it.vid&&!it.paused)it.vid.play().catch(()=>{});
 };
 addEventListener("pointermove",mv);addEventListener("pointerup",end);addEventListener("pointercancel",end);
});
feed.addEventListener("contextmenu",e=>{if(e.target.closest(".track"))e.preventDefault()});
function heart(it,e){
 const p=it.el.querySelector(".player"),r=p.getBoundingClientRect(),h=el("div","hp");
 h.innerHTML=ic("heart");h.style.left=e.clientX-r.left+"px";h.style.top=e.clientY-r.top+"px";
 p.append(h);setTimeout(()=>h.remove(),700);
}
let last=0;
function tick(ts){
 requestAnimationFrame(tick);
 const dt=Math.min((ts-last)/1000,.1);last=ts;
 const it=items[cur];if(!it)return;
 if(it.vid){const d=durOf(it);if(d&&!it.scrub)it.bar.style.width=Math.min(1,it.vid.currentTime/d)*100+"%";return}
 if(it.paused||it.scrub)return;
 it.t+=dt;draw(it.cv,it.v,it.t);it.bar.style.width=(it.t%12)/12*100+"%";
}

function like(i,on){const id=V[i].id;S.liked[id]=on?true:!S.liked[id];persist();upd(i)}
// Remembered on this device, by username.
function follow(i){
 const u=V[i].user;if(V[i].own)return;
 if(S.follow[u])delete S.follow[u];else S.follow[u]=1;
 persist();V.forEach((v,k)=>{if(v.user==u)upd(k)});toast((S.follow[u]?"Following ":"Unfollowed ")+u);
}
function close(){sh.hidden=true;side.classList.remove("open")}
function openSheet(title,...body){pt.textContent=title;pl.hidden=pf.hidden=true;pc.replaceChildren(...body);sh.append(panel);side.classList.remove("open");sh.hidden=false;pb.scrollTop=0}
let mn;
function closeMenu(){if(mn){mn.remove();mn=null}}
document.addEventListener("pointerdown",e=>{if(mn&&!mn.contains(e.target)&&!e.target.closest(".more,.pick"))closeMenu()});
feed.addEventListener("scroll",closeMenu,{passive:true});
function menu(i,b){popup(b,[["share","Share",()=>share(i)],V[i].own?["trash","Delete",()=>remove(i)]:["flag","Report",()=>report(i)]])}
function popup(b,list){
 if(mn&&mn.from==b){closeMenu();return}
 closeMenu();
 const r=b.getBoundingClientRect();mn=el("div","menu");mn.from=b;
 list.forEach(([k,t,fn])=>{const m=el("button","",t);m.insertAdjacentHTML("afterbegin",ic(k));m.onclick=()=>{closeMenu();fn()};mn.append(m)});
 document.body.append(mn);
 if(r.left>mn.offsetWidth+16)mn.style.right=innerWidth-r.left+8+"px";else mn.style.left=r.right+8+"px";
 mn.style.top=Math.max(8,Math.min(r.top,innerHeight-mn.offsetHeight-8))+"px";
}
async function share(i){
 const v=V[i],text=[v.user+(v.cap?" – "+v.cap:""),v.link].filter(Boolean).join("\n"),d={title:"Video feed",text,url:location.href.split("#")[0]+"#"+v.id};
 // A video kept on this device has no public address: share the file itself.
 if(v.blob){
  const type=v.blob.type.split(";")[0]||"video/mp4",f=new File([v.blob],"video."+(/webm/.test(type)?"webm":/quicktime/.test(type)?"mov":"mp4"),{type});
  try{if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title:d.title,text});return}}catch(e){if(e.name=="AbortError")return}
  const a=el("a");a.href=v.src;a.download=f.name;a.click();toast("Video downloaded");return;
 }
 try{if(navigator.share){await navigator.share(d);return}}catch(e){if(e.name=="AbortError")return}
 try{await navigator.clipboard.writeText(d.url);toast("Link copied");return}catch(e){}
 const inp=el("input");inp.readOnly=true;inp.value=d.url;inp.style.cssText="width:100%;box-sizing:border-box;padding:10px;margin:12px 0;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--fg);font:inherit";
 openSheet("Share",inp);inp.select();
}
async function remove(i){
 const v=V[i];if(!confirm("Delete this video? This can’t be undone."))return;
 try{await Store.remove(v)}catch(e){console.error(e);return toast("Couldn’t delete the video. Please try again.")}
 V.splice(V.indexOf(v),1);["liked","saved","flag","cm","cl"].forEach(k=>delete S[k][v.id]);persist();
 close();render();feed.scrollTop=Math.min(i,V.length-1)*feed.clientHeight;toast("Video deleted");
}
mob.onchange=close;
// Comments made in this browser. Older ones could hold only an image: nothing to show anymore.
const own=v=>(S.cm[v.id]||[]).filter(c=>c.t);
function commentEl(v,c,k){
 c=Array.isArray(c)?{u:c[0],t:c[1]}:c;k=c.id||k;
 const row=el("div","cm"),d=el("div","cmt"),h=el("button","cl"),t=c.t||"",urls=Links.find(t).slice(0,2);
 const heart=()=>{const on=!!(S.cl[v.id]||{})[k];h.innerHTML=ic("heart")+(on?"<span>1</span>":"");h.classList.toggle("on",on);h.setAttribute("aria-pressed",on)};
 h.setAttribute("aria-label","Like this comment");heart();
 h.onclick=()=>{const l=S.cl[v.id]=S.cl[v.id]||{};if(l[k])delete l[k];else l[k]=1;persist();heart()};
 d.append(el("b","","@"+c.u));
 if(!(urls.length==1&&Links.norm(t)==urls[0]))d.append(el("span","",Links.short(t,urls)));
 urls.forEach(u=>d.append(Links.card(u)));
 row.append(avatar(c.u,c.p),d,h);
 return row;
}
let cmTok=0;
function comments(i){
 const v=V[i],tok=++cmTok;
 let list=v.remote?null:v.cm.concat(own(v));
 const who=el("div","who"),nm=el("input"),inp=el("input");nm.placeholder="Username";nm.maxLength=24;nm.value=S.name||"";nm.autocapitalize="none";nm.setAttribute("aria-label","Username");
 inp.placeholder="Add a comment or paste a link…";inp.maxLength=1000;inp.setAttribute("aria-label","Your comment");
 const btn=el("button","","Post");
 const show=()=>{
  if(tok!=cmTok)return;
  if(!list){pt.textContent="Comments";pc.replaceChildren(el("div","empty","Loading…"));return}
  pt.textContent=list.length+(list.length==1?" comment":" comments");
  pc.replaceChildren(...(list.length?list.map((c,k)=>commentEl(v,c,k)):[el("div","empty","No comments yet. Start the conversation.")]));
 };
 const send=async()=>{
  const t=inp.value.trim();if(!t||btn.disabled||!list)return;
  const c={u:cleanName(nm.value),t,p:S.pic||""};
  if(v.remote){
   btn.disabled=true;
   try{c.id=await Store.comment(v,c)}catch(e){console.error(e);btn.disabled=false;return toast("Couldn’t post the comment. Please try again.")}
   btn.disabled=false;v.n++;
  }else (S.cm[v.id]=S.cm[v.id]||[]).push(c);
  list.push(c);if(nm.value.trim())S.name=c.u;
  inp.value="";persist();show();pb.scrollTop=1e9;upd(V.indexOf(v));
 };
 btn.onclick=send;inp.onkeydown=e=>{if(e.key=="Enter"&&!e.isComposing)send()};
 const lk=v.link&&Links.card(v.link,{title:v.linkTitle,image:v.linkImage});pl.hidden=!lk;pl.replaceChildren();
 // The link is shown like a first comment by the video's author, without a like button.
 if(lk){const row=el("div","cm"),d=el("div","cmt");d.append(el("b","",v.user),lk);row.append(avatar(v.user,v.pic),d);pl.append(row)}
 who.append(face(),nm);pf.replaceChildren(who,inp,btn);pf.hidden=false;show();
 if(v.remote)Store.comments(v).then(l=>{list=l||[];v.n=list.length;show();const k=V.indexOf(v);if(k>=0)upd(k)}).catch(e=>{console.error(e);if(tok==cmTok)pc.replaceChildren(el("div","empty","Couldn’t load the comments. Close and try again."))});
 if(mob.matches){sh.append(panel);side.classList.remove("open");sh.hidden=false}else{side.append(panel);sh.hidden=true;side.classList.add("open")}
 pb.scrollTop=0;
}
function report(i){
 const v=V[i];
 if(S.flag[v.id]){toast("You already reported this video.");return}
 openSheet("Report this video",...["Inappropriate content","Harassment or hate","Spam or scam","Violence","Misinformation","Other"].map(r=>{
  const b=el("button","reason",r);
  b.onclick=async()=>{
   if(v.remote)try{await Store.report(v,r)}catch(e){console.error(e);return toast("Couldn’t send the report. Please try again.")}
   S.flag[v.id]=r;persist();close();toast("Thanks, your report has been sent.");
  };
  return b;
 }));
}

feed.addEventListener("click",e=>{
 const s=e.target.closest(".slide");if(!s||e.target.closest(".lk"))return;
 const i=+s.dataset.i,a=e.target.closest(".act"),tr=e.target.closest(".track");
 if(tr){seek(i,tr.getBoundingClientRect(),e.clientX);return}
 if(a){
  const k=a.dataset.k,id=V[i].id;
  if(k=="like")like(i);
  else if(k=="follow")follow(i);
  else if(k=="save"){S.saved[id]=!S.saved[id];persist();upd(i);toast(S.saved[id]?"Video saved":"Removed from saved")}
  else if(k=="cmt")comments(i);
  else menu(i,a);
 }else if(e.target.closest(".player")){
  const it=items[i],n=performance.now();
  if(n-(it.tapT||0)<300&&(it.tap||it.dbl)){clearTimeout(it.tap);it.tap=0;it.dbl=1;it.tapT=n;like(i,true);heart(it,e)}
  else{it.dbl=0;it.tapT=n;it.tap=setTimeout(()=>{it.tap=0;setP(it,!it.paused)},300)}
 }
});

sh.addEventListener("click",e=>{if(e.target===sh)close()});
$("#x").onclick=close;
addEventListener("keydown",e=>{if(e.key=="Escape"){close();closeMenu()}});

const published=v=>({likes:0,cm:[],...v});
function addVideo(v){V.unshift(published(v));close();render();feed.scrollTop=0}

async function start(){
 snd();requestAnimationFrame(tick);
 if(!CONFIG.demos)V.length=0;
 try{V.unshift(...(await Store.all()).map(published))}
 catch(e){console.error(e);if(Store.shared)toast("Couldn’t load the published videos. Reload to try again.")}
 render();
 const i=V.findIndex(v=>v.id==location.hash.slice(1));if(i>0)feed.scrollTop=i*feed.clientHeight;
}
