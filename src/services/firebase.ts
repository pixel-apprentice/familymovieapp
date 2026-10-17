import { initializeApp } from 'firebase/app';
import { initializeFirestore, memoryLocalCache, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore';
import { initializeAuth, inMemoryPersistence, connectAuthEmulator } from 'firebase/auth';
import { connectFirestoreEmulator } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};

let db: any = null;
let auth: any = null;
let isFirebaseInitialized = false;
// Safari can leave IndexedDB operations pending after a sign-in navigation.
// Device trust lives in the HttpOnly cookie and does not need a disk movie cache.
const isSafari = typeof navigator !== 'undefined' && /AppleWebKit/.test(navigator.userAgent)
  && !/(Chrome|Chromium|Edg|OPR)\//.test(navigator.userAgent);

try {
  if (
    firebaseConfig.apiKey &&
    firebaseConfig.projectId &&
    firebaseConfig.appId &&
    firebaseConfig.apiKey !== 'undefined'
  ) {
    if (import.meta.env.DEV && import.meta.env.VITE_USE_EMULATORS === 'true' && !firebaseConfig.projectId.startsWith('demo-')) {
      throw new Error('Emulators require a demo project.');
    }
    console.log("[Firebase] Configuration found, initializing...");
    const app = initializeApp(firebaseConfig);

    // Keep Safari off its fragile IndexedDB startup path; other browsers retain
    // the existing persistent cache and multi-tab behavior.
    db = initializeFirestore(app, {
      localCache: isSafari ? memoryLocalCache() : persistentLocalCache({
        tabManager: persistentMultipleTabManager()
      })
    }, 'movienight');

    auth = initializeAuth(app, { persistence: inMemoryPersistence });
    if (import.meta.env.DEV && import.meta.env.VITE_USE_EMULATORS === 'true') {
      connectAuthEmulator(auth, 'http://127.0.0.1:9199', { disableWarnings: true });
      connectFirestoreEmulator(db, '127.0.0.1', 8180);
    }
    isFirebaseInitialized = true;
    console.log(`[Firebase] Initialized with ${isSafari ? 'memory' : 'persistent'} movie cache.`);
  } else {
    console.warn("[Firebase] Configuration incomplete. Device authorization is unavailable.");
  }
} catch (error) {
  console.error("Firebase initialization error", error);
}

export { db, auth, isFirebaseInitialized };
