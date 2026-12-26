/**
 * Pure, XSS-safe DOM rendering helpers for the CloudMart File Ledger.
 * All Firebase-sourced values are inserted via textContent / createElement only.
 */

const DOC_EXTENSIONS = new Set(["pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "txt", "csv", "md", "rtf"]);
const IMAGE_EXTENSIONS = new Set(["jpg", "jpeg", "png", "gif", "webp", "svg", "bmp", "heic", "avif"]);
const ARCHIVE_EXTENSIONS = new Set(["zip", "rar", "7z", "tar", "gz", "bz2"]);
const MEDIA_EXTENSIONS = new Set(["mp3", "wav", "ogg", "m4a", "flac", "mp4", "mkv", "mov", "webm", "avi"]);

export const CATEGORIES = [
  { id: "all", label: "All" },
  { id: "documents", label: "Docs" },
  { id: "images", label: "Images" },
  { id: "archives", label: "Archives" },
  { id: "media", label: "Media" },
  { id: "other", label: "Other" }
];

export function getExtension(fileName = "", downloadUrl = "") {
  const fromName = extractExt(fileName);
  if (fromName) {
    return fromName;
  }
  if (downloadUrl) {
    try {
      const cleanPath = decodeURIComponent(new URL(downloadUrl).pathname);
      return extractExt(cleanPath);
    } catch {
      return "";
    }
  }
  return "";
}

function extractExt(text) {
  if (!text || typeof text !== "string") {
    return "";
  }
  const base = text.split(/[\\/]/).pop() || "";
  const dotIdx = base.lastIndexOf(".");
  if (dotIdx <= 0 || dotIdx === base.length - 1) {
    return "";
  }
  const ext = base.slice(dotIdx + 1).toLowerCase().replace(/[^a-z0-9]/g, "");
  return ext.length <= 6 ? ext : "";
}

export function getFileCategory(record) {
  const mime = (record.contentType || "").toLowerCase();
  const ext = getExtension(record.fileName, record.downloadUrl);

  if (mime.startsWith("image/") || IMAGE_EXTENSIONS.has(ext)) return "images";
  if (mime.startsWith("audio/") || mime.startsWith("video/") || MEDIA_EXTENSIONS.has(ext)) return "media";
  if (
    mime.includes("zip") ||
    mime.includes("compressed") ||
    mime.includes("archive") ||
    ARCHIVE_EXTENSIONS.has(ext)
  ) return "archives";
  if (
    mime.startsWith("text/") ||
    mime.includes("pdf") ||
    mime.includes("word") ||
    mime.includes("document") ||
    mime.includes("sheet") ||
    mime.includes("presentation") ||
    DOC_EXTENSIONS.has(ext)
  ) return "documents";

  return "other";
}

export function isImageRecord(record) {
  return getFileCategory(record) === "images";
}

export function getBadgeLabel(record) {
  const ext = getExtension(record.fileName, record.downloadUrl);
  if (ext) {
    return ext.slice(0, 4).toUpperCase();
  }
  const mimeSub = (record.contentType || "").split("/")[1];
  if (mimeSub) {
    return mimeSub.replace(/[^a-z0-9]/gi, "").slice(0, 4).toUpperCase() || "FILE";
  }
  return "FILE";
}

export function getReadableType(record) {
  const ext = getExtension(record.fileName, record.downloadUrl);
  if (ext) {
    return ext.toUpperCase();
  }
  if (record.contentType) {
    return record.contentType.split(";")[0];
  }
  return "Unknown";
}

export function formatBytes(bytes) {
  if (typeof bytes !== "number" || !Number.isFinite(bytes) || bytes < 0) {
    return "—";
  }
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, i);
  return `${value >= 10 || i === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[i]}`;
}

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit"
});

export function formatDateTime(timestamp) {
  if (typeof timestamp !== "number" || !Number.isFinite(timestamp) || timestamp <= 0) {
    return "Not logged";
  }
  return dateFormatter.format(new Date(timestamp));
}

export function formatRelativeTime(timestamp) {
  if (typeof timestamp !== "number" || !Number.isFinite(timestamp) || timestamp <= 0) {
    return "";
  }
  const diffSec = Math.floor((Date.now() - timestamp) / 1000);
  if (diffSec < 60) return "just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays === 1) return "yesterday";
  if (diffDays < 30) return `${diffDays}d ago`;
  return "";
}

export function shortenKey(key) {
  if (!key) return "";
  return key.length > 18 ? `${key.slice(0, 15)}…` : key;
}

const shortDateFormatter = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric"
});

