/* ═══ I18N ═══ */
const LANGS = {
  fr: {
    eyebrowA:'Carte A · Prix connu', eyebrowB:'Carte B · Devinez',
    worth:'vaut', is:'est',
    higher:'Plus cher', lower:'Moins cher',
    loading:'Chargement des cartes…',
    loadingDone: n => `${n} cartes chargées !`,
    loadingCache: n => `${n} cartes (cache)`,
    loadingError:'Erreur de chargement — Rechargez la page.',
    toastCorrect:(diff,s)=>`✅ Correct ! Écart : €${diff}${s}`,
    toastWrong:(name,price)=>`❌ Raté ! ${name} vaut €${price}`,
    streakSuffix: s => ` · 🔥 ×${s}`,
    gameOver:'Tu as épuisé tes vies', finalScore:'Score final', record:'Record', replay:'Rejouer',
  },
  en: {
    eyebrowA:'Card A · Known Price', eyebrowB:'Card B · Guess',
    worth:'is worth', is:'is',
    higher:'More expensive', lower:'Less expensive',
    loading:'Loading cards…',
    loadingDone: n => `${n} cards loaded!`,
    loadingCache: n => `${n} cards (cached)`,
    loadingError:'Loading error — Please reload.',
    toastCorrect:(diff,s)=>`✅ Correct! Gap: €${diff}${s}`,
    toastWrong:(name,price)=>`✗ Wrong! ${name} = €${price}`,
    streakSuffix: s => ` · 🔥 ×${s}`,
    gameOver:'You ran out of lives', finalScore:'Final Score', record:'Record', replay:'Play Again',
  }
};

let lang = localStorage.getItem('ygo_lang') || 'fr';
const t = (key,...a) => { const v=LANGS[lang][key]; return typeof v==='function'?v(...a):v; };

function setLang(l) {
  lang = l; localStorage.setItem('ygo_lang', l);
  document.getElementById('btnFR').classList.toggle('active', l==='fr');
  document.getElementById('btnEN').classList.toggle('active', l==='en');
  document.getElementById('eyebrowA').textContent = t('eyebrowA');
  document.getElementById('eyebrowB').textContent = t('eyebrowB');
  document.getElementById('worthA').textContent   = t('worth');
  document.getElementById('isB').textContent      = t('is');
  document.getElementById('lblHigher').textContent= t('higher');
  document.getElementById('lblLower').textContent = t('lower');
  document.getElementById('goSub').textContent    = t('gameOver');
  document.getElementById('goScoreLbl').textContent = t('finalScore');
  document.getElementById('goBestLbl').textContent  = t('record');
  document.getElementById('lblReplay').textContent  = t('replay');
}

/* ═══ CARD FETCHING ═══ */
let DECK_BASE = [];
const TOTAL_APPROX = 10000, CARDS_NEEDED = 80, BATCH = 20;

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function fetchRandomCards() {
  const txt = document.getElementById('loadingTxt');
  const bar = document.getElementById('loadingBar');
  txt.textContent = t('loading');
  const results = [], seen = new Set();
  const batches = Math.ceil(CARDS_NEEDED / BATCH) + 3;
  for (let b = 0; b < batches; b++) {
    try {
      const off = Math.floor(Math.random() * (TOTAL_APPROX - BATCH));
      const url = `https://db.ygoprodeck.com/api/v7/cardinfo.php?format=tcg&num=${BATCH}&offset=${off}&sort=name`;
      const resp = await fetch(url, { mode:'cors' });
      if (!resp.ok) { await sleep(200); continue; }
      const json = await resp.json();
      if (!json.data) continue;
      for (const card of json.data) {
        const price = parseFloat(card.card_prices?.[0]?.cardmarket_price || '0');
        const img   = card.card_images?.[0];
        if (price >= 0.10 && img && !seen.has(img.id)) {
          seen.add(img.id);
          results.push({ name:card.name, type:card.type, id:img.id,
            imgCrop: img.image_url_cropped || img.image_url_small || img.image_url, price });
        }
      }
      bar.style.width = Math.round(Math.min(results.length / CARDS_NEEDED, .99) * 100) + '%';
      txt.textContent = t('loading') + ` (${results.length}/${CARDS_NEEDED})`;
      if (results.length >= CARDS_NEEDED) break;
      await sleep(60);
    } catch(e) { await sleep(300); }
  }
  DECK_BASE = results;
  bar.style.width = '100%';
  txt.textContent = t('loadingDone', DECK_BASE.length);
  try { sessionStorage.setItem('ygo_deck_cache_v4', JSON.stringify(DECK_BASE)); } catch(e) {}
  await sleep(400);
  return DECK_BASE.length >= 4;
}

