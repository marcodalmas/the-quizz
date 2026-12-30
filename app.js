// THE QUIZZ · applicazione
const APP_VERSION = "1.2.0";
const LETTERS = ["A", "B", "C", "D", "E", "F"];
const EMOJIS = ["🦁", "🐯", "🦊", "🐱", "🐶", "🐼", "🐨", "🐸", "🦉", "🐧", "🦄", "🐙", "🐢", "🦖", "🐝", "🦋", "🌟", "🚀", "⚽", "🎸", "🎩", "👑", "🍕", "🧠"];
const COLORS = ["#f5a623", "#4fc3f7", "#81c784", "#ce93d8", "#ff8a65", "#f06292", "#ffd54f", "#4db6ac", "#90a4ae", "#e57373"];
const CAT_INFO = {
  serie: "Serie numerica", lettere: "Serie di lettere", intruso: "L'intruso",
  figure: "Figure", analogia: "Analogia", logica: "Logica"
};
const AID_INFO = {
  meta: { name: "Metà", icon: "½", text: "Toglie 3 risposte sbagliate: ne restano 3, tra cui quella giusta." },
  casa: { name: "Aiuto da casa", icon: "house", text: "L'esperto ti manda un indizio che ti indirizza senza darti la soluzione." },
  pubblico: { name: "Pubblico", icon: "people", text: "Vedi come hanno risposto i giocatori di altri gruppi che hanno già affrontato questa domanda." },
  paracadute: { name: "Paracadute", icon: "para", text: "Se sbagli prendi 0 punti invece di −1." },
  raddoppio: { name: "Raddoppio", icon: "×2", text: "Se indovini +4, se sbagli −2." }
};
const ICONS = {
  house: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/></svg>',
  people: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2"><circle cx="12" cy="7" r="3"/><circle cx="5" cy="9" r="2.3"/><circle cx="19" cy="9" r="2.3"/><path d="M6.5 20c0-3.5 2.5-6 5.5-6s5.5 2.5 5.5 6"/><path d="M1.5 19c0-2.4 1.5-4.2 3.5-4.2M22.5 19c0-2.4-1.5-4.2-3.5-4.2"/></svg>',
  para: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round"><path d="M2 11a10 8 0 0 1 20 0"/><path d="M2 11c2-1.4 4-1.4 5 0 1.4-1.4 3.6-1.4 5 0 1.4-1.4 3.6-1.4 5 0 1-1.4 3-1.4 5 0"/><path d="M2 11l8.5 8M22 11l-8.5 8M12 11v8"/><rect x="10" y="18.5" width="4" height="3.5" rx="1"/></svg>'
};

const app = { api: null, session: null, profile: null, selected: null, armed: { para: false, radd: false }, poll: null, cache: {} };
const $ = sel => document.querySelector(sel);
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const view = html => { $("#app").innerHTML = html; window.scrollTo(0, 0); };
const go = hash => { if (location.hash === hash) route(); else location.hash = hash; };

function toast(msg, err) {
  const t = document.createElement("div"); t.className = "toast" + (err ? " err" : ""); t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), err ? 4800 : 2800);
}
function modal(title, body, buttons) {
  return new Promise(res => {
    const m = document.createElement("div"); m.className = "modal";
    m.innerHTML = `<div class="box"><h3>${title}</h3><div>${body}</div><div class="row wrap" style="margin-top:16px;justify-content:flex-end">${buttons.map((b, i) => `<button class="btn ${b.cls || ""}" data-i="${i}">${b.label}</button>`).join("")}</div></div>`;
    m.addEventListener("click", e => {
      const b = e.target.closest("button[data-i]");
      if (b) { m.remove(); res(buttons[+b.dataset.i].value); }
      else if (e.target === m) { m.remove(); res(null); }
    });
    document.body.appendChild(m);
  });
}
const confirmBox = (title, body, yes = "Sì", no = "Annulla") => modal(title, body, [{ label: no, cls: "ghost", value: false }, { label: yes, value: true }]);
async function safe(fn) { try { return await fn(); } catch (e) { console.error(e); toast(e.message || "Si è verificato un errore", true); return undefined; } }

function avatar(p, cls = "") {
  p = p || {};
  const inner = p.avatar && p.avatar.startsWith("data:") ? `<img src="${p.avatar}" alt="">` : esc(p.avatar || "🙂");
  return `<span class="avatar ${cls}" style="--c:${esc(p.color || "#f5a623")}" title="${esc(p.name || "")}">${inner}</span>`;
}
function fmtDate(iso, opts) {
  const d = new Date(iso + "T12:00:00");
  return d.toLocaleDateString("it-IT", opts || { weekday: "long", day: "numeric", month: "long" });
}
const stars = n => `<span class="stars" title="Difficoltà ${n} su 5">${"★".repeat(n)}${'<span style="opacity:.25">' + "★".repeat(5 - n) + "</span>"}</span>`;
const signed = n => (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n);
const logoHTML = (small) => `<div class="logo" ${small ? 'style="margin:6px 0 14px"' : ""}><div class="logo-badge" ${small ? 'style="width:124px;height:124px"' : ""}><div class="txt"><span class="the" ${small ? 'style="font-size:14px"' : ""}>THE</span><span class="qz" ${small ? 'style="font-size:31px"' : ""}>QUIZZ</span></div></div></div>`;
const demoBanner = () => app.api && app.api.demo ? `<div class="demo-banner">Modalità demo · domande di prova e avversari simulati, dati solo su questo dispositivo</div>` : "";

function bottomNav(active, gid) {
  const items = gid
    ? [["oggi", "🎯", "Oggi", `#/g/${gid}`], ["classifiche", "🏆", "Classifiche", `#/g/${gid}/classifiche`], ["archivio", "📅", "Archivio", `#/g/${gid}/archivio`], ["gruppo", "👥", "Gruppo", `#/g/${gid}/gruppo`]]
    : [["home", "🏠", "Sfide", "#/"], ["regole", "📖", "Come si gioca", "#/regole"], ["impostazioni", "⚙️", "Impostazioni", "#/impostazioni"]];
  return `<nav class="bottomnav">${items.map(([k, i, l, h]) => `<button class="${k === active ? "on" : ""}" onclick="go('${h}')"><span>${i}</span>${l}</button>`).join("")}</nav>`;
}
function topbar(title, back, right = "") {
  return `<div class="topbar">${back ? `<button class="back" onclick="go('${back}')" aria-label="Indietro">‹</button>` : ""}<h1>${title}</h1>${right}</div>`;
}

