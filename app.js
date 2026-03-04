/**
 * Flomo Monthly Review App — Main Entry
 * Supports multi-file import, persistent local storage, and month timeline browsing.
 */
(function () {
  "use strict";

  // --- Storage constants ---
  const DB_NAME = "flomo-review-db";
  const DB_VERSION = 1;
  const STORE_NAME = "archives";
  const LOCAL_STORAGE_KEY = "flomo-review-archives-v1";
  const WHITELIST_STORAGE_KEY = "flomo-keyword-whitelist";

  // --- Runtime state ---
  let parsedData = null; // Current dataset shown in dashboard
  let combinedData = null; // All deduplicated memos from local storage
  let archives = []; // Uploaded file records
  let currentMonthIndex = 0;
  let currentMonthResults = null;
  let dbPromise = null;
  let storageMode = "indexedDB";

  // --- Macro view state ---
  let currentViewMode = "month"; // "month" | "quarter" | "half" | "year"
  let macroRanges = []; // Available ranges for current view mode
  let currentMacroIndex = 0;
  let currentMacroResults = null;

  // --- DOM refs ---
  const landing = document.getElementById("landing");
  const dashboard = document.getElementById("dashboard");
  const dropzone = document.getElementById("dropzone");
  const fileInput = document.getElementById("fileInput");
  const backBtn = document.getElementById("backBtn");
  const prevMonthBtn = document.getElementById("prevMonth");
  const nextMonthBtn = document.getElementById("nextMonth");
  const currentMonthLabel = document.getElementById("currentMonth");
  const userInfoEl = document.getElementById("userInfo");
  const monthTimelineEl = document.getElementById("monthTimeline");
  const uploadHistoryEl = document.getElementById("uploadHistory");
  const historySummaryEl = document.getElementById("historySummary");
  const openLatestBtn = document.getElementById("openLatestBtn");
  const clearStorageBtn = document.getElementById("clearStorageBtn");
  const exportJsonBtn = document.getElementById("exportJsonBtn");
  const exportHtmlBtn = document.getElementById("exportHtmlBtn");
  const exportPdfBtn = document.getElementById("exportPdfBtn");
  const exportPngBtn = document.getElementById("exportPngBtn");

  init().catch((err) => {
    console.error(err);
    alert("初始化失败：" + err.message);
  });

  async function init() {
    initDropzone();
    initNavigation();
    initKeyboardShortcuts();
    initViewTabs();
    initMacroNav();
    initHistoryActions();
    initExportActions();
    initWhitelist();
    await initStorageMode();
    await refreshFromStorage();
  }

  // ============================
  // Upload / Dropzone
  // ============================
  function initDropzone() {
    // Click to open file picker
    dropzone.addEventListener("click", () => fileInput.click());
    fileInput.addEventListener("change", handleFileSelect);

    // Drag & drop
    dropzone.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropzone.classList.add("drag-over");
    });

    dropzone.addEventListener("dragleave", () => {
      dropzone.classList.remove("drag-over");
    });

    dropzone.addEventListener("drop", (e) => {
      e.preventDefault();
      dropzone.classList.remove("drag-over");
      const files = Array.from(e.dataTransfer?.files || []);
      if (files.length > 0) importFiles(files);
    });
  }

  function handleFileSelect(e) {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) importFiles(files);
    e.target.value = "";
  }

  async function importFiles(files) {
    const htmlFiles = files.filter((f) => /\.html?$/i.test(f.name));
    if (htmlFiles.length === 0) {
      alert("请选择 Flomo 导出的 HTML 文件");
      return;
    }

    const failed = [];
    const skipped = [];
    const toSave = [];

    showLoading(
      htmlFiles.length > 1
        ? `正在导入 ${htmlFiles.length} 个文件…`
        : "正在导入 Flomo 数据…",
    );

    try {
      const existing = await getAllArchives();
      const fingerprints = new Set(existing.map((a) => a.fingerprint));

      for (const file of htmlFiles) {
        try {
          const archive = await parseFileToArchive(file);
          if (fingerprints.has(archive.fingerprint)) {
            skipped.push(file.name);
            continue;
          }
          fingerprints.add(archive.fingerprint);
          toSave.push(archive);
        } catch (err) {
          failed.push(`${file.name}：${err.message}`);
        }
      }

      if (toSave.length === 0) {
        if (failed.length > 0) {
          alert(["未导入任何新文件", ...failed.slice(0, 3)].join("\n"));
        } else if (skipped.length > 0) {
          alert("这些文件已存在于本地数据库，无需重复导入。");
        }
        return;
      }

      await Promise.all(toSave.map((archive) => saveArchiveRecord(archive)));
      await refreshFromStorage();
      openLatestMonth();

      if (failed.length > 0 || skipped.length > 0) {
        const notes = [];
        if (skipped.length > 0)
          notes.push(`已跳过 ${skipped.length} 个重复文件`);
        if (failed.length > 0) {
          notes.push(`有 ${failed.length} 个文件导入失败`);
          notes.push(...failed.slice(0, 3));
        }
        alert(notes.join("\n"));
      }
    } catch (err) {
      console.error(err);
      alert("导入失败：" + err.message);
    } finally {
      hideLoading();
    }
  }

  async function parseFileToArchive(file) {
    const html = await readFileAsText(file);
    const parsed = FlomoParser.parse(html);

    if (!parsed || !Array.isArray(parsed.memos) || parsed.memos.length === 0) {
      throw new Error("未找到任何 MEMO 数据，请确认文件格式");
    }

    const importedAt = new Date().toISOString();

    return {
      id:
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `archive_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      fileName: file.name,
      importedAt,
      user: parsed.user || "未知用户",
      exportDate: parsed.exportDate || "",
      months: Array.isArray(parsed.months) ? parsed.months : [],
      memoCount: parsed.memos.length,
      memos: parsed.memos,
      fingerprint: buildFingerprint(file.name, parsed),
    };
  }

  function readFileAsText(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result || "");
      reader.onerror = () => reject(new Error("文件读取失败"));
      reader.readAsText(file, "utf-8");
    });
  }

  function buildFingerprint(fileName, parsed) {
    const first = parsed.memos[0]?.timestamp || 0;
    const last = parsed.memos[parsed.memos.length - 1]?.timestamp || 0;
    return [
      fileName,
      parsed.user || "",
      parsed.exportDate || "",
      parsed.memos.length,
      first,
      last,
    ].join("|");
  }

  // ============================
  // Navigation
  // ============================
  function initNavigation() {
    backBtn.addEventListener("click", showLanding);
    // Months are sorted newest -> oldest, so:
    // prev (left) should move to an older month (index + 1)
    // next (right) should move to a newer month (index - 1)
    prevMonthBtn.addEventListener("click", () =>
      navigateMonth(1, { preserveScroll: true }),
    );
    nextMonthBtn.addEventListener("click", () =>
      navigateMonth(-1, { preserveScroll: true }),
    );
  }

  function initKeyboardShortcuts() {
    document.addEventListener("keydown", handleKeyboardRangeNavigation);
  }

  function handleKeyboardRangeNavigation(e) {
    if (!isDashboardVisible()) return;
    if (e.isComposing || e.defaultPrevented) return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (isEditableTarget(e.target)) return;

    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;

    const delta = e.key === "ArrowLeft" ? 1 : -1;
    const moved =
      currentViewMode === "month"
        ? navigateMonth(delta, { preserveScroll: true })
        : navigateMacro(delta, { preserveScroll: true });

    if (moved) e.preventDefault();
  }

  function isDashboardVisible() {
    return !dashboard.classList.contains("hidden");
  }

  function isEditableTarget(target) {
    if (!(target instanceof Element)) return false;
    if (
      target.closest(
        "input, textarea, select, [contenteditable]:not([contenteditable='false'])",
      )
    ) {
      return true;
    }
    return !!target.closest("[role='textbox'], [role='searchbox']");
  }

  function navigateMonth(delta, options = {}) {
    if (!parsedData) return false;
    const newIndex = currentMonthIndex + delta;
    if (newIndex < 0 || newIndex >= parsedData.months.length) return false;
    currentMonthIndex = newIndex;
    renderCurrentMonth(options);
    return true;
  }

  function renderCurrentMonth(options = {}) {
    if (!parsedData || !parsedData.months || parsedData.months.length === 0) {
      return;
    }
    const preserveScroll = options.preserveScroll === true;
    const prevScrollX = window.scrollX;
    const prevScrollY = window.scrollY;

    const month = parsedData.months[currentMonthIndex];
    if (!month) return;

    currentMonthLabel.textContent = month;
    userInfoEl.textContent = parsedData.exportDate
      ? `${parsedData.user} · ${parsedData.exportDate}`
      : parsedData.user;

    // Update nav button states
    prevMonthBtn.disabled = currentMonthIndex >= parsedData.months.length - 1;
    nextMonthBtn.disabled = currentMonthIndex <= 0;
    prevMonthBtn.style.opacity = prevMonthBtn.disabled ? 0.3 : 1;
    nextMonthBtn.style.opacity = nextMonthBtn.disabled ? 0.3 : 1;

    // Run analysis (pass whitelist for keyword module)
    const whitelist = getWhitelist();
    const results = FlomoAnalyzer.analyze(parsedData.memos, month, whitelist);
    currentMonthResults = results;

    // Render
    FlomoDashboard.render(results);

    if (preserveScroll) {
      window.scrollTo(prevScrollX, prevScrollY);
      return;
    }

    // Keep opening behavior from landing page unchanged.
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // ============================
  // Keyword Whitelist
  // ============================
  function getWhitelist() {
    try {
      const raw = localStorage.getItem(WHITELIST_STORAGE_KEY);
      if (!raw) return [];
      return JSON.parse(raw).filter((w) => w && w.trim());
    } catch {
      return [];
    }
  }

  function setWhitelist(words) {
    const cleaned = words.map((w) => w.trim()).filter((w) => w.length > 0);
    localStorage.setItem(WHITELIST_STORAGE_KEY, JSON.stringify(cleaned));
    return cleaned;
  }

  function initWhitelist() {
    const toggleBtn = document.getElementById("toggleWhitelist");
    const panel = document.getElementById("whitelistPanel");
    const textarea = document.getElementById("whitelistInput");
    const saveBtn = document.getElementById("saveWhitelist");
    const clearBtn = document.getElementById("clearWhitelist");
    const tagsEl = document.getElementById("whitelistTags");

    if (!toggleBtn || !panel) return;

    // Toggle panel
    toggleBtn.addEventListener("click", () => {
      panel.classList.toggle("hidden");
    });

    // Load existing whitelist
    const existing = getWhitelist();
    if (existing.length > 0) {
      textarea.value = existing.join("\n");
      renderWhitelistTags(tagsEl, existing);
    }

    // Save
    saveBtn.addEventListener("click", () => {
      const raw = textarea.value;
      const words = raw
        .split(/[,\n、，]+/)
        .map((w) => w.trim())
        .filter((w) => w.length > 0);
      const saved = setWhitelist(words);
      renderWhitelistTags(tagsEl, saved);
      // Re-render the current month with new whitelist
      if (parsedData && currentViewMode === "month") {
        renderCurrentMonth();
      }
    });

    // Clear
    clearBtn.addEventListener("click", () => {
      textarea.value = "";
      setWhitelist([]);
      renderWhitelistTags(tagsEl, []);
      if (parsedData && currentViewMode === "month") {
        renderCurrentMonth();
      }
    });
  }

  function renderWhitelistTags(el, words) {
    if (!el) return;
    if (words.length === 0) {
      el.innerHTML = "";
      return;
    }
    el.innerHTML = words
      .map((w) => `<span class="whitelist-tag">${escapeHtml(w)}</span>`)
      .join("");
  }

  // ============================
  // View Mode Tabs
  // ============================
  function initViewTabs() {
    const tabs = document.querySelectorAll(".view-tab");
    tabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        const view = tab.dataset.view;
        if (view === currentViewMode) return;
        switchViewMode(view);
      });
    });
  }

  function switchViewMode(newMode) {
    currentViewMode = newMode;

    // Update tab active states
    document.querySelectorAll(".view-tab").forEach((tab) => {
      tab.classList.toggle("active", tab.dataset.view === newMode);
    });

    const monthlyContent = document.getElementById("monthlyDashContent");
    const macroContent = document.getElementById("macroDashContent");
    const monthSelector = document.querySelector(".month-selector");

    if (newMode === "month") {
      monthlyContent.classList.remove("hidden");
      macroContent.classList.add("hidden");
      if (monthSelector) monthSelector.style.display = "";
      renderCurrentMonth();
    } else {
      monthlyContent.classList.add("hidden");
      macroContent.classList.remove("hidden");
      if (monthSelector) monthSelector.style.display = "none";
      refreshMacroRanges();
      renderCurrentMacro();
    }
  }

  // ============================
  // Macro Range Navigation
  // ============================
  function initMacroNav() {
    const prevRangeBtn = document.getElementById("prevRange");
    const nextRangeBtn = document.getElementById("nextRange");

    if (prevRangeBtn) {
      prevRangeBtn.addEventListener("click", () =>
        navigateMacro(1, { preserveScroll: true }),
      );
    }
    if (nextRangeBtn) {
      nextRangeBtn.addEventListener("click", () =>
        navigateMacro(-1, { preserveScroll: true }),
      );
    }
  }

  function refreshMacroRanges() {
    if (!combinedData || !combinedData.months) {
      macroRanges = [];
      currentMacroIndex = 0;
      return;
    }
    macroRanges = FlomoMacroAnalyzer.getAvailableRanges(
      combinedData.months,
      currentViewMode,
    );
    // Reset to first (newest) if out of range
    if (currentMacroIndex >= macroRanges.length) {
      currentMacroIndex = 0;
    }
  }

  function navigateMacro(delta, options = {}) {
    const newIndex = currentMacroIndex + delta;
    if (newIndex < 0 || newIndex >= macroRanges.length) return false;
    currentMacroIndex = newIndex;
    renderCurrentMacro(options);
    return true;
  }

  function renderCurrentMacro(options = {}) {
    if (!macroRanges || macroRanges.length === 0 || !combinedData) {
      const rangeLabel = document.getElementById("currentRange");
      if (rangeLabel) rangeLabel.textContent = "暂无数据";
      return;
    }
    const preserveScroll = options.preserveScroll === true;
    const prevScrollX = window.scrollX;
    const prevScrollY = window.scrollY;

    const rangeKey = macroRanges[currentMacroIndex];
    if (!rangeKey) return;

    const rangeLabel = document.getElementById("currentRange");
    const prevRangeBtn = document.getElementById("prevRange");
    const nextRangeBtn = document.getElementById("nextRange");

    rangeLabel.textContent = FlomoMacroAnalyzer.getRangeLabel(
      currentViewMode,
      rangeKey,
    );

    // Update nav button states
    if (prevRangeBtn) {
      prevRangeBtn.disabled = currentMacroIndex >= macroRanges.length - 1;
      prevRangeBtn.style.opacity = prevRangeBtn.disabled ? 0.3 : 1;
    }
    if (nextRangeBtn) {
      nextRangeBtn.disabled = currentMacroIndex <= 0;
      nextRangeBtn.style.opacity = nextRangeBtn.disabled ? 0.3 : 1;
    }

    // Update user info
    userInfoEl.textContent = parsedData.exportDate
      ? `${parsedData.user} · ${parsedData.exportDate}`
      : parsedData.user;

    // Analyze and render
    const results = FlomoMacroAnalyzer.analyzeMacro(
      combinedData.memos,
      currentViewMode,
      rangeKey,
    );
    currentMacroResults = results;
    FlomoMacroDashboard.render(results);

    if (preserveScroll) {
      window.scrollTo(prevScrollX, prevScrollY);
      return;
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openMonth(month) {
    if (!combinedData || !combinedData.months.includes(month)) return;
    parsedData = combinedData;
    currentMonthIndex = combinedData.months.indexOf(month);
    showDashboard();
    renderCurrentMonth();
  }

  function openLatestMonth() {
    if (!combinedData || combinedData.months.length === 0) return;
    openMonth(combinedData.months[0]);
  }

  // ============================
  // Landing history interactions
  // ============================
  function initHistoryActions() {
    openLatestBtn.addEventListener("click", openLatestMonth);

    clearStorageBtn.addEventListener("click", async () => {
      if (!archives.length) return;
      const ok = window.confirm("确认清空本地数据库中的全部历史文件吗？");
      if (!ok) return;

      try {
        showLoading("正在清空本地数据库…");
        await clearAllArchives();
        await refreshFromStorage();
      } catch (err) {
        console.error(err);
        alert("清空失败：" + err.message);
      } finally {
        hideLoading();
      }
    });

    monthTimelineEl.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-month]");
      if (!btn) return;
      openMonth(btn.dataset.month);
    });

    uploadHistoryEl.addEventListener("click", async (e) => {
      const btn = e.target.closest("button[data-id]");
      if (!btn) return;
      const archiveId = btn.dataset.id;
      if (!archiveId) return;

      const ok = window.confirm("确认删除这个上传记录吗？");
      if (!ok) return;

      try {
        showLoading("正在删除记录…");
        await deleteArchiveRecord(archiveId);
        await refreshFromStorage();
      } catch (err) {
        console.error(err);
        alert("删除失败：" + err.message);
      } finally {
        hideLoading();
      }
    });
  }

  async function refreshFromStorage() {
    const previousMonth = parsedData?.months?.[currentMonthIndex] || null;

    archives = await getAllArchives();
    archives.sort((a, b) => String(b.importedAt).localeCompare(a.importedAt));

    combinedData = buildCombinedData(archives);
    parsedData = combinedData;

    renderLandingHistory();

    if (!combinedData || combinedData.months.length === 0) {
      currentMonthIndex = 0;
      if (!dashboard.classList.contains("hidden")) {
        showLanding();
      }
      return;
    }

    if (previousMonth && combinedData.months.includes(previousMonth)) {
      currentMonthIndex = combinedData.months.indexOf(previousMonth);
    } else {
      currentMonthIndex = 0;
    }

    if (!dashboard.classList.contains("hidden")) {
      renderCurrentMonth();
    }
  }

  function buildCombinedData(list) {
    if (!list || list.length === 0) return null;

    const memoMap = new Map();
    list.forEach((archive) => {
      (archive.memos || []).forEach((memo) => {
        const key = buildMemoKey(memo);
        if (!memoMap.has(key)) memoMap.set(key, memo);
      });
    });

    const memos = Array.from(memoMap.values()).sort(
      (a, b) => b.timestamp - a.timestamp,
    );
    const months = Array.from(new Set(memos.map((m) => m.month)))
      .filter(Boolean)
      .sort()
      .reverse();

    const users = Array.from(
      new Set(list.map((a) => a.user).filter((u) => u && u !== "未知用户")),
    );
    const userLabel =
      users.length === 0
        ? "未知用户"
        : users.length <= 2
          ? users.join(" / ")
          : `${users.slice(0, 2).join(" / ")} 等 ${users.length} 人`;

    return {
      memos,
      months,
      user: userLabel,
      exportDate: `本地数据库 ${list.length} 个文件 · 最近导入 ${formatDateTime(
        list[0].importedAt,
      )}`,
    };
  }

  function buildMemoKey(memo) {
    const tags = Array.isArray(memo.tags)
      ? [...memo.tags].sort().join(",")
      : "";
    const text = memo.textContent || memo.cleanText || "";
    return `${memo.timestamp}|${memo.dateStr}|${text}|${tags}`;
  }

  function renderLandingHistory() {
    if (!archives.length || !combinedData || combinedData.months.length === 0) {
      historySummaryEl.textContent = "暂无历史数据";
      monthTimelineEl.innerHTML =
        '<div class="timeline-empty">上传 Flomo HTML 后，这里会按月份生成时间线。</div>';
      uploadHistoryEl.innerHTML =
        '<div class="timeline-empty">还没有上传记录。</div>';
      openLatestBtn.disabled = true;
      return;
    }

    openLatestBtn.disabled = false;
    historySummaryEl.textContent = `${archives.length} 个文件 · ${
      combinedData.memos.length
    } 条去重 MEMO · ${combinedData.months.length} 个月份`;

    const monthStats = {};
    const monthSourceCount = {};
    const monthLastImport = {};

    combinedData.memos.forEach((memo) => {
      monthStats[memo.month] = (monthStats[memo.month] || 0) + 1;
    });

    archives.forEach((archive) => {
      (archive.months || []).forEach((month) => {
        monthSourceCount[month] = (monthSourceCount[month] || 0) + 1;
        if (
          !monthLastImport[month] ||
          archive.importedAt > monthLastImport[month]
        ) {
          monthLastImport[month] = archive.importedAt;
        }
      });
    });

    monthTimelineEl.innerHTML = combinedData.months
      .map((month) => {
        const memoCount = monthStats[month] || 0;
        const sourceCount = monthSourceCount[month] || 0;
        const lastImport = monthLastImport[month]
          ? formatDateTime(monthLastImport[month])
          : "未知";
        return `
          <div class="timeline-item">
            <span class="timeline-dot"></span>
            <div class="timeline-main">
              <div class="timeline-month">${month}</div>
              <div class="timeline-meta">${memoCount} 条 MEMO · ${sourceCount} 个来源文件 · 最近导入 ${lastImport}</div>
            </div>
            <button class="timeline-open" data-month="${month}">打开看板</button>
          </div>
        `;
      })
      .join("");

    uploadHistoryEl.innerHTML = archives
      .map((archive) => {
        return `
          <div class="upload-item">
            <div class="upload-main">
              <div class="upload-name">${escapeHtml(archive.fileName || "未命名文件")}</div>
              <div class="upload-meta">${formatDateTime(archive.importedAt)} · ${archive.memoCount || 0} 条 MEMO · ${formatMonthRange(archive.months || [])}</div>
            </div>
            <button class="upload-delete" data-id="${archive.id}">删除</button>
          </div>
        `;
      })
      .join("");
  }

  // ============================
  // View switching
  // ============================
  function showDashboard() {
    landing.classList.add("hidden");
    dashboard.classList.remove("hidden");
    setExportEnabled(true);
  }

  function showLanding() {
    dashboard.classList.add("hidden");
    landing.classList.remove("hidden");
    setExportEnabled(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // ============================
  // Export
  // ============================
  function initExportActions() {
    exportJsonBtn.addEventListener("click", exportDashboardJson);
    exportHtmlBtn.addEventListener("click", exportDashboardHtml);
    exportPdfBtn.addEventListener("click", exportDashboardPdf);
    exportPngBtn.addEventListener("click", exportDashboardPng);
    setExportEnabled(false);
  }

  function setExportEnabled(enabled) {
    [exportJsonBtn, exportHtmlBtn, exportPdfBtn, exportPngBtn].forEach(
      (btn) => {
        if (btn) btn.disabled = !enabled;
      },
    );
  }

  function getCurrentMonth() {
    if (!parsedData || !Array.isArray(parsedData.months)) return "";
    return parsedData.months[currentMonthIndex] || "";
  }

  function getExportFileBaseName() {
    const month = getCurrentMonth() || "unknown-month";
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const ss = String(now.getSeconds()).padStart(2, "0");
    return `flomo-dashboard-${month}-${y}${m}${d}-${hh}${mm}${ss}`;
  }

  function ensureExportable() {
    const month = getCurrentMonth();
    if (!month || !currentMonthResults || !parsedData) {
      alert("当前没有可导出的看板数据。");
      return false;
    }
    return true;
  }

  function exportDashboardJson() {
    if (!ensureExportable()) return;

    const month = getCurrentMonth();
    const currentMonthMemos = FlomoParser.filterByMonth(
      parsedData.memos,
      month,
    );
    const payload = buildStructuredJsonPayload(month, currentMonthMemos);
    const jsonText = JSON.stringify(payload, null, 2);
    downloadText(
      jsonText,
      `${getExportFileBaseName()}.json`,
      "application/json",
    );
  }

  function buildStructuredJsonPayload(month, currentMonthMemos) {
    return {
      schemaVersion: "flomo-dashboard-export-v1",
      exportedAt: new Date().toISOString(),
      exportType: "current-month-dashboard",
      month,
      dataset: {
        totalArchives: archives.length,
        totalMemosDeduplicated: parsedData.memos.length,
        monthsAvailable: parsedData.months,
        userLabel: parsedData.user,
      },
      archives: archives.map((item) => ({
        id: item.id,
        fileName: item.fileName,
        importedAt: item.importedAt,
        user: item.user,
        exportDate: item.exportDate,
        memoCount: item.memoCount,
        months: item.months,
      })),
      currentMonth: {
        memoCount: currentMonthMemos.length,
        metrics: currentMonthResults,
        memos: currentMonthMemos.map((memo) => ({
          timeStr: memo.timeStr,
          timestamp: memo.timestamp,
          month: memo.month,
          dateStr: memo.dateStr,
          hour: memo.hour,
          dayOfWeek: memo.dayOfWeek,
          tags: memo.tags,
          textContent: memo.textContent,
          cleanText: memo.cleanText,
          charCount: memo.charCount,
          imageCount: memo.imageCount,
          audioCount: memo.audioCount,
          videoCount: memo.videoCount,
          todos: memo.todos,
        })),
      },
    };
  }

  function exportDashboardHtml() {
    if (!ensureExportable()) return;

    const month = getCurrentMonth();
    const cssText = collectInlineCss();
    const clonedDashboard = dashboard.cloneNode(true);
    clonedDashboard.classList.remove("hidden");

    const html = `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Flomo 月度复盘看板导出 ${escapeHtml(month)}</title>
    <style>
${cssText}
    </style>
  </head>
  <body>
    ${clonedDashboard.outerHTML}
  </body>
</html>`;

    downloadText(html, `${getExportFileBaseName()}.html`, "text/html");
  }

  async function exportDashboardPng() {
    if (!ensureExportable()) return;

    try {
      showLoading("正在生成 PNG 长图…");
      await ensureScreenshotLibs();
      const canvas = await captureDashboardCanvas();
      await downloadCanvasAsPng(canvas, `${getExportFileBaseName()}.png`);
    } catch (err) {
      console.error(err);
      alert("导出 PNG 失败：" + err.message);
    } finally {
      hideLoading();
    }
  }

  async function exportDashboardPdf() {
    if (!ensureExportable()) return;

    try {
      showLoading("正在生成 PDF…");
      await ensureScreenshotLibs();
      const canvas = await captureDashboardCanvas();

      if (!window.jspdf || !window.jspdf.jsPDF) {
        throw new Error("PDF 导出依赖加载失败");
      }
      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF({ orientation: "p", unit: "mm", format: "a4" });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();

      const imgData = canvas.toDataURL("image/png");
      const imgWidth = pageWidth;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      let heightLeft = imgHeight;
      let position = 0;

      pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;

      while (heightLeft > 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
      }

      pdf.save(`${getExportFileBaseName()}.pdf`);
    } catch (err) {
      console.error(err);
      alert("导出 PDF 失败：" + err.message);
    } finally {
      hideLoading();
    }
  }

  async function ensureScreenshotLibs() {
    await Promise.all([
      loadScriptOnce(
        "https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js",
        () => typeof window.html2canvas === "function",
      ),
      loadScriptOnce(
        "https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js",
        () => !!(window.jspdf && window.jspdf.jsPDF),
      ),
    ]);
  }

  function loadScriptOnce(src, checker) {
    if (checker()) return Promise.resolve();

    return new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[data-src="${src}"]`);
      if (existing) {
        existing.addEventListener("load", () => resolve(), { once: true });
        existing.addEventListener(
          "error",
          () => reject(new Error(`加载脚本失败：${src}`)),
          { once: true },
        );
        return;
      }

      const script = document.createElement("script");
      script.src = src;
      script.async = true;
      script.dataset.src = src;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error(`加载脚本失败：${src}`));
      document.head.appendChild(script);
    }).then(() => {
      if (!checker()) {
        throw new Error(`脚本已加载但未生效：${src}`);
      }
    });
  }

  async function captureDashboardCanvas() {
    if (typeof window.html2canvas !== "function") {
      throw new Error("截图依赖未加载");
    }

    const oldScrollY = window.scrollY;
    const oldScrollX = window.scrollX;
    window.scrollTo(0, 0);

    try {
      return await window.html2canvas(dashboard, {
        backgroundColor: getComputedStyle(document.body).backgroundColor,
        scale: Math.min(window.devicePixelRatio || 1.5, 2),
        useCORS: true,
        allowTaint: true,
        logging: false,
        windowWidth: dashboard.scrollWidth,
        windowHeight: dashboard.scrollHeight,
      });
    } finally {
      window.scrollTo(oldScrollX, oldScrollY);
    }
  }

  async function downloadCanvasAsPng(canvas, fileName) {
    if (canvas.toBlob) {
      const blob = await new Promise((resolve) =>
        canvas.toBlob(resolve, "image/png"),
      );
      if (blob) {
        downloadBlob(blob, fileName);
        return;
      }
    }
    const dataUrl = canvas.toDataURL("image/png");
    downloadDataUrl(dataUrl, fileName);
  }

  function collectInlineCss() {
    const chunks = [];
    Array.from(document.styleSheets).forEach((sheet) => {
      try {
        Array.from(sheet.cssRules || []).forEach((rule) => {
          chunks.push(rule.cssText);
        });
      } catch (_err) {
        // Ignore cross-origin stylesheets (e.g., Google Fonts)
      }
    });
    return chunks.join("\n");
  }

  function downloadText(content, fileName, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    downloadBlob(blob, fileName);
  }

  function downloadBlob(blob, fileName) {
    const url = URL.createObjectURL(blob);
    downloadDataUrl(url, fileName, true);
  }

  function downloadDataUrl(url, fileName, shouldRevoke = false) {
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();

    if (shouldRevoke) {
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  }

  // ============================
  // Storage layer
  // ============================
  async function initStorageMode() {
    if (!("indexedDB" in window)) {
      storageMode = "localStorage";
      return;
    }

    try {
      await getDb();
      storageMode = "indexedDB";
    } catch (err) {
      console.warn("IndexedDB 不可用，回退到 localStorage：", err);
      storageMode = "localStorage";
    }
  }

  async function getAllArchives() {
    if (storageMode === "localStorage") {
      return readLocalArchives();
    }

    const db = await getDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error || new Error("读取本地数据库失败"));
    });
  }

  async function saveArchiveRecord(record) {
    if (storageMode === "localStorage") {
      const list = readLocalArchives();
      list.push(record);
      writeLocalArchives(list);
      return;
    }

    const db = await getDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error("保存本地数据库失败"));
    });
  }

  async function deleteArchiveRecord(id) {
    if (storageMode === "localStorage") {
      const list = readLocalArchives().filter((item) => item.id !== id);
      writeLocalArchives(list);
      return;
    }

    const db = await getDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error("删除本地记录失败"));
    });
  }

  async function clearAllArchives() {
    if (storageMode === "localStorage") {
      localStorage.removeItem(LOCAL_STORAGE_KEY);
      return;
    }

    const db = await getDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error("清空本地数据库失败"));
    });
  }

  function readLocalArchives() {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (err) {
      console.error(err);
      return [];
    }
  }

  function writeLocalArchives(records) {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(records));
  }

  async function getDb() {
    if (dbPromise) return dbPromise;

    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
          store.createIndex("importedAt", "importedAt", { unique: false });
        }
      };

      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => db.close();
        resolve(db);
      };

      request.onerror = () => {
        reject(request.error || new Error("无法打开本地数据库"));
      };

      request.onblocked = () => {
        reject(new Error("本地数据库被阻塞，请关闭其它占用该页面的标签页"));
      };
    });

    return dbPromise;
  }

  // ============================
  // Loading overlay
  // ============================
  function showLoading(text = "正在解析 Flomo 数据…") {
    let overlay = document.getElementById("loadingOverlay");
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.className = "loading-overlay";
      overlay.id = "loadingOverlay";
      overlay.innerHTML = `
        <div class="spinner"></div>
        <div class="loading-text"></div>
      `;
      document.body.appendChild(overlay);
    }
    const textEl = overlay.querySelector(".loading-text");
    if (textEl) textEl.textContent = text;
  }

  function hideLoading() {
    const overlay = document.getElementById("loadingOverlay");
    if (overlay) overlay.remove();
  }

  // ============================
  // Utilities
  // ============================
  function formatDateTime(input) {
    const date = new Date(input);
    if (Number.isNaN(date.getTime())) return "未知时间";
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    const hh = String(date.getHours()).padStart(2, "0");
    const mm = String(date.getMinutes()).padStart(2, "0");
    return `${y}-${m}-${d} ${hh}:${mm}`;
  }

  function formatMonthRange(months) {
    if (!months.length) return "无月份数据";
    const sorted = [...new Set(months)].sort();
    if (sorted.length === 1) return sorted[0];
    return `${sorted[0]} ~ ${sorted[sorted.length - 1]}`;
  }

  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = String(str || "");
    return div.innerHTML;
  }
})();