/* ═══ HELPERS ═══ */
function shuffle(a) { const b=[...a]; for(let i=b.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[b[i],b[j]]=[b[j],b[i]];} return b; }

function loadImg(side, card) {
  const img = document.getElementById('img'+side);
  const spin = document.getElementById('spin'+side);
  img.style.display = 'none'; spin.style.display = 'flex';
  const tryUrl = (url, fb) => {
    const tmp = new Image();
    tmp.onload = () => { img.src = url; img.style.display = 'block'; spin.style.display = 'none'; };
    tmp.onerror = fb; tmp.src = url;
  };
  tryUrl(card.imgCrop, () => tryUrl(`https://images.ygoprodeck.com/images/cards/${card.id}.jpg`, () => { spin.textContent = '🃏'; }));
}

/* ═══ STATE ═══ */
const MAX_LIVES = 5, DELAY_MS = 2200;
let best = +localStorage.getItem('ygo_best_v12') || 0;
let deck = [], ptr = 0, cardA, cardB;
let score = 0, streak = 0, lives = MAX_LIVES;
let answered = false, autoTimer = null;

/* ═══ HUD ═══ */
function renderHUD() {
  document.getElementById('hScore').textContent  = score;
  document.getElementById('hRecord').textContent = best;
  document.getElementById('hStreak').textContent = streak > 0 ? streak : '0';
  const bar = document.getElementById('lives-bar'); bar.innerHTML = '';
  for (let i = 0; i < MAX_LIVES; i++) {
    const d = document.createElement('div');
    d.className = 'life' + (i >= lives ? ' lost' : '');
    bar.appendChild(d);
  }
}

/* ═══ PANEL ═══ */
function setPanel(side, card, showPrice) {
  loadImg(side, card);
  document.getElementById('name'+side).textContent = card.name;
  document.getElementById('type'+side).textContent = card.type || '';
  document.getElementById('panel'+side).className  = 'card-panel';
  const pEl = document.getElementById('price'+side);
  if (showPrice) { pEl.className = 'price-val'; pEl.textContent = `€${card.price.toFixed(2)}`; }
  else           { pEl.className = 'price-val hidden'; pEl.textContent = '???'; }
}

/* ═══ PICK NEXT CARD B ═══ */
function pickNextB(currentA) {
  // Tire une nouvelle carte différente de A avec un écart de prix non nul
  let b, tries = 0;
  do {
    if (ptr >= deck.length) { deck = shuffle(DECK_BASE); ptr = 0; }
    b = deck[ptr++];
    tries++;
  } while ((b === currentA || b.id === currentA.id || Math.abs(b.price - currentA.price) < 0.05) && tries < 50);
  return b;
}

/* ═══ NEXT ROUND ═══ */
function nextRound() {
  clearTimeout(autoTimer); answered = false; stopCountdown();
  hideFlash();
  document.getElementById('next-area').style.display = 'none';
  const btnH = document.getElementById('btnH'), btnL = document.getElementById('btnL');
  btnH.disabled = false; btnL.disabled = false;
  btnH.className = 'guess-btn higher'; btnL.className = 'guess-btn lower';

  // B devient A, on tire une nouvelle B
  if (cardB) {
    cardA = cardB;
  } else {
    if (ptr >= deck.length) { deck = shuffle(DECK_BASE); ptr = 0; }
    cardA = deck[ptr++];
  }
  cardB = pickNextB(cardA);

  setPanel('A', cardA, true);
  setPanel('B', cardB, false);
  renderHUD();
}

