// Accesso ai dati: Supabase (normale) oppure modalità demo locale
(function () {
  const CFG = window.QZ_CONFIG || {};
  const params = new URLSearchParams(location.search);
  const DEMO = !CFG.SUPABASE_URL || params.has("demo");

  const AUTH_IT = [
    [/invalid login credentials/i, "Email o password non corretti."],
    [/user already registered/i, "Esiste già un account con questa email: usa “Accedi”."],
    [/password should be at least/i, "La password deve avere almeno 6 caratteri."],
    [/email not confirmed/i, "Devi prima confermare l'email: controlla la posta."],
    [/unable to validate email|invalid email/i, "Indirizzo email non valido."],
    [/rate limit|too many/i, "Troppi tentativi ravvicinati: riprova tra qualche minuto."],
    [/failed to fetch|network/i, "Connessione assente: controlla internet e riprova."]
  ];
  function itErr(e) {
    const m = (e && (e.message || e.error_description)) || String(e);
    for (const [re, t] of AUTH_IT) if (re.test(m)) return new Error(t);
    return new Error(m);
  }
  const appUrl = () => location.origin + location.pathname;

  class SupaAPI {
    constructor() {
      this.demo = false;
      this.sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
      });
    }
    async session() { const { data } = await this.sb.auth.getSession(); return data.session; }
    onAuth(cb) { this.sb.auth.onAuthStateChange((ev, s) => cb(ev, s)); }
    async signIn(email, password) { const { data, error } = await this.sb.auth.signInWithPassword({ email, password }); if (error) throw itErr(error); return data; }
    async signUp(email, password) { const { data, error } = await this.sb.auth.signUp({ email, password, options: { emailRedirectTo: appUrl() } }); if (error) throw itErr(error); return data; }
    async resetPassword(email) { const { error } = await this.sb.auth.resetPasswordForEmail(email, { redirectTo: appUrl() }); if (error) throw itErr(error); }
    async updatePassword(password) { const { error } = await this.sb.auth.updateUser({ password }); if (error) throw itErr(error); }
    async signOut() { await this.sb.auth.signOut(); }
    async rpc(fn, args) { const { data, error } = await this.sb.rpc(fn, args || {}); if (error) throw itErr(error); return data; }
    async myProfile() {
      const s = await this.session(); if (!s) return null;
      const viaRpc = async () => { const { data, error } = await this.sb.rpc("qz_my_profile"); if (error) throw error; return data; };
      const viaTable = async () => { const { data, error } = await this.sb.from("qz_profiles").select("*").eq("id", s.user.id).maybeSingle(); if (error) throw error; return data; };
      const once = async () => {
        try { return await viaRpc(); }
        catch (e) { if (/qz_my_profile|PGRST202|schema cache/i.test((e && e.message) || "")) return await viaTable(); throw e; }
      };
      try { return await once(); }
      catch (e) {
        // alla riapertura l'accesso può essere scaduto o la rete non ancora pronta: rinnova e riprova
        try { await this.sb.auth.refreshSession(); } catch (_) { /* riprova comunque */ }
        await new Promise(r => setTimeout(r, 800));
        try { return await once(); } catch (e2) { throw itErr(e2); }
      }
    }
    saveProfile(name, avatar, color) { return this.rpc("qz_save_profile", { p_name: name, p_avatar: avatar, p_color: color }); }
    myGroups() { return this.rpc("qz_my_groups"); }
    createGroup(name) { return this.rpc("qz_create_group", { p_name: name }); }
    joinGroup(code) { return this.rpc("qz_join_group", { p_code: code }); }
    getDay(g, d) { return this.rpc("qz_get_day", { g, d: d == null ? null : d }); }
    // p_day si invia solo per i recuperi, così l'app funziona anche con un database non ancora aggiornato
    useAid(g, kind, day) { const a = { g, p_kind: kind }; if (day != null) a.p_day = day; return this.rpc("qz_use_aid", a); }
    submit(g, choice, para, radd, day) { const a = { g, p_choice: choice, p_paracadute: !!para, p_raddoppio: !!radd }; if (day != null) a.p_day = day; return this.rpc("qz_submit", a); }
    leaderboard(g, period, idx) { return this.rpc("qz_leaderboard", { g, p_period: period, p_idx: idx == null ? null : idx }); }
    honors(g) { return this.rpc("qz_honors", { g }); }
    history(g) { return this.rpc("qz_history", { g }); }
    leave(g) { return this.rpc("qz_leave_group", { g }); }
    removeMember(g, u) { return this.rpc("qz_remove_member", { g, p_user: u }); }
    rename(g, name) { return this.rpc("qz_rename_group", { g, p_name: name }); }
    newInvite(g) { return this.rpc("qz_new_invite", { g }); }
    pushStatus() { return this.rpc("qz_push_status"); }
    savePush(endpoint, p256dh, auth) { return this.rpc("qz_save_push", { p_endpoint: endpoint, p_p256dh: p256dh, p_auth: auth }); }
    deletePush(endpoint) { return this.rpc("qz_delete_push", { p_endpoint: endpoint }); }
    saveNotif(prefs) { return this.rpc("qz_save_notif", { p: prefs }); }
    async testPush() {
      const { data, error } = await this.sb.functions.invoke("qz-notify", { body: { type: "test" } });
      if (error) throw new Error("La funzione delle notifiche non risponde: controlla che “qz-notify” sia pubblicata (vedi guida).");
      return data;
    }
  }

  // ------------------------------------------------------------------ DEMO
  const wk = d => Math.min(52, Math.floor((d + 6) / 7));
  const mo = d => Math.floor((wk(d) + 3) / 4);
  const wFirst = w => 7 * (w - 1) + 1, wLast = w => (w >= 52 ? 365 : 7 * w);
  const mFirst = m => 28 * (m - 1) + 1, mLast = m => (m >= 13 ? 365 : 28 * m);
  const pts = (a, c) => a.c === c ? (a.r ? 4 : 2) : (a.p ? 0 : (a.r ? -2 : -1));
  const isoDate = off => { const d = new Date(); d.setDate(d.getDate() + off); return d.toISOString().slice(0, 10); };

  class DemoAPI {
    constructor() {
      this.demo = true;
      this.Q = window.QZ_DEMO_QUESTIONS || [];
      this.KEY = "qz_demo_state_v1";
      try { this.s = JSON.parse(localStorage.getItem(this.KEY)); } catch (e) { this.s = null; }
      if (!this.s) this.reset(false);
    }
    reset(save = true) {
      const today = 9;
      const s = {
        today,
        profile: { id: "me", name: "Tu", avatar: "🦁", color: "#f5a623" },
        people: {
          me: null,
          b1: { id: "b1", name: "Giulia", avatar: "🐱", color: "#4fc3f7" },
          b2: { id: "b2", name: "Paolo", avatar: "🦊", color: "#81c784" },
          b3: { id: "b3", name: "Sara", avatar: "🦉", color: "#ce93d8" }
        },
        group: { id: "demo", name: "Sfida demo", owner: "me", invite_code: "DEMO42", start_date: isoDate(-(today - 1)) },
        answers: {}, aids: {}
      };
      for (let d = 1; d < today; d++) {
        s.answers[d] = {};
        const c = this.Q[d - 1].correct;
        for (const [u, p] of [["me", .55], ["b1", .65], ["b2", .5], ["b3", .6]]) {
          const ok = Math.random() < p;
          s.answers[d][u] = { c: ok ? c : (c + 1 + Math.floor(Math.random() * 5)) % 6, p: false, r: d === 3 && u === "b1" };
        }
      }
      this.s = s; if (save) this.save();
    }
    save() { localStorage.setItem(this.KEY, JSON.stringify(this.s)); }
    members() { return ["me", "b1", "b2", "b3"].map(id => id === "me" ? this.s.profile : this.s.people[id]); }
    revealed(d) { return d < this.s.today || (this.s.answers[d] && Object.keys(this.s.answers[d]).length === 4); }
    aidStatus(t) {
      const m = mo(t), w = wk(t);
      const my = d => (this.s.aids[d] && this.s.aids[d].me) || [];
      let oggi = (my(t)[0] || {}).kind || null;
      const a = this.s.answers[t] && this.s.answers[t].me;
      if (!oggi && a && a.p) oggi = "paracadute";
      const usedAid = k => Object.keys(this.s.aids).some(d => mo(+d) === m && my(+d).some(x => x.kind === k));
      const usedAns = k => Object.keys(this.s.answers).some(d => (k === "p" ? mo(+d) === m : wk(+d) === w) && this.s.answers[d].me && this.s.answers[d].me[k]);
      return { mese: m, settimana: w, oggi, meta: !usedAid("meta"), casa: !usedAid("casa"), pubblico: !usedAid("pubblico"), paracadute: !usedAns("p"), raddoppio: !usedAns("r") };
    }
    async session() { return { user: { id: "me", email: "demo@thequizz" } }; }
    onAuth() {}
    async signIn() { return {}; } async signUp() { return {}; } async resetPassword() {} async updatePassword() {}
    async signOut() { this.reset(); location.reload(); }
    async myProfile() { return this.s.profile; }
    async saveProfile(name, avatar, color) { Object.assign(this.s.profile, { name, avatar, color }); this.save(); return this.s.profile; }
    async myGroups() {
      const t = this.s.today, ans = this.s.answers[t] || {};
      return [{ ...this.s.group, today: t, members: 4, answered_today: !!ans.me, revealed_today: this.revealed(t), answers_today: Object.keys(ans).length, eligible_today: 4 }];
    }
    async createGroup() { throw new Error("Nella demo c'è un solo gruppo: con Supabase collegato potrai crearne quanti vuoi."); }
    async joinGroup() { throw new Error("Nella demo non si possono usare codici invito."); }
    async getDay(g, d) {
      const s = this.s, t = s.today; d = d || t;
      if (d < 1 || d > t) throw new Error("Giorno non disponibile");
      const q = this.Q[d - 1], rev = this.revealed(d), ans = s.answers[d] || {}, mine = ans.me;
      const myAids = ((s.aids[d] && s.aids[d].me) || []);
      const res = {
        group: s.group, day: d, today: t, is_today: d === t, date: isoDate(d - t), week: wk(d), month: mo(d),
        cat: q.payload.c, diff: q.diff, question: q.payload, revealed: rev,
        mine: mine ? { choice: mine.c, paracadute: mine.p, raddoppio: mine.r } : null,
        my_aids: myAids, eligible: ["me", "b1", "b2", "b3"], answered: Object.keys(ans), members: this.members()
      };
      if (rev) {
        res.correct = q.correct;
        res.answers = Object.entries(ans).map(([u, a]) => ({ user_id: u, choice: a.c, paracadute: a.p, raddoppio: a.r, points: pts(a, q.correct),
          aids: ((s.aids[d] && s.aids[d][u]) || []).map(x => x.kind) }));
      }
      if (d === t) { res.aids = this.aidStatus(t); res.pubblico_tot = 37; }
      return res;
    }
    async useAid(g, kind) {
      const t = this.s.today, st = this.aidStatus(t), q = this.Q[t - 1];
      if (this.s.answers[t] && this.s.answers[t].me) throw new Error("Hai già risposto: gli aiuti si usano prima di rispondere");
      if (st.oggi) throw new Error("Hai già usato un aiuto oggi");
      if (!st[kind]) throw new Error("Hai già usato questo aiuto in questo mese di sfida");
      let data;
      if (kind === "meta") data = { removed: q.meta };
      else if (kind === "casa") data = { hint: q.hint };
      else {
        const c = [0, 0, 0, 0, 0, 0]; c[q.correct] = 15;
        for (let i = 0; i < 22; i++) c[Math.floor(Math.random() * 6)]++;
        data = { tot: c.reduce((a, b) => a + b, 0), c };
      }
      (this.s.aids[t] = this.s.aids[t] || {}).me = [{ kind, data }];
      this.save(); return this.getDay(g, t);
    }
    async submit(g, choice, para, radd) {
      const t = this.s.today, st = this.aidStatus(t), q = this.Q[t - 1];
      if (this.s.answers[t] && this.s.answers[t].me) throw new Error("Hai già risposto oggi");
      if (para && radd) throw new Error("Paracadute e Raddoppio non si possono usare insieme");
      if (para && (st.oggi || !st.paracadute)) throw new Error("Paracadute non disponibile");
      if (radd && !st.raddoppio) throw new Error("Raddoppio già usato in questa settimana di sfida");
      (this.s.answers[t] = this.s.answers[t] || {}).me = { c: choice, p: !!para, r: !!radd };
      this.save();
      // gli altri giocatori della demo rispondono pochi secondi dopo
      ["b1", "b2", "b3"].forEach((u, i) => setTimeout(() => {
        const ok = Math.random() < .6;
        this.s.answers[t][u] = { c: ok ? q.correct : (q.correct + 1 + Math.floor(Math.random() * 5)) % 6, p: false, r: false };
        this.save();
      }, 2500 + i * 2500));
      return this.getDay(g, t);
    }
    standings(from, to) {
      const t = this.s.today, rows = {};
      for (const m of ["me", "b1", "b2", "b3"]) rows[m] = { uid: m, pts: 0, ok: 0, ko: 0, miss: 0 };
      for (let d = Math.max(1, from); d <= Math.min(to, t); d++) {
        if (!this.revealed(d)) continue;
        const c = this.Q[d - 1].correct, ans = this.s.answers[d] || {};
        for (const m in rows) {
          const a = ans[m];
          if (!a) { rows[m].miss++; continue; }
          rows[m].pts += pts(a, c); if (a.c === c) rows[m].ok++; else rows[m].ko++;
        }
      }
      return Object.values(rows);
    }
    weekWinners(w) {
      if (!this.revealed(wLast(w)) || wLast(w) > this.s.today) return [];
      const s = this.standings(wFirst(w), wLast(w)).filter(r => r.ok + r.ko > 0);
      if (!s.length) return [];
      s.sort((a, b) => b.pts - a.pts || b.ok - a.ok);
      return s.filter(r => r.pts === s[0].pts && r.ok === s[0].ok).map(r => r.uid);
    }
    monthWinners(m) {
      if (mLast(m) > this.s.today || !this.revealed(mLast(m))) return [];
      return [];
    }
    async leaderboard(g, period, idx) {
      const t = this.s.today, lastrev = this.revealed(t) ? t : t - 1;
      let from, to;
      if (period === "giorno") { idx = idx || Math.max(1, lastrev); from = to = idx; }
      else if (period === "settimana") { idx = idx || wk(Math.max(1, lastrev)); from = wFirst(idx); to = wLast(idx); }
      else if (period === "mese") { idx = idx || mo(Math.max(1, lastrev)); from = mFirst(idx); to = mLast(idx); }
      else { period = "sfida"; idx = 1; from = 1; to = 365; }
      const complete = to <= t && this.revealed(to);
      let rows = this.standings(from, to).map(r => ({ user_id: r.uid, points: r.pts, correct: r.ok, wrong: r.ko, missed: r.miss }));
      if (period === "mese" || period === "sfida") {
        const wins = {};
        if (period === "mese") for (let w = 4 * idx - 3; w <= Math.min(4 * idx, 52); w++) this.weekWinners(w).forEach(u => wins[u] = (wins[u] || 0) + 1);
        rows.forEach(r => r.wins = wins[r.user_id] || 0);
        rows.sort((a, b) => b.wins - a.wins || b.points - a.points || b.correct - a.correct);
      } else rows.sort((a, b) => b.points - a.points || b.correct - a.correct);
      const winners = period === "settimana" ? this.weekWinners(idx) : [];
      return { period, idx, from, to, today: t, last_revealed: lastrev, complete, rows, winners, members: this.members() };
    }
    async honors() {
      const weeks = [];
      for (let w = 1; w <= wk(this.s.today); w++) if (wLast(w) <= this.s.today && this.revealed(wLast(w))) weeks.push({ n: w, winners: this.weekWinners(w) });
      return { weeks, months: [] };
    }
    async history() {
      const out = [];
      for (let d = this.s.today; d >= 1; d--) {
        const q = this.Q[d - 1], a = (this.s.answers[d] || {}).me, rev = this.revealed(d);
        out.push({ day: d, cat: q.payload.cl, diff: q.diff, revealed: rev, answered: !!a,
          points: rev && a ? pts(a, q.correct) : null, ok: rev && a ? a.c === q.correct : null });
      }
      return out;
    }
    async leave() { throw new Error("Nella demo non puoi lasciare il gruppo."); }
    async removeMember() { throw new Error("Nella demo non puoi rimuovere i partecipanti."); }
    async rename(g, name) { this.s.group.name = name; this.save(); }
    async newInvite() { return "DEMO42"; }
    async pushStatus() { return { notif: this.s.notif || { nuova: true, promemoria: true, svelate: true }, devices: 0 }; }
    async savePush() {} async deletePush() {}
    async saveNotif(p) { this.s.notif = p; this.save(); return p; }
    async testPush() {
      const reg = await navigator.serviceWorker.ready;
      await reg.showNotification("The Quizz", { body: "Notifica di prova (demo).", icon: "icons/icon-192.png", data: { url: "#/" } });
      return { sent: 1 };
    }
  }

  window.QZAPI = { create: () => (DEMO ? new DemoAPI() : new SupaAPI()), DEMO };
})();
