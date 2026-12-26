# CloudMart Web Client — Handoff Guide for Ahmed

The **Part (b) Web App** is complete in `web/` and ready to connect to Firebase and deploy to **Firebase Hosting**.

- **Zero build step** (plain HTML + CSS + ES modules, modular Firebase JS SDK v10 via CDN)
- **Live table** reading Realtime Database node `/links` (supports both structured objects **and** plain URL strings)
- **Per-row Delete button** calling `remove(child(ref(db, "links"), id))`
- **Features:** Light/Dark theme, toggleable **🎄 Festive** floating emoji mode, search (`/` shortcut), category tabs, sorting, inline `Copy` → `Copied ✓`, and a right-hand Record Inspector drawer

---

## 1. Local Preview (Right Now, Mock Mode)

From the repo root (`Cloud-Computing-Task`):

```powershell
python -m http.server 8080 --directory web
```

Open `http://localhost:8080`. It runs in **Mock Mode** (`USE_MOCK = true`) until you add the Web App config below.

---

## 2. Connect to Firebase (Same Project as Android!)

1. Open [Firebase Console](https://console.firebase.google.com/) → project **`cloud-computing-task-56aa8`** (**do not create a new project**).
2. Verify **Realtime Database** is created and note its exact `databaseURL`.
3. Verify **Firebase Storage** is enabled (`cloud-computing-task-56aa8.firebasestorage.app`).
4. Go to **Project Settings → Your apps → Add Web app (`</>`)**.
5. Update **`web/js/firebase-config.js`**:
   - Paste `apiKey`, `databaseURL`, and `appId` (confirm `authDomain`, `projectId`, `storageBucket`, `messagingSenderId` match).
   - Flip **`USE_MOCK = false`**.
6. **Re-download `app/google-services.json`** after confirming Realtime Database exists — the current file in the repo is missing `firebase_url`.

---

## 3. Shared Data Contract (Android Part a → Web Part b)

- **Storage path:** `uploads/{uuid}_{safeFileName}` (accept **`*/*`** — any file type!)
- **Realtime Database node:** **`links/{pushKey}`**

Recommended object shape (what Android writes after `putFile` → `downloadUrl` succeeds):

```json
{
  "id": "-OFxyz123PushKey",
  "fileName": "report.pdf",
  "contentType": "application/pdf",
  "sizeBytes": 1482930,
  "downloadUrl": "https://firebasestorage.googleapis.com/...",
  "uploadedAt": 1766760000000
}
```

> **Tip:** Plain URL strings (`links/{key}: "https://..."`) are also supported safely by the web table if you want to test manually in Firebase Console.

### Two Important Fixes Needed in Android (`FirebaseHelper.kt`)
1. **Remove the 2.5s timeout / `content://` fallback** for `links/` uploads — wait for real `putFile` → `downloadUrl` so only valid `https://` URLs are written (browsers cannot open `content://` URIs).
2. **Force direct file download (recommended):** When uploading to Firebase Storage, set `contentDisposition` in `StorageMetadata`:
   ```kotlin
   val metadata = StorageMetadata.Builder()
       .setContentType(mimeType)
       .setContentDisposition("attachment; filename=\"$safeFileName\"")
       .build()
   ```
   That makes clicking **Open ↗** in the web table download PDFs/images/media straight to the device instead of only previewing them in a tab.

---

## 4. Firebase Hosting & Rules Files (Repo Root)

Create these 4 files in `Cloud-Computing-Task/`:

### `.firebaserc`
```json
{
  "projects": {
    "default": "cloud-computing-task-56aa8"
  }
}
```

### `firebase.json`
```json
{
  "database": {
    "rules": "database.rules.json"
  },
  "storage": {
    "rules": "storage.rules"
  },
  "hosting": {
    "public": "web",
    "ignore": ["firebase.json", "**/.*", "**/node_modules/**"],
    "cleanUrls": true,
    "headers": [
      {
        "source": "**/*.@(js|css)",
        "headers": [{ "key": "Cache-Control", "value": "public, max-age=3600" }]
      }
    ]
  }
}
```

### `database.rules.json`
*(Allows reading `/links`, writing validated objects or URL strings, and **deleting** records via `!newData.exists()`. Update the expiry timestamp to shortly after your lab deadline.)*

```json
{
  "rules": {
    "links": {
      ".read": true,
      "$linkId": {
        ".write": "now < 1800000000000",
        ".validate": "!newData.exists() || newData.isString() || (newData.hasChildren(['downloadUrl']) && newData.child('downloadUrl').isString())"
      }
    },
    "orders": {
      ".read": true,
      "$orderId": {
        ".write": "now < 1800000000000"
      }
    }
  }
}
```

### `storage.rules`
*(Allows **any file type** under `uploads/` up to 25 MB, while keeping `order_images/` restricted to images.)*

```text
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    match /uploads/{fileName} {
      allow read: if true;
      allow write: if request.time < timestamp.date(2027, 1, 15)
                   && request.resource.size < 25 * 1024 * 1024;
    }
    match /order_images/{fileName} {
      allow read: if true;
      allow write: if request.time < timestamp.date(2027, 1, 15)
                   && request.resource.size < 5 * 1024 * 1024
                   && request.resource.contentType.matches('image/.*');
    }
  }
}
```

---

## 5. Deploy Command

```powershell
npm install -g firebase-tools
firebase login
firebase deploy --only hosting,database,storage
```

Live URL after deploy:
- `https://cloud-computing-task-56aa8.web.app`
- `https://cloud-computing-task-56aa8.firebaseapp.com`

---

## 6. Final Verification Checklist

- [ ] Both `app/google-services.json` and `web/js/firebase-config.js` show `cloud-computing-task-56aa8`
- [ ] Uploading a `.pdf`, an image, and a `.zip`/`.txt` from Android writes real `https://` URLs under `/links`
- [ ] Opening the live `.web.app` URL shows all uploaded links automatically in the table (status pill shows **`live`**)
- [ ] Uploading a new file on Android while the webpage is open adds the row **without refreshing**
- [ ] Clicking **Delete** removes that record from `/links` in Firebase Console and stays gone after refresh
- [ ] Existing Android **Task 2 (FCM)** and **Task 3&4 (Shop/Orders)** still work
