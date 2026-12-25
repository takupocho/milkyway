/* StarChase：アプリ本体（この場所の index.html）を端末に残し、圏外でも開けるようにする。
   使い方：名前を sw.js にして index.html と同じ場所に置く。地図や写真には触らない。
   新しい版は裏で確かめて保存し、次に開いたときに切り替わる。?new を付けて開くと必ず通信する。 */
const STORE="starchase-app-1",HOME=new URL("./",self.registration.scope).href;
self.addEventListener("install",()=>self.skipWaiting());
self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()));
const tag=r=>(r.headers.get("etag")||r.headers.get("last-modified")||"").replace(/^W\//,"");
const say=async m=>{for(const c of await self.clients.matchAll({includeUncontrolled:true}))c.postMessage(m);};
/* よその場所にある部品：書体・地図の部品・天の川の写真 */
const PART=/^https:\/\/(?:fonts\.googleapis\.com\/css2|fonts\.gstatic\.com\/|unpkg\.com\/leaflet@|cdn\.eso\.org\/images\/screen\/eso0932a\.jpg$)/;
async function part(url){
  const c=await caches.open(STORE),had=await c.match(url);if(had)return had;
  const r=await fetch(url,{mode:"cors",credentials:"omit"});if(r.ok&&r.status===200)await c.put(url,r.clone());return r;
}
let busy=null;
async function save(cache){   /* 全部届いたことを確かめてから入れ替える */
  const r=await fetch(HOME,{cache});if(!r.ok)throw new Error("status "+r.status);
  const mark=tag(r),b=await r.blob(),end=await b.slice(-200).text();
  if(b.size<1e6||!/<\/html>\s*$/i.test(end))throw new Error("short");
  const c=await caches.open(STORE);
  await c.put(HOME,new Response(b,{headers:{"content-type":"text/html; charset=utf-8","x-tag":mark}}));
}
function check(){
  return busy||(busy=(async()=>{
    try{
      const c=await caches.open(STORE),had=await c.match(HOME);
      if(!had){await save("force-cache");await say({type:"kept"});return;}
      await say({type:"kept"});
      const h=await fetch(HOME,{method:"HEAD",cache:"no-store"});
      if(h.ok&&tag(h)&&tag(h)!==had.headers.get("x-tag")){await save("no-cache");await say({type:"kept",fresh:true});}
    }catch(e){}
  })().finally(()=>{busy=null;}));
}
self.addEventListener("message",e=>{if(e.data&&e.data.type==="keep")e.waitUntil(check().then(()=>Promise.all((e.data.parts||[]).filter(u=>PART.test(u)).map(u=>part(u).catch(()=>{})))));});
self.addEventListener("fetch",e=>{
  if(e.request.method==="GET"&&PART.test(e.request.url)){e.respondWith(part(e.request.url).catch(()=>fetch(e.request)));return;}
  if(e.request.mode!=="navigate")return;
  const u=new URL(e.request.url),at=u.origin+u.pathname;
  if(at!==HOME&&at!==HOME+"index.html"||u.searchParams.has("new"))return;
  e.respondWith((async()=>{
    try{const r=await(await caches.open(STORE)).match(HOME);if(r)return r;}catch(x){}
    return fetch(e.request);
  })());
});
