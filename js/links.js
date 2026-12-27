// Link cards: a link in, a 16:8 card with the page's own image, title and address out.
// A static site can't read other sites' HTML, so the preview comes from:
//   1. the link itself when it points to an image
//   2. YouTube's own oEmbed endpoint
//   3. r.jina.ai (20 requests/min per visitor, no key)
//   4. api.microlink.io (a few requests/day per visitor, no key), which can also screenshot pages without an image
// If all of them fail, the card stays plain grey.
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
 const URLS=/(?:https?:\/\/|www\.)[^\s<>"]+/gi,TAIL=/[.,;:!?)\]]+$/;
 function find(text){
  return[...new Set(((text||"").match(URLS)||[]).map(u=>norm(u.replace(TAIL,""))).filter(Boolean))];
 }
 // Site name only: "www.", "m." and a language prefix (en.wikipedia.org) are dropped. Other subdomains
 // stay, they can belong to someone else than the main site (name.github.io, bt.co.uk…).
 function site(u){
  return new URL(u).hostname.replace(/^(www\d?|m|mobile)\.(?=.+\.)/,"").replace(/^(en|fr|de|es|it|pt|nl|ja|jp|ko|zh|ru|us|uk)\.(?=[^.]{4,}\.(com|org|net|tv)$)/,"");
 }
 // Text with the given links shortened to their site name.
 function short(text,urls){
  return text.replace(URLS,m=>{const k=m.replace(TAIL,""),u=norm(k);return urls.includes(u)?site(u)+m.slice(k.length):m});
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
  const gone=st>=400;
  const src=[m["og:image"],m["og:image:url"],m["twitter:image"],m["twitter:image:src"]].flat().find(Boolean);
  return{title:[m["og:title"]].flat()[0]||d.title,image:src&&img(src,d.finalUrl||d.url||u),live:st>=200&&st<300,gone,final:d.finalUrl};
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

 // saved: title and image kept with a published video. Only the page's status is looked up then,
 // so visitors never use up the few microlink requests they have per day.
 async function load(u,saved){
  const o=new URL(u);let title=saved&&saved.title,image=saved&&saved.image,live=false,end;
  // Unknown or dangerous domain: load nothing from it.
  if(await safe(o.hostname).catch(()=>true)===false)return{title:"",image:null,ok:false};
  for(const step of [direct,youtube,jina("direct"),jina("browser"),microlink]){
   try{
    const p=await step(u,o);if(!p)continue;
    // Some pages answer with an age check first: trust the title of the source that has the image.
    if(!image&&p.image){image=p.image;title=p.title||title}else title=title||p.title;
    if(p.live){live=true;end=p.final||end}
    if(image||p.gone)break;
   }catch(e){}
  }
  const r={title:String(title||"").slice(0,140),image:image||null,ok:false,at:Date.now()};
  try{r.ok=live&&await trusted(u,end)}catch(e){}
  if(r.image)remember(u,r);
  return r;
 }
 function preview(u,saved){
  if(cache[u]&&Date.now()-cache[u].at<FRESH)return Promise.resolve(cache[u]);
  if(!pending.has(u))pending.set(u,load(u,saved).finally(()=>pending.delete(u)));
  return pending.get(u);
 }

 function card(link,saved){
  const u=norm(link);if(!u)return null;
  const a=el("a","lk wait"),t=el("span","lkt"),b=el("b"),s=el("span","lku");
  const name=x=>{if(x)b.textContent=a.title=x};
  a.href=u;a.target="_blank";a.rel="noopener noreferrer nofollow";
  s.append(el("span","",site(u)));t.append(b,s);a.append(t);name(saved&&saved.title);
  const put=src=>new Promise(ok=>{
   const i=new Image();i.alt="";i.referrerPolicy="no-referrer";
   i.onload=()=>{a.prepend(i);a.classList.remove("wait");ok(true)};i.onerror=()=>ok(false);i.src=src;
  });
  (async()=>{
   const kept=saved&&saved.image&&img(saved.image);
   const has=!!kept&&await put(kept),p=await preview(u,has?{title:saved.title,image:kept}:null);
   if(!has){name(p.title);if(p.image)await put(p.image)}
   if(p.ok){
    const k=el("span","ok");k.innerHTML=ic("ok");k.title="Link checked: the page answers over https and its site isn’t on Cloudflare’s malware or phishing list";
    k.setAttribute("role","img");k.setAttribute("aria-label","Link checked");s.append(k);
   }
  })().catch(()=>{}).then(()=>a.classList.remove("wait"));
  return a;
 }
 return{norm,find,short,card,preview};
})();
