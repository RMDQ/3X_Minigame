# Mission 3X

A real-time, 150-tile sci-fi/neon themed board game web application designed for live group events. Built with vanilla web technologies and Firebase, it features a fully synchronized S-curve board, real-time leaderboards, custom card drawing with weighted probabilities, and an integrated player inventory system. 

## Features

### 🎲 Gameplay & Board
*   **150-Tile Layout:** A responsive, CSS-Grid based board that snakes from START (1) to FINISH (150).
*   **Special Tiles:** 
    *   **Boost (»)**: Auto-jump forward.
    *   **Block (🚧)**: Auto-retreat backward.
    *   **Treasure (📦)**: Draw a reward card.
    *   **Challenge (🏆)**: Draw a penalty/challenge card.
*   **Live Leaderboard:** Groups are ranked in real-time based on their board position, with coin balances serving as the tie-breaker.

### 👥 Player & Group Management
*   **Custom Avatars:** Support for text initials, emojis, or image URLs.
*   **Token Stacking:** Graceful handling of multiple players on the same tile (max 2 visible + overflow badge).
*   **Coin System:** Track, add, or deduct coins for each group.
*   **Player Inventory:** Track treasure items obtained by players. Inventories are publicly visible on the leaderboard and manageable by the admin.

### 🃏 Dynamic Card System
*   **Database-Backed Decks:** Admins can edit Treasure and Challenge decks live.
*   **Weighted Probabilities:** Customize draw chances using a simple `Text | Weight` syntax (e.g., `Gain 5 coins | 10` vs `Gain 50 coins | 1`).
*   **Draw Animations:** Premium modal popups for card reveals across all connected screens.

### 🔒 Admin Controls
*   **Passphrase Protection:** Secure admin panel login with session persistence via URL routing (`?admin=1`).
*   **Live Game Editor:** Change special tile positions, edit card decks, and update player stats on the fly.
*   **Effect Automation:** One-click confirmation to automatically apply Boost/Block jumps.
*   **Detailed Activity Logs:** Persistent, timestamped feed of all player movements, coin changes, and card draws.
*   **Danger Zone:** One-click game reset.

### ⚡ Technical Details
*   **Zero-Build Architecture:** Pure HTML, CSS (with variables), and ES Module JavaScript.
*   **Firebase Realtime Database:** Handles all state sync via CDN imports.
*   **Offline / Demo Fallback:** Automatically degrades gracefully to a local in-memory state if Firebase is unreachable or unconfigured.

---

## Setup & Deployment (Phase A)

Mission 3X is designed to be hosted entirely on GitHub Pages with zero build steps. 

### 1. Firebase Configuration
1. Create a new project at [console.firebase.google.com](https://console.firebase.google.com/).
2. Navigate to **Realtime Database** and click **Create Database** (Start in Test Mode).
3. Go to Project Settings, create a Web App, and copy the Firebase config object.
4. Open `firebase-config.js` in your repository and replace the `YOUR_*` placeholders with your actual config.

**Recommended Database Rules:**
```json
{
  "rules": {
    "adminPass": {
      ".read": false,
      ".write": true
    },
    "players": {
      ".read": true,
      ".write": true
    },
    "tileLayout": {
      ".read": true,
      ".write": true
    },
    "cardDecks": {
      ".read": true,
      ".write": true
    },
    "logs": {
      ".read": true,
      ".write": true
    },
    "activeCardDraw": {
      ".read": true,
      ".write": true
    }
  }
}

## Useful Dev Commands
Test:
```
npx -y http-server
```

Clear Cache: (useful command)
Ctrl + F5

CI test:
```
npm run lint:js && npm run lint:css && npm run lint:html
````