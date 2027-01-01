let deck = [];
let playerCards = [], dealerCards = [];
let gameOver = false;
let score = { wins: 0, losses: 0 };

async function fetchDeck() {
  const offset = Math.floor(Math.random() * 9000);
  const url = `https://db.ygoprodeck.com/api/v7/cardinfo.php?format=tcg&num=80&offset=${offset}&language=fr`;
  const res  = await fetch(url);
  const data = await res.json();
  const monsters = (data.data || []).filter(
    c => c.type?.includes('Monster') && c.level >= 1 && c.card_images?.length
  );
  for (let i = monsters.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [monsters[i], monsters[j]] = [monsters[j], monsters[i]];
  }
  return monsters.slice(0, 52);
}

function cardVal(card) { return card.level || 1; }
function totalOf(cards) { return cards.reduce((s, c) => s + cardVal(c), 0); }

function renderCard(card, hidden = false) {
  const div = document.createElement('div');

  if (hidden) {
    div.className = 'card-chip hidden';
    div.innerHTML = `<span style="font-size:2.2rem">🂠</span><span class="card-chip-name" style="color:var(--muted);font-style:italic">Carte cachée</span>`;
    return div;
  }

  div.className = 'card-chip';

  // Image wrapper
  const imgWrap = document.createElement('div');
  imgWrap.className = 'card-chip-img-wrap';

  const spinner = document.createElement('div');
  spinner.className = 'card-chip-spinner';
  spinner.textContent = '🃏';
  imgWrap.appendChild(spinner);

  const imgUrl =
    card.card_images?.[0]?.image_url_cropped ||
    card.card_images?.[0]?.image_url_small   ||
    card.card_images?.[0]?.image_url || '';

  if (imgUrl) {
    const img = document.createElement('img');
    img.className = 'card-chip-img';
    img.alt = card.name;
    img.onload  = () => { img.style.display = 'block'; spinner.style.display = 'none'; };
    img.onerror = () => { spinner.textContent = '🃏'; };
    img.src = imgUrl;
    imgWrap.appendChild(img);
  }

  // Nom
  const name = document.createElement('div');
  name.className = 'card-chip-name';
  name.textContent = card.name;

  // Badge niveau
  const badge = document.createElement('span');
  badge.className = 'level-badge';
  badge.textContent = 'Niv. ' + card.level;

  div.appendChild(imgWrap);
  div.appendChild(name);
  div.appendChild(badge);
  return div;
}

function updateDisplay(showDealer = false) {
  // Joueur
  const pc = document.getElementById('player-cards');
  pc.innerHTML = '';
  playerCards.forEach(c => pc.appendChild(renderCard(c)));
  const pt = totalOf(playerCards);
  const ptEl = document.getElementById('player-total');
  ptEl.textContent = pt;
  ptEl.className = 'hand-total' + (pt > 21 ? ' bust' : pt === 21 ? ' blackjack' : '');

  // Dealer
  const dc = document.getElementById('dealer-cards');
  dc.innerHTML = '';
  if (showDealer) {
    dealerCards.forEach(c => dc.appendChild(renderCard(c)));
    const dt = totalOf(dealerCards);
    const dtEl = document.getElementById('dealer-total');
    dtEl.textContent = dt;
    dtEl.className = 'hand-total' + (dt > 21 ? ' bust' : dt === 21 ? ' blackjack' : '');
  } else {
    dc.appendChild(renderCard(dealerCards[0]));
    dc.appendChild(renderCard(null, true));
    document.getElementById('dealer-total').textContent = '?';
  }
}

function endGame(msg, type) {
  gameOver = true;
  document.getElementById('btn-hit').disabled   = true;
  document.getElementById('btn-stand').disabled = true;

  const result = document.getElementById('bj-result');
  result.className   = 'game-flash on ' + type;
  result.textContent = msg;

  document.getElementById('bj-btns').style.display        = 'flex';
  document.getElementById('bj-back-static').style.display = 'none';

  if (type === 'win')       score.wins++;
  else if (type === 'lose') score.losses++;
  document.getElementById('hWins').textContent   = score.wins;
  document.getElementById('hLosses').textContent = score.losses;

  updateDisplay(true);
}

function hit() {
  if (gameOver || !deck.length) return;
  playerCards.push(deck.pop());
  updateDisplay();
  if (totalOf(playerCards) > 21) endGame('💀 Bust ! Tu as dépassé 21.', 'lose');
}

function stand() {
  if (gameOver) return;
  while (totalOf(dealerCards) < 17 && deck.length) dealerCards.push(deck.pop());
  const pt = totalOf(playerCards);
  const dt = totalOf(dealerCards);
  if      (dt > 21 || pt > dt) endGame('🏆 Tu gagnes !', 'win');
  else if (pt < dt)            endGame('😢 Le dealer gagne…', 'lose');
  else                         endGame('⚖️ Égalité !', 'draw');
}

async function startGame() {
  const load = document.getElementById('bj-load');
  load.textContent    = 'Chargement des cartes…';
  load.style.display  = 'block';

  document.getElementById('dealer-section').style.display = 'none';
  document.getElementById('player-section').style.display = 'none';
  document.getElementById('action-btns').style.display    = 'none';
  document.getElementById('bj-result').className          = 'game-flash';
  document.getElementById('bj-btns').style.display        = 'none';
  document.getElementById('bj-back-static').style.display = 'block';
  gameOver = false;

  try {
    if (deck.length < 10) deck = await fetchDeck();

    playerCards = [deck.pop(), deck.pop()];
    dealerCards = [deck.pop()];

    load.style.display = 'none';
    document.getElementById('dealer-section').style.display = 'block';
    document.getElementById('player-section').style.display = 'block';
    document.getElementById('action-btns').style.display    = 'flex';
    document.getElementById('btn-hit').disabled   = false;
    document.getElementById('btn-stand').disabled = false;

    updateDisplay(false);

    if (totalOf(playerCards) === 21) endGame('🎰 Blackjack ! Victoire instantanée !', 'win');

  } catch(e) {
    load.textContent = '❌ Erreur de chargement. Réessaie.';
    document.getElementById('bj-btns').style.display = 'flex';
  }
}

startGame();
