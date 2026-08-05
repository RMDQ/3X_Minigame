// ═══════════════════════════════════════════════════════════
//  Mission 3X — App Logic
// ═══════════════════════════════════════════════════════════

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getDatabase, ref, set, get, update, remove, onValue }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

// ── Init Firebase ──────────────────────────────────────────
let db = null;
try {
  const firebaseApp = initializeApp(window.FIREBASE_CONFIG);
  db = getDatabase(firebaseApp);
} catch (e) {
  console.warn("Firebase init failed — running in offline/demo mode.", e);
}

// ── Default tile layout (from board image) ─────────────────
const DEFAULT_TILES = {
  boost: [2, 6, 14, 22, 30, 37, 45, 55, 63, 71, 84, 90, 96, 115, 124, 136, 145, 148],
  block: [18, 25, 31, 36, 41, 44, 48, 51, 53, 59, 61, 66, 70, 76, 81, 87, 92, 101, 106, 113, 120, 122, 135, 141],
  treasure: [8, 26, 34, 42, 52, 58, 68, 78, 89, 94, 99, 111],
  // challenge: [11, 22, 40, 46, 48, 73, 82, 97, 99, 108, 116, 118, 130, 137, 140],
};

// ── Card Decks ─────────────────────────────────────────────
const DEFAULT_CARDS = {
  treasure: [
    "获得5、10、15金币",
    "免费获得一次普通骰",
    "免费获得一次黄金骰（任意数字）",
    "半价购买骰子",
    "获得重掷卡一张",
    "获得加速卡一张（+3、+5、+1）",
    "获得保护卡一张",
    "下一次阻碍格无效",
    "掷骰结果+2（不能分开用）",
  ],
  // challenge: [
  //   "语言——全组一起背诵裁判选的经文",
  //   "语言——说出所有保罗书信",
  //   "语言——说出耶稣十二门徒其中10位",
  //   "语言——说出任意8个以色列支派",
  //   "语言——说出圣灵的果子",
  //   "语言——说出十诫其中8条",
  //   "语言——说出十灾其中8个",
  //   "语言——全员一起背使徒信经",
  //   "动作——全组完成10个波比跳",
  //   "动作——全组单脚站立30秒",
  //   "动作——全组一起唱营会主题歌",
  //   "动作——全组30秒内吃10个榴莲糖（不能吐出来）",
  //   "动作——全组30秒内喝完10杯苦瓜汁（不能吐出来）",
  //   "动作——全组30秒内吃10个 缺牙齿（辣的款）",
  //   "动作——全组累积投壶5/10个以上（每人一次）",
  //   "动作——掷骰子三次，累积11分以上通过挑战",
  //   "npc挑战——每个人轮流和裁判来三次“一二三 看这边”，六个人以上获胜即可停留在该棋子",
  //   "npc挑战——和裁判进行数字比大小（7/10通过）"
  // ]
};

// ── Market Catalog ─────────────────────────────────────────
const DEFAULT_MARKET = [
  { icon: "🎲", name: "普通骰子", price: 7, desc: "掷一次普通骰子，按照1至6点移动棋子。" },
  { icon: "🎯", name: "黄金骰", price: 12, desc: "自由指定本次移动点数，范围为1至6点。" },
  { icon: "🍀", name: "幸运重掷卡", price: 5, desc: "普通骰子结果不满意时，可以重新掷一次，并必须接受第二次结果。" },
  { icon: "⚡", name: "加速卡（＋2）", price: 5, desc: "本次移动额外增加2格，可与普通骰子或黄金骰搭配使用。" },
  { icon: "🛡️", name: "保护卡", price: 8, desc: "抵消一次阻碍格或其他负面事件效果。" }
];

// ── Avatar color presets ───────────────────────────────────
const COLOR_PRESETS = [
  "#00e5ff", "#00ff88", "#ff2244", "#ffc700", "#cc44ff",
  "#ff6600", "#ff44aa", "#44aaff", "#ffffff", "#aaffcc",
];

// ── State ──────────────────────────────────────────────────
let isAdmin = false;
let isOffline = false; // true when Firebase is unreachable
let players = {};     // { id: { name, color, position, coins, avatarType, avatarValue } }
let tileLayout = { ...DEFAULT_TILES };
let cardDecks = { ...DEFAULT_CARDS};
let marketItems = JSON.parse(JSON.stringify(DEFAULT_MARKET));
let localLogs = [];   // for local fallback in offline mode
let editingPlayerId = null; // for add/edit modal
let movingPlayerId = null;
let deletingPlayerId = null;
const hiddenCoins = {};

// ── DOM refs ───────────────────────────────────────────────
const boardEl = document.getElementById("board");
const boardWrapper = document.querySelector(".board-wrapper");
const adminPanel = document.getElementById("admin-panel");
const viewBadge = document.getElementById("view-badge");
const adminToggleBtn = document.getElementById("admin-toggle-btn");
const adminLogoutBtn = document.getElementById("admin-logout-btn");
const playerListEl = document.getElementById("player-list");
const logsSectionContainer = document.getElementById("logs-section-container");

// Login modal
const loginModal = document.getElementById("login-modal");
const passphraseInput = document.getElementById("passphrase-input");
const loginError = document.getElementById("login-error");
const loginCancelBtn = document.getElementById("login-cancel-btn");
const loginConfirmBtn = document.getElementById("login-confirm-btn");

// Player modal
const playerModal = document.getElementById("player-modal");
const playerModalTitle = document.getElementById("player-modal-title");
const playerNameInput = document.getElementById("player-name-input");
const playerColorInput = document.getElementById("player-color-input");
const colorPresetsEl = document.getElementById("color-presets");
const playerPosInput = document.getElementById("player-pos-input");
const playerCoinsInput = document.getElementById("player-coins-input");
const playerCancelBtn = document.getElementById("player-cancel-btn");
const playerConfirmBtn = document.getElementById("player-confirm-btn");
const avatarEmojiRow = document.getElementById("avatar-emoji-row");
const avatarImageRow = document.getElementById("avatar-image-row");
const avatarEmojiInput = document.getElementById("avatar-emoji-input");
const avatarImageInput = document.getElementById("avatar-image-input");

// Move modal
const moveModal = document.getElementById("move-modal");
const movePlayerName = document.getElementById("move-player-name");
const movePosInput = document.getElementById("move-pos-input");
const moveCancelBtn = document.getElementById("move-cancel-btn");
const moveConfirmBtn = document.getElementById("move-confirm-btn");

// Delete modal
const deleteModal = document.getElementById("delete-modal");
const deletePlayerName = document.getElementById("delete-player-name");
const deleteCancelBtn = document.getElementById("delete-cancel-btn");
const deleteConfirmBtn = document.getElementById("delete-confirm-btn");

// Effect modal
const effectConfirmModal = document.getElementById("effect-confirm-modal");
const effectModalContainer = document.getElementById("effect-modal-container");
const effectTitle = document.getElementById("effect-title");
const effectMessage = document.getElementById("effect-message");
const effectCancelBtn = document.getElementById("effect-cancel-btn");
const effectConfirmBtn = document.getElementById("effect-confirm-btn");
const cardDrawCloseBtn = document.getElementById("card-draw-close-btn");

// Tile editor
const editBoost = document.getElementById("edit-boost");
const editBlock = document.getElementById("edit-block");
const editTreasure = document.getElementById("edit-treasure");
// const editChallenge = document.getElementById("edit-challenge");
const saveTilesBtn = document.getElementById("save-tiles-btn");
const resetGameBtn = document.getElementById("reset-game-btn");
const addPlayerBtn = document.getElementById("add-player-btn");

