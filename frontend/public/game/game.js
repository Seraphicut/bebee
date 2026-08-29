(function () {
  'use strict';

  // ================= SCREEN MANAGEMENT =================
  /**
   * Centralized screen switcher.
   * Uses .hidden class + display state so CSS animations never collide.
   */
  function changeScreen(fromId, toId) {
    const from = document.getElementById(fromId);
    const to = document.getElementById(toId);
    if (!from || !to) return;
    from.classList.add('hidden');
    to.classList.remove('hidden');
    if (toId === 'sec-game') initGame();
    if (toId === 'sec-final') initFinal();
  }

  // ================= SCREEN 1: PIN =================
  const CORRECT_PIN = '18072026'; // 18 Juli 2026 (DDMMYYYY)
  const pinInput = document.getElementById('pin-input');
  const pinBtn = document.getElementById('pin-submit');
  const pinError = document.getElementById('pin-error');
  const pinCard = document.getElementById('sec-pin');

  function submitPin() {
    const v = (pinInput.value || '').trim();
    if (v === CORRECT_PIN) {
      pinError.classList.add('hidden');
      changeScreen('sec-pin', 'sec-game');
    } else {
      pinError.classList.remove('hidden');
      pinCard.classList.remove('shake');
      // force reflow to restart animation
      void pinCard.offsetWidth;
      pinCard.classList.add('shake');
    }
  }

  pinBtn.addEventListener('click', submitPin);
  pinInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') submitPin();
  });
  pinInput.addEventListener('input', () => {
    pinInput.value = pinInput.value.replace(/\D/g, '').slice(0, 8);
  });

  // ================= SCREEN 2: GAME =================
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  const heartsEl = document.getElementById('hearts');
  const statusEl = document.getElementById('game-status');

  // Static geometry ---------------------------------------------------
  const W = 800, H = 600;

  const BORDER_WALLS = [
    { x: 0,   y: 0,   w: W,  h: 16 },
    { x: 0,   y: 584, w: W,  h: 16 },
    { x: 0,   y: 0,   w: 16, h: H  },
    { x: 784, y: 0,   w: 16, h: H  },
  ];

  // Two horizontal barriers create 3 vertical bands (top / middle / bottom)
  // with a gap that the player must traverse. The middle band is patrolled
  // by the enemy and contains the sofa + letter.
  const INNER_WALLS = [
    { x: 0,   y: 200, w: 320, h: 16 }, // top wall - left segment
    { x: 480, y: 200, w: 320, h: 16 }, // top wall - right segment (gap 320..480)
    { x: 0,   y: 400, w: 200, h: 16 }, // bottom wall - left segment
    { x: 320, y: 400, w: 480, h: 16 }, // bottom wall - right segment (gap 200..320)
  ];
  const WALLS = BORDER_WALLS.concat(INNER_WALLS);

  const SOFA    = { x: 560, y: 250, w: 120, h: 90 };
  const LETTER  = { x: 400, y: 300, w: 32,  h: 32 };
  const BALCONY = { x: 690, y: 40,  w: 90,  h: 70 };

  // Enemy patrols the middle band along a rectangular waypoint loop.
  const ENEMY_PATH = [
    { x: 80,  y: 280 },
    { x: 500, y: 280 },
    { x: 500, y: 360 },
    { x: 80,  y: 360 },
  ];
  const ENEMY_SPEED = 1.6;     // px/frame
  const ENEMY_DETECT = 78;     // px radius

  // Input -------------------------------------------------------------
  const keys = Object.create(null);

  document.addEventListener('keydown', (e) => {
    keys[e.key.toLowerCase()] = true;
    // Only prevent default arrow/space scrolling when game screen is active
    const gameActive = !document.getElementById('sec-game').classList.contains('hidden');
    if (gameActive && [' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(e.key.toLowerCase())) {
      e.preventDefault();
    }
  });
  document.addEventListener('keyup', (e) => {
    keys[e.key.toLowerCase()] = false;
  });

  // Utils -------------------------------------------------------------
  function rectOverlap(a, b) {
    return a.x < b.x + b.w &&
           a.x + a.w > b.x &&
           a.y < b.y + b.h &&
           a.y + a.h > b.y;
  }

  function collidesWall(rect) {
    for (let i = 0; i < WALLS.length; i++) {
      if (rectOverlap(rect, WALLS[i])) return true;
    }
    return false;
  }

  function tryMove(p, dx, dy) {
    // Move X and Y independently so player can slide along walls
    const rx = { x: p.x + dx, y: p.y, w: p.w, h: p.h };
    if (!collidesWall(rx)) p.x = rx.x;
    const ry = { x: p.x, y: p.y + dy, w: p.w, h: p.h };
    if (!collidesWall(ry)) p.y = ry.y;
  }

  function drawRoundRect(x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y,     x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x,     y + h, rr);
    ctx.arcTo(x,     y + h, x,     y,     rr);
    ctx.arcTo(x,     y,     x + w, y,     rr);
    ctx.closePath();
  }

  // State -------------------------------------------------------------
  let gameState = null;
  let rafId = 0;

  function initGame() {
    if (rafId) cancelAnimationFrame(rafId);
    gameState = {
      player: { x: 40, y: 540, w: 22, h: 22, speed: 2.7 },
      hearts: 3,
      hasLetter: false,
      hiding: false,
      enemy: { x: ENEMY_PATH[0].x, y: ENEMY_PATH[0].y, w: 28, h: 28, angle: 0 },
      enemySeg: 0,
      enemyT: 0,
      running: true,
      won: false,
      invincible: 0,
    };
    heartsEl.textContent = '❤️'.repeat(3);
    statusEl.textContent = '';
    rafId = requestAnimationFrame(gameLoop);
  }

  function loseHeart() {
    if (gameState.invincible > 0) return;
    gameState.hearts -= 1;
    heartsEl.textContent = '❤️'.repeat(Math.max(0, gameState.hearts)) +
                           '🤍'.repeat(Math.max(0, 3 - gameState.hearts));
    gameState.invincible = 90;
    gameState.player.x = 40;
    gameState.player.y = 540;

    if (gameState.hearts <= 0) {
      gameState.running = false;
      statusEl.textContent = '呜呜被妈妈发现啦... 3 秒后重新开始';
      setTimeout(() => initGame(), 3000);
    } else {
      statusEl.textContent = `被看到了！还剩 ${gameState.hearts} 次机会呀`;
      setTimeout(() => {
        if (gameState.running && !gameState.won) statusEl.textContent = '';
      }, 1600);
    }
  }

  function updateEnemy() {
    const a = ENEMY_PATH[gameState.enemySeg];
    const b = ENEMY_PATH[(gameState.enemySeg + 1) % ENEMY_PATH.length];
    const segLen = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    gameState.enemyT += ENEMY_SPEED / segLen;
    if (gameState.enemyT >= 1) {
      gameState.enemyT = 0;
      gameState.enemySeg = (gameState.enemySeg + 1) % ENEMY_PATH.length;
    }
    const t = gameState.enemyT;
    const cx = a.x + (b.x - a.x) * t;
    const cy = a.y + (b.y - a.y) * t;
    gameState.enemy.x = cx - gameState.enemy.w / 2;
    gameState.enemy.y = cy - gameState.enemy.h / 2;
    gameState.enemy.angle = Math.atan2(b.y - a.y, b.x - a.x);
  }

  function checkCollisions() {
    const p = gameState.player;
    const pr = { x: p.x, y: p.y, w: p.w, h: p.h };

    // Letter pickup
    if (!gameState.hasLetter && rectOverlap(pr, LETTER)) {
      gameState.hasLetter = true;
      statusEl.textContent = '💌 拿到信啦！快去右上角的阳台~';
      setTimeout(() => {
        if (gameState.running && !gameState.won) statusEl.textContent = '';
      }, 1800);
    }

    // Balcony (finish)
    if (rectOverlap(pr, BALCONY)) {
      if (gameState.hasLetter) {
        gameState.won = true;
        gameState.running = false;
        statusEl.textContent = '🌸 成功啦！马上给你惊喜~';
        setTimeout(() => changeScreen('sec-game', 'sec-final'), 1200);
      } else {
        statusEl.textContent = '先去中间拿信 💌 呀，不然不能上阳台哦！';
      }
    }

    // Enemy detection (skip if hiding or invincible)
    if (!gameState.hiding && gameState.invincible <= 0) {
      const pxc = p.x + p.w / 2;
      const pyc = p.y + p.h / 2;
      const exc = gameState.enemy.x + gameState.enemy.w / 2;
      const eyc = gameState.enemy.y + gameState.enemy.h / 2;
      const dist = Math.hypot(pxc - exc, pyc - eyc);
      if (dist < ENEMY_DETECT) loseHeart();
    }
  }

  // Rendering ---------------------------------------------------------
  function render() {
    // Background
    ctx.fillStyle = '#fdf3f0';
    ctx.fillRect(0, 0, W, H);

    // Subtle floor grid
    ctx.strokeStyle = 'rgba(229, 75, 75, 0.06)';
    ctx.lineWidth = 1;
    for (let x = 40; x < W; x += 40) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 40; y < H; y += 40) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }

    // Balcony (finish zone)
    ctx.fillStyle = '#c9e4d0';
    drawRoundRect(BALCONY.x, BALCONY.y, BALCONY.w, BALCONY.h, 12);
    ctx.fill();
    ctx.strokeStyle = '#7fb08e';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#3d6b4d';
    ctx.font = '600 14px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🌸 阳台', BALCONY.x + BALCONY.w / 2, BALCONY.y + BALCONY.h / 2);

    // Sofa (hiding spot)
    ctx.fillStyle = '#e3b8a3';
    drawRoundRect(SOFA.x, SOFA.y, SOFA.w, SOFA.h, 16);
    ctx.fill();
    ctx.strokeStyle = '#b98a72';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#7a5a48';
    ctx.font = '13px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText('🛋️ 沙发', SOFA.x + SOFA.w / 2, SOFA.y + SOFA.h / 2 - 8);
    ctx.font = '11px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText('按 SPACE 藏起来', SOFA.x + SOFA.w / 2, SOFA.y + SOFA.h / 2 + 10);

    // Letter (must collect first)
    if (!gameState.hasLetter) {
      ctx.save();
      const bob = Math.sin(Date.now() / 300) * 3;
      ctx.fillStyle = '#fff8d6';
      drawRoundRect(LETTER.x, LETTER.y + bob, LETTER.w, LETTER.h, 4);
      ctx.fill();
      ctx.strokeStyle = '#d4a04a';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.font = '22px sans-serif';
      ctx.fillStyle = '#c0392b';
      ctx.fillText('💌', LETTER.x + LETTER.w / 2, LETTER.y + LETTER.h / 2 + bob + 1);
      ctx.restore();
    }

    // Walls
    ctx.fillStyle = '#e54b4b';
    for (let i = 0; i < INNER_WALLS.length; i++) {
      const w = INNER_WALLS[i];
      drawRoundRect(w.x, w.y, w.w, w.h, 6);
      ctx.fill();
    }
    // Border (subtle)
    ctx.fillStyle = '#f0c9c5';
    for (let i = 0; i < BORDER_WALLS.length; i++) {
      const w = BORDER_WALLS[i];
      ctx.fillRect(w.x, w.y, w.w, w.h);
    }

    // Enemy detection radius (fades when hiding)
    if (!gameState.hiding) {
      const ex = gameState.enemy.x + gameState.enemy.w / 2;
      const ey = gameState.enemy.y + gameState.enemy.h / 2;
      const grad = ctx.createRadialGradient(ex, ey, 10, ex, ey, ENEMY_DETECT);
      grad.addColorStop(0, 'rgba(229, 75, 75, 0.16)');
      grad.addColorStop(1, 'rgba(229, 75, 75, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(ex, ey, ENEMY_DETECT, 0, Math.PI * 2);
      ctx.fill();
    }

    // Enemy (mama)
    ctx.save();
    const eCX = gameState.enemy.x + gameState.enemy.w / 2;
    const eCY = gameState.enemy.y + gameState.enemy.h / 2;
    ctx.translate(eCX, eCY);
    ctx.rotate(gameState.enemy.angle);
    ctx.fillStyle = '#8b3a3a';
    drawRoundRect(-gameState.enemy.w / 2, -gameState.enemy.h / 2, gameState.enemy.w, gameState.enemy.h, 8);
    ctx.fill();
    ctx.restore();
    ctx.font = '20px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('👩', eCX, eCY + 1);

    // Player
    const p = gameState.player;
    ctx.save();
    if (gameState.hiding) {
      ctx.globalAlpha = 0.3;
    } else if (gameState.invincible > 0 && Math.floor(gameState.invincible / 6) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }
    ctx.fillStyle = '#e54b4b';
    drawRoundRect(p.x, p.y, p.w, p.h, 7);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '14px sans-serif';
    ctx.fillText('❤', p.x + p.w / 2, p.y + p.h / 2 + 1);
    ctx.restore();

    if (gameState.hiding) {
      ctx.fillStyle = '#7a5a48';
      ctx.font = '12px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillText('躲藏中...', p.x + p.w / 2, p.y - 8);
    }

    // Letter icon on HUD when collected
    if (gameState.hasLetter) {
      ctx.font = '20px sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      ctx.fillText('💌', W - 20, 20);
    }
  }

  // Main loop ---------------------------------------------------------
  function gameLoop() {
    if (!gameState) return;

    if (!gameState.running) {
      render();
      return;
    }

    const p = gameState.player;

    // Hiding check (must be inside sofa AND holding space)
    const inSofa = rectOverlap({ x: p.x, y: p.y, w: p.w, h: p.h }, SOFA);
    gameState.hiding = inSofa && !!keys[' '];

    // Movement (frozen while hiding)
    if (!gameState.hiding) {
      let dx = 0, dy = 0;
      if (keys['arrowup']    || keys['w']) dy -= p.speed;
      if (keys['arrowdown']  || keys['s']) dy += p.speed;
      if (keys['arrowleft']  || keys['a']) dx -= p.speed;
      if (keys['arrowright'] || keys['d']) dx += p.speed;
      if (dx !== 0 && dy !== 0) { dx *= 0.7071; dy *= 0.7071; }
      if (dx !== 0 || dy !== 0) tryMove(p, dx, dy);
    }

    if (gameState.invincible > 0) gameState.invincible -= 1;

    updateEnemy();
    checkCollisions();
    render();

    rafId = requestAnimationFrame(gameLoop);
  }

  // ================= SCREEN 3: COUNTER + LETTER =================
  const ANNIVERSARY = new Date(2026, 6, 18); // 2026-07-18 local
  const PORK_FREE   = new Date(2026, 7, 9);  // 2026-08-09 local

  const LETTER_TEXT =
