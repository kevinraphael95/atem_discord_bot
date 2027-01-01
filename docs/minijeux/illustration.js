let score = { good: 0, bad: 0, streak: 0 };
let timer = null;
let timeLeft = 60;
let answered = false;
let correctAnswer = '';

// Cache de cartes pour éviter de tout recharger à chaque round
let cardPool = [];

async function refillPool() {
  const offset = Math.floor(Math.random() * 9000);
  const res  = await fetch(
    `https://db.ygoprodeck.com/api/v7/cardinfo.php?num=100&offset=${offset}&language=fr`
  );
  const data = await res.json();
  cardPool = (data.data || []).filter(c => c.card_images?.[0]?.image_url_cropped);
}

function renderHUD() {
  document.getElementById('hGood').textContent   = score.good;
  document.getElementById('hBad').textContent    = score.bad;
  document.getElementById('hStreak').textContent = score.streak;
}

function updateTimerBar() {
  const bar = document.getElementById('timer-bar');
  bar.style.width   = (timeLeft / 60 * 100) + '%';
  bar.className     = 'timer-bar' + (timeLeft <= 10 ? ' low' : '');
}

function showResult(msg, type) {
  const el = document.getElementById('illu-result');
  el.className   = 'game-flash on ' + type;
  el.textContent = msg;
}

function revealAnswer(clickedBtn, container) {
  container.querySelectorAll('.choice-btn').forEach(b => {
    b.disabled = true;
    if (b.textContent === correctAnswer) b.classList.add('correct');
    else if (b === clickedBtn)           b.classList.add('wrong');
  });
}

function handleAnswer(btn, name, container) {
  if (answered) return;
  answered = true;
  clearInterval(timer);
  revealAnswer(btn, container);

  if (name === correctAnswer) {
    showResult('✅ Bonne réponse !', 'correct');
    score.good++; score.streak++;
  } else {
    showResult('❌ Raté ! C\'était : ' + correctAnswer, 'wrong');
    score.bad++; score.streak = 0;
  }
  renderHUD();
  document.getElementById('next-btn').style.display = 'block';
}

async function nextRound() {
  clearInterval(timer);
  answered = false;

  const load    = document.getElementById('illu-load');
  const frame   = document.getElementById('illu-frame');
  const choices = document.getElementById('choices');
  const result  = document.getElementById('illu-result');
  const nextBtn = document.getElementById('next-btn');
  const hint    = document.getElementById('arch-hint');
  const wrap    = document.getElementById('timer-wrap');

  load.textContent    = 'Chargement…';
  load.style.display  = 'block';
  frame.style.display   = 'none';
  choices.style.display = 'none';
  result.className      = 'game-flash';
  nextBtn.style.display = 'none';
  hint.style.display    = 'none';
  wrap.style.display    = 'none';

  // Reset image
  const img  = document.getElementById('illu-img');
  const ph   = document.getElementById('illu-placeholder');
  img.style.display = 'none';
  img.src = '';
  ph.style.display  = 'flex';

  try {
    if (cardPool.length < 10) await refillPool();

    // Pioche la carte cible
    const idx      = Math.floor(Math.random() * cardPool.length);
    const trueCard = cardPool.splice(idx, 1)[0];
    correctAnswer  = trueCard.name;

    // 3 mauvaises réponses du même type si possible
    const sameType = cardPool.filter(c => c.type === trueCard.type);
    const pool     = sameType.length >= 3 ? sameType : cardPool;
    const wrongs   = pool
      .filter(c => c.name !== trueCard.name)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3);

    const allChoices = [trueCard, ...wrongs].sort(() => Math.random() - 0.5);

    // Image
    const imgUrl = trueCard.card_images[0].image_url_cropped;
    img.onload  = () => { img.style.display = 'block'; ph.style.display = 'none'; };
    img.onerror = () => { img.style.display = 'none';  ph.style.display = 'flex'; };
    img.src = imgUrl;

    // Hint
    const arch = trueCard.archetype;
    hint.textContent  = '🔹 Type : ' + trueCard.type + (arch ? ' · Archétype : ' + arch : '');
    hint.style.display = 'block';

    // Choix
    choices.innerHTML = '';
    allChoices.forEach(c => {
      const btn = document.createElement('button');
      btn.className = 'choice-btn';
      btn.textContent = c.name;
      btn.onclick = () => handleAnswer(btn, c.name, choices);
      choices.appendChild(btn);
    });

    load.style.display    = 'none';
    frame.style.display   = 'block';
    choices.style.display = 'grid';
    wrap.style.display    = 'block';

    // Timer
    timeLeft = 60;
    updateTimerBar();
    timer = setInterval(() => {
      timeLeft--;
      updateTimerBar();
      if (timeLeft <= 0) {
        clearInterval(timer);
        if (!answered) {
          answered = true;
          revealAnswer(null, choices);
          showResult('⏰ Temps écoulé ! C\'était : ' + correctAnswer, 'timeout');
          score.bad++; score.streak = 0;
          renderHUD();
          nextBtn.style.display = 'block';
        }
      }
    }, 1000);

  } catch(e) {
    load.textContent = '❌ Erreur de chargement. Réessaie.';
    document.getElementById('next-btn').style.display = 'block';
  }
}

nextRound();