// ====================================================================== AVVIO
async function boot() {
  const params = new URLSearchParams(location.search);
  const inv = params.get("invito");
  if (inv) { localStorage.setItem("qz_invite", inv.toUpperCase()); params.delete("invito"); history.replaceState(null, "", location.pathname + (params.toString() ? "?" + params : "") + location.hash); }
  if (!window.QZAPI.DEMO && !window.supabase) { view(`${logoHTML()}<div class="panel center">Impossibile caricare l'app: controlla la connessione e riprova.</div>`); return; }
  app.api = window.QZAPI.create();
  app.api.onAuth((ev, s) => {
    app.session = s;
    if (ev === "PASSWORD_RECOVERY") { app.recovery = true; renderNewPassword(); }
    if (ev === "SIGNED_OUT") { app.profile = null; route(); }
  });
  app.session = await app.api.session();
  window.addEventListener("hashchange", route);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && app.refresh) app.refresh(); });
  registerSW();
  if ("serviceWorker" in navigator) navigator.serviceWorker.addEventListener("message", e => { if (e.data && e.data.go) location.hash = e.data.go.replace(/^.*#/, "#"); });
  route();
}

async function ensureReady() {
  if (!app.session) { renderLogin(); return false; }
  if (!app.profile) {
    const key = "qz_profile_" + app.session.user.id;
    let cached = null;
    try { cached = JSON.parse(localStorage.getItem(key)); } catch (e) { cached = null; }
    try {
      const p = await app.api.myProfile();
      if (p) { app.profile = p; try { localStorage.setItem(key, JSON.stringify(p)); } catch (e) { } }
    } catch (e) {
      // errore di rete o di accesso: NON è un profilo mancante. Uso la copia salvata o propongo di riprovare.
      if (cached) app.profile = cached;
      else { renderConnError(e); return false; }
    }
    if (!app.profile) { renderProfile(true); return false; }
  }
  if (!app.pushSynced) { app.pushSynced = true; syncPush(); }
  const inv = localStorage.getItem("qz_invite");
  if (inv) {
    localStorage.removeItem("qz_invite");
    const gid = await safe(() => app.api.joinGroup(inv));
    if (gid) { toast("Sei entrato nel gruppo!"); location.hash = `#/g/${gid}`; return false; }
  }
  return true;
}

async function route() {
  clearInterval(app.poll); app.poll = null; app.refresh = null;
  const h = location.hash.replace(/^#\/?/, "").split("/");
  if (app.recovery) return renderNewPassword();
  if (h[0] === "regole") return renderRules();
  if (!(await ensureReady())) return;
  if (h[0] === "impostazioni") return renderSettings();
  if (h[0] === "profilo") return renderProfile(false);
  if (h[0] === "g" && h[1]) {
    const gid = h[1];
    if (h[2] === "classifiche") return renderBoards(gid);
    if (h[2] === "archivio") return renderArchive(gid);
    if (h[2] === "gruppo") return renderGroupInfo(gid);
    if (h[2] === "giorno" && h[3]) return renderToday(gid, +h[3]);
    return renderToday(gid);
  }
  return renderHome();
}

function renderConnError(e) {
  view(`${logoHTML(true)}<div class="panel center"><h3>Collegamento non riuscito</h3>
    <p class="muted">Non riesco a raggiungere il server in questo momento. Controlla la connessione e riprova.</p>
    <button class="btn" onclick="route()">🔄 Riprova</button>
    <p class="muted" style="font-size:13px;margin-top:14px">Dettaglio: ${esc((e && e.message) || "sconosciuto")}</p></div>`);
}

// ====================================================================== ACCESSO
function renderLogin(mode = "in") {
  const inv = localStorage.getItem("qz_invite");
  view(`${logoHTML()}<p class="tagline">Ogni giorno una domanda. Ogni giorno una sfida.</p>
  ${inv ? `<div class="panel center">🎟️ Sei stato invitato a una sfida! Accedi o registrati per entrare nel gruppo.</div>` : ""}
  <div class="panel" style="max-width:440px;margin:18px auto">
    <div class="tabs"><button class="${mode === "in" ? "on" : ""}" onclick="renderLogin('in')">Accedi</button><button class="${mode === "up" ? "on" : ""}" onclick="renderLogin('up')">Registrati</button></div>
    <form id="lf">
      <label class="f">Email</label><input class="t" type="email" name="email" autocomplete="email" required>
      <label class="f">Password ${mode === "up" ? "(almeno 6 caratteri)" : ""}</label><input class="t" type="password" name="pw" minlength="6" autocomplete="${mode === "up" ? "new-password" : "current-password"}" required>
      <button class="btn block" style="margin-top:18px">${mode === "up" ? "Crea il mio account" : "Entra"}</button>
    </form>
    ${mode === "in" ? `<p class="center"><a href="#" onclick="forgot();return false">Password dimenticata?</a></p>` : ""}
  </div>
  <p class="center"><a href="#/regole">Come si gioca</a></p>`);
  $("#lf").onsubmit = async e => {
    e.preventDefault();
    const f = e.target, btn = f.querySelector("button"); btn.disabled = true;
    await safe(async () => {
      if (mode === "up") {
        const r = await app.api.signUp(f.email.value.trim(), f.pw.value);
        if (!r.session) { await modal("Controlla la posta", "Ti abbiamo mandato un'email: apri il link per confermare l'account, poi torna qui ed entra.", [{ label: "Ok", value: 1 }]); renderLogin("in"); return; }
        app.session = r.session;
      } else {
        const r = await app.api.signIn(f.email.value.trim(), f.pw.value);
        app.session = r.session;
      }
      route();
    });
    btn.disabled = false;
  };
}
async function forgot() {
  const email = prompt("Scrivi la tua email: ti mandiamo un link per impostare una nuova password.");
  if (!email) return;
  await safe(async () => { await app.api.resetPassword(email.trim()); toast("Email inviata: controlla la posta."); });
}
function renderNewPassword() {
  view(`${logoHTML(true)}<div class="panel" style="max-width:440px;margin:18px auto"><h3>Nuova password</h3>
    <form id="np"><input class="t" type="password" name="pw" minlength="6" placeholder="Almeno 6 caratteri" required><button class="btn block" style="margin-top:14px">Salva</button></form></div>`);
  $("#np").onsubmit = async e => { e.preventDefault(); await safe(async () => { await app.api.updatePassword(e.target.pw.value); app.recovery = false; toast("Password aggiornata"); go("#/"); }); };
}

// ====================================================================== PROFILO
function renderProfile(first) {
  const p = app.profile || { name: "", avatar: EMOJIS[Math.floor(Math.random() * EMOJIS.length)], color: COLORS[0] };
  let cur = { ...p };
  const draw = () => {
    view(`${first ? logoHTML(true) : topbar("Profilo", "#/impostazioni")}
    <div class="panel" style="max-width:520px;margin:10px auto">
      <h3>${first ? "Come ti vedranno gli altri" : "Il tuo profilo"}</h3>
      <div class="center" id="pv">${avatar(cur, "lg")}</div>
      <label class="f">Nome</label><input class="t" id="pn" maxlength="30" value="${esc(cur.name)}" placeholder="Es. Marco">
      <label class="f">Immagine</label>
      <div class="emojis">${EMOJIS.map(e => `<button type="button" class="${cur.avatar === e ? "on" : ""}" data-e="${e}">${e}</button>`).join("")}</div>
      <div class="row" style="margin-top:10px"><label class="btn ghost" style="cursor:pointer">📷 Usa una foto<input type="file" accept="image/*" id="pf" hidden></label></div>
      <label class="f">Colore</label>
      <div class="colors">${COLORS.map(c => `<button type="button" class="${cur.color === c ? "on" : ""}" data-c="${c}" style="background:${c}"></button>`).join("")}</div>
      <button class="btn block" id="ps" style="margin-top:20px">${first ? "Iniziamo!" : "Salva"}</button>
    </div>`);
    $("#pn").oninput = e => cur.name = e.target.value;
    document.querySelectorAll("[data-e]").forEach(b => b.onclick = () => { cur.avatar = b.dataset.e; draw(); });
    document.querySelectorAll("[data-c]").forEach(b => b.onclick = () => { cur.color = b.dataset.c; draw(); });
    $("#pf").onchange = e => { const f = e.target.files[0]; if (f) resizeImage(f, 160).then(url => { cur.avatar = url; draw(); }); };
    $("#ps").onclick = async () => {
      if (!cur.name.trim()) return toast("Scrivi il tuo nome", true);
      const r = await safe(() => app.api.saveProfile(cur.name.trim(), cur.avatar, cur.color));
      if (r) {
        app.profile = r;
        try { localStorage.setItem("qz_profile_" + app.session.user.id, JSON.stringify(r)); } catch (e) { }
        toast("Profilo salvato"); first ? route() : go("#/impostazioni");
      }
    };
  };
  draw();
}
function resizeImage(file, size) {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const c = document.createElement("canvas"); c.width = c.height = size;
      const s = Math.min(img.width, img.height), ctx = c.getContext("2d");
      ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
      URL.revokeObjectURL(url); res(c.toDataURL("image/jpeg", .82));
    };
    img.onerror = rej; img.src = url;
  });
}

