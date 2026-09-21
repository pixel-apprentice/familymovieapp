# 🎬 Family Movie Night

A real-time Progressive Web App (PWA) and living dashboard for organizing family movie nights, tracking watchlists, capturing individual family member ratings, and synchronizing live watch parties.

---

## ✨ Features

- **Curated Watchlist & History**: Track upcoming picks, watched films, and date history.
- **Family Member Ratings**: Individual ratings and turn rotation (Mom, Dad, Jack, Simone).
- **Couch Watch Party & Pulse Sync**: Real-time multi-tab and multi-device state synchronization via Firebase Firestore.
- **TMDB & Poster Integration**: Automatic high-resolution movie poster, genre, and synopsis lookup.
- **Progressive Web App (PWA)**: Installable on iOS, Android, and desktop with offline persistence via Workbox.
- **Chromecast & TV Support**: Google Cast CAF sender integration for big-screen streaming.

---

## 🛠️ Tech Stack

- **Frontend**: React 19, TypeScript, Vite 6, Tailwind CSS 4, Motion
- **Backend & Database**: Firebase Firestore (multi-tab persistent local cache), Firebase Authentication, Cloud Functions
- **Data & APIs**: The Movie Database (TMDB) API, EmailJS
- **Testing**: Playwright end-to-end test suite

---

## 🚀 Getting Started

### Prerequisites
- Node.js (v20+ recommended)
- npm or pnpm

### 1. Installation
```bash
npm install
```

### 2. Environment Setup
Copy `.env.example` to `.env` and fill in your credentials:
```bash
cp .env.example .env
```
Key configuration values:
- `VITE_FIREBASE_*`: Firebase project credentials
- `TMDB_API_KEY`: The Movie Database API key
- `GEMINI_API_KEY`: Google Gemini API key (optional AI suggestions)
- `EMAILJS_*`: Notification service keys

### 3. Development Server
```bash
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## 📜 Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts Vite development server with hot reload |
| `npm run build` | Compiles production bundle with PWA service worker generation |
| `npm run lint` | Runs TypeScript compiler checks (`tsc --noEmit`) |
| `npm run preview` | Locally previews the production build |

---

## 💾 Database Backups & Scripts

Live Firestore utilities are located in `scripts/`:
- `backup_live_database.mjs`: Exports full Firestore movie database to JSON.
- `restore_to_firestore.mjs`: Restores and backfills movies and configuration from backup.

