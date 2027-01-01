let good = 0, bad = 0, streak = 0;
let timer = null, timeLeft = 60, answered = false, correctAnswer = '';

function renderHUD() {
  document.getElementById('hGood').textContent   = good;
  document.getElementById('hBad').textContent    = bad;
  document.getElementById('hStreak').textContent = streak;
}

function show(id, disp='block') { document.getElementById(id).style.display = disp; }
function hide(...ids) { ids.forEach(id => document.getElementById(id).style.display = 'none'); }

function showFlash(type, msg) {
  const f = document.getElementById('desc-flash');
  f.style.display = ''; f.className = 'game-flash on ' + type; f.textContent = msg;
}

function updateTimerBar() {
  const bar = document.getElementById('timer-bar');
  bar.style.width = (timeLeft / 60 * 100) + '%';
  bar.className = 'timer-bar' + (timeLeft <= 10 ? ' low' : '');
}

function normalize(str) {
  return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function censorName(desc, name) {
  const re = new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
  return desc.replace(re, '[cette carte]');
}

function getTypeGroup(type) {
  const t = (type || '').toLowerCase();
  if (t.includes('monster') || t.includes('monstre')) return 'monstre';
  if (t.includes('spell')   || t.includes('magie'))   return 'magie';
  if (t.includes('trap')    || t.includes('piège'))    return 'piège';
  return 'autre';
}

async function nextRound() {
  clearInterval(timer); answered = false;
  hide('desc-card', 'desc-flash');
  document.getElementById('choices').style.display = 'none';
  document.getElementById('next-area').style.display = 'none';
  document.getElementById('timer-wrap').style.display = 'none';
  document.getElementById('desc-load').textContent = 'Chargement…';
  show('desc-load');

  try {
    const offset = Math.floor(Math.random() * 9500);
    const res  = await fetch(`https://db.ygoprodeck.com/api/v7/cardinfo.php?format=tcg&num=80&offset=${offset}`);
    const data = await res.json();
    const all  = data.data || [];

    const valid = all.filter(c => c.desc && c.name.length > 3);
    if (valid.length < 4) throw new Error('Pas assez de cartes valides');

    const trueCard   = valid[Math.floor(Math.random() * valid.length)];
    correctAnswer    = trueCard.name;
    const desc       = censorName(trueCard.desc, trueCard.name);
    const typeGroup  = getTypeGroup(trueCard.type);

    const sameGroup = all.filter(c => c.name !== trueCard.name && getTypeGroup(c.type) === typeGroup);
    const pool      = (sameGroup.length >= 3 ? sameGroup : all.filter(c => c.name !== trueCard.name))
                        .sort(() => Math.random() - .5);
    const choices   = [trueCard, ...pool.slice(0, 3)].sort(() => Math.random() - .5);

    // Fill card
    document.getElementById('meta-type').textContent = trueCard.type || 'Type inconnu';
    const archEl = document.getElementById('meta-arch');
    if (trueCard.archetype) { archEl.textContent = trueCard.archetype; archEl.style.display = 'inline-block'; }
    else                    { archEl.style.display = 'none'; }

    document.getElementById('desc-text').textContent = desc.length > 600 ? desc.slice(0, 600) + '…' : desc;

    const statsEl = document.getElementById('desc-stats');
    statsEl.innerHTML = '';
    if (typeGroup === 'monstre') {
      if (trueCard.atk !== undefined) statsEl.innerHTML += `<span>⚔️ ATK ${trueCard.atk ?? '?'}</span>`;
      if (trueCard.def !== undefined) statsEl.innerHTML += `<span>🛡️ DEF ${trueCard.def ?? '?'}</span>`;
      if (trueCard.level)             statsEl.innerHTML += `<span>⭐ Niv.${trueCard.level}</span>`;
    }

    // Choices
    const choicesDiv = document.getElementById('choices');
    choicesDiv.innerHTML = '';
    choices.forEach(c => {
      const btn = document.createElement('button');
      btn.className = 'choice-btn'; btn.textContent = c.name;
      btn.onclick = () => handleAnswer(btn, c.name, choicesDiv);
      choicesDiv.appendChild(btn);
    });

    hide('desc-load');
    show('desc-card', 'flex');
    show('choices', 'grid');
    show('timer-wrap');

    // Timer
    timeLeft = 60; updateTimerBar();
    timer = setInterval(() => {
      timeLeft--; updateTimerBar();
      if (timeLeft <= 0) {
        clearInterval(timer);
        if (!answered) {
          answered = true;
          revealAnswer(null, choicesDiv);
          showFlash('timeout', '⏰ Temps écoulé ! C\'était : ' + correctAnswer);
          bad++; streak = 0; renderHUD();
          document.getElementById('next-area').style.display = 'block';
        }
      }
    }, 1000);

  } catch(e) {
    document.getElementById('desc-load').textContent = '❌ Erreur — Réessaie.';
  }
}

function handleAnswer(btn, name, container) {
  if (answered) return;
  answered = true;
  clearInterval(timer);
  revealAnswer(btn, container);
  if (name === correctAnswer) {
    showFlash('correct', '✅ Bonne réponse !' + (streak >= 2 ? ' 🔥 ×' + (streak + 1) : ''));
    good++; streak++;
  } else {
    showFlash('wrong', '❌ Raté ! C\'était : ' + correctAnswer);
    bad++; streak = 0;
  }
  renderHUD();
  document.getElementById('next-area').style.display = 'block';
}

function revealAnswer(clickedBtn, container) {
  container.querySelectorAll('.choice-btn').forEach(b => {
    b.disabled = true;
    if (b.textContent === correctAnswer) b.classList.add('correct');
    else if (b === clickedBtn)           b.classList.add('wrong');
  });
}

nextRound();
