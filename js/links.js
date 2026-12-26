// Link banners: a link in, a wide banner with the page's own image, title and address out.
// A static site can't read other sites' HTML, so the preview comes from:
//   1. the link itself when it points to an image
//   2. YouTube's own oEmbed endpoint
//   3. r.jina.ai (20 requests/min per visitor, no key)
//   4. api.microlink.io (a few requests/day per visitor, no key), which can also screenshot pages without an image
// If all of them fail, the banner stays plain grey.
// The check mark means: https, the page answered without an error, and its domain isn't on
// Cloudflare's malware and phishing list. When any of that can't be confirmed, there is no mark.
const Links=(()=>{
 const KEY="fv-links2",KEEP=80,FRESH=3*864e5;
 let cache={};
 try{Object.assign(cache,JSON.parse(localStorage.getItem(KEY)||"{}"))}catch(e){}
 const pending=new Map();

 function remember(u,p){
  delete cache[u];cache[u]=p;
  const k=Object.keys(cache);k.slice(0,Math.max(0,k.length-KEEP)).forEach(x=>delete cache[x]);
  try{localStorage.setItem(KEY,JSON.stringify(cache))}catch(e){}
 }

 // "example.com/x" → "https://example.com/x"; anything that isn't a web address → null
 function norm(s){
  s=(s||"").trim();if(!s||/\s/.test(s))return null;
  if(!/^https?:\/\//i.test(s))s="https://"+s;
  try{const o=new URL(s);return /^[^.].*\.[^.]{2,}$/.test(o.hostname)&&!o.username?o.href:null}catch(e){return null}
 }
 function find(text){
  const m=(text||"").match(/(?:https?:\/\/|www\.)[^\s<>"]+/gi)||[];
  return[...new Set(m.map(u=>norm(u.replace(/[.,;:!?)\]]+$/,""))).filter(Boolean))];
 }

 const img=(u,base)=>{try{const o=new URL(u,base);if(!/^https?:$/.test(o.protocol))return null;o.protocol="https:";return o.href}catch(e){return null}};
 const get=async(u,headers)=>{
  const r=await fetch(u,{headers,credentials:"omit",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(12000)});
  if(!r.ok)throw new Error(r.status);
  return r.json();
 };
 const loads=src=>new Promise(ok=>{const i=new Image();i.referrerPolicy="no-referrer";i.onload=()=>ok(i.naturalWidth);i.onerror=()=>ok(0);i.src=src});

 async function direct(u,o){
  if(/\.(png|jpe?g|gif|webp|avif)$/i.test(o.pathname)&&await loads(u))return{title:decodeURIComponent(o.pathname.split("/").pop()),image:u,live:true};
 }
 async function youtube(u,o){
  const h=o.hostname.replace(/^(www|m|music)\./,"");
  const id=h=="youtu.be"?o.pathname.slice(1,12):h=="youtube.com"?o.searchParams.get("v")||(o.pathname.match(/^\/(?:shorts|live|embed)\/([\w-]{11})/)||[])[1]:null;
  if(!id||!/^[\w-]{11}$/.test(id))return;
  let d={},live=true;try{d=await get("https://www.youtube.com/oembed?format=json&url="+encodeURIComponent("https://www.youtube.com/watch?v="+id))}catch(e){live=false}
  // The 16:9 sizes. When the big one doesn't exist, YouTube answers with a 120px placeholder.
  const t=`https://i.ytimg.com/vi/${id}/`;
  return{title:d.title||"YouTube",image:t+(await loads(t+"maxresdefault.jpg")>120?"maxresdefault.jpg":"mqdefault.jpg"),live};
 }
 const jina=engine=>async u=>{
  const d=(await get("https://r.jina.ai/"+u,{Accept:"application/json","X-Engine":engine,"X-Target-Selector":"title"})).data||{},m=d.metadata||{},st=d.httpStatus;
  // Refused rather than missing (bot protection…): let the next source try.
  if(st>=400&&st!=404&&st!=410)throw new Error(st);
  const src=[m["og:image"],m["og:image:url"],m["twitter:image"],m["twitter:image:src"]].flat().find(Boolean);
  return{title:[m["og:title"]].flat()[0]||d.title,image:src&&img(src,d.finalUrl||d.url||u),live:st>=200&&st<300,final:d.finalUrl};
 };
 async function microlink(u){
  const d=(await get("https://api.microlink.io/?screenshot=true&url="+encodeURIComponent(u))).data||{};
  return{title:d.title,image:img((d.image||d.screenshot||{}).url),live:d.statusCode>=200&&d.statusCode<300,final:d.url};
 }

 // This DNS server answers 0.0.0.0 for domains known for malware or phishing. It only sees the domain name.
 async function safe(host){
  const d=await get("https://security.cloudflare-dns.com/dns-query?type=A&name="+encodeURIComponent(host),{Accept:"application/dns-json"});
  return d.Status===0&&!(d.Answer||[]).some(a=>a.data=="0.0.0.0");
 }
 async function trusted(u,end){
  const all=[u,end||u].map(x=>new URL(x));
  if(all.some(o=>o.protocol!="https:"))return false;
  return(await Promise.all([...new Set(all.map(o=>o.hostname))].map(safe))).every(Boolean);
 }

 async function load(u){
  const o=new URL(u);let title,image,live=false,end;
  // Unknown or dangerous domain: load nothing from it.
  if(await safe(o.hostname).catch(()=>true)===false)return{title:"",image:null,ok:false};
  for(const step of [direct,youtube,jina("direct"),jina("browser"),microlink]){
   try{
    const p=await step(u,o);if(!p)continue;
    title=title||p.title;image=p.image;
    if(p.live){live=true;end=p.final||end}
    if(image)break;
   }catch(e){}
  }
  const r={title:String(title||"").slice(0,140),image:image||null,ok:false,at:Date.now()};
  try{r.ok=live&&await trusted(u,end)}catch(e){}
  if(r.image)remember(u,r);
  return r;
 }
 function preview(u){
  if(cache[u]&&Date.now()-cache[u].at<FRESH)return Promise.resolve(cache[u]);
  if(!pending.has(u))pending.set(u,load(u).finally(()=>pending.delete(u)));
  return pending.get(u);
 }

 function card(link){
  const u=norm(link);if(!u)return null;
  let shown=u.replace(/^https?:\/\/(www\.)?/,"").replace(/\/$/,"");try{shown=decodeURI(shown)}catch(e){}
  const a=el("a","lk wait"),t=el("span","lkt"),b=el("b","",new URL(u).hostname.replace(/^www\./,"")),s=el("span","lku");
  a.href=u;a.target="_blank";a.rel="noopener noreferrer nofollow";
  s.append(el("span","",shown));t.append(b,s);a.append(t);
  preview(u).then(p=>{
   if(p.title)b.textContent=p.title;
   if(p.ok){
    const k=el("span","ok");k.innerHTML=ic("ok");k.title="Link checked: the page answers over https and its site isn’t on Cloudflare’s malware or phishing list";
    k.setAttribute("role","img");k.setAttribute("aria-label","Link checked");s.append(k);
   }
   if(p.image)return new Promise(ok=>{
    const i=new Image();i.alt="";i.referrerPolicy="no-referrer";
    i.onload=()=>{a.prepend(i);ok()};i.onerror=ok;i.src=p.image;
   });
  }).catch(()=>{}).then(()=>a.classList.remove("wait"));
  return a;
 }
 return{norm,find,card};
})();