// Card editor
const editTreasureCards = document.getElementById("edit-treasure-cards");
// const editChallengeCards = document.getElementById("edit-challenge-cards");
const saveCardsBtn = document.getElementById("save-cards-btn");


// Market editor
const marketEditorList = document.getElementById("market-editor-list");
const saveMarketBtn = document.getElementById("save-market-btn");

// Inventory modal
const inventoryModal = document.getElementById("inventory-modal");
const inventoryPlayerName = document.getElementById("inventory-player-name");
const inventoryList = document.getElementById("inventory-list");
const inventoryCloseBtn = document.getElementById("inventory-close-btn");

// Market modal
const marketModal = document.getElementById("market-modal");
const marketPlayerName = document.getElementById("market-player-name");
const marketPlayerCoins = document.getElementById("market-player-coins");
const marketList = document.getElementById("market-list");
const marketCloseBtn = document.getElementById("market-close-btn");

// ══════════════════════════════════════════════════════════
//  BOARD RENDERING
// ══════════════════════════════════════════════════════════

function getTileType(num) {
  if (tileLayout.boost.includes(num)) { return "boost"; }
  if (tileLayout.block.includes(num)) { return "block"; }
  if (tileLayout.treasure.includes(num)) { return "treasure"; }
  // if (tileLayout.challenge.includes(num)) { return "challenge"; }
  return "basic";
}

// Build the physical column index for a tile given its row direction
// Row 1 (1-20): L→R  → col 1..20 in grid columns 2..21
// Row 2 (21-40): R→L → tile 40 at col 2, tile 21 at col 21
// etc.
function tileGridPosition(num) {
  const row = Math.ceil(num / 15);         // 1-12
  const offset = (num - 1) % 15;             // 0-14 within the row
  const ltr = (row % 2 === 1);            // odd rows go left→right
  const col = ltr ? offset + 2 : 16 - offset; // grid col (1-indexed; col 1 = start/finish cap & even row indicators, col 27 = odd row indicators)
  return { row, col };
}

function buildBoard() {
  boardEl.innerHTML = "";

  // Helper to place a cell at a specific grid position
  function place(el, row, col) {
    el.style.gridRow = row;
    el.style.gridColumn = col;
    boardEl.appendChild(el);
  }

  // ── Start cap (row 1, col 1) ──
  const startEl = document.createElement("div");
  startEl.className = "tile tile-start";
  startEl.innerHTML = `<span class="cap-label">START</span><span class="cap-arrows">>>>></span>`;
  place(startEl, 1, 1);

  // ── Finish cap (row 10, col 1) ──
  const finishEl = document.createElement("div");
  finishEl.className = "tile tile-finish";
  finishEl.innerHTML = `<span class="cap-number">180</span><span class="cap-label">FINISH</span>`;
  place(finishEl, 12, 1);

  // ── Corner arrows between rows ──
  const corners = [
    { row: 1, col: 17, arrow: "↓" },  // end of row 1 (right side)
    { row: 2, col: 1, arrow: "↓" },   // end of row 2 (left side)
    { row: 3, col: 17, arrow: "↓" },  // end of row 3 (right side)
    { row: 4, col: 1, arrow: "↓" },   // end of row 4 (left side)
    { row: 5, col: 17, arrow: "↓" },  // end of row 5 (right side)
    { row: 6, col: 1, arrow: "↓" },   // end of row 6 (left side)
    { row: 7, col: 17, arrow: "↓" },  // end of row 7 (right side)
    { row: 8, col: 1, arrow: "↓" },   // end of row 8 (left side)
    { row: 9, col: 17, arrow: "↓" },  // end of row 9 (right side)
    { row: 10, col: 1, arrow: "↓" },  // end of row 10 (left side)
    { row: 11, col: 17, arrow: "↓" },  // end of row 11 (right side)
  ];
  corners.forEach(({ row, col, arrow }) => {
    const el = document.createElement("div");
    el.className = "tile tile-corner";
    el.innerHTML = `<span class="corner-arrow">${arrow}</span>`;
    place(el, row, col);
  });

  // ── 180 tiles ──
  for (let n = 1; n <= 180; n++) {
    const type = getTileType(n);
    const { row, col } = tileGridPosition(n);

    const el = document.createElement("div");
    el.className = `tile tile-${type}`;
    el.dataset.tile = n;

    let iconHtml = "";
    if (type === "boost") {
      const jump = getTileJump(n, type);
      const valStr = jump >= 0 ? `+${jump}` : `${jump}`;
      iconHtml = `<span class="tile-icon">»</span><span class="tile-jump-badge">${valStr}</span>`;
    } else if (type === "block") {
      const jump = getTileJump(n, type);
      const valStr = jump >= 0 ? `+${jump}` : `${jump}`;
      iconHtml = `<span class="tile-icon">🚧</span><span class="tile-jump-badge">${valStr}</span>`;
    } else if (type === "treasure") {
      iconHtml = `<span class="tile-icon"><img src="treasure_chest.png" alt="Treasure" class="custom-png-icon" /></span>`;
    // } else if (type === "challenge") {
    //   iconHtml = `<span class="tile-icon">⚔️</span>`;
    }

    el.innerHTML = `<span class="tile-number">${n}</span>${iconHtml}<div class="token-stack"></div>`;
    place(el, row, col);
  }

  // Place tokens
  renderTokens();
}

// ══════════════════════════════════════════════════════════
//  TOKEN RENDERING
// ══════════════════════════════════════════════════════════

function renderTokens() {
  // Clear all stacks
  document.querySelectorAll(".token-stack").forEach(el => { el.innerHTML = ""; el.classList.remove("stacked"); });

  const byTile = {};
  Object.entries(players).forEach(([id, p]) => {
    const pos = p.position ?? 1;
    if (!byTile[pos]) { byTile[pos] = []; }
    byTile[pos].push({ id, ...p });
  });

  Object.entries(byTile).forEach(([pos, list]) => {
    const tileEl = boardEl.querySelector(`[data-tile="${pos}"]`);
    if (!tileEl) { return; }
    const stack = tileEl.querySelector(".token-stack");
    if (list.length > 1) { stack.classList.add("stacked"); }

    const maxVisible = 2;
    const visibleList = list.slice(0, maxVisible);
    const overflowList = list.slice(maxVisible);

    visibleList.forEach(p => {
      const token = document.createElement("div");
      token.className = "token";
      token.style.background = p.color || "#00e5ff";
      token.style.color = contrastColor(p.color || "#00e5ff");

      let inner = "";
      if (p.avatarType === "image" && p.avatarValue) {
        inner = `<img src="${escapeAttr(p.avatarValue)}" alt="${escapeAttr(p.name)}" onerror="this.style.display='none'" />`;
      } else if (p.avatarType === "emoji" && p.avatarValue) {
        inner = `<span style="font-size:1rem;line-height:1">${p.avatarValue}</span>`;
      } else {
        inner = initials(p.name);
      }
      token.innerHTML = `${inner}<div class="token-tooltip">${escapeHtml(p.name)} · Tile ${pos} · 🪙 ${p.coins ?? 0}</div>`;
      stack.appendChild(token);
    });

    if (overflowList.length > 0) {
      const overflowToken = document.createElement("div");
      overflowToken.className = "token token-overflow";
      const remainingNames = overflowList.map(p => p.name).join(", ");
      overflowToken.innerHTML = `+${overflowList.length}<div class="token-tooltip">+${overflowList.length} more: ${escapeHtml(remainingNames)}</div>`;
      stack.appendChild(overflowToken);
    }
  });
}

