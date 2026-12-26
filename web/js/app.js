/**
 * CloudMart File Ledger — Main Application Entry (Part b: Task 4&5).
 * Reads Firebase Realtime Database node "links" and renders a live editorial
 * table with per-row Delete actions and a slide-over Record Inspector.
 */

import {
  subscribeLinks,
  deleteLink,
  isMockMode,
  getLinksNode,
  getProjectId,
  resetMockData
} from "./links-service.js";
import {
  getFileCategory,
  getBadgeLabel,
  isImageRecord,
  getReadableType,
  formatBytes,
  computeStats,
  createSkeletonRows,
  renderFilterTabs,
  createLedgerRow,
  renderDetailMeta,
  showToast
} from "./ui.js";

const state = {
  records: [],
  isLoading: true,
  hasError: false,
  searchQuery: "",
  activeCategory: "all",
  sortBy: "newest",
  pendingDelete: null,
  activeDetail: null,
  lastFocused: null,
  unsubscribe: null
};

const els = {
  festiveLayer: document.getElementById("festiveLayer"),
  festiveToggle: document.getElementById("festiveToggle"),
  festiveToggleLabel: document.getElementById("festiveToggleLabel"),
  statusBadge: document.getElementById("statusBadge"),
  statusText: document.getElementById("statusText"),
  themeToggle: document.getElementById("themeToggle"),
  themeToggleLabel: document.getElementById("themeToggleLabel"),
  modeBanner: document.getElementById("modeBanner"),
  modeBannerText: document.getElementById("modeBannerText"),
  restoreMockTopBtn: document.getElementById("restoreMockTopBtn"),

  statTotalFiles: document.getElementById("statTotalFiles"),
  statTotalSize: document.getElementById("statTotalSize"),
  statCategories: document.getElementById("statCategories"),
  statLatestUpload: document.getElementById("statLatestUpload"),

  dbNodeLabel: document.getElementById("dbNodeLabel"),
  projectIdLabel: document.getElementById("projectIdLabel"),
  filterTabs: document.getElementById("filterTabs"),
  sortSelect: document.getElementById("sortSelect"),
  searchInput: document.getElementById("searchInput"),
  searchHint: document.getElementById("searchHint"),
  clearSearchBtn: document.getElementById("clearSearchBtn"),

  errorBanner: document.getElementById("errorBanner"),
  errorTitle: document.getElementById("errorTitle"),
  errorMessage: document.getElementById("errorMessage"),
  retryBtn: document.getElementById("retryBtn"),

  linksTable: document.getElementById("linksTable"),
  linksTableBody: document.getElementById("linksTableBody"),
  emptyState: document.getElementById("emptyState"),
  emptyTitle: document.getElementById("emptyTitle"),
  emptyDescription: document.getElementById("emptyDescription"),
  resetFiltersBtn: document.getElementById("resetFiltersBtn"),
  restoreMockBtn: document.getElementById("restoreMockBtn"),
  resultsCount: document.getElementById("resultsCount"),

  detailBackdrop: document.getElementById("detailBackdrop"),
  detailDrawer: document.getElementById("detailDrawer"),
  detailTypeStamp: document.getElementById("detailTypeStamp"),
  detailTitle: document.getElementById("detailTitle"),
  detailSubtitle: document.getElementById("detailSubtitle"),
  detailPreviewWrap: document.getElementById("detailPreviewWrap"),
  detailPreviewImg: document.getElementById("detailPreviewImg"),
  detailMetaList: document.getElementById("detailMetaList"),
  closeDetailBtn: document.getElementById("closeDetailBtn"),
  detailDeleteBtn: document.getElementById("detailDeleteBtn"),
  detailCopyUrlBtn: document.getElementById("detailCopyUrlBtn"),
  detailOpenLink: document.getElementById("detailOpenLink"),

  deleteModal: document.getElementById("deleteModal"),
  deleteFileName: document.getElementById("deleteFileName"),
  deletePathLabel: document.getElementById("deletePathLabel"),
  cancelDeleteBtn: document.getElementById("cancelDeleteBtn"),
  confirmDeleteBtn: document.getElementById("confirmDeleteBtn"),

  toastStack: document.getElementById("toastStack")
};

function init() {
  els.dbNodeLabel.textContent = `/${getLinksNode()}`;
  els.projectIdLabel.textContent = getProjectId();
  syncThemeLabel();
  syncFestiveLabel();
  populateFestiveLayer();

  if (isMockMode()) {
    els.modeBanner.classList.remove("hidden");
    els.modeBannerText.textContent =
      "Showing sample records locally. Populate web/js/firebase-config.js and set USE_MOCK = false to sync live data from Firebase.";
  }

  bindEvents();
  startSubscription();
}

