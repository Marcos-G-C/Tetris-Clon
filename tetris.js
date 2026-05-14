const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('nextCanvas');
const nextCtx = nextCanvas.getContext('2d');

const COLS = 10;
const ROWS = 20;
const BLOCK_SIZE = canvas.width / COLS;

const COLORS = [
  null, '#00f0f0', '#f0f000', '#a000f0',
  '#00f000', '#f0a000', '#0000f0', '#f00000'
];

const PIECES = [
  null,
  { shape: [[1,1,1,1]] },
  { shape: [[1,1],[1,1]] },
  { shape: [[0,1,0],[1,1,1]] },
  { shape: [[0,1,1],[1,1,0]] },
  { shape: [[1,1,0],[0,1,1]] },
  { shape: [[1,0,0],[1,1,1]] },
  { shape: [[0,0,1],[1,1,1]] }
];

let board = [];
let score = 0;
let level = 1;
let piece = null;
let nextPiece = null;
let gameOver = false;
let paused = false;
let dropInterval = null;
let animFrame = null;
let gameRunning = false;

const scoreEl = document.getElementById('score');
const levelEl = document.getElementById('level');
const finalScoreEl = document.getElementById('finalScore');
const gameOverOverlay = document.getElementById('gameOverOverlay');
const startBtn = document.getElementById('startBtn');
const restartBtn = document.getElementById('restartBtn');

function createBoard() {
  board = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
}

function randomPiece() {
  const type = Math.floor(Math.random() * 7) + 1;
  return {
    type: type,
    shape: PIECES[type].shape.map(row => [...row]),
    x: Math.floor((COLS - PIECES[type].shape[0].length) / 2),
    y: 0
  };
}

function rotateMatrix(matrix) {
  const n = matrix.length;
  const m = matrix[0].length;
  const rotated = Array.from({ length: m }, () => Array(n).fill(0));
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < m; c++) {
      rotated[c][n - 1 - r] = matrix[r][c];
    }
  }
  return rotated;
}

function collision(shape, offsetX, offsetY) {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (shape[r][c]) {
        const x = offsetX + c;
        const y = offsetY + r;
        if (x < 0 || x >= COLS || y >= ROWS || y < 0) return true;
        if (y >= 0 && board[y][x]) return true;
      }
    }
  }
  return false;
}

function merge() {
  for (let r = 0; r < piece.shape.length; r++) {
    for (let c = 0; c < piece.shape[r].length; c++) {
      if (piece.shape[r][c]) {
        const y = piece.y + r;
        const x = piece.x + c;
        if (y >= 0) board[y][x] = piece.type;
      }
    }
  }
}

function clearLines() {
  let cleared = 0;
  for (let r = ROWS - 1; r >= 0; ) {
    if (board[r].every(v => v !== 0)) {
      board.splice(r, 1);
      board.unshift(Array(COLS).fill(0));
      cleared++;
    } else {
      r--;
    }
  }
  if (cleared > 0) {
    const points = [0, 100, 300, 500, 800];
    score += points[Math.min(cleared, 4)] * level;
    level = Math.floor(score / 1000) + 1;
    updateUI();
    adjustDropSpeed();
  }
}

function adjustDropSpeed() {
  if (dropInterval) {
    clearInterval(dropInterval);
    dropInterval = null;
  }
  if (gameRunning && !paused && !gameOver) {
    const speed = Math.max(100, 800 - (level - 1) * 70);
    dropInterval = setInterval(() => { if (!paused) drop(); }, speed);
  }
}

function drop() {
  if (!piece || gameOver || paused) return;
  if (!collision(piece.shape, piece.x, piece.y + 1)) {
    piece.y++;
  } else {
    merge();
    clearLines();
    spawnNewPiece();
  }
  draw();
}

function moveLeft() {
  if (!piece || gameOver || paused) return;
  if (!collision(piece.shape, piece.x - 1, piece.y)) {
    piece.x--;
    draw();
  }
}

function moveRight() {
  if (!piece || gameOver || paused) return;
  if (!collision(piece.shape, piece.x + 1, piece.y)) {
    piece.x++;
    draw();
  }
}

function rotate() {
  if (!piece || gameOver || paused) return;
  const rotated = rotateMatrix(piece.shape);
  if (!collision(rotated, piece.x, piece.y)) {
    piece.shape = rotated;
  } else {
    if (!collision(rotated, piece.x - 1, piece.y)) {
      piece.shape = rotated;
      piece.x--;
    } else if (!collision(rotated, piece.x + 1, piece.y)) {
      piece.shape = rotated;
      piece.x++;
    }
  }
  draw();
}