// ══════════════════════════════════════════════════════════
//  FIREBASE LISTENERS
// ══════════════════════════════════════════════════════════

function startListeners() {
  if (!db || isOffline) { return; }

  // Players
  onValue(ref(db, "players"), snap => {
    players = snap.val() ?? {};
    renderTokens();
    renderLeaderboard();
    if (isAdmin) { renderAdminPlayerList(); }
  });

  // Tile layout — only rebuild when Firebase returns real data
  onValue(ref(db, "tileLayout"), snap => {
    const data = snap.val();
    if (data) {
      tileLayout = {
        boost: data.boost ?? DEFAULT_TILES.boost,
        block: data.block ?? DEFAULT_TILES.block,
        treasure: data.treasure ?? DEFAULT_TILES.treasure,
        // challenge: data.challenge ?? DEFAULT_TILES.challenge,
      };
      buildBoard();
      if (isAdmin) { populateTileEditor(); }
    }
  });

  // Logs listener
  onValue(ref(db, "logs"), snap => {
    const data = snap.val() ?? {};
    const logList = Object.values(data).sort((a, b) => a.timestamp - b.timestamp);
    renderLogs(logList);
  });

  // Card Decks listeners
  onValue(ref(db, "cardDecks"), snap => {
    const data = snap.val();
    if (data) {
      cardDecks = {
        treasure: data.treasure ?? DEFAULT_CARDS.treasure,
        // challenge: data.challenge ?? DEFAULT_CARDS.challenge,
      };
      if (isAdmin) { populateCardEditor(); }
    }
  });

  // Market items listener
  onValue(ref(db, "marketItems"), snap => {
    const data = snap.val();
    if (data) {
      marketItems = data;
    } else {
      marketItems = JSON.parse(JSON.stringify(DEFAULT_MARKET));
    }
    if (isAdmin) { populateMarketEditor(); }
  });

  // Active Card Draw listener (E2)
  onValue(ref(db, "activeCardDraw"), snap => {
    const data = snap.val();
    if (data && data.status === "active") {
      showCardDrawModal(data.playerName, data.cardType, data.cardText);
    } else {
      closeCardDrawModal();
    }
  });
}

// ══════════════════════════════════════════════════════════
//  ADMIN AUTH
// ══════════════════════════════════════════════════════════

function enterAdminMode() {
  isAdmin = true;
  sessionStorage.setItem("mission3x_admin", "1");

  const url = new URL(window.location);
  url.searchParams.set("admin", "1");
  window.history.replaceState({}, '', url);

  viewBadge.textContent = "ADMIN VIEW";
  viewBadge.className = "view-badge admin-badge";
  adminToggleBtn.classList.add("hidden");
  adminLogoutBtn.classList.remove("hidden");
  adminPanel.classList.remove("hidden");
  logsSectionContainer.classList.remove("hidden");

  renderAdminPlayerList();
  populateTileEditor();
  populateCardEditor();
  populateMarketEditor();
}

function exitAdminMode() {
  isAdmin = false;
  sessionStorage.removeItem("mission3x_admin");

  const url = new URL(window.location);
  url.searchParams.delete("admin");
  window.history.replaceState({}, '', url);

  viewBadge.textContent = "USER VIEW";
  viewBadge.className = "view-badge user-badge";
  adminToggleBtn.classList.remove("hidden");
  adminLogoutBtn.classList.add("hidden");
  adminPanel.classList.add("hidden");
  logsSectionContainer.classList.add("hidden");
}

adminToggleBtn.addEventListener("click", () => {
  loginError.classList.add("hidden");
  passphraseInput.value = "";
  loginModal.classList.remove("hidden");
  setTimeout(() => passphraseInput.focus(), 50);
});

loginCancelBtn.addEventListener("click", () => loginModal.classList.add("hidden"));

loginConfirmBtn.addEventListener("click", async () => {
  const pass = passphraseInput.value.trim();
  if (!pass) { return; }

  if (!db) {
    loginModal.classList.add("hidden");
    enterAdminMode();
    return;
  }

  const originalText = loginConfirmBtn.innerHTML;
  loginConfirmBtn.disabled = true;
  loginCancelBtn.disabled = true;
  passphraseInput.disabled = true;
  loginConfirmBtn.innerHTML = `<span class="spinner"></span>Connecting...`;
  loginError.classList.add("hidden");

  try {
    // Race the Firebase read against a 4-second timeout
    const snap = await Promise.race([
      get(ref(db, "adminPass")),
      new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 4000)),
    ]);
    const stored = snap.val();
    if (!stored) {
      await set(ref(db, "adminPass"), pass);
      loginModal.classList.add("hidden");
      enterAdminMode();
    } else if (pass === stored) {
      loginModal.classList.add("hidden");
      enterAdminMode();
    } else {
      loginError.classList.remove("hidden");
    }
  } catch (e) {
    if (e.message === "timeout") {
      // Firebase unreachable — fall back to offline mode
      isOffline = true;
      loginModal.classList.add("hidden");
      enterAdminMode();
    } else {
      loginError.textContent = `Firebase error: ${e.message}`;
      loginError.classList.remove("hidden");
    }
  } finally {
    loginConfirmBtn.disabled = false;
    loginCancelBtn.disabled = false;
    passphraseInput.disabled = false;
    loginConfirmBtn.innerHTML = originalText;
  }
});

passphraseInput.addEventListener("keydown", e => { if (e.key === "Enter") { loginConfirmBtn.click(); } });
adminLogoutBtn.addEventListener("click", exitAdminMode);

// ══════════════════════════════════════════════════════════
//  ADMIN PLAYER LIST
// ══════════════════════════════════════════════════════════

