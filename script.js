const ROWS = 8;
const COLS = 5;
const PIECE_IMAGES = {
  blue_ram: "assets/blue_ram.png", blue_biz: "assets/blue_biz.png", blue_tor: "assets/blue_tor.png", blue_xor: "assets/blue_xor.png", blue_sau: "assets/blue_sau.png",
  red_ram: "assets/red_ram.png", red_biz: "assets/red_biz.png", red_tor: "assets/red_tor.png", red_xor: "assets/red_xor.png", red_sau: "assets/red_sau.png"
};

const PIECE_POINTS = { ram: 1, biz: 3, tor: 5, xor: 5, sau: 0 };

let board, currentPlayer, selected, legalMoves, gameOver, halfMoves, fullTurns, flipped, moveHistory, scores;

function makePiece(type, color, dir = 0) {
  return { type, color, dir, id: `${color}_${type}_${Math.random().toString(36).slice(2)}` };
}

function initialBoard() {
  const b = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  b[0] = [makePiece("tor", "red"), makePiece("biz", "red"), makePiece("sau", "red"), makePiece("biz", "red"), makePiece("xor", "red")];
  for (let c = 0; c < COLS; c++) b[1][c] = makePiece("ram", "red", 1);
  for (let c = 0; c < COLS; c++) b[6][c] = makePiece("ram", "blue", -1);
  b[7] = [makePiece("xor", "blue"), makePiece("biz", "blue"), makePiece("sau", "blue"), makePiece("biz", "blue"), makePiece("tor", "blue")];
  return b;
}

function resetGame() {
  board = initialBoard();
  currentPlayer = "blue";
  selected = null;
  legalMoves = [];
  gameOver = false;
  halfMoves = 0;
  fullTurns = 0;
  flipped = false;
  moveHistory = [];
  scores = { blue: 0, red: 0 };
  render();
}

function inBounds(r, c) { return r >= 0 && r < ROWS && c >= 0 && c < COLS; }
function opponent(color) { return color === "blue" ? "red" : "blue"; }
function posName(r, c) { return `${String.fromCharCode(65 + c)}${ROWS - r}`; }

function isPathClear(fr, fc, tr, tc) {
  const dr = Math.sign(tr - fr);
  const dc = Math.sign(tc - fc);
  let r = fr + dr, c = fc + dc;
  while (r !== tr || c !== tc) {
    if (board[r][c]) return false;
    r += dr; c += dc;
  }
  return true;
}

function addIfLegal(moves, r, c, piece) {
  if (!inBounds(r, c)) return;
  const target = board[r][c];
  if (!target || target.color !== piece.color) moves.push({ r, c, capture: Boolean(target) });
}

function getLegalMoves(r, c) {
  const piece = board[r][c];
  if (!piece || gameOver) return [];
  const moves = [];

  if (piece.type === "ram") {
    addIfLegal(moves, r + piece.dir, c, piece);
  }

  if (piece.type === "biz") {
    [[3,2],[3,-2],[-3,2],[-3,-2],[2,3],[2,-3],[-2,3],[-2,-3]].forEach(([dr, dc]) => addIfLegal(moves, r + dr, c + dc, piece));
  }

  if (piece.type === "tor" || piece.type === "xor") {
    const dirs = piece.type === "tor" ? [[1,0],[-1,0],[0,1],[0,-1]] : [[1,1],[1,-1],[-1,1],[-1,-1]];
    dirs.forEach(([dr, dc]) => {
      let nr = r + dr, nc = c + dc;
      while (inBounds(nr, nc)) {
        const target = board[nr][nc];
        if (!target) moves.push({ r: nr, c: nc, capture: false });
        else {
          if (target.color !== piece.color) moves.push({ r: nr, c: nc, capture: true });
          break;
        }
        nr += dr; nc += dc;
      }
    });
  }

  if (piece.type === "sau") {
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (dr || dc) addIfLegal(moves, r + dr, c + dc, piece);
  }
  return moves;
}

function transformTorXor() {
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const p = board[r][c];
      if (!p) continue;
      if (p.type === "tor") p.type = "xor";
      else if (p.type === "xor") p.type = "tor";
    }
  }
  moveHistory.unshift("All Tor and Xor pieces transformed.");
}

