/**
 * Data access layer for Realtime Database node "links".
 * Supports seamless switching between local Mock Mode and live Firebase JS SDK v10.
 */

import { USE_MOCK, LINKS_NODE, firebaseConfig } from "./firebase-config.js";
import { createInitialMockLinks } from "./mock-data.js";

const FIREBASE_SDK_VERSION = "10.14.1";
const INVALID_RTDB_KEY_PATTERN = /[.#$\[\]/]/;

let firebaseModules = null;
let firebaseDb = null;

// In-memory mock store for local UI development
let mockStore = createInitialMockLinks();
const mockSubscribers = new Set();

export function isMockMode() {
  return Boolean(USE_MOCK);
}

export function getLinksNode() {
  return LINKS_NODE;
}

export function getProjectId() {
  return firebaseConfig?.projectId || "unconfigured-project";
}

/**
 * Strictly validates that a URL uses http: or https: before rendering as a link or image.
 * Blocks javascript:, data:, content:, file:, and malformed strings.
 */
export function isValidHttpUrl(value) {
  if (typeof value !== "string" || !value.trim()) {
    return false;
  }
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function isSafeRtdbKey(key) {
  return typeof key === "string" && key.length > 0 && !INVALID_RTDB_KEY_PATTERN.test(key);
}

/**
 * Attempts to derive a clean display file name from a download URL
 * (handles encoded Firebase Storage paths like /o/uploads%2F<uuid>_report.pdf?alt=media).
 */
export function extractFileNameFromUrl(rawUrl) {
  if (!isValidHttpUrl(rawUrl)) {
    return "Shared File";
  }
  try {
    const url = new URL(rawUrl);
    const decodedPath = decodeURIComponent(url.pathname);
    const lastSegment = decodedPath.split("/").filter(Boolean).pop() || "Shared File";
    // Strip optional "<uuid>_" or "<shortId>_" prefix when stored under uploads/
    const cleaned = lastSegment.replace(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}_/i, "");
    return cleaned || lastSegment;
  } catch {
    return "Shared File";
  }
}

/**
 * Normalizes a single child entry under /links/{key}.
 * Handles both the agreed object schema and plain URL strings safely.
 */
export function normalizeLinkEntry(key, rawValue) {
  if (typeof rawValue === "string") {
    const url = rawValue.trim();
    const isValid = isValidHttpUrl(url);
    return {
      id: key,
      fileName: isValid ? extractFileNameFromUrl(url) : "Invalid / Local Reference",
      contentType: "",
      sizeBytes: null,
      downloadUrl: url,
      uploadedAt: null,
      isValidUrl: isValid,
      sourceFormat: "string"
    };
  }

  if (rawValue && typeof rawValue === "object") {
    const candidateUrl = String(
      rawValue.downloadUrl ?? rawValue.url ?? rawValue.link ?? rawValue.fileUrl ?? ""
    ).trim();
    const isValid = isValidHttpUrl(candidateUrl);

    const candidateName = String(rawValue.fileName ?? rawValue.name ?? "").trim();
    const fileName = candidateName || (isValid ? extractFileNameFromUrl(candidateUrl) : "Untitled File");

    const rawSize = rawValue.sizeBytes ?? rawValue.size ?? null;
    const sizeBytes = typeof rawSize === "number" && Number.isFinite(rawSize) && rawSize >= 0
      ? rawSize
      : null;

    const rawTimestamp = rawValue.uploadedAt ?? rawValue.timestamp ?? null;
    const uploadedAt = typeof rawTimestamp === "number" && Number.isFinite(rawTimestamp) && rawTimestamp > 0
      ? rawTimestamp
      : null;

    const contentType = typeof rawValue.contentType === "string"
      ? rawValue.contentType.trim()
      : (typeof rawValue.mimeType === "string" ? rawValue.mimeType.trim() : "");

    return {
      id: key,
      fileName,
      contentType,
      sizeBytes,
      downloadUrl: candidateUrl,
      uploadedAt,
      isValidUrl: isValid,
      sourceFormat: "object"
    };
  }

  return {
    id: key,
    fileName: "Unrecognized Record",
    contentType: "",
    sizeBytes: null,
    downloadUrl: "",
    uploadedAt: null,
    isValidUrl: false,
    sourceFormat: "unknown"
  };
}

function validateLiveConfig() {
  const requiredFields = ["apiKey", "databaseURL", "projectId", "appId"];
  const missing = requiredFields.filter((field) => {
    const val = firebaseConfig?.[field];
    return typeof val !== "string" || !val.trim() || val.includes("YOUR_");
  });

  if (missing.length > 0) {
    throw new Error(
      `Firebase Web config is incomplete (missing: ${missing.join(", ")}). Update web/js/firebase-config.js with values from project "${getProjectId()}".`
    );
  }
}

async function ensureFirebaseDb() {
  if (firebaseDb && firebaseModules) {
    return { db: firebaseDb, modules: firebaseModules };
  }

  validateLiveConfig();

  const [appMod, dbMod] = await Promise.all([
    import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-app.js`),
    import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-database.js`)
  ]);

  const existingApps = typeof appMod.getApps === "function" ? appMod.getApps() : [];
  const app = existingApps.length > 0
    ? appMod.getApp()
    : appMod.initializeApp(firebaseConfig);

  firebaseDb = dbMod.getDatabase(app);
  firebaseModules = dbMod;

  return { db: firebaseDb, modules: firebaseModules };
}

