// ── STATE ────────────────────────────────────────────
let good = 0, bad = 0, streak = 0;
let isStaple = false;

// ── POOLS & CACHE ────────────────────────────────────
let staplePool   = [];   // liste EN des staples, chargée une fois
let randomPool   = [];   // buffer roulant de cartes random FR
let nextCardData = null; // carte préfetchée prête à afficher

const RANDOM_BUFFER = 6;     // cartes random à garder en avance
const TOTAL_RANDOM  = 10000; // offset max pour l'API random

// Cache FR : nameEN → données FR (ou null si indispo)
const frCache = new Map();

// ── API HELPERS ──────────────────────────────────────
async function fetchWithTimeout(url, ms = 8000) {
  const ctrl = new AbortController();
  const id   = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    clearTimeout(id);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  } catch (e) {
    clearTimeout(id);
    throw e;
  }
}

// Charge le pool staple EN une seule fois
async function loadStaplePool() {
  if (staplePool.length) return;
  const data = await fetchWithTimeout(
    'https://db.ygoprodeck.com/api/v7/cardinfo.php?staple=yes'
  );
  staplePool = data.data || [];
}

// Récupère la version FR d'une carte par son nom EN, avec cache
async function fetchCardFR(nameEN) {
  if (frCache.has(nameEN)) return frCache.get(nameEN);
  try {
    const data = await fetchWithTimeout(
      `https://db.ygoprodeck.com/api/v7/cardinfo.php?name=${encodeURIComponent(nameEN)}&language=fr`
    );
    const card = data.data?.[0] || null;
    frCache.set(nameEN, card);
    return card;
  } catch {
    frCache.set(nameEN, null);
    return null;
  }
}