function hardDrop() {
  if (!piece || gameOver || paused) return;
  while (!collision(piece.shape, piece.x, piece.y + 1)) {
    piece.y++;
  }
  merge();
  clearLines();
  spawnNewPiece();
  draw();
}

function spawnNewPiece() {
  piece = nextPiece || randomPiece();
  nextPiece = randomPiece();
  drawNext();
  if (collision(piece.shape, piece.x, piece.y)) {
    gameOver = true;
    finalScoreEl.textContent = score;
    gameOverOverlay.classList.remove('hidden');
    if (dropInterval) { clearInterval(dropInterval); dropInterval = null; }
    return;
  }
  adjustDropSpeed();
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (board[r][c]) {
        drawBlock(ctx, c, r, board[r][c]);
      }
    }
  }

  if (piece) {
    for (let r = 0; r < piece.shape.length; r++) {
      for (let c = 0; c < piece.shape[r].length; c++) {
        if (piece.shape[r][c]) {
          drawBlock(ctx, piece.x + c, piece.y + r, piece.type);
        }
      }
    }
  }

  ctx.strokeStyle = '#1a1a3e';
  ctx.lineWidth = 0.5;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      ctx.strokeRect(c * BLOCK_SIZE, r * BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);
    }
  }
}

function drawBlock(context, x, y, type) {
  const color = COLORS[type];
  context.fillStyle = color;
  context.fillRect(x * BLOCK_SIZE, y * BLOCK_SIZE, BLOCK_SIZE - 1, BLOCK_SIZE - 1);

  context.fillStyle = 'rgba(255,255,255,0.2)';
  context.fillRect(x * BLOCK_SIZE, y * BLOCK_SIZE, BLOCK_SIZE - 1, 4);
  context.fillRect(x * BLOCK_SIZE, y * BLOCK_SIZE, 4, BLOCK_SIZE - 1);

  context.fillStyle = 'rgba(0,0,0,0.3)';
  context.fillRect(x * BLOCK_SIZE + BLOCK_SIZE - 5, y * BLOCK_SIZE, 4, BLOCK_SIZE - 1);
  context.fillRect(x * BLOCK_SIZE, y * BLOCK_SIZE + BLOCK_SIZE - 5, BLOCK_SIZE - 1, 4);
}

function drawNext() {
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  if (!nextPiece) return;
  const shape = nextPiece.shape;
  const bSize = 24;
  const cols = shape[0].length;
  const rows = shape.length;
  const offX = (nextCanvas.width - cols * bSize) / 2;
  const offY = (nextCanvas.height - rows * bSize) / 2;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (shape[r][c]) {
        const color = COLORS[nextPiece.type];
        nextCtx.fillStyle = color;
        nextCtx.fillRect(offX + c * bSize, offY + r * bSize, bSize - 1, bSize - 1);

        nextCtx.fillStyle = 'rgba(255,255,255,0.2)';
        nextCtx.fillRect(offX + c * bSize, offY + r * bSize, bSize - 1, 3);
        nextCtx.fillRect(offX + c * bSize, offY + r * bSize, 3, bSize - 1);

        nextCtx.fillStyle = 'rgba(0,0,0,0.3)';
        nextCtx.fillRect(offX + c * bSize + bSize - 4, offY + r * bSize, 3, bSize - 1);
        nextCtx.fillRect(offX + c * bSize, offY + r * bSize + bSize - 4, bSize - 1, 3);
      }
    }
  }
}

function updateUI() {
  scoreEl.textContent = score;
  levelEl.textContent = level;
}

function startGame() {
  if (gameRunning) return;
  gameRunning = true;
  gameOver = false;
  paused = false;
  score = 0;
  level = 1;
  gameOverOverlay.classList.add('hidden');
  createBoard();
  updateUI();
  nextPiece = randomPiece();
  spawnNewPiece();
  adjustDropSpeed();
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft') { e.preventDefault(); moveLeft(); }
  if (e.key === 'ArrowRight') { e.preventDefault(); moveRight(); }
  if (e.key === 'ArrowDown') { e.preventDefault(); drop(); }
  if (e.key === 'ArrowUp') { e.preventDefault(); rotate(); }
  if (e.key === ' ') { e.preventDefault(); hardDrop(); }
  if (e.key === 'p' || e.key === 'P') {
    paused = !paused;
    adjustDropSpeed();
  }
});

startBtn.addEventListener('click', startGame);
restartBtn.addEventListener('click', startGame);

createBoard();
draw();
drawNext();