function snapshotObjectToList(rawMap) {
  if (!rawMap || typeof rawMap !== "object") {
    return [];
  }
  return Object.entries(rawMap).map(([key, value]) => normalizeLinkEntry(key, value));
}

function notifyMockSubscribers() {
  const list = snapshotObjectToList(mockStore);
  mockSubscribers.forEach((cb) => cb(list));
}

/**
 * Subscribes to live updates from /links (or mockStore in Mock Mode).
 * Returns an unsubscribe function.
 */
export function subscribeLinks({ onData, onError, onStatus }) {
  if (isMockMode()) {
    onStatus?.("mock", "Mock Mode · Sample Data");
    mockSubscribers.add(onData);

    const timer = window.setTimeout(() => {
      onData(snapshotObjectToList(mockStore));
    }, 260);

    return () => {
      window.clearTimeout(timer);
      mockSubscribers.delete(onData);
    };
  }

  let cancelled = false;
  let unsubscribeFn = null;

  onStatus?.("connecting", "Connecting…");

  ensureFirebaseDb()
    .then(({ db, modules }) => {
      if (cancelled) {
        return;
      }
      const linksRef = modules.ref(db, LINKS_NODE);
      unsubscribeFn = modules.onValue(
        linksRef,
        (snapshot) => {
          onStatus?.("live", "Live · Realtime DB");
          onData(snapshotObjectToList(snapshot.exists() ? snapshot.val() : null));
        },
        (error) => {
          onStatus?.("error", "Connection Error");
          onError?.(error);
        }
      );
    })
    .catch((error) => {
      if (cancelled) {
        return;
      }
      onStatus?.("error", "Config / Network Error");
      onError?.(error);
    });

  return () => {
    cancelled = true;
    if (typeof unsubscribeFn === "function") {
      unsubscribeFn();
    }
  };
}

/**
 * Deletes a single record from Realtime Database node /links/{id}.
 */
export async function deleteLink(linkId) {
  if (!isSafeRtdbKey(linkId)) {
    throw new Error("Invalid record ID. Deletion cancelled.");
  }

  if (isMockMode()) {
    await new Promise((resolve) => window.setTimeout(resolve, 180));
    if (Object.prototype.hasOwnProperty.call(mockStore, linkId)) {
      delete mockStore[linkId];
      notifyMockSubscribers();
    }
    return;
  }

  const { db, modules } = await ensureFirebaseDb();
  const targetRef = modules.child(modules.ref(db, LINKS_NODE), linkId);
  await modules.remove(targetRef);
}

/**
 * Restores initial mock entries (available only in Mock Mode).
 */
export function resetMockData() {
  if (!isMockMode()) {
    return;
  }
  mockStore = createInitialMockLinks();
  notifyMockSubscribers();
}