function renderAdminPlayerList() {
  playerListEl.innerHTML = "";
  const entries = Object.entries(players);
  if (entries.length === 0) {
    playerListEl.innerHTML = `<div style="font-size:0.78rem;color:var(--text-dim)">No players yet. Add one above.</div>`;
    return;
  }
  entries.forEach(([id, p]) => {
    const row = document.createElement("div");
    row.className = "player-row";

    let tokenInner = "";
    if (p.avatarType === "image" && p.avatarValue) {
      tokenInner = `<img src="${escapeAttr(p.avatarValue)}" alt="" onerror="this.style.display='none'" />`;
    } else if (p.avatarType === "emoji" && p.avatarValue) {
      tokenInner = p.avatarValue;
    } else {
      tokenInner = initials(p.name);
    }

    const todayStr = getTodayString();
    const hasDrawnToday = p.lastDailyDraw === todayStr;

    const isHidden = hiddenCoins[id] === true;
    const coinDisplay = isHidden ? "***" : (p.coins ?? 0);
    const eyeIcon = isHidden ? "👁️" : "🙈";

    row.innerHTML = `
      <div class="player-row-token" style="background:${p.color || '#00e5ff'};color:${contrastColor(p.color || '#00e5ff')}">${tokenInner}</div>
      <div class="player-row-info">
        <div class="player-row-name">${escapeHtml(p.name)}</div>
        <div class="player-row-pos">Tile ${p.position ?? 1}</div>
      </div>
      <div class="player-row-coins-ctrl">
        <button class="btn-coin-adjust" data-action="coin-dec" data-id="${id}">-</button>
        <span class="player-row-coins-val">🪙 ${coinDisplay}</span>
        <button class="btn-coin-adjust" data-action="coin-inc" data-id="${id}">+</button>
      </div>
      <div class="player-row-actions">
        <button class="btn btn-ghost btn-sm" data-action="toggle-hide" data-id="${id}" title="Toggle Coin Visibility">${eyeIcon}</button>
        <button class="btn btn-ghost btn-sm" data-action="market" data-id="${id}" title="Market">🛒</button>
        <button class="btn btn-ghost btn-sm" data-action="daily-bonus" data-id="${id}" title="Daily Bonus" ${hasDrawnToday ? 'disabled' : ''}>每日奖励🎁</button>
        <button class="btn btn-ghost btn-sm" data-action="items" data-id="${id}" title="Inventory">🎒</button>
        <button class="btn btn-ghost btn-sm" data-action="move" data-id="${id}">Move</button>
        <button class="btn btn-ghost btn-sm" data-action="edit" data-id="${id}">Edit</button>
        <button class="btn btn-danger btn-sm" data-action="delete" data-id="${id}">✕</button>
      </div>`;
    playerListEl.appendChild(row);
  });

  playerListEl.querySelectorAll("[data-action]").forEach(btn => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.id;
      const action = btn.dataset.action;
      if (action === "market") { openMarketModal(id); }
      if (action === "toggle-hide") { 
          hiddenCoins[id] = !hiddenCoins[id]; 
          renderAdminPlayerList(); 
      }
      if (action === "daily-bonus") { triggerDailyBonus(id); }
      if (action === "items") { openInventoryModal(id, true); }
      if (action === "move") { openMoveModal(id); }
      if (action === "edit") { openPlayerModal(id); }
      if (action === "delete") { openDeleteModal(id); }
      if (action === "coin-dec") { adjustCoins(id, -1); }
      if (action === "coin-inc") { adjustCoins(id, 1); }
    });
  });
}

// ══════════════════════════════════════════════════════════
//  ADD / EDIT PLAYER MODAL
// ══════════════════════════════════════════════════════════

addPlayerBtn.addEventListener("click", () => openPlayerModal(null));

function openPlayerModal(id) {
  editingPlayerId = id;
  playerModal.classList.remove("hidden");

  // Build color presets
  colorPresetsEl.innerHTML = "";
  COLOR_PRESETS.forEach(c => {
    const dot = document.createElement("div");
    dot.className = "color-preset";
    dot.style.background = c;
    dot.addEventListener("click", () => {
      playerColorInput.value = c;
      colorPresetsEl.querySelectorAll(".color-preset").forEach(d => d.classList.remove("selected"));
      dot.classList.add("selected");
    });
    colorPresetsEl.appendChild(dot);
  });

  if (id) {
    // Edit mode
    const p = players[id];
    playerModalTitle.textContent = "Edit Player";
    playerNameInput.value = p.name ?? "";
    playerColorInput.value = p.color ?? "#00e5ff";
    playerPosInput.value = p.position ?? 1;
    playerCoinsInput.value = p.coins ?? 0;
    setAvatarType(p.avatarType ?? "initials");
    avatarEmojiInput.value = (p.avatarType === "emoji") ? (p.avatarValue ?? "") : "";
    avatarImageInput.value = (p.avatarType === "image") ? (p.avatarValue ?? "") : "";
  } else {
    // Add mode
    playerModalTitle.textContent = "Add Player";
    playerNameInput.value = "";
    playerColorInput.value = COLOR_PRESETS[Object.keys(players).length % COLOR_PRESETS.length];
    playerPosInput.value = 1;
    playerCoinsInput.value = 0;
    setAvatarType("initials");
    avatarEmojiInput.value = "";
    avatarImageInput.value = "";
  }
  setTimeout(() => playerNameInput.focus(), 50);
}

function setAvatarType(type) {
  document.querySelectorAll("input[name='avatar-type']").forEach(r => { r.checked = r.value === type; });
  avatarEmojiRow.classList.toggle("hidden", type !== "emoji");
  avatarImageRow.classList.toggle("hidden", type !== "image");
}

document.querySelectorAll("input[name='avatar-type']").forEach(r => {
  r.addEventListener("change", () => setAvatarType(r.value));
});

playerCancelBtn.addEventListener("click", () => playerModal.classList.add("hidden"));

playerConfirmBtn.addEventListener("click", async () => {
  const name = playerNameInput.value.trim();
  if (!name) { playerNameInput.focus(); return; }

  const color = playerColorInput.value;
  const position = Math.max(1, Math.min(180, parseInt(playerPosInput.value) || 1));
  const coins = Math.max(0, parseInt(playerCoinsInput.value) || 0);
  const avatarType = document.querySelector("input[name='avatar-type']:checked")?.value ?? "initials";
  const avatarValue = avatarType === "emoji" ? avatarEmojiInput.value.trim()
    : avatarType === "image" ? avatarImageInput.value.trim()
      : "";

  const data = { name, color, position, coins, avatarType, avatarValue };
  const id = editingPlayerId ?? `p_${Date.now()}`;

  let positionChanged = false;

  if (editingPlayerId) {
    const oldP = players[editingPlayerId];
    if (oldP) {
      const changes = [];
      if (oldP.name !== name) { changes.push(`renamed to "${name}"`); }
      if (oldP.position !== position) {
        const diff = position - oldP.position;
        changes.push(`moved tile ${oldP.position} → ${position} (${diff >= 0 ? '+' : ''}${diff} steps)`);
        positionChanged = true;
      }
      if ((oldP.coins ?? 0) !== coins) {
        changes.push(`coins ${oldP.coins ?? 0} → ${coins}`);
      }
      if (changes.length > 0) {
        addLog(`${oldP.name}: ${changes.join(', ')}`);
      }
    }
  } else {
    addLog(`Player ${name} added at tile ${position} with ${coins} coins.`);

    positionChanged = true; // New player, so we need to trigger tile effect check
  }

  if (db && !isOffline) {
    if (editingPlayerId) {
      await update(ref(db, `players/${editingPlayerId}`), data);
    } else {
      await set(ref(db, `players/${id}`), data);
    }
  } else {
    // Offline/demo mode — update local state directly
    players[id] = data;
    renderTokens();
    renderLeaderboard();
    renderAdminPlayerList();
  }
  playerModal.classList.add("hidden");

  if (positionChanged) { triggerTileEffectCheck(id, name, position); }
});


playerNameInput.addEventListener("keydown", e => { if (e.key === "Enter") { playerConfirmBtn.click(); } });

// ══════════════════════════════════════════════════════════
//  MOVE MODAL
// ══════════════════════════════════════════════════════════

function openMoveModal(id) {
  movingPlayerId = id;
  const p = players[id];
  movePlayerName.textContent = p.name;
  movePosInput.value = p.position ?? 1;
  moveModal.classList.remove("hidden");
  setTimeout(() => movePosInput.focus(), 50);
}

moveCancelBtn.addEventListener("click", () => moveModal.classList.add("hidden"));

