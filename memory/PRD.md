# Surprise Game untuk Pacar 💌

## Problem Statement
Game web interaktif romantis 3-screen dengan tema "Surprise untuk Pacar" (bahasa Mandarin casual, untuk pacar user dari China). Standalone HTML/CSS/JS agar bisa dishare via URL.

## Architecture
- 3 file statik di `/app/frontend/public/game/`:
  - `index.html` – 3 section (sec-pin, sec-game, sec-final)
  - `style.css` – CSS variables, palet #f7ebe8/#e54b4b/#fff, border-radius 20px
  - `game.js` – IIFE dengan `changeScreen(fromId, toId)` sebagai screen switcher terpusat
- Akses publik: `{FRONTEND_URL}/game/index.html`

## Implemented Features (Feb 2026)
- **Screen 1 (sec-pin)**: PIN DDMMYYYY = `18072026` (18 Juli 2026). Salah → shake + error merah lembut.
- **Screen 2 (sec-game)**: Canvas 800x600, player (WASD/Arrow), 4 tembok internal + border, musuh patroli 4-waypoint dengan interpolasi linear + angle, sofa (hold SPACE untuk hide), surat (wajib ambil dulu), balcony finish. HUD: 3 hearts + instruksi.
- **Screen 3 (sec-final)**: 
  - Counter jadian dari 2026-07-18 (merah)
  - Counter pork-free dari 2026-08-09 (hijau)
  - Tab switcher (letter + tips) dengan class `.active`
  - Letter typewriter effect (85ms/char)
  - Tips list `<ul><li>` dengan closing line
- Font: "PingFang SC", "Lantinghei SC", "Microsoft YaHei"
- Responsive centered flexbox, no scrollbar liar

## Content (Chinese Mandarin casual, panggilan "宝贝")
Letter dan 6 tips sesuai input user verbatim.

## Backlog
- P2: Background music toggle
- P2: Confetti animation saat masuk final screen
- P2: Mobile touch controls untuk gameplay
