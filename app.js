(() => {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const API = (window.KIDS_QURAN_PLAY_CONFIG || {}).API_URL || "";
  const soundFX = (() => {
    let ctx=null, enabled=true;
    function noise(kind="click") {
      if(!enabled) return;
      try {
        const AC=window.AudioContext||window.webkitAudioContext; if(!AC) return;
        ctx=ctx||new AC(); if(ctx.state==="suspended") ctx.resume();
        const duration=kind==="welcome"?0.16:kind==="game"?0.12:0.055;
        const n=Math.max(1,Math.floor(ctx.sampleRate*duration));
        const buffer=ctx.createBuffer(1,n,ctx.sampleRate), data=buffer.getChannelData(0);
        for(let i=0;i<n;i++){const fade=1-i/n;data[i]=(Math.random()*2-1)*fade*fade;}
        const source=ctx.createBufferSource(), filter=ctx.createBiquadFilter(), gain=ctx.createGain();
        source.buffer=buffer; filter.type="highpass"; filter.frequency.value=kind==="wrong"?260:kind==="correct"?1100:700;
        gain.gain.setValueAtTime(kind==="welcome"?0.10:0.07,ctx.currentTime);gain.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+duration);
        source.connect(filter);filter.connect(gain);gain.connect(ctx.destination);source.start();
      } catch(_) {}
    }
    return {play:noise, setEnabled(v){enabled=!!v;}};
  })();
  window.KidsQuranPlaySfx={click:()=>soundFX.play("click"),welcome:()=>soundFX.play("welcome"),game:()=>soundFX.play("game"),correct:()=>soundFX.play("correct"),wrong:()=>soundFX.play("wrong"),setEnabled:v=>soundFX.setEnabled(v)};
  const state = { token: localStorage.getItem("qp_token") || "", user: null, games: [], users: [] };
  const categories = [
    ["Arabic Letters","أ ب ت","Recognise and explore Arabic letters","#eaf3ff"],
    ["Harakat","َ ِ ُ","Learn the short vowel sounds","#fff1e5"],
    ["Letter Combination","بَ بِ بُ","Join letters and read with confidence","#e7f8ef"],
    ["Makhraj & Sifat","مَخْرَج","Practise articulation and letter qualities","#f1eaff"],
    ["Tajweed","ّ ْ","Discover Quran recitation rules","#ffeaf0"],
    ["Quiz & Challenge","★","Quick quizzes and classroom challenges","#fff8dc"]
  ];
  const safeText = (v) => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  function toast(msg){const t=$("#toast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2600)}
  function message(el,msg,type=""){el.textContent=msg;el.className="message "+type}
  function show(view){["authView","dashboardView","adminView"].forEach(id=>$("#"+id).classList.toggle("hidden",id!==view));$("#gameOverlay").classList.add("hidden")}
  function authTab(tab){$$("[data-auth-tab]").forEach(b=>b.classList.toggle("active",b.dataset.authTab===tab));$("#loginForm").classList.toggle("hidden",tab!=="login");$("#registerForm").classList.toggle("hidden",tab!=="register");message($("#authMessage"),"")}
  // Requests are sent as simple text/plain POSTs to avoid browser preflight requests.
  async function api(action,data={}){
    if(!API || API.includes("PASTE_YOUR")) throw new Error("Add your deployed Apps Script URL in frontend/config.js first.");
    const res=await fetch(API,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify({action,token:state.token,...data}),redirect:"follow"});
    if(!res.ok) throw new Error("Server error ("+res.status+"). Please try again.");
    const result=await res.json();
    if(!result.ok) throw new Error(result.error||"Request failed.");
    return result;
  }
  async function login(email,password){
    const r=await api("login",{email,password});state.token=r.token;state.user=r.user;localStorage.setItem("qp_token",state.token);await loadDashboard();
  }
  async function loadDashboard(){
    const r=await api("bootstrap");state.user=r.user;state.games=r.games||[];
    $("#welcomeUser").textContent="Welcome, "+(state.user.name||state.user.email);
    $("#adminNav").classList.toggle("hidden",state.user.role!=="admin");
    renderDashboard();show("dashboardView");soundFX.play("welcome");
  }
  function renderDashboard(){
    $("#gameCount").textContent=state.games.length;
    $("#categoryGrid").innerHTML=categories.map((c,i)=>`<button class="category-card" style="background:${c[3]}" data-category="${safeText(c[0])}"><span class="cat-icon" dir="rtl">${c[1]}</span><span><strong>${c[0]}</strong><small>${c[2]}</small></span><span class="cat-arrow">›</span></button>`).join("");
    const games=state.games;
    $("#emptyGames").classList.toggle("hidden",games.length>0);
    $("#gameGrid").innerHTML=games.map(g=>`<article class="game-card"><div class="game-symbol">بَ</div><span class="eyebrow">${safeText(g.category||"ACTIVITY")}</span><h3>${safeText(g.title)}</h3><p>${safeText(g.description||"An interactive Quran classroom activity.")}</p><button class="primary-btn" data-play="${safeText(g.id)}">Play activity <span>→</span></button></article>`).join("");
  }
  async function openAdmin(){
    const r=await api("adminData");state.users=r.users||[];state.games=r.games||[];
    $("#userStat").textContent=state.users.length;$("#gameStat").textContent=state.games.length;$("#pendingStat").textContent=state.users.filter(u=>u.status==="pending").length;
    renderAdmin();show("adminView");
  }
  function renderAdmin(){
    $("#adminGamesList").innerHTML=state.games.length?state.games.map(g=>`<div class="admin-row"><div><strong>${safeText(g.title)}</strong><small>${safeText(g.category)} · ${g.active?"Published":"Hidden"}</small></div><div class="row-actions"><button class="tiny-btn" data-toggle-game="${safeText(g.id)}">${g.active?"Hide":"Publish"}</button><button class="tiny-btn danger" data-delete-game="${safeText(g.id)}">Delete</button></div></div>`).join(""):`<p class="muted">No games yet. Add your first HTML game above.</p>`;
    $("#usersList").innerHTML=state.users.map(u=>`<div class="admin-row"><div><strong>${safeText(u.name||"Unnamed user")} · ${safeText(u.email)}</strong><small>${safeText(u.role)} · ${safeText(u.status)}</small></div><div class="row-actions">${u.role!=="admin"?`<button class="tiny-btn" data-user-status="${safeText(u.email)}" data-status="${u.status==="active"?"disabled":"active"}">${u.status==="active"?"Disable":"Activate"}</button>`:"<span class='pill'>MASTER ADMIN</span>"}</div></div>`).join("")||"<p class='muted'>No users found.</p>";
  }
  $("#loginForm").addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget);message($("#authMessage"),"Signing in…");try{await login(f.get("email"),f.get("password"))}catch(err){message($("#authMessage"),err.message,"error")}});
  $("#registerForm").addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget);message($("#authMessage"),"Sending request…");try{await api("requestAccess",{name:f.get("name"),email:f.get("email")});message($("#authMessage"),"Request sent. The administrator will review your access.","success");e.currentTarget.reset()}catch(err){message($("#authMessage"),err.message,"error")}});
  $$("[data-auth-tab]").forEach(b=>b.addEventListener("click",()=>authTab(b.dataset.authTab)));
  $("#logoutBtn").addEventListener("click",logout);$("#adminLogoutBtn").addEventListener("click",logout);
  async function logout(){try{await api("logout")}catch(_){}state.token="";state.user=null;localStorage.removeItem("qp_token");show("authView")}
  $("#adminNav").addEventListener("click",()=>openAdmin().catch(e=>toast(e.message)));
  $("#backDashboard").addEventListener("click",()=>show("dashboardView"));
  $$(".admin-tab").forEach(b=>b.addEventListener("click",()=>{$$(".admin-tab").forEach(x=>x.classList.toggle("active",x===b));$("#gamesAdmin").classList.toggle("hidden",b.dataset.adminTab!=="games");$("#usersAdmin").classList.toggle("hidden",b.dataset.adminTab!=="users")}));
  $("#addGameForm").addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget);const btn=e.currentTarget.querySelector("button[type=submit]");btn.disabled=true;btn.textContent="Publishing…";try{await api("addGame",{title:f.get("title"),category:f.get("category"),description:f.get("description"),html:f.get("html")});e.currentTarget.reset();message($("#adminMessage"),"Game published successfully.","success");await openAdmin()}catch(err){message($("#adminMessage"),err.message,"error")}finally{btn.disabled=false;btn.innerHTML='Publish game <span>↗</span>'}});
  $("#addUserForm").addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget);try{await api("addUser",{name:f.get("name"),email:f.get("email"),password:f.get("password")});e.currentTarget.reset();toast("User account created.");await openAdmin()}catch(err){message($("#adminMessage"),err.message,"error")}});
  document.addEventListener("click",async e=>{
    if(e.target.closest("button")) soundFX.play("click");
    const play=e.target.closest("[data-play]");if(play){const g=state.games.find(x=>x.id===play.dataset.play);if(g)launchGame(g).catch(err=>toast(err.message))}
    const cat=e.target.closest("[data-category]");if(cat){const category=cat.dataset.category;const matches=state.games.filter(g=>g.category===category);$("#gameGrid").innerHTML=matches.map(g=>`<article class="game-card"><div class="game-symbol">بَ</div><span class="eyebrow">${safeText(g.category)}</span><h3>${safeText(g.title)}</h3><p>${safeText(g.description||"Interactive activity")}</p><button class="primary-btn" data-play="${safeText(g.id)}">Play activity <span>→</span></button></article>`).join("");$("#emptyGames").classList.toggle("hidden",matches.length>0);$("#emptyGames h3").textContent="No activities in this category yet."}
    const tg=e.target.closest("[data-toggle-game]");if(tg){try{await api("setGameStatus",{id:tg.dataset.toggleGame,active:tg.textContent==="Hide"});await openAdmin()}catch(err){toast(err.message)}}
    const dg=e.target.closest("[data-delete-game]");if(dg&&confirm("Delete this game permanently?")){try{await api("deleteGame",{id:dg.dataset.deleteGame});await openAdmin()}catch(err){toast(err.message)}}
    const us=e.target.closest("[data-user-status]");if(us){try{await api("setUserStatus",{email:us.dataset.userStatus,status:us.dataset.status});await openAdmin()}catch(err){toast(err.message)}}
  });
  async function launchGame(game){
    soundFX.play("game");
    $("#gameOverlayTitle").textContent=game.title;
    $("#gameFrame").srcdoc="<html><body style='font:700 16px Nunito,sans-serif;display:grid;place-items:center;height:100vh;color:#3158d8'>Loading activity…</body></html>";
    $("#gameOverlay").classList.remove("hidden");
    try { const r=await api("getGame",{id:game.id}); $("#gameFrame").srcdoc=r.game.html; }
    catch(err){ $("#gameOverlay").classList.add("hidden"); throw err; }
  }
  window.addEventListener("message",e=>{
    if(e.source!==$("#gameFrame").contentWindow || !e.data || e.data.type!=="KQP_SOUND") return;
    if(["correct","wrong","click","game"].includes(e.data.sound)) soundFX.play(e.data.sound);
  });
  $("#closeGame").addEventListener("click",()=>{soundFX.play("game");$("#gameFrame").srcdoc="";$("#gameOverlay").classList.add("hidden")});
  $("#fullscreenGame").addEventListener("click",()=>{const f=$("#gameFrame");if(f.requestFullscreen)f.requestFullscreen()});
  if(state.token){loadDashboard().catch(()=>{state.token="";localStorage.removeItem("qp_token");show("authView")})}else show("authView");
})();