moveConfirmBtn.addEventListener("click", async () => {
  const pos = Math.max(1, Math.min(180, parseInt(movePosInput.value) || 1));
  const playerId = movingPlayerId;
  const playerName = players[playerId]?.name || "Player";
  const oldPos = players[playerId]?.position ?? 1;
  const diff = pos - oldPos;

  addLog(`${playerName}: tile ${oldPos} → ${pos} (${diff >= 0 ? '+' : ''}${diff} steps)`);

  if (db && !isOffline) {
    await update(ref(db, `players/${playerId}`), { position: pos });
  } else {
    if (players[playerId]) { players[playerId].position = pos; }
    renderTokens();
    renderLeaderboard();
    renderAdminPlayerList();
  }
  moveModal.classList.add("hidden");
  triggerTileEffectCheck(playerId, playerName, pos);
});

movePosInput.addEventListener("keydown", e => { if (e.key === "Enter") { moveConfirmBtn.click(); } });

// Setup quick-step buttons
document.querySelectorAll(".quick-step-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    const step = parseInt(btn.dataset.step) || 0;
    const currentVal = parseInt(movePosInput.value) || 1;
    const newVal = Math.max(1, Math.min(180, currentVal + step));
    movePosInput.value = newVal;
  });
});

// ══════════════════════════════════════════════════════════
//  DELETE MODAL
// ══════════════════════════════════════════════════════════

function openDeleteModal(id) {
  deletingPlayerId = id;
  deletePlayerName.textContent = players[id]?.name ?? id;
  deleteModal.classList.remove("hidden");
}

deleteCancelBtn.addEventListener("click", () => deleteModal.classList.add("hidden"));

deleteConfirmBtn.addEventListener("click", async () => {
  const name = players[deletingPlayerId]?.name || deletingPlayerId;
  addLog(`Player ${name} removed.`);

  if (db && !isOffline) {
    await remove(ref(db, `players/${deletingPlayerId}`));
  } else {
    delete players[deletingPlayerId];
    renderTokens();
    renderLeaderboard();
    renderAdminPlayerList();
  }
  deleteModal.classList.add("hidden");
});

// ══════════════════════════════════════════════════════════
//  DAILY BONUS SYSTEM (F3)
// ══════════════════════════════════════════════════════════

async function triggerDailyBonus(id) {
  const p = players[id];
  if (!p) { return; }

  const todayStr = getTodayString();
  if (p.lastDailyDraw === todayStr) {
    return; // Already drawn today (safeguard in case HTML disabled state fails)
  }

  // 1. Execute the standard treasure draw (handles weighted random, modal, and inventory storage)
  await triggerCardDraw(id, p.name, "treasure");

  // 2. Log the specific daily action
  addLog(`${p.name} claimed their Daily Bonus.`);

  // 3. Update the tracking timestamp in Firebase
  if (db && !isOffline) {
    await update(ref(db, `players/${id}`), { lastDailyDraw: todayStr });
  } else {
    players[id].lastDailyDraw = todayStr;
    renderAdminPlayerList(); // Refresh the UI to disable the button
  }
}

// ══════════════════════════════════════════════════════════
//  TILE EFFECT AUTOMATION (C1)
// ══════════════════════════════════════════════════════════

let effectTargetPlayerId = null;
let effectTargetPos = null;

function triggerTileEffectCheck(playerId, playerName, pos) {
  if (!isAdmin) { return; } // Only prompt if admin is operating
  const type = getTileType(pos);

  // if (type === "treasure" || type === "challenge") {
  if (type === "treasure") {
    triggerCardDraw(playerId, playerName, type);
    return;
  }

  if (type !== "boost" && type !== "block") { return; }

  const offset = getTileJump(pos, type);
  if (offset !== 0) {
    const targetPos = Math.max(1, Math.min(180, pos + offset));
    showEffectModal(playerId, playerName, type === "boost" ? "Boost" : "Block", pos, targetPos, offset);
  }
}

function showEffectModal(playerId, playerName, effectType, currentPos, targetPos, offset) {
  effectTargetPlayerId = playerId;
  effectTargetPos = targetPos;

  const stepText = offset >= 0 ? `+${offset}` : `${offset}`;

  if (effectType === "Boost") {
    effectModalContainer.style.borderColor = "var(--green-dim)";
    effectModalContainer.style.boxShadow = "0 0 40px rgb(0 255 136 / 0.25)";
    effectTitle.style.color = "var(--green)";
    effectTitle.textContent = "Boost Effect 🚀";
    effectMessage.innerHTML = `<strong>${escapeHtml(playerName)}</strong> landed on Boost tile <strong>${currentPos}</strong>.<br>Apply auto-jump of <strong>${stepText}</strong> steps to tile <strong>${targetPos}</strong>?`;
  } else {
    effectModalContainer.style.borderColor = "var(--red-dim)";
    effectModalContainer.style.boxShadow = "0 0 40px rgb(255 34 68 / 0.25)";
    effectTitle.style.color = "var(--red)";
    effectTitle.textContent = "Block Effect 🚧";
    effectMessage.innerHTML = `<strong>${escapeHtml(playerName)}</strong> landed on Block tile <strong>${currentPos}</strong>.<br>Apply auto-retreat of <strong>${stepText}</strong> steps to tile <strong>${targetPos}</strong>?`;
  }

  effectConfirmModal.classList.remove("hidden");
}

effectCancelBtn.addEventListener("click", () => {
  effectConfirmModal.classList.add("hidden");
  effectTargetPlayerId = null;
  effectTargetPos = null;
});
 
effectConfirmBtn.addEventListener("click", async () => {
  if (effectTargetPlayerId && effectTargetPos !== null) {
    const playerId = effectTargetPlayerId;
    const targetPos = effectTargetPos;
    const playerName = players[playerId]?.name || "Player";
    const oldPos = players[playerId]?.position ?? 1;
    const diff = targetPos - oldPos;
    const jumpType = targetPos > oldPos ? "Boost Jump" : "Block Retreat";

    addLog(`${playerName} (${jumpType}): tile ${oldPos} → ${targetPos} (${diff >= 0 ? '+' : ''}${diff} steps)`);

    effectConfirmModal.classList.add("hidden");
    effectTargetPlayerId = null;
    effectTargetPos = null;

    if (db && !isOffline) {
      await update(ref(db, `players/${playerId}`), { position: targetPos });
    } else {
      if (players[playerId]) { players[playerId].position = targetPos; }
      renderTokens();
      renderLeaderboard();
      renderAdminPlayerList();
    }
  }
});


// ══════════════════════════════════════════════════════════
//  TILE EDITOR
// ══════════════════════════════════════════════════════════

function populateTileEditor() {
  editBoost.value = tileLayout.boost.join(", ");
  editBlock.value = tileLayout.block.join(", ");
  editTreasure.value = tileLayout.treasure.join(", ");
  // editChallenge.value = tileLayout.challenge.join(", ");
}

function parseNums(str) {
  return str.split(",")
    .map(s => parseInt(s.trim()))
    .filter(n => !isNaN(n) && n >= 1 && n <= 180);
}

saveTilesBtn.addEventListener("click", async () => {
  const layout = {
    boost: parseNums(editBoost.value),
    block: parseNums(editBlock.value),
    treasure: parseNums(editTreasure.value),
    // challenge: parseNums(editChallenge.value),
  };
  addLog("Tile layout updated by Admin.");
  if (db && !isOffline) {
    await set(ref(db, "tileLayout"), layout);
  } else {
    tileLayout = layout;
    buildBoard();
  }
});

// ══════════════════════════════════════════════════════════
//  CARD EDITOR
// ══════════════════════════════════════════════════════════

function populateCardEditor() {
  if (editTreasureCards && cardDecks.treasure) {
    editTreasureCards.value = cardDecks.treasure.join("\n");
  }
  // if (editChallengeCards && cardDecks.challenge) {
  //   editChallengeCards.value = cardDecks.challenge.join("\n");
  // }
}

