export const SNAKE_GRID_COLS = 18;
export const SNAKE_GRID_ROWS = 18;

const OPPOSITES = { UP: 'DOWN', DOWN: 'UP', LEFT: 'RIGHT', RIGHT: 'LEFT' };

const LEVEL_PROFILES = {
  beginner: { baseMs: 145, minMs: 82, obstacleThreshold: 120, maxObstacles: 3 },
  intermediate: { baseMs: 120, minMs: 72, obstacleThreshold: 80, maxObstacles: 5 },
  pro: { baseMs: 96, minMs: 62, obstacleThreshold: 50, maxObstacles: 6 },
};

export function createSnakeEngine(level = 'beginner') {
  const profile = LEVEL_PROFILES[level] || LEVEL_PROFILES.intermediate;
  const cols = SNAKE_GRID_COLS;
  const rows = SNAKE_GRID_ROWS;

  const initialSnake = [
    { x: 9, y: 10 },
    { x: 8, y: 10 },
    { x: 7, y: 10 },
  ];

  const engine = {
    cols,
    rows,
    profile,
    snake: initialSnake.map((p) => ({ ...p })),
    prevSnake: initialSnake.map((p) => ({ ...p })),
    direction: 'RIGHT',
    dirQueue: [],
    score: 0,
    applesEaten: 0,
    apple: { x: 13, y: 7 },
    bonusGem: null, // { x, y, expiresAt, duration }
    powerUp: null, // { x, y, type: 'shield'|'multiplier'|'slow', expiresAt, duration }
    obstacles: [], // { x, y }
    warningPillar: null, // { x, y, solidAt }
    shieldActive: false,
    shieldGraceTicks: 0,
    multiplierUntil: 0,
    slowUntil: 0,
    boostHeld: false,
    dead: false,
    tickAccumulator: 0,
    tickProgress: 1,
    elapsedMs: 0,
    nextPowerUpMs: 9000,
    events: [], // cleared by renderer/UI each step
  };

  function isCellOccupied(x, y, { includeHeadBuffer = false } = {}) {
    if (engine.snake.some((s) => s.x === x && s.y === y)) return true;
    if (engine.apple && engine.apple.x === x && engine.apple.y === y) return true;
    if (engine.bonusGem && engine.bonusGem.x === x && engine.bonusGem.y === y) return true;
    if (engine.powerUp && engine.powerUp.x === x && engine.powerUp.y === y) return true;
    if (engine.obstacles.some((o) => o.x === x && o.y === y)) return true;
    if (engine.warningPillar && engine.warningPillar.x === x && engine.warningPillar.y === y) return true;
    if (includeHeadBuffer && engine.snake.length) {
      const h = engine.snake[0];
      if (Math.abs(h.x - x) + Math.abs(h.y - y) < 5) return true;
    }
    return false;
  }

  function findFreeCell(opts = {}) {
    const free = [];
    for (let x = 0; x < cols; x++) {
      for (let y = 0; y < rows; y++) {
        // Keep corner cells clear of pillars for smoother turns
        if (opts.avoidWalls && (x <= 1 || y <= 1 || x >= cols - 2 || y >= rows - 2)) continue;
        if (!isCellOccupied(x, y, opts)) free.push({ x, y });
      }
    }
    if (!free.length) return null;
    return free[Math.floor(Math.random() * free.length)];
  }

  function spawnApple() {
    const cell = findFreeCell();
    if (cell) engine.apple = cell;
  }

  function spawnBonusGem() {
    if (engine.bonusGem) return;
    const cell = findFreeCell();
    if (cell) {
      const duration = 8500;
      engine.bonusGem = { ...cell, duration, expiresAt: engine.elapsedMs + duration };
    }
  }

  function spawnPowerUp() {
    if (engine.powerUp) return;
    const cell = findFreeCell();
    if (!cell) return;
    const types = ['shield', 'multiplier', 'slow'];
    const type = types[Math.floor(Math.random() * types.length)];
    const duration = 10000;
    engine.powerUp = { ...cell, type, duration, expiresAt: engine.elapsedMs + duration };
  }

  function maybeScheduleObstacle() {
    if (engine.score < profile.obstacleThreshold) return;
    const targetCount = Math.min(
      profile.maxObstacles,
      1 + Math.floor((engine.score - profile.obstacleThreshold) / 70)
    );
    if (engine.obstacles.length + (engine.warningPillar ? 1 : 0) >= targetCount) return;
    const cell = findFreeCell({ includeHeadBuffer: true, avoidWalls: true });
    if (cell) {
      engine.warningPillar = { ...cell, solidAt: engine.elapsedMs + 2400 };
    }
  }

  function getCurrentStepMs() {
    const speedStep = Math.floor(engine.applesEaten / 2) * 3;
    let ms = Math.max(profile.minMs, profile.baseMs - speedStep);
    if (engine.elapsedMs < engine.slowUntil) {
      ms *= 1.45;
    }
    if (engine.boostHeld) {
      ms *= 0.56;
    }
    return ms;
  }

  function setDirection(newDir) {
    if (!newDir || engine.dead) return;
    const lastPlanned = engine.dirQueue.length ? engine.dirQueue[engine.dirQueue.length - 1] : engine.direction;
    if (newDir !== lastPlanned && OPPOSITES[newDir] !== lastPlanned && engine.dirQueue.length < 2) {
      engine.dirQueue.push(newDir);
    }
  }

  function advanceTick() {
    if (engine.dead) return;
    engine.prevSnake = engine.snake.map((p) => ({ ...p }));

    if (engine.dirQueue.length) {
      engine.direction = engine.dirQueue.shift();
    }

    const head = { ...engine.snake[0] };
    if (engine.direction === 'UP') head.y--;
    if (engine.direction === 'DOWN') head.y++;
    if (engine.direction === 'LEFT') head.x--;
    if (engine.direction === 'RIGHT') head.x++;

    if (engine.shieldGraceTicks > 0) engine.shieldGraceTicks--;

    // Wall check
    const hitWall = head.x < 0 || head.y < 0 || head.x >= cols || head.y >= rows;
    if (hitWall) {
      if (engine.shieldActive) {
        engine.shieldActive = false;
        engine.shieldGraceTicks = 2;
        head.x = (head.x + cols) % cols;
        head.y = (head.y + rows) % rows;
        // Snap prevSnake head on wrap to avoid stretching across board
        engine.prevSnake[0] = { ...head };
        engine.events.push({ type: 'shieldSave', x: head.x, y: head.y, reason: 'wall' });
      } else {
        engine.dead = true;
        engine.events.push({ type: 'die', x: engine.snake[0].x, y: engine.snake[0].y, reason: 'wall' });
        return;
      }
    }

    // Obstacle check
    const hitObstacle = engine.obstacles.some((o) => o.x === head.x && o.y === head.y);
    if (hitObstacle) {
      if (engine.shieldActive || engine.shieldGraceTicks > 0) {
        if (engine.shieldActive) {
          engine.shieldActive = false;
          engine.shieldGraceTicks = 2;
          engine.events.push({ type: 'shieldSave', x: head.x, y: head.y, reason: 'obstacle' });
        }
      } else {
        engine.dead = true;
        engine.events.push({ type: 'die', x: head.x, y: head.y, reason: 'obstacle' });
        return;
      }
    }

    const willEatApple = engine.apple && head.x === engine.apple.x && head.y === engine.apple.y;
    const willEatBonus = engine.bonusGem && head.x === engine.bonusGem.x && head.y === engine.bonusGem.y;
    const bodyToCheck = willEatApple || willEatBonus ? engine.snake : engine.snake.slice(0, -1);

    const hitSelf = bodyToCheck.some((part) => part.x === head.x && part.y === head.y);
    if (hitSelf) {
      if (engine.shieldActive || engine.shieldGraceTicks > 0) {
        if (engine.shieldActive) {
          engine.shieldActive = false;
          engine.shieldGraceTicks = 2;
          engine.events.push({ type: 'shieldSave', x: head.x, y: head.y, reason: 'self' });
        }
      } else {
        engine.dead = true;
        engine.events.push({ type: 'die', x: head.x, y: head.y, reason: 'self' });
        return;
      }
    }

    engine.snake.unshift(head);

    const mult = engine.elapsedMs < engine.multiplierUntil ? 2 : 1;

    if (willEatApple) {
      const pts = 10 * mult;
      engine.score += pts;
      engine.applesEaten += 1;
      engine.events.push({ type: 'eatApple', x: head.x, y: head.y, pts });
      spawnApple();
      if (engine.applesEaten % 5 === 0) {
        spawnBonusGem();
      }
      maybeScheduleObstacle();
    } else if (willEatBonus) {
      const pts = 30 * mult;
      engine.score += pts;
      engine.events.push({ type: 'eatBonus', x: head.x, y: head.y, pts });
      engine.bonusGem = null;
    } else {
      engine.snake.pop();
    }

    // Power-up collection
    if (engine.powerUp && head.x === engine.powerUp.x && head.y === engine.powerUp.y) {
      const puType = engine.powerUp.type;
      if (puType === 'shield') {
        engine.shieldActive = true;
      } else if (puType === 'multiplier') {
        engine.multiplierUntil = engine.elapsedMs + 9000;
      } else if (puType === 'slow') {
        engine.slowUntil = engine.elapsedMs + 7000;
      }
      engine.events.push({ type: 'powerup', x: head.x, y: head.y, puType });
      engine.powerUp = null;
    }
  }

  function stepFrame(deltaMs) {
    if (engine.dead) return;
    engine.elapsedMs += deltaMs;

    if (engine.bonusGem && engine.elapsedMs >= engine.bonusGem.expiresAt) {
      engine.bonusGem = null;
    }
    if (engine.powerUp && engine.elapsedMs >= engine.powerUp.expiresAt) {
      engine.powerUp = null;
    }
    if (engine.elapsedMs >= engine.nextPowerUpMs) {
      spawnPowerUp();
      engine.nextPowerUpMs = engine.elapsedMs + 13000 + Math.random() * 5000;
    }
    if (engine.warningPillar && engine.elapsedMs >= engine.warningPillar.solidAt) {
      const { x, y } = engine.warningPillar;
      engine.warningPillar = null;
      if (!engine.snake.some((s) => s.x === x && s.y === y)) {
        engine.obstacles.push({ x, y });
        engine.events.push({ type: 'pillarRise', x, y });
      }
    }

    const stepMs = getCurrentStepMs();
    engine.tickAccumulator += deltaMs;
    while (engine.tickAccumulator >= stepMs && !engine.dead) {
      engine.tickAccumulator -= stepMs;
      advanceTick();
    }
    engine.tickProgress = engine.dead ? 1 : Math.min(1, engine.tickAccumulator / stepMs);
  }

  // Initial food placement away from initial snake
  spawnApple();

  return {
    engine,
    setDirection,
    stepFrame,
    getCurrentStepMs,
    setBoost: (held) => {
      engine.boostHeld = Boolean(held);
    },
    consumeEvents: () => {
      if (!engine.events.length) return [];
      const copy = [...engine.events];
      engine.events.length = 0;
      return copy;
    },
  };
}