/* ═══ FLASH ═══ */
function showFlash(type, msg) {
  const f = document.getElementById('pd-flash');
  f.className = 'game-flash on ' + type; f.textContent = msg;
}
function hideFlash() {
  document.getElementById('pd-flash').classList.remove('on');
}

/* ═══ COUNTDOWN ═══ */
function startCountdown(ms) {
  const wrap = document.getElementById('countdown-wrap');
  const fill = document.getElementById('countdown-fill');
  wrap.style.display = 'block';
  fill.style.transition = 'none'; fill.style.transform = 'scaleX(1)';
  fill.getBoundingClientRect();
  fill.style.transition = `transform ${ms}ms linear`; fill.style.transform = 'scaleX(0)';
  autoTimer = setTimeout(() => { stopCountdown(); nextRound(); }, ms);
}
function stopCountdown() {
  clearTimeout(autoTimer);
  document.getElementById('countdown-wrap').style.display = 'none';
  const fill = document.getElementById('countdown-fill');
  fill.style.transition = 'none'; fill.style.transform = 'scaleX(1)';
}

/* ═══ GUESS ═══ */
function guess(choice) {
  if (answered) return;
  answered = true;
  const btnH = document.getElementById('btnH'), btnL = document.getElementById('btnL');
  btnH.disabled = true; btnL.disabled = true;

  const pEl = document.getElementById('priceB');
  pEl.className = 'price-val'; pEl.textContent = `€${cardB.price.toFixed(2)}`;

  const correct = cardB.price > cardA.price ? 'higher' : 'lower';
  const ok = (choice === correct);

  if (choice === 'higher') {
    btnH.className = 'guess-btn ' + (ok ? 'correct' : 'wrong');
    if (!ok) btnL.className = 'guess-btn correct';
  } else {
    btnL.className = 'guess-btn ' + (ok ? 'correct' : 'wrong');
    if (!ok) btnH.className = 'guess-btn correct';
  }

  document.getElementById('panelB').className = 'card-panel ' + (ok ? 'correct' : 'wrong');

  if (ok) {
    score++; streak++;
    if (score > best) { best = score; localStorage.setItem('ygo_best_v12', best); }
    const diff = Math.abs(cardA.price - cardB.price).toFixed(2);
    const s = streak >= 3 ? t('streakSuffix', streak) : '';
    showFlash('ok', t('toastCorrect', diff, s));
  } else {
    streak = 0; lives--;
    const winner = cardA.price > cardB.price ? cardA : cardB;
    showFlash('ko', t('toastWrong', winner.name, Math.max(cardA.price, cardB.price).toFixed(2)));
  }

  renderHUD();
  if (lives <= 0) { setTimeout(gameOver, 1600); }
  else { startCountdown(DELAY_MS); document.getElementById('next-area').style.display = 'block'; }
}

/* ═══ GAME OVER ═══ */
function gameOver() {
  stopCountdown();
  document.getElementById('goScore').textContent = score;
  document.getElementById('goBest').textContent  = best;
  document.getElementById('gameover').classList.add('show');
}
function restart() {
  score = streak = 0; lives = MAX_LIVES; answered = false; ptr = 0;
  cardA = null; cardB = null;
  deck = shuffle(DECK_BASE);
  document.getElementById('gameover').classList.remove('show');
  renderHUD(); nextRound();
}

/* ═══ INIT ═══ */
async function init() {
  setLang(lang);
  try {
    const cached = sessionStorage.getItem('ygo_deck_cache_v4');
    if (cached) {
      DECK_BASE = JSON.parse(cached);
      if (DECK_BASE.length >= 4) {
        document.getElementById('loadingTxt').textContent = t('loadingCache', DECK_BASE.length);
        document.getElementById('loadingBar').style.width = '100%';
        await sleep(400); startGame(); return;
      }
    }
  } catch(e) {}
  const ok = await fetchRandomCards();
  if (!ok) { document.getElementById('loadingTxt').textContent = t('loadingError'); return; }
  startGame();
}

function startGame() {
  document.getElementById('loading-area').style.display = 'none';
  const ga = document.getElementById('game-area');
  ga.style.display = 'flex';
  deck = shuffle(DECK_BASE);
  cardA = null; cardB = null;
  renderHUD(); nextRound();
}

init();