saveCardsBtn.addEventListener("click", async () => {
    const originalText = saveCardsBtn.innerText;
    saveCardsBtn.innerText = "Saved!";
    saveCardsBtn.style.background = "var(--green)"; 
    saveCardsBtn.disabled = true;

    // Helper to parse text area: split by line, trim whitespace, and remove empty lines
    const parseCards = (str) => str.split("\n").map(s => s.trim()).filter(s => s !== "");
    
    const newDecks = {
      treasure: parseCards(editTreasureCards.value),
      // challenge: parseCards(editChallengeCards.value),
    };

    addLog("Card decks updated by Admin.");
    
    if (db && !isOffline) {
      await set(ref(db, "cardDecks"), newDecks);
    } else {
      cardDecks = newDecks;
      populateCardEditor();
    }

    setTimeout(() => {
      saveCardsBtn.innerText = originalText;
      saveCardsBtn.style.background = ""; 
      saveCardsBtn.disabled = false;
    }, 1500);
  });

// ══════════════════════════════════════════════════════════
//  MARKET EDITOR & SYSTEM (G1/G2)
// ══════════════════════════════════════════════════════════

function populateMarketEditor() {
  if (!marketEditorList) { return; }
  marketEditorList.innerHTML = "";
  
  marketItems.forEach((item, index) => {
    const row = document.createElement("div");
    row.className = "market-editor-row";
    row.innerHTML = `
      <div class="market-editor-info">
        <span class="market-editor-name">${item.icon} ${item.name}</span>
      </div>
      <input type="number" class="tile-input market-editor-price" data-index="${index}" value="${item.price}" min="0" />
    `;
    marketEditorList.appendChild(row);
  });
}

if (saveMarketBtn) {
  saveMarketBtn.addEventListener("click", async () => {
    const originalText = saveMarketBtn.innerText;
    saveMarketBtn.innerText = "Saved!";
    saveMarketBtn.style.background = "var(--green)";
    saveMarketBtn.disabled = true;

    const inputs = marketEditorList.querySelectorAll(".market-editor-price");
    const newMarket = JSON.parse(JSON.stringify(marketItems));
    
    inputs.forEach(input => {
      const idx = parseInt(input.dataset.index);
      newMarket[idx].price = Math.max(0, parseInt(input.value) || 0);
    });

    addLog("Market prices updated by Admin.");

    if (db && !isOffline) {
      await set(ref(db, "marketItems"), newMarket);
    } else {
      marketItems = newMarket;
      populateMarketEditor();
    }

    setTimeout(() => {
      saveMarketBtn.innerText = originalText;
      saveMarketBtn.style.background = "";
      saveMarketBtn.disabled = false;
    }, 1500);
  });
}


// ══════════════════════════════════════════════════════════
//  RESET GAME
// ══════════════════════════════════════════════════════════

resetGameBtn.addEventListener("click", async () => {
  if (!confirm("Reset the game? This will remove ALL players, logs, and restore the default tile layout.")) { return; }
  if (db && !isOffline) {
    await set(ref(db, "players"), null);
    await set(ref(db, "tileLayout"), DEFAULT_TILES);
    await set(ref(db, "logs"), null);
  } else {
    players = {};
    tileLayout = { ...DEFAULT_TILES };
    localLogs = [];
    buildBoard();
    renderAdminPlayerList();
    renderLeaderboard();
    renderLogs([]);
    populateTileEditor();
  }
  addLog("Game reset by Admin.");
});

// ══════════════════════════════════════════════════════════
//  HELPERS
// ══════════════════════════════════════════════════════════

function initials(name) {
  if (!name) { return "?"; }
  const words = name.trim().split(/\s+/);
  return words.length > 1
    ? (words[0][0] + words[words.length - 1][0]).toUpperCase()
    : name.slice(0, 2).toUpperCase();
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function escapeAttr(s) {
  return String(s).replace(/"/g, "&quot;");
}

function contrastColor(hex) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 128 ? "#000" : "#fff";
}

// ══════════════════════════════════════════════════════════
//  MOUSE PANNING (Better UI)
// ══════════════════════════════════════════════════════════

let isDragging = false;
let startX, startY;
let scrollLeft, scrollTop;
boardWrapper.addEventListener("mousedown", (e) => {
  // Only pan with left click
  if (e.button !== 0) { return; }

  isDragging = true;
  boardWrapper.classList.add("grabbing");
  startX = e.pageX - boardWrapper.offsetLeft;
  startY = e.pageY - boardWrapper.offsetTop;
  scrollLeft = boardWrapper.scrollLeft;
  scrollTop = boardWrapper.scrollTop;
});
boardWrapper.addEventListener("mouseleave", () => {
  isDragging = false;
  boardWrapper.classList.remove("grabbing");
});
boardWrapper.addEventListener("mouseup", () => {
  isDragging = false;
  boardWrapper.classList.remove("grabbing");
});
boardWrapper.addEventListener("mousemove", (e) => {
  if (!isDragging) { return; }
  e.preventDefault();
  const x = e.pageX - boardWrapper.offsetLeft;
  const y = e.pageY - boardWrapper.offsetTop;
  // Speed multiplier (e.g. 1.5 for faster panning)
  const walkX = (x - startX) * 1.5;
  const walkY = (y - startY) * 1.5;
  boardWrapper.scrollLeft = scrollLeft - walkX;
  boardWrapper.scrollTop = scrollTop - walkY;
});

// ══════════════════════════════════════════════════════════
//  BOOT
// ══════════════════════════════════════════════════════════

// Always render the board immediately with defaults
buildBoard();

renderLeaderboard();
renderLogs(localLogs);

// Start Firebase listeners (no-op if db is null)
startListeners();

// Restore admin session
if (sessionStorage.getItem("mission3x_admin") === "1") {
  setTimeout(enterAdminMode, 100);
}

// ── Sidebar collapse logic ──
const sidebar = document.querySelector(".sidebar");
const sidebarToggleBtn = document.getElementById("sidebar-toggle-btn");
if (sidebarToggleBtn && sidebar) {
  sidebarToggleBtn.addEventListener("click", () => {
    const collapsed = sidebar.classList.toggle("collapsed");
    sidebarToggleBtn.textContent = collapsed ? "‹" : "›";
  });
}

// ── Admin tabs logic ──
document.querySelectorAll(".admin-tab-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    const tab = btn.dataset.tab;
    document.querySelectorAll(".admin-tab-btn").forEach(b => b.classList.toggle("active", b === btn));
    document.querySelectorAll(".admin-tab-content").forEach(c => {
      c.classList.toggle("active", c.id === `tab-${tab}`);
    });
  });
});

// Restore admin session from URL param or sessionStorage
const urlParams = new URLSearchParams(window.location.search);
const hasAdminParam = urlParams.get("admin") === "1";
const hasAdminSession = sessionStorage.getItem("mission3x_admin") === "1";

if (hasAdminParam || hasAdminSession) {
  setTimeout(enterAdminMode, 100);
}

// ══════════════════════════════════════════════════════════
//  COINS ADJUSTMENT (D2)
// ══════════════════════════════════════════════════════════

