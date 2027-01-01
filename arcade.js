/* Nexus Arcade — 14 instant games in plain local JavaScript. No network, no iframes. */
(function () {
  "use strict";
  const PREFIX = "nexus.arcade.";
  const games = [];
  let active = null;

  function accentVar(name, fallback) { try { return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback; } catch (e) { return fallback; } }
  function accentColor() { return accentVar("--acc-400", accentColor()); }
  function readBest(id) { try { return Number(localStorage.getItem(PREFIX + id) || 0) || 0; } catch (e) { return 0; } }
  function writeBest(id, value) { try { localStorage.setItem(PREFIX + id, String(value)); } catch (e) {} }
  function el(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function canvasGame(board, w, h) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h; c.className = "arcade-canvas";
    board.appendChild(c);
    return c;
  }
  function swipeTarget(target, onSwipe) {
    let sx = 0, sy = 0;
    target.addEventListener("touchstart", (e) => { const t = e.touches ? e.touches[0] : e; sx = t.clientX; sy = t.clientY; }, { passive: true });
    target.addEventListener("touchend", (e) => {
      const t = e.changedTouches ? e.changedTouches[0] : e;
      const dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.abs(dx) < 22 && Math.abs(dy) < 22) return;
      onSwipe(Math.abs(dx) > Math.abs(dy) ? { x: dx > 0 ? 1 : -1, y: 0 } : { x: 0, y: dy > 0 ? 1 : -1 });
    });
  }

  /* 2048 */
  games.push({
    id: "2048", title: "2048",
    create(board, api) {
      const grid = el("div", "a-grid a-2048");
      const cells = [];
      let tiles = new Array(16).fill(0), score = 0, done = false;
      for (let i = 0; i < 16; i++) { const c = el("div", "a-cell"); grid.appendChild(c); cells.push(c); }
      board.appendChild(grid);
      const draw = () => tiles.forEach((v, i) => { cells[i].textContent = v ? String(v) : ""; cells[i].dataset.v = v ? String(Math.min(v, 4096)) : ""; });
      const addTile = () => { const empty = tiles.map((v, i) => (v ? -1 : i)).filter(i => i >= 0); if (!empty.length) return; tiles[empty[Math.floor(Math.random() * empty.length)]] = Math.random() < 0.9 ? 2 : 4; };
      const slide = (line) => { const nums = line.filter(v => v), out = []; for (let i = 0; i < nums.length; i++) { if (nums[i] === nums[i + 1]) { out.push(nums[i] * 2); score += nums[i] * 2; i++; } else out.push(nums[i]); } while (out.length < 4) out.push(0); return out; };
      const canMove = () => { if (tiles.includes(0)) return true; for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { const v = tiles[r * 4 + c]; if (c < 3 && v === tiles[r * 4 + c + 1]) return true; if (r < 3 && v === tiles[(r + 1) * 4 + c]) return true; } return false; };
      const move = (dir) => {
        if (done) return; let moved = false;
        for (let k = 0; k < 4; k++) {
          const idx = [];
          for (let j = 0; j < 4; j++) {
            if (dir === "left") idx.push(k * 4 + j);
            else if (dir === "right") idx.push(k * 4 + (3 - j));
            else if (dir === "up") idx.push(j * 4 + k);
            else idx.push((3 - j) * 4 + k);
          }
          const before = idx.map(i => tiles[i]), after = slide(before);
          idx.forEach((i, p) => { tiles[i] = after[p]; });
          if (after.some((v, p) => v !== before[p])) moved = true;
        }
        if (!moved) return;
        addTile(); draw(); api.score(score);
        if (!canMove()) { done = true; api.end("No moves left — score " + score); }
      };
      addTile(); addTile(); draw();
      swipeTarget(grid, (d) => move(d.x < 0 ? "left" : d.x > 0 ? "right" : d.y < 0 ? "up" : "down"));
      return {
        key(e) {
          const k = e.key.toLowerCase();
          const map = { arrowleft: "left", a: "left", arrowright: "right", d: "right", arrowup: "up", w: "up", arrowdown: "down", s: "down" };
          if (!map[k]) return false;
          move(map[k]); return true;
        },
        destroy() {}
      };
    }
  });

  /* Snake */
  games.push({
    id: "snake", title: "Snake",
    create(board, api) {
      const N = 15, S = 20, c = canvasGame(board, N * S, N * S), g = c.getContext("2d");
      let snake = [{ x: 7, y: 7 }], dir = { x: 1, y: 0 }, nextDir = dir, food = null, score = 0, timer = null, over = false;
      const stopTimer = () => { if (timer) { clearInterval(timer); timer = null; } };
      const placeFood = () => { let p; do { p = { x: Math.floor(Math.random() * N), y: Math.floor(Math.random() * N) }; } while (snake.some(s => s.x === p.x && s.y === p.y)); food = p; };
      const draw = () => {
        g.fillStyle = "#0f172a"; g.fillRect(0, 0, c.width, c.height);
        g.fillStyle = accentColor(); g.fillRect(food.x * S + 3, food.y * S + 3, S - 6, S - 6);
        g.fillStyle = "#34d399";
        snake.forEach((s, i) => { g.globalAlpha = i === 0 ? 1 : 0.72; g.fillRect(s.x * S + 2, s.y * S + 2, S - 4, S - 4); });
        g.globalAlpha = 1;
      };
      const step = () => {
        if (over) return;
        dir = nextDir;
        const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
        if (head.x < 0 || head.y < 0 || head.x >= N || head.y >= N || snake.some(s => s.x === head.x && s.y === head.y)) { over = true; stopTimer(); api.end("Game over — score " + score); return; }
        snake.unshift(head);
        if (food && head.x === food.x && head.y === food.y) { score += 1; api.score(score); placeFood(); } else snake.pop();
        draw();
      };
      const startTimer = () => { stopTimer(); if (!over) timer = setInterval(step, 130); };
      const turn = (d) => { if (d.x === -dir.x && d.y === -dir.y) return; nextDir = d; };
      placeFood(); draw(); startTimer();
      swipeTarget(c, turn);
      return {
        key(e) {
          const k = e.key.toLowerCase();
          const map = { arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0], arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1] };
          if (!map[k]) return false;
          turn({ x: map[k][0], y: map[k][1] }); return true;
        },
        pause() { stopTimer(); },
        resume() { startTimer(); },
        destroy() { stopTimer(); }
      };
    }
  });

  /* Breakout */
  games.push({
    id: "breakout", title: "Breakout",
    create(board, api) {
      const W = 320, H = 400, c = canvasGame(board, W, H), g = c.getContext("2d");
      const cols = 8, rows = 5, bw = 36, bh = 14, padW = 70, padH = 10;
      let paddleX = (W - padW) / 2, ballX = W / 2, ballY = H - 60, vx = 2.2, vy = -2.4, score = 0, over = false, raf = 0, running = true;
      const bricks = [];
      for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) bricks.push({ x: 6 + k * 38, y: 30 + r * 20, alive: true });
      const draw = () => {
        g.fillStyle = "#0f172a"; g.fillRect(0, 0, W, H);
        g.fillStyle = accentColor(); bricks.forEach(b => { if (b.alive) g.fillRect(b.x, b.y, bw, bh); });
        g.fillStyle = "#e5e7eb"; g.fillRect(paddleX, H - 20, padW, padH);
        g.beginPath(); g.arc(ballX, ballY, 5, 0, Math.PI * 2); g.fill();
      };
      const loop = () => {
        raf = requestAnimationFrame(loop);
        if (!running || over) { draw(); return; }
        ballX += vx; ballY += vy;
        if (ballX < 5 || ballX > W - 5) vx = -vx;
        if (ballY < 5) vy = -vy;
        if (ballY > H - 26 && ballY < H - 16 && ballX > paddleX - 6 && ballX < paddleX + padW + 6) vy = -Math.abs(vy);
        if (ballY > H) { over = true; api.end("Game over — score " + score); }
        for (const b of bricks) {
          if (!b.alive) continue;
          if (ballX > b.x && ballX < b.x + bw && ballY > b.y && ballY < b.y + bh) {
            b.alive = false; vy = -vy; score += 10; api.score(score);
            if (!bricks.some(x => x.alive)) { over = true; api.end("You cleared every brick!"); }
            break;
          }
        }
        draw();
      };
      const movePaddle = (clientX) => { const r = c.getBoundingClientRect(); const x = (clientX - r.left) * (W / r.width); paddleX = Math.max(0, Math.min(W - padW, x - padW / 2)); };
      const onMove = (e) => { const t = e.touches ? e.touches[0] : e; if (t) movePaddle(t.clientX); };
      c.addEventListener("pointermove", onMove);
      c.addEventListener("touchmove", onMove, { passive: true });
      loop();
      return {
        key(e) {
          const k = e.key.toLowerCase();
          if (k === "arrowleft" || k === "a") { paddleX = Math.max(0, paddleX - 18); return true; }
          if (k === "arrowright" || k === "d") { paddleX = Math.min(W - padW, paddleX + 18); return true; }
          return false;
        },
        pause() { running = false; },
        resume() { running = true; },
        destroy() { running = false; cancelAnimationFrame(raf); }
      };
    }
  });

  /* Flappy Jet */
  games.push({
    id: "flappy", title: "Flappy Jet",
    create(board, api) {
      const W = 320, H = 420, c = canvasGame(board, W, H), g = c.getContext("2d");
      const gap = 120, pipeW = 42;
      let y = H / 2, vy = 0, px = W, gapY = 150, score = 0, over = false, raf = 0, running = true;
      const resetPipes = () => { px = W; gapY = 60 + Math.random() * (H - gap - 140); };
      const draw = () => {
        g.fillStyle = "#0f172a"; g.fillRect(0, 0, W, H);
        g.fillStyle = "#34d399"; g.fillRect(px, 0, pipeW, gapY); g.fillRect(px, gapY + gap, pipeW, H - gapY - gap);
        g.fillStyle = accentColor(); g.beginPath(); g.arc(70, y, 10, 0, Math.PI * 2); g.fill();
      };
      const flap = () => { if (over) return; vy = -5.6; };
      const loop = () => {
        raf = requestAnimationFrame(loop);
        if (!running || over) { draw(); return; }
        vy += 0.32; y += vy; px -= 2.2;
        if (px < -pipeW) { resetPipes(); score += 1; api.score(score); }
        if (y < 0 || y > H || (px < 80 && px + pipeW > 60 && (y - 10 < gapY || y + 10 > gapY + gap))) { over = true; api.end("Game over — score " + score); }
        draw();
      };
      c.addEventListener("pointerdown", flap);
      c.addEventListener("touchstart", flap, { passive: true });
      loop();
      return {
        key(e) { if (e.key === " " || e.key === "ArrowUp" || e.key === "Enter") { flap(); return true; } return false; },
        pause() { running = false; },
        resume() { running = true; },
        destroy() { running = false; cancelAnimationFrame(raf); }
      };
    }
  });

  /* Memory Match */
  games.push({
    id: "memory", title: "Memory Match",
    create(board, api) {
      const faces = ["🍕", "🚀", "🐙", "🎧", "🌵", "⚡", "🎲", "🍩"];
      const deck = faces.concat(faces).sort(() => Math.random() - 0.5);
      const grid = el("div", "a-grid a-memory"); board.appendChild(grid);
      let first = null, lock = false, score = 0, moves = 0;
      const cards = deck.map((face) => {
        const b = el("button", "a-card"); b.setAttribute("aria-label", "Card");
        const card = { b, face, open: false, done: false };
        b.addEventListener("click", () => flip(card)); grid.appendChild(b); return card;
      });
      function flip(card) {
        if (lock || card.open || card.done) return;
        card.open = true; card.b.textContent = card.face;
        if (first && first !== card) {
          moves += 1;
          if (first.face === card.face) {
            first.done = true; card.done = true; score += 10; api.score(score); first = null;
            if (cards.every(c => c.done)) api.end("All pairs found in " + moves + " moves!");
          } else {
            lock = true; const a = first; first = null;
            setTimeout(() => { if (a.open && !a.done) { a.open = false; a.b.textContent = ""; } if (card.open && !card.done) { card.open = false; card.b.textContent = ""; } lock = false; }, 700);
          }
        } else if (!first) first = card;
      }
      return { destroy() {} };
    }
  });

  /* Tic-Tac-Toe */
  games.push({
    id: "tictactoe", title: "Tic-Tac-Toe",
    create(board, api, opts) {
      const mp = opts && opts.room ? opts.room : null;
      let vsAI = true, turn = "X", state = new Array(9).fill(""), done = false, score = 0;
      let roomSnap = mp && mp.initial ? mp.initial : null, sending = false;
      const lines = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
      const wrap = el("div", "arcade-stack"), mode = el("button", "btn btn-sm", "Two players"), grid = el("div", "a-grid a-three");
      if (mp) mode.hidden = true;
      wrap.appendChild(mode); wrap.appendChild(grid); board.appendChild(wrap);
      const cells = [];
      const winner = (s) => { for (const l of lines) if (s[l[0]] && s[l[0]] === s[l[1]] && s[l[0]] === s[l[2]]) return s[l[0]]; return s.every(v => v) ? "draw" : ""; };
      const render = () => state.forEach((v, i) => { cells[i].textContent = v; });
      const reset = () => { state = new Array(9).fill(""); turn = "X"; done = false; render(); };
      function applyRoom(room) {
        if (!room) return;
        roomSnap = room;
        state = Array.isArray(room.board) ? room.board.slice(0, 9).map(v => v || "") : new Array(9).fill("");
        done = room.status !== "playing";
        turn = room.turnSeat === 1 ? "O" : "X";
        render();
      }
      function playRemote(i) {
        if (!roomSnap || !mp || sending) return;
        if (roomSnap.status !== "playing" || roomSnap.seat !== roomSnap.turnSeat || state[i]) return;
        sending = true;
        Promise.resolve(mp.send(i)).finally(() => { sending = false; });
      }
      function play(i) {
        if (done || state[i]) return;
        state[i] = turn; render();
        const w = winner(state);
        if (w) { done = true; if (w === "X") { score += 10; api.score(score); api.end("X wins!"); } else if (w === "O") api.end("O wins!"); else api.end("Draw!"); return; }
        turn = turn === "X" ? "O" : "X";
        if (vsAI && turn === "O") setTimeout(() => { if (!done && turn === "O") aiMove(); }, 260);
      }
      function aiMove() {
        const empty = state.map((v, i) => (v ? -1 : i)).filter(i => i >= 0);
        for (const i of empty) { const copy = state.slice(); copy[i] = "O"; if (winner(copy) === "O") { play(i); return; } }
        for (const i of empty) { const copy = state.slice(); copy[i] = "X"; if (winner(copy) === "X") { play(i); return; } }
        if (empty.includes(4)) { play(4); return; }
        const corners = empty.filter(i => [0, 2, 6, 8].includes(i));
        const pick = corners.length ? corners[Math.floor(Math.random() * corners.length)] : empty[Math.floor(Math.random() * empty.length)];
        if (pick != null) play(pick);
      }
      for (let i = 0; i < 9; i++) {
        const b = el("button", "a-card");
        b.addEventListener("click", () => { if (mp) playRemote(i); else play(i); });
        grid.appendChild(b); cells.push(b);
      }
      mode.addEventListener("click", () => { vsAI = !vsAI; mode.textContent = vsAI ? "Two players" : "Vs computer"; reset(); });
      if (mp) applyRoom(roomSnap); else reset();
      return { applyRoom, destroy() {} };
    }
  });

  /* Connect Four */
  games.push({
    id: "connect4", title: "Connect Four",
    create(board, api, opts) {
      const mp = opts && opts.room ? opts.room : null;
      const W = 7, H = 6;
      let vsAI = true, turn = "R", done = false, score = 0, state = new Array(W * H).fill("");
      let roomSnap = mp && mp.initial ? mp.initial : null, sending = false;
      const wrap = el("div", "arcade-stack"), mode = el("button", "btn btn-sm", "Two players"), grid = el("div", "a-grid a-connect");
      if (mp) mode.hidden = true;
      wrap.appendChild(mode); wrap.appendChild(grid); board.appendChild(wrap);
      const holes = [];
      const render = () => state.forEach((v, i) => { const r = Math.floor(i / W), c = i % W; const h = holes[c * H + r]; h.className = "a-hole" + (v ? " is-" + v : ""); });
      const dropRow = (s, c) => { for (let r = H - 1; r >= 0; r--) if (!s[r * W + c]) return r; return -1; };
      const wins = (s, mark) => {
        for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
          if (s[r * W + c] !== mark) continue;
          for (const d of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
            let ok = true;
            for (let k = 1; k < 4; k++) { const cc = c + d[0] * k, rr = r + d[1] * k; if (cc < 0 || cc >= W || rr < 0 || rr >= H || s[rr * W + cc] !== mark) { ok = false; break; } }
            if (ok) return true;
          }
        }
        return false;
      };
      function applyRoom(room) {
        if (!room) return;
        roomSnap = room;
        state = Array.isArray(room.board) ? room.board.slice(0, W * H).map(v => v || "") : new Array(W * H).fill("");
        done = room.status !== "playing";
        turn = room.turnSeat === 1 ? "Y" : "R";
        render();
      }
      function dropRemote(c) {
        if (!roomSnap || !mp || sending) return;
        if (roomSnap.status !== "playing" || roomSnap.seat !== roomSnap.turnSeat) return;
        if (dropRow(state, c) < 0) return;
        sending = true;
        Promise.resolve(mp.send(c)).finally(() => { sending = false; });
      }
      function drop(c) {
        if (done) return;
        const r = dropRow(state, c); if (r < 0) return;
        state[r * W + c] = turn; render();
        if (wins(state, turn)) { done = true; if (turn === "R") { score += 10; api.score(score); api.end("Red wins!"); } else api.end("Yellow wins!"); return; }
        if (state.every(v => v)) { done = true; api.end("Draw!"); return; }
        turn = turn === "R" ? "Y" : "R";
        if (vsAI && turn === "Y") setTimeout(() => { if (!done && turn === "Y") aiDrop(); }, 300);
      }
      function aiDrop() {
        const options = [];
        for (let c = 0; c < W; c++) {
          const r = dropRow(state, c); if (r < 0) continue;
          const mine = state.slice(); mine[r * W + c] = "Y";
          if (wins(mine, "Y")) { drop(c); return; }
          const theirs = state.slice(); theirs[r * W + c] = "R";
          if (wins(theirs, "R")) options.unshift(c); else options.push(c);
        }
        if (options.length) drop(options[0]);
      }
      for (let c = 0; c < W; c++) {
        const col = el("button", "a-col"); col.setAttribute("aria-label", "Drop in column " + (c + 1));
        col.addEventListener("click", () => { if (mp) dropRemote(c); else drop(c); });
        for (let r = 0; r < H; r++) { const h = el("span", "a-hole"); col.appendChild(h); holes.push(h); }
        grid.appendChild(col);
      }
      mode.addEventListener("click", () => { vsAI = !vsAI; mode.textContent = vsAI ? "Two players" : "Vs computer"; state = new Array(W * H).fill(""); turn = "R"; done = false; render(); });
      if (mp) applyRoom(roomSnap); else render();
      return { applyRoom, destroy() {} };
    }
  });

  /* Minesweeper */
  games.push({
    id: "minesweeper", title: "Minesweeper",
    create(board, api) {
      const N = 9, MINES = 10;
      let flagMode = false, done = false;
      const wrap = el("div", "arcade-stack"), mode = el("button", "btn btn-sm", "Flag mode: off"), grid = el("div", "a-grid a-mines");
      wrap.appendChild(mode); wrap.appendChild(grid); board.appendChild(wrap);
      const mines = new Set();
      while (mines.size < MINES) mines.add(Math.floor(Math.random() * N * N));
      const opened = new Set(), flags = new Set(), cells = [];
      const near = (i) => { const r = Math.floor(i / N), c = i % N; let n = 0; for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const rr = r + dr, cc = c + dc; if (rr < 0 || rr >= N || cc < 0 || cc >= N) continue; if (mines.has(rr * N + cc)) n += 1; } return n; };
      const draw = () => cells.forEach((b, i) => { if (opened.has(i)) { b.textContent = mines.has(i) ? "✸" : (near(i) || ""); b.classList.add("is-open"); } else { b.textContent = flags.has(i) ? "⚑" : ""; b.classList.remove("is-open"); } });
      function reveal(i) {
        if (opened.has(i) || flags.has(i)) return;
        if (mines.has(i)) { done = true; mines.forEach(m => opened.add(m)); draw(); api.end("Boom! Score " + opened.size * 10); return; }
        opened.add(i); api.score(opened.size * 10);
        if (!near(i)) {
          const r = Math.floor(i / N), c = i % N;
          for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const rr = r + dr, cc = c + dc; if (rr < 0 || rr >= N || cc < 0 || cc >= N) continue; const j = rr * N + cc; if (!opened.has(j) && !mines.has(j)) reveal(j); }
        }
      }
      for (let i = 0; i < N * N; i++) {
        const b = el("button", "a-card");
        b.addEventListener("click", () => {
          if (done) return;
          if (flagMode) { if (flags.has(i)) flags.delete(i); else flags.add(i); draw(); return; }
          reveal(i);
          if (!done) { draw(); if (opened.size >= N * N - MINES) { done = true; api.end("Board cleared! Score " + opened.size * 10); } }
        });
        grid.appendChild(b); cells.push(b);
      }
      mode.addEventListener("click", () => { flagMode = !flagMode; mode.textContent = flagMode ? "Flag mode: on" : "Flag mode: off"; });
      draw();
      return { destroy() {} };
    }
  });

  /* Pong */
  games.push({
    id: "pong", title: "Pong",
    create(board, api) {
      const W = 360, H = 240, PH = 46, R = 7, WIN = 7;
      const wrap = el("div", "arcade-stack"); board.appendChild(wrap);
      const c = canvasGame(wrap, W, H), g = c.getContext("2d");
      const bar = el("div", "a-pad"), modeBtn = el("button", "btn btn-sm", "1 player vs CPU");
      bar.appendChild(modeBtn); wrap.appendChild(bar);
      let mode = 1, paused = false, over = false, raf = 0;
      let left = H / 2 - PH / 2, right = H / 2 - PH / 2, ball = null, s1 = 0, s2 = 0;
      const serve = (toward) => {
        ball = { x: W / 2, y: H / 2, vx: (toward || (Math.random() < 0.5 ? -1 : 1)) * 3.2, vy: (Math.random() * 2 - 1) * 2.2 };
      };
      serve();
      const draw = () => {
        g.fillStyle = "#0f172a"; g.fillRect(0, 0, W, H);
        g.strokeStyle = "rgba(255,255,255,.16)"; g.setLineDash([6, 8]); g.beginPath(); g.moveTo(W / 2, 0); g.lineTo(W / 2, H); g.stroke(); g.setLineDash([]);
        g.fillStyle = "#e5e7eb"; g.fillRect(12, left, 8, PH); g.fillRect(W - 20, right, 8, PH);
        g.fillStyle = accentColor(); g.beginPath(); g.arc(ball.x, ball.y, R, 0, Math.PI * 2); g.fill();
        g.fillStyle = "rgba(255,255,255,.75)"; g.font = "bold 20px system-ui, sans-serif"; g.textAlign = "center";
        g.fillText(String(s1), W / 2 - 34, 28); g.fillText(String(s2), W / 2 + 34, 28);
      };
      const endGame = (win) => {
        if (over) return;
        over = true;
        api.end(mode === 2 ? (win ? "Player 1 wins " + s1 + "–" + s2 : "Player 2 wins " + s2 + "–" + s1) : (win ? "You win " + s1 + "–" + s2 + "!" : "CPU wins " + s2 + "–" + s1));
      };
      const step = () => {
        raf = requestAnimationFrame(step);
        if (paused || over) { draw(); return; }
        if (mode === 1) {
          const target = ball.y - PH / 2;
          if (Math.abs(target - right) > 6) right += Math.sign(target - right) * 2.3;
        }
        left = Math.max(0, Math.min(H - PH, left));
        right = Math.max(0, Math.min(H - PH, right));
        ball.x += ball.vx; ball.y += ball.vy;
        if (ball.y < R || ball.y > H - R) { ball.vy = -ball.vy; ball.y = Math.max(R, Math.min(H - R, ball.y)); }
        if (ball.vx < 0 && ball.x - R < 22 && ball.y > left && ball.y < left + PH) { ball.vx = Math.abs(ball.vx) * 1.04; ball.vy += ((ball.y - (left + PH / 2)) / PH) * 2.4; }
        if (ball.vx > 0 && ball.x + R > W - 22 && ball.y > right && ball.y < right + PH) { ball.vx = -Math.abs(ball.vx) * 1.04; ball.vy += ((ball.y - (right + PH / 2)) / PH) * 2.4; }
        if (ball.y < -20 || ball.y > H + 20) ball.vy = -ball.vy;
        if (ball.x < -R) {
          s2 += 1; api.score(s1 * 10);
          if (s2 >= WIN) endGame(false); else serve(1);
        } else if (ball.x > W + R) {
          s1 += 1; api.score(s1 * 10);
          if (s1 >= WIN) endGame(true); else serve(-1);
        }
        draw();
      };
      const dragTo = (clientY) => { const r = c.getBoundingClientRect(); left = Math.max(0, Math.min(H - PH, (clientY - r.top) * (H / r.height) - PH / 2)); };
      const onMove = (e) => { const t = e.touches ? e.touches[0] : e; if (t) dragTo(t.clientY); };
      c.addEventListener("pointermove", onMove);
      c.addEventListener("touchmove", onMove, { passive: true });
      modeBtn.addEventListener("click", () => { mode = mode === 1 ? 2 : 1; modeBtn.textContent = mode === 1 ? "1 player vs CPU" : "2 players"; });
      draw(); step();
      return {
        key(e) {
          const k = e.key.toLowerCase();
          const up = k === "arrowup" || k === "w", down = k === "arrowdown" || k === "s";
          if (!up && !down) return false;
          const delta = up ? -26 : 26;
          if (mode === 1 || k === "w" || k === "s") left = Math.max(0, Math.min(H - PH, left + delta));
          else right = Math.max(0, Math.min(H - PH, right + delta));
          draw();
          return true;
        },
        pause() { paused = true; },
        resume() { paused = false; },
        destroy() { over = true; cancelAnimationFrame(raf); }
      };
    }
  });

  /* Block Stack */
  games.push({
    id: "blockstack", title: "Block Stack",
    create(board, api) {
      const COLS = 10, ROWS = 16, S = 24;
      const COLORS = ["#22d3ee", "#facc15", "#a78bfa", "#22c55e", "#ef4444", "#3b82f6", accentColor()];
      const SHAPES = [
        [[1, 1, 1, 1]],
        [[1, 1], [1, 1]],
        [[0, 1, 0], [1, 1, 1]],
        [[0, 1, 1], [1, 1, 0]],
        [[1, 1, 0], [0, 1, 1]],
        [[1, 0, 0], [1, 1, 1]],
        [[0, 0, 1], [1, 1, 1]]
      ];
      const wrap = el("div", "arcade-stack"); board.appendChild(wrap);
      const row = el("div", "arcade-stack"); wrap.appendChild(row);
      const c = canvasGame(row, COLS * S, ROWS * S), g = c.getContext("2d");
      const nextC = document.createElement("canvas"); nextC.width = 96; nextC.height = 96; nextC.className = "arcade-canvas a-block-next";
      const side = el("div", "a-block-side");
      side.appendChild(el("span", "arcade-best", "Next"));
      side.appendChild(nextC);
      row.style.flexDirection = "row"; row.style.alignItems = "flex-start"; row.appendChild(side);
      const info = el("div", "arcade-help small muted", "Level 1 · Lines 0");
      const pad = el("div", "a-pad");
      [["left", "◀ Left"], ["rotate", "⟳ Rotate"], ["right", "Right ▶"], ["down", "▼ Down"], ["drop", "⤓ Drop"]].forEach(([act, label]) => {
        const b = el("button", "btn btn-sm", label);
        b.addEventListener("click", () => action(act));
        pad.appendChild(b);
      });
      wrap.appendChild(pad); wrap.appendChild(info);
      let grid = [], cur = null, next = null, score = 0, lines = 0, level = 1, over = false, paused = false, timer = null;
      const emptyGrid = () => Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
      const randPiece = () => ({ m: SHAPES[Math.floor(Math.random() * SHAPES.length)].map(r => r.slice()), ci: Math.floor(Math.random() * COLORS.length) });
      const rotate = (m) => m[0].map((_, i) => m.map(r => r[i]).reverse());
      const fits = (m, x, y) => {
        for (let r = 0; r < m.length; r++) for (let k = 0; k < m[r].length; k++) {
          if (!m[r][k]) continue;
          const cx = x + k, cy = y + r;
          if (cx < 0 || cx >= COLS || cy >= ROWS) return false;
          if (cy >= 0 && grid[cy][cx]) return false;
        }
        return true;
      };
      const drawNext = () => {
        const ng = nextC.getContext("2d");
        ng.fillStyle = "#0f172a"; ng.fillRect(0, 0, 96, 96);
        if (!next) return;
        const s = 18, m = next.m, ox = (96 - m[0].length * s) / 2, oy = (96 - m.length * s) / 2;
        ng.fillStyle = COLORS[next.ci];
        m.forEach((r, y) => r.forEach((v, x) => { if (v) ng.fillRect(ox + x * s + 1, oy + y * s + 1, s - 2, s - 2); }));
      };
      const draw = () => {
        g.fillStyle = "#0f172a"; g.fillRect(0, 0, COLS * S, ROWS * S);
        g.strokeStyle = "rgba(255,255,255,.06)";
        for (let x = 1; x < COLS; x++) { g.beginPath(); g.moveTo(x * S, 0); g.lineTo(x * S, ROWS * S); g.stroke(); }
        for (let y = 1; y < ROWS; y++) { g.beginPath(); g.moveTo(0, y * S); g.lineTo(COLS * S, y * S); g.stroke(); }
        for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
          if (!grid[y][x]) continue;
          g.fillStyle = COLORS[grid[y][x] - 1]; g.fillRect(x * S + 1, y * S + 1, S - 2, S - 2);
        }
        if (cur) {
          g.fillStyle = COLORS[cur.ci];
          cur.m.forEach((r, y) => r.forEach((v, x) => { if (v && cur.y + y >= 0) g.fillRect((cur.x + x) * S + 1, (cur.y + y) * S + 1, S - 2, S - 2); }));
        }
      };
      const speed = () => Math.max(130, 620 - (level - 1) * 55);
      const startTimer = () => { if (timer) clearInterval(timer); if (!over && !paused) timer = setInterval(() => tick(), speed()); };
      const spawn = () => {
        cur = next || randPiece(); next = randPiece();
        cur.x = Math.floor((COLS - cur.m[0].length) / 2); cur.y = 0;
        if (!fits(cur.m, cur.x, 0)) { over = true; clearInterval(timer); draw(); api.end("Game over — score " + score); return false; }
        drawNext(); draw();
        return true;
      };
      const clearLines = () => {
        let cleared = 0;
        for (let y = ROWS - 1; y >= 0; y--) {
          if (grid[y].every(v => v)) { grid.splice(y, 1); grid.unshift(new Array(COLS).fill(0)); cleared += 1; y += 1; }
        }
        if (cleared) {
          score += [0, 100, 300, 500, 800][cleared] * level;
          lines += cleared;
          level = 1 + Math.floor(lines / 10);
          api.score(score);
          info.textContent = "Level " + level + " · Lines " + lines;
          startTimer();
        }
      };
      const lock = () => {
        cur.m.forEach((r, y) => r.forEach((v, x) => { if (v && cur.y + y >= 0) grid[cur.y + y][cur.x + x] = cur.ci + 1; }));
        clearLines();
        spawn();
        draw();
      };
      const tick = () => {
        if (over || paused || !cur) return;
        if (fits(cur.m, cur.x, cur.y + 1)) { cur.y += 1; draw(); } else lock();
      };
      const action = (act) => {
        if (over || paused || !cur) return;
        if (act === "left" && fits(cur.m, cur.x - 1, cur.y)) cur.x -= 1;
        else if (act === "right" && fits(cur.m, cur.x + 1, cur.y)) cur.x += 1;
        else if (act === "rotate") {
          const rm = rotate(cur.m);
          if (fits(rm, cur.x, cur.y)) cur.m = rm;
          else if (fits(rm, cur.x - 1, cur.y)) { cur.m = rm; cur.x -= 1; }
          else if (fits(rm, cur.x + 1, cur.y)) { cur.m = rm; cur.x += 1; }
        } else if (act === "down") { tick(); return; }
        else if (act === "drop") { while (fits(cur.m, cur.x, cur.y + 1)) cur.y += 1; lock(); return; }
        draw();
      };
      grid = emptyGrid();
      next = randPiece();
      spawn();
      startTimer();
      return {
        key(e) {
          const k = e.key.toLowerCase();
          if (k === "arrowleft" || k === "a") { action("left"); return true; }
          if (k === "arrowright" || k === "d") { action("right"); return true; }
          if (k === "arrowup" || k === "w") { action("rotate"); return true; }
          if (k === "arrowdown" || k === "s") { action("down"); return true; }
          if (k === " ") { action("drop"); return true; }
          return false;
        },
        pause() { paused = true; if (timer) { clearInterval(timer); timer = null; } },
        resume() { if (!paused) return; paused = false; startTimer(); },
        destroy() { over = true; if (timer) clearInterval(timer); }
      };
    }
  });

  /* Checkers */
  games.push({
    id: "checkers", title: "Checkers",
    create(board, api) {
      const wrap = el("div", "arcade-stack"); board.appendChild(wrap);
      const top = el("div", "a-pad"), modeBtn = el("button", "btn btn-sm", "Vs CPU"), msg = el("div", "arcade-help small muted", "You are red. Tap a piece.");
      top.appendChild(modeBtn); wrap.appendChild(top);
      const grid = el("div", "a-grid a-checkers"); wrap.appendChild(grid); wrap.appendChild(msg);
      const cells = [];
      let bd = new Array(64).fill(null), sel = -1, legal = [], turn = "r", mode = 1, captured = 0, over = false, cpuTimer = null, moves = [];
      const DIRS_ALL = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
      const inB = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
      const idx = (r, c) => r * 8 + c;
      function init() {
        bd = new Array(64).fill(null);
        for (let r = 0; r < 3; r++) for (let c = 0; c < 8; c++) if ((r + c) % 2 === 1) bd[idx(r, c)] = { s: "b", k: false };
        for (let r = 5; r < 8; r++) for (let c = 0; c < 8; c++) if ((r + c) % 2 === 1) bd[idx(r, c)] = { s: "r", k: false };
        sel = -1; legal = []; turn = "r"; captured = 0; over = false; api.score(0);
        msg.textContent = mode === 1 ? "You are red. Tap a piece." : "Red goes first. Tap a piece.";
        draw();
      }
      function pieceMoves(from, side, board) {
        const p = board[from]; if (!p || p.s !== side) return [];
        const r = Math.floor(from / 8), c = from % 8, simple = [], jumps = [];
        const fwd = p.s === "r" ? [[-1, -1], [-1, 1]] : [[1, -1], [1, 1]];
        (p.k ? DIRS_ALL : fwd).forEach(([dr, dc]) => {
          const nr = r + dr, nc = c + dc;
          if (inB(nr, nc) && !board[idx(nr, nc)]) simple.push({ from, to: idx(nr, nc), cap: -1 });
        });
        DIRS_ALL.forEach(([dr, dc]) => {
          const mr = r + dr, mc = c + dc, lr = r + dr * 2, lc = c + dc * 2;
          if (!inB(lr, lc)) return;
          const mid = board[idx(mr, mc)], land = board[idx(lr, lc)];
          if (mid && mid.s !== p.s && !land) jumps.push({ from, to: idx(lr, lc), cap: idx(mr, mc) });
        });
        return jumps.length ? jumps : simple;
      }
      function allMoves(side, board) {
        let out = [];
        for (let i = 0; i < 64; i++) if (board[i] && board[i].s === side) out = out.concat(pieceMoves(i, side, board));
        const jumps = out.filter(m => m.cap >= 0);
        return jumps.length ? jumps : out;
      }
      function apply(board, m) {
        const p = board[m.from]; board[m.from] = null;
        if (m.cap >= 0) board[m.cap] = null;
        const tr = Math.floor(m.to / 8);
        if (!p.k && ((p.s === "r" && tr === 0) || (p.s === "b" && tr === 7))) p.k = true;
        board[m.to] = p;
        return p;
      }
      function draw() {
        cells.forEach((b, i) => {
          const p = bd[i], r = Math.floor(i / 8), c = i % 8;
          b.className = "a-card" + ((r + c) % 2 === 1 ? " is-dark" : " is-light") + (sel === i ? " is-sel" : "") + (legal.some(m => m.to === i) ? " is-move" : "");
          b.textContent = p ? (p.k ? "♛" : "●") : "";
          if (p) b.classList.add(p.s === "r" ? "is-r" : "is-b");
        });
      }
      function refreshTurnMsg() {
        if (over) return;
        if (turn === "r") { msg.textContent = mode === 1 ? "Your turn — tap a piece." : "Red's turn — tap a piece."; return; }
        msg.textContent = mode === 1 ? "CPU is thinking…" : "Black's turn — tap a piece.";
      }
      function afterMove(side, pieceIdx, wasCapture) {
        const nextSide = side === "r" ? "b" : "r";
        if (wasCapture && pieceMoves(pieceIdx, side, bd).some(m => m.cap >= 0)) {
          if (side === "r" || mode === 2) {
            turn = side; sel = pieceIdx; legal = pieceMoves(pieceIdx, side, bd).filter(m => m.cap >= 0); msg.textContent = "Jump again!"; draw(); return;
          }
          turn = "b"; draw();
          cpuTimer = setTimeout(() => cpuTurn(pieceIdx), 420);
          return;
        }
        const opp = allMoves(nextSide, bd);
        if (!opp.length) {
          over = true;
          if (side === "r") { api.score(captured * 10 + 50); api.end(mode === 1 ? "You win!" : "Red wins!"); }
          else api.end(mode === 1 ? "CPU wins — try again!" : "Black wins!");
          return;
        }
        turn = nextSide; sel = -1; legal = [];
        refreshTurnMsg(); draw();
        if (turn === "b" && mode === 1) cpuTimer = setTimeout(() => cpuTurn(-1), 300);
      }
      function cpuChainScore(start, board, depth) {
        if (depth > 6) return 0;
        const jumps = pieceMoves(start, "b", board).filter(m => m.cap >= 0);
        let best = 0;
        for (const m of jumps) {
          const copy = board.map(x => x ? { s: x.s, k: x.k } : null);
          apply(copy, m);
          best = Math.max(best, 1 + cpuChainScore(m.to, copy, depth + 1));
        }
        return best;
      }
      function cpuTurn(chainFrom) {
        cpuTimer = null;
        if (over || turn !== "b") return;
        let pool = chainFrom >= 0 ? pieceMoves(chainFrom, "b", bd).filter(m => m.cap >= 0) : allMoves("b", bd);
        if (!pool.length) return;
        pool.sort((a, b) => (b.cap >= 0 ? cpuChainScore(b.to, (() => { const c = bd.map(x => x ? { s: x.s, k: x.k } : null); apply(c, b); return c; })(), 0) : 0) - (a.cap >= 0 ? cpuChainScore(a.to, (() => { const c = bd.map(x => x ? { s: x.s, k: x.k } : null); apply(c, a); return c; })(), 0) : 0));
        const pick = chainFrom >= 0 ? pool[0] : (pool[0].cap >= 0 ? pool[0] : pool[Math.floor(Math.random() * pool.length)]);
        const wasCap = pick.cap >= 0;
        apply(bd, pick);
        draw();
        afterMove("b", pick.to, wasCap);
      }
      for (let i = 0; i < 64; i++) {
        const b = el("button", "a-card"); b.setAttribute("aria-label", "Square " + (i + 1));
        b.addEventListener("click", () => {
          if (over || (mode === 1 && turn !== "r")) return;
          const side = mode === 2 ? turn : "r";
          const all = allMoves(side, bd);
          const mustJump = all.some(m => m.cap >= 0);
          if (sel >= 0 && legal.some(m => m.to === i)) {
            const move = legal.find(m => m.to === i);
            apply(bd, move);
            if (move.cap >= 0 && side === "r") { captured += 1; api.score(captured * 10); }
            sel = -1; legal = []; draw();
            afterMove(side, move.to, move.cap >= 0);
            return;
          }
          if (bd[i] && bd[i].s === side) {
            const options = pieceMoves(i, side, bd);
            const caps = options.filter(m => m.cap >= 0);
            if (mustJump && !caps.length) { msg.textContent = "A capture is available — pick a jumping piece."; draw(); return; }
            sel = i; legal = mustJump ? caps : options; msg.textContent = "Tap a highlighted square."; draw();
            return;
          }
          sel = -1; legal = []; refreshTurnMsg(); draw();
        });
        grid.appendChild(b); cells.push(b);
      }
      modeBtn.addEventListener("click", () => { mode = mode === 1 ? 2 : 1; modeBtn.textContent = mode === 1 ? "Vs CPU" : "2 players"; init(); if (turn === "b" && mode === 1) cpuTimer = setTimeout(() => cpuTurn(-1), 400); });
      init();
      return { destroy() { over = true; if (cpuTimer) clearTimeout(cpuTimer); } };
    }
  });

  /* Simon */
  games.push({
    id: "simon", title: "Simon",
    create(board, api) {
      const wrap = el("div", "arcade-stack"); board.appendChild(wrap);
      const freqs = [329.63, 392, 493.88, 587.33];
      const grid = el("div", "a-grid a-simon"), msg = el("div", "arcade-help small muted", "Watch the lights, then tap them in the same order.");
      wrap.appendChild(grid); wrap.appendChild(msg);
      const pads = [], timers = [];
      let seq = [], inputIdx = 0, round = 0, phase = "idle", paused = false, audio = null;
      const clearTimers = () => { while (timers.length) clearTimeout(timers.pop()); };
      const beep = (i) => {
        try {
          if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
          if (audio.state === "suspended") audio.resume();
          const o = audio.createOscillator(), gn = audio.createGain();
          o.type = "sine"; o.frequency.value = freqs[i];
          const t = audio.currentTime;
          gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(0.18, t + 0.02); gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
          o.connect(gn); gn.connect(audio.destination); o.start(); o.stop(t + 0.26);
        } catch (e) {}
      };
      const lit = (i, on) => { if (pads[i]) pads[i].classList.toggle("is-lit", Boolean(on)); };
      const flash = (i) => { lit(i, true); beep(i); timers.push(setTimeout(() => lit(i, false), 260)); };
      for (let i = 0; i < 4; i++) {
        const b = el("button", "a-pad-btn"); b.dataset.pad = String(i); b.setAttribute("aria-label", "Pad " + (i + 1));
        b.addEventListener("click", () => tap(i));
        grid.appendChild(b); pads.push(b);
      }
      function showSeq() {
        clearTimers();
        if (paused) return;
        phase = "show";
        let delay = 420;
        seq.forEach((pad) => { timers.push(setTimeout(() => { if (!paused) flash(pad); }, delay)); delay += 620; });
        timers.push(setTimeout(() => { if (paused) return; phase = "input"; inputIdx = 0; msg.textContent = "Your turn — repeat " + seq.length + " light" + (seq.length === 1 ? "" : "s") + "."; }, delay));
      }
      function nextRound() {
        if (paused) return;
        round += 1; seq.push(Math.floor(Math.random() * 4)); api.score(round);
        msg.textContent = "Round " + round + " — watch…";
        showSeq();
      }
      function tap(i) {
        if (phase !== "input" || paused) return;
        flash(i);
        if (i === seq[inputIdx]) {
          inputIdx += 1;
          if (inputIdx >= seq.length) {
            phase = "between"; msg.textContent = "Nice! Next round…";
            timers.push(setTimeout(nextRound, 700));
          }
        } else {
          phase = "done"; msg.textContent = "Wrong pad!";
          api.end("Wrong pad — you reached round " + round);
        }
      }
      timers.push(setTimeout(nextRound, 450));
      return {
        pause() { paused = true; clearTimers(); },
        resume() { if (!paused) return; paused = false; if (phase === "show") showSeq(); },
        destroy() { paused = true; clearTimers(); try { if (audio && audio.close) audio.close(); } catch (e) {} }
      };
    }
  });

  /* Sudoku */
  games.push({
    id: "sudoku", title: "Sudoku",
    create(board, api) {
      const wrap = el("div", "arcade-stack"); board.appendChild(wrap);
      const bar = el("div", "a-pad"), easyBtn = el("button", "btn btn-sm btn-primary", "Easy"), medBtn = el("button", "btn btn-sm", "Medium"), checkBtn = el("button", "btn btn-sm", "Check"), solveBtn = el("button", "btn btn-sm", "Solve"), newBtn = el("button", "btn btn-sm", "New");
      [easyBtn, medBtn, checkBtn, solveBtn, newBtn].forEach(b => bar.appendChild(b));
      const grid = el("div", "a-grid a-sudoku"), pad = el("div", "a-pad"), msg = el("div", "arcade-help small muted", "Fill the grid so every row, column and 3×3 box has 1–9 once.");
      wrap.appendChild(bar); wrap.appendChild(grid); wrap.appendChild(pad); wrap.appendChild(msg);
      const cells = [];
      let puzzle = [], solution = [], vals = [], sel = -1, diff = "easy", startAt = 0, elapsed = 0, tick = null, done = false, paused = false, wrong = new Set();
      function valid(b, pos, n) {
        const r = Math.floor(pos / 9), c = pos % 9;
        for (let i = 0; i < 9; i++) { if (b[r * 9 + i] === n || b[i * 9 + c] === n) return false; }
        const br = r - r % 3, bc = c - c % 3;
        for (let y = br; y < br + 3; y++) for (let x = bc; x < bc + 3; x++) if (b[y * 9 + x] === n) return false;
        return true;
      }
      function fill(b) {
        const pos = b.indexOf(0); if (pos < 0) return true;
        const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9].sort(() => Math.random() - 0.5);
        for (const n of digits) if (valid(b, pos, n)) { b[pos] = n; if (fill(b)) return true; b[pos] = 0; }
        return false;
      }
      function countSolutions(b, limit) {
        const pos = b.indexOf(0);
        if (pos < 0) return 1;
        let count = 0;
        for (let n = 1; n <= 9; n++) {
          if (!valid(b, pos, n)) continue;
          b[pos] = n;
          count += countSolutions(b, limit - count);
          b[pos] = 0;
          if (count >= limit) return count;
        }
        return count;
      }
      function makePuzzle(removeCount) {
        const full = new Array(81).fill(0); fill(full);
        const p = full.slice();
        const order = [...Array(81).keys()].sort(() => Math.random() - 0.5);
        let removed = 0;
        for (const i of order) {
          if (removed >= removeCount) break;
          const keep = p[i]; p[i] = 0;
          if (countSolutions(p.slice(), 2) !== 1) p[i] = keep; else removed += 1;
        }
        return { p, full };
      }
      const fmt = (s) => Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
      function stopTick() { if (tick) { clearInterval(tick); tick = null; } }
      function startTick() {
        stopTick();
        if (paused || done) return;
        startAt = Date.now();
        tick = setInterval(() => {
          if (paused || done) return;
          api.status("Time " + fmt(elapsed + Math.floor((Date.now() - startAt) / 1000)));
        }, 500);
      }
      function totalSeconds() { return elapsed + (startAt ? Math.floor((Date.now() - startAt) / 1000) : 0); }
      function render() {
        cells.forEach((b, i) => {
          const given = puzzle[i] !== 0;
          b.textContent = vals[i] ? String(vals[i]) : "";
          b.className = "a-card" + (given ? " is-given" : "") + (sel === i ? " is-sel" : "") + (wrong.has(i) ? " is-wrong" : "");
        });
      }
      function newGame(which) {
        diff = which || diff; done = false; sel = -1; wrong = new Set(); elapsed = 0;
        easyBtn.classList.toggle("btn-primary", diff === "easy"); medBtn.classList.toggle("btn-primary", diff === "medium");
        msg.textContent = "Building a " + diff + " puzzle…";
        const made = makePuzzle(diff === "medium" ? 50 : 40);
        puzzle = made.p; solution = made.full; vals = puzzle.slice();
        render(); msg.textContent = "Fill the grid so every row, column and 3×3 box has 1–9 once.";
        api.status("Time 0:00");
        startTick();
      }
      for (let i = 0; i < 81; i++) {
        const b = el("button", "a-card"); b.setAttribute("aria-label", "Cell " + (i + 1));
        b.addEventListener("click", () => { if (done) return; sel = i; render(); });
        grid.appendChild(b); cells.push(b);
      }
      for (let n = 1; n <= 9; n++) {
        const b = el("button", "btn btn-sm", String(n));
        b.addEventListener("click", () => {
          if (done || sel < 0 || puzzle[sel]) return;
          vals[sel] = vals[sel] === n ? 0 : n; wrong.delete(sel); render();
          if (vals.every((v, i) => v === solution[i])) {
            done = true; stopTick();
            const secs = Math.max(1, totalSeconds());
            api.status("Time " + fmt(secs));
            api.saveBest(secs, true);
            api.end("Solved in " + fmt(secs) + "! Best " + fmt(api.best() || secs));
          }
        });
        pad.appendChild(b);
      }
      const eraseBtn = el("button", "btn btn-sm", "Erase");
      eraseBtn.addEventListener("click", () => { if (done || sel < 0 || puzzle[sel]) return; vals[sel] = 0; wrong.delete(sel); render(); });
      pad.appendChild(eraseBtn);
      checkBtn.addEventListener("click", () => {
        if (done) return;
        wrong = new Set();
        let blanks = 0;
        for (let i = 0; i < 81; i++) { if (!vals[i]) { blanks += 1; continue; } if (vals[i] !== solution[i]) wrong.add(i); }
        render();
        msg.textContent = wrong.size ? wrong.size + " wrong cell" + (wrong.size === 1 ? "" : "s") + " highlighted." : (blanks ? "No mistakes so far — " + blanks + " cells left." : "Looks right!");
      });
      solveBtn.addEventListener("click", () => {
        if (done) return;
        vals = solution.slice(); wrong = new Set(); done = true; stopTick();
        render();
        const secs = Math.max(1, totalSeconds());
        api.status("Time " + fmt(secs));
        api.saveBest(secs, true);
        api.end("Solution shown — time " + fmt(secs) + ".");
      });
      newBtn.addEventListener("click", () => newGame());
      easyBtn.addEventListener("click", () => newGame("easy"));
      medBtn.addEventListener("click", () => newGame("medium"));
      newGame("easy");
      return {
        pause() { if (paused) return; elapsed = totalSeconds(); paused = true; startAt = 0; stopTick(); },
        resume() { if (!paused) return; paused = false; startTick(); },
        destroy() { done = true; stopTick(); }
      };
    }
  });

  /* Word Guess */
  games.push({
    id: "wordguess", title: "Word Guess",
    create(board, api) {
      const WORDS = ("about above abuse actor acute admit adopt adult after again agent agree ahead alarm album alert alike alive allow alone along alter among angel anger angle angry apart apple apply arena argue arise armor array arrow aside asset audio audit avoid awake award aware badly baker bases basic basis beach began begin begun being below bench birth black blade blame blank blast blind block blood board boost booth bound brain brand brass brave bread break breed brick brief bring broad broke brown build built buyer cable carry catch cause chain chair chalk chaos charm chart chase cheap check chest chief child china chose civil claim class clean clear click climb clock close cloud coast could count court cover crack craft crash crazy cream crime cross crowd crown curve cycle daily dance dated dealt death debut delay depth doing doubt dozen draft drama drawn dream dress drill drink drive drove dying eager early earth eight elite empty enemy enjoy enter entry equal error event every exact exist extra faith false fault fiber field fifth fifty fight final first fixed flash fleet floor fluid focus force forth forty forum found frame frank fraud fresh front fruit fully funny giant given glass globe going grace grade grand grant grass great green gross group grown guard guess guest guide happy heart heavy hence horse hotel house human ideal image index inner input issue japan joint judge known label large laser later laugh layer learn lease least leave legal level light limit links lives local logic loose lower lucky lunch lying magic major maker march match maybe mayor meant media metal might minor minus mixed model money month moral motor mount mouse mouth movie music needs never newly night noise north noted novel nurse occur ocean offer often order other ought paint panel paper party peace phase phone photo piece pilot pitch place plain plane plant plate point pound power press price pride prime print prior prize proof proud prove queen quick quiet quite radio raise range rapid ratio reach ready refer right rival river rough round route royal rural scale scene scope score sense serve seven shall shape share sharp sheet shelf shell shift shirt shock shoot short shown sight since sixth sixty sized skill sleep slide small smart smile smoke solid solve sorry sound south space spare speak speed spend spent split spoke sport staff stage stake stand start state steam steel stick still stock stone stood store storm story strip stuck study stuff style sugar suite super sweet table taken taste taxes teach teeth thank theft their theme there these thick thing think third those three threw throw tight times tired title today topic total touch tough tower track trade train treat trend trial tried tries truck truly trust truth twice under undue union unity until upper upset urban usage usual valid value video virus visit vital voice waste watch water wheel where which while white whole whose woman women world worry worse worst worth would wound write wrong wrote yield young youth").split(" ");
      const WORDSET = new Set(WORDS);
      const wrap = el("div", "arcade-stack"); board.appendChild(wrap);
      const grid = el("div", "a-word-grid"), keys = el("div", "a-word-keys"), msg = el("div", "arcade-help small muted", "Guess the five-letter word in six tries.");
      wrap.appendChild(grid); wrap.appendChild(keys); wrap.appendChild(msg);
      const tiles = [];
      for (let r = 0; r < 6; r++) {
        const row = el("div", "a-word-row");
        for (let c = 0; c < 5; c++) { const t = el("div", "a-tile"); row.appendChild(t); tiles.push(t); }
        grid.appendChild(row);
      }
      const rows = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];
      const keyEls = {};
      rows.forEach((row, ri) => {
        const rEl = el("div", "a-word-row");
        if (ri === 2) rEl.appendChild(makeKey("Enter", "wide"));
        for (const ch of row) rEl.appendChild(makeKey(ch));
        if (ri === 2) rEl.appendChild(makeKey("Del", "wide"));
        keys.appendChild(rEl);
      });
      function makeKey(label, extra) {
        const b = el("button", "a-key" + (extra ? " " + extra : ""), label);
        b.addEventListener("click", () => press(label === "Del" ? "Backspace" : label));
        if (label.length === 1) keyEls[label] = b;
        return b;
      }
      let answer = "", guesses = [], typed = "", row = 0, done = false;
      function newWord() {
        answer = WORDS[Math.floor(Math.random() * WORDS.length)];
        guesses = []; typed = ""; row = 0; done = false;
        tiles.forEach(t => { t.textContent = ""; t.className = "a-tile"; });
        Object.values(keyEls).forEach(k => k.classList.remove("is-correct", "is-present", "is-absent"));
        msg.textContent = "Guess the five-letter word in six tries.";
      }
      function paintKeys(guess, marks) {
        [...guess].forEach((ch, i) => {
          const k = keyEls[ch]; if (!k) return;
          if (marks[i] === "correct") k.className = "a-key is-correct";
          else if (marks[i] === "present" && !k.classList.contains("is-correct")) k.className = "a-key is-present";
          else if (marks[i] === "absent" && !k.classList.contains("is-correct") && !k.classList.contains("is-present")) k.className = "a-key is-absent";
        });
      }
      function submit() {
        if (done) return;
        if (typed.length !== 5) { msg.textContent = "Type five letters first."; return; }
        if (!WORDSET.has(typed)) { msg.textContent = "That word is not in this game's list — try another."; return; }
        const marks = new Array(5).fill("absent");
        const pool = [...answer];
        for (let i = 0; i < 5; i++) if (typed[i] === answer[i]) { marks[i] = "correct"; pool[i] = null; }
        for (let i = 0; i < 5; i++) {
          if (marks[i] === "correct") continue;
          const at = pool.indexOf(typed[i]);
          if (at >= 0) { marks[i] = "present"; pool[at] = null; }
        }
        for (let i = 0; i < 5; i++) {
          const t = tiles[row * 5 + i]; t.textContent = typed[i].toUpperCase(); t.className = "a-tile is-" + marks[i];
        }
        paintKeys(typed, marks);
        guesses.push(typed);
        if (typed === answer) {
          done = true;
          const pts = (6 - row) * 10; api.score(pts);
          msg.textContent = "You got it in " + (row + 1) + " tr" + (row === 0 ? "y" : "ies") + "!";
          api.end("Solved — " + answer.toUpperCase() + " — " + pts + " points!");
          return;
        }
        row += 1; typed = "";
        if (row >= 6) { done = true; api.end("Out of tries — the word was " + answer.toUpperCase() + "."); return; }
        msg.textContent = "Try " + (row + 1) + " of 6.";
      }
      function press(k) {
        if (done) return;
        if (k === "Enter") { submit(); return; }
        if (k === "Backspace") { typed = typed.slice(0, -1); }
        else if (/^[a-z]$/.test(k) && typed.length < 5) typed += k;
        else return;
        for (let i = 0; i < 5; i++) { const t = tiles[row * 5 + i]; t.textContent = i < typed.length ? typed[i].toUpperCase() : ""; t.className = "a-tile" + (i < typed.length ? " is-typed" : ""); }
      }
      newWord();
      return {
        key(e) {
          if (done) return false;
          if (e.key === "Enter") { press("Enter"); return true; }
          if (e.key === "Backspace") { press("Backspace"); return true; }
          const k = String(e.key || "").toLowerCase();
          if (/^[a-z]$/.test(k)) { press(k); return true; }
          return false;
        },
        destroy() {}
      };
    }
  });

  function stop() {
    if (!active) return;
    try { if (active.destroy) active.destroy(); } catch (e) {}
    active = null;
  }

  function mount(stage, id, handlers) {
    if (!stage) return null;
    stop();
    const def = games.find(g => g.id === id);
    if (!def) { stage.textContent = "Game not found."; return null; }
    stage.textContent = "";
    const room = handlers && handlers.room ? handlers.room : null;
    const isRoomGame = Boolean(room && (id === "tictactoe" || id === "connect4"));
    const shell = el("div", "arcade-shell");
    const head = el("div", "arcade-head");
    const title = el("strong", "arcade-title", def.title);
    const scoreEl = el("span", "arcade-score", "Score 0");
    const bestEl = el("span", "arcade-best", "Best " + readBest(id));
    const pauseBtn = el("button", "btn btn-sm", "Pause");
    const restartBtn = el("button", "btn btn-sm", "Restart");
    const backBtn = el("button", "btn btn-sm", "Back");
    if (isRoomGame) { pauseBtn.hidden = true; restartBtn.hidden = true; scoreEl.hidden = true; bestEl.hidden = true; }
    [title, scoreEl, bestEl, pauseBtn, restartBtn, backBtn].forEach(n => head.appendChild(n));
    let roomBar = null, roomInfo = null, roomNote = null, roomRematchBtn = null;
    if (isRoomGame) {
      roomBar = el("div", "arcade-room-bar");
      roomInfo = el("span", "arcade-room-info", "Room " + (room.code || "") + " · connecting…");
      roomNote = el("span", "arcade-room-note", "");
      roomRematchBtn = el("button", "btn btn-sm btn-primary", "Rematch");
      const roomLeaveBtn = el("button", "btn btn-sm", "Leave room");
      roomRematchBtn.addEventListener("click", () => { if (room && room.rematch) room.rematch(); });
      roomLeaveBtn.addEventListener("click", () => { if (room && room.leave) room.leave(); });
      roomBar.append(roomInfo, roomNote, roomRematchBtn, roomLeaveBtn);
    }
    const board = el("div", "arcade-board");
    shell.appendChild(head);
    if (roomBar) shell.appendChild(roomBar);
    shell.appendChild(board); stage.appendChild(shell);

    function updateRoomBar(rm) {
      if (!roomBar) return;
      if (!rm) { roomInfo.textContent = "Room " + (room.code || "") + " · connecting…"; roomNote.textContent = ""; return; }
      const marks = id === "connect4" ? ["Red", "Yellow"] : ["X", "O"];
      const you = marks[rm.seat] || "?";
      const st = rm.status === "waiting" ? "Waiting for the other player to join"
        : rm.status === "playing" ? (rm.turnSeat === rm.seat ? "Your turn" : "Opponent's turn")
        : rm.status === "won" ? (rm.winnerSeat === rm.seat ? "You won!" : "Opponent won")
        : rm.status === "draw" ? "Draw" : "Waiting";
      const opp = rm.playerCount >= 2
        ? (rm.opponentOnline ? "Opponent online" : "Opponent offline — waiting for them")
        : "Share code " + rm.code + " with your friend";
      const mine = rm.scores && rm.scores[rm.seat] != null ? rm.scores[rm.seat] : 0;
      const theirs = rm.scores && rm.scores[1 - rm.seat] != null ? rm.scores[1 - rm.seat] : 0;
      roomInfo.textContent = "Room " + rm.code + " · You are " + you + " · " + st + " · " + opp + " · Score " + mine + "–" + theirs;
      const myVote = Boolean(rm.rematch && rm.rematch[rm.seat]);
      const ended = rm.status === "won" || rm.status === "draw";
      roomNote.textContent = ended ? (myVote ? "Rematch sent — waiting for opponent" : "Press Rematch to play again") : "";
      if (roomRematchBtn) {
        roomRematchBtn.hidden = !ended;
        roomRematchBtn.disabled = Boolean(myVote);
        roomRematchBtn.textContent = myVote ? "Rematch sent" : "Rematch";
      }
    }

    let scoreValue = 0, paused = false, finished = false, game = null;
    const api = {
      score(n) {
        scoreValue = Number(n) || 0;
        scoreEl.textContent = "Score " + scoreValue;
        if (scoreValue > readBest(id)) { writeBest(id, scoreValue); bestEl.textContent = "Best " + scoreValue; }
      },
      end(message) {
        if (finished) return;
        finished = true;
        const over = el("div", "arcade-over", message || "Game over");
        const again = el("button", "btn btn-sm btn-primary", "Play again");
        again.addEventListener("click", () => makeGame());
        over.appendChild(again);
        board.appendChild(over);
      },
      status(text) {
        scoreEl.textContent = String(text == null ? "" : text);
      },
      best() { return readBest(id); },
      saveBest(value, lowerIsBetter) {
        const v = Number(value) || 0;
        const cur = readBest(id);
        if (v > 0 && (lowerIsBetter ? (!cur || v < cur) : v > cur)) {
          writeBest(id, v);
          bestEl.textContent = "Best " + v;
        }
      }
    };
    let roomBound = false;
    function bindRoom() {
      if (!isRoomGame || !room || roomBound) return;
      roomBound = true;
      if (room.onUpdate) {
        room.onUpdate(function (rm) {
          if (game && game.applyRoom) { try { game.applyRoom(rm); } catch (e) {} }
          updateRoomBar(rm);
        });
      }
    }
    function makeGame() {
      if (game && game.destroy) { try { game.destroy(); } catch (e) {} }
      board.textContent = "";
      scoreValue = 0; scoreEl.textContent = "Score 0"; paused = false; finished = false;
      pauseBtn.textContent = "Pause";
      bindRoom();
      game = def.create(board, api, { room: isRoomGame ? room : null }) || null;
      if (isRoomGame) {
        const snap = room && (room.current || room.initial);
        if (game && game.applyRoom && snap) { try { game.applyRoom(snap); } catch (e) {} }
        updateRoomBar(snap || null);
      }
    }
    function setPaused(next) {
      if (!game || finished) return;
      paused = next;
      pauseBtn.textContent = paused ? "Resume" : "Pause";
      if (paused) { if (game.pause) game.pause(); } else if (game.resume) game.resume();
    }
    pauseBtn.addEventListener("click", () => setPaused(!paused));
    restartBtn.addEventListener("click", () => makeGame());
    backBtn.addEventListener("click", () => { stop(); if (handlers && handlers.back) handlers.back(); });
    const onKey = (event) => {
      if (!game) return;
      if (game.key && game.key(event)) { event.preventDefault(); return; }
      if (event.key === "Escape") { if (!isRoomGame) { setPaused(!paused); event.preventDefault(); } return; }
      if (event.key === "r" || event.key === "R") { if (!isRoomGame) { makeGame(); event.preventDefault(); } return; }
    };
    const onHidden = () => { if (document.hidden && !paused) setPaused(true); };
    document.addEventListener("keydown", onKey);
    document.addEventListener("visibilitychange", onHidden);
    makeGame();
    active = {
      id,
      destroy() {
        document.removeEventListener("keydown", onKey);
        document.removeEventListener("visibilitychange", onHidden);
        if (game && game.destroy) { try { game.destroy(); } catch (e) {} }
      }
    };
    return active;
  }

  window.NexusArcade = {
    list: games.map(g => g.id),
    mount,
    stop,
    best: readBest
  };
})();
