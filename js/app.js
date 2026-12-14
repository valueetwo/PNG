

(()=>{
"use strict";
const $=id=>document.getElementById(id);
const $$=sel=>Array.from(document.querySelectorAll(sel));
const baseVideos=[
  ["Cara Login ke Sistem","6:12","6 menit 12 detik","Login"],
  ["Cara Membuat Laporan","6:30","6 menit 30 detik","Laporan"],
  ["Tutorial Penggunaan Sistem","8:45","8 menit 45 detik","Penggunaan Sistem"],
  ["Manajemen Data","7:12","7 menit 12 detik","Manajemen Data"],
  ["Pengaturan Akun","5:45","5 menit 45 detik","Akun"],
  ["Keamanan Data","6:23","6 menit 23 detik","Keamanan"],
  ["Backup & Restore Data","9:15","9 menit 15 detik","Backup"],
  ["Membuat Pengguna Baru","5:18","5 menit 18 detik","Pengguna"],
  ["Mengatur Hak Akses","7:05","7 menit 5 detik","Akses"],
  ["Export Data ke Excel","4:52","4 menit 52 detik","Data"],
  ["Import Data","6:41","6 menit 41 detik","Data"],
  ["Membuat Dashboard","10:08","10 menit 8 detik","Dashboard"],
  ["Membuat Notifikasi","5:36","5 menit 36 detik","Notifikasi"],
  ["Pengaturan Profil","4:27","4 menit 27 detik","Profil"]
];
const CATEGORIES=["ADMIN","GAMES","QRIS","CLOUDFRONT"];

const DEFAULT_FAQ=[
  {question:"Bagaimana cara login?",answer:"Gunakan akun yang sudah diberikan lalu masuk melalui halaman login."},
  {question:"Lupa kata sandi?",answer:"Hubungi admin atau gunakan alur pemulihan akun yang tersedia."}
];
const DEFAULT_Notes=[
  {title:"Notes Pengelolaan Data",content:"Alur dasar input, pemeriksaan, dan pembaruan data."},
  {title:"Notes Backup",content:"Langkah pencadangan data secara berkala."}
];
const KEY="png-dashboard-ui-v3";
let saved={}; try{saved=JSON.parse(localStorage.getItem(KEY)||"{}")}catch(e){}
function makeBaseVideo(v,i){const a=[...v];a._baseKey=`base-${i}`;a._isBase=true;a._description="";a._thumb="";a._videoUrl="";a._language="Indonesia";a._tags=[];return a}
function videoFromRow(r){const a=[r.title,r.duration||"5:00",r.duration_label||r.duration||"5:00",r.category||"Tutorial"];a._id=r.id;a._baseKey=r.base_key||"";a._remote=true;a._description=r.description||"";a._thumb=r.thumbnail_url||"";a._videoUrl=r.video_url||"";a._language=r.language||"Indonesia";a._tags=Array.isArray(r.tags)?r.tags:[];return a}
let videos=Array.isArray(saved.videos)&&saved.videos.length?saved.videos:baseVideos.map(makeBaseVideo);
let materials=Array.isArray(saved.materials)?saved.materials:[];
let faqs=Array.isArray(saved.faqs)?saved.faqs:[...DEFAULT_FAQ];
let Notes=Array.isArray(saved.Notes)&&saved.Notes.length?saved.Notes:[...DEFAULT_Notes];
let favorites=new Set(saved.favorites||[]), playlist=new Set(saved.playlist||[]), history=saved.history||[];
let active=Math.min(Number.isInteger(saved.active)?saved.active:3,videos.length-1);
let playing=false, elapsed=0, timer=null, muted=false, subtitle=false, dragMoved=false;
let isAdmin=false, isOwner=false, currentSession=null, currentRole="viewer", authMode="login", sb=null, editingVideoIndex=null, editingMaterialIndex=null, editingFaqIndex=null, editingNotesIndex=null;
// Read-only bridge used by existing AI Support database reader.
for(const [key,get] of Object.entries({sb:()=>sb,isAdmin:()=>isAdmin,currentSession:()=>currentSession})){if(!Object.getOwnPropertyDescriptor(window,key))Object.defineProperty(window,key,{get,configurable:false});}
function persist(){try{localStorage.setItem(KEY,JSON.stringify({videos,materials,faqs,Notes,favorites:[...favorites],playlist:[...playlist],history,active}))}catch(e){/* private/blocked storage: UI tetap jalan */}}
function say(msg){const t=$("toast"); if(!t)return; t.textContent=msg;t.classList.add("show");clearTimeout(t._timer);t._timer=setTimeout(()=>t.classList.remove("show"),1800)}
function secs(t){const a=String(t||"0:00").split(":").map(Number);return (a[0]||0)*60+(a[1]||0)}
function clock(s){s=Math.max(0,Math.floor(s));return Math.floor(s/60)+":"+String(s%60).padStart(2,"0")}
function showPage(id){
  if(id==="ai-support"&&!isAdmin){say("AI Support hanya dapat dilihat Admin dan Owner");id="dashboard";}
  if(id==="Notes"&&!isAdmin){say("Notes hanya dapat dilihat Admin dan Owner");id="dashboard";}
  $$(".nav button[data-page]").forEach(b=>b.classList.toggle("active",b.dataset.page===id));
  $$(".page-view").forEach(p=>p.classList.toggle("active",p.id===id));
  const info=document.querySelector(".info"); if(info)info.style.display=id==="dashboard"?"block":"none";
  const layout=document.querySelector(".layout"); if(layout)layout.classList.toggle("content-mode",id!=="dashboard");
  if(id==="tutorial")renderTutorial(); if(id==="faq")renderFAQ(); if(id==="Notes")renderNotes(); if(id==="kategori")renderCategories(); if(id==="favorit")renderListPage("favorit"); if(id==="playlist")renderListPage("playlist"); if(id==="riwayat")renderListPage("riwayat"); if(id==="pengguna")renderUserManagement(); if(id==="activity-log")renderActivityLogs();
  if(id==="tambah-konten")selectTab("video");
  if(id==="dashboard")requestAnimationFrame(()=>{centerCard(active,false);updateCoverFlow()});
}
window.showPage=showPage;
$$(".nav button[data-page]").forEach(b=>b.addEventListener("click",()=>showPage(b.dataset.page)));
function parseVideoSource(url){
  const raw=String(url||"").trim(); if(!raw)return null;
  try{
    const u=new URL(raw,location.href); const host=u.hostname.replace(/^www\./,"").toLowerCase();
    if(host==="youtu.be"){const id=u.pathname.split("/").filter(Boolean)[0];if(id)return {type:"youtube",src:`https://www.youtube.com/embed/${encodeURIComponent(id)}?rel=0`}}
    if(host.endsWith("youtube.com")){
      let id=u.searchParams.get("v");
      if(!id){const parts=u.pathname.split("/").filter(Boolean);if(["embed","shorts","live"].includes(parts[0]))id=parts[1]}
      if(id)return {type:"youtube",src:`https://www.youtube.com/embed/${encodeURIComponent(id)}?rel=0`};
    }
    if(host.endsWith("vimeo.com")){const id=u.pathname.split("/").filter(Boolean).find(x=>/^\d+$/.test(x));if(id)return {type:"vimeo",src:`https://player.vimeo.com/video/${id}`}}
    if(/\.(mp4|webm|ogg|mov)(\?|#|$)/i.test(u.pathname+u.search+u.hash))return {type:"file",src:u.href};
    return {type:"file",src:u.href};
  }catch(_){return null}
}
function youtubeThumbnailFromUrl(url){
  const raw=String(url||"").trim(); if(!raw)return "";
  try{
    const u=new URL(raw,location.href); const host=u.hostname.replace(/^www\./,"").toLowerCase();
    let id="";
    if(host==="youtu.be")id=u.pathname.split("/").filter(Boolean)[0]||"";
    else if(host.endsWith("youtube.com")){
      id=u.searchParams.get("v")||"";
      if(!id){const parts=u.pathname.split("/").filter(Boolean);if(["embed","shorts","live"].includes(parts[0]))id=parts[1]||""}
    }
    return id?`https://i.ytimg.com/vi/${encodeURIComponent(id)}/hqdefault.jpg`:"";
  }catch(_){return ""}
}
function effectiveVideoThumb(v){return String(v?._thumb||"").trim()||youtubeThumbnailFromUrl(v?._videoUrl||"")}

function renderRealVideo(v){
  const player=$("mainPlayer")||document.querySelector(".player"), layer=$("mediaLayer"); if(!player||!layer)return;
  const src=parseVideoSource(v?._videoUrl||""); layer.innerHTML=""; player.classList.toggle("has-real-media",!!src);
  if(!src)return;
  if(src.type==="youtube"||src.type==="vimeo"){
    const f=document.createElement("iframe");f.src=src.src;f.title=v?.[0]||"Video";f.allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";f.allowFullscreen=true;layer.appendChild(f);
  }else{
    const vid=document.createElement("video");vid.src=src.src;vid.controls=true;vid.playsInline=true;vid.preload="metadata";layer.appendChild(vid);
  }
}
function setActive(i,center=true,recordHistory=true){
  if(!videos.length)return; active=Math.max(0,Math.min(i,videos.length-1)); elapsed=0; playing=false; clearInterval(timer);
  const v=videos[active]; if($("heroTitle"))$("heroTitle").textContent=v[0]; if($("infoTitle"))$("infoTitle").textContent=v[0]; if($("duration"))$("duration").textContent=v[2]||v[1]; if($("category"))$("category").textContent=v[3]||"Tutorial";
  if($("infoDesc"))$("infoDesc").textContent=v._description||("Panduan "+String(v[0]).toLowerCase()+" pada sistem PNG Dashboard.");
  if($("materialTargetVideo"))$("materialTargetVideo").textContent=v[0]; if($("playBtn"))$("playBtn").textContent="▶"; renderRealVideo(v);
  if(recordHistory) history=[active,...history.filter(x=>x!==active)].slice(0,20); persist(); updatePlayer(); renderMaterialsMini(); refreshFavButtons();
  if(center)centerCard(active,true);
}
function esc(x){return String(x??"").replace(/[&<>\"]/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[m]))}

const loopCopies=3;
let realCount=videos.length;
let carouselCopies=1;
let carouselMiddleCopy=0;
let carouselRaf=0;

function renderCarousel(){
  const scroller=$("scroller");
  if(!scroller)return;
  realCount=videos.length;
  // 1–3 video tampil sesuai jumlah aslinya. Loop 3-copy baru aktif saat koleksi sudah cukup banyak.
  carouselCopies=1;
  carouselMiddleCopy=0;
  scroller.classList.toggle("single-video",realCount===1);
  scroller.closest(".related")?.classList.toggle("single-related",realCount===1);
  scroller.innerHTML="";
  for(let copy=0;copy<carouselCopies;copy++){
    videos.forEach((v,i)=>{
      const card=document.createElement("article");
      card.className="card";
      card.dataset.real=i;
      const thumb=effectiveVideoThumb(v);
      card.innerHTML=`<div class="thumb${thumb?" has-image":""}"><span class="duration">${esc(v[1])}</span></div><h4>${esc(v[0])}</h4><p>${esc(v[3]||"Video tutorial")}</p><div class="card-actions"><button class="mini-btn fav-btn" type="button">☆ Favorit</button><button class="mini-btn list-btn" type="button">＋ Playlist</button></div><div class="card-admin-actions"><button class="mini-btn edit-btn admin-card-btn" type="button">✏ Edit</button><button class="mini-btn delete-btn admin-card-btn" type="button">🗑 Hapus</button></div>`;
      if(thumb){
        const thumbEl=card.querySelector(".thumb");
        thumbEl.style.backgroundImage=`linear-gradient(#0003,#0003),url(${JSON.stringify(thumb)})`;
      }
      card.addEventListener("click",e=>{
        if(e.target.closest("button"))return;
        if(!carouselHasMoved){
          setActive(i,false,true);
          if(window.innerWidth>760){
            rebalanceCarouselAround(i);
          }else{
            centerRealCard(i,true);
          }
        }
      });
      scroller.appendChild(card);
    });
  }
  refreshFavButtons();
  requestAnimationFrame(()=>{rebalanceCarouselAround(active);updateCoverFlow()});
}

function cardStep(){
  const scroller=$("scroller");
  const cards=[...scroller.children];
  if(cards.length<2)return 196;
  return cards[1].offsetLeft-cards[0].offsetLeft;
}
function getRealCard(realIndex){
  const scroller=$("scroller");
  return scroller?.querySelector(`.card[data-real="${realIndex}"]`)||null;
}
function jumpToMiddleCopy(realIndex){
  const scroller=$("scroller");
  if(!scroller||!realCount)return;
  const card=getRealCard(realIndex);
  if(!card)return;
  scroller.scrollLeft=card.offsetLeft-(scroller.clientWidth-card.offsetWidth)/2;
}
function centerRealCard(realIndex,smooth=false){
  const scroller=$("scroller");
  if(!scroller||!realCount)return;
  const card=getRealCard(realIndex);
  if(!card)return;
  const left=card.offsetLeft-(scroller.clientWidth-card.offsetWidth)/2;
  scroller.scrollTo({left,behavior:smooth?"smooth":"auto"});
}
function centerCard(i,smooth=true){centerRealCard(i,smooth)}
function rebalanceCarouselAround(realIndex){
  const scroller=$("scroller");
  if(!scroller||realCount<2)return;
  const cards=[...scroller.querySelectorAll(".card")];
  if(cards.length!==realCount)return;
  const byReal=new Map(cards.map(c=>[+c.dataset.real,c]));
  const middle=Math.floor(realCount/2);
  for(let pos=0;pos<realCount;pos++){
    const idx=(realIndex-middle+pos+realCount*4)%realCount;
    const card=byReal.get(idx);
    if(card)scroller.appendChild(card);
  }
  requestAnimationFrame(()=>{centerRealCard(realIndex,false);updateCoverFlow()});
}
function normalizeLoop(){
  const scroller=$("scroller");
  if(!scroller||!realCount||carouselCopies===1)return;
  const step=cardStep();
  const oneSet=step*realCount;
  if(!oneSet)return;
  if(scroller.scrollLeft<oneSet*.45)scroller.scrollLeft+=oneSet;
  else if(scroller.scrollLeft>oneSet*1.55)scroller.scrollLeft-=oneSet;
}
function updateCoverFlow(){
  const scroller=$("scroller");
  if(!scroller)return;
  cancelAnimationFrame(carouselRaf);
  carouselRaf=requestAnimationFrame(()=>{
    // Jangan ubah video aktif saat Dashboard sedang tersembunyi.
    // Ini mencegah Cover Flow lama menimpa video yang baru dipilih
    // dari Tutorial/Kategori/Riwayat/Favorit/Playlist/Search.
    if(!$("dashboard")?.classList.contains("active"))return;
    if(realCount===1){
      const only=scroller.querySelector(".card");
      if(only){only.style.transform="none";only.style.opacity="1";only.style.filter="none";only.style.zIndex="1";}
      return;
    }
    const outer=scroller.getBoundingClientRect();
    const center=outer.left+outer.width/2;
    let closestCard=null,best=Infinity;
    [...scroller.children].forEach(card=>{
      const r=card.getBoundingClientRect();
      const d=(r.left+r.width/2-center)/190;
      const ad=Math.abs(d);
      if(ad<best){best=ad;closestCard=card}
      const compactDesktop=window.innerWidth>760;
      const scale=compactDesktop?Math.max(.84,1.14-ad*.12):Math.max(.90,1.08-ad*.08);
      const lift=compactDesktop?Math.max(0,24-ad*10):Math.max(0,14-ad*7);
      const opacity=Math.max(.52,1-ad*.14);
      const rotate=Math.max(-10,Math.min(10,d*-4));
      card.style.transform=`translateY(${-lift}px) scale(${scale}) rotateY(${rotate}deg)`;
      card.style.opacity=opacity;
      card.style.filter=ad<.55?"brightness(1.14)":"brightness(.84)";
      card.style.zIndex=String(Math.max(1,30-Math.round(ad*5)));
    });
    if(closestCard){
      const real=+closestCard.dataset.real;
      if(real!==active)setActive(real,false,false);
    }
  });
}

let carouselDrag=false,carouselTouchDragging=false,carouselStartX=0,carouselStartScroll=0,carouselPointer=null,carouselHasMoved=false;
function setupDrag(){
  const scroller=$("scroller");
  if(!scroller||scroller.dataset.dragReady==="1")return;
  scroller.dataset.dragReady="1";
  scroller.addEventListener("dragstart",e=>e.preventDefault());
  scroller.addEventListener("scroll",()=>{
    updateCoverFlow();
    const step=cardStep(),oneSet=step*realCount;
    if(!carouselDrag&&!carouselTouchDragging&&oneSet&&(scroller.scrollLeft<oneSet*.18||scroller.scrollLeft>oneSet*1.82))normalizeLoop();
  },{passive:true});
  scroller.addEventListener("wheel",e=>{
    if(Math.abs(e.deltaY)>Math.abs(e.deltaX)){
      scroller.scrollLeft+=e.deltaY*2.0;
      e.preventDefault();
      updateCoverFlow();
    }
  },{passive:false});
  scroller.addEventListener("pointerdown",e=>{
    if(e.target.closest("button,a,input,select,textarea"))return;
    if(e.button!==undefined&&e.button!==0)return;
    carouselDrag=true;carouselHasMoved=false;dragMoved=false;
    carouselPointer=e.pointerId;carouselStartX=e.clientX;carouselStartScroll=scroller.scrollLeft;
    scroller.style.cursor="grabbing";
    [...scroller.children].forEach(c=>c.style.cursor="grabbing");
    try{scroller.setPointerCapture(e.pointerId)}catch(_e){}
  });
  scroller.addEventListener("pointermove",e=>{
    if(!carouselDrag||(carouselPointer!==null&&e.pointerId!==carouselPointer))return;
    const dx=e.clientX-carouselStartX;
    if(Math.abs(dx)>2){carouselHasMoved=true;dragMoved=true}
    scroller.scrollLeft=carouselStartScroll-dx*1.7;
    updateCoverFlow();
    if(carouselHasMoved&&e.cancelable)e.preventDefault();
  });

  // iPhone/iPad Safari: touch fallback supaya carousel benar-benar bisa diswipe.
  let touchDrag=false,touchStartX=0,touchStartY=0,touchStartScroll=0,touchMoved=false;
  scroller.addEventListener("touchstart",e=>{
    if(e.touches.length!==1||e.target.closest("button,a,input,select,textarea"))return;
    const t=e.touches[0];touchDrag=true;carouselTouchDragging=true;touchMoved=false;
    touchStartX=t.clientX;touchStartY=t.clientY;touchStartScroll=scroller.scrollLeft;
  },{passive:true});
  scroller.addEventListener("touchmove",e=>{
    if(!touchDrag||e.touches.length!==1)return;
    const t=e.touches[0],dx=t.clientX-touchStartX,dy=t.clientY-touchStartY;
    if(Math.abs(dx)<=Math.abs(dy))return;
    if(Math.abs(dx)>3){touchMoved=true;carouselHasMoved=true;dragMoved=true}
    scroller.scrollLeft=touchStartScroll-dx;
    updateCoverFlow();
    if(e.cancelable)e.preventDefault();
  },{passive:false});
  const finishTouch=()=>{
    if(!touchDrag)return;touchDrag=false;carouselTouchDragging=false;
    if(touchMoved){updateCoverFlow();rebalanceCarouselAround(active);history=[active,...history.filter(x=>x!==active)].slice(0,20);persist();}
    setTimeout(()=>{touchMoved=false;carouselHasMoved=false;dragMoved=false},100);
  };
  scroller.addEventListener("touchend",finishTouch,{passive:true});
  scroller.addEventListener("touchcancel",finishTouch,{passive:true});

  function finishDrag(e){
    if(!carouselDrag)return;
    carouselDrag=false;
    if(carouselPointer!==null){try{scroller.releasePointerCapture(carouselPointer)}catch(_e){}}
    carouselPointer=null;
    scroller.style.cursor="grab";
    [...scroller.children].forEach(c=>c.style.cursor="grab");
    updateCoverFlow();
    if(carouselHasMoved){rebalanceCarouselAround(active);
      history=[active,...history.filter(x=>x!==active)].slice(0,20);persist();
      setTimeout(()=>{carouselHasMoved=false;dragMoved=false},80);
    }
  }
  scroller.addEventListener("pointerup",finishDrag);
  scroller.addEventListener("pointercancel",finishDrag);
  scroller.addEventListener("lostpointercapture",finishDrag);
  scroller.addEventListener("click",e=>{
    if(carouselHasMoved){e.preventDefault();e.stopPropagation();carouselHasMoved=false;dragMoved=false}
  },true);
}

function updatePlayer(){const v=videos[active];if(!v)return;if($("playerTime"))$("playerTime").textContent=clock(elapsed)+" / "+v[1];if($("playerProgress"))$("playerProgress").style.width=(elapsed/Math.max(1,secs(v[1]))*100)+"%"}
$("playBtn")?.addEventListener("click",()=>{playing=!playing;$("playBtn").textContent=playing?"❚❚":"▶";clearInterval(timer);if(playing)timer=setInterval(()=>{elapsed++;if(elapsed>=secs(videos[active][1])){elapsed=0;playing=false;clearInterval(timer);$("playBtn").textContent="▶"}updatePlayer()},1000)});
$("playerTrack")?.addEventListener("click",e=>{const r=$("playerTrack").getBoundingClientRect();elapsed=Math.round(Math.max(0,Math.min(1,(e.clientX-r.left)/r.width))*secs(videos[active][1]));updatePlayer()});
$("volumeBtn")?.addEventListener("click",()=>{muted=!muted;$("volumeBtn").textContent=muted?"🔇":"🔊";say(muted?"Suara dimatikan":"Suara diaktifkan")});
$("settingsBtn")?.addEventListener("click",e=>{e.stopPropagation();$("settingsMenu")?.classList.toggle("show")});document.addEventListener("click",e=>{if(!e.target.closest(".settings-wrap"))$("settingsMenu")?.classList.remove("show")});
$("resolutionSelect")?.addEventListener("change",e=>say("Resolusi: "+e.target.value));
$("subtitleBtn")?.addEventListener("click",()=>{subtitle=!subtitle;$("subtitleStatus").textContent=subtitle?"Aktif":"Mati";$("subtitleOverlay")?.classList.toggle("on",subtitle)});
$("fullscreenBtn")?.addEventListener("click",async()=>{const p=document.querySelector(".player");try{if(!document.fullscreenElement)await p.requestFullscreen();else await document.exitFullscreen()}catch(e){say("Fullscreen tidak didukung browser ini")}});
function toggleFav(i){
  if(!currentSession){setAuthMode("login");openAuth("Login atau daftar akun untuk menambahkan video ke Favorit.");return;}
  favorites.has(i)?favorites.delete(i):favorites.add(i);
  persist();refreshFavButtons();renderListPageIfOpen();
  say(favorites.has(i)?"Ditambahkan ke Favorit":"Dihapus dari Favorit");
}
function togglePlaylist(i){
  if(!currentSession){setAuthMode("login");openAuth("Login atau daftar akun untuk menambahkan video ke Playlist.");return;}
  playlist.has(i)?playlist.delete(i):playlist.add(i);
  persist();refreshFavButtons();renderListPageIfOpen();
  say(playlist.has(i)?"Ditambahkan ke Playlist":"Dihapus dari Playlist");
}
function refreshFavButtons(){
 $$("#scroller .card").forEach(c=>{const i=+c.dataset.real;const f=c.querySelector(".fav-btn"),p=c.querySelector(".list-btn");if(f)f.textContent=favorites.has(i)?"★ Favorit":"☆ Favorit";if(p)p.textContent=playlist.has(i)?"✓ Playlist":"＋ Playlist"});
 if($("playerFavStatus"))$("playerFavStatus").textContent=favorites.has(active)?"★":"☆";if($("playerPlaylistStatus"))$("playerPlaylistStatus").textContent=playlist.has(active)?"✓":"＋";
}
$("playerFavBtn")?.addEventListener("click",()=>toggleFav(active));$("playerPlaylistBtn")?.addEventListener("click",()=>togglePlaylist(active));
function renderListPageIfOpen(){const p=document.querySelector(".page-view.active");if(p&&["favorit","playlist","riwayat"].includes(p.id))renderListPage(p.id)}
function videoRows(indices,includeMaterials=false){
  if(!indices.length)return `<div class="page-empty">Belum ada data.</div>`;
  return `<div class="doc-list">${indices.map(i=>{
    const v=videos[i];if(!v)return "";
    const subs=materials.filter(m=>(m.videoTitle||m.video_title)===v[0]);
    const thumb=effectiveVideoThumb(v);
    const visual=thumb?`<div class="video-list-thumb"><img src="${esc(thumb)}" alt="${esc(v[0])}" loading="lazy"></div>`:`<div class="video-list-thumb">PNG</div>`;
    return `<div class="doc-item video-row" data-video-index="${i}">
      <div class="video-row-main">
        ${visual}
        <div class="video-row-copy">
          <h3>${esc(v[0])}</h3>
          <p>${esc(v[3])} · ${esc(v[2]||v[1])}</p>
          <div class="video-row-actions"><button class="ghost-btn open-video" type="button" data-i="${i}">Buka</button><button class="ghost-btn fav-video" type="button" data-i="${i}">${favorites.has(i)?"★ Favorit":"☆ Favorit"}</button><button class="ghost-btn list-video" type="button" data-i="${i}">${playlist.has(i)?"✓ Playlist":"＋ Playlist"}</button><button class="ghost-btn edit-video admin-only" type="button" data-i="${i}">✏ Edit</button><button class="ghost-btn delete-video admin-only" type="button" data-i="${i}">🗑 Hapus</button></div>
        </div>
      </div>
      ${includeMaterials?`<div class="video-materials"><div class="video-materials-title">Sub Materi (${subs.length})</div>${subs.length?subs.map(m=>{const mi=materials.indexOf(m);return `<div class="video-submaterial"><div><strong>${esc(m.title)}</strong><small>${esc(m.category||"Materi")}</small></div><div class="video-row-actions" style="margin-top:0"><button class="ghost-btn open-material" type="button" data-i="${mi}">Buka</button><button class="ghost-btn edit-material admin-only" type="button" data-i="${mi}">✏ Edit</button><button class="ghost-btn delete-material admin-only" type="button" data-i="${mi}">🗑 Hapus</button></div></div>`}).join(""):`<small style="color:#7f8892">Belum ada sub materi.</small>`}</div>`:""}
    </div>`
  }).join("")}</div>`
}
function wireRows(root){/* click ditangani oleh event delegation global agar tetap aktif setelah render ulang */}
function renderTutorial(){const root=$("tutorial");if(!root)return;root.innerHTML=`<div class="page-toolbar"><div><h2>Tutorial Video</h2><p class="lead" style="margin:4px 0 0">Daftar video tutorial beserta sub materi masing-masing.</p></div><button class="admin-add admin-only" id="openAddVideo" type="button">＋ Tambah Video + Materi</button></div>${videoRows(videos.map((_,i)=>i),true)}`;root.querySelector("#openAddVideo")?.addEventListener("click",()=>openTambah("video"));root.querySelectorAll(".open-material").forEach(b=>b.onclick=()=>openMaterial(+b.dataset.i))}
function renderListPage(id){const root=$(id);if(!root)return;let arr=[],title="";if(id==="favorit"){arr=[...favorites];title="Favorit"}if(id==="playlist"){arr=[...playlist];title="Playlist Saya"}if(id==="riwayat"){arr=history.filter(i=>videos[i]);title="Riwayat"}root.innerHTML=`<h2>${title}</h2><p class="lead">${id==="riwayat"?"Tutorial yang terakhir dibuka.":"Koleksi video pilihanmu."}</p>${videoRows(arr)}`;wireRows(root)}
function populateCategorySelects(){
  [$("materialPageCategory"),$("newVideoCategory")].forEach(sel=>{
    if(!sel)return;
    const current=sel.value;
    sel.innerHTML='<option value="">Pilih kategori</option>'+CATEGORIES.map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join("");
    if(CATEGORIES.includes(current))sel.value=current;
  });
}
let selectedCategory="";
function renderCategories(){
  const root=$("kategori");if(!root)return;
  const selected=selectedCategory;
  const indices=selected?videos.map((v,i)=>v[3]===selected?i:-1).filter(i=>i>=0):[];
  root.innerHTML=`<h2>Kategori</h2><p class="lead">Pilih kategori untuk menampilkan video di halaman ini.</p>
    <div class="category-grid">${CATEGORIES.map(k=>{const count=videos.filter(v=>v[3]===k).length;return `<div class="category-card${selected===k?" active":""}" data-cat="${esc(k)}"><b>${esc(k)}</b><span>${count} video</span></div>`}).join("")}</div>
    ${selected?`<section class="category-results"><div class="category-results-head"><h3>${esc(selected)}</h3><span class="label">${indices.length} video</span></div>${videoRows(indices)}</section>`:""}`;
  root.querySelectorAll(".category-card").forEach(c=>c.onclick=()=>{
    selectedCategory=c.dataset.cat;
    renderCategories();
  });
}
function renderMaterialsMini(){const list=$("activeMaterialList");if(!list)return;const arr=materials.filter(m=>(m.videoTitle||m.video_title)===videos[active][0]);list.innerHTML=arr.length?`<div class="material-list-mini">${arr.map((m)=>{const idx=materials.indexOf(m);return `<div class="material-chip" data-mi="${idx}"><strong>${esc(m.title)}</strong><small>${esc(m.category||"Materi")}</small></div>`}).join("")}</div>`:`<div class="content-box" style="padding:10px"><b>Belum ada materi tertulis</b><p style="margin:3px 0 0">Klik Tambahkan materi untuk membuatnya.</p></div>`;list.querySelectorAll(".material-chip").forEach(x=>x.onclick=()=>openMaterial(+x.dataset.mi))}
function openMaterial(i){const m=materials[i];if(!m)return;$("materialDetailVideo").textContent=m.videoTitle||m.video_title||"Materi video";$("materialDetailCategory").textContent=m.category||"Materi";$("materialDetailTitle").textContent=m.title;$("materialDetailSummary").textContent=m.summary||"";$("materialDetailBody").textContent=m.content||"";showPage("materi-detail")}
$("openMaterialDetail")?.addEventListener("click",()=>{
  const i=materials.findIndex(m=>(m.videoTitle||m.video_title)===videos[active][0]);
  if(i>=0){openMaterial(i);return;}
  const v=videos[active];
  $("materialDetailVideo").textContent=v[0];
  $("materialDetailCategory").textContent=v[3]||"Tutorial";
  $("materialDetailTitle").textContent="Materi: "+v[0];
  $("materialDetailSummary").textContent="Materi tertulis untuk video ini belum ditambahkan oleh admin.";
  $("materialDetailBody").textContent="Video ini tetap dapat dipelajari dari Dashboard. Setelah admin menambahkan materi tertulis, isi lengkapnya akan tampil di halaman ini.";
  showPage("materi-detail");
});
$("materialDetailBack")?.addEventListener("click",()=>showPage("dashboard"));
function renderFAQ(){const l=$("faqList");if(!l)return;l.innerHTML=faqs.length?faqs.map((x,i)=>`<article class="doc-item clickable-doc faq-doc" tabindex="0" data-doc-index="${i}"><h3>${esc(x.question||x.q)}</h3><span class="doc-hint">Klik untuk buka jawaban</span><div class="doc-answer"><p class="faq-answer-text">${esc(x.answer||x.a)}</p>${x.important_note?`<div class="faq-important"><b>💡 Catatan penting</b><div class="faq-important-text">${esc(x.important_note)}</div></div>`:""}</div><div class="doc-admin-row"><button class="ghost-btn doc-edit-btn edit-faq admin-only" type="button" data-i="${i}">✏ Edit FAQ</button><button class="ghost-btn doc-delete-btn delete-faq admin-only" type="button" data-i="${i}">🗑 Hapus FAQ</button></div></article>`).join(""):`<div class="page-empty">Belum ada FAQ.</div>`}
function renderNotes(){const l=$("NotesList");if(!l)return;l.innerHTML=Notes.map((x,i)=>`<article class="doc-item clickable-doc Notes-doc" tabindex="0" data-doc-index="${i}"><h3>${esc(x.title)}</h3><span class="doc-hint">Klik untuk buka Notes</span><div class="doc-answer"><p class="notes-content">${esc(x.content)}</p></div><div class="doc-admin-row"><button class="ghost-btn doc-edit-btn edit-Notes admin-only" type="button" data-i="${i}">✏ Edit Notes</button><button class="ghost-btn doc-delete-btn delete-Notes admin-only" type="button" data-i="${i}">🗑 Hapus Notes</button></div></article>`).join("")}
function requireAdmin(action){if(isAdmin){action();return true}if(currentSession){say("Akun Viewer tidak punya izin Admin");return false}openAuth("Login diperlukan. Akun Viewer hanya dapat melihat konten.");return false}
async function deleteFaq(i){
  if(!isAdmin)return openAuth();
  const x=faqs[i];if(!x)return;
  if(!confirm(`Hapus FAQ “${x.question||x.q||"ini"}”?`))return;
  if(sb&&x.id){
    try{
      const {data,error}=await sb.from("faq").delete().eq("id",x.id).select("id");
      if(error)throw error;
      if(!data?.length){say("FAQ belum terhapus — cek policy DELETE Supabase");return}
      faqs.splice(i,1);persist();renderFAQ();
      await loadRemote();
      say("FAQ dihapus");
      return;
    }catch(e){console.error(e);say("Gagal menghapus FAQ: "+(e.message||"izin ditolak"));return}
  }
  faqs.splice(i,1);persist();renderFAQ();say("FAQ dihapus");
}
async function deleteMaterial(i){
  if(!isAdmin)return openAuth();
  const m=materials[i];if(!m)return;
  if(!confirm(`Hapus materi “${m.title||"ini"}”?`))return;
  if(sb&&m.id){
    try{
      const {error}=await sb.from("materials").delete().eq("id",m.id);
      if(error)throw error;
      await loadRemote();
    }catch(e){console.error(e);say("Gagal menghapus materi");return}
  }else{
    materials.splice(i,1);persist();
  }
  renderTutorial();renderMaterialsMini();
  say("Materi berhasil dihapus");
}
async function deleteNotes(i){
  if(!isAdmin)return openAuth();
  const x=Notes[i];if(!x)return;
  if(!confirm(`Hapus Notes “${x.title||"ini"}”?`))return;
  if(sb&&x.id){try{const {error}=await sb.from("Notes").delete().eq("id",x.id);if(error)throw error;await loadRemote();say("Notes dihapus");return}catch(e){console.error(e);say("Gagal menghapus Notes");return}}
  Notes.splice(i,1);persist();renderNotes();say("Notes dihapus");
}
function resetFaqForm(){
  editingFaqIndex=null;
  if($("faqQuestion"))$("faqQuestion").value="";
  if($("faqAnswer"))$("faqAnswer").value="";
  if($("faqImportantNote"))$("faqImportantNote").value="";
  if($("saveFaq"))$("saveFaq").textContent="Simpan";
}
function openFaqEditor(i){
  if(!isAdmin)return openAuth();
  const x=faqs[i];
  if(!x)return;
  editingFaqIndex=i;
  $("faqQuestion").value=x.question||x.q||"";
  $("faqAnswer").value=x.answer||x.a||"";
  if($("faqImportantNote"))$("faqImportantNote").value=x.important_note||"";
  if($("saveFaq"))$("saveFaq").textContent="✓ Simpan Perubahan";
  $("faqForm")?.classList.add("open");
  $("faqQuestion")?.focus();
  $("faqForm")?.scrollIntoView({behavior:"smooth",block:"center"});
}
$("openFaqForm")?.addEventListener("click",()=>requireAdmin(()=>{
  resetFaqForm();
  $("faqForm").classList.add("open");
}));
$("cancelFaq")?.addEventListener("click",()=>{
  resetFaqForm();
  $("faqForm")?.classList.remove("open");
});
$("saveFaq")?.addEventListener("click",async()=>{
  if(!isAdmin)return openAuth();
  const q=$("faqQuestion").value.trim();
  const a=$("faqAnswer").value.trim();
  const note=$("faqImportantNote")?.value.trim()||"";
  if(!q||!a)return say("Isi pertanyaan dan jawaban");
  const obj={question:q,answer:a,important_note:note};

  if(editingFaqIndex!==null){
    const i=editingFaqIndex;
    const old=faqs[i];
    if(!old)return resetFaqForm();

    if(sb&&old.id){
      try{
        const {error}=await sb.from("faq").update(obj).eq("id",old.id);
        if(error)throw error;
        await loadRemote();
      }catch(e){
        console.error(e);
        say("Gagal mengedit FAQ");
        return;
      }
    }else{
      faqs[i]={...old,...obj};
      persist();
    }

    resetFaqForm();
    $("faqForm")?.classList.remove("open");
    renderFAQ();
    say("FAQ berhasil diperbarui");
    return;
  }

  const rr=await remoteInsert("faq",obj);
  if(rr===false)return;
  if(rr===null){
    faqs.unshift(obj);
    persist();
  }
  resetFaqForm();
  $("faqForm").classList.remove("open");
  renderFAQ();
  say("FAQ disimpan");
});
function resetNotesForm(){
  editingNotesIndex=null;
  if($("NotesTitle"))$("NotesTitle").value="";
  if($("NotesContent"))$("NotesContent").value="";
  if($("saveNotes"))$("saveNotes").textContent="Simpan";
}
function openNotesEditor(i){
  if(!isAdmin)return openAuth();
  const x=Notes[i];
  if(!x)return;
  editingNotesIndex=i;
  $("NotesTitle").value=x.title||"";
  $("NotesContent").value=x.content||"";
  if($("saveNotes"))$("saveNotes").textContent="✓ Simpan Perubahan";
  $("NotesForm")?.classList.add("open");
  $("NotesTitle")?.focus();
  $("NotesForm")?.scrollIntoView({behavior:"smooth",block:"center"});
}
$("openNotesForm")?.addEventListener("click",()=>requireAdmin(()=>{
  resetNotesForm();
  $("NotesForm").classList.add("open");
}));
$("cancelNotes")?.addEventListener("click",()=>{
  resetNotesForm();
  $("NotesForm")?.classList.remove("open");
});
$("saveNotes")?.addEventListener("click",async()=>{
  if(!isAdmin)return openAuth();

  const title=$("NotesTitle").value.trim();
  const content=$("NotesContent").value.trim();
  if(!title||!content)return say("Isi judul dan Notes");

  const obj={title,content};

  if(editingNotesIndex!==null){
    const i=editingNotesIndex;
    const old=Notes[i];
    if(!old)return resetNotesForm();

    if(sb&&old.id){
      try{
        const {error}=await sb.from("Notes").update(obj).eq("id",old.id);
        if(error)throw error;
        await loadRemote();
      }catch(e){
        console.error(e);
        say("Gagal mengedit Notes");
        return;
      }
    }else{
      Notes[i]={...old,...obj};
      persist();
    }

    resetNotesForm();
    $("NotesForm")?.classList.remove("open");
    renderNotes();
    say("Notes berhasil diperbarui");
    return;
  }

  const rr=await remoteInsert("Notes",obj);
  if(rr===false)return;
  if(rr===null){
    Notes.unshift(obj);
    persist();
  }

  resetNotesForm();
  $("NotesForm")?.classList.remove("open");
  renderNotes();
  say("Notes disimpan");
});
function populateMaterialParentSelect(selected=""){
  const sel=$("materialParentVideo");if(!sel)return;
  sel.innerHTML='<option value="">Pilih video untuk sub materi</option>'+videos.map((v,i)=>`<option value="${i}">${esc(v[0])}</option>`).join("");
  if(selected!==""&&selected!==null&&selected!==undefined)sel.value=String(selected);
}
function resetMaterialForm(){
  editingMaterialIndex=null;
  if($("materialParentVideo"))$("materialParentVideo").disabled=false;
  populateMaterialParentSelect("");
  ["materialPageTitle","materialSummary","materialContent"].forEach(id=>{if($(id))$(id).value=""});
  if($("materialPageCategory"))$("materialPageCategory").value="";
  if($("materialAttachment"))$("materialAttachment").value="";
  if($("saveMaterial"))$("saveMaterial").innerHTML="▣ &nbsp; Simpan Materi Baru";
  $("materialEditNote")?.classList.remove("show");
  syncMaterialPreview();
}
function openMaterialEditor(i){
  if(!isAdmin)return openAuth("Login admin dulu untuk mengedit materi.");
  const m=materials[i];if(!m)return;
  editingMaterialIndex=i;
  showPage("tambah-konten");selectTab("materi");
  const parentTitle=m.videoTitle||m.video_title||"";
  const parentIndex=videos.findIndex(v=>v[0]===parentTitle);
  populateMaterialParentSelect(parentIndex>=0?parentIndex:"");
  $("materialPageTitle").value=m.title||"";
  $("materialPageCategory").value=m.category||"";
  $("materialSummary").value=m.summary||"";
  $("materialContent").value=m.content||"";
  if($("saveMaterial"))$("saveMaterial").textContent="✓ Simpan Perubahan Materi";
  $("materialEditNote")?.classList.add("show");
  syncMaterialPreview();
}
function resetVideoForm(){editingVideoIndex=null;["newVideoTitle","newVideoDescription","newVideoDuration","newVideoUrl","newVideoTags","newVideoThumbnailUrl"].forEach(id=>{if($(id))$(id).value=""});if($("newVideoCategory"))$("newVideoCategory").value="";if($("newVideoLanguage"))$("newVideoLanguage").value="Indonesia";if($("newVideoThumbnail"))$("newVideoThumbnail").value="";if($("newVideoFile"))$("newVideoFile").value="";if($("saveVideo"))$("saveVideo").innerHTML="▣ &nbsp; Simpan Video";$("videoEditNote")?.classList.remove("show");const box=$("videoThumbPreview");if(box){box.style.backgroundImage="";const sm=box.querySelector("small");if(sm)sm.textContent="Thumbnail video akan muncul di sini"}syncVideoPreview()}
function openVideoEditor(i){if(!isAdmin)return openAuth("Login admin dulu untuk mengedit video.");const v=videos[i];if(!v)return;editingVideoIndex=i;showPage("tambah-konten");selectTab("video");$("newVideoTitle").value=v[0]||"";$("newVideoCategory").value=v[3]||"";$("newVideoDescription").value=v._description||"";$("newVideoDuration").value=v[1]||"";$("newVideoLanguage").value=v._language||"Indonesia";$("newVideoUrl").value=v._videoUrl||"";$("newVideoTags").value=(v._tags||[]).join(", ");$("newVideoThumbnailUrl").value=v._thumb||"";if($("saveVideo"))$("saveVideo").textContent="✓ Simpan Perubahan";$("videoEditNote")?.classList.add("show");const box=$("videoThumbPreview");if(box&&v._thumb){box.style.backgroundImage=`linear-gradient(#0005,#0005),url("${v._thumb}")`;const sm=box.querySelector("small");if(sm)sm.textContent="Thumbnail saat ini"}syncVideoPreview()}
function openTambah(tab="video"){if(!isAdmin)return openAuth("Login admin dulu untuk menambah konten.");if(tab==="video")resetVideoForm();if(tab==="materi")resetMaterialForm();showPage("tambah-konten");selectTab(tab)}
$("addMaterialBtn")?.addEventListener("click",()=>openTambah("video"));$("contentBack")?.addEventListener("click",()=>showPage("dashboard"));$("cancelMaterial")?.addEventListener("click",()=>showPage("dashboard"));$("cancelVideo")?.addEventListener("click",()=>showPage("dashboard"));
$$("[data-content-tab]").forEach(b=>b.addEventListener("click",()=>selectTab(b.dataset.contentTab)));function selectTab(tab){$$("[data-content-tab]").forEach(b=>b.classList.toggle("active",b.dataset.contentTab===tab));$("tab-materi")?.classList.toggle("active",tab==="materi");$("tab-video")?.classList.toggle("active",tab==="video")}
function syncMaterialPreview(){if($("previewMaterialTitle"))$("previewMaterialTitle").textContent=$("materialPageTitle")?.value||"Judul Materi";if($("previewMaterialCategory"))$("previewMaterialCategory").textContent=$("materialPageCategory")?.value||"Kategori";if($("previewMaterialSummary"))$("previewMaterialSummary").textContent=$("materialSummary")?.value||"Ringkasan materi akan tampil di sini.";if($("previewMaterialContent"))$("previewMaterialContent").textContent=$("materialContent")?.value||"Isi materi akan tampil di sini."}
["materialPageTitle","materialPageCategory","materialSummary","materialContent"].forEach(id=>$(id)?.addEventListener("input",syncMaterialPreview));
$("saveMaterial")?.addEventListener("click",async()=>{
  if(!isAdmin)return openAuth();
  const parentRaw=$("materialParentVideo")?.value ?? "";
  if(parentRaw==="")return say("Pilih video induk untuk sub materi");
  const parentIndex=Number(parentRaw);
  if(!Number.isInteger(parentIndex)||!videos[parentIndex])return say("Pilih video induk untuk sub materi");
  const targetTitle=videos[parentIndex][0];
  const obj={videoTitle:targetTitle,title:$("materialPageTitle").value.trim(),category:$("materialPageCategory").value,summary:$("materialSummary").value.trim(),content:$("materialContent").value.trim()};
  if(!obj.title||!obj.category||!obj.content)return say("Judul, kategori, dan isi materi wajib diisi");
  const existing=editingMaterialIndex!==null?materials[editingMaterialIndex]:null;
  const attachment=await uploadMedia($("materialAttachment")?.files?.[0],"materials");
  const remote={video_title:obj.videoTitle,title:obj.title,category:obj.category,summary:obj.summary,content:obj.content};
  if(attachment)remote.attachment_url=attachment;
  else if(existing?.attachment_url)remote.attachment_url=existing.attachment_url;

  if(editingMaterialIndex!==null){
    if(sb&&existing?.id){
      try{const {error}=await sb.from("materials").update(remote).eq("id",existing.id);if(error)throw error;await loadRemote()}catch(e){console.error(e);say("Gagal mengubah materi");return}
    }else{
      materials[editingMaterialIndex]={...existing,...obj,attachment_url:remote.attachment_url||""};persist();
    }
    active=parentIndex;
    resetMaterialForm();
    showPage("tutorial");renderTutorial();
    say("Materi berhasil diperbarui");
    return;
  }

  const savedRemote=await remoteInsert("materials",remote);
  if(savedRemote===false)return;
  if(savedRemote===null){materials.push({...obj,attachment_url:attachment});persist()}
  active=parentIndex;
  pendingTutorialVideoTitle="";
  if($("materialParentVideo"))$("materialParentVideo").disabled=false;
  resetMaterialForm();
  showPage("tutorial");renderTutorial();
  say("Video dan materi berhasil disimpan dan sudah terhubung");
});
function formatVideoDuration(seconds){
  seconds=Math.max(0,Math.round(Number(seconds)||0));
  const h=Math.floor(seconds/3600),m=Math.floor((seconds%3600)/60),sec=seconds%60;
  return h?`${h}:${String(m).padStart(2,"0")}:${String(sec).padStart(2,"0")}`:`${m}:${String(sec).padStart(2,"0")}`;
}
function setAutoVideoDuration(seconds){
  const text=formatVideoDuration(seconds);if(!seconds||!text)return;
  if($("newVideoDuration"))$("newVideoDuration").value=text;syncVideoPreview();
}
function durationFromMediaUrl(url){
  return new Promise(resolve=>{const v=document.createElement("video");v.preload="metadata";v.muted=true;v.playsInline=true;
    const done=x=>{try{v.removeAttribute("src");v.load()}catch(_){}resolve(x||0)};
    v.onloadedmetadata=()=>done(Number.isFinite(v.duration)?v.duration:0);v.onerror=()=>done(0);v.src=url;
  });
}
let ytApiPromise=null;
function ensureYouTubeApi(){
  if(window.YT?.Player)return Promise.resolve();
  if(ytApiPromise)return ytApiPromise;
  ytApiPromise=new Promise(resolve=>{const prev=window.onYouTubeIframeAPIReady;window.onYouTubeIframeAPIReady=()=>{try{prev?.()}catch(_){}resolve()};const sc=document.createElement("script");sc.src="https://www.youtube.com/iframe_api";document.head.appendChild(sc);setTimeout(resolve,7000)});return ytApiPromise;
}
async function durationFromVideoUrl(url){
  const src=parseVideoSource(url);if(!src)return 0;
  if(src.type==="youtube"){
    const id=(src.src.match(/\/embed\/([^?]+)/)||[])[1];if(!id)return 0;
    await ensureYouTubeApi();if(!window.YT?.Player)return 0;
    return await new Promise(resolve=>{const holder=document.createElement("div");holder.style.cssText="position:fixed;left:-9999px;top:-9999px;width:1px;height:1px";document.body.appendChild(holder);let p,t=setTimeout(()=>{try{p?.destroy()}catch(_){}holder.remove();resolve(0)},8000);try{p=new YT.Player(holder,{videoId:decodeURIComponent(id),events:{onReady:e=>{clearTimeout(t);const d=e.target.getDuration()||0;try{e.target.destroy()}catch(_){}holder.remove();resolve(d)},onError:()=>{clearTimeout(t);try{p?.destroy()}catch(_){}holder.remove();resolve(0)}}})}catch(_){clearTimeout(t);holder.remove();resolve(0)}});
  }
  if(src.type==="file")return await durationFromMediaUrl(src.src);
  return 0;
}
let pendingTutorialVideoTitle="";
function syncVideoPreview(){if($("previewVideoTitle"))$("previewVideoTitle").textContent=$("newVideoTitle")?.value||"Judul Video";if($("previewVideoCategory"))$("previewVideoCategory").textContent=$("newVideoCategory")?.value||"Kategori";if($("previewVideoDuration"))$("previewVideoDuration").textContent=$("newVideoDuration")?.value||"0:00"}
function syncVideoLinkPreview(){
  const videoUrl=$("newVideoUrl")?.value||"";
  const box=document.querySelector(".video-fake-player");
  const src=parseVideoSource(videoUrl);
  if(box){
    if(!src)box.innerHTML='<div class="wave"></div><div class="wave2"></div><button type="button">▶</button>';
    else if(src.type==="youtube"||src.type==="vimeo")box.innerHTML=`<iframe src="${esc(src.src)}" title="Preview video" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen style="width:100%;height:100%;border:0"></iframe>`;
    else box.innerHTML=`<video src="${esc(src.src)}" controls playsinline style="width:100%;height:100%;object-fit:contain;background:#000"></video>`;
  }
  // Kalau link YouTube dipakai tanpa thumbnail manual, otomatis pakai cover video YouTube.
  if(!$("newVideoThumbnailUrl")?.value.trim()&&!$("newVideoThumbnail")?.files?.length){
    const autoThumb=youtubeThumbnailFromUrl(videoUrl),preview=$("videoThumbPreview");
    if(preview){
      preview.style.backgroundImage=autoThumb?`linear-gradient(#0005,#0005),url(${JSON.stringify(autoThumb)})`:"";
      const sm=preview.querySelector("small");if(sm)sm.textContent=autoThumb?"Cover otomatis dari video YouTube":"Thumbnail video akan muncul di sini";
    }
  }
}
["newVideoTitle","newVideoCategory","newVideoDuration"].forEach(id=>$(id)?.addEventListener("input",syncVideoPreview));
let durationUrlTimer=null;
$("newVideoUrl")?.addEventListener("input",()=>{syncVideoLinkPreview();clearTimeout(durationUrlTimer);durationUrlTimer=setTimeout(async()=>{const u=$("newVideoUrl")?.value.trim();if(!u)return;const d=await durationFromVideoUrl(u);if(d)setAutoVideoDuration(d)},650)});
$("newVideoThumbnail")?.addEventListener("change",e=>{const f=e.target.files?.[0];if(!f)return;const u=URL.createObjectURL(f);const box=$("videoThumbPreview");if(box){box.style.backgroundImage=`linear-gradient(#0005,#0005),url("${u}")`;box.querySelector("small").textContent=f.name}});
$("newVideoThumbnailUrl")?.addEventListener("input",e=>{const u=e.target.value.trim();const box=$("videoThumbPreview");if(box){box.style.backgroundImage=u?`linear-gradient(#0005,#0005),url("${u}")`:"";const sm=box.querySelector("small");if(sm)sm.textContent=u?"Preview dari URL":"Thumbnail video akan muncul di sini"}});
$("newVideoFile")?.addEventListener("change",e=>{const f=e.target.files?.[0];if(!f)return;say("Video dipilih: "+f.name);const u=URL.createObjectURL(f),v=document.createElement("video");v.preload="metadata";v.onloadedmetadata=()=>{setAutoVideoDuration(v.duration);URL.revokeObjectURL(u)};v.onerror=()=>URL.revokeObjectURL(u);v.src=u});
$("saveVideo")?.addEventListener("click",async()=>{
  if(!isAdmin)return openAuth();
  const title=$("newVideoTitle").value.trim(),cat=$("newVideoCategory").value,dur=$("newVideoDuration").value.trim()||"0:00",desc=$("newVideoDescription").value.trim();
  if(!title||!cat)return say("Judul dan kategori video wajib diisi");
  const old=editingVideoIndex!==null?videos[editingVideoIndex]:null;
  const oldTitle=old?.[0]||"";
  let thumbUrl=$("newVideoThumbnailUrl")?.value.trim()||old?._thumb||"",videoUrl=$("newVideoUrl")?.value.trim()||old?._videoUrl||"";
  if(!thumbUrl)thumbUrl=youtubeThumbnailFromUrl(videoUrl);
  if(sb&&isAdmin){
    const uploadedThumb=await uploadMedia($("newVideoThumbnail")?.files?.[0],"thumbnails");if(uploadedThumb)thumbUrl=uploadedThumb;
    const uploadedVideo=await uploadMedia($("newVideoFile")?.files?.[0],"videos");if(uploadedVideo)videoUrl=uploadedVideo;
  }
  const remote={title,category:cat,description:desc,duration:dur,duration_label:dur,language:$("newVideoLanguage")?.value||"Indonesia",thumbnail_url:thumbUrl,video_url:videoUrl,tags:($("newVideoTags")?.value||"").split(",").map(x=>x.trim()).filter(Boolean),is_deleted:false};
  if(editingVideoIndex!==null){
    if(old?._baseKey)remote.base_key=old._baseKey;
    if(sb&&isAdmin){
      let error=null;
      if(old?._id){({error}=await sb.from("videos").update(remote).eq("id",old._id));}
      else if(old?._baseKey){({error}=await sb.from("videos").upsert(remote,{onConflict:"base_key"}));}
      else{({error}=await sb.from("videos").insert(remote));}
      if(error){console.error(error);say("Gagal menyimpan perubahan video");return}
      if(oldTitle&&oldTitle!==title){const {error:me}=await sb.from("materials").update({video_title:title}).eq("video_title",oldTitle);if(me)console.warn(me)}
      await loadRemote();
    }else{const v=videos[editingVideoIndex];v[0]=title;v[1]=dur;v[2]=dur;v[3]=cat;v._description=desc;v._thumb=thumbUrl;v._videoUrl=videoUrl;persist();renderCarousel()}
    active=Math.max(0,Math.min(editingVideoIndex,videos.length-1));resetVideoForm();setActive(active,false,true);showPage("dashboard");say("Perubahan video disimpan");return;
  }
  if(sb&&isAdmin){const {error}=await sb.from("videos").insert(remote);if(error){console.error(error);say("Gagal menyimpan video");return}await loadRemote();active=videos.length-1}else{const a=[title,dur,dur,cat];a._description=desc;a._thumb=thumbUrl;a._videoUrl=videoUrl;a._language=remote.language;a._tags=remote.tags;videos.push(a);persist();active=videos.length-1;renderCarousel()}
  pendingTutorialVideoTitle=title;
  const exactIndex=videos.findIndex(v=>v[0]===title);
  if(exactIndex>=0)active=exactIndex;
  resetVideoForm();resetMaterialForm();showPage("tambah-konten");selectTab("materi");
  populateMaterialParentSelect(exactIndex>=0?exactIndex:active);
  if($("materialParentVideo")){ $("materialParentVideo").disabled=true; }
  if($("saveMaterial"))$("saveMaterial").innerHTML="▣ &nbsp; Simpan Video + Materi";
  say("Video sudah siap. Sekarang isi materinya lalu simpan.");
});
async function deleteVideo(i){
  if(!isAdmin)return openAuth("Login admin dulu untuk menghapus video.");
  const v=videos[i];if(!v)return;
  if(!confirm(`Hapus video “${v[0]}” beserta materi tertulisnya?`))return;
  if(sb&&isAdmin){
    let error=null;
    if(v._baseKey){const payload={base_key:v._baseKey,title:v[0],category:v[3]||"Tutorial",duration:v[1]||"5:00",duration_label:v[2]||v[1]||"5:00",is_deleted:true};if(v._id)({error}=await sb.from("videos").update(payload).eq("id",v._id));else({error}=await sb.from("videos").upsert(payload,{onConflict:"base_key"}));}
    else if(v._id){({error}=await sb.from("videos").delete().eq("id",v._id));}
    if(error){console.error(error);say("Gagal menghapus video");return}
    const {error:me}=await sb.from("materials").delete().eq("video_title",v[0]);if(me)console.warn(me);
    await loadRemote();
  }else{videos.splice(i,1);materials=materials.filter(m=>(m.videoTitle||m.video_title)!==v[0]);persist();renderCarousel()}
  active=Math.max(0,Math.min(active,videos.length-1));if(videos.length)setActive(active,false,false);say("Video dihapus");
}

const search=$("globalSearch"),results=$("searchResults");
if(search&&results){
  search.addEventListener("input",()=>{
    const q=search.value.trim().toLowerCase();
    if(!q){
      results.innerHTML="";
      results.classList.remove("show");
      return;
    }

    const found=[];

    videos.forEach((v,i)=>{
      const hay=[v?.[0],v?.[3],v?._description,...(Array.isArray(v?._tags)?v._tags:[])]
        .filter(Boolean).join(" ").toLowerCase();
      if(hay.includes(q)){
        found.push({type:"video",i,title:v?.[0]||"Video",meta:`VIDEO · ${v?.[3]||"Tutorial"}`});
      }
    });

    faqs.forEach((x,i)=>{
      const title=x?.question||x?.q||"FAQ";
      const hay=[title,x?.answer||x?.a,x?.important_note]
        .filter(Boolean).join(" ").toLowerCase();
      if(hay.includes(q)){
        found.push({type:"faq",i,title,meta:"FAQ"});
      }
    });

    if(isAdmin){
      Notes.forEach((x,i)=>{
        const title=x?.title||"Notes";
        const hay=[title,x?.content].filter(Boolean).join(" ").toLowerCase();
        if(hay.includes(q)){
          found.push({type:"Notes",i,title,meta:"Notes"});
        }
      });
    }

    const shown=found.slice(0,12);
    results.innerHTML=shown.length
      ? shown.map(x=>`<div class="search-item" data-type="${esc(x.type)}" data-i="${x.i}"><b>${esc(x.title)}</b><small>${esc(x.meta)}</small></div>`).join("")
      : `<div class="search-empty">Tidak ditemukan</div>`;
    results.classList.add("show");

    results.querySelectorAll(".search-item").forEach(item=>{
      item.onclick=()=>{
        const type=item.dataset.type;
        const i=Number(item.dataset.i);

        if(type==="video"&&videos[i]){
          setActive(i,false);
          showPage("dashboard");
        }else if(type==="faq"&&faqs[i]){
          showPage("faq");
          requestAnimationFrame(()=>{
            const card=document.querySelector(`#faqList .faq-doc[data-doc-index="${i}"]`);
            if(card){
              card.classList.add("open");
              const hint=card.querySelector(".doc-hint");
              if(hint)hint.textContent="Klik untuk tutup";
              card.scrollIntoView({behavior:"smooth",block:"center"});
            }
          });
        }else if(type==="Notes"&&Notes[i]){
          showPage("Notes");
          requestAnimationFrame(()=>{
            const card=document.querySelector(`#NotesList .Notes-doc[data-doc-index="${i}"]`);
            if(card){
              card.classList.add("open");
              const hint=card.querySelector(".doc-hint");
              if(hint)hint.textContent="Klik untuk tutup";
              card.scrollIntoView({behavior:"smooth",block:"center"});
            }
          });
        }

        search.value="";
        results.innerHTML="";
        results.classList.remove("show");
      };
    });
  });

  document.addEventListener("click",e=>{
    if(!e.target.closest(".search-wrap"))results.classList.remove("show");
  });
}
function supabaseReady(){const c=window.PNG_CONFIG||{};return !!(window.supabase&&c.supabaseUrl&&c.supabaseAnonKey&&!c.supabaseUrl.includes("YOUR_")&&!c.supabaseAnonKey.includes("YOUR_"))}
async function initSupabase(){if(sb)return;if(!supabaseReady()){if($("syncBadge"))$("syncBadge").textContent="Mode lokal";return}try{sb=window.supabase.createClient(window.PNG_CONFIG.supabaseUrl,window.PNG_CONFIG.supabaseAnonKey);const {data}=await sb.auth.getSession();await applySession(data.session);sb.auth.onAuthStateChange((_e,s)=>{setTimeout(()=>{void applySession(s)},0)});await loadRemote();if($("syncBadge"))$("syncBadge").textContent="Online"}catch(e){console.error(e);say("Supabase gagal tersambung")}}
async function applySession(session){
  currentSession=session||null; currentRole="viewer"; isAdmin=false; isOwner=false;
  if(session&&sb){
    try{const {data,error}=await sb.from("user_roles").select("role,is_owner,email,approved").eq("user_id",session.user.id).maybeSingle();if(error)throw error;if(data){currentRole=data.role||"viewer";isOwner=!!data.is_owner;const approved=isOwner||!!data.approved;isAdmin=approved&&(isOwner||currentRole==="admin")}}catch(e){console.warn("Role belum tersedia",e)}
  }
  document.body.classList.toggle("is-admin",isAdmin);document.body.classList.toggle("is-owner",isOwner);
  if($("adminAuthBtn"))$("adminAuthBtn").textContent=session?"🔓 Logout":"🔒 Login / Daftar";
  if($("adminUserLabel"))$("adminUserLabel").innerHTML=session?`${esc(session.user?.email||"User")} <span class="role-badge ${isOwner?"owner":isAdmin?"admin":""}">${isOwner?"OWNER":isAdmin?"ADMIN":"VIEWER"}</span>`:"";
  const activePage=document.querySelector(".page-view.active");
  if(["Notes","ai-support"].includes(activePage?.id)&&!isAdmin)showPage("dashboard");
  else if(["pengguna","activity-log"].includes(activePage?.id)&&!isOwner)showPage("dashboard");
  window.dispatchEvent(new Event("png-profile-session"));
}
function setAuthStatus(message,type="pending"){const el=$("authStatus");if(!el)return;el.textContent=message||"";el.className="auth-status"+(message?` show ${type}`:"")}
function friendlyAuthError(error,mode="login"){
  const raw=String(error?.message||error||"").toLowerCase();
  if(raw.includes("email not confirmed"))return "Silakan verifikasi email terlebih dahulu.";
  if(raw.includes("invalid login credentials"))return "Email atau password salah. Periksa kembali data login, atau pastikan akun sudah terdaftar.";
  if(raw.includes("user already registered")||raw.includes("already registered"))return "Email ini sudah pernah didaftarkan. Silakan gunakan tab Login.";
  if(raw.includes("password")&&raw.includes("6"))return "Password terlalu pendek. Gunakan minimal 6 karakter.";
  if(raw.includes("invalid email"))return "Format email tidak valid. Periksa kembali alamat email.";
  if(raw.includes("rate limit")||raw.includes("too many"))return "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.";
  return (mode==="register"?"Pendaftaran gagal: ":"Login gagal: ")+(error?.message||"Terjadi kesalahan. Silakan coba lagi.");
}
function setAuthMode(mode){authMode=mode==="register"?"register":"login";setAuthStatus("");$("authLoginTab")?.classList.toggle("active",authMode==="login");$("authRegisterTab")?.classList.toggle("active",authMode==="register");if($("doLogin"))$("doLogin").textContent=authMode==="login"?"Login":"Daftar";if($("authTitle"))$("authTitle").textContent=authMode==="login"?"Masuk ke PNG":"Daftar Akun Viewer";if($("authHelp"))$("authHelp").textContent=authMode==="login"?"Masuk dengan akun PNG.":"Daftar sebagai Viewer tanpa persetujuan Owner."}
function openAuth(help){setAuthStatus("");if(help&&$("authHelp"))$("authHelp").textContent=help;$("authModal")?.classList.add("show");$("authModal")?.setAttribute("aria-hidden","false")}
function closeAuth(){setAuthStatus("");$("authModal")?.classList.remove("show");$("authModal")?.setAttribute("aria-hidden","true")}
$("authLoginTab")?.addEventListener("click",()=>setAuthMode("login"));$("authRegisterTab")?.addEventListener("click",()=>setAuthMode("register"));
$("adminAuthBtn")?.addEventListener("click",async()=>{if(currentSession&&sb){await sb.auth.signOut();say("Logout berhasil");return}setAuthMode("login");openAuth(supabaseReady()?"Masuk atau daftar akun PNG.":"Supabase belum disambungkan. Isi config.js terlebih dahulu.")});$("closeAuth")?.addEventListener("click",closeAuth);$("authModal")?.addEventListener("click",e=>{if(e.target.id==="authModal")closeAuth()});
$("doLogin")?.addEventListener("click",async()=>{
  if(!supabaseReady()){setAuthStatus("Supabase belum terhubung. Periksa config.js terlebih dahulu.","error");return}
  if(!sb)await initSupabase();
  const email=$("adminEmail").value.trim(),password=$("adminPassword").value;
  if(!email||!password){setAuthStatus("Email dan password wajib diisi.","error");return}
  if(authMode==="register"){
    setAuthStatus("Mendaftarkan akun...","pending");
    const {data,error}=await sb.auth.signUp({email,password});
    if(error){setAuthStatus(friendlyAuthError(error,"register"),error.message?.toLowerCase().includes("already")?"pending":"error");return}
    if(data?.session)await sb.auth.signOut();
    setAuthStatus("Pendaftaran berhasil. Silakan login sebagai Viewer.","success");
    if($("adminPassword"))$("adminPassword").value="";
    return;
  }
  setAuthStatus("Memeriksa akun...","pending");
  const {data,error}=await sb.auth.signInWithPassword({email,password});
  if(error){setAuthStatus(friendlyAuthError(error,"login"),"error");return}
  let access=null;
  try{const res=await sb.from("user_roles").select("role,is_owner,approved").eq("user_id",data.user.id).maybeSingle();if(res.error)throw res.error;access=res.data}catch(e){console.warn(e)}
  const approved=!!(access?.is_owner||access?.approved);
  if(!approved){await sb.auth.signOut();setAuthStatus("Akses akun belum aktif. Hubungi pengelola jika kendala berlanjut.","pending");return}
  closeAuth();say(access?.is_owner?"Login berhasil sebagai Owner":access?.role==="admin"?"Login berhasil sebagai Admin":"Login berhasil sebagai Viewer");
});

async function renderActivityLogs(){
  const root=$("activityLogList");
  if(!root)return;
  if(!isOwner||!sb){
    root.innerHTML='<div class="page-empty">Hanya Owner yang dapat melihat log aktivitas.</div>';
    return;
  }
  root.innerHTML='<div class="page-empty">Memuat log...</div>';
  try{
    const {data,error}=await sb
      .from("activity_logs")
      .select("id,created_at,actor_email,actor_role,action,target_type,target_name,detail")
      .order("created_at",{ascending:false})
      .limit(200);
    if(error)throw error;
    const rows=data||[];
    root.innerHTML=rows.length?rows.map(r=>`
      <article class="doc-item">
        <h3>${esc(r.action||"Aktivitas")}${r.target_name?` — ${esc(r.target_name)}`:""}</h3>
        <p>${esc(r.detail||r.target_type||"-")}</p>
        <div class="doc-meta">${esc(r.actor_email||"akun")} · ${esc((r.actor_role||"viewer").toUpperCase())} · ${esc(new Date(r.created_at).toLocaleString("id-ID"))}</div>
      </article>
    `).join(""):'<div class="page-empty">Belum ada log aktivitas.</div>';
  }catch(e){
    console.error(e);
    root.innerHTML='<div class="page-empty">Log belum dapat dimuat. Pastikan SQL Activity Log yang sebelumnya sudah dijalankan.</div>';
  }
}
$("refreshActivityLog")?.addEventListener("click",renderActivityLogs);

async function renderUserManagement(){
  const root=$("userAdminList");if(!root)return;if(!isOwner){root.innerHTML='<div class="page-empty">Hanya pemilik dashboard yang dapat mengelola pengguna.</div>';return}
  root.innerHTML='<div class="page-empty">Memuat pengguna...</div>';
  const {data,error}=await sb.from("user_roles").select("user_id,email,role,is_owner,approved,created_at").order("created_at",{ascending:true});if(error){console.error(error);root.innerHTML='<div class="page-empty">Gagal memuat pengguna. Periksa koneksi dan izin akses.</div>';return}
  root.innerHTML=(data||[]).map(u=>{const pending=!u.is_owner&&!u.approved;const badge=u.is_owner?'<span class="role-badge owner">OWNER</span>':pending?'<span class="role-badge pending">MENUNGGU TINJAUAN</span>':u.role==="admin"?'<span class="role-badge admin">ADMIN</span>':'<span class="role-badge viewer">VIEWER</span>';const controls=u.is_owner?'':`${pending?`<button class="promote" data-user="${u.user_id}" data-role="viewer">✓ Setujui Viewer</button>`:''}<button class="promote" data-user="${u.user_id}" data-role="admin">${u.role==="admin"&&u.approved?'Admin Aktif':'Jadikan Admin'}</button>${u.approved&&u.role==="admin"?`<button class="demote" data-user="${u.user_id}" data-role="viewer">Jadikan Viewer</button>`:''}<button class="delete-user" data-delete-user="${u.user_id}" data-email="${esc(u.email||"")}">🗑 Hapus Akun</button>`;return `<div class="user-admin-row"><div><strong>${esc(u.email||u.user_id)}</strong><br><small>${pending?'Permintaan masih dalam tinjauan':u.is_owner?'Pemilik dashboard':u.role==="admin"?'Akses admin aktif':'Akses viewer aktif'}</small></div><div class="user-admin-actions">${badge}${controls}</div></div>`}).join("")||'<div class="page-empty">Belum ada pengguna.</div>';
  root.querySelectorAll("button[data-role][data-user]").forEach(b=>b.onclick=async()=>{const userId=b.dataset.user,role=b.dataset.role;if(b.textContent.trim()==="Admin Aktif")return;const msg=role==="admin"?"Setujui akun ini dan berikan izin Admin?":"Setujui akun ini sebagai Viewer?";if(!confirm(msg))return;const {error}=await sb.rpc("owner_set_user_access",{target_user_id:userId,target_role:role});if(error){console.error(error);say("Gagal mengubah izin: "+(error.message||"izin ditolak"));return}say(role==="admin"?"Akun disetujui sebagai Admin":"Akun disetujui sebagai Viewer");await renderUserManagement()});
  root.querySelectorAll("button[data-delete-user]").forEach(b=>b.onclick=async()=>{const userId=b.dataset.deleteUser,email=b.dataset.email||"akun ini";if(!confirm(`Hapus ${email} secara permanen? Akun ini tidak akan bisa login lagi.`))return;const {data,error}=await sb.rpc("owner_delete_user",{target_user_id:userId});if(error){console.error(error);say("Gagal hapus akun: "+(error.message||"izin ditolak"));return}say("Akun berhasil dihapus");await renderUserManagement()})
}
async function uploadMedia(file,folder){
  if(!file)return "";
  if(!sb||!isAdmin)return "";
  try{
    const safe=(file.name||"file").replace(/[^a-zA-Z0-9._-]+/g,"-");
    const path=`${folder}/${Date.now()}-${Math.random().toString(36).slice(2,8)}-${safe}`;
    const {error}=await sb.storage.from("png-media").upload(path,file,{upsert:false});
    if(error)throw error;
    const {data}=sb.storage.from("png-media").getPublicUrl(path);
    return data?.publicUrl||"";
  }catch(e){console.error(e);say("Upload file gagal");return ""}
}
async function remoteInsert(table,obj){if(!sb||!isAdmin)return null;try{const {error}=await sb.from(table).insert(obj);if(error)throw error;await loadRemote();return true}catch(e){console.error(e);say("Gagal simpan online — jalankan SUPABASE-UPGRADE.sql");return false}}
async function loadRemote(){if(!sb)return;try{const [v,m,f,s]=await Promise.all([sb.from("videos").select("*").order("created_at"),sb.from("materials").select("*").order("created_at"),sb.from("faq").select("*").order("created_at"),sb.from("Notes").select("*").order("created_at")]);const rows=v.data||[];const overrides=new Map(rows.filter(r=>r.base_key).map(r=>[r.base_key,r]));const merged=[];baseVideos.forEach((bv,i)=>{const key=`base-${i}`,r=overrides.get(key);if(r?.is_deleted)return;if(r){const a=videoFromRow(r);a._isBase=true;merged.push(a)}else merged.push(makeBaseVideo(bv,i))});rows.filter(r=>!r.base_key&&!r.is_deleted).forEach(r=>merged.push(videoFromRow(r)));videos=merged;if(m.data)materials=m.data.map(x=>({...x,videoTitle:x.video_title}));if(f.data)faqs=f.data;if(s.data)Notes=s.data;active=Math.min(active,Math.max(0,videos.length-1));renderCarousel();if(videos.length)setActive(active,false,false);renderFAQ();renderNotes()}catch(e){console.error(e);say("Data Supabase gagal dimuat")}}
// Event delegation tunggal: tombol yang dirender ulang tetap selalu aktif.
document.addEventListener("click",e=>{
  const nav=e.target.closest(".nav button[data-page]");
  if(nav){e.preventDefault();showPage(nav.dataset.page);return;}

  const scFav=e.target.closest("#scroller .fav-btn");
  if(scFav){e.preventDefault();e.stopPropagation();const c=scFav.closest(".card");if(c)toggleFav(+c.dataset.real);return;}
  const scList=e.target.closest("#scroller .list-btn");
  if(scList){e.preventDefault();e.stopPropagation();const c=scList.closest(".card");if(c)togglePlaylist(+c.dataset.real);return;}
  const scEdit=e.target.closest("#scroller .edit-btn");
  if(scEdit){e.preventDefault();e.stopPropagation();const c=scEdit.closest(".card");if(c)openVideoEditor(+c.dataset.real);return;}
  const scDelete=e.target.closest("#scroller .delete-btn");
  if(scDelete){e.preventDefault();e.stopPropagation();const c=scDelete.closest(".card");if(c)deleteVideo(+c.dataset.real);return;}

  const open=e.target.closest(".open-video");
  if(open){e.preventDefault();e.stopPropagation();const i=+open.dataset.i;if(videos[i]){setActive(i,false);showPage("dashboard")}return;}
  const fav=e.target.closest(".fav-video");
  if(fav){e.preventDefault();e.stopPropagation();toggleFav(+fav.dataset.i);return;}
  const list=e.target.closest(".list-video");
  if(list){e.preventDefault();e.stopPropagation();togglePlaylist(+list.dataset.i);return;}
  const edit=e.target.closest(".edit-video");
  if(edit){e.preventDefault();e.stopPropagation();openVideoEditor(+edit.dataset.i);return;}
  const del=e.target.closest(".delete-video");
  if(del){e.preventDefault();e.stopPropagation();deleteVideo(+del.dataset.i);return;}
  const material=e.target.closest(".open-material");
  if(material){e.preventDefault();e.stopPropagation();openMaterial(+material.dataset.i);return;}
  const editMaterial=e.target.closest(".edit-material");
  if(editMaterial){e.preventDefault();e.stopPropagation();openMaterialEditor(+editMaterial.dataset.i);return;}
  const deleteMaterialBtn=e.target.closest(".delete-material");
  if(deleteMaterialBtn){e.preventDefault();e.stopPropagation();deleteMaterial(+deleteMaterialBtn.dataset.i);return;}

  const editFaqBtn=e.target.closest(".edit-faq");
  if(editFaqBtn){e.preventDefault();e.stopPropagation();openFaqEditor(+editFaqBtn.dataset.i);return;}
  const deleteFaqBtn=e.target.closest(".delete-faq");
  if(deleteFaqBtn){e.preventDefault();e.stopPropagation();deleteFaq(+deleteFaqBtn.dataset.i);return;}
  const editNotesBtn=e.target.closest(".edit-Notes");
  if(editNotesBtn){e.preventDefault();e.stopPropagation();openNotesEditor(+editNotesBtn.dataset.i);return;}
  const deleteNotesBtn=e.target.closest(".delete-Notes");
  if(deleteNotesBtn){e.preventDefault();e.stopPropagation();deleteNotes(+deleteNotesBtn.dataset.i);return;}

  const faq=e.target.closest(".faq-doc");
  if(faq){faq.classList.toggle("open");const hint=faq.querySelector(".doc-hint");if(hint)hint.textContent=faq.classList.contains("open")?"Klik untuk tutup":"Klik untuk buka jawaban";return;}
  const Notes=e.target.closest(".Notes-doc");
  if(Notes){Notes.classList.toggle("open");const hint=Notes.querySelector(".doc-hint");if(hint)hint.textContent=Notes.classList.contains("open")?"Klik untuk tutup":"Klik untuk buka Notes";return;}

  const row=e.target.closest(".video-row");
  if(row && !e.target.closest("button")){const i=+row.dataset.videoIndex;if(videos[i]){setActive(i,false);showPage("dashboard")}return;}
});
document.addEventListener("keydown",e=>{
  if(e.key!=="Enter"&&e.key!==" ")return;
  const doc=e.target.closest?.(".clickable-doc");
  if(doc){e.preventDefault();doc.click();}
});

// Mobile drawer navigation — terpisah dari mesin carousel.
const mobileMenuBtn=$("mobileMenuBtn"), mobileMenuBackdrop=$("mobileMenuBackdrop");
function setMobileMenu(open){
  document.body.classList.toggle("mobile-menu-open",!!open);
  if(mobileMenuBtn){mobileMenuBtn.setAttribute("aria-expanded",open?"true":"false");mobileMenuBtn.textContent=open?"✕":"☰";}
}
mobileMenuBtn?.addEventListener("click",()=>setMobileMenu(!document.body.classList.contains("mobile-menu-open")));
mobileMenuBackdrop?.addEventListener("click",()=>setMobileMenu(false));
document.addEventListener("click",e=>{
  if(window.innerWidth<=760 && e.target.closest(".nav button[data-page]"))setMobileMenu(false);
});
document.addEventListener("keydown",e=>{if(e.key==="Escape")setMobileMenu(false)});
window.addEventListener("resize",()=>{if(window.innerWidth>760)setMobileMenu(false)});

window.addEventListener("resize",updateCoverFlow);
window.addEventListener("png-supabase-ready",initSupabase);
const PROFILE_CSS="#pngProfileMenu{position:relative;display:flex;align-items:center;gap:8px}#pngProfileMenu[hidden],#pngProfileDropdown[hidden],.png-profile-photo[hidden]{display:none!important}.png-avatar-button{display:flex;align-items:center;gap:8px;background:none;border:0;color:#fff;padding:4px}.png-avatar{display:grid;place-items:center;border-radius:50%;overflow:hidden;background:#2b161a;border:1px solid #ff5364;box-shadow:0 0 10px #f2384b66;color:#fff;font-weight:700;width:42px;height:42px;flex-shrink:0}.png-avatar img{height:100%;width:100%;object-fit:cover}.png-avatar.large{width:130px;height:130px;font-size:44px;margin:0 auto 16px}.png-profile-dropdown{position:absolute;top:calc(100% + 8px);right:0;width:190px;background:#11151b;border:1px solid #e64a59;border-radius:12px;box-shadow:0 8px 26px #000a;z-index:999;padding:6px}.png-profile-dropdown button{display:flex;align-items:center;gap:12px;width:100%;text-align:left;background:transparent;border:0;color:#fff;padding:12px;border-radius:7px;font:inherit;font-size:15px}.png-profile-dropdown button:hover{background:#482027}.png-profile-dropdown button:last-child{border-top:1px solid #353941;color:#ff7781}.png-settings-page{color:#f2f3f5}.png-settings-page h2{font-size:26px;margin:0 0 8px}.png-settings-page .png-sub{color:#bfc7d0;font-size:14px;margin:0 0 22px}.png-settings-card{background:#101419;border:1px solid #303741;border-radius:14px;padding:22px;margin:0 0 16px;min-width:0}.png-profile-layout{display:grid;grid-template-columns:210px minmax(0,1fr);gap:24px}.png-photo-section{text-align:center;padding:10px 15px;border-right:1px solid #353a42}.png-profile-fields{min-width:0;display:grid;gap:14px}.png-profile-fields label,.png-password-form label{display:block;font-size:14px;font-weight:650;margin-bottom:7px}.png-settings-page input:not([type=file]){width:100%;box-sizing:border-box;background:#0c1015;color:#f5f5f5;border:1px solid #414953;border-radius:9px;padding:12px;font-size:15px;min-width:0}.png-settings-page input[readonly]{color:#bfc7d0}.png-settings-page input:focus{outline:2px solid #f05262;outline-offset:1px}.png-profile-actions{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:8px}.png-setting-btn{border:1px solid #484e57;border-radius:9px;padding:11px 16px;background:#14191f;color:#fff;font-size:14px;font-weight:650;cursor:pointer}.png-setting-btn.primary{background:#b51224;border-color:#ff5264}.png-setting-btn:disabled{opacity:.5;cursor:wait}.png-profile-msg{font-size:14px;color:#c5d4de;min-height:18px;margin:8px 0 0;overflow-wrap:anywhere}.png-profile-msg[data-error=true]{color:#ff9299}.png-password-form{max-width:720px;display:grid;gap:14px}.png-password-row{position:relative}.png-password-row input{padding-right:80px!important}.png-password-row button{position:absolute;right:5px;top:5px;bottom:5px;border:0;border-radius:6px;background:#222933;color:#f2f2f2;padding:0 10px;font-size:12px}.png-theme-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}.png-theme-choice{display:block;text-align:left;min-width:0;background:#101419;border:1px solid #3c434d;color:#fff;border-radius:12px;padding:12px;font:inherit;cursor:pointer}.png-theme-choice[aria-pressed=true]{border-color:#ff5364;box-shadow:0 0 12px #ff344733}.png-theme-preview{position:relative;height:132px;border-radius:8px;background:#090b0e;border:1px solid #373b43;overflow:hidden;display:flex;flex-direction:column;justify-content:center;gap:7px;padding:15px;margin-bottom:12px}.png-theme-preview b{color:#ff4054;font-size:18px}.png-theme-preview i{display:block;height:12px;border-radius:3px;background:#242831;width:90%}.png-theme-preview i:nth-of-type(2){width:65%}.png-theme-preview.christmas{background:linear-gradient(135deg,#172b20,#410e19);border-color:#4e8562}.png-theme-preview.newyear{background:linear-gradient(135deg,#13100b,#493310);border-color:#b28a38}.png-theme-preview .png-theme-decor{position:absolute;right:12px;bottom:8px;font-size:38px}.png-theme-choice strong{display:block;font-size:17px;margin-bottom:4px}.png-theme-choice small{color:#c2c8d0;font-size:13px;line-height:1.5;display:block}body[data-png-theme=christmas] .topbar{background:linear-gradient(90deg,#10251b,#330d16);border-bottom:2px solid #507b54}body[data-png-theme=christmas] .sidebar{background:linear-gradient(180deg,#111d17,#080a0b);border-color:#416448}body[data-png-theme=newyear] .topbar{background:linear-gradient(90deg,#211a0f,#33230d);border-bottom:2px solid #b9944d}body[data-png-theme=newyear] .sidebar{border-color:#6e562e;background:linear-gradient(180deg,#201a12,#080a0b)}#pngThemeBanner{display:none;font-size:12px;letter-spacing:1px;color:#fce5bc;text-align:center;padding:5px 8px;border-bottom:1px solid #4e4130;pointer-events:none}body[data-png-theme=christmas] #pngThemeBanner,body[data-png-theme=newyear] #pngThemeBanner{display:block}body[data-png-theme=christmas] #pngThemeBanner{background:#193126}body[data-png-theme=newyear] #pngThemeBanner{background:#302311}.png-settings-page .png-small{font-size:12px;color:#bfc7d0;line-height:1.6;margin:8px 0}.png-settings-page .role-badge{display:inline-block}.png-settings-page [hidden]{display:none!important}@media(max-width:760px){.png-avatar{width:36px;height:36px}.png-avatar-button{gap:4px}.png-profile-layout{grid-template-columns:1fr;gap:14px}.png-photo-section{border-right:0;border-bottom:1px solid #353a42;padding:0 0 18px}.png-settings-card{padding:14px}.png-theme-grid{grid-template-columns:1fr}.png-settings-page h2{font-size:23px}.png-settings-page input:not([type=file]){font-size:16px}.png-profile-dropdown{width:175px}.png-theme-preview{height:110px}}\n";
// Profile & Theme V8: cosmetic metadata only; roles remain in user_roles.
function installPngProfile(){
 const header=$('adminAuthBtn')?.parentElement, main=document.querySelector('main.main');
 if(!header||!main||$('pngProfileMenu'))return;
 const style=document.createElement('style');style.textContent=PROFILE_CSS;document.head.append(style);
 header.insertAdjacentHTML('beforeend',`<div id="pngProfileMenu" hidden><button class="png-avatar-button" id="pngProfileToggle" type="button" aria-label="Menu profil" aria-expanded="false"><span class="png-avatar" id="pngHeaderAvatar">U</span><span aria-hidden="true">⌄</span></button><div class="png-profile-dropdown" id="pngProfileDropdown" hidden><button type="button" data-png-settings="png-profile">♙ &nbsp; Profile</button><button type="button" data-png-settings="png-theme">◈ &nbsp; Theme</button><button type="button" id="pngProfileLogout">↪ &nbsp; Logout</button></div></div>`);
 document.querySelector('.topbar')?.insertAdjacentHTML('afterend','<div id="pngThemeBanner" aria-hidden="true"></div>');
 main.insertAdjacentHTML('beforeend',`<section id="png-profile" class="page-view simple-page png-settings-page"><h2>Profile</h2><p class="png-sub">Pengaturan akun pribadi.</p><div class="png-settings-card png-profile-layout"><div class="png-photo-section"><div class="png-avatar large" id="pngBigAvatar">U</div><input id="pngAvatarFile" type="file" accept="image/jpeg,image/png,image/webp" hidden><button class="png-setting-btn" type="button" id="pngChooseAvatar">Ganti foto</button><p class="png-small">JPG, PNG, WebP · maks. 5 MB</p><p id="pngPhotoStatus" class="png-profile-msg" role="status"></p></div><form id="pngProfileForm" class="png-profile-fields"><div><label for="pngName">Nama pengguna</label><input id="pngName" maxlength="60" required autocomplete="nickname"></div><div><label for="pngEmail">Email</label><input id="pngEmail" readonly type="email"></div><div><label>Role akun</label><span id="pngProfileRole" class="role-badge">VIEWER</span></div><div class="png-profile-actions"><button type="submit" class="png-setting-btn primary">Simpan perubahan</button><button type="button" class="png-setting-btn" id="pngProfileCancel">Batal</button></div><p id="pngProfileStatus" class="png-profile-msg" role="status"></p></form></div><div class="png-settings-card"><h3>Ubah Password</h3><p class="png-small">Password lama diperlukan untuk mengganti password.</p><form id="pngPasswordForm" class="png-password-form">${[['pngOldPass','Password lama','current-password'],['pngNewPass','Password baru','new-password'],['pngConfirmPass','Konfirmasi password baru','new-password']].map(([id,label,ac])=>`<div><label for="${id}">${label}</label><div class="png-password-row"><input id="${id}" type="password" autocomplete="${ac}" required ${id==='pngOldPass'?'':'minlength="8"'}><button type="button" data-png-eye="${id}" aria-label="Lihat ${label.toLowerCase()}" aria-pressed="false">Lihat</button></div></div>`).join('')}<div class="png-profile-actions"><button class="png-setting-btn primary" type="submit">Ubah password</button></div><p id="pngPasswordStatus" class="png-profile-msg" role="status"></p></form></div></section><section id="png-theme" class="page-view simple-page png-settings-page"><h2>Theme</h2><p class="png-sub">Pilih tema pribadi. Tidak mengubah tampilan pengguna lain.</p><div class="png-theme-grid" id="pngThemeGrid"></div><div class="png-profile-actions"><button type="button" id="pngApplyTheme" class="png-setting-btn primary">Terapkan tema</button><button type="button" id="pngResetTheme" class="png-setting-btn">Reset ke Default</button></div><p id="pngThemeStatus" class="png-profile-msg" role="status"></p></section>`);
 const themes=[{id:'default',name:'Default',description:'Tema standar hitam dan merah.',decor:''},{id:'christmas',name:'Christmas',description:'Aksen hijau dan merah Natal.',decor:'🎄'},{id:'newyear',name:'New Year',description:'Aksen emas Tahun Baru.',decor:'✨'}];
 const validTheme=v=>themes.some(t=>t.id===v)?v:'default';
 const status=(id,msg,error=false)=>{const e=$(id);e.textContent=msg;e.dataset.error=String(error)};
 let selected='default', savedTheme='default', activeUser='', avatarURL='', avatarVersion='', avatarRequest=0;
 function menu(open){$('pngProfileDropdown').hidden=!open;$('pngProfileToggle').setAttribute('aria-expanded',String(open));}
 function applyTheme(id){document.body.dataset.pngTheme=validTheme(id);$('pngThemeBanner').textContent=id==='christmas'?'✦  Merry Christmas  ✦':id==='newyear'?'✦  Happy New Year  ✦':'';}
 function renderTheme(){ $('pngThemeGrid').innerHTML=themes.map(t=>`<button type="button" class="png-theme-choice" data-theme-choice="${t.id}" aria-pressed="${selected===t.id}"><span class="png-theme-preview ${t.id}"><b>➤ PNG</b><i></i><i></i><i></i><span class="png-theme-decor">${t.decor}</span></span><strong>${t.name}</strong><small>${t.description}</small></button>`).join(''); }
 function drawAvatar(){const initial=($('pngName').value||currentSession?.user?.email||'U').trim().charAt(0).toUpperCase()||'U';for(const id of ['pngHeaderAvatar','pngBigAvatar']){const box=$(id);box.replaceChildren();if(avatarURL){const img=new Image();img.alt='Foto profil';img.src=avatarURL;img.onerror=()=>{if(img.parentElement===box)box.textContent=initial};box.append(img)}else box.textContent=initial;}}
 async function loadAvatar(uid,version){const request=++avatarRequest;avatarURL='';drawAvatar();if(!version||!sb)return;try{const {data,error}=await sb.storage.from('png-profile-avatars').createSignedUrl(`${uid}/avatar.jpg`,3600);if(error)throw error;if(request===avatarRequest&&activeUser===uid){avatarURL=data.signedUrl;drawAvatar()}}catch(_){/* missing/expired avatar falls back to initial */}}
 function sync(){const user=currentSession?.user;const uid=user?.id||'';const changed=activeUser!==uid;activeUser=uid;$('pngProfileMenu').hidden=!uid;$('adminAuthBtn').hidden=!!uid;$('adminAuthBtn').style.display=uid?'none':'';$('adminUserLabel').style.display=uid?'none':'';if(!uid){menu(false);avatarURL='';avatarVersion='';avatarRequest++;applyTheme('default');if(['png-profile','png-theme'].includes(document.querySelector('.page-view.active')?.id))showPage('dashboard');$('pngPasswordForm').reset();return;}
 const meta=user.user_metadata||{};if(changed||document.activeElement!==$('pngName'))$('pngName').value=typeof meta.png_display_name==='string'?meta.png_display_name:'';$('pngEmail').value=user.email||'';$('pngProfileRole').textContent=isOwner?'OWNER':isAdmin?'ADMIN':'VIEWER';$('pngProfileRole').className='role-badge '+(isOwner?'owner':isAdmin?'admin':'viewer');savedTheme=validTheme(meta.png_theme);if(changed||!$('png-theme').classList.contains('active'))selected=savedTheme;applyTheme(savedTheme);renderTheme();const version=typeof meta.png_avatar_version==='string'?meta.png_avatar_version:'';if(changed||version!==avatarVersion){avatarVersion=version;void loadAvatar(uid,version)}else drawAvatar();}
 window.addEventListener('png-profile-session',sync);sync();
 $('pngProfileToggle').onclick=()=>menu($('pngProfileDropdown').hidden);
 $('pngProfileDropdown').addEventListener('click',e=>{const b=e.target.closest('[data-png-settings]');if(!b||!currentSession)return;menu(false);sync();showPage(b.dataset.pngSettings);window.scrollTo(0,0);});
 document.addEventListener('click',e=>{if(!e.target.closest('#pngProfileMenu'))menu(false)});document.addEventListener('keydown',e=>{if(e.key==='Escape')menu(false)});
 $('pngProfileLogout').onclick=()=>{menu(false);$('adminAuthBtn').click()};
 $('pngProfileCancel').onclick=()=>{sync();showPage('dashboard')};
 function requireUser(){if(!currentSession?.user||!sb)throw new Error('Silakan login kembali.');return currentSession.user;}
 async function saveMeta(data){const uid=requireUser().id;const r=await sb.auth.updateUser({data});if(r.error)throw r.error;if(activeUser!==uid)throw new Error('Sesi akun berubah.');if(r.data.user){currentSession={...currentSession,user:r.data.user};sync();}}
 async function busy(button,fn){if(button.disabled)return;button.disabled=true;try{await fn()}finally{button.disabled=false}}
 $('pngProfileForm').onsubmit=e=>{e.preventDefault();void busy(e.submitter||e.target.querySelector('button[type=submit]'),async()=>{try{const name=$('pngName').value.trim();if(!name)throw new Error('Nama pengguna wajib diisi.');await saveMeta({png_display_name:name});status('pngProfileStatus','Profil berhasil disimpan.')}catch(err){status('pngProfileStatus',err.message||'Gagal menyimpan profil.',true)}})};
 $('pngChooseAvatar').onclick=()=>$('pngAvatarFile').click();
 $('pngAvatarFile').onchange=async e=>{const file=e.target.files[0];e.target.value='';if(!file)return;await busy($('pngChooseAvatar'),async()=>{let url;try{const user=requireUser();if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5242880)throw new Error('Pilih JPG, PNG, atau WebP maksimal 5 MB.');status('pngPhotoStatus','Mengunggah foto…');url=URL.createObjectURL(file);const im=new Image();im.src=url;await im.decode();const side=Math.min(im.width,im.height);const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const cx=canvas.getContext('2d');cx.fillStyle='#11151a';cx.fillRect(0,0,256,256);cx.drawImage(im,(im.width-side)/2,(im.height-side)/2,side,side,0,0,256,256);const blob=await new Promise(r=>canvas.toBlob(r,'image/jpeg',.88));if(!blob||requireUser().id!==user.id)throw new Error('Foto tidak dapat diproses.');const {error}=await sb.storage.from('png-profile-avatars').upload(`${user.id}/avatar.jpg`,blob,{upsert:true,contentType:'image/jpeg',cacheControl:'0'});if(error)throw error;await saveMeta({png_avatar_version:String(Date.now())});status('pngPhotoStatus','Foto berhasil disimpan.')}catch(err){status('pngPhotoStatus',err.message||'Gagal mengunggah foto.',true)}finally{if(url)URL.revokeObjectURL(url)}})};
 document.querySelectorAll('[data-png-eye]').forEach(b=>b.onclick=()=>{const p=$(b.dataset.pngEye),show=p.type==='password';p.type=show?'text':'password';b.textContent=show?'Sembunyi':'Lihat';b.setAttribute('aria-pressed',String(show))});
 $('pngPasswordForm').onsubmit=e=>{e.preventDefault();void busy(e.submitter||e.target.querySelector('button[type=submit]'),async()=>{try{const user=requireUser();const old=$('pngOldPass').value,next=$('pngNewPass').value,confirm=$('pngConfirmPass').value;if(!old||next.length<8||next!==confirm||old===next)throw new Error('Isi password lama, password baru minimal 8 karakter dan konfirmasi yang sama. Password baru harus berbeda.');status('pngPasswordStatus','Memverifikasi password lama…');const cfg=window.PNG_CONFIG;const {data,error}=await sb.auth.getSession();if(error||data.session?.user.id!==user.id)throw new Error('Sesi berakhir. Silakan login lagi.'); // auth server validates current_password with the mandatory project setting.
 const res=await fetch(cfg.supabaseUrl.replace(/\/$/,'')+'/auth/v1/user',{method:'PUT',headers:{apikey:cfg.supabaseAnonKey,Authorization:'Bearer '+data.session.access_token,'Content-Type':'application/json'},body:JSON.stringify({password:next,current_password:old})});const result=await res.json();if(!res.ok){const code=result.error_code||result.code||'';throw new Error(code==='current_password_mismatch'||code==='current_password_required'?'Password lama salah atau tidak diterima.':result.msg||result.message||'Password gagal diperbarui.');}e.target.reset();document.querySelectorAll('[data-png-eye]').forEach(b=>{$(b.dataset.pngEye).type='password';b.textContent='Lihat';b.setAttribute('aria-pressed','false')});status('pngPasswordStatus','Password berhasil diperbarui.')}catch(err){status('pngPasswordStatus',err.message||'Gagal mengubah password.',true)}finally{$('pngOldPass').value='';$('pngNewPass').value='';$('pngConfirmPass').value=''}})};
 $('pngThemeGrid').onclick=e=>{const b=e.target.closest('[data-theme-choice]');if(!b)return;selected=validTheme(b.dataset.themeChoice);renderTheme()};
 function commitTheme(id,button){void busy(button,async()=>{try{await saveMeta({png_theme:validTheme(id)});selected=savedTheme;renderTheme();status('pngThemeStatus','Tema berhasil diterapkan.')}catch(err){status('pngThemeStatus',err.message||'Gagal menyimpan tema.',true)}})}
 $('pngApplyTheme').onclick=()=>commitTheme(selected,$('pngApplyTheme'));$('pngResetTheme').onclick=()=>commitTheme('default',$('pngResetTheme'));
}

installPngProfile();
renderCarousel();setupDrag();renderFAQ();renderNotes();renderCategories();setActive(active,false);syncMaterialPreview();syncVideoPreview();initSupabase();
populateCategorySelects();
})();