export function computeStats(records) {
  const totalFiles = records.length;
  let totalBytes = 0;
  let hasAnySize = false;
  let latestTimestamp = 0;
  const categories = new Set();

  records.forEach((rec) => {
    categories.add(getFileCategory(rec));
    if (typeof rec.sizeBytes === "number" && Number.isFinite(rec.sizeBytes)) {
      totalBytes += rec.sizeBytes;
      hasAnySize = true;
    }
    if (typeof rec.uploadedAt === "number" && rec.uploadedAt > latestTimestamp) {
      latestTimestamp = rec.uploadedAt;
    }
  });

  return {
    totalFiles: String(totalFiles).padStart(2, "0"),
    totalSizeText: hasAnySize ? formatBytes(totalBytes) : "—",
    categoryCount: String(categories.size),
    latestText: latestTimestamp > 0
      ? (formatRelativeTime(latestTimestamp) || shortDateFormatter.format(new Date(latestTimestamp)))
      : "—"
  };
}

export function createSkeletonRows(count = 5) {
  const fragment = document.createDocumentFragment();
  for (let i = 0; i < count; i += 1) {
    const tr = document.createElement("tr");
    tr.className = "skeleton-row";

    const widths = ["skel-sm", "skel-lg", "skel-md", "skel-md", "skel-lg", "skel-sm"];
    widths.forEach((w, idx) => {
      const td = document.createElement("td");
      const bar = document.createElement("div");
      bar.className = `skel-bar ${w}`;
      td.appendChild(bar);
      if (idx === 1) {
        const sub = document.createElement("div");
        sub.className = "skel-bar skel-sub";
        td.appendChild(sub);
      }
      tr.appendChild(td);
    });

    fragment.appendChild(tr);
  }
  return fragment;
}

export function renderFilterTabs(container, records, activeCategory, onSelect) {
  const counts = { all: records.length };
  CATEGORIES.forEach((cat) => {
    if (cat.id !== "all") counts[cat.id] = 0;
  });
  records.forEach((rec) => {
    const cat = getFileCategory(rec);
    counts[cat] = (counts[cat] || 0) + 1;
  });

  const fragment = document.createDocumentFragment();
  CATEGORIES.forEach((cat) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `tab-btn${activeCategory === cat.id ? " active" : ""}`;
    btn.setAttribute("aria-pressed", String(activeCategory === cat.id));

    const label = document.createElement("span");
    label.textContent = cat.label;

    const count = document.createElement("span");
    count.className = "tab-count";
    count.textContent = String(counts[cat.id] || 0);

    btn.append(label, count);
    btn.addEventListener("click", () => onSelect(cat.id));
    fragment.appendChild(btn);
  });

  container.replaceChildren(fragment);
}

function createStampElement(record, category) {
  const stamp = document.createElement("span");
  stamp.className = `ext-stamp cat-${category}`;
  stamp.textContent = getBadgeLabel(record);
  return stamp;
}