// Remplit le buffer de cartes random directement en FR
async function fillRandomBuffer() {
  let attempts = 0;
  while (randomPool.length < RANDOM_BUFFER && attempts < 20) {
    attempts++;
    const offset = Math.floor(Math.random() * TOTAL_RANDOM);
    try {
      const data = await fetchWithTimeout(
        `https://db.ygoprodeck.com/api/v7/cardinfo.php?num=3&offset=${offset}&language=fr`
      );
      const cards = (data.data || []).filter(c => c.card_images?.length);
      randomPool.push(...cards);
    } catch { /* retry silencieux */ }
  }
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

// ── PREFETCH ─────────────────────────────────────────
async function prefetchNext() {
  const willBeStaple = Math.random() < 0.5;

  if (willBeStaple) {
    await loadStaplePool();
    const baseCard = pickRandom(staplePool);

    // Enrichissement FR : fallback EN si pas de traduction dispo
    const frCard = await fetchCardFR(baseCard.name);
    const card = frCard
      ? {
          ...baseCard,
          name: frCard.name || baseCard.name,
          desc: frCard.desc || baseCard.desc,
          type: frCard.type || baseCard.type,
        }
      : baseCard;

    nextCardData = { card, staple: true };

  } else {
    await fillRandomBuffer();
    const card = randomPool.shift();
    nextCardData = { card, staple: false };
    // Refill en arrière-plan sans bloquer
    fillRandomBuffer().catch(() => {});
  }
}

// ── UI HELPERS ───────────────────────────────────────
function renderHUD() {
  document.getElementById('hGood').textContent   = good;
  document.getElementById('hBad').textContent    = bad;
  document.getElementById('hStreak').textContent = streak;
}

function showFlash(type, msg) {
  const f = document.getElementById('sp-flash');
  f.className   = 'game-flash on ' + type;
  f.textContent = msg;
}

function resetUI() {
  const load  = document.getElementById('sp-load');
  const box   = document.getElementById('card-box');
  const btns  = document.getElementById('guess-btns');
  const flash = document.getElementById('sp-flash');
  const badge = document.getElementById('staple-badge');
  const img   = document.getElementById('card-thumb');
  const spin  = document.getElementById('card-spinner');

  load.style.display  = 'block';
  load.textContent    = 'Tirage d\'une carte…';
  box.style.display   = 'none';
  btns.style.display  = 'none';
  flash.classList.remove('on');
  badge.className     = 'staple-badge';
  img.style.display   = 'none';
  img.src             = '';
  spin.style.display  = 'flex';
  spin.textContent    = '🃏';
  box.className       = 'card-box';

  document.getElementById('btn-staple').disabled  = false;
  document.getElementById('btn-not').disabled     = false;
  document.getElementById('btn-staple').className = 'guess-btn staple';
  document.getElementById('btn-not').className    = 'guess-btn not-staple';
}

function displayCard(card) {
  document.getElementById('card-name').textContent = card.name || '???';
  document.getElementById('card-type').textContent = card.type || '';
  document.getElementById('card-desc').textContent = card.desc || '—';

  const imgUrl =
    card.card_images?.[0]?.image_url_cropped ||
    card.card_images?.[0]?.image_url_small   ||
    card.card_images?.[0]?.image_url;

  if (imgUrl) {
    const img  = document.getElementById('card-thumb');
    const spin = document.getElementById('card-spinner');
    img.onload  = () => { img.style.display = 'block'; spin.style.display = 'none'; };
    img.onerror = () => { spin.textContent = '🃏'; };
    img.src = imgUrl;
  }

  document.getElementById('sp-load').style.display   = 'none';
  document.getElementById('card-box').style.display   = 'flex';
  document.getElementById('guess-btns').style.display = 'flex';
}

// ── MAIN FLOW ─────────────────────────────────────────
async function nextCard() {
  resetUI();

  try {
    if (!nextCardData) await prefetchNext();
    const { card, staple } = nextCardData;
    nextCardData = null;
    isStaple = staple;

    displayCard(card);

    // Prefetch de la suivante en arrière-plan
    prefetchNext().catch(() => {});

  } catch (e) {
    const load = document.getElementById('sp-load');
    load.textContent  = '❌ Erreur de chargement. Clique pour réessayer.';
    load.style.cursor = 'pointer';
    load.onclick = () => { load.onclick = null; load.style.cursor = ''; nextCard(); };
  }
}

function guess(guessStaple) {
  document.getElementById('btn-staple').disabled = true;
  document.getElementById('btn-not').disabled    = true;

  const correct = guessStaple === isStaple;
  const box  = document.getElementById('card-box');
  const badge = document.getElementById('staple-badge');
  const btnS = document.getElementById('btn-staple');
  const btnN = document.getElementById('btn-not');

  badge.textContent = isStaple ? '💎 Staple confirmée' : '🪨 Pas une staple';
  badge.className   = 'staple-badge show ' + (isStaple ? 'yes' : 'no');

  if (correct) {
    good++; streak++;
    box.className  = 'card-box correct';
    btnS.className = guessStaple ? 'guess-btn revealed-correct' : 'guess-btn revealed-wrong';
    btnN.className = guessStaple ? 'guess-btn revealed-wrong'   : 'guess-btn revealed-correct';
    const s = streak >= 3 ? ` · 🔥 ×${streak}` : '';
    showFlash('ok', '✅ Bonne réponse !' + (isStaple ? ' C\'est bien une staple.' : ' Pas une staple en effet.') + s);
  } else {
    bad++; streak = 0;
    box.className  = 'card-box wrong';
    btnS.className = guessStaple ? 'guess-btn revealed-wrong'   : 'guess-btn revealed-correct';
    btnN.className = guessStaple ? 'guess-btn revealed-correct' : 'guess-btn revealed-wrong';
    showFlash('ko', '❌ Raté ! ' + (isStaple ? 'C\'était une staple !' : 'Ce n\'est pas une staple.'));
  }

  renderHUD();
  setTimeout(nextCard, 1200);
}

// ── INIT ─────────────────────────────────────────────
// Préchargements parallèles au démarrage
Promise.all([
  loadStaplePool().catch(() => {}),
  fillRandomBuffer().catch(() => {}),
]).finally(() => nextCard());