// ====================================================================== HOME
async function renderHome() {
  view(`${demoBanner()}${logoHTML(true)}<div class="spinner"></div>${bottomNav("home")}`);
  const groups = await safe(() => app.api.myGroups());
  if (!groups) return;
  const card = g => {
    let st;
    if (g.today > 365) st = `<span class="status done">Sfida conclusa</span>`;
    else if (g.revealed_today && g.answered_today) st = `<span class="status done">Risposte svelate</span>`;
    else if (g.answered_today) st = `<span class="status wait">In attesa ${g.answers_today}/${g.eligible_today}</span>`;
    else if (g.revealed_today) st = `<span class="status wait">Svelata</span>`;
    else st = `<span class="status todo">Da giocare</span>`;
    return `<button class="panel gcard" onclick="go('#/g/${g.id}')"><div class="grow"><div class="name">${esc(g.name)}</div>
      <div class="muted">Giorno ${Math.min(g.today, 365)} di 365 · ${g.members} ${g.members == 1 ? "giocatore" : "giocatori"}</div>
      ${g.catchup_left > 0 ? `<div class="catchup-line">⏪ ${g.catchup_left} ${g.catchup_left == 1 ? "domanda" : "domande"} da recuperare</div>` : ""}</div>${st}</button>`;
  };
  view(`${demoBanner()}${logoHTML(true)}
    <p class="center muted" style="margin-top:0">Ciao ${esc(app.profile.name)}! ${groups.length ? "Ecco le tue sfide." : "Crea un gruppo o entra con un codice per iniziare."}</p>
    ${pushBanner()}
    ${groups.map(card).join("")}
    <div class="row wrap" style="margin-top:16px">
      <button class="btn grow" onclick="newGroup()">＋ Nuovo gruppo</button>
      <button class="btn ghost grow" onclick="joinCode()">🎟️ Ho un codice</button>
    </div>${bottomNav("home")}`);
}
document.addEventListener("input", e => { if (e.target.id === "gn") window.__gn = e.target.value; if (e.target.id === "jc") window.__jc = e.target.value; });
async function newGroup() {
  window.__gn = "";
  const ok = await modal("Nuovo gruppo di sfida", `<p class="muted">La sfida parte oggi (giorno 1) e dura 365 giorni. Dopo potrai invitare chi vuoi.</p><input class="t" id="gn" maxlength="40" placeholder="Es. Famiglia, Amici del calcetto…">`,
    [{ label: "Annulla", cls: "ghost", value: false }, { label: "Crea", value: true }]);
  if (!ok) return;
  if (!window.__gn.trim()) return toast("Dai un nome al gruppo", true);
  const gid = await safe(() => app.api.createGroup(window.__gn.trim()));
  if (gid) go(`#/g/${gid}/gruppo`);
}
async function joinCode() {
  window.__jc = "";
  const ok = await modal("Entra con un codice", `<p class="muted">Scrivi il codice di 6 caratteri che ti hanno mandato.</p><input class="t" id="jc" maxlength="6" style="text-transform:uppercase;letter-spacing:.3em;text-align:center;font-size:24px">`,
    [{ label: "Annulla", cls: "ghost", value: false }, { label: "Entra", value: true }]);
  if (!ok || !window.__jc.trim()) return;
  const gid = await safe(() => app.api.joinGroup(window.__jc.trim()));
  if (gid) { toast("Sei entrato nel gruppo!"); go(`#/g/${gid}`); }
}