export function createLedgerRow(record, index, { onOpenDetails, onCopyUrl, onRequestDelete }) {
  const tr = document.createElement("tr");
  tr.className = "ledger-row";
  tr.dataset.id = record.id;
  tr.addEventListener("click", (event) => {
    if (event.target.closest("a, button")) {
      return;
    }
    onOpenDetails(record);
  });

  const category = getFileCategory(record);

  // Col 0: Editorial index number (01, 02, ...)
  const tdIdx = document.createElement("td");
  tdIdx.className = "cell-idx";
  tdIdx.textContent = String(index + 1).padStart(2, "0");

  // Col 1: File stamp/thumb + filename + key
  const tdFile = document.createElement("td");
  const stack = document.createElement("div");
  stack.className = "file-stack";

  if (isImageRecord(record) && record.isValidUrl) {
    const img = document.createElement("img");
    img.className = "row-thumb";
    img.src = record.downloadUrl;
    img.alt = "";
    img.loading = "lazy";
    img.addEventListener("error", () => {
      img.replaceWith(createStampElement(record, category));
    }, { once: true });
    stack.appendChild(img);
  } else {
    stack.appendChild(createStampElement(record, category));
  }

  const textWrap = document.createElement("div");
  textWrap.className = "file-text";

  const titleEl = document.createElement("div");
  titleEl.className = "file-title";
  titleEl.textContent = record.fileName;
  titleEl.title = record.fileName;

  const keyRow = document.createElement("div");
  keyRow.className = "file-key";
  const keySpan = document.createElement("span");
  keySpan.textContent = shortenKey(record.id);
  keySpan.title = record.id;
  keyRow.appendChild(keySpan);

  if (record.sourceFormat === "string") {
    const tag = document.createElement("span");
    tag.className = "string-tag";
    tag.textContent = "raw url";
    tag.title = "Stored as a plain URL string under /links";
    keyRow.appendChild(tag);
  }

  textWrap.append(titleEl, keyRow);
  stack.appendChild(textWrap);
  tdFile.appendChild(stack);

  // Col 2: Format / Size
  const tdType = document.createElement("td");
  const fmt = document.createElement("span");
  fmt.className = "format-primary";
  fmt.textContent = getReadableType(record);
  const sz = document.createElement("span");
  sz.className = "format-size";
  sz.textContent = formatBytes(record.sizeBytes);
  tdType.append(fmt, sz);

  // Col 3: Uploaded
  const tdDate = document.createElement("td");
  const dateMain = document.createElement("span");
  dateMain.className = "date-main";
  dateMain.textContent = formatDateTime(record.uploadedAt);
  tdDate.appendChild(dateMain);
  const rel = formatRelativeTime(record.uploadedAt);
  if (rel) {
    const dateRel = document.createElement("span");
    dateRel.className = "date-rel";
    dateRel.textContent = rel;
    tdDate.appendChild(dateRel);
  }

  // Col 4: Download Link + inline Copy button
  const tdLink = document.createElement("td");
  tdLink.className = "link-cell";

  if (record.isValidUrl) {
    const group = document.createElement("div");
    group.className = "link-actions";

    const anchor = document.createElement("a");
    anchor.className = "dl-anchor";
    anchor.href = record.downloadUrl;
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";
    anchor.title = record.downloadUrl;
    anchor.textContent = "Open ↗";

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "copy-inline";
    copyBtn.textContent = "Copy";
    copyBtn.setAttribute("aria-label", `Copy download URL for ${record.fileName}`);
    copyBtn.addEventListener("click", async () => {
      const ok = await onCopyUrl(record.downloadUrl, "Copied download URL");
      if (ok) {
        copyBtn.textContent = "Copied ✓";
        copyBtn.classList.add("copied");
        window.setTimeout(() => {
          copyBtn.textContent = "Copy";
          copyBtn.classList.remove("copied");
        }, 1400);
      }
    });

    group.append(anchor, copyBtn);
    tdLink.appendChild(group);
  } else {
    const badTag = document.createElement("span");
    badTag.className = "bad-url-tag";
    badTag.title = record.downloadUrl || "Missing URL";
    badTag.textContent = record.downloadUrl?.startsWith("content://")
      ? "local uri"
      : "invalid url";
    tdLink.appendChild(badTag);
  }

  // Col 5: Delete action (explicitly beside every link)
  const tdAction = document.createElement("td");
  tdAction.className = "cell-action";

  const delBtn = document.createElement("button");
  delBtn.type = "button";
  delBtn.className = "del-btn";
  delBtn.textContent = "Delete";
  delBtn.setAttribute("aria-label", `Delete ${record.fileName} from database`);
  delBtn.addEventListener("click", () => onRequestDelete(record));

  tdAction.appendChild(delBtn);

  tr.append(tdIdx, tdFile, tdType, tdDate, tdLink, tdAction);
  return tr;
}

export function renderDetailMeta(container, record) {
  const rows = [
    ["Record ID", record.id, true],
    ["File name", record.fileName, false],
    ["MIME type", record.contentType || "Not specified", true],
    ["File size", formatBytes(record.sizeBytes), true],
    ["Uploaded", formatDateTime(record.uploadedAt), true],
    ["Entry shape", record.sourceFormat === "string" ? "Plain URL string" : "Structured object", false],
    ["Download URL", record.downloadUrl || "None", true]
  ];

  const fragment = document.createDocumentFragment();
  rows.forEach(([label, value, mono]) => {
    const row = document.createElement("div");
    const dt = document.createElement("dt");
    dt.textContent = label;
    const dd = document.createElement("dd");
    if (mono) {
      const code = document.createElement("code");
      code.textContent = value;
      dd.appendChild(code);
    } else {
      dd.textContent = value;
    }
    row.append(dt, dd);
    fragment.appendChild(row);
  });

  container.replaceChildren(fragment);
}

export function showToast(container, message, variant = "info", durationMs = 2800) {
  const toast = document.createElement("div");
  toast.className = `toast toast-${variant}`;
  toast.setAttribute("role", "status");
  toast.textContent = message;

  container.appendChild(toast);
  window.setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transition = "opacity 0.18s ease";
    window.setTimeout(() => toast.remove(), 200);
  }, durationMs);
}
