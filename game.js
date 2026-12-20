(() => {
  "use strict";

  const COLS = 20;
  const ROWS = 20;
  const CELL = 20;
  const INK = "#1e2a1b";
  const LCD = "#a8b58c";
  const FAINT = "rgba(30, 42, 27, 0.07)";

  const canvas = document.getElementById("board");
  const ctx = canvas.getContext("2d");
  const scoreEl = document.getElementById("score");
  const bestEl = document.getElementById("best");
  const pauseBtn = document.getElementById("pause");
  const restartBtn = document.getElementById("restart");

  const DIRS = {
    up: { x: 0, y: -1 },
    down: { x: 0, y: 1 },
    left: { x: -1, y: 0 },
    right: { x: 1, y: 0 },
  };

  const KEYS = {
    ArrowUp: "up", w: "up", W: "up",
    ArrowDown: "down", s: "down", S: "down",
    ArrowLeft: "left", a: "left", A: "left",
    ArrowRight: "right", d: "right", D: "right",
  };

  let snake, dir, queue, food, score, best, state, timer;

  // state: "ready" | "running" | "paused" | "over" | "won"

  function loadBest() {
    try { return Number(localStorage.getItem("snake-best")) || 0; }
    catch { return 0; }
  }
  function saveBest(value) {
    try { localStorage.setItem("snake-best", String(value)); }
    catch { /* storage unavailable: best score just won't persist */ }
  }

  function reset() {
    clearTimeout(timer);
    snake = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }];
    dir = DIRS.right;
    queue = [];
    score = 0;
    state = "ready";
    placeFood();
    updateHud();
    draw();
  }

  function placeFood() {
    const taken = new Set(snake.map((s) => s.x + "," + s.y));
    const free = [];
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (!taken.has(x + "," + y)) free.push({ x, y });
      }
    }
    food = free.length ? free[Math.floor(Math.random() * free.length)] : null;
  }

  function updateHud() {
    scoreEl.textContent = score;
    bestEl.textContent = best;
    pauseBtn.textContent = state === "paused" ? "Resume" : "Pause";
  }

  function interval() {
    return Math.max(65, 140 - score * 3);
  }

  function start() {
    state = "running";
    schedule();
    updateHud();
  }

  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(tick, interval());
  }

  function steer(name) {
    const next = DIRS[name];
    const last = queue.length ? queue[queue.length - 1] : dir;
    if (next.x === -last.x && next.y === -last.y) return; // no reversing
    if (next.x === last.x && next.y === last.y) return;
    if (queue.length < 2) queue.push(next);
    if (state === "ready") start();
  }

  function tick() {
    if (state !== "running") return;
    if (queue.length) dir = queue.shift();

    const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
    const hitWall = head.x < 0 || head.y < 0 || head.x >= COLS || head.y >= ROWS;
    const eating = food && head.x === food.x && head.y === food.y;
    // The tail moves away this tick unless we are growing.
    const body = eating ? snake : snake.slice(0, -1);
    const hitSelf = body.some((s) => s.x === head.x && s.y === head.y);

    if (hitWall || hitSelf) return finish("over");

    snake.unshift(head);
    if (eating) {
      score += 1;
      if (score > best) { best = score; saveBest(best); }
      placeFood();
      if (!food) return finish("won");
    } else {
      snake.pop();
    }

    updateHud();
    draw();
    schedule();
  }

  function finish(result) {
    state = result;
    clearTimeout(timer);
    updateHud();
    draw();
  }

  function togglePause() {
    if (state === "running") {
      state = "paused";
      clearTimeout(timer);
    } else if (state === "paused") {
      state = "running";
      schedule();
    } else {
      return;
    }
    updateHud();
    draw();
  }

  function drawCell(x, y, inset) {
    ctx.fillRect(x * CELL + inset, y * CELL + inset, CELL - inset * 2, CELL - inset * 2);
  }

  function message(lines) {
    ctx.fillStyle = "rgba(168, 181, 140, 0.88)";
    ctx.fillRect(0, 130, canvas.width, 140);
    ctx.fillStyle = INK;
    ctx.textAlign = "center";
    ctx.font = "bold 28px 'Courier New', monospace";
    ctx.fillText(lines[0], canvas.width / 2, 185);
    ctx.font = "16px 'Courier New', monospace";
    lines.slice(1).forEach((line, i) => {
      ctx.fillText(line, canvas.width / 2, 218 + i * 24);
    });
  }

  function draw() {
    ctx.fillStyle = LCD;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // faint LCD grid
    ctx.fillStyle = FAINT;
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) drawCell(x, y, 8);
    }

    ctx.fillStyle = INK;
    snake.forEach((s, i) => drawCell(s.x, s.y, i === 0 ? 1 : 2));

    if (food) {
      // hollow square so food reads differently from the snake
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.strokeRect(food.x * CELL + 5, food.y * CELL + 5, CELL - 10, CELL - 10);
    }

    if (state === "ready") message(["SNAKE", "Press an arrow key", "or swipe to start"]);
    if (state === "paused") message(["PAUSED", "Space to resume"]);
    if (state === "over") message(["GAME OVER", "Score " + score, "Enter to play again"]);
    if (state === "won") message(["YOU WIN", "The board is full", "Enter to play again"]);
  }

  // Keyboard
  window.addEventListener("keydown", (e) => {
    if (KEYS[e.key]) {
      e.preventDefault();
      if (state === "ready" || state === "running") steer(KEYS[e.key]);
    } else if (e.key === " " || e.key === "p" || e.key === "P") {
      if (document.activeElement === pauseBtn || document.activeElement === restartBtn) return;
      e.preventDefault();
      togglePause();
    } else if (e.key === "Enter" || e.key === "r" || e.key === "R") {
      if (document.activeElement === pauseBtn || document.activeElement === restartBtn) return;
      reset();
    }
  });

  // Swipe
  let touchStart = null;
  canvas.addEventListener("touchstart", (e) => {
    const t = e.changedTouches[0];
    touchStart = { x: t.clientX, y: t.clientY };
  }, { passive: true });
  canvas.addEventListener("touchend", (e) => {
    if (!touchStart) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStart.x;
    const dy = t.clientY - touchStart.y;
    touchStart = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) {
      if (state === "over" || state === "won") reset();
      return;
    }
    if (state !== "ready" && state !== "running") return;
    if (Math.abs(dx) > Math.abs(dy)) steer(dx > 0 ? "right" : "left");
    else steer(dy > 0 ? "down" : "up");
  }, { passive: true });

  // On-screen pad
  document.querySelectorAll(".pad button").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (state === "ready" || state === "running") steer(btn.dataset.dir);
    });
  });

  pauseBtn.addEventListener("click", togglePause);
  restartBtn.addEventListener("click", reset);

  // Pause automatically when the tab is hidden
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && state === "running") togglePause();
  });

  best = loadBest();
  reset();
})();
