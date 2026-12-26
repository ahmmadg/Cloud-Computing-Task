/**
 * Firebase Web App configuration — Handoff file for Ahmed.
 *
 * Pre-filled from app/google-services.json:
 *   projectId:         "cloud-computing-task-56aa8"
 *   storageBucket:     "cloud-computing-task-56aa8.firebasestorage.app"
 *   messagingSenderId: "562935207555"
 *   authDomain:        "cloud-computing-task-56aa8.firebaseapp.com"
 *
 * Remaining steps for Ahmed:
 * 1. Open Firebase Console -> Project "cloud-computing-task-56aa8"
 *    (MUST be the same project as app/google-services.json).
 * 2. Project Settings -> Your apps -> Add Web app (</>).
 * 3. Paste the generated apiKey, databaseURL, and appId below
 *    (verify the other fields match your Web App snippet).
 * 4. Change USE_MOCK from true to false.
 * 5. Deploy from repo root: `firebase deploy --only hosting,database,storage`.
 */

export const USE_MOCK = true;

export const LINKS_NODE = "links";

export const firebaseConfig = {
  apiKey: "",
  authDomain: "cloud-computing-task-56aa8.firebaseapp.com",
  databaseURL: "",
  projectId: "cloud-computing-task-56aa8",
  storageBucket: "cloud-computing-task-56aa8.firebasestorage.app",
  messagingSenderId: "562935207555",
  appId: ""
};
