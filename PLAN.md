# Mission 3X — Project Plan

## Current Status ✅

The v1 implementation is merged to `main`. The core product is fully functional, along with recent Phase D, E, and F expansions:

| Feature | Status |
|---|---|
| 150-tile board | ✅ |
| 5 tile types with neon styling | ✅ |
| START / FINISH end-caps + row arrows | ✅ |
| Firebase Realtime Database sync | ✅ |
| User View (read-only, live) | ✅ |
| Admin View (passphrase-protected) | ✅ |
| Add / Edit / Remove players | ✅ |
| Player avatars (initials / emoji / image URL) | ✅ |
| Move player to any tile | ✅ |
| Live-editable special tile positions | ✅ |
| Reset game | ✅ |
| Graceful offline / demo fallback | ✅ |
| Legend panel | ✅ |
| GitHub Pages compatible (zero build) | ✅ |
| Login loading state (B1) | ✅ |
| Quick-step move buttons (B2) | ✅ |
| Token overflow cap (B3) | ✅ |
| URL-based view routing (C3) | ✅ |
| Database-Backed Card Decks & Admin Editor (E1) | ✅ |
| Card Drawing popup animations (E2) | ✅ |
| Weighted Card Probabilities (E3) | ✅ |
| Player Item Tracking & UI (F1) | ✅ |
| Public Visibility & Admin Control for Items (F2) | ✅ |
| Daily Bonus Card Draw System (F3) | ✅ |

---

## Known Issues to Fix

*(No current known issues. Previous issues B1, B2, B3, B5, and C3 have been resolved.)*

---

## Next Steps — Priority Order

### Phase A — Firebase Setup & Deployment (Prerequisite)
One-time tasks the project owner must complete before the site is live.

- [x] Create a Firebase project at [console.firebase.google.com](https://console.firebase.google.com)
- [x] Enable Realtime Database → Start in test mode
- [x] Copy the config object into `firebase-config.js` (replace all `YOUR_*` placeholders)
- [x] Set Realtime Database security rules
- [x] Push to GitHub → Settings → Pages → Source: `main` branch, root `/`
- [x] Open the live URL → Admin Login → enter your chosen passphrase (auto-saved on first use)

---

### Phase C — Feature Additions (Optional / Post-Event)

#### C2. Stronger admin auth
Replace the shared passphrase with Firebase Anonymous Auth + a server-side admin flag. Prevents access if the passphrase leaks.
- Requires: Firebase Auth enabled, Security Rules updated, `app.js` auth flow rewritten

#### C4. Game history snapshots
Before each Reset, write the current state to `/gameHistory/<timestamp>` so past sessions are preserved in Firebase.
- **File:** `app.js:resetGameBtn` handler

#### C5. Win animation
When a player reaches tile 150, trigger a confetti animation on all connected screens via a Firebase `/event` flag.
- **Files:** Add `canvas-confetti` CDN, `app.js` players listener

---

### Phase D — New Feature Requirements (Completed) 🚀
- [x] D1. Expand Board to 150 Tiles
- [x] D2. Player Group Coin System
- [x] D3. Real-Time Board & Coin Ranking System
- [x] D4. Detailed Activity Logs

### Phase E — Treasure & Challenge Cards (Completed) 🃏
- [x] E1. Database-Backed Card Decks
- [x] E2. Card Drawing popup animations
- [x] E3. Weighted Card Probabilities (`Text | Weight` syntax)

### Phase F — Inventory System (Completed) 🎒
- [x] F1. Player Item Tracking (Firebase `items` array integration)
- [x] F2. Public Visibility & Admin Control (Leaderboard "Backpack" viewer & Admin delete panel)
- [x] F3. Daily Bonus Card Draw System (Lazy-reset timestamp logic via `lastDailyDraw`)

#### F4. Restrict Activity Log Visibility
- **Goal:** Hide the real-time activity log from standard users, ensuring only authenticated admins can track game events and item usage.
- **Requirements:**
  - **HTML Structure:** Add an `id="logs-section-container"` to the existing `<section class="sidebar-section logs-section">` element and append the `hidden` utility class so it does not render by default.
  - **Admin Auth Hook:** In `app.js`, capture the new container via `document.getElementById`.
  - **State Toggling:** Modify the `enterAdminMode()` function to remove the `hidden` class, and modify the `exitAdminMode()` function to add the `hidden` class back, ensuring the log dynamically appears only upon successful passphrase entry.
- **Files:** `index.html`, `app.js`

#### F5. Simplify Leaderboard UI
- **Goal:** Remove the coin counts and inventory viewer buttons from the public leaderboard to clean up the interface and maintain privacy for player resources.
- **Requirements:**
  - **HTML Template Update:** Inside the `renderLeaderboard()` function in `app.js`, locate the `row.innerHTML` template literal. Delete the `<span class="stat-coins">` and the `<button class="btn-view-items">` elements from the `.leaderboard-stats` container.
  - **Event Listener Cleanup:** Remove the `querySelectorAll(".btn-view-items")` block and its associated click listener from the `renderLeaderboard()` function, as the button will no longer exist in the DOM.
  - Note: Admins will still be able to view and manage coins and items from the main Admin Panel player list.
- **Files:** `app.js`
---

### Phase G — Admin Market System (Next Scope)

#### G1. Dynamic Catalog & Database Sync
- **Goal:** Store the market catalog and its prices in the database so they can be modified on the fly.
- **Requirements:**
  - **State Initialization:** Define a `DEFAULT_MARKET` array in `app.js` containing the 5 items, their icons, descriptions, and default prices (7, 12, 5, 5, 8).
  - **Firebase Listener:** Create a new state variable `marketItems` and attach an `onValue` listener to `/marketItems` in Firebase. If no data exists, fall back to `DEFAULT_MARKET`.
- **Files:** `app.js`

#### G2. Market Settings Editor (Admin Panel)
- **Goal:** Provide a UI for the admin to manually change the price of any market item.
- **Requirements:**
  - **HTML Tabs:** Add a new tab button "商店设置" (Market Settings) to the `.admin-tabs` container, and create a corresponding `<div id="tab-market">` content section.
  - **Price Editor UI:** Inside the new tab, render a list of the 5 items alongside number inputs for their prices, plus a "Save Prices" button.
  - **Save Logic:** When the admin clicks "Save Prices", parse the numbers from the inputs, update the local `marketItems` array, push the updated catalog to Firebase, and log the action.
- **Files:** `index.html`, `app.js`

#### G3. Player Market Modal & Transactions
- **Goal:** Allow the admin to open a storefront for a specific player and securely purchase items for them using their coin balance.
- **Requirements:**
  - **Market Modal UI:** Add a new `<div id="market-modal">` to `index.html`. It should include a `#market-player-name` header (to show whose wallet is being used) and a `#market-list` container.
  - **Admin Access:** In `app.js` (`renderAdminPlayerList`), add a "🛒" (Market) button to the `.player-row-actions` div, binding it to a new `openMarketModal(playerId)` function.
  - **Purchase Logic:** Create a `buyItem(playerId, itemIndex)` function.
    - *Verification:* Check if `players[playerId].coins >= marketItems[itemIndex].price`. 
    - *If No:* Temporarily change the "Buy" button text to "Not enough coins!" in red.
    - *If Yes:* Deduct the coins (`coins -= price`), append the item name to the player's `items` array, update both fields in Firebase (`update(ref...)`), and log the transaction (`addLog("Player X bought Item Y for Z coins")`).
  - **UI Refresh:** Re-render the market modal immediately after a successful purchase to reflect the newly deducted coin balance.
- **Files:** `index.html`, `style.css`, `app.js`