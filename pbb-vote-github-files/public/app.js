// PBB fan vote: page logic. You normally don't need to edit this file; edit config.js.
const C = window.VOTE_CONFIG;
const FB_VERSION = "13.4.0";
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const fmt = (n) => n.toLocaleString("en-PH");
const POLLS = C.polls;
const pollOf = (pid) => POLLS.find((p) => p.id === pid);

// counts[pollId][candidateId], myVote[pollId] = candidateId
const state = { counts: {}, myVote: {}, user: null, busy: false, pending: null };
const closesAt = C.closesAt ? new Date(C.closesAt) : null;
const isClosed = () => closesAt && Date.now() >= closesAt.getTime();

// ---------- Backends ----------
// Each backend offers: onTallies(pid, cb), onUser(cb), myVote(pid, uid), vote(pid, cid), signIn(), signOut()

function demoBackend() {
  const KEY = "pbb-fan-vote-demo-2";
  const seed = [4210, 3875, 2960, 1544, 3302, 2718];
  let s;
  try { s = JSON.parse(localStorage.getItem(KEY)); } catch {}
  if (!s) {
    let i = 0;
    s = { counts: {}, votes: {}, signed: false };
    for (const p of POLLS) s.counts[p.id] = Object.fromEntries(p.candidates.map((c) => [c.id, seed[i++ % seed.length]]));
  }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} };
  const tcb = {}; let ucb;
  const me = () => (s.signed ? { uid: "demo", name: "Demo voter" } : null);
  return {
    onTallies(pid, cb) { tcb[pid] = cb; cb({ ...s.counts[pid] }); },
    onUser(cb) { ucb = cb; cb(me()); },
    async myVote(pid) { return s.votes[pid] || null; },
    async vote(pid, cid) {
      if (s.votes[pid]) throw new Error("already");
      s.votes[pid] = cid; s.counts[pid][cid] = (s.counts[pid][cid] || 0) + 1; save(); tcb[pid]({ ...s.counts[pid] });
    },
    async signIn() { s.signed = true; save(); ucb(me()); },
    async signOut() { s.signed = false; save(); ucb(null); },
  };
}

async function firebaseBackend(cfg) {
  const base = `https://www.gstatic.com/firebasejs/${FB_VERSION}/`;
  const { initializeApp } = await import(base + "firebase-app.js");
  const A = await import(base + "firebase-auth.js");
  const F = await import(base + "firebase-firestore.js");
  const app = initializeApp(cfg);
  const auth = A.getAuth(app);
  const db = F.getFirestore(app);
  const provider = new A.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  A.getRedirectResult(auth).catch(() => {});
  return {
    onTallies(pid, cb) {
      F.onSnapshot(F.collection(db, "polls", pid, "tally"), (snap) => {
        const counts = {};
        snap.forEach((d) => {
          const cid = d.id.slice(0, d.id.lastIndexOf("_"));
          counts[cid] = (counts[cid] || 0) + (d.data().n || 0);
        });
        cb(counts);
      }, () => say("Couldn't load the live count. Check your connection and refresh."));
    },
    onUser(cb) {
      A.onAuthStateChanged(auth, (u) => cb(u ? { uid: u.uid, name: u.displayName || u.email || "Signed in" } : null));
    },
    async myVote(pid, uid) {
      const d = await F.getDoc(F.doc(db, "polls", pid, "votes", uid));
      return d.exists() ? d.data().c : null;
    },
    async vote(pid, cid) {
      const uid = auth.currentUser.uid;
      const s = String(Math.floor(Math.random() * 10)); // spreads writes over 10 counter shards
      const b = F.writeBatch(db);
      b.set(F.doc(db, "polls", pid, "votes", uid), { c: cid, s, t: F.serverTimestamp() });
      b.set(F.doc(db, "polls", pid, "tally", `${cid}_${s}`), { n: F.increment(1) }, { merge: true });
      await b.commit();
    },
    async signIn() {
      try { await A.signInWithPopup(auth, provider); }
      catch (e) {
        if (/popup-blocked|operation-not-supported|web-storage/.test(e.code || "")) await A.signInWithRedirect(auth, provider);
        else if (!/popup-closed|cancelled-popup/.test(e.code || "")) throw e;
      }
    },
    signOut() { return A.signOut(auth); },
  };
}