const FESTIVE_EMOJIS = [
  "🎄", "❄️", "🎁", "⭐", "🎅", "🔔", "✨", "⛄", "🦌", "🍬", "❄️", "✨", "🎄", "❄️"
];

function populateFestiveLayer() {
  if (!els.festiveLayer || els.festiveLayer.childElementCount > 0) {
    return;
  }

  // Deterministic spread: rich in the left/right margins + light flakes across the center
  const slots = [
    { x: 2, size: 30, dur: 22, delay: -2, alpha: 0.42, sway: 16, rotStart: -12, rotEnd: 18, restY: 14 },
    { x: 6, size: 22, dur: 17, delay: -8, alpha: 0.38, sway: 20, rotStart: 0, rotEnd: 220, restY: 42 },
    { x: 9, size: 26, dur: 24, delay: -14, alpha: 0.34, sway: 14, rotStart: -20, rotEnd: 20, restY: 72 },
    { x: 14, size: 18, dur: 19, delay: -5, alpha: 0.32, sway: 22, rotStart: 0, rotEnd: 180, restY: 28 },
    { x: 20, size: 20, dur: 26, delay: -11, alpha: 0.24, sway: 18, rotStart: -10, rotEnd: 25, restY: 60 },
    { x: 28, size: 16, dur: 21, delay: -3, alpha: 0.22, sway: 14, rotStart: 0, rotEnd: 360, restY: 18 },
    { x: 37, size: 17, dur: 28, delay: -16, alpha: 0.18, sway: 20, rotStart: -15, rotEnd: 15, restY: 82 },
    { x: 46, size: 15, dur: 25, delay: -7, alpha: 0.18, sway: 16, rotStart: 0, rotEnd: 190, restY: 36 },
    { x: 56, size: 16, dur: 27, delay: -19, alpha: 0.18, sway: 18, rotStart: -12, rotEnd: 12, restY: 68 },
    { x: 67, size: 18, dur: 20, delay: -6, alpha: 0.22, sway: 20, rotStart: 0, rotEnd: 280, restY: 22 },
    { x: 76, size: 22, dur: 23, delay: -12, alpha: 0.28, sway: 16, rotStart: -16, rotEnd: 16, restY: 54 },
    { x: 84, size: 25, dur: 18, delay: -4, alpha: 0.34, sway: 22, rotStart: 0, rotEnd: 240, restY: 16 },
    { x: 90, size: 28, dur: 24, delay: -15, alpha: 0.38, sway: 14, rotStart: -10, rotEnd: 20, restY: 46 },
    { x: 95, size: 24, dur: 19, delay: -9, alpha: 0.40, sway: 18, rotStart: 0, rotEnd: 300, restY: 76 },
    { x: 4, size: 19, dur: 29, delay: -20, alpha: 0.30, sway: 12, rotStart: 0, rotEnd: 140, restY: 88 },
    { x: 92, size: 21, dur: 27, delay: -1, alpha: 0.32, sway: 14, rotStart: -14, rotEnd: 14, restY: 30 },
    { x: 11, size: 16, dur: 16, delay: -13, alpha: 0.36, sway: 24, rotStart: 0, rotEnd: 360, restY: 56 },
    { x: 88, size: 17, dur: 15, delay: -6, alpha: 0.36, sway: 22, rotStart: 0, rotEnd: 360, restY: 64 }
  ];

  const fragment = document.createDocumentFragment();
  slots.forEach((slot, i) => {
    const emoji = FESTIVE_EMOJIS[i % FESTIVE_EMOJIS.length];
    const span = document.createElement("span");
    span.className = `festive-emoji${emoji === "❄️" || emoji === "✨" ? " festive-snowflake" : ""}`;
    span.textContent = emoji;
    span.style.setProperty("--x", `${slot.x}%`);
    span.style.setProperty("--size", `${slot.size}px`);
    span.style.setProperty("--dur", `${slot.dur}s`);
    span.style.setProperty("--delay", `${slot.delay}s`);
    span.style.setProperty("--alpha", String(slot.alpha));
    span.style.setProperty("--sway", `${slot.sway}px`);
    span.style.setProperty("--sway-dur", `${4 + (i % 4)}s`);
    span.style.setProperty("--rot-start", `${slot.rotStart}deg`);
    span.style.setProperty("--rot-end", `${slot.rotEnd}deg`);
    span.style.setProperty("--rest-y", `${slot.restY}vh`);
    fragment.appendChild(span);
  });

  els.festiveLayer.appendChild(fragment);
}