// ====================================================================== DOMANDA DEL GIORNO
async function renderToday(gid, day) {
  const isArchive = !!day;
  view(`${demoBanner()}${topbar("The Quizz", isArchive ? `#/g/${gid}/archivio` : "#/")}<div class="spinner"></div>${bottomNav(isArchive ? "archivio" : "oggi", gid)}`);
  const d = await safe(() => app.api.getDay(gid, day));
  if (!d) return;
  app.selected = null; app.armed = { para: false, radd: false };
  app.cache.day = d;
  drawDay(gid, d, isArchive);
  const waiting = d.is_today && !d.revealed && d.mine;
  app.refresh = async () => { const n = await app.api.getDay(gid, day).catch(() => null); if (n && (n.day !== d.day || n.revealed !== d.revealed || (d.mine && n.answered.length !== d.answered.length))) renderToday(gid, day); };
  if (waiting || (d.is_today && !d.revealed)) app.poll = setInterval(app.refresh, waiting ? 8000 : 30000);
}

function drawDay(gid, d, isArchive) {
  const q = d.question, mine = d.mine;
  const canAnswer = (d.is_today || d.catchup) && !mine && !d.revealed;
  const ci = d.catchup_info || {};
  const removed = (d.my_aids.find(a => a.kind === "meta") || {}).data;
  const removedSet = new Set(removed ? removed.removed : []);
  const memberById = Object.fromEntries(d.members.map(m => [m.id, m]));
  const pickedBy = {};
  if (d.revealed && d.answers) d.answers.forEach(a => (pickedBy[a.choice] = pickedBy[a.choice] || []).push(memberById[a.user_id]));
  const sel = canAnswer ? app.selected : (mine ? mine.choice : null);

  const classFor = i => {
    let c = "";
    if (d.revealed) { if (i === d.correct) c = "ok"; else if (mine && i === mine.choice) c = "ko"; }
    else if (sel === i) c = "sel";
    if (removedSet.has(i) && !(d.revealed && i === d.correct)) c += " gone";
    return c;
  };
  const who = i => (pickedBy[i] || []).filter(Boolean).map(m => avatar(m, "sm")).join("");

  let answersHTML;
  if (q.k === "figure") {
    answersHTML = `<div class="figopts">${q.o.map((o, i) => `<button class="figopt ${classFor(i)}" ${canAnswer ? `onclick="pick(${i})"` : "disabled"}>
      <span class="lab">${LETTERS[i]}</span><div class="card">${QZFig.cellSVG(o)}</div><span class="who">${who(i)}</span></button>`).join("")}</div>`;
  } else {
    const long = q.o.some(o => String(o).length > 22);
    answersHTML = `<div class="answers ${long ? "one" : "two"}">${q.o.map((o, i) => `<button class="ans ${classFor(i)}" ${canAnswer ? `onclick="pick(${i})"` : "disabled"}>
      <div class="hexrow"><div class="hex"><div class="in"><span class="lt">${LETTERS[i]}:</span><span class="tx">${esc(o)}</span><span class="who">${who(i)}</span></div></div></div></button>`).join("")}</div>`;
  }

  const qtext = `<div class="hexrow question"><div class="hex"><div class="in">${esc(q.q)}</div></div></div>`;
  const seq = q.s ? `<div class="seq">${esc(q.s)}</div>` : "";
  const matrix = q.m ? `<div class="matrix">${q.m.map(c => `<div class="cell">${QZFig.cellSVG(c)}</div>`).join("")}<div class="cell q">?</div></div>` : "";

  // aiuti già usati (risultati visibili solo a te)
  let aidResults = "";
  d.my_aids.forEach(a => {
    if (a.kind === "casa") aidResults += `<div class="hint">🏠 <b>L'esperto da casa:</b> ${esc(a.data.hint)}</div>`;
    if (a.kind === "pubblico") {
      const c = a.data.c, tot = a.data.tot || 1, mx = Math.max(...c, 1);
      aidResults += `<div class="panel"><h3>👥 Il pubblico (${a.data.tot} risposte da altri gruppi)</h3><div class="audience">${c.map((n, i) =>
        `<div class="bar"><span>${Math.round(100 * n / tot)}%</span><i style="height:${Math.round(100 * n / mx)}%"></i><b>${LETTERS[i]}</b></div>`).join("")}</div></div>`;
    }
    if (a.kind === "meta") aidResults += `<p class="center muted">½ La Metà ha tolto tre risposte sbagliate.</p>`;
  });

  const head = `${d.is_today && ci.left > 0 ? catchupPanel(gid, ci) : ""}<div class="meta">${d.catchup ? '<span class="chip orange">⏪ Recupero</span>' : ""}<span class="chip gold">Giorno ${d.day} di 365</span><span class="chip">Settimana ${d.week} · Mese ${d.month}</span>
    <span>${fmtDate(d.date)}</span></div>
    <div class="meta"><span class="chip">${esc(q.cl || CAT_INFO[d.cat] || "")}</span>${stars(d.diff)}</div>`;

  let below = "";
  if (canAnswer) {
    below = (d.catchup ? `<div class="hint">⏪ <b>Recupero del giorno ${d.day}.</b> Vale come se avessi risposto quel giorno. Le risposte degli altri e la soluzione le vedrai dopo aver confermato.</div>` : "") + lifelinesHTML(d) + `<div style="margin-top:18px">${app.selected == null
      ? `<p class="center muted">Tocca una risposta per selezionarla.</p>`
      : `<button class="btn block" onclick="submitAnswer('${gid}')">Conferma la risposta ${LETTERS[app.selected]}${app.armed.para ? " · con Paracadute" : ""}${app.armed.radd ? " · con Raddoppio" : ""}</button>`}</div>`;
  } else if (!d.revealed && mine) {
    const elig = new Set(d.eligible), done = new Set(d.answered);
    const list = d.members.filter(m => elig.has(m.id) || done.has(m.id));
    below = `<div class="panel waitbox"><h3>Risposta registrata ✔</h3>
      <p>${mine.raddoppio ? "Hai giocato il <b>Raddoppio</b>. " : ""}${mine.paracadute ? "Hai aperto il <b>Paracadute</b>. " : ""}In attesa degli altri: <b>${d.answered.length} su ${list.length}</b> hanno risposto.</p>
      <div class="avs">${list.map(m => `<span class="av-wrap ${done.has(m.id) ? "done" : "pending"}">${avatar(m)}</span>`).join("")}</div>
      <p class="muted">Le risposte si svelano quando hanno risposto tutti, oppure a mezzanotte.</p></div>`;
  } else if (d.revealed) {
    const rows = (d.answers || []).slice().sort((a, b) => b.points - a.points);
    const answeredIds = new Set(rows.map(r => r.user_id));
    const missing = d.members.filter(m => !answeredIds.has(m.id) && d.eligible.includes(m.id));
    const aidIcon = r => [...r.aids.map(k => ({ meta: "½", casa: "🏠", pubblico: "👥" }[k])), r.paracadute ? "🪂" : "", r.raddoppio ? "×2" : "", r.recupero ? "⏪" : ""].filter(Boolean).join(" ");
    below = `<div class="panel"><h3>${d.is_today ? "Risultati di oggi" : "Risultati del giorno " + d.day}</h3>
      ${!mine && d.is_today ? `<p class="muted">Non hai risposto in tempo: oggi 0 punti.</p>` : ""}
      <table class="results">${rows.map(r => { const m = memberById[r.user_id] || { name: "Ex giocatore" }; return `<tr><td>${avatar(m, "sm")}</td><td>${esc(m.name)}</td><td>${LETTERS[r.choice]}</td><td class="muted">${aidIcon(r)}</td>
        <td class="pts ${r.points > 0 ? "pos-pts" : r.points < 0 ? "neg-pts" : ""}">${signed(r.points)}</td></tr>`; }).join("")}
      ${missing.map(m => `<tr><td>${avatar(m, "sm")}</td><td>${esc(m.name)}</td><td class="muted" colspan="2">non ha risposto</td><td class="pts">0</td></tr>`).join("")}</table>
      <p class="muted" style="margin-bottom:0">Risposta giusta: <b style="color:var(--green2)">${LETTERS[d.correct]}</b></p></div>
      ${mine && mine.recupero ? (ci.left > 0
        ? `<p class="center"><button class="btn" onclick="go('#/g/${gid}/giorno/${ci.next}')">⏪ Prossima da recuperare (${ci.left} ${ci.left == 1 ? "rimasta" : "rimaste"})</button></p>`
        : `<div class="panel center">🎉 <b>Sei in pari!</b> Hai recuperato tutte le domande. Da domani si gioca alla pari con gli altri.<p><button class="btn ghost" onclick="go('#/g/${gid}/classifiche')">🏆 Vedi le classifiche</button></p></div>`) : ""}
      ${d.is_today ? `<p class="center"><button class="btn ghost" onclick="go('#/g/${gid}/classifiche')">🏆 Vedi le classifiche</button></p>` : ""}`;
  }
  if (d.today > 365 && !isArchive) below += `<div class="panel center">🎉 La sfida di 365 giorni è conclusa! Guarda la classifica finale.</div>`;

  view(`${demoBanner()}${topbar(esc(d.group.name), isArchive ? `#/g/${gid}/archivio` : "#/")}${head}${qtext}${seq}${matrix}${aidResults}${answersHTML}${below}${bottomNav(isArchive ? "archivio" : "oggi", gid)}`);
}

function catchupPanel(gid, ci) {
  const until = ci.until ? fmtDate(ci.until, { day: "numeric", month: "long" }) : "";
  return `<div class="panel catchup"><div class="row"><span style="font-size:30px">⏪</span><div class="grow"><b>Mettiti in pari</b><br>
    <span class="muted">Sei entrato a sfida iniziata: puoi recuperare ${ci.left} ${ci.left == 1 ? "domanda" : "domande"} dei giorni passati${until ? ` entro il ${until}` : ""}. Valgono come se le avessi giocate quel giorno.</span></div></div>
    <button class="btn block" style="margin-top:12px" onclick="go('#/g/${gid}/giorno/${ci.next}')">Recupera ora</button></div>`;
}

function lifelinesHTML(d) {
  const st = d.aids || {}, today = st.oggi;
  const btn = (k, label, extra = "") => {
    const info = AID_INFO[k];
    let cls = "life", dis = false, sub = info.name;
    if (k === "paracadute" || k === "raddoppio") {
      const armed = k === "paracadute" ? app.armed.para : app.armed.radd;
      if (!st[k]) { cls += " used"; dis = true; }
      else if (k === "paracadute" && (today || app.armed.radd)) dis = true;
      else if (k === "raddoppio" && app.armed.para) dis = true;
      if (armed) cls += " armed";
    } else {
      if (!st[k]) { cls += " used"; dis = true; }
      else if (today) dis = true;
      if (k === "pubblico" && (d.pubblico_tot || 0) < 3 && st[k]) { dis = true; sub = "Pubblico (vuoto)"; }
    }
    return `<button class="${cls}" ${dis ? "disabled" : ""} onclick="lifeline('${d.group.id}','${k}')" title="${esc(info.name + ": " + info.text)}">${label}<small>${sub}</small></button>`;
  };
  return `<div class="lifelines">${btn("meta", "½")}${btn("casa", ICONS.house)}${btn("pubblico", ICONS.people)}${btn("paracadute", ICONS.para)}${btn("raddoppio", "×2")}</div>
    <p class="lifelegend">${d.catchup ? `Aiuti del mese ${d.month} di sfida (uno per domanda) · Raddoppio della settimana ${d.week}` : "Aiuti: uno per tipo ogni mese di sfida (al massimo uno al giorno) · Raddoppio: uno a settimana"}${st.oggi ? ` · <b>${d.catchup ? "hai già usato un aiuto per questa domanda" : "oggi hai già usato un aiuto"}</b>` : ""}</p>`;
}

function pick(i) { app.selected = i; drawDay(app.cache.day.group.id, app.cache.day, false); }

async function lifeline(gid, k) {
  const info = AID_INFO[k];
  if (k === "paracadute" || k === "raddoppio") {
    if (k === "paracadute") app.armed.para = !app.armed.para; else app.armed.radd = !app.armed.radd;
    toast(((k === "paracadute" ? app.armed.para : app.armed.radd) ? "Attivato: " : "Disattivato: ") + info.name + " — si applica quando confermi la risposta.");
    return drawDay(gid, app.cache.day, false);
  }
  if (app.armed.para) return toast("Hai già scelto il Paracadute come aiuto di oggi.", true);
  const ok = await confirmBox(`Usare ${info.name}?`, `<p>${info.text}</p><p class="muted">Ti resterà disponibile di nuovo dal prossimo mese di sfida, e oggi non potrai usare altri aiuti (il Raddoppio sì).</p>`, "Usa l'aiuto");
  if (!ok) return;
  const cur = app.cache.day;
  const d = await safe(() => app.api.useAid(gid, k, cur.catchup ? cur.day : null));
  if (d) { app.cache.day = d; if (app.selected != null && d.my_aids.some(a => a.kind === "meta" && a.data.removed.includes(app.selected))) app.selected = null; drawDay(gid, d, false); }
}

async function submitAnswer(gid) {
  const d = app.cache.day, i = app.selected;
  if (i == null) return;
  const q = d.question;
  const label = q.k === "figure" ? `la figura <b>${LETTERS[i]}</b>` : `<b>${LETTERS[i]}: ${esc(q.o[i])}</b>`;
  const extras = [app.armed.para ? "🪂 Paracadute: se sbagli, 0 punti invece di −1." : "", app.armed.radd ? "×2 Raddoppio: +4 se indovini, −2 se sbagli." : ""].filter(Boolean).map(x => `<p>${x}</p>`).join("");
  const ok = await confirmBox("È la tua risposta definitiva?", `<p>Hai scelto ${label}.</p>${extras}<p class="muted">Dopo la conferma non si può più cambiare.</p>`, "Sì, definitiva", "Ci penso ancora");
  if (!ok) return;
  const n = await safe(() => app.api.submit(gid, i, app.armed.para, app.armed.radd, d.catchup ? d.day : null));
  if (n) d.catchup ? renderToday(gid, d.day) : renderToday(gid);
}

// ====================================================================== CLASSIFICHE
async function renderBoards(gid, period = app.cache.period || "giorno", idx = null) {
  app.cache.period = period;
  view(`${demoBanner()}${topbar("Classifiche", "#/")}<div class="spinner"></div>${bottomNav("classifiche", gid)}`);
  const [lb, hon] = await Promise.all([safe(() => app.api.leaderboard(gid, period, idx)), safe(() => app.api.honors(gid))]);
  if (!lb) return;
  const mem = Object.fromEntries(lb.members.map(m => [m.id, m]));
  const maxDay = Math.max(1, lb.last_revealed), curWeek = Math.min(52, Math.floor((Math.min(lb.today, 365) + 6) / 7)), curMonth = Math.floor((curWeek + 3) / 4);
  let label = "", prev = null, next = null;
  if (period === "giorno") { label = `Giorno ${lb.idx}`; prev = lb.idx > 1 ? lb.idx - 1 : null; next = lb.idx < maxDay ? lb.idx + 1 : null; }
  if (period === "settimana") { label = `Settimana ${lb.idx} · giorni ${lb.from}–${lb.to}`; prev = lb.idx > 1 ? lb.idx - 1 : null; next = lb.idx < curWeek ? lb.idx + 1 : null; }
  if (period === "mese") { label = `Mese ${lb.idx} · settimane ${4 * lb.idx - 3}–${Math.min(52, 4 * lb.idx)}`; prev = lb.idx > 1 ? lb.idx - 1 : null; next = lb.idx < curMonth ? lb.idx + 1 : null; }
  if (period === "sfida") label = "Classifica finale della sfida";
  const winners = new Set(lb.winners || []);
  const sub = r => {
    let s = `✓ ${r.correct} · ✗ ${r.wrong}${r.missed ? ` · – ${r.missed}` : ""}`;
    if (period === "mese") s = `🏆 ${r.wins} ${r.wins === 1 ? "settimana vinta" : "settimane vinte"} · ` + s;
    if (period === "sfida") s = `🏆 ${r.wins} ${r.wins === 1 ? "mese vinto" : "mesi vinti"} · ` + s;
    return s;
  };
  let pos = 0, lastKey = null;
  const rows = lb.rows.map((r, i) => {
    const key = period === "mese" || period === "sfida" ? `${r.wins}|${r.points}` : `${r.points}|${r.correct}`;
    if (key !== lastKey) { pos = i + 1; lastKey = key; }
    const m = mem[r.user_id] || { name: "?" };
    return `<li class="${pos === 1 ? "first" : ""} ${r.user_id === app.profile.id ? "me" : ""}"><span class="pos">${pos}</span>${avatar(m, "sm")}
      <span class="nm">${esc(m.name)}${winners.has(r.user_id) ? '<span class="crown">👑</span>' : ""}<span class="sub">${sub(r)}</span></span><span class="pt">${signed(r.points)}</span></li>`;
  }).join("");
  let status = "";
  if (period === "giorno") status = lb.complete ? "" : `<p class="center muted">Giorno non ancora svelato.</p>`;
  else if (lb.complete && winners.size) status = `<div class="panel center"><b style="color:var(--gold2)">👑 ${period === "settimana" ? "Vincitore della settimana" : period === "mese" ? "Vincitore del mese" : "Vincitore della sfida"}:</b> ${[...winners].map(u => esc((mem[u] || {}).name)).join(" e ")}</div>`;
  else if (!lb.complete) status = `<p class="center muted">Classifica provvisoria: ${period === "settimana" ? "la settimana è in corso" : period === "mese" ? "il mese è in corso" : "la sfida è in corso"}.</p>`;
  const rule = { giorno: "Punti del giorno: +2 giusta, −1 sbagliata, 0 se non rispondi (Raddoppio ±, Paracadute 0).",
    settimana: "Vince la settimana chi fa più punti; a parità, chi ha più risposte giuste.",
    mese: "Vince il mese chi ha vinto più settimane; a parità, chi ha più punti nel mese.",
    sfida: "Vince la sfida chi ha vinto più mesi; a parità, chi ha più punti in totale." }[period];

  const name = u => esc((mem[u] || { name: "Ex giocatore" }).name);
  const honorsHTML = hon && (hon.weeks.length || hon.months.length) ? `<div class="panel"><h3>📜 Albo d'oro</h3>
    ${hon.months.length ? `<p><b>Mesi</b></p><ul class="daylist">${hon.months.slice().reverse().map(m => `<li style="cursor:default"><span class="grow">Mese ${m.n}</span><span>${m.winners.length ? "👑 " + m.winners.map(name).join(", ") : '<span class="muted">nessun vincitore</span>'}</span></li>`).join("")}</ul>` : ""}
    ${hon.weeks.length ? `<p><b>Settimane</b></p><ul class="daylist">${hon.weeks.slice().reverse().map(w => `<li onclick="renderBoards('${gid}','settimana',${w.n})"><span class="grow">Settimana ${w.n}</span><span>${w.winners.length ? "🏆 " + w.winners.map(name).join(", ") : '<span class="muted">nessuno</span>'}</span></li>`).join("")}</ul>` : ""}
  </div>` : "";

  view(`${demoBanner()}${topbar("Classifiche", "#/")}
    <div class="tabs">${["giorno", "settimana", "mese", "sfida"].map(p => `<button class="${p === period ? "on" : ""}" onclick="renderBoards('${gid}','${p}')">${p[0].toUpperCase() + p.slice(1)}</button>`).join("")}</div>
    <div class="periodnav">${period !== "sfida" ? `<button class="iconbtn" ${prev ? `onclick="renderBoards('${gid}','${period}',${prev})"` : "disabled"}>‹</button>` : ""}<b>${label}</b>${period !== "sfida" ? `<button class="iconbtn" ${next ? `onclick="renderBoards('${gid}','${period}',${next})"` : "disabled"}>›</button>` : ""}</div>
    ${status}<ul class="ladder">${rows}</ul><p class="muted center" style="font-size:14px">${rule}</p>${honorsHTML}${bottomNav("classifiche", gid)}`);
}

// ====================================================================== ARCHIVIO
async function renderArchive(gid) {
  view(`${demoBanner()}${topbar("Archivio", "#/")}<div class="spinner"></div>${bottomNav("archivio", gid)}`);
  const list = await safe(() => app.api.history(gid));
  if (!list) return;
  view(`${demoBanner()}${topbar("Archivio", "#/")}<div class="panel"><ul class="daylist">${list.map(x => {
    let r;
    if (x.catchup) r = `<span class="res-todo">⏪ da recuperare</span>`;
    else if (!x.revealed) r = `<span class="res-no">${x.answered ? "in attesa" : "da giocare"}</span>`;
    else if (!x.answered) r = `<span class="res-no">non giocata · 0</span>`;
    else r = `<span class="${x.ok ? "res-ok" : "res-ko"}">${x.ok ? "✓" : "✗"} ${signed(x.points)}</span>`;
    return `<li onclick="go('#/g/${gid}/giorno/${x.day}')"><b style="width:44px">${x.day}</b><span class="grow">${esc(x.cat)} ${stars(x.diff)}</span>${r}</li>`;
  }).join("")}</ul></div>${bottomNav("archivio", gid)}`);
}

// ====================================================================== GRUPPO
async function renderGroupInfo(gid) {
  view(`${demoBanner()}${topbar("Gruppo", "#/")}<div class="spinner"></div>${bottomNav("gruppo", gid)}`);
  const d = await safe(() => app.api.getDay(gid));
  if (!d) return;
  const g = d.group, isOwner = g.owner === app.profile.id;
  const link = `${location.origin}${location.pathname}?invito=${g.invite_code}`;
  app.cache.invite = { link, code: g.invite_code, name: g.name };
  view(`${demoBanner()}${topbar(esc(g.name), "#/")}
    <div class="panel center"><h3>Invita qualcuno</h3>
      <p class="muted">Manda il link a chi vuoi far giocare. Chi lo apre si registra ed entra direttamente nel gruppo.</p>
      <div class="code">${esc(g.invite_code)}</div>
      <div class="row wrap" style="justify-content:center"><button class="btn" onclick="shareInvite()">📤 Condividi invito</button><button class="btn ghost" onclick="copyInvite()">🔗 Copia link</button></div>
      ${isOwner ? `<p><a href="#" onclick="newInvite('${gid}');return false">Genera un nuovo codice</a> <span class="muted">(il vecchio smette di funzionare)</span></p>` : ""}
    </div>
    <div class="panel"><h3>Partecipanti (${d.members.length})</h3><ul class="ladder">${d.members.map(m => `<li>${avatar(m, "sm")}<span class="nm">${esc(m.name)}</span>${m.id === g.owner ? '<span class="chip">creatore</span>' : ""}
      ${isOwner && m.id !== app.profile.id ? `<button class="btn danger" style="padding:6px 12px;font-size:14px" onclick="removeMember('${gid}','${m.id}','${esc(m.name).replace(/'/g, "")}')">Rimuovi</button>` : ""}</li>`).join("")}</ul></div>
    <div class="panel"><h3>La sfida</h3><p>Iniziata ${fmtDate(g.start_date, { day: "numeric", month: "long", year: "numeric" })} · oggi è il giorno <b>${Math.min(d.today, 365)}</b> di 365.</p>
      <div class="row wrap">${isOwner ? `<button class="btn ghost" onclick="renameGroup('${gid}')">✏️ Rinomina</button>` : ""}<button class="btn danger" onclick="leaveGroup('${gid}')">Lascia il gruppo</button></div></div>
    ${bottomNav("gruppo", gid)}`);
}
async function shareInvite() {
  const { link, name, code } = app.cache.invite;
  const text = `Ti sfido a The Quizz! Una domanda da QI al giorno nel gruppo “${name}”. Entra da qui: ${link} (codice ${code})`;
  if (navigator.share) { try { await navigator.share({ title: "The Quizz", text, url: link }); } catch (e) { } }
  else copyInvite();
}
async function copyInvite() {
  try { await navigator.clipboard.writeText(app.cache.invite.link); toast("Link copiato"); }
  catch (e) { prompt("Copia questo link:", app.cache.invite.link); }
}
async function newInvite(gid) { if (await confirmBox("Nuovo codice", "Il vecchio link d'invito smetterà di funzionare. Procedo?")) { if (await safe(() => app.api.newInvite(gid))) renderGroupInfo(gid); } }
async function removeMember(gid, uid, name) { if (await confirmBox("Rimuovere?", `${esc(name)} uscirà dal gruppo e dalle classifiche.`, "Rimuovi")) { await safe(() => app.api.removeMember(gid, uid)); renderGroupInfo(gid); } }
async function renameGroup(gid) {
  const n = prompt("Nuovo nome del gruppo:"); if (!n || !n.trim()) return;
  await safe(() => app.api.rename(gid, n.trim())); renderGroupInfo(gid);
}
async function leaveGroup(gid) {
  if (!(await confirmBox("Lasciare il gruppo?", "Uscirai dalla sfida e dalle classifiche. Potrai rientrare solo con un nuovo invito.", "Lascia"))) return;
  if ((await safe(() => app.api.leave(gid))) !== undefined) go("#/");
}

// ====================================================================== IMPOSTAZIONI
function renderSettings() {
  view(`${demoBanner()}${topbar("Impostazioni", "#/")}
    <div class="panel row" style="gap:14px">${avatar(app.profile, "lg")}<div class="grow"><b style="font-size:20px">${esc(app.profile.name)}</b><div class="muted">${esc(app.session && app.session.user.email || "")}</div></div></div>
    <div class="panel stack">
      <button class="btn ghost block" onclick="go('#/profilo')">👤 Modifica profilo</button>
      <button class="btn ghost block" onclick="go('#/regole')">📖 Come si gioca</button>
    </div>
    <div class="panel" id="notifpanel"><h3>🔔 Notifiche</h3><div id="nbody"><p class="muted">Controllo…</p></div></div>
    <div class="panel"><h3>Aggiornamenti</h3><p class="muted">Versione installata: <b>${APP_VERSION}</b></p><div id="upd"></div>
      <button class="btn ghost block" onclick="checkUpdates()">🔄 Cerca aggiornamenti</button></div>
    <div class="panel">${app.api.demo ? `<button class="btn danger block" onclick="app.api.reset();location.reload()">Ricomincia la demo</button>` : `<button class="btn danger block" onclick="logout()">Esci dall'account</button>`}</div>
    ${bottomNav("impostazioni")}`);
  renderNotifPanel();
}
async function logout() { if (await confirmBox("Uscire?", "Dovrai inserire di nuovo email e password.")) { await app.api.signOut(); app.session = null; app.profile = null; go("#/"); } }

function registerSW() {
  if (!("serviceWorker" in navigator) || location.protocol === "file:") return;
  navigator.serviceWorker.register("sw.js").then(reg => { app.swReg = reg; }).catch(() => { });
  let reloading = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (app.wantReload && !reloading) { reloading = true; location.reload(); } });
}
async function checkUpdates() {
  const box = $("#upd"); box.innerHTML = `<p class="muted">Controllo in corso…</p>`;
  try {
    const r = await fetch("version.json?t=" + Date.now(), { cache: "no-store" });
    const v = (await r.json()).version;
    if (v === APP_VERSION) { box.innerHTML = `<p>✅ Hai già l'ultima versione.</p>`; return; }
    box.innerHTML = `<p>✨ È disponibile la versione <b>${esc(v)}</b>.</p><button class="btn block" onclick="applyUpdate()">Aggiorna ora</button>`;
  } catch (e) { box.innerHTML = `<p class="muted">Impossibile controllare: sei offline?</p>`; }
}
async function applyUpdate() {
  app.wantReload = true;
  try {
    if (app.swReg) { await app.swReg.update(); if (app.swReg.waiting) app.swReg.waiting.postMessage("skipWaiting"); }
    const keys = await caches.keys(); await Promise.all(keys.map(k => caches.delete(k)));
  } catch (e) { }
  setTimeout(() => location.reload(), 600);
}

// ====================================================================== NOTIFICHE
const PUSH_KEY = (window.QZ_CONFIG || {}).VAPID_PUBLIC_KEY || "";
function isIOS() { return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1); }
function isStandalone() { return window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true; }
function pushSupport() {
  if (isIOS() && !isStandalone()) return "ios-home";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "no";
  return "ok";
}
function keyBytes(b64) {
  const s = b64.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((b64.length + 3) % 4);
  return Uint8Array.from(atob(s), c => c.charCodeAt(0));
}
async function currentSub() {
  if (pushSupport() !== "ok") return null;
  const reg = await navigator.serviceWorker.ready;
  return reg.pushManager.getSubscription();
}
async function syncPush() {
  try {
    if (app.api.demo || !PUSH_KEY || pushSupport() !== "ok" || Notification.permission !== "granted") return;
    const sub = await currentSub();
    if (sub) { const j = sub.toJSON(); await app.api.savePush(j.endpoint, j.keys.p256dh, j.keys.auth); }
  } catch (e) { /* silenzioso */ }
}
async function enablePush() {
  if (!PUSH_KEY && !app.api.demo) return toast("Notifiche non ancora configurate: manca la chiave in config.js (vedi guida).", true);
  const perm = await Notification.requestPermission();
  if (perm !== "granted") { toast("Permesso negato: puoi riattivarlo dalle impostazioni del dispositivo.", true); return renderNotifPanel(); }
  await safe(async () => {
    const reg = await navigator.serviceWorker.ready;
    if (!app.api.demo) {
      let sub = await reg.pushManager.getSubscription();
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(PUSH_KEY) });
      const j = sub.toJSON();
      await app.api.savePush(j.endpoint, j.keys.p256dh, j.keys.auth);
    }
    localStorage.setItem("qz_push_on", "1");
    toast("Notifiche attivate su questo dispositivo 🔔");
  });
  renderNotifPanel();
}
async function disablePush() {
  await safe(async () => {
    const sub = await currentSub();
    if (sub) { await app.api.deletePush(sub.endpoint); await sub.unsubscribe(); }
    localStorage.removeItem("qz_push_on");
    toast("Notifiche disattivate su questo dispositivo");
  });
  renderNotifPanel();
}
async function testPush() {
  const r = await safe(() => app.api.testPush());
  if (r) toast(r.sent ? "Notifica di prova inviata: dovrebbe arrivare tra pochi secondi." : "Nessun dispositivo raggiunto: riattiva le notifiche su questo dispositivo.", !r.sent);
}
async function saveNotifPref(k, v) {
  app.cache.notif = { ...(app.cache.notif || {}), [k]: v };
  await safe(() => app.api.saveNotif(app.cache.notif));
}
async function renderNotifPanel() {
  const box = $("#nbody"); if (!box) return;
  const sup = pushSupport();
  if (sup === "ios-home") {
    box.innerHTML = `<p>Su iPhone le notifiche funzionano solo dall'app installata: in Safari tocca <b>Condividi</b> → <b>Aggiungi alla schermata Home</b>, poi apri The Quizz dall'icona e torna qui.</p>`; return;
  }
  if (sup === "no") { box.innerHTML = `<p class="muted">Questo browser non supporta le notifiche.</p>`; return; }
  if (!PUSH_KEY && !app.api.demo) { box.innerHTML = `<p class="muted">Le notifiche non sono ancora configurate (manca la chiave in config.js: vedi la guida).</p>`; return; }
  const st = await app.api.pushStatus().catch(() => null);
  const prefs = app.cache.notif = (st && st.notif) || { nuova: true, promemoria: true, svelate: true };
  const sub = app.api.demo ? (localStorage.getItem("qz_push_on") && Notification.permission === "granted") : await currentSub();
  const perm = Notification.permission;
  const sw = (k, label, hint) => `<label class="switch"><input type="checkbox" ${prefs[k] ? "checked" : ""} onchange="saveNotifPref('${k}', this.checked)"><span class="grow"><b>${label}</b><br><span class="muted">${hint}</span></span></label>`;
  let html = "";
  if (perm === "denied") html += `<p>Hai bloccato le notifiche per The Quizz. Per riattivarle: ${isIOS() ? "<b>Impostazioni dell'iPhone → Notifiche → The Quizz</b>" : "le impostazioni del sito nel browser"}.</p>`;
  else if (sub) html += `<p>✅ Attive su questo dispositivo${st && st.devices > 1 ? ` (e su altri ${st.devices - 1})` : ""}.</p>
    <div class="row wrap"><button class="btn ghost" onclick="testPush()">📨 Invia una prova</button><button class="btn danger" onclick="disablePush()">Disattiva qui</button></div>`;
  else html += `<p class="muted">Non attive su questo dispositivo.</p><button class="btn block" onclick="enablePush()">🔔 Attiva le notifiche</button>`;
  html += `<div style="margin-top:14px">${sw("nuova", "Domanda del giorno", "Alle 8, se hai sfide da giocare")}${sw("promemoria", "Promemoria serale", "Alle 20, solo se non hai ancora risposto")}${sw("svelate", "Risposte svelate", "Appena hanno risposto tutti")}</div>`;
  box.innerHTML = html;
}
function pushBanner() {
  if (localStorage.getItem("qz_push_banner_off")) return "";
  const sup = pushSupport();
  if (sup === "ok" && (PUSH_KEY || app.api.demo) && Notification.permission === "default")
    return `<div class="panel row" id="pbanner"><span style="font-size:28px">🔔</span><span class="grow">Vuoi un avviso quando arriva la domanda del giorno?</span>
      <button class="btn" style="padding:9px 14px" onclick="enablePush().then(()=>{localStorage.setItem('qz_push_banner_off','1');$('#pbanner')&&$('#pbanner').remove()})">Attiva</button>
      <button class="iconbtn" onclick="localStorage.setItem('qz_push_banner_off','1');this.parentNode.remove()" aria-label="Chiudi">✕</button></div>`;
  if (sup === "ios-home" && PUSH_KEY)
    return `<div class="panel row" id="pbanner"><span style="font-size:24px">📲</span><span class="grow muted">Aggiungi The Quizz alla schermata Home (Condividi → Aggiungi alla schermata Home) per giocare a tutto schermo e ricevere le notifiche.</span>
      <button class="iconbtn" onclick="localStorage.setItem('qz_push_banner_off','1');this.parentNode.remove()" aria-label="Chiudi">✕</button></div>`;
  return "";
}