// ---------- Rendering ----------
function say(t) { $("msg").textContent = t || ""; }
const initials = (name) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
const cardId = (pid, cid) => `card-${pid}-${cid}`;

function buildPolls() {
  const jump = POLLS.length > 1
    ? `<nav class="jump">${POLLS.map((p) => `<a href="#${esc(p.id)}" style="--acc:${esc(p.color || "#ff4d6d")}">${esc(p.name)} vote</a>`).join("")}</nav>`
    : "";
  $("polls").innerHTML = jump + POLLS.map((p) => `
    <section class="poll" id="${esc(p.id)}" style="--acc:${esc(p.color || "#ff4d6d")}">
      <div class="phd"><h2>${esc(p.name)}</h2><span class="ptot">0 votes</span></div>
      <div class="grid">${p.candidates.map((c) => `
        <article class="card" id="${esc(cardId(p.id, c.id))}">
          <div class="ph">
            <span class="ini">${esc(initials(c.name))}</span>
            ${c.photo ? `<img src="${esc(c.photo)}" alt="${esc(c.name)}" loading="lazy" onerror="this.remove()">` : ""}
            <span class="rank"></span><span class="you" hidden>Your vote</span>
          </div>
          <div class="body">
            <h2>${esc(c.name)}</h2>
            <div class="row"><span class="num">0</span><span class="pct">0%</span></div>
            <div class="track"><div class="fill"></div></div>
            <button class="btn" data-poll="${esc(p.id)}" data-id="${esc(c.id)}">Vote</button>
          </div>
        </article>`).join("")}
      </div>
    </section>`).join("");
}

function render() {
  const closed = isClosed();
  let all = 0;
  for (const p of POLLS) {
    const counts = state.counts[p.id] || {};
    const mineId = state.myVote[p.id];
    const total = p.candidates.reduce((a, c) => a + (counts[c.id] || 0), 0);
    all += total;
    document.querySelector(`#${CSS.escape(p.id)} .ptot`).textContent =
      `${fmt(total)} votes` + (mineId ? ` · you voted for ${p.candidates.find((c) => c.id === mineId)?.name || ""}` : "");
    const order = [...p.candidates].sort((a, b) => (counts[b.id] || 0) - (counts[a.id] || 0));
    for (const c of p.candidates) {
      const el = $(cardId(p.id, c.id));
      const n = counts[c.id] || 0;
      const pct = total ? (n / total) * 100 : 0;
      el.querySelector(".num").textContent = fmt(n);
      el.querySelector(".pct").textContent = pct.toFixed(1) + "%";
      el.querySelector(".fill").style.width = pct + "%";
      el.querySelector(".rank").textContent = "#" + (order.indexOf(c) + 1);
      const mine = mineId === c.id;
      el.classList.toggle("mine", mine);
      el.querySelector(".you").hidden = !mine;
      const b = el.querySelector("button");
      b.disabled = closed || state.busy || !!mineId;
      b.textContent = mine ? "You voted" : closed ? "Voting closed" : mineId ? "Already voted" : "Vote";
    }
  }
  $("total").textContent = fmt(all);

  const who = $("who");
  if (!state.user) {
    who.innerHTML = `<p>Sign in to vote. One vote per Google account in each vote.</p>
      <button class="gbtn" id="in"><svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.7 6c4.5-4.2 6.9-10.3 6.9-17.7z"/><path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.1 1.4-4.9 2.3-8.2 2.3-6.2 0-11.5-4.1-13.4-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>Sign in with Google</button>`;
    $("in").onclick = () => api.signIn().catch((e) => say("Sign-in failed: " + (e.code || e.message)));
  } else {
    const left = POLLS.filter((p) => !state.myVote[p.id]).map((p) => p.name);
    who.innerHTML = `<p></p><button class="ghost" id="out">Sign out</button>`;
    who.querySelector("p").textContent = left.length === 0
      ? `Thanks, ${state.user.name}! You've voted in every vote.`
      : left.length === POLLS.length
        ? `Signed in as ${state.user.name}. You have one vote in each: ${left.join(" and ")}.`
        : `Thanks, ${state.user.name}! You still have your ${left.join(" and ")} vote.`;
    $("out").onclick = () => api.signOut();
  }
}