function syncFestiveLabel() {
  const isOn = document.documentElement.getAttribute("data-festive") === "on";
  els.festiveToggle.setAttribute("aria-pressed", String(isOn));
  els.festiveToggleLabel.textContent = isOn ? "🎄 Festive" : "Festive Off";
}

function toggleFestive() {
  const root = document.documentElement;
  const next = root.getAttribute("data-festive") === "on" ? "off" : "on";
  root.setAttribute("data-festive", next);
  syncFestiveLabel();
  try {
    localStorage.setItem("cloudmart-festive", next);
  } catch {
    // Ignore storage errors (private browsing)
  }
}

function syncThemeLabel() {
  const isDark = document.documentElement.getAttribute("data-theme") === "dark";
  els.themeToggleLabel.textContent = isDark ? "Light" : "Dark";
}

function toggleTheme() {
  const root = document.documentElement;
  const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
  root.setAttribute("data-theme", next);
  syncThemeLabel();
  try {
    localStorage.setItem("cloudmart-theme", next);
  } catch {
    // Ignore storage errors (private browsing)
  }
}

function syncSearchChrome() {
  const hasText = Boolean(state.searchQuery);
  els.clearSearchBtn.classList.toggle("hidden", !hasText);
  els.searchHint.classList.toggle("hidden", hasText);
}

function bindEvents() {
  els.themeToggle.addEventListener("click", toggleTheme);
  els.festiveToggle.addEventListener("click", toggleFestive);

  els.searchInput.addEventListener("input", () => {
    state.searchQuery = els.searchInput.value;
    syncSearchChrome();
    render();
  });

  els.clearSearchBtn.addEventListener("click", () => {
    state.searchQuery = "";
    els.searchInput.value = "";
    syncSearchChrome();
    els.searchInput.focus();
    render();
  });

  els.sortSelect.addEventListener("change", () => {
    state.sortBy = els.sortSelect.value;
    render();
  });

  els.resetFiltersBtn.addEventListener("click", () => {
    state.searchQuery = "";
    state.activeCategory = "all";
    els.searchInput.value = "";
    syncSearchChrome();
    render();
  });

  const handleRestoreMock = () => {
    resetMockData();
    showToast(els.toastStack, "Sample records restored.", "info");
  };
  els.restoreMockBtn.addEventListener("click", handleRestoreMock);
  els.restoreMockTopBtn.addEventListener("click", handleRestoreMock);

  els.retryBtn.addEventListener("click", startSubscription);

  // Inspector Drawer
  els.closeDetailBtn.addEventListener("click", closeDetailDrawer);
  els.detailBackdrop.addEventListener("click", closeDetailDrawer);
  els.detailDeleteBtn.addEventListener("click", () => {
    const record = state.activeDetail;
    closeDetailDrawer();
    if (record) {
      openDeleteModal(record);
    }
  });
  els.detailCopyUrlBtn.addEventListener("click", () => {
    if (state.activeDetail?.isValidUrl) {
      copyToClipboard(state.activeDetail.downloadUrl, "Copied download URL");
    }
  });
  els.detailPreviewImg.addEventListener("error", () => {
    els.detailPreviewWrap.classList.add("hidden");
  });

  // Delete Modal
  els.cancelDeleteBtn.addEventListener("click", closeDeleteModal);
  els.confirmDeleteBtn.addEventListener("click", confirmDelete);
  els.deleteModal.addEventListener("click", (event) => {
    if (event.target === els.deleteModal && !els.confirmDeleteBtn.disabled) {
      closeDeleteModal();
    }
  });

  // Keyboard shortcuts ("/" to search, "Esc" to close overlays or clear search)
  document.addEventListener("keydown", (event) => {
    const modalOpen = !els.deleteModal.classList.contains("hidden");
    const drawerOpen = !els.detailDrawer.classList.contains("hidden");

    if (event.key === "Escape") {
      if (modalOpen && !els.confirmDeleteBtn.disabled) {
        closeDeleteModal();
      } else if (drawerOpen) {
        closeDetailDrawer();
      } else if (document.activeElement === els.searchInput && state.searchQuery) {
        state.searchQuery = "";
        els.searchInput.value = "";
        syncSearchChrome();
        render();
      }
      return;
    }

    if (event.key === "/" && !modalOpen && !drawerOpen) {
      const tag = document.activeElement?.tagName;
      if (tag !== "INPUT" && tag !== "TEXTAREA" && tag !== "SELECT") {
        event.preventDefault();
        els.searchInput.focus();
      }
    }
  });
}