async function adjustCoins(id, delta) {
  const p = players[id];
  if (!p) { return; }
  const currentCoins = p.coins ?? 0;
  const newCoins = Math.max(0, currentCoins + delta);

  addLog(`${p.name}: ${delta >= 0 ? '+' : ''}${delta} coins (Current: ${newCoins})`);

  if (db && !isOffline) {
    await update(ref(db, `players/${id}`), { coins: newCoins });
  } else {
    players[id].coins = newCoins;
    renderTokens();
    renderLeaderboard();
    renderAdminPlayerList();
  }
}

// ══════════════════════════════════════════════════════════
//  LEADERBOARD SYSTEM (D3)
// ══════════════════════════════════════════════════════════

function getSortedPlayers() {
  return Object.entries(players).map(([id, p]) => ({
    id,
    ...p,
    position: p.position ?? 1,
    coins: p.coins ?? 0
  })).sort((a, b) => {
    if (b.position !== a.position) {
      return b.position - a.position;
    }
    return b.coins - a.coins;
  });
}

function renderLeaderboard() {
  const leaderboardListEl = document.getElementById("leaderboard-list");
  if (!leaderboardListEl) { return; }

  leaderboardListEl.innerHTML = "";
  const sorted = getSortedPlayers();

  if (sorted.length === 0) {
    leaderboardListEl.innerHTML = `<div class="empty-state">No players yet.</div>`;
    return;
  }

  sorted.forEach((p, idx) => {
    leaderboardListEl.querySelectorAll(".btn-view-items").forEach(btn => {
    btn.addEventListener("click", () => openInventoryModal(btn.dataset.id, false));
    });
    const rank = idx + 1;
    const row = document.createElement("div");
    row.className = `leaderboard-row rank-${rank}`;
    if (rank === 1) {
      row.classList.add("rank-first");
    }

    let avatarInner = "";
    if (p.avatarType === "image" && p.avatarValue) {
      avatarInner = `<img src="${escapeAttr(p.avatarValue)}" alt="" onerror="this.style.display='none'" />`;
    } else if (p.avatarType === "emoji" && p.avatarValue) {
      avatarInner = p.avatarValue;
    } else {
      avatarInner = initials(p.name);
    }

    row.innerHTML = `
      <div class="rank-badge">${rank}</div>
      <div class="leaderboard-avatar" style="background:${p.color || '#00e5ff'};color:${contrastColor(p.color || '#00e5ff')}">${avatarInner}</div>
      <div class="leaderboard-name" title="${escapeHtml(p.name)}">${escapeHtml(p.name)}</div>
      <div class="leaderboard-stats">
        <span class="stat-tile">Tile ${p.position}</span>
      </div>
    `;
    leaderboardListEl.appendChild(row);
  });
}

// ══════════════════════════════════════════════════════════
//  INVENTORY SYSTEM (F1 / F2)
// ══════════════════════════════════════════════════════════

if (inventoryCloseBtn) {
  inventoryCloseBtn.addEventListener("click", () => inventoryModal.classList.add("hidden"));
}

function openInventoryModal(id, isEditMode) {
  const p = players[id];
  if (!p) { return; }
  
  inventoryPlayerName.textContent = `${p.name}'s Backpack`;
  inventoryList.innerHTML = "";
  const items = p.items || [];

  if (items.length === 0) {
    inventoryList.innerHTML = `<div class="empty-inventory">No items yet.</div>`;
  } else {
    items.forEach((item, index) => {
      const row = document.createElement("div");
      row.className = "inventory-item-row";
      row.innerHTML = `<div class="item-text">${escapeHtml(item)}</div>`;
      
      if (isEditMode && isAdmin) {
        const delBtn = document.createElement("button");
        delBtn.className = "btn btn-danger btn-sm";
        delBtn.textContent = "✕";
        delBtn.onclick = () => removePlayerItem(id, index, item);
        row.appendChild(delBtn);
      }
      inventoryList.appendChild(row);
    });
  }
  inventoryModal.classList.remove("hidden");
}

async function removePlayerItem(id, index, itemText) {
  const p = players[id];
  if (!p || !p.items) { return; }
  
  const newItems = [...p.items];
  newItems.splice(index, 1); // Remove the item
  
  addLog(`${p.name} used/lost item: ${itemText}`);
  
  if (db && !isOffline) {
    await update(ref(db, `players/${id}`), { items: newItems });
  } else {
    players[id].items = newItems;
    renderLeaderboard();
    renderAdminPlayerList();
  }
  
  // Refresh modal UI
  openInventoryModal(id, true);
}

// ══════════════════════════════════════════════════════════
//  MARKET MODAL TRANSACTIONS (G3)
// ══════════════════════════════════════════════════════════

if (marketCloseBtn) {
  marketCloseBtn.addEventListener("click", () => marketModal.classList.add("hidden"));
}

function openMarketModal(id) {
  const p = players[id];
  if (!p) { return; }

  const isHidden = hiddenCoins[id] === true;
  const coinDisplay = isHidden ? "***" : (p.coins ?? 0);

  marketPlayerName.textContent = `${p.name}'s Market`;
  marketPlayerCoins.textContent = `🪙 ${coinDisplay}`;
  marketList.innerHTML = "";

  marketItems.forEach((item, index) => {
    const row = document.createElement("div");
    row.className = "market-item-row";
    
    row.innerHTML = `
      <div class="market-item-icon">${item.icon}</div>
      <div class="market-item-details">
        <div class="market-item-title">${escapeHtml(item.name)}</div>
        <div class="market-item-desc">${escapeHtml(item.desc)}</div>
      </div>
      <div class="market-item-action">
        <div class="market-item-price">🪙 ${item.price}</div>
        <button class="btn btn-primary btn-sm btn-full" id="buy-btn-${id}-${index}">Buy</button>
      </div>
    `;
    marketList.appendChild(row);

    const buyBtn = row.querySelector(`#buy-btn-${id}-${index}`);
    buyBtn.addEventListener("click", () => buyItem(id, index, buyBtn));
  });

  marketModal.classList.remove("hidden");
}

async function buyItem(playerId, itemIndex, btnEl) {
  const p = players[playerId];
  const item = marketItems[itemIndex];
  if (!p || !item) { return; }

  const currentCoins = p.coins ?? 0;
  
  // Verify funds
  if (currentCoins < item.price) {
    const originalText = btnEl.innerText;
    const originalBg = btnEl.style.background;
    btnEl.innerText = "No Coins!";
    btnEl.style.background = "var(--red)";
    setTimeout(() => {
      btnEl.innerText = originalText;
      btnEl.style.background = originalBg;
    }, 1500);
    return;
  }

  // Valid purchase execution
  const newCoins = currentCoins - item.price;
  const itemName = `${item.icon} ${item.name}`;
  const newItems = p.items ? [...p.items, itemName] : [itemName];

  addLog(`${p.name} bought ${item.name} for ${item.price} coins.`);

  if (db && !isOffline) {
    await update(ref(db, `players/${playerId}`), { coins: newCoins, items: newItems });
  } else {
    players[playerId].coins = newCoins;
    players[playerId].items = newItems;
    renderTokens();
    renderLeaderboard();
    renderAdminPlayerList();
  }

  // Refresh modal immediately to show new coin balance
  openMarketModal(playerId);
}

// ══════════════════════════════════════════════════════════
//  PERSISTENT ACTIVITY LOGS (D4)
// ══════════════════════════════════════════════════════════

async function addLog(text) {
  const timestamp = Date.now();
  const logId = `log_${timestamp}_${Math.random().toString(36).substr(2, 9)}`;
  const logData = { text, timestamp };

  if (db && !isOffline) {
    try {
      await set(ref(db, `logs/${logId}`), logData);
    } catch (e) {
      console.error("Failed to save log to Firebase:", e);
    }
  } else {
    localLogs.push(logData);
    renderLogs(localLogs);
  }
}

