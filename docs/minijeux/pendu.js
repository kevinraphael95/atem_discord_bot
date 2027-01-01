const PENDU_STAGES = [
  `     \n     \n     \n     \n     \n=========`,
  `     +---+\n     |   |\n         |\n         |\n         |\n     =========`,
  `     +---+\n     |   |\n     O   |\n         |\n         |\n     =========`,
  `     +---+\n     |   |\n     O   |\n     |   |\n         |\n     =========`,
  `     +---+\n     |   |\n     O   |\n    /|   |\n         |\n     =========`,
  `     +---+\n     |   |\n     O   |\n    /|\\  |\n         |\n     =========`,
  `     +---+\n     |   |\n     O   |\n    /|\\  |\n    /    |\n     =========`,
  `     +---+\n     |   |\n     O   |\n    /|\\  |\n    / \\  |\n     =========`,
];

const ROWS = [
  ['A','Z','E','R','T','Y','U','I','O','P'],
  ['Q','S','D','F','G','H','J','K','L','M'],
  ['W','X','C','V','B','N']
];

function normalize(str) {
  return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

let CARD_POOL = [], poolIndex = 0;

async function refillPool() {
  const offset = Math.floor(Math.random() * 9800);
  const url = `https://db.ygoprodeck.com/api/v7/cardinfo.php?format=tcg&num=50&offset=${offset}&sort=name`;
  const res  = await fetch(url);
  const data = await res.json();
  const cards = (data.data || []).filter(c => c.name && normalize(c.name).replace(/[^a-z]/g,'').length >= 4);
  if (!cards.length) throw new Error('Pool vide');
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  CARD_POOL = cards; poolIndex = 0;
}

async function pickCard() {
  if (poolIndex >= CARD_POOL.length) await refillPool();
  return CARD_POOL[poolIndex++];
}

let state = {};

function hide(...ids) { ids.forEach(id => document.getElementById(id).style.display = 'none'); }
function show(id, disp='block') { document.getElementById(id).style.display = disp; }

async function newGame() {
  hide('pendu-ascii','word-display','indice','lettres-tentees','keyboard','erreurs-bar');
  document.getElementById('pendu-result').classList.remove('on');
  document.getElementById('pendu-btns').style.display = 'none';
  document.getElementById('pendu-load').textContent = 'Chargement d\'une carte…';
  show('pendu-load');

  try {
    const card   = await pickCard();
    const nom    = card.name.trim();
    const nomNorm= normalize(nom);
    const type   = card.type || 'Inconnu';
    const attr   = card.attribute || null;
    const arch   = card.archetype || null;
    let indice   = type;
    if (attr) indice += ' · ' + attr;
    if (arch) indice += ' · ' + arch;

    state = { nom, nomNorm, indice, trouve: new Set(), rate: new Set(), fini: false, maxErreurs: 7 };

    hide('pendu-load');
    renderAll();
  } catch(e) {
    document.getElementById('pendu-load').textContent = '❌ Impossible de charger une carte. Réessaie.';
    document.getElementById('pendu-btns').style.display = 'flex';
  }
}

function renderAll() {
  // ASCII
  const ascii = document.getElementById('pendu-ascii');
  ascii.textContent = PENDU_STAGES[Math.min(state.rate.size, 7)];
  ascii.className = 'pendu-ascii' + (state.rate.size >= 5 ? ' danger' : '');
  show('pendu-ascii');

  // Dots
  show('erreurs-bar', 'flex');
  for (let i = 0; i < 7; i++) {
    document.getElementById('d'+i).className = 'erreur-dot' + (i < state.rate.size ? ' active' : '');
  }

  // Mot
  const wd = document.getElementById('word-display');
  show('word-display', 'flex');
  wd.innerHTML = '';
  for (const c of state.nom) {
    const box = document.createElement('div');
    if ([' ', '-', "'"].includes(c)) {
      box.className = 'letter-box separator';
      box.textContent = c === ' ' ? '\u00A0' : c;
    } else {
      const cn = normalize(c);
      const found = state.trouve.has(cn);
      box.className = 'letter-box' + (found ? ' revealed' : '');
      box.textContent = found ? c.toUpperCase() : '';
    }
    wd.appendChild(box);
  }

  // Indice
  document.getElementById('indice').textContent = '📋 ' + state.indice;
  show('indice');

  // Lettres tentées
  const tried = [...state.trouve, ...state.rate].sort();
  const lt = document.getElementById('lettres-tentees');
  lt.textContent = tried.length ? 'Tentées : ' + tried.join(', ').toUpperCase() : '';
  show('lettres-tentees');

  buildKeyboard();

  // Résultat
  const banner = document.getElementById('pendu-result');
  if (state.fini) {
    banner.className = 'game-flash on ' + (state.win ? 'win' : 'lose');
    banner.textContent = state.win
      ? '🎉 Bravo ! C\'était bien : ' + state.nom
      : '💀 Perdu ! La réponse était : ' + state.nom;
    // Révèle tout le mot
    wd.innerHTML = '';
    for (const c of state.nom) {
      const box = document.createElement('div');
      box.className = 'letter-box' + ([' ','-',"'"].includes(c) ? ' separator' : '');
      box.textContent = c.toUpperCase();
      wd.appendChild(box);
    }
    disableKeyboard();
    document.getElementById('pendu-btns').style.display = 'flex';
  } else {
    banner.classList.remove('on');
    document.getElementById('pendu-btns').style.display = 'flex';
  }
}

function buildKeyboard() {
  const kb = document.getElementById('keyboard');
  show('keyboard', 'flex');
  kb.innerHTML = '';
  for (const row of ROWS) {
    const rowDiv = document.createElement('div');
    rowDiv.className = 'keyboard-row';
    for (const letter of row) {
      const key = document.createElement('button');
      key.className = 'key';
      key.textContent = letter;
      key.id = 'key-' + letter;
      const ln = normalize(letter);
      if (state.trouve.has(ln))      { key.classList.add('correct'); key.disabled = true; }
      else if (state.rate.has(ln))   { key.classList.add('wrong');   key.disabled = true; }
      else key.onclick = () => handleLetter(letter);
      rowDiv.appendChild(key);
    }
    kb.appendChild(rowDiv);
  }
}

function disableKeyboard() {
  document.querySelectorAll('.key').forEach(k => { k.disabled = true; k.onclick = null; });
}

function handleLetter(letter) {
  if (state.fini) return;
  const ln = normalize(letter);
  if (state.trouve.has(ln) || state.rate.has(ln)) return;
  const inWord = [...state.nomNorm].some(c => normalize(c) === ln);
  if (inWord) state.trouve.add(ln);
  else        state.rate.add(ln);
  const alphaChars = [...state.nomNorm].filter(c => c.match(/[a-z]/));
  const allFound   = alphaChars.every(c => state.trouve.has(c));
  if (allFound)                        { state.fini = true; state.win = true; }
  else if (state.rate.size >= state.maxErreurs) { state.fini = true; state.win = false; }
  renderAll();
}

document.addEventListener('keydown', e => {
  if (state.fini || !state.nom) return;
  const l = e.key.toUpperCase();
  if (l.length === 1 && l.match(/[A-Z]/)) handleLetter(l);
});

newGame();