function updateStatusBadge(kind, label) {
  const shortLabels = {
    live: "live",
    mock: "mock data",
    connecting: "connecting",
    error: "offline"
  };
  els.statusBadge.className = `status-indicator status-${kind}`;
  els.statusText.textContent = shortLabels[kind] || label.toLowerCase();
  els.statusBadge.title = label;
}

function startSubscription() {
  if (typeof state.unsubscribe === "function") {
    state.unsubscribe();
    state.unsubscribe = null;
  }

  state.isLoading = true;
  state.hasError = false;
  els.errorBanner.classList.add("hidden");
  render();

  state.unsubscribe = subscribeLinks({
    onStatus: (kind, label) => updateStatusBadge(kind, label),
    onData: (records) => {
      state.isLoading = false;
      state.hasError = false;
      state.records = records;
      els.errorBanner.classList.add("hidden");
      render();
    },
    onError: (error) => {
      state.isLoading = false;
      state.hasError = true;
      state.records = [];
      els.errorTitle.textContent = `Unable to read /${getLinksNode()}`;
      els.errorMessage.textContent = error?.message || "Verify firebase-config.js and Realtime Database rules.";
      els.errorBanner.classList.remove("hidden");
      render();
    }
  });
}

function getVisibleRecords() {
  const query = state.searchQuery.trim().toLowerCase();

  const filtered = state.records.filter((rec) => {
    if (state.activeCategory !== "all" && getFileCategory(rec) !== state.activeCategory) {
      return false;
    }
    if (!query) {
      return true;
    }
    return (
      rec.fileName.toLowerCase().includes(query) ||
      rec.downloadUrl.toLowerCase().includes(query) ||
      rec.id.toLowerCase().includes(query) ||
      rec.contentType.toLowerCase().includes(query)
    );
  });

  return filtered.slice().sort((a, b) => {
    switch (state.sortBy) {
      case "oldest":
        return (a.uploadedAt ?? Number.MAX_SAFE_INTEGER) - (b.uploadedAt ?? Number.MAX_SAFE_INTEGER);
      case "name":
        return a.fileName.localeCompare(b.fileName, undefined, { sensitivity: "base" });
      case "size":
        return (b.sizeBytes ?? -1) - (a.sizeBytes ?? -1);
      case "newest":
      default:
        return (b.uploadedAt ?? 0) - (a.uploadedAt ?? 0);
    }
  });
}

function render() {
  // Ledger metrics
  if (state.isLoading || state.hasError) {
    els.statTotalFiles.textContent = "—";
    els.statTotalSize.textContent = "—";
    els.statCategories.textContent = "—";
    els.statLatestUpload.textContent = "—";
  } else {
    const stats = computeStats(state.records);
    els.statTotalFiles.textContent = stats.totalFiles;
    els.statTotalSize.textContent = stats.totalSizeText;
    els.statCategories.textContent = stats.categoryCount;
    els.statLatestUpload.textContent = stats.latestText;
  }

  // Filter tabs
  renderFilterTabs(els.filterTabs, state.records, state.activeCategory, (categoryId) => {
    state.activeCategory = categoryId;
    render();
  });

  // Restore button in preview banner when mock store is emptied
  els.restoreMockTopBtn.classList.toggle("hidden", !(isMockMode() && !state.isLoading && state.records.length === 0));

  // Loading state
  if (state.isLoading) {
    els.linksTable.classList.remove("hidden");
    els.emptyState.classList.add("hidden");
    els.linksTableBody.replaceChildren(createSkeletonRows(5));
    els.resultsCount.textContent = "syncing…";
    return;
  }

  // Error state (don't display misleading empty message below error strip)
  if (state.hasError) {
    els.linksTable.classList.add("hidden");
    els.linksTableBody.replaceChildren();
    els.emptyState.classList.add("hidden");
    els.resultsCount.textContent = "connection error";
    return;
  }

  const visible = getVisibleRecords();
  const hasFilters = Boolean(state.searchQuery.trim()) || state.activeCategory !== "all";

  if (visible.length === 0) {
    els.linksTable.classList.add("hidden");
    els.linksTableBody.replaceChildren();
    els.emptyState.classList.remove("hidden");

    if (hasFilters && state.records.length > 0) {
      els.emptyTitle.textContent = "No matching entries.";
      els.emptyDescription.textContent = "Adjust your search filter or switch back to the All category tab.";
      els.resetFiltersBtn.classList.remove("hidden");
      els.restoreMockBtn.classList.add("hidden");
    } else {
      els.emptyTitle.textContent = "No files uploaded yet.";
      els.emptyDescription.textContent =
        "Upload any file from the CloudMart Android client and its download link will appear here immediately.";
      els.resetFiltersBtn.classList.add("hidden");
      els.restoreMockBtn.classList.toggle("hidden", !isMockMode());
    }

    els.resultsCount.textContent = hasFilters
      ? `0 of ${state.records.length} records`
      : "0 records";
    return;
  }

  els.linksTable.classList.remove("hidden");
  els.emptyState.classList.add("hidden");

  const fragment = document.createDocumentFragment();
  visible.forEach((record, index) => {
    fragment.appendChild(
      createLedgerRow(record, index, {
        onOpenDetails: openDetailDrawer,
        onCopyUrl: copyToClipboard,
        onRequestDelete: openDeleteModal
      })
    );
  });
  els.linksTableBody.replaceChildren(fragment);

  els.resultsCount.textContent =
    visible.length === state.records.length
      ? `${visible.length} ${visible.length === 1 ? "record" : "records"}`
      : `${visible.length} of ${state.records.length} records`;
}

