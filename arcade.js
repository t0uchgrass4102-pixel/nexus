/* Nexus Arcade — 8 instant games in plain local JavaScript. No network, no iframes. */
(function () {
  "use strict";
  const PREFIX = "nexus.arcade.";
  const games = [];
  let active = null;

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
        g.fillStyle = "#fb923c"; g.fillRect(food.x * S + 3, food.y * S + 3, S - 6, S - 6);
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
        g.fillStyle = "#fb923c"; bricks.forEach(b => { if (b.alive) g.fillRect(b.x, b.y, bw, bh); });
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
        g.fillStyle = "#fb923c"; g.beginPath(); g.arc(70, y, 10, 0, Math.PI * 2); g.fill();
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
      if (event.key === "Escape") { if (!isRoomGame) { setPaused(!paused); event.preventDefault(); } return; }
      if (event.key === "r" || event.key === "R") { if (!isRoomGame) { makeGame(); event.preventDefault(); } return; }
      if (game.key && game.key(event)) event.preventDefault();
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
