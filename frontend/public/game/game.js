(function () {
  'use strict';

  // ================= SCREEN MANAGEMENT =================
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
  const CORRECT_PIN = '18072026';
  const pinInput = document.getElementById('pin-input');
  const pinBtn = document.getElementById('pin-submit');
  const pinError = document.getElementById('pin-error');
  const pinCard = document.getElementById('sec-pin');

  function submitPin() {
    const v = (pinInput.value || '').trim();
    if (v === CORRECT_PIN) {
      pinError.classList.add('hidden');
      // Route to rules screen first (not directly to game)
      changeScreen('sec-pin', 'sec-rules');
    } else {
      pinError.classList.remove('hidden');
      pinCard.classList.remove('shake');
      void pinCard.offsetWidth;
      pinCard.classList.add('shake');
    }
  }
  pinBtn.addEventListener('click', submitPin);
  pinInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') submitPin(); });
  pinInput.addEventListener('input', () => {
    pinInput.value = pinInput.value.replace(/\D/g, '').slice(0, 8);
  });

  // ================= SCREEN 1.5: RULES =================
  document.getElementById('rules-start').addEventListener('click', () => {
    changeScreen('sec-rules', 'sec-game');
  });

  // ================= SCREEN 2: GAME =================
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  const heartsEl = document.getElementById('hearts');
  const statusEl = document.getElementById('game-status');

  const W = 800, H = 600;

  // ---------- Floor plan: house with rooms ----------
  // Room dividers (with door gaps) + border walls
  const BORDER_WALLS = [
    { x: 0,   y: 0,   w: W,  h: 16 },
    { x: 0,   y: 584, w: W,  h: 16 },
    { x: 0,   y: 0,   w: 16, h: H  },
    { x: 784, y: 0,   w: 16, h: H  },
  ];

  // Middle horizontal wall (separates top/bottom) with 2 door gaps
  // door 1: x=120..190, door 2: x=560..630
  const H_MID = [
    { x: 16,  y: 296, w: 104, h: 12 },  // left segment
    { x: 190, y: 296, w: 370, h: 12 },  // middle segment
    { x: 630, y: 296, w: 154, h: 12 },  // right segment
  ];

  // Vertical wall separating bedroom(top-left) and living room(top-right)
  // door gap: y=200..260
  const V_TOP = [
    { x: 300, y: 16,  w: 12, h: 184 },
    { x: 300, y: 260, w: 12, h: 36 },
  ];

  // Vertical wall separating kitchen(bottom-left) and bathroom(bottom-mid)
  // door gap: y=440..500
  const V_BOT_1 = [
    { x: 260, y: 308, w: 12, h: 132 },
    { x: 260, y: 500, w: 12, h: 84 },
  ];

  // Vertical wall separating bathroom and study(bottom-right)
  // door gap: y=340..400
  const V_BOT_2 = [
    { x: 520, y: 308, w: 12, h: 32 },
    { x: 520, y: 400, w: 12, h: 184 },
  ];

  const DIVIDERS = [].concat(H_MID, V_TOP, V_BOT_1, V_BOT_2);

  // ---------- Furniture (blocks movement) ----------
  // Each item: rect + label + color
  const FURNITURE = [
    // Bedroom (top-left)
    { x: 36,  y: 40,  w: 130, h: 78,  color: '#e8c9b8', label: '床 🛏️',   textColor: '#7a5a48' },
    { x: 200, y: 40,  w: 50,  h: 60,  color: '#c9a888', label: '衣柜',      textColor: '#5a4028' },
    // Living room (top-right)
    { x: 320, y: 40,  w: 42,  h: 96,  color: '#4a4a4a', label: '📺',       textColor: '#ffffff' },
    { x: 640, y: 150, w: 100, h: 46,  color: '#d4b8a0', label: '茶几',      textColor: '#5a4028' },
    // Kitchen (bottom-left)
    { x: 28,  y: 320, w: 84,  h: 34,  color: '#d0d0d0', label: '厨台 🍳',   textColor: '#3d3d3d' },
    { x: 28,  y: 320, w: 44,  h: 220, color: '#d0d0d0', label: '',         textColor: '#3d3d3d' },
    { x: 100, y: 490, w: 130, h: 46,  color: '#b8946e', label: '餐桌 🍽️',  textColor: '#3d2818' },
    // Bathroom (bottom-middle)
    { x: 288, y: 320, w: 62,  h: 60,  color: '#eaf3f8', label: '🚽',       textColor: '#3d3d3d' },
    { x: 288, y: 440, w: 108, h: 88,  color: '#cde5f0', label: '🛁',       textColor: '#3d3d3d' },
    // Study (bottom-right)
    { x: 730, y: 320, w: 40,  h: 220, color: '#a67c52', label: '📚',       textColor: '#ffffff' },
    { x: 560, y: 470, w: 140, h: 54,  color: '#c9a888', label: '书桌',      textColor: '#5a4028' },
  ];

  const WALLS = BORDER_WALLS.concat(DIVIDERS, FURNITURE);

  // ---------- Hiding spots (do NOT block movement) ----------
  const HIDE_SPOTS = [
    { x: 400, y: 46,  w: 180, h: 62, kind: 'sofa',  label: '🛋️ 沙发' },
    { x: 258, y: 156, w: 42,  h: 42, kind: 'plant', label: '🪴' },
    { x: 604, y: 220, w: 42,  h: 42, kind: 'plant', label: '🪴' },
    { x: 40,  y: 528, w: 42,  h: 42, kind: 'plant', label: '🪴' },
    { x: 725, y: 218, w: 42,  h: 42, kind: 'plant', label: '🪴' },
  ];

  // ---------- Key items ----------
  const LETTER  = { x: 150, y: 400, w: 32, h: 32 }; // hidden in bathroom
  const BALCONY = { x: 685, y: 24,  w: 90, h: 60 }; // top-right corner of living room

  // ---------- Enemies ----------
  // Mama patrols the living room, avoiding the door area so player can enter safely
  const MAMA_PATH = [
    { x: 500, y: 220 },
    { x: 720, y: 220 },
    { x: 720, y: 270 },
    { x: 500, y: 270 },
  ];
  // Dog patrols the bathroom middle area only, keeping kitchen door safe
  const DOG_PATH = [
    { x: 340, y: 470 },
    { x: 480, y: 470 },
    { x: 480, y: 380 },
    { x: 340, y: 380 },
  ];

  const ENEMIES_DEF = [
    { path: MAMA_PATH, speed: 1.4, radius: 55, size: 28, glyph: '👩', color: '#8b3a3a' },
    { path: DOG_PATH,  speed: 1.6, radius: 50, size: 26, glyph: '🐕', color: '#8b6b3a' },
  ];

  // ---------- Input ----------
  const keys = Object.create(null);
  document.addEventListener('keydown', (e) => {
    keys[e.key.toLowerCase()] = true;
    const gameActive = !document.getElementById('sec-game').classList.contains('hidden');
    if (gameActive && [' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(e.key.toLowerCase())) {
      e.preventDefault();
    }
  });
  document.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });

  // ---------- Utils ----------
  function rectOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }
  function collidesWall(rect) {
    for (let i = 0; i < WALLS.length; i++) {
      if (rectOverlap(rect, WALLS[i])) return true;
    }
    return false;
  }
  function tryMove(p, dx, dy) {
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

  // ---------- State ----------
  let gameState = null;
  let rafId = 0;
  let confetti = [];

  function initGame() {
    if (rafId) cancelAnimationFrame(rafId);
    confetti = [];
    gameState = {
      player: { x: 40, y: 200, w: 22, h: 22, speed: 2.7 }, // start in bedroom (below bed)
      hearts: 3,
      hasLetter: false,
      hiding: false,
      hidingLabel: '',
      enemies: ENEMIES_DEF.map((e) => ({
        def: e,
        seg: 0,
        t: 0,
        x: e.path[0].x - e.size / 2,
        y: e.path[0].y - e.size / 2,
        angle: 0,
      })),
      running: true,
      won: false,
      wonAt: 0,
      invincible: 0,
    };
    heartsEl.textContent = '❤️'.repeat(3);
    statusEl.textContent = '在卧室里~ 出门去找信 💌';
    rafId = requestAnimationFrame(gameLoop);
  }

  function loseHeart() {
    if (gameState.invincible > 0) return;
    gameState.hearts -= 1;
    heartsEl.textContent = '❤️'.repeat(Math.max(0, gameState.hearts)) +
                           '🤍'.repeat(Math.max(0, 3 - gameState.hearts));
    gameState.invincible = 90;
    gameState.player.x = 40;
    gameState.player.y = 200;

    if (gameState.hearts <= 0) {
      gameState.running = false;
      statusEl.textContent = '呜呜被发现啦... 3 秒后重新开始';
      setTimeout(() => initGame(), 3000);
    } else {
      statusEl.textContent = `被看到了！还剩 ${gameState.hearts} 次机会呀`;
      setTimeout(() => {
        if (gameState && gameState.running && !gameState.won) statusEl.textContent = '';
      }, 1600);
    }
  }

  function updateEnemies() {
    for (const en of gameState.enemies) {
      const path = en.def.path;
      const a = path[en.seg];
      const b = path[(en.seg + 1) % path.length];
      const segLen = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      en.t += en.def.speed / segLen;
      if (en.t >= 1) {
        en.t = 0;
        en.seg = (en.seg + 1) % path.length;
      }
      const cx = a.x + (b.x - a.x) * en.t;
      const cy = a.y + (b.y - a.y) * en.t;
      en.x = cx - en.def.size / 2;
      en.y = cy - en.def.size / 2;
      en.angle = Math.atan2(b.y - a.y, b.x - a.x);
    }
  }

  function currentHideSpot(p) {
    const pr = { x: p.x, y: p.y, w: p.w, h: p.h };
    for (const s of HIDE_SPOTS) {
      if (rectOverlap(pr, s)) return s;
    }
    return null;
  }

  function checkCollisions() {
    const p = gameState.player;
    const pr = { x: p.x, y: p.y, w: p.w, h: p.h };

    if (!gameState.hasLetter && rectOverlap(pr, LETTER)) {
      gameState.hasLetter = true;
      statusEl.textContent = '💌 拿到信啦！快去右上角的阳台 🌸';
      setTimeout(() => {
        if (gameState && gameState.running && !gameState.won) statusEl.textContent = '';
      }, 1800);
    }

    if (rectOverlap(pr, BALCONY)) {
      if (gameState.hasLetter) {
        if (!gameState.won) {
          gameState.won = true;
          gameState.wonAt = Date.now();
          statusEl.textContent = '🌸 成功啦！马上给你惊喜~';
          spawnConfetti();
          setTimeout(() => changeScreen('sec-game', 'sec-final'), 2200);
        }
      } else {
        statusEl.textContent = '还没拿到信 💌 呀，不能上阳台哦！';
      }
    }

    if (!gameState.hiding && gameState.invincible <= 0) {
      const pxc = p.x + p.w / 2, pyc = p.y + p.h / 2;
      for (const en of gameState.enemies) {
        const exc = en.x + en.def.size / 2, eyc = en.y + en.def.size / 2;
        if (Math.hypot(pxc - exc, pyc - eyc) < en.def.radius) {
          loseHeart();
          break;
        }
      }
    }
  }

  // ---------- Confetti (hearts + petals burst) ----------
  const CONFETTI_ICONS = ['❤️', '💖', '💗', '💕', '🌸', '🌺', '🌷', '🌹'];
  function spawnConfetti() {
    confetti = [];
    for (let i = 0; i < 90; i++) {
      confetti.push({
        x: Math.random() * W,
        y: -30 - Math.random() * 200,
        vx: (Math.random() - 0.5) * 2.2,
        vy: 1.2 + Math.random() * 2.6,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.12,
        emoji: CONFETTI_ICONS[Math.floor(Math.random() * CONFETTI_ICONS.length)],
        size: 18 + Math.random() * 14,
        sway: Math.random() * Math.PI * 2,
      });
    }
    // additional burst from balcony
    const bx = BALCONY.x + BALCONY.w / 2;
    const by = BALCONY.y + BALCONY.h / 2;
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 2 + Math.random() * 4;
      confetti.push({
        x: bx, y: by,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 1,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.2,
        emoji: CONFETTI_ICONS[Math.floor(Math.random() * CONFETTI_ICONS.length)],
        size: 20 + Math.random() * 14,
        sway: 0,
        burst: true,
      });
    }
  }
  function updateConfetti() {
    for (const c of confetti) {
      c.sway += 0.05;
      c.x += c.vx + (c.burst ? 0 : Math.sin(c.sway) * 0.5);
      c.y += c.vy;
      c.rot += c.vrot;
      if (c.burst) {
        c.vy += 0.08; // gravity
        c.vx *= 0.985;
      }
    }
    confetti = confetti.filter((c) => c.y < H + 40 && c.x > -40 && c.x < W + 40);
  }
  function drawConfetti() {
    for (const c of confetti) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.font = c.size + 'px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(c.emoji, 0, 0);
      ctx.restore();
    }
  }

  // ---------- Rendering ----------
  function drawRoomLabel(x, y, txt) {
    ctx.save();
    ctx.fillStyle = 'rgba(139, 58, 58, 0.28)';
    ctx.font = 'bold 14px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(txt, x, y);
    ctx.restore();
  }

  function render() {
    // Floor background per room (subtle tints to visualize rooms)
    ctx.fillStyle = '#fdf3f0';
    ctx.fillRect(0, 0, W, H);

    // Room floor tints
    ctx.fillStyle = 'rgba(232, 201, 184, 0.18)'; // bedroom
    ctx.fillRect(16, 16, 284, 280);
    ctx.fillStyle = 'rgba(248, 164, 164, 0.10)'; // living room
    ctx.fillRect(312, 16, 472, 280);
    ctx.fillStyle = 'rgba(230, 220, 180, 0.20)'; // kitchen
    ctx.fillRect(16, 308, 244, 276);
    ctx.fillStyle = 'rgba(180, 210, 230, 0.25)'; // bathroom
    ctx.fillRect(272, 308, 248, 276);
    ctx.fillStyle = 'rgba(220, 200, 175, 0.20)'; // study
    ctx.fillRect(532, 308, 252, 276);

    // Room labels
    drawRoomLabel(30,  26, '卧室');
    drawRoomLabel(326, 26, '客厅');
    drawRoomLabel(30,  318, '厨房');
    drawRoomLabel(286, 318, '卫生间');
    drawRoomLabel(546, 318, '书房');

    // Subtle tiled floor
    ctx.strokeStyle = 'rgba(229, 75, 75, 0.05)';
    ctx.lineWidth = 1;
    for (let x = 40; x < W; x += 40) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 40; y < H; y += 40) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }

    // Balcony (finish)
    ctx.fillStyle = '#c9e4d0';
    drawRoundRect(BALCONY.x, BALCONY.y, BALCONY.w, BALCONY.h, 10);
    ctx.fill();
    ctx.strokeStyle = '#7fb08e';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#3d6b4d';
    ctx.font = '600 13px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🌸 阳台', BALCONY.x + BALCONY.w / 2, BALCONY.y + BALCONY.h / 2);

    // Hiding spots (drawn beneath player)
    for (const s of HIDE_SPOTS) {
      if (s.kind === 'sofa') {
        ctx.fillStyle = '#e3b8a3';
        drawRoundRect(s.x, s.y, s.w, s.h, 14);
        ctx.fill();
        ctx.strokeStyle = '#b98a72';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#7a5a48';
        ctx.font = '13px "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.fillText('🛋️ 沙发', s.x + s.w / 2, s.y + s.h / 2 - 6);
        ctx.font = '10px "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.fillText('按 SPACE 藏', s.x + s.w / 2, s.y + s.h / 2 + 10);
      } else {
        // plant pot
        ctx.fillStyle = '#c88a5a';
        drawRoundRect(s.x + 6, s.y + s.h * 0.55, s.w - 12, s.h * 0.42, 4);
        ctx.fill();
        ctx.fillStyle = '#6ba86b';
        ctx.beginPath();
        ctx.arc(s.x + s.w / 2, s.y + s.h * 0.35, s.w * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = '16px sans-serif';
        ctx.fillText('🪴', s.x + s.w / 2, s.y + s.h / 2 + 2);
      }
    }

    // Letter
    if (!gameState.hasLetter) {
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
    }

    // Furniture (drawn as blocks with labels)
    for (const f of FURNITURE) {
      ctx.fillStyle = f.color;
      drawRoundRect(f.x, f.y, f.w, f.h, 6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.08)';
      ctx.lineWidth = 1;
      ctx.stroke();
      if (f.label) {
        ctx.fillStyle = f.textColor;
        ctx.font = '600 12px "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(f.label, f.x + f.w / 2, f.y + f.h / 2);
      }
    }

    // Dividers (walls - red)
    ctx.fillStyle = '#e54b4b';
    for (const w of DIVIDERS) {
      drawRoundRect(w.x, w.y, w.w, w.h, 4);
      ctx.fill();
    }
    // Border (softer)
    ctx.fillStyle = '#f0c9c5';
    for (const w of BORDER_WALLS) {
      ctx.fillRect(w.x, w.y, w.w, w.h);
    }

    // Enemy detection circles + enemies
    if (!gameState.hiding) {
      for (const en of gameState.enemies) {
        const cx = en.x + en.def.size / 2;
        const cy = en.y + en.def.size / 2;
        const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, en.def.radius);
        grad.addColorStop(0, 'rgba(229, 75, 75, 0.18)');
        grad.addColorStop(1, 'rgba(229, 75, 75, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, en.def.radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (const en of gameState.enemies) {
      const cx = en.x + en.def.size / 2;
      const cy = en.y + en.def.size / 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(en.angle);
      ctx.fillStyle = en.def.color;
      drawRoundRect(-en.def.size / 2, -en.def.size / 2, en.def.size, en.def.size, 8);
      ctx.fill();
      ctx.restore();
      ctx.font = '20px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(en.def.glyph, cx, cy + 1);
    }

    // Player
    const p = gameState.player;
    ctx.save();
    if (gameState.hiding) {
      ctx.globalAlpha = 0.28;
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

    // HUD in canvas
    if (gameState.hasLetter) {
      ctx.font = '20px sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      ctx.fillText('💌', W - 22, 22);
    }

    // Confetti (on top)
    if (confetti.length > 0) {
      updateConfetti();
      drawConfetti();
    }

    // Big "SUCCESS" overlay while confetti plays
    if (gameState.won) {
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#e54b4b';
      ctx.font = 'bold 48px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('宝贝成功啦 🌸', W / 2, H / 2 - 20);
      ctx.font = '20px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#8b3a3a';
      ctx.fillText('给你的小惊喜马上来~', W / 2, H / 2 + 30);
      ctx.restore();
    }
  }

  function gameLoop() {
    if (!gameState) return;

    // Keep drawing confetti even after win
    if (!gameState.running) {
      render();
      if (gameState.won && confetti.length > 0) {
        rafId = requestAnimationFrame(gameLoop);
      }
      return;
    }

    const p = gameState.player;
    const spot = currentHideSpot(p);
    gameState.hiding = !!(spot && keys[' ']);
    gameState.hidingLabel = gameState.hiding ? spot.label : '';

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

    updateEnemies();
    checkCollisions();
    render();

    // stop running when won but keep loop for confetti
    if (gameState.won) {
      gameState.running = false;
    }

    rafId = requestAnimationFrame(gameLoop);
  }

  // ================= SCREEN 3: COUNTER + LETTER =================
  const ANNIVERSARY = new Date(2026, 6, 18);
  const PORK_FREE   = new Date(2026, 7, 9);

  const LETTER_TEXT =
`宝贝哈喽呀~ ૮₍˶ •. • ⑅₎ა
没想到我们已经一起走了这么远的路。宝贝，谢谢你主动开始不吃猪肉，说实话我真的超级惊讶，明明我都没有要求过，你真的太厉害啦！
还有呀，谢谢你从来不勉强我、不给我压力，对不起哦，平时我总是对你提各种要求。其实直到现在我还是觉得好不真实，真不敢相信我们真的在一起了。谢谢你当初超级勇猛地主动出击，不仅能陪我打几个小时的电话和聊天，更疯狂的是在通话里几个小时就直接表白把我追到手了！哪怕当时你只是随口开玩笑乱说的一通，我也超级超级感谢你呀，嘻嘻~
不过一定要注意身体，千万别太拼、太累了哦。工作虽然重要，但你的健康和休息才是第一位的。
我在等你哦，宝贝，加油！❤️

爱你哟~`;

  const TIPS = [
    '[✎ᝰ] 记得多拍点照片给我看，不管是吃的还是风景，我想随时参与你的生活 📸',
    '[✎ᝰ] 虽然咱们有一点点时差，但我对你的爱可是 24 小时不打烊的哦 ⏰',
    '[✎ᝰ] 好好照顾自己哦，千万别生病啦 🥺',
    '[✎ᝰ] 别想再去酒吧当男模了啊，不然直接咔嚓切了你的大鸟 ✂️🐤',
    '[✎ᝰ] 乖乖努力工作！等我们见面的时候，一定要把你欠我的拥抱全都补回来 🫂',
    '[✎ᝰ] 别忘了爱我哦，你这个又漂亮又可爱的小女友，嘻嘻 💖',
    '[✎ᝰ] 别总对自己没信心呀，你在我心里真的超级无敌厉害的，别瞎想哦 ✨',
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
    if (typewriterHandle) { clearInterval(typewriterHandle); typewriterHandle = null; }
    el.textContent = '';
    let i = 0;
    typewriterHandle = setInterval(() => {
      if (i >= text.length) { clearInterval(typewriterHandle); typewriterHandle = null; return; }
      el.textContent += text.charAt(i);
      i += 1;
    }, delay);
  }

  function initFinal() {
    const now = new Date();
    const loveDays = Math.max(0, daysBetween(ANNIVERSARY, now));
    const porkDays = Math.max(0, daysBetween(PORK_FREE, now));

    // Show counters immediately (no animation)
    setCount('days-love-top', loveDays);
    setCount('days-love-bottom', loveDays);
    setCount('days-pork-top', porkDays);
    setCount('days-pork-bottom', porkDays);

    // Falling hearts (aesthetic background)
    spawnFallingHearts();

    // Reset wizard to first step
    document.querySelectorAll('.final-step').forEach((el) => el.classList.remove('active'));
    const first = document.getElementById('final-counter');
    if (first) first.classList.add('active');

    // Reset tips step (populated on-demand via tap-to-reveal)
    resetTipsStep();

    // Show letter immediately (no typewriter)
    document.getElementById('letter-text').textContent = LETTER_TEXT;
  }

  let tipsRevealed = 0;

  function resetTipsStep() {
    tipsRevealed = 0;
    const ul = document.getElementById('tips-list');
    if (ul) ul.innerHTML = '';
    const hint = document.getElementById('tips-hint');
    if (hint) {
      hint.classList.remove('hidden');
      hint.textContent = '👆 点一下这里，慢慢看小贴士~';
    }
  }

  function revealNextTip() {
    const ul = document.getElementById('tips-list');
    const hint = document.getElementById('tips-hint');
    if (!ul) return;

    if (tipsRevealed < TIPS.length) {
      const li = document.createElement('li');
      li.textContent = TIPS[tipsRevealed];
      li.classList.add('tip-appear');
      ul.appendChild(li);
      tipsRevealed += 1;
      if (hint) {
        if (tipsRevealed < TIPS.length) {
          hint.textContent = `👆 再点一下 (${tipsRevealed}/${TIPS.length})`;
        } else {
          hint.textContent = '👆 最后一句话~';
        }
      }
    } else if (tipsRevealed === TIPS.length) {
      // Append closing line
      const spacer = document.createElement('li');
      spacer.className = 'blank';
      ul.appendChild(spacer);
      const closing = document.createElement('li');
      closing.className = 'closing tip-appear';
      closing.textContent = TIPS_CLOSING;
      ul.appendChild(closing);
      tipsRevealed += 1;
      if (hint) hint.classList.add('hidden');
    }
  }

  function setCount(elId, value) {
    const el = document.getElementById(elId);
    if (el) el.textContent = String(value);
  }

  const FH_ICONS = ['❤️', '💗', '💖', '💕', '🌸', '🌷'];
  function spawnFallingHearts() {
    const container = document.getElementById('falling-hearts');
    if (!container || container.childElementCount > 0) return; // spawn only once
    const total = 22;
    for (let i = 0; i < total; i++) {
      const span = document.createElement('span');
      span.className = 'fh';
      span.textContent = FH_ICONS[Math.floor(Math.random() * FH_ICONS.length)];
      span.style.left = (Math.random() * 100) + '%';
      span.style.fontSize = (14 + Math.random() * 14) + 'px';
      span.style.animationDuration = (7 + Math.random() * 6) + 's';
      span.style.animationDelay = (Math.random() * 8) + 's';
      span.style.opacity = (0.55 + Math.random() * 0.35).toFixed(2);
      container.appendChild(span);
    }
  }

  // Step wizard navigation
  document.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-next]');
    if (!btn) return;
    const targetId = btn.dataset.next;
    if (!targetId) return;
    document.querySelectorAll('.final-step').forEach((s) => s.classList.remove('active'));
    const target = document.getElementById(targetId);
    if (target) target.classList.add('active');
    if (targetId === 'final-tips') resetTipsStep();
  });

  // Tap-to-reveal on tips step (ignore clicks on nav buttons)
  const tipsStepEl = document.getElementById('final-tips');
  if (tipsStepEl) {
    tipsStepEl.addEventListener('click', (event) => {
      if (event.target.closest('[data-next]')) return;
      revealNextTip();
    });
  }

  pinInput.focus();
})();
