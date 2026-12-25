/* Góc học tập: dùng được khi không có mạng. Trang lưu sẵn; clip chỉ lưu khi bấm tải. Mọi nội dung đều đã mã hoá.
   Tệp chính (app.bin, app_basic.bin) nằm ở kho riêng gh-bin, khóa theo mã trong ver.json (12 byte đầu của tệp):
   mã không đổi thì không tải lại, đổi vỏ không mất tệp, bản cũ chỉ bị xóa khi bản mới đã lưu xong. */
const VER="2300bb888d",APP="gh-app-"+VER,FONT="gh-font",CLIP="gh-clips",BIN="gh-bin",NGHE="gh-nghe",NGHE_TOI_DA=60;
const CORE=["./","index.html","manifest.webmanifest","icon-192.png","icon-512.png","apple-touch-icon.png","favicon.png"];
const CHINH=["app.bin","app_basic.bin"],GOC=new URL("./",self.location).href;
self.addEventListener("install",e=>{e.waitUntil(caches.open(APP).then(c=>c.addAll(CORE.map(u=>new Request(u,{cache:"no-cache"}))).then(()=>c.add(new Request("py.html",{cache:"no-cache"})).catch(()=>{}))).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil((async()=>{
 const ks=(await caches.keys()).filter(k=>k.startsWith("gh-app-")&&k!==APP);
 let don=true;for(const k of ks)try{await chuyen(k)}catch(x){don=false}
 if(don)await Promise.all(ks.map(k=>caches.delete(k)));   /* chưa dời được tệp chính thì để kho cũ lại, lần sau dời tiếp */
 await self.clients.claim()})());
 setTimeout(()=>giuSan().catch(()=>{}),1500)});   /* để ngoài waitUntil: tải lâu mà giữ activate thì trang phải chờ */
self.addEventListener("message",e=>{const m=e.data;if(m&&m.t==="gh-giu"&&CHINH.includes(m.f))e.waitUntil(giuSan(m.f).catch(()=>{}))});

/* ---- kho .bin ---- */
const khoa=(f,h)=>GOC+f+"?h="+h;
const ma=b=>[...new Uint8Array(b,0,12)].map(x=>x.toString(16).padStart(2,"0")).join("");
async function cacBan(f){const c=await caches.open(BIN);return (await c.keys()).filter(r=>r.url.startsWith(GOC+f+"?h="))}
async function banCu(f){const c=await caches.open(BIN),k=await cacBan(f);return k.length?c.match(k[k.length-1]):caches.match(GOC+f,{ignoreSearch:true})}
async function coBan(f,h){return (await caches.open(BIN)).match(khoa(f,h))}
async function cat(f,b){const h=ma(b),c=await caches.open(BIN),k=khoa(f,h);
 if(!await c.match(k)){await c.put(k,new Response(b,{headers:{"Content-Type":"application/octet-stream","Content-Length":String(b.byteLength)}}));
  if(!await c.match(k))throw new Error("chưa lưu được")}
 for(const r of await cacBan(f))if(r.url!==k)await c.delete(r);return h}
/* dời tệp chính mà sw.js đời trước để trong kho gh-app-… */
async function chuyen(k){const c=await caches.open(k);for(const f of CHINH){if((await cacBan(f)).length)continue;const r=await c.match(GOC+f,{ignoreSearch:true});
 if(r&&r.ok){const b=await r.arrayBuffer();if(b.byteLength>12)await cat(f,b)}}}
async function docVer(han){const t=new AbortController(),h=setTimeout(()=>t.abort(),han);
 try{const r=await fetch(GOC+"ver.json?t="+Date.now(),{cache:"no-store",signal:t.signal});return r.ok?await r.json():null}catch(x){return null}finally{clearTimeout(h)}}
/* tải một bản, dùng chung một lượt tải cho mọi nơi đang chờ. Trả về {b,h,luu} */
const dangTai=new Map(),khongLuu=new Set();
function tai(f,h){const k=f+"|"+(h||"");if(dangTai.has(k))return dangTai.get(k);
 const p=(async()=>{const lay=async(u,cache)=>{const r=await fetch(u,{cache});if(!r.ok)throw new Error("net");const b=await r.arrayBuffer(),n=+r.headers.get("content-length");
   if(b.byteLength<13||(n&&!r.headers.get("content-encoding")&&n!==b.byteLength))throw new Error("thiếu");return b};
  let b=await lay(GOC+f,"no-cache");if(h&&ma(b)!==h){try{b=await lay(khoa(f,h),"no-store")}catch(x){}}   /* máy chủ trung gian còn giữ bản cũ thì xin lại theo mã */
  const that=ma(b);let luu=true;if(h&&that!==h&&(await cacBan(f)).length)luu=false;else try{await cat(f,b)}catch(x){luu=false;khongLuu.add(f+that)}
  return {b,h:that,luu}})().finally(()=>dangTai.delete(k));
 dangTai.set(k,p);return p}
async function baoMoi(){(await self.clients.matchAll({includeUncontrolled:true})).forEach(c=>c.postMessage({t:"gh-updated"}))}
/* giữ sẵn: các tệp máy này đang dùng, cộng bản cơ bản để vẫn mở được khi tài khoản hết hạn */
async function giuSan(f){const v=await docVer(8000);if(!v)return;const ds=[];
 if(f)ds.push(f);for(const x of CHINH)if(!ds.includes(x)&&(x==="app_basic.bin"||(await cacBan(x)).length))ds.push(x);
 for(const x of ds){const h=v[x];if(!h||await coBan(x,h)||khongLuu.has(x+h))continue;const cu=(await cacBan(x)).length>0;
  try{const r=await tai(x,h);if(cu&&r.luu&&r.h===h&&x===ds[0])await baoMoi()}catch(e){}}}
const cho=(p,ms)=>Promise.race([p,new Promise((_,x)=>setTimeout(()=>x(new Error("slow")),ms))]);
async function traBin(e,f){const v=await docVer(3000),h=v&&v[f];
 if(h){const co=await coBan(f,h);if(co)return co}
 const cu=await banCu(f);if(cu&&!h)return cu;
 const t=tai(f,h);
 const ra=r=>new Response(r.b,{headers:{"Content-Type":"application/octet-stream"}});
 if(!cu)return t.then(ra,()=>Response.error());
 try{return ra(await cho(t,5000))}catch(x){   /* mạng chậm: mở bản đã có, bản mới tải tiếp ở nền, lưu xong mới mời cập nhật */
  e.waitUntil(t.then(r=>r.luu&&r.h===h?baoMoi():0).catch(()=>{}));return cu}}
/* trang hỏi mã bản mới: bản mới chưa về tới máy thì trả mã đang có và tải ở nền, để khi mời cập nhật là bấm vào có ngay */
async function traVer(e,req){let r;try{r=await fetch(req,{cache:"no-store"})}catch(x){return new Response("{}",{status:503})}
 if(!r.ok)return r;let v;try{v=await r.clone().json()}catch(x){return r}
 let doi=false;for(const f of CHINH){const h=v[f];if(!h||khongLuu.has(f+h))continue;const ks=await cacBan(f);if(!ks.length||await coBan(f,h))continue;
  v[f]=new URL(ks[ks.length-1].url).searchParams.get("h");doi=true;e.waitUntil(tai(f,h).then(x=>x.luu&&x.h===h?baoMoi():0).catch(()=>{}))}
 return doi?new Response(JSON.stringify(v),{headers:{"Content-Type":"application/json"}}):r}
/* bài nghe, giọng đọc (.bin ở các kho phụ): mạng trước, giữ những bài vừa nghe, không mất khi đổi vỏ */
async function traNghe(e,req){const c=await caches.open(NGHE),k=req.url.split("?")[0];
 const net=fetch(req,{cache:"no-cache"});
 try{const r=await cho(net,5000);if(!r.ok)throw new Error("bad");if(r.status===200){const b=r.clone();e.waitUntil(c.put(k,b).then(async()=>{const ks=await c.keys();for(const x of ks.slice(0,Math.max(0,ks.length-NGHE_TOI_DA)))await c.delete(x)}).catch(()=>{}))}return r}
 catch(x){const hit=await c.match(k);if(hit){net.catch(()=>{});return hit}return net}}

self.addEventListener("fetch",e=>{const req=e.request;if(req.method!=="GET")return;const u=new URL(req.url);
 if(u.origin===location.origin&&u.pathname.includes("/clips/")){e.respondWith(caches.open(CLIP).then(async c=>(await c.match(u.href))||fetch(req)));return}
 if(/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)){e.respondWith(caches.open(FONT).then(async c=>{const hit=await c.match(req);if(hit)return hit;try{const r=await fetch(req);if(r.ok||r.type==="opaque")c.put(req,r.clone());return r}catch(x){return Response.error()}}));return}
 if(u.origin!==location.origin)return;
 const duong=u.origin+u.pathname,ten=duong.startsWith(GOC)?duong.slice(GOC.length):null;
 if(ten==="ver.json"){e.respondWith(traVer(e,req));return}
 if(CHINH.includes(ten)){e.respondWith(traBin(e,ten));return}
 if(/seed\.bin$/.test(u.pathname))return;
 if(/\.bin$/.test(u.pathname)){e.respondWith(traNghe(e,req));return}
 if(/users\.json$/.test(u.pathname)){e.respondWith(fetch(req,{cache:"no-store"}).then(r=>{if(r.ok){const b=r.clone();caches.open(APP).then(c=>c.put("users.json",b))}return r}).catch(()=>caches.open(APP).then(c=>c.match("users.json")).then(h=>h||new Response("{}",{status:503}))));return}
 /* trang vỏ: mạng trước, quá 5 giây hoặc mất mạng thì dùng bản đã lưu. py.html và tệp khác không bao giờ được ghi vào chỗ của index.html */
 if(req.mode==="navigate"){const key=ten===""?"index.html":ten||duong;
  e.respondWith((async()=>{const c=await caches.open(APP);const net=fetch(req,{cache:"no-cache"});
   try{const r=await cho(net,5000);if(r&&r.ok){if(!r.redirected&&r.type!=="opaqueredirect"){const b=r.clone();e.waitUntil(c.put(key,b).catch(()=>{}))}return r}if(r&&(r.type==="opaqueredirect"||r.status===404))return r;throw new Error("bad")}
   catch(x){const hit=await c.match(key,{ignoreSearch:true});if(hit){net.catch(()=>{});return hit}return net}})());return}
 e.respondWith((async()=>{const c=await caches.open(APP);const hit=await c.match(req,{ignoreSearch:true});
  const net=fetch(req).then(r=>{if(r.status===200){const b=r.clone();c.put(req,b).catch(()=>{})}return r}).catch(()=>null);
  if(hit){e.waitUntil(net);return hit}return (await net)||new Response("",{status:503})})())});