function openDetailDrawer(record) {
  state.lastFocused = document.activeElement;
  state.activeDetail = record;

  const category = getFileCategory(record);
  els.detailTypeStamp.className = `ext-stamp cat-${category}`;
  els.detailTypeStamp.textContent = getBadgeLabel(record);
  els.detailTitle.textContent = record.fileName;
  els.detailSubtitle.textContent = `${getReadableType(record)} · ${formatBytes(record.sizeBytes)}`;
  renderDetailMeta(els.detailMetaList, record);

  if (isImageRecord(record) && record.isValidUrl) {
    els.detailPreviewImg.src = record.downloadUrl;
    els.detailPreviewImg.alt = `Preview of ${record.fileName}`;
    els.detailPreviewWrap.classList.remove("hidden");
  } else {
    els.detailPreviewImg.removeAttribute("src");
    els.detailPreviewWrap.classList.add("hidden");
  }

  if (record.isValidUrl) {
    els.detailOpenLink.href = record.downloadUrl;
    els.detailOpenLink.classList.remove("hidden");
    els.detailCopyUrlBtn.classList.remove("hidden");
  } else {
    els.detailOpenLink.href = "#";
    els.detailOpenLink.classList.add("hidden");
    els.detailCopyUrlBtn.classList.add("hidden");
  }

  els.detailBackdrop.classList.remove("hidden");
  els.detailDrawer.classList.remove("hidden");
  els.closeDetailBtn.focus();
}

function closeDetailDrawer() {
  state.activeDetail = null;
  els.detailPreviewImg.removeAttribute("src");
  els.detailBackdrop.classList.add("hidden");
  els.detailDrawer.classList.add("hidden");
  restoreFocus();
}

function openDeleteModal(record) {
  state.lastFocused = document.activeElement;
  state.pendingDelete = record;
  els.deleteFileName.textContent = record.fileName;
  els.deletePathLabel.textContent = `/${getLinksNode()}/${record.id}`;
  els.confirmDeleteBtn.disabled = false;
  els.confirmDeleteBtn.textContent = "Delete record";
  els.cancelDeleteBtn.disabled = false;
  els.deleteModal.classList.remove("hidden");
  els.cancelDeleteBtn.focus();
}

function closeDeleteModal() {
  state.pendingDelete = null;
  els.deleteModal.classList.add("hidden");
  restoreFocus();
}

async function confirmDelete() {
  const target = state.pendingDelete;
  if (!target) return;

  els.confirmDeleteBtn.disabled = true;
  els.cancelDeleteBtn.disabled = true;
  els.confirmDeleteBtn.textContent = "Deleting…";

  try {
    await deleteLink(target.id);
    closeDeleteModal();
    showToast(els.toastStack, `Removed "${target.fileName}" from /${getLinksNode()}.`, "success");
  } catch (error) {
    els.confirmDeleteBtn.disabled = false;
    els.cancelDeleteBtn.disabled = false;
    els.confirmDeleteBtn.textContent = "Delete record";
    showToast(
      els.toastStack,
      `Delete failed: ${error?.message || "check database rules."}`,
      "error",
      4500
    );
  }
}

function restoreFocus() {
  if (state.lastFocused && typeof state.lastFocused.focus === "function") {
    state.lastFocused.focus();
  }
  state.lastFocused = null;
}

async function copyToClipboard(text, successMessage) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
    } else {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      textarea.remove();
    }
    showToast(els.toastStack, successMessage, "success");
    return true;
  } catch {
    showToast(els.toastStack, "Could not copy URL.", "error");
    return false;
  }
}

init();
