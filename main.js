/**
 * Main Game Controller for ONE MARK: EARTH DEFENDER
 */
window.addEventListener('DOMContentLoaded', () => {
  const sound = new SoundEngine();
  const qManager = new QuestionManager();

  // DOM Elements
  const canvasContainer = document.getElementById('canvas-container');
  const hud = document.getElementById('game-hud');
  const startScreen = document.getElementById('start-screen');
  const pauseScreen = document.getElementById('pause-screen');
  const gameoverScreen = document.getElementById('gameover-screen');
  const qbankModal = document.getElementById('qbank-modal');
  const feedbackBanner = document.getElementById('feedback-banner');

  const hudScore = document.getElementById('hud-score');
  const hudProgress = document.getElementById('hud-progress');
  const hudHealthText = document.getElementById('hud-health-text');
  const hudHealthBar = document.getElementById('hud-health-bar');
  const hudStreak = document.getElementById('hud-streak');
  const qTopic = document.getElementById('question-topic');
  const qText = document.getElementById('question-text');

  const ansButtons = [0, 1, 2, 3].map(i => document.getElementById(`ans-btn-${i}`));
  const ansTexts = [0, 1, 2, 3].map(i => document.getElementById(`ans-text-${i}`));
  const asteroidTags = [0, 1, 2, 3].map(i => document.getElementById(`tag-${i}`));
  const asteroidDists = [0, 1, 2, 3].map(i => document.getElementById(`dist-${i}`));

  // Game State
  const MAX_DAMAGE = 10;
  let gameState = 'START'; // START | PLAYING | PAUSED | RESOLVING | GAMEOVER
  let deck = [];
  let currentIdx = 0;
  let score = 0;
  let earthDamage = 0;
  let streak = 0;
  let bestStreak = 0;
  let missedQuestions = [];
  let qbankReturnTarget = 'START';

  // Initialize 3D Scene
  const spaceScene = new SpaceScene(canvasContainer, labelData => {
    const showTags = gameState === 'PLAYING' || gameState === 'RESOLVING';
    asteroidTags.forEach((tag, i) => {
      const d = labelData[i];
      if (showTags && d && d.visible) {
        tag.style.left = `${d.x}px`;
        tag.style.top = `${d.y}px`;
        asteroidDists[i].textContent = `${d.dist}km`;
        tag.classList.add('visible');
      } else {
        tag.classList.remove('visible');
      }
    });
  });

  function animate() {
    requestAnimationFrame(animate);
    spaceScene.update();
  }
  animate();

  // Helpers
  function updateStartCount() {
    const total = qManager.getAll().length;
    document.getElementById('start-q-count').textContent = `${total} Questions`;
    document.getElementById('qbank-total-count').textContent = total;
  }
  updateStartCount();

  function showFeedback(msg, type) {
    feedbackBanner.textContent = msg;
    feedbackBanner.className = `feedback-banner ${type}`;
    setTimeout(() => {
      feedbackBanner.classList.add('hidden');
    }, 1350);
  }

  function updateHUD() {
    const hp = Math.max(0, MAX_DAMAGE - earthDamage);
    const hpPct = (hp / MAX_DAMAGE) * 100;
    hudScore.textContent = score;
    hudProgress.textContent = `${Math.min(currentIdx + 1, deck.length)} / ${deck.length}`;
    hudHealthText.textContent = `${hp} / ${MAX_DAMAGE}`;
    hudHealthBar.style.width = `${hpPct}%`;
    hudStreak.textContent = `🔥 Streak: ${streak}`;

    if (hpPct > 60) {
      hudHealthBar.style.background = 'linear-gradient(90deg, #22c55e, #38bdf8)';
    } else if (hpPct > 30) {
      hudHealthBar.style.background = 'linear-gradient(90deg, #f59e0b, #fbbf24)';
    } else {
      hudHealthBar.style.background = 'linear-gradient(90deg, #dc2626, #f87171)';
    }
  }

  function loadQuestion() {
    if (earthDamage >= MAX_DAMAGE) {
      endGame(false);
      return;
    }
    if (currentIdx >= deck.length) {
      endGame(true);
      return;
    }

    const q = deck[currentIdx];
    qTopic.textContent = q.topic || 'EXAMINATION';
    qText.textContent = q.question;
    q.options.forEach((opt, i) => {
      ansTexts[i].textContent = opt;
      ansButtons[i].className = 'answer-btn';
      ansButtons[i].disabled = false;
    });

    gameState = 'PLAYING';
    spaceScene.spawnAsteroidWave();
    updateHUD();
  }

  function startMission() {
    sound.init();
    deck = qManager.getShuffledDeck();
    currentIdx = 0;
    score = 0;
    earthDamage = 0;
    streak = 0;
    bestStreak = 0;
    missedQuestions = [];

    spaceScene.resetEarth();
    spaceScene.isPaused = false;

    startScreen.classList.add('hidden');
    pauseScreen.classList.add('hidden');
    gameoverScreen.classList.add('hidden');
    qbankModal.classList.add('hidden');
    hud.classList.remove('hidden');

    loadQuestion();
  }

  function handleAnswer(chosenIdx) {
    if (gameState !== 'PLAYING') return;
    gameState = 'RESOLVING';
    sound.init();

    const q = deck[currentIdx];
    const isCorrect = chosenIdx === q.correct;

    ansButtons.forEach(btn => (btn.disabled = true));

    if (isCorrect) {
      ansButtons[chosenIdx].classList.add('correct');
      score += 1;
      streak += 1;
      bestStreak = Math.max(bestStreak, streak);
      sound.playLaser();
      showFeedback('DIRECT HIT! +1 MARK', 'success');

      spaceScene.fireLaserAtAsteroid(chosenIdx, () => {
        sound.playExplosion(false);
        updateHUD();
        setTimeout(() => {
          currentIdx += 1;
          loadQuestion();
        }, 700);
      });
    } else {
      ansButtons[chosenIdx].classList.add('wrong');
      ansButtons[q.correct].classList.add('correct');
      streak = 0;
      missedQuestions.push({
        question: q.question,
        correctAnswer: `${['A', 'B', 'C', 'D'][q.correct]}: ${q.options[q.correct]}`
      });

      sound.playLaser();
      showFeedback('WRONG TARGET! ASTEROID INBOUND!', 'danger');

      spaceScene.crashAsteroidIntoEarth(chosenIdx, () => {
        earthDamage += 1;
        sound.playEarthHit();
        spaceScene.applyEarthDamageVisual(earthDamage);
        updateHUD();

        if (earthDamage >= MAX_DAMAGE) {
          spaceScene.triggerEarthExplosion();
          setTimeout(() => endGame(false), 1400);
        } else {
          setTimeout(() => {
            currentIdx += 1;
            loadQuestion();
          }, 950);
        }
      });
    }
  }

  function endGame(earthSaved) {
    gameState = 'GAMEOVER';
    spaceScene.clearAsteroids();
    hud.classList.add('hidden');
    gameoverScreen.classList.remove('hidden');

    const total = deck.length || 1;
    const pct = Math.round((score / total) * 100);
    const remainingHP = Math.max(0, MAX_DAMAGE - earthDamage);

    const badge = document.getElementById('result-badge');
    const title = document.getElementById('result-title');
    const sub = document.getElementById('result-subtitle');

    if (earthSaved) {
      badge.textContent = 'MISSION COMPLETE';
      badge.className = 'result-badge';
      title.textContent = 'EARTH DEFENDED!';
      sub.textContent = 'All asteroid waves neutralized. Outstanding exam performance!';
      sound.playVictory();
    } else {
      badge.textContent = 'CRITICAL FAILURE';
      badge.className = 'result-badge failed';
      title.textContent = 'EARTH DESTROYED';
      sub.textContent = '10 asteroid impacts overwhelmed planetary shields.';
      sound.playGameOver();
    }

    document.getElementById('res-marks').textContent = `${score} / ${total}`;
    document.getElementById('res-percent').textContent = `${pct}%`;
    document.getElementById('res-health').textContent = `${remainingHP} / ${MAX_DAMAGE}`;
    document.getElementById('res-streak').textContent = bestStreak;

    const missedWrap = document.getElementById('missed-review-wrap');
    const missedList = document.getElementById('missed-review-list');
    missedList.innerHTML = '';
    if (missedQuestions.length > 0) {
      missedWrap.classList.remove('hidden');
      missedQuestions.forEach(m => {
        const div = document.createElement('div');
        div.className = 'missed-item';
        div.innerHTML = `<strong>${escapeHTML(m.question)}</strong><span>Correct: ${escapeHTML(m.correctAnswer)}</span>`;
        missedList.appendChild(div);
      });
    } else {
      missedWrap.classList.add('hidden');
    }
  }

  function togglePause() {
    if (gameState === 'PLAYING') {
      gameState = 'PAUSED';
      spaceScene.isPaused = true;
      pauseScreen.classList.remove('hidden');
    } else if (gameState === 'PAUSED') {
      gameState = 'PLAYING';
      spaceScene.isPaused = false;
      pauseScreen.classList.add('hidden');
    }
  }

  function escapeHTML(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  // Event Listeners
  ansButtons.forEach((btn, idx) => {
    btn.addEventListener('click', () => handleAnswer(idx));
  });

  document.getElementById('btn-start-game').addEventListener('click', startMission);
  document.getElementById('btn-resume').addEventListener('click', togglePause);
  document.getElementById('btn-pause').addEventListener('click', togglePause);
  document.getElementById('btn-restart-pause').addEventListener('click', startMission);
  document.getElementById('btn-restart-over').addEventListener('click', startMission);

  document.getElementById('btn-quit-start').addEventListener('click', () => {
    gameState = 'START';
    spaceScene.isPaused = false;
    spaceScene.clearAsteroids();
    pauseScreen.classList.add('hidden');
    hud.classList.add('hidden');
    startScreen.classList.remove('hidden');
  });

  document.getElementById('btn-mute').addEventListener('click', e => {
    const muted = sound.toggleMute();
    e.currentTarget.textContent = muted ? '🔇' : '🔊';
  });

  // Keyboard Controls
  window.addEventListener('keydown', e => {
    if (!qbankModal.classList.contains('hidden')) {
      if (e.key === 'Escape') closeQBank();
      return;
    }
    const key = e.key.toUpperCase();
    if (gameState === 'PLAYING') {
      if (key === 'A' || key === '1') handleAnswer(0);
      else if (key === 'B' || key === '2') handleAnswer(1);
      else if (key === 'C' || key === '3') handleAnswer(2);
      else if (key === 'D' || key === '4') handleAnswer(3);
      else if (key === 'P' || e.key === 'Escape') togglePause();
    } else if (gameState === 'PAUSED') {
      if (key === 'P' || e.key === 'Escape') togglePause();
    }
    if (key === 'M') {
      const muted = sound.toggleMute();
      document.getElementById('btn-mute').textContent = muted ? '🔇' : '🔊';
    }
  });

  // Question Bank Modal Logic
  function openQBank(returnTo) {
    qbankReturnTarget = returnTo;
    startScreen.classList.add('hidden');
    gameoverScreen.classList.add('hidden');
    qbankModal.classList.remove('hidden');
    renderQBankList();
  }

  function closeQBank() {
    qbankModal.classList.add('hidden');
    if (qbankReturnTarget === 'GAMEOVER') gameoverScreen.classList.remove('hidden');
    else startScreen.classList.remove('hidden');
    updateStartCount();
  }

  document.getElementById('btn-open-qbank-start').addEventListener('click', () => openQBank('START'));
  document.getElementById('btn-open-qbank-over').addEventListener('click', () => openQBank('GAMEOVER'));
  document.getElementById('btn-close-qbank').addEventListener('click', closeQBank);

  // Tabs
  document.querySelectorAll('.tab-btn').forEach(tabBtn => {
    tabBtn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
      tabBtn.classList.add('active');
      document.getElementById(tabBtn.dataset.tab).classList.add('active');
    });
  });

  // Add Single Question
  document.getElementById('add-question-form').addEventListener('submit', e => {
    e.preventDefault();
    try {
      qManager.addQuestion({
        topic: document.getElementById('inp-topic').value,
        question: document.getElementById('inp-question').value,
        options: [
          document.getElementById('inp-opt-a').value,
          document.getElementById('inp-opt-b').value,
          document.getElementById('inp-opt-c').value,
          document.getElementById('inp-opt-d').value
        ],
        correct: Number(document.getElementById('inp-correct').value)
      });
      e.target.reset();
      updateStartCount();
      renderQBankList();
      showFeedback('Question Added!', 'success');
    } catch (err) {
      showFeedback(err.message, 'danger');
    }
  });

  // File Import
  document.getElementById('inp-import-file').addEventListener('change', e => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      document.getElementById('inp-import-text').value = ev.target.result;
    };
    reader.readAsText(file);
  });

  document.getElementById('btn-load-sample').addEventListener('click', () => {
    const sample = [
      {
        topic: "Space",
        question: "Which force keeps planets in orbit around the Sun?",
        options: ["Magnetism", "Gravity", "Friction", "Nuclear Force"],
        correct: 1
      },
      {
        topic: "Math",
        question: "What is the value of 2^5?",
        options: ["16", "25", "32", "64"],
        correct: 2
      }
    ];
    document.getElementById('inp-import-text').value = JSON.stringify(sample, null, 2);
  });

  document.getElementById('btn-export-json').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(qManager.getAll(), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'earth-defender-questions.json';
    a.click();
    URL.revokeObjectURL(url);
  });

  document.getElementById('btn-run-import').addEventListener('click', () => {
    const status = document.getElementById('import-status');
    try {
      const replace = document.getElementById('chk-replace-bank').checked;
      const count = qManager.importFromText(document.getElementById('inp-import-text').value, replace);
      status.style.color = '#4ade80';
      status.textContent = `Successfully imported ${count} question(s)!`;
      updateStartCount();
      renderQBankList();
    } catch (err) {
      status.style.color = '#f87171';
      status.textContent = `Import error: ${err.message}`;
    }
  });

  document.getElementById('btn-reset-default').addEventListener('click', () => {
    qManager.resetDefault();
    updateStartCount();
    renderQBankList();
    showFeedback('Reset to 15 Default Questions', 'success');
  });

  function renderQBankList() {
    const list = document.getElementById('qbank-list');
    list.innerHTML = '';
    qManager.getAll().forEach((q, idx) => {
      const item = document.createElement('div');
      item.className = 'qbank-item';
      item.innerHTML = `
        <div>
          <div class="qbank-item-meta">#${idx + 1} • ${escapeHTML(q.topic)}</div>
          <div>${escapeHTML(q.question)}</div>
          <div class="qbank-item-ans">Answer ${['A', 'B', 'C', 'D'][q.correct]}: ${escapeHTML(q.options[q.correct])}</div>
        </div>
        <button class="danger-btn" data-del="${idx}">Delete</button>
      `;
      item.querySelector('[data-del]').addEventListener('click', () => {
        try {
          qManager.deleteQuestion(idx);
          updateStartCount();
          renderQBankList();
        } catch (err) {
          showFeedback(err.message, 'danger');
        }
      });
      list.appendChild(item);
    });
  }
});