function movePiece(fr, fc, tr, tc) {
  const piece = board[fr][fc];
  const captured = board[tr][tc];
  if (captured) scores[piece.color] += PIECE_POINTS[captured.type] || 0;
  board[tr][tc] = piece;
  board[fr][fc] = null;

  if (piece.type === "ram" && (tr === 0 || tr === ROWS - 1)) piece.dir *= -1;

  const pointsText = captured && captured.type !== "sau" ? ` (+${PIECE_POINTS[captured.type]} pts)` : "";
  moveHistory.unshift(`${piece.color.toUpperCase()} ${piece.type.toUpperCase()}: ${posName(fr, fc)} to ${posName(tr, tc)}${captured ? `, captured ${captured.type.toUpperCase()}${pointsText}` : ""}`);

  if (captured?.type === "sau") {
    gameOver = true;
    selected = null;
    legalMoves = [];
    render();
    return;
  }

  halfMoves += 1;
  if (halfMoves % 2 === 0) fullTurns += 1;
  if (fullTurns > 0 && fullTurns % 2 === 0 && halfMoves % 2 === 0) transformTorXor();
  currentPlayer = opponent(currentPlayer);
  selected = null;
  legalMoves = [];
  render();
}

function handleSquareClick(r, c) {
  if (gameOver) return;
  const piece = board[r][c];

  if (selected && legalMoves.some(m => m.r === r && m.c === c)) {
    movePiece(selected.r, selected.c, r, c);
    return;
  }

  if (piece && piece.color === currentPlayer) {
    selected = { r, c };
    legalMoves = getLegalMoves(r, c);
  } else {
    selected = null;
    legalMoves = [];
  }
  render();
}

function render() {
  const boardEl = document.getElementById("board");
  boardEl.innerHTML = "";
  const squares = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) squares.push({ r, c });
  if (flipped) squares.reverse();

  squares.forEach(({ r, c }) => {
    const sq = document.createElement("button");
    sq.className = `square ${(r + c) % 2 ? "dark" : ""}`;
    sq.setAttribute("aria-label", posName(r, c));
    sq.dataset.pos = posName(r, c);
    const legal = legalMoves.find(m => m.r === r && m.c === c);
    if (selected?.r === r && selected?.c === c) sq.classList.add("selected");
    if (legal) sq.classList.add(legal.capture ? "capture" : "legal");
    sq.addEventListener("click", () => handleSquareClick(r, c));

    const piece = board[r][c];
    if (piece) {
      const img = document.createElement("img");
      img.className = "piece";
      img.src = PIECE_IMAGES[`${piece.color}_${piece.type}`];
      img.alt = `${piece.color} ${piece.type}`;
      sq.appendChild(img);
    }
    boardEl.appendChild(sq);
  });

  const winner = gameOver ? opponent(currentPlayer) : null;
  const status = document.getElementById("status");
  status.textContent = gameOver ? `${winner.toUpperCase()} wins by capturing the Sau!` : `${currentPlayer.toUpperCase()} to move`;
  status.className = gameOver ? "win" : "";
  document.getElementById("miniStatus").textContent = gameOver ? `${winner.toUpperCase()} wins` : `${currentPlayer.toUpperCase()} to move`;
  document.getElementById("turnInfo").textContent = `Full turns completed: ${fullTurns}`;
  document.getElementById("blueScore").textContent = scores.blue;
  document.getElementById("redScore").textContent = scores.red;

  if (selected) {
    const selectedPiece = board[selected.r][selected.c];
    document.getElementById("selectedInfo").textContent = `${selectedPiece.color.toUpperCase()} ${selectedPiece.type.toUpperCase()} at ${posName(selected.r, selected.c)}`;
    const movesText = legalMoves.length
      ? legalMoves.map(m => `${posName(m.r, m.c)}${m.capture ? " capture" : ""}`).join(", ")
      : "No legal moves available for this piece.";
    document.getElementById("legalMoveInfo").textContent = movesText;
  } else {
    document.getElementById("selectedInfo").textContent = "None";
    document.getElementById("legalMoveInfo").textContent = gameOver ? "Game over. Start a new game to play again." : "Select a piece to view available moves.";
  }

  document.getElementById("history").innerHTML = moveHistory.map(item => `<li>${item}</li>`).join("");
}

document.getElementById("newGameBtn").addEventListener("click", resetGame);
document.getElementById("flipBtn").addEventListener("click", () => { flipped = !flipped; render(); });
resetGame();