function renderLogs(logList) {
  const logsEl = document.getElementById("activity-log");
  if (!logsEl) { return; }

  logsEl.innerHTML = "";
  if (logList.length === 0) {
    logsEl.innerHTML = `<div class="empty-state">No logs yet.</div>`;
    return;
  }

  logList.forEach(log => {
    const el = document.createElement("div");
    el.className = "log-entry";

    const timeStr = new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    el.innerHTML = `
      <span class="log-time">[${timeStr}]</span>
      <span class="log-text">${escapeHtml(log.text)}</span>
    `;
    logsEl.appendChild(el);
  });

  // Auto scroll to bottom
  logsEl.scrollTop = logsEl.scrollHeight;
}

// ══════════════════════════════════════════════════════════
//  TILE JUMP VALUE RESOLUTION (D1/D5)
// ══════════════════════════════════════════════════════════

function getTileJump(pos, type) {
  // Hardcoded jumps map (based on the default and expanded 180-tile layout)
  const JUMPS = {
    // Boosts (forward jumps)
    2: 1,     // 2 -> 3
    6: 3,    // 6 -> 9
    14: 2,   // 14 -> 16
    22: 1,  // 22 -> 23
    30: 3,   // 30 -> 33
    37: 1,   // 37 -> 38
    45: 3,  // 45 -> 47
    55: 2,   // 55 -> 57
    63: 2,   // 63 -> 65
    71: 1,  // 71 -> 72
    84: 2,  // 84 -> 86
    90: 1,  // 90 -> 91
    96: 4,  // 96 -> 100
    111: 3, // 111 -> 114
    125: 2, // 125 -> 127
    130: 1, // 130 -> 131
    134: 2, // 134 -> 136
    138: 1, // 138 -> 139
    155: 2, // 155 -> 157
    165: 2, // 165 -> 167
    174: 3, // 174 -> 177
    179: 1, // 179 -> 180


    // Blocks (backward jumps)
    18: -2, // 18 -> 16
    25: -4, // 25 -> 21
    31: -4, // 31 -> 27
    36: -1, // 36 -> 35
    41: -2, // 41 -> 39
    44: -4, // 44 -> 40
    48: -1, // 48 -> 47
    51: -2, // 51 -> 49
    53: -3, // 53 -> 50
    59: -3, // 59 -> 56
    61: -4, // 61 -> 57
    66: -4,  // 66 -> 62
    70: -1,  // 70 -> 69
    76: -2, // 76 -> 74
    81: -2, // 81 -> 79
    87: -4, // 87 -> 83
    92: -2,  // 92 -> 90
    101: -4, // 101 -> 97
    106: -2, // 106 -> 104
    113: -3, // 113 -> 110
    117: -3, // 117 -> 114
    120: -6, // 120 -> 114 
    122: -6, // 122 -> 116
    124: -3, // 124 -> 121
    126: -3, // 126 -> 123
    129: -2, // 129 -> 127
    132: -5, // 132 -> 127
    135: -2, // 135 -> 133
    141: -4, // 141 -> 139
    146: -3, // 146 -> 143
    148: -4, // 148 -> 144
    151: -3, // 151 -> 148
    154: -2, // 154 -> 152
    158: -5, // 158 -> 153
    169: -3, // 169 -> 166
  };

  if (JUMPS[pos] !== undefined) {
    return JUMPS[pos];
  }

  // Dynamic fallback calculation for custom layout positions edited by the admin
  if (type === "boost") {
    const boosts = [...tileLayout.boost].sort((a, b) => a - b);
    const nextBoost = boosts.find(b => b > pos);
    return nextBoost ? (nextBoost - pos) : 10;
  } else if (type === "block") {
    const blocks = [...tileLayout.block].sort((a, b) => a - b);
    const prevBlock = [...blocks].reverse().find(b => b < pos);
    return prevBlock ? (prevBlock - pos) : (1 - pos);
  }
  return 0;
}

// ══════════════════════════════════════════════════════════
//  TREASURE & CHALLENGE CARDS (E1/E2)
// ══════════════════════════════════════════════════════════

async function triggerCardDraw(playerId, playerName, type) {
  if (!isAdmin) { return; } 

  const deck = cardDecks[type];
  if (!deck || deck.length === 0) { return; }

  // Randomly select a card (with weighted probability)
  let totalWeight = 0;
  const parsedDeck = deck.map(line => {
    const parts = line.split('|');
    const text = parts[0].trim();
    const weight = parts.length > 1 ? (parseInt(parts[1].trim()) || 1) : 1;
    totalWeight += weight;
    return { text, weight };
  });

  let randomVal = Math.random() * totalWeight;
  let cardText = parsedDeck[0].text; 

  for (const card of parsedDeck) {
    randomVal -= card.weight;
    if (randomVal <= 0) {
      cardText = card.text;
      break;
    }
  }

  const drawData = {
    playerName,
    cardType: type,
    cardText,
    status: "active",
    timestamp: Date.now()
  };

  addLog(`${playerName} drew ${type === 'treasure' ? 'Treasure' : 'Challenge'}: ${cardText}`);

  let newItems = null;
  if (type === "treasure") {
    const p = players[playerId];
    if (p) {
      newItems = p.items ? [...p.items, cardText] : [cardText];
      addLog(`${playerName} received item: ${cardText}`);
    }
  }

  if (db && !isOffline) {
    await set(ref(db, "activeCardDraw"), drawData);

    if (newItems) {
      await update(ref(db, `players/${playerId}`), { items: newItems });
    }
  } else {
    // Offline/Demo fallback triggers local modal instantly
    showCardDrawModal(playerName, type, cardText);

    if (newItems) {
      players[playerId].items = newItems;
      renderLeaderboard();
      renderAdminPlayerList();
    }
  }
}

function showCardDrawModal(playerName, cardType, cardText) {
  // Graceful fallback if the HTML modal elements haven't been added to index.html yet
  const modal = document.getElementById("card-draw-modal");
  if (!modal) {
     console.warn("Card draw modal HTML missing, fallback to alert.");
     alert(`${playerName} drew a ${cardType} card!\n\n${cardText}`);
     return;
  }

  const titleEl = document.getElementById("card-draw-title");
  const textEl = document.getElementById("card-draw-text");
  const playerEl = document.getElementById("card-draw-player");

  titleEl.textContent = cardType === "treasure" ? "Treasure! 📦" : "Challenge! 🏆";
  titleEl.style.color = cardType === "treasure" ? "var(--gold)" : "var(--purple)";
  textEl.textContent = cardText;
  playerEl.textContent = playerName;

  modal.classList.remove("hidden");
}

function closeCardDrawModal() {
  const modal = document.getElementById("card-draw-modal");
  if (modal) { modal.classList.add("hidden"); }
}

// Function to clear active card draw across all clients (Attach this to your modal's close button)
async function clearActiveCardDraw() {
  if (db && !isOffline) {
     await update(ref(db, "activeCardDraw"), { status: "inactive" });
  } else {
     closeCardDrawModal();
  }
}

// Event listener to close the draw card modal
if (cardDrawCloseBtn) {
  cardDrawCloseBtn.addEventListener("click", clearActiveCardDraw);
}

// Function to format current date cleanly as YYYY-MM-DD
function getTodayString() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