// ====================================================================== REGOLE
function renderRules() {
  const logged = !!(app.session && app.profile);
  view(`${demoBanner()}${topbar("Come si gioca", logged ? "#/" : "#/")}<div class="rules">
  <div class="panel">
  <h2>L'idea</h2>
  <p>The Quizz è una sfida lunga un anno. Ogni giorno arriva una domanda in stile test del QI con <b>6 risposte possibili</b>, e una sola è giusta. Si gioca in gruppi: famiglia, amici, colleghi. Ognuno risponde dal proprio telefono o computer.</p>

  <h2>La domanda del giorno</h2>
  <ul>
    <li>Le domande sono 365, una al giorno, a partire dal giorno in cui nasce il gruppo (il giorno 1).</li>
    <li>Sono uguali per tutti i partecipanti del gruppo e diventano via via più difficili, da ★ a ★★★★★.</li>
    <li>Hai tempo fino a mezzanotte. Una volta confermata, la risposta non si può più cambiare.</li>
  </ul>

  <h2>Quando si scoprono le risposte</h2>
  <p>Nessuno vede le risposte degli altri finché non hanno risposto <b>tutti</b>, così nessuno può aiutare gli altri. Quando l'ultimo ha risposto si scoprono insieme la soluzione e le scelte di ciascuno. Se qualcuno non risponde, tutto si svela comunque <b>a mezzanotte</b>. Chi si unisce al gruppo a giornata iniziata non blocca lo svelamento di quel giorno.</p>

  <h2>I punti</h2>
  <table><tr><th>Risultato</th><th>Punti</th></tr>
    <tr><td>Risposta giusta</td><td><b>+2</b></td></tr>
    <tr><td>Risposta sbagliata</td><td><b>−1</b></td></tr>
    <tr><td>Nessuna risposta</td><td><b>0</b></td></tr>
    <tr><td>Giusta con il Raddoppio</td><td><b>+4</b></td></tr>
    <tr><td>Sbagliata con il Raddoppio</td><td><b>−2</b></td></tr>
    <tr><td>Sbagliata con il Paracadute</td><td><b>0</b></td></tr></table>

  <h2>Gli aiuti</h2>
  <p>Gli aiuti si scelgono <b>prima</b> di confermare la risposta. Una risposta giusta data con un aiuto vale comunque 2 punti pieni.</p>
  <table><tr><th>Aiuto</th><th>Cosa fa</th><th>Quanti</th></tr>
    <tr><td>½ Metà</td><td>Toglie 3 risposte sbagliate: ne restano 3, tra cui quella giusta.</td><td>1 per mese di sfida</td></tr>
    <tr><td>🏠 Aiuto da casa</td><td>L'esperto ti manda un indizio che ti indirizza senza darti la soluzione.</td><td>1 per mese di sfida</td></tr>
    <tr><td>👥 Pubblico</td><td>Mostra in percentuale come hanno risposto i giocatori di <b>altri gruppi</b> che hanno già affrontato la domanda. I membri del tuo gruppo sono sempre esclusi. Servono almeno 3 risposte: se non ci sono ancora, il pulsante resta spento e l'aiuto non si consuma.</td><td>1 per mese di sfida</td></tr>
    <tr><td>🪂 Paracadute</td><td>Se sbagli prendi 0 invece di −1.</td><td>1 per mese di sfida</td></tr>
    <tr><td>×2 Raddoppio</td><td>Una puntata: +4 se indovini, −2 se sbagli.</td><td>1 per settimana di sfida</td></tr></table>
  <ul>
    <li>Al massimo <b>un aiuto al giorno</b> tra Metà, Aiuto da casa, Pubblico e Paracadute.</li>
    <li>Il Raddoppio non conta nel limite giornaliero, ma <b>non si può combinare con il Paracadute</b>.</li>
    <li>Gli aiuti non usati non si accumulano: a ogni nuovo mese (o settimana, per il Raddoppio) si riparte con la dotazione piena.</li>
    <li>Quando si svelano le risposte, accanto al nome di ciascuno compaiono gli aiuti che ha usato.</li>
  </ul>

  <h2>Settimane, mesi e vincitori</h2>
  <p>Il calendario della sfida parte dal giorno 1 del gruppo: una <b>settimana</b> sono 7 giorni e un <b>mese</b> sono 4 settimane. In tutto sono 52 settimane e 13 mesi; il giorno 365 si aggiunge all'ultima settimana.</p>
  <ul>
    <li><b>Vincitore della settimana:</b> chi fa più punti nei 7 giorni. A parità vince chi ha più risposte giuste; se resta la parità, vincono entrambi.</li>
    <li><b>Vincitore del mese:</b> chi vince più settimane in quel mese. A parità vince chi ha fatto più punti nel mese.</li>
    <li><b>Vincitore della sfida:</b> chi vince più mesi. A parità vince chi ha più punti in tutto l'anno.</li>
  </ul>

  <h2>Le classifiche</h2>
  <p>Nella sezione Classifiche trovi la classifica del <b>giorno</b>, della <b>settimana</b>, del <b>mese</b> e quella complessiva della <b>sfida</b>, con le frecce per sfogliare i periodi passati. L'<b>Albo d'oro</b> raccoglie i vincitori di tutte le settimane e i mesi conclusi. Nell'<b>Archivio</b> puoi rivedere ogni domanda già giocata con la sua soluzione.</p>

  <h2>Mettiti in pari</h2>
  <p>Chi entra in un gruppo a sfida già iniziata può recuperare le domande dei giorni precedenti al suo ingresso, <b>entro 7 giorni</b>. Le trova nella scheda <b>Oggi</b> (riquadro “Mettiti in pari”) e nell'<b>Archivio</b>.</p>
  <ul><li>Ogni domanda recuperata vale come se fosse stata giocata quel giorno: i punti finiscono nella sua settimana e nel suo mese, e classifiche e vincitori si aggiornano.</li>
  <li>Si possono usare gli aiuti del mese di sfida a cui appartiene la domanda, con le stesse regole.</li>
  <li>Finché una domanda è da recuperare, la soluzione e le risposte degli altri restano nascoste; si vedono subito dopo aver confermato.</li>
  <li>I giorni saltati da chi era già nel gruppo non si recuperano: valgono 0.</li>
  <li>Nei risultati, il simbolo ⏪ indica una risposta data in recupero.</li></ul>

  <h2>Gruppi e inviti</h2>
  <ul>
    <li>Puoi creare quanti gruppi vuoi e far parte di più gruppi: ognuno ha la sua sfida, i suoi punti e i suoi aiuti.</li>
    <li>Per invitare qualcuno, apri <b>Gruppo</b> e condividi il link o il codice di 6 caratteri, per esempio su WhatsApp.</li>
    <li>Chi ha creato il gruppo può rinominarlo, rimuovere partecipanti e generare un nuovo codice.</li>
  </ul>

  <h2>Le notifiche</h2>
  <p>Da <b>Impostazioni → Notifiche</b> puoi ricevere tre avvisi, ognuno attivabile o disattivabile:</p>
  <ul><li><b>Domanda del giorno</b>: alle 8 del mattino, se hai sfide ancora da giocare.</li>
  <li><b>Promemoria</b>: alle 20, solo se in qualche gruppo non hai ancora risposto.</li>
  <li><b>Risposte svelate</b>: appena tutti hanno risposto.</li></ul>
  <p>Le notifiche si attivano separatamente su ogni dispositivo. <b>Su iPhone</b> funzionano solo dall'app aggiunta alla schermata Home: in Safari tocca <b>Condividi → Aggiungi alla schermata Home</b>, poi apri The Quizz dall'icona e attivale.</p>

  <h2>I tipi di domande</h2>
  <ul>
    <li><b>Serie numeriche:</b> trova il numero che continua la serie.</li>
    <li><b>Serie di lettere:</b> come le serie numeriche, ma con l'alfabeto internazionale di 26 lettere.</li>
    <li><b>Figure:</b> matrici 3×3 di figure; scopri le regole lungo le righe (forma, numero, colore, grandezza, orientamento) e scegli la figura mancante.</li>
    <li><b>Analogie:</b> “A sta a B come C sta a…”.</li>
    <li><b>L'intruso:</b> l'unico elemento che non c'entra con gli altri.</li>
    <li><b>Logica:</b> deduzioni, ordinamenti, orologi, età e piccoli problemi con un trabocchetto.</li>
  </ul>

  <h2>Consigli</h2>
  <ul><li>Nelle serie guarda le differenze tra numeri vicini, e poi le differenze delle differenze.</li>
  <li>Nelle figure osserva un aspetto alla volta: prima la forma, poi il numero, poi il colore.</li>
  <li>Tieni il Raddoppio per le domande in cui ti senti sicuro e il Paracadute per quelle in cui hai dubbi.</li></ul>
  </div></div>${logged ? bottomNav("regole") : `<p class="center"><button class="btn" onclick="go('#/')">Torna all'accesso</button></p>`}`);
}

boot();