function renderClose() {
  if (!closesAt) { $("close").textContent = "Open"; return; }
  if (isClosed()) { $("close").textContent = "Closed"; $("closeLbl").textContent = "voting has ended"; return; }
  const ms = closesAt - Date.now();
  const h = Math.floor(ms / 36e5), m = Math.floor((ms % 36e5) / 6e4);
  $("close").textContent = h >= 48 ? `${Math.floor(h / 24)} days` : h >= 1 ? `${h}h ${m}m` : `${m} min`;
  const t = (tz) => closesAt.toLocaleString("en-US", { timeZone: tz, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  $("closeLbl").textContent = `left to vote · closes ${t("Asia/Manila")} PH time (${t("Asia/Qatar")} Qatar)`;
}

// ---------- Start ----------
let api;
{
  document.title = C.title + " · " + C.subtitle;
  $("title").textContent = C.title;
  $("sub").textContent = C.subtitle;
  $("q").textContent = C.question;
  $("disc").textContent = C.disclaimer || "";
  buildPolls();
  renderClose();
  setInterval(() => { renderClose(); render(); }, 30000);

  $("polls").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-id]");
    if (!b || b.disabled) return;
    if (!state.user) { say("Sign in first, then tap Vote."); $("who").scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    state.pending = { pid: b.dataset.poll, cid: b.dataset.id };
    const p = pollOf(state.pending.pid);
    $("dlgT").textContent = `Save ${p.candidates.find((c) => c.id === state.pending.cid).name}?`;
    $("dlgP").textContent = `This is your only ${p.name} vote, and you can't change it later.`;
    $("dlg").showModal();
  });
  $("no").onclick = () => $("dlg").close();
  $("yes").onclick = async () => {
    $("dlg").close();
    const { pid, cid } = state.pending;
    const p = pollOf(pid);
    state.busy = true; render(); say("Sending your vote…");
    try {
      await api.vote(pid, cid);
      state.myVote[pid] = cid;
      const next = POLLS.find((q) => !state.myVote[q.id]);
      say(`${p.name} vote counted. Salamat!` + (next ? ` Don't forget your ${next.name} vote.` : ""));
    } catch (e) {
      const already = await api.myVote(pid, state.user.uid).catch(() => null);
      if (already) { state.myVote[pid] = already; say(`This account has already voted in ${p.name}.`); }
      else say(isClosed() ? "Voting is closed." : "Your vote didn't go through. Please try again.");
    }
    state.busy = false; render();
  };

  try {
    api = C.firebase ? await firebaseBackend(C.firebase) : demoBackend();
  } catch (e) {
    say("Couldn't load the voting service. Please refresh.");
    throw e;
  }
  $("demo").hidden = !!C.firebase;
  for (const p of POLLS) api.onTallies(p.id, (counts) => { state.counts[p.id] = counts; render(); });
  api.onUser(async (u) => {
    state.user = u;
    state.myVote = {};
    if (u) await Promise.all(POLLS.map(async (p) => { state.myVote[p.id] = await api.myVote(p.id, u.uid).catch(() => null); }));
    render();
  });
  render();
}