`宝贝哈喽~ ૮₍˶ •. • ⑅₎ა

没想到我们已经一起走了这么远的路。宝贝，谢谢你主动开始不吃猪肉，说实话我真的超级惊讶，明明我都没有要求过，你真的太厉害啦！

不过一定要注意身体，千万别太拼、太累了哦。工作虽然重要，但你的健康和休息才是第一位的。

我在等你哦，宝贝，加油！

爱你哟~❤️`;

  const TIPS = [
    '[✎ᝰ] 记得多拍点照片给我看，不管是吃的还是风景，我想随时参与你的生活 📸',
    '[✎ᝰ] 虽然咱们有一点点时差，但我对你的爱可是 24 小时不打烊的哦 ⏰',
    '[✎ᝰ] 好好照顾自己哦，千万别生病啦 🥺',
    '[✎ᝰ] 别想再去酒吧当男模了啊，不然直接咔嚓切了你的大鸟 ✂️🐤',
    '[✎ᝰ] 乖乖努力工作！等我们见面的时候，一定要把你欠我的拥抱全都补回来 🫂',
    '[✎ᝰ] 别忘了爱我哦，你这个又漂亮又可爱的小女友，嘻嘻 💖',
  ];
  const TIPS_CLOSING = '有你真好呀，我爱你宝贝 ❤️';

  function daysBetween(from, to) {
    const MS = 24 * 60 * 60 * 1000;
    const a = new Date(from.getFullYear(), from.getMonth(), from.getDate());
    const b = new Date(to.getFullYear(),   to.getMonth(),   to.getDate());
    return Math.floor((b.getTime() - a.getTime()) / MS);
  }

  let typewriterHandle = null;
  function typewriter(el, text, delay) {
    if (typewriterHandle) {
      clearInterval(typewriterHandle);
      typewriterHandle = null;
    }
    el.textContent = '';
    let i = 0;
    typewriterHandle = setInterval(() => {
      if (i >= text.length) {
        clearInterval(typewriterHandle);
        typewriterHandle = null;
        return;
      }
      el.textContent += text.charAt(i);
      i += 1;
    }, delay);
  }

  function initFinal() {
    const now = new Date();
    const loveDays = daysBetween(ANNIVERSARY, now);
    const porkDays = daysBetween(PORK_FREE, now);
    document.getElementById('days-love').textContent = Math.max(0, loveDays);
    document.getElementById('days-pork').textContent = Math.max(0, porkDays);

    // Build tips list
    const tipsList = document.getElementById('tips-list');
    tipsList.innerHTML = '';
    TIPS.forEach((t) => {
      const li = document.createElement('li');
      li.textContent = t;
      tipsList.appendChild(li);
    });
    const spacer = document.createElement('li');
    spacer.className = 'blank';
    tipsList.appendChild(spacer);
    const closing = document.createElement('li');
    closing.className = 'closing';
    closing.textContent = TIPS_CLOSING;
    tipsList.appendChild(closing);

    // Start typewriter on letter
    typewriter(document.getElementById('letter-text'), LETTER_TEXT, 85);
  }

  // Tab switcher (event.currentTarget prevents silent failure)
  const tabButtons = document.querySelectorAll('.tab-btn');
  tabButtons.forEach((btn) => {
    btn.addEventListener('click', (event) => {
      const target = event.currentTarget.dataset.tab;
      if (!target) return;
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
      event.currentTarget.classList.add('active');
      const panel = document.getElementById('tab-' + target);
      if (panel) panel.classList.add('active');
      if (target === 'letter') {
        typewriter(document.getElementById('letter-text'), LETTER_TEXT, 85);
      }
    });
  });

  // Initial focus
  pinInput.focus();
})();
