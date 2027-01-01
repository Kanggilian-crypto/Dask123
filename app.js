const APPS_SCRIPT_WEB_APP_URL = "https://script.google.com/macros/s/AKfycbxxB3KMInXraR5CwxEGjP-9w22Dij7D5QkENCAsS9RMYbMDxVgPTwTHf3Q7xHk7HiRA9Q/exec";
    const API_TOKEN = "";
    const CACHE_PREFIX = "dask_cache_v4_";
    const CACHE_MAX_AGE_MS = 1000 * 60 * 60 * 24;
    const READONLY_LEVELS = new Set(["urusan", "bidang urusan", "program", "kegiatan", "sub kegiatan"]);

    const DEFAULT_INDIKATOR_SEED = [
      { kode_indikator: "1", indikator: "Indeks Ketentraman dan Ketertiban Umum", level: "Tujuan", polaritas: "Maximize", satuan: "Indeks" },
      { kode_indikator: "2", indikator: "Indeks Pembangunan Manusia (IPM)", level: "Tujuan", polaritas: "Maximize", satuan: "Indeks" },
      { kode_indikator: "3", indikator: "Indeks Pembangunan Kualitas Keluarga", level: "Tujuan", polaritas: "Maximize", satuan: "Indeks" },
      { kode_indikator: "4", indikator: "Indeks Pembangunan Gender", level: "Tujuan", polaritas: "Maximize", satuan: "Indeks" },
      { kode_indikator: "5", indikator: "Indeks Pembangunan Literasi Masyarakat", level: "Tujuan", polaritas: "Maximize", satuan: "Indeks" },
      { kode_indikator: "6", indikator: "Indeks Reformasi Birokrasi", level: "Tujuan", polaritas: "Maximize", satuan: "Indeks" },
      { kode_indikator: "7", indikator: "Indeks Infrastruktur Daerah", level: "Tujuan", polaritas: "Maximize", satuan: "Indeks" },
      { kode_indikator: "8", indikator: "Pertumbuhan Ekonomi", level: "Tujuan", polaritas: "Maximize", satuan: "%" },
      { kode_indikator: "9", indikator: "Tingkat Kemiskinan", level: "Tujuan", polaritas: "Minimize", satuan: "%" },
      { kode_indikator: "10", indikator: "Tingkat Pengangguran Terbuka", level: "Tujuan", polaritas: "Minimize", satuan: "%" },
      { kode_indikator: "11", indikator: "Indeks Kualitas Lingkungan Hidup", level: "Tujuan", polaritas: "Maximize", satuan: "Indeks" },
      { kode_indikator: "12", indikator: "Indeks Resiko Bencana", level: "Tujuan", polaritas: "Minimize", satuan: "Indeks" }
    ];

    const FALLBACK_MISI_ROWS = [
      { kode_misi: "1", misi: "Memantapkan Tata Kelola Pemerintahan & Kehidupan Masyarakat", image: "Misi_Images/1.Image.120843.png" },
      { kode_misi: "2", misi: "Meningkatkan Sumber Daya Manusia (SDM) Melalui Pelayanan Pendidikan Dan Kesehatan Yang Berkualitas dan Merata", image: "2. Image.jpeg" },
      { kode_misi: "3", misi: "Penguatan Reformasi Birokrasi Melalui Transformasi Digital Untuk Meningkatkan Pelayanan Publik Dan Tata Kelola Pemerintahan Yang Efektif", image: "3. Image.jpeg" },
      { kode_misi: "4", misi: "Mewujudkan Kesinambungan Pembangunan Dan Pemerataan Infrastruktur Yang Maju Dan Berkualitas", image: "4. Image.jpeg" },
      { kode_misi: "5", misi: "Membangun Perekonomian Berbasis Pemberdayaan Masyarakat Dan Potensi Unggulan Lokal Berwawasan Lingkungan Yang Berkelanjutan", image: "5. Image.jpeg" }
    ];

    let misiCatalog = FALLBACK_MISI_ROWS.slice();
    let tujuanCatalog = [];
    let indikatorCatalog = DEFAULT_INDIKATOR_SEED.slice();
    let tujuanData = [];
    let cascadeTujuanCache = [];
    let cascadeSasaranCache = [];
    let capaianRowsCache = [];
    let capaianDirtyMap = new Map();
    let capaianGroupCollapsedMap = new Map();
    let isSavingCapaian = false;
    let filteredCache = null;
    let quota = { limit: 500, used: 0, remaining: 500 };
    let activeModule = "evaluasi";
    let editingMatrixCode = null;
    let activeHierarchyLevel = "Tujuan";
    let activeViewMode = new URLSearchParams(location.search).get("view") === "cascading" ? "cascading" : (new URLSearchParams(location.search).get("view") === "capaian" ? "capaian" : "carousel");
    let activeTahun = 2026;
    let currentPos = 0, targetPos = 0;
    let gestureActive = false, gestureLocked = null, dragStartX = 0, dragStartY = 0, dragBasePos = 0, dragPointerId = null;
    let renderedSig = "";
    let selectedIndikatorCodes = [];
    let editCapaianDraft = new Map();
    let msTargetMode = "Tujuan";
    let detailModalKode = "";
    let selectedCascadeBridgeKey = "";
    let isBottomSheetOpen = false;
    const cascadeCollapsedMap = new Map();

    let activeSyncSeq = 0;
    let activeSyncController = null;
    let overlayHideTimer = null;
    let rafId = 0;
    let confirmResolver = null;

    const htmlEl = document.documentElement;
    const stageWrapEl = document.getElementById("stageWrap");
    const stageCardsEl = document.getElementById("stageCards");
    const capaianBoardEl = document.getElementById("capaianBoard");
    const cascadeBoardEl = document.getElementById("cascadeBoard");
    const cascadeExpandAllBtn = document.getElementById("cascadeExpandAllBtn");
    const stageFooterEl = document.getElementById("stageFooter");
    const sheetNavBackdropEl = document.getElementById("sheetNavBackdrop");
    const sheetHandleZoneEl = document.getElementById("sheetHandleZone");
    const sheetToggleBtnEl = document.getElementById("sheetToggleBtn");
    const sheetToggleTextEl = document.getElementById("sheetToggleText");
    const cardIndicatorsEl = document.getElementById("cardIndicators");
    const cardCounterTextEl = document.getElementById("cardCounterText");
    const tooltip = document.getElementById("aiTooltip");
    const tooltipBody = document.getElementById("tooltipBody");
    const toast = document.getElementById("toast");

    const topSyncBar = document.getElementById("topSyncBar");
    const syncDot = document.getElementById("syncDot");
    const yearOverlay = document.getElementById("yearTransitionOverlay");
    const yearFromBadge = document.getElementById("yearFromBadge");
    const yearToBadge = document.getElementById("yearToBadge");
    const yearRingLabel = document.getElementById("yearRingLabel");
    const yearStepText = document.getElementById("yearStepText");
    const mainPanelEl = document.getElementById("evalStagePanel");
    const matrixPanelEl = document.getElementById("indikatorMatrixPanel");
    const localHeaderBarEl = document.getElementById("localHeaderBar");
    const filterToggleBtnEl = document.getElementById("filterToggleBtn");
    const tahunSelectEl = document.getElementById("tahunSelect");
    const syncBtnEl = document.getElementById("syncBtn");

    const msTrigger = document.getElementById("indikatorMsTrigger");
    const sasaranMsTrigger = document.getElementById("indikatorSasaranMsTrigger");
    const msMenu = document.getElementById("indikatorMsMenu");
    const msSearch = document.getElementById("indikatorMsSearch");
    const msList = document.getElementById("indikatorMsList");
    const msChips = document.getElementById("indikatorMsChips");
    const sasaranMsChips = document.getElementById("indikatorSasaranMsChips");
    const msCount = document.getElementById("indikatorMsCount");
    const editIndCsvInput = document.getElementById("editIndikatorCsv");
    const editSumberDataInput = document.getElementById("editSumberDataInput");
    const editSumberDataToggle = document.getElementById("editSumberDataToggle");
    const editSumberSasaranInput = document.getElementById("editSumberSasaranInput");
    const editSumberSasaranToggle = document.getElementById("editSumberSasaranToggle");
    const editIndToggleBtn = document.getElementById("editIndToggleBtn");
    const editIndBody = document.getElementById("editIndBody");
    const editSasaranIndToggleBtn = document.getElementById("editSasaranIndToggleBtn");
    const editSasaranIndBody = document.getElementById("editSasaranIndBody");
    const floatingComboMenu = document.getElementById("floatingComboMenu");
    let activeComboOwner = null;

    function isMobileView() { return window.innerWidth <= 640; }
    function isReadOnlyLevel() { return false; }
    function isSasaranLevel() { return activeViewMode === "carousel" && String(activeHierarchyLevel || "").trim().toLowerCase() === "sasaran"; }
    function isCascadeMode() { return activeViewMode === "cascading"; }
    function isCapaianMode() { return activeViewMode === "capaian"; }
    function getItemKode(item) { return String(item?.Kode_Sasaran ?? item?.["Kode Sasaran"] ?? item?.Kode ?? "").trim(); }
    function safeKode(k) { return String(k ?? "").replace(/[^a-zA-Z0-9._-]/g, ""); }
    function withAuthBody(payload) { return API_TOKEN ? { ...payload, token: API_TOKEN } : payload; }

    function setCardBottomSheet(open) {
      if (isMobileView()) open = false;
      if (!stageFooterEl) return;
      isBottomSheetOpen = Boolean(open) && isMobileView() && !isSasaranLevel() && !isCascadeMode() && !isCapaianMode();
      stageFooterEl.classList.toggle("is-sheet-open", isBottomSheetOpen);
      sheetNavBackdropEl?.classList.toggle("open", isBottomSheetOpen);
      sheetToggleBtnEl?.setAttribute("aria-expanded", String(isBottomSheetOpen));
      if (sheetToggleTextEl) sheetToggleTextEl.textContent = isBottomSheetOpen ? "Tutup" : "Pilih Kartu";
    }
    sheetToggleBtnEl?.addEventListener("click", e => { e.stopPropagation(); setCardBottomSheet(!isBottomSheetOpen); });
    sheetNavBackdropEl?.addEventListener("click", () => setCardBottomSheet(false));

    (() => {
      if (!sheetHandleZoneEl || !stageFooterEl) return;
      let startY = 0, currentDy = 0, dragging = false, moved = false;
      sheetHandleZoneEl.addEventListener("pointerdown", e => {
        if (isMobileView()) return;
        if (!isMobileView() || isCapaianMode()) return;
        startY = e.clientY; currentDy = 0; dragging = true; moved = false;
        stageFooterEl.classList.add("is-sheet-dragging");
        try { sheetHandleZoneEl.setPointerCapture(e.pointerId); } catch (_) {}
      });
      sheetHandleZoneEl.addEventListener("pointermove", e => {
        if (!dragging) return;
        currentDy = e.clientY - startY;
        if (Math.abs(currentDy) > 6) moved = true;
        const collapsedOffset = Math.max(0, stageFooterEl.offsetHeight - 64);
        const baseOffset = isBottomSheetOpen ? 0 : collapsedOffset;
        stageFooterEl.style.transform = `translateY(${Math.max(0, Math.min(collapsedOffset, baseOffset + currentDy))}px)`;
      });
      const endSheetDrag = e => {
        if (!dragging) return;
        dragging = false;
        stageFooterEl.classList.remove("is-sheet-dragging");
        stageFooterEl.style.transform = "";
        if (!moved) { if (!e.target.closest("#sheetToggleBtn")) setCardBottomSheet(!isBottomSheetOpen); return; }
        if (!isBottomSheetOpen && currentDy < -36) setCardBottomSheet(true);
        else if (isBottomSheetOpen && currentDy > 36) setCardBottomSheet(false);
        else setCardBottomSheet(isBottomSheetOpen);
      };
      sheetHandleZoneEl.addEventListener("pointerup", endSheetDrag);
      sheetHandleZoneEl.addEventListener("pointercancel", endSheetDrag);
    })();

    function showToast(msg) { toast.textContent = msg; toast.classList.add("show"); clearTimeout(showToast._t); showToast._t = setTimeout(() => toast.classList.remove("show"), 3400); }
    function escapeHtml(str) { return String(str ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;"); }
    function safeJsonParse(raw, fallback = null) { try { return JSON.parse(raw); } catch (_) { return fallback; } }
    function safeImageUrl(raw) { const s = String(raw ?? "").trim(); if (!s) return ""; if (/^(?:javascript|data|vbscript):/i.test(s)) return ""; return /^https?:\/\//i.test(s) ? s : encodeURI(s); }
    function debounce(fn, wait = 200) { let t; return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), wait); }; }

    const confirmBackdrop = document.getElementById("confirmBackdrop");
    function openConfirmModal({ title = "Konfirmasi", subtitle = "", message = "", okText = "Lanjutkan", danger = true }) {
      return new Promise(resolve => {
        confirmResolver = resolve;
        document.getElementById("confirmTitle").textContent = title;
        document.getElementById("confirmSubtitle").textContent = subtitle;
        document.getElementById("confirmMessage").textContent = message;
        const okBtn = document.getElementById("confirmOkBtn");
        okBtn.textContent = okText; okBtn.className = danger ? "btn-danger-glass" : "btn-primary-glass";
        confirmBackdrop.classList.add("open");
      });
    }
    function closeConfirmModal(result = false) { confirmBackdrop.classList.remove("open"); if (confirmResolver) { const r = confirmResolver; confirmResolver = null; r(result); } }
    document.getElementById("closeConfirmBtn").addEventListener("click", () => closeConfirmModal(false));
    document.getElementById("confirmCancelBtn").addEventListener("click", () => closeConfirmModal(false));
    document.getElementById("confirmOkBtn").addEventListener("click", () => closeConfirmModal(true));
    confirmBackdrop.addEventListener("click", e => { if (e.target === confirmBackdrop) closeConfirmModal(false); });

    function cacheKey(level, tahun) { return `${CACHE_PREFIX}${level}_${tahun}`; }
    function loadCache(level, tahun) {
      try {
        const raw = localStorage.getItem(cacheKey(level, tahun));
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed || !Array.isArray(parsed.items)) return null;
        if (parsed.ts && Date.now() - Number(parsed.ts) > CACHE_MAX_AGE_MS) return null;
        return parsed;
      } catch (_) { return null; }
    }
    function saveCache(level, tahun, payload) {
      try {
        localStorage.setItem(cacheKey(level, tahun), JSON.stringify({
          ts: Date.now(), misi_list: misiCatalog.slice(0, 50), tujuan_list: tujuanCatalog.slice(0, 100),
          indikator_list: indikatorCatalog.slice(0, 300), items: payload.items || [], quota: payload.quota || quota
        }));
      } catch (_) {}
    }

    function normalizeMisiCatalog(rows) {
      if (!Array.isArray(rows) || !rows.length) return;
      const map = new Map();
      FALLBACK_MISI_ROWS.forEach(m => map.set(String(m.kode_misi), { ...m }));
      rows.forEach(r => {
        const kode = String(r.kode_misi ?? r.Kode_Misi ?? r.Kode ?? r.kode ?? "").trim();
        if (!kode) return;
        const prev = map.get(kode) || { kode_misi: kode, misi: `Misi ke-${kode}`, image: `Misi_Images/${kode}.Image.jpeg` };
        map.set(kode, { kode_misi: kode, misi: String(r.misi ?? r.Misi ?? r.Narasi_Misi ?? "").trim() || prev.misi, image: String(r.image ?? r.Image ?? "").trim() || prev.image });
      });
      misiCatalog = Array.from(map.values()).sort((a, b) => Number(a.kode_misi) - Number(b.kode_misi) || String(a.kode_misi).localeCompare(String(b.kode_misi)));
    }
    function getMisiRef(kodeMisi) { const k = String(kodeMisi ?? "").trim(); return misiCatalog.find(m => String(m.kode_misi).trim() === k) || { kode_misi: k || "-", misi: k ? `Referensi Misi #${k}` : "Belum tertaut tabel Misi", image: k ? `${k}. Image.jpeg` : "" }; }
    function mergeIndikatorCatalog(incoming) {
      const map = new Map();
      DEFAULT_INDIKATOR_SEED.forEach(x => map.set(normCode(x.kode_indikator), { ...x }));
      (incoming || []).forEach(x => {
        const code = String(x.kode_indikator ?? x.Kode_Indikator ?? "").trim();
        const nama = String(x.indikator ?? x.Indikator ?? "").trim();
        const lvl = String(x.level ?? x.Level ?? "").trim();
        if (!code) return;
        const k = normCode(code), prev = map.get(k) || {};
        map.set(k, { kode_indikator: code, indikator: nama || prev.indikator || `Indikator #${code}`, level: lvl || prev.level || "Tujuan", polaritas: normalizePolaritas(x.polaritas ?? x.Polaritas ?? prev.polaritas), satuan: String(x.satuan ?? x.Satuan ?? prev.satuan ?? "").trim() });
      });
      indikatorCatalog = Array.from(map.values()).sort((a, b) => {
        const na = Number(a.kode_indikator), nb = Number(b.kode_indikator);
        if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
        return String(a.kode_indikator).localeCompare(String(b.kode_indikator));
      });
    }
    function parseNum(v) { if (v === null || v === undefined || v === "") return null; if (typeof v === "number") return Number.isNaN(v) ? null : v; const n = Number(String(v).trim().replace(",", ".")); return Number.isNaN(n) ? null : n; }
    function normCode(v) { const s = String(v || "").trim().toLowerCase(); const d = s.replace(/^(ind|i)[-_.\s]*/i, "").replace(/^0+/, ""); return d || s; }
    function normalizeStatus(s) { const u = String(s || "").trim().toUpperCase(); return !u ? "SIAP" : (u === "DONE" ? "SELESAI" : u); }
    function statusClass(s) { if (s === "READ-ONLY") return "st-readonly"; if (s === "SELESAI") return "st-selesai"; if (s === "ANTRI") return "st-antri"; if (s === "GAGAL" || s === "KUOTA_HABIS") return "st-gagal"; return "st-siap"; }
    function parseCodes(raw) { if (Array.isArray(raw)) return raw.map(x => String(x || "").trim()).filter(Boolean); return String(raw || "").split(/[,;|]/).map(x => x.trim()).filter(Boolean); }
    function extractIndikatorCodes(raw) {
      if (Array.isArray(raw)) { const out = []; raw.forEach(v => extractIndikatorCodes(v).forEach(c => { if (!out.some(x => normCode(x) === normCode(c))) out.push(c); })); return out; }
      const str = String(raw ?? "").trim(); if (!str) return [];
      const tokens = parseCodes(str);
      if (tokens.length && tokens.every(t => /^(?:ind[-_.\s]*)?\d+(?:\.\d+)*$/i.test(t))) return tokens.map(t => t.replace(/^(?:ind[-_.\s]*)/i, "").trim());
      return [];
    }
    function normalizePolaritas(pol) { const s = String(pol || "").trim().toLowerCase(); if (s === "minimize" || s === "min" || s === "negatif" || s === "menurun") return "Minimize"; if (s === "stabil" || s === "stable" || s === "tetap") return "Stabil"; return "Maximize"; }
    function normalizeIndLevel(lvl) { const s = String(lvl || "").trim().toLowerCase(); if (s === "sasaran") return "Sasaran"; if (s === "lintas" || s === "umum" || s === "all") return "Lintas"; return "Tujuan"; }
    function computeCapaianByPolaritas(target, realisasi, polaritas, explicitPct = null) {
      const t = parseNum(target), r = parseNum(realisasi), pol = normalizePolaritas(polaritas);
      if (t !== null && r !== null) {
        if (pol === "Minimize") { if (r === 0) return t === 0 ? 100 : null; if (t > 0) return Math.round((t / r) * 1000) / 10; }
        else if (pol === "Stabil") { if (t > 0) return Math.round(Math.max(0, (1 - Math.abs(r - t) / t) * 100) * 10) / 10; return r === 0 ? 100 : 0; }
        else if (t > 0) return Math.round((r / t) * 1000) / 10;
      }
      const p = parseNum(explicitPct); return p !== null ? Math.round(p * 10) / 10 : null;
    }
    function computeAgregatFromDetails(details) { const valid = (details || []).map(d => parseNum(d.capaian_pct)).filter(v => v !== null); return valid.length ? Math.round((valid.reduce((a, b) => a + b, 0) / valid.length) * 10) / 10 : null; }
    function calcAvg(nums) { const valid = (nums || []).filter(v => v !== null && v !== undefined && !Number.isNaN(Number(v))); return valid.length ? Math.round((valid.reduce((a, b) => a + Number(b), 0) / valid.length) * 10) / 10 : null; }
    function getSumberData(item) { return String(item?.Sumber_Data ?? item?.["Sumber Data"] ?? item?.sumber_data ?? "").trim(); }
    function getUniqueSortedSumberData(extraValue = "") {
      const set = new Set();
      [...(tujuanData || []), ...cascadeTujuanCache, ...cascadeSasaranCache, ...(capaianRowsCache || [])].forEach(d => { const val = getSumberData(d); if (val) set.add(val); });
      capaianDirtyMap.forEach(d => { const val = String(d?.sumber_data ?? "").trim(); if (val) set.add(val); });
      if (String(extraValue || "").trim()) set.add(String(extraValue).trim());
      return Array.from(set).sort((a, b) => a.localeCompare(b, "id", { sensitivity: "base" }));
    }

    function openFloatingCombo(inputEl, anchorEl, optionsProvider, onSelect) {
      const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight; const rect = (anchorEl || inputEl).getBoundingClientRect(), width = Math.max(210, Math.min(window.innerWidth - 28, Math.max(rect.width, 230))), left = Math.max(14, Math.min(window.innerWidth - width - 14, rect.left)), spaceBelow = vh - rect.bottom - 14, top = spaceBelow >= 170 ? rect.bottom + 5 : Math.max(14, rect.top - 215);
      const q = String(inputEl.value || "").trim().toLowerCase(), allOpts = optionsProvider(inputEl.value), filtered = q ? allOpts.filter(o => o.toLowerCase().includes(q)) : allOpts, rows = [];
      if (q && !allOpts.some(o => o.toLowerCase() === q)) rows.push(`<button type="button" class="combo-item active" data-val="${escapeHtml(inputEl.value.trim())}"><span>Gunakan baru: "<strong>${escapeHtml(inputEl.value.trim())}</strong>"</span><span class="combo-tag">Baru</span></button>`);
      if (!filtered.length && !rows.length) rows.push(`<div style="padding:8px 10px;font-size:12px;color:var(--text-muted);">Ketik untuk menambah baru.</div>`);
      else filtered.forEach(opt => rows.push(`<button type="button" class="combo-item ${opt.toLowerCase() === q ? "active" : ""}" data-val="${escapeHtml(opt)}"><span>${escapeHtml(opt)}</span><span class="combo-tag">Tersimpan</span></button>`));
      floatingComboMenu.innerHTML = rows.join(""); floatingComboMenu.style.width = `${width}px`; floatingComboMenu.style.left = `${left}px`; floatingComboMenu.style.top = `${top}px`; floatingComboMenu.classList.add("open"); activeComboOwner = inputEl;
      floatingComboMenu.querySelectorAll(".combo-item").forEach(btn => btn.addEventListener("click", () => { inputEl.value = btn.dataset.val || ""; if (typeof onSelect === "function") onSelect(inputEl.value); closeFloatingCombo(); }));
    }
    function closeFloatingCombo() { floatingComboMenu.classList.remove("open"); activeComboOwner = null; }
    editSumberDataInput.addEventListener("focus", () => openFloatingCombo(editSumberDataInput, editSumberDataInput.parentElement, getUniqueSortedSumberData));
    editSumberDataInput.addEventListener("input", () => openFloatingCombo(editSumberDataInput, editSumberDataInput.parentElement, getUniqueSortedSumberData));
    editSumberDataToggle.addEventListener("click", e => { e.stopPropagation(); if (floatingComboMenu.classList.contains("open") && activeComboOwner === editSumberDataInput) closeFloatingCombo(); else { editSumberDataInput.focus(); openFloatingCombo(editSumberDataInput, editSumberDataInput.parentElement, () => getUniqueSortedSumberData("")); } });
    editSumberSasaranInput.addEventListener("focus", () => openFloatingCombo(editSumberSasaranInput, editSumberSasaranInput.parentElement, getUniqueSortedSumberData));
    editSumberSasaranInput.addEventListener("input", () => openFloatingCombo(editSumberSasaranInput, editSumberSasaranInput.parentElement, getUniqueSortedSumberData));
    editSumberSasaranToggle.addEventListener("click", e => { e.stopPropagation(); if (floatingComboMenu.classList.contains("open") && activeComboOwner === editSumberSasaranInput) closeFloatingCombo(); else { editSumberSasaranInput.focus(); openFloatingCombo(editSumberSasaranInput, editSumberSasaranInput.parentElement, () => getUniqueSortedSumberData("")); } });

    function getTujuanIndikatorCodes(item) { const explicit = extractIndikatorCodes(item?.kode_indikator ?? item?.Kode_Indikator); return explicit.length ? explicit : extractIndikatorCodes(item?.Indikator ?? item?.indikator); }
    function getCatalogOptions(extraCodes = [], levelFilter = "") {
      const seen = new Map(), lvlWant = String(levelFilter || "").trim().toLowerCase();
      (indikatorCatalog || []).forEach(x => {
        const code = String(x.kode_indikator ?? x.Kode_Indikator ?? "").trim(), nama = String(x.indikator ?? x.Indikator ?? "").trim(), lvl = String(x.level ?? x.Level ?? "").trim().toLowerCase();
        if (!code || (lvlWant && lvl && lvl !== lvlWant && lvl !== "lintas")) return;
        const key = normCode(code); if (!seen.has(key)) seen.set(key, { code, nama: nama || `Indikator #${code}`, polaritas: normalizePolaritas(x.polaritas), satuan: String(x.satuan || "").trim() });
      });
      (extraCodes || []).forEach(c => { const code = String(c || "").trim(); if (!code) return; const key = normCode(code); if (!seen.has(key)) seen.set(key, { code, nama: `Indikator #${code}`, polaritas: "Maximize", satuan: "" }); });
      return Array.from(seen.values());
    }
    function buildIndikatorLookup() {
      const map = new Map();
      (indikatorCatalog || []).forEach(x => {
        const k = String(x.kode_indikator ?? x.Kode_Indikator ?? "").trim(); if (!k) return;
        const obj = { indikator: String(x.indikator ?? x.Indikator ?? "").trim() || `Indikator #${k}`, polaritas: normalizePolaritas(x.polaritas), satuan: String(x.satuan || "").trim() };
        map.set(k.toLowerCase(), obj); map.set(normCode(k), obj);
      });
      return map;
    }
    function getSasaranRawNarrative(item) { return String(item?.Indikator_Sasaran ?? item?.["Indikator Sasaran"] ?? item?.Indikator ?? "").trim(); }
    function resolveIndNames(codes, fallback) {
      const fb = String(fallback || "").trim(), list = extractIndikatorCodes(codes).length ? extractIndikatorCodes(codes) : extractIndikatorCodes(fb);
      if (!list.length) return fb || "-";
      const lookup = buildIndikatorLookup();
      return list.map(c => (lookup.get(normCode(c)) || lookup.get(String(c).toLowerCase()) || {}).indikator || `Indikator #${c}`).join("; ");
    }
    function getSasaranIndikatorCodes(item) { const codes = extractIndikatorCodes(item?.kode_indikator_sasaran ?? item?.Kode_Indikator_Sasaran); return codes.length ? codes : extractIndikatorCodes(getSasaranRawNarrative(item)); }
    function getSasaranLinkedTujuanIndikatorCodes(item, parentTujuan) {
      const direct = extractIndikatorCodes(item?.Kode_Indikator_Tujuan ?? item?.["Kode Indikator Tujuan"] ?? item?.kode_indikator_tujuan_ref ?? item?.kode_indikator_tujuan ?? item?.kode_indikator);
      const parentCodes = new Set(getTujuanIndikatorCodes(parentTujuan).map(normCode));
      if (direct.length) { const matched = direct.filter(c => parentCodes.has(normCode(c))); return matched.length ? matched : direct; }
      return [];
    }
    function getSiblingSasaran(item) {
      const parentCode = String(item?.Kode_Tujuan ?? "").trim(), selfCode = getItemKode(item);
      if (!parentCode) return [];
      return (cascadeSasaranCache.length ? cascadeSasaranCache : (tujuanData || [])).filter(d => String(d.Kode_Tujuan ?? "").trim() === parentCode && getItemKode(d) !== selfCode);
    }
    function getNormalizedDetails(item, ownerKode = "") {
      const lookup = buildIndikatorLookup(), rawDetails = Array.isArray(item.indikator_detail) ? item.indikator_detail : [];
      if (rawDetails.length) {
        return rawDetails.map(d => {
          const code = String(d.kode_indikator ?? d.Kode_Indikator ?? "").trim(), master = lookup.get(normCode(code)) || {};
          const polaritas = normalizePolaritas(master.polaritas || d.polaritas), satuan = String(master.satuan || d.satuan || "").trim();
          const target = parseNum(d.target), realisasi = parseNum(d.realisasi);
          return { kode_owner: String(ownerKode || item.Kode || ""), kode_indikator: code || "-", indikator: String(d.indikator ?? d.Indikator ?? "").trim() || master.indikator || `Indikator #${code}`, target, realisasi, polaritas, satuan, capaian_pct: computeCapaianByPolaritas(target, realisasi, polaritas, d.capaian_pct), sumber_data: getSumberData(d) || getSumberData(item) };
        });
      }
      return getTujuanIndikatorCodes(item).map(code => {
        const master = lookup.get(normCode(code)) || {};
        return { kode_owner: String(ownerKode || item.Kode || ""), kode_indikator: code, indikator: master.indikator || `Indikator #${code}`, target: null, realisasi: null, polaritas: master.polaritas || "Maximize", satuan: master.satuan || "", capaian_pct: null, sumber_data: getSumberData(item) };
      });
    }

    function capaianRowKey(row) {
      return `${Number(row.tahun || activeTahun)}::${String(row.level || "Tujuan").trim().toLowerCase()}::${String(row.kode_owner || "").trim()}::${String(row.kode_indikator || "").trim()}`;
    }

    async function fetchCapaianPayload(tahun, signal) {
      const url = new URL(APPS_SCRIPT_WEB_APP_URL);
      url.searchParams.set("action", "get_capaian");
      url.searchParams.set("tahun", String(tahun));
      url.searchParams.set("_t", String(Date.now()));
      if (API_TOKEN) url.searchParams.set("token", API_TOKEN);
      const res = await fetch(url.toString(), { signal });
      const data = await parseApiJson(res);
      if (!res.ok || !data.ok || !Array.isArray(data.rows)) throw new Error(data.message || "Gagal memuat Capaian.");
      return data;
    }

    function buildCapaianRowsFromCaches() {
      const lookup = buildIndikatorLookup();
      const tMap = new Map((cascadeTujuanCache || []).map(t => [String(t.Kode ?? "").trim(), t]));
      const sMap = new Map((cascadeSasaranCache || []).map(s => [getItemKode(s), s]));
      const rows = [];
      const pushFrom = (pool, level) => {
        (pool || []).forEach(item => {
          const owner = getItemKode(item);
          const parentObj = level === "Sasaran" ? sMap.get(owner) : tMap.get(owner);
          const ownerSumber = getSumberData(item) || getSumberData(parentObj);
          getNormalizedDetails(item, owner).forEach(d => {
            if (!d.kode_indikator || d.kode_indikator === "-") return;
            const master = lookup.get(normCode(d.kode_indikator)) || {};
            rows.push({
              tahun: activeTahun, level, kode_owner: owner,
              owner_narasi: String(parentObj?.Sasaran ?? parentObj?.Tujuan ?? item?.Sasaran ?? item?.Tujuan ?? "").trim(),
              kode_indikator: d.kode_indikator, indikator: d.indikator || master.indikator || `Indikator #${d.kode_indikator}`,
              polaritas: normalizePolaritas(master.polaritas || d.polaritas), satuan: String(master.satuan || d.satuan || "").trim(),
              target: d.target, realisasi: d.realisasi, capaian_pct: d.capaian_pct,
              sumber_data: String(d.sumber_data ?? ownerSumber ?? "").trim(), updated_at: ""
            });
          });
        });
      };
      pushFrom(cascadeTujuanCache, "Tujuan");
      pushFrom(cascadeSasaranCache, "Sasaran");
      return rows;
    }

    function updateCapaianStickyBar() {
      const bar = document.getElementById("capaianStickyBar");
      const cntEl = document.getElementById("capaianDirtyCount");
      const saveAllBtn = document.getElementById("capaianSaveAllBtn");
      const discardBtn = document.getElementById("capaianDiscardBtn");
      if (!bar) return;
      const dirtyCount = capaianDirtyMap.size;
      if (cntEl) cntEl.textContent = String(dirtyCount);
      if (saveAllBtn) { saveAllBtn.disabled = dirtyCount === 0 || isSavingCapaian; saveAllBtn.textContent = isSavingCapaian ? "Menyimpan..." : `Simpan Semua (${dirtyCount})`; }
      if (discardBtn) discardBtn.disabled = dirtyCount === 0 || isSavingCapaian;
    }

    function renderCapaianBoard() {
      const q = document.getElementById("searchInput").value.trim().toLowerCase();
      const statusFilter = document.getElementById("statusFilter").value;
      const sourceRows = capaianRowsCache.length ? capaianRowsCache : buildCapaianRowsFromCaches();

      const filtered = sourceRows.filter(r => {
        const key = capaianRowKey(r);
        const draft = capaianDirtyMap.get(key);
        const targetVal = draft ? draft.target : r.target;
        const realVal = draft ? draft.realisasi : r.realisasi;
        const sumberVal = draft && draft.sumber_data !== undefined ? draft.sumber_data : getSumberData(r);
        const pct = computeCapaianByPolaritas(targetVal, realVal, r.polaritas, r.capaian_pct);
        if (statusFilter === "SELESAI" && !(pct !== null && pct >= 80)) return false;
        if (statusFilter === "ANTRI" && !(pct !== null && pct < 80)) return false;
        if (statusFilter === "SIAP" && pct !== null) return false;
        return !q || `${r.level} ${r.kode_owner} ${r.owner_narasi || ""} ${r.kode_indikator} ${r.indikator} ${r.satuan || ""} ${sumberVal}`.toLowerCase().includes(q);
      });

      const baseLevels = ["Tujuan", "Sasaran"];
      const extraLevels = [...new Set(filtered.map(r => String(r.level || "Tujuan").trim()).filter(lvl => !baseLevels.some(b => b.toLowerCase() === lvl.toLowerCase())))];
      const levels = [...baseLevels, ...extraLevels];

      const allPcts = filtered.map(r => {
        const draft = capaianDirtyMap.get(capaianRowKey(r));
        return computeCapaianByPolaritas(draft ? draft.target : r.target, draft ? draft.realisasi : r.realisasi, r.polaritas, r.capaian_pct);
      });
      const avgPct = calcAvg(allPcts);
      document.getElementById("totalCountText").textContent = String(filtered.length);
      document.getElementById("totalUnitLabel").textContent = "Baris Capaian";
      document.getElementById("avgScoreText").textContent = avgPct !== null ? `${avgPct}%` : "-";

      const allCollapsed = levels.every(lvl => capaianGroupCollapsedMap.get(lvl.toLowerCase()) === true);
      const stickyBarHtml = `<div id="capaianStickyBar" class="capaian-sticky-bar"><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:12px;"><strong>Matriks Capaian ${activeTahun}</strong><span class="badge-glass"><strong id="capaianDirtyCount">${capaianDirtyMap.size}</strong> belum disimpan</span><span style="color:var(--text-muted);font-size:11px;">Grouping per Level • Sumber Data dropdown / input baru</span></div><div style="display:flex;gap:6px;flex-wrap:wrap;"><button type="button" id="capaianToggleAllGroupsBtn" class="btn-secondary-glass">${allCollapsed ? "▸ Buka Semua Level" : "▾ Ringkas Semua Level"}</button><button type="button" id="capaianDiscardBtn" class="btn-secondary-glass" ${capaianDirtyMap.size === 0 ? "disabled" : ""}>Batal Draft</button><button type="button" id="capaianSaveAllBtn" class="btn-primary-glass" ${capaianDirtyMap.size === 0 ? "disabled" : ""}>Simpan Semua (${capaianDirtyMap.size})</button></div></div>`;

      const groupsHtml = levels.map(lvl => {
        const lvlKey = lvl.toLowerCase();
        const isCollapsed = capaianGroupCollapsedMap.get(lvlKey) === true;
        const rows = filtered.filter(r => String(r.level || "").trim().toLowerCase() === lvlKey);
        const bodyHtml = rows.length ? rows.map(r => {
          const key = capaianRowKey(r);
          const draft = capaianDirtyMap.get(key);
          const isDirty = Boolean(draft);
          const targetRaw = draft ? draft.target : (r.target ?? "");
          const realRaw = draft ? draft.realisasi : (r.realisasi ?? "");
          const sumberRaw = draft && draft.sumber_data !== undefined ? draft.sumber_data : getSumberData(r);
          const pct = computeCapaianByPolaritas(targetRaw, realRaw, r.polaritas, r.capaian_pct);
          return `<tr data-key="${escapeHtml(key)}" class="${isDirty ? "is-dirty" : ""}"><td data-label="Owner"><span class="badge-glass">#${escapeHtml(r.kode_owner)}</span><div style="font-size:11px;color:var(--text-muted);margin-top:2px;max-width:210px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(r.owner_narasi || "-")}</div></td><td data-label="Indikator"><div class="cap-ind-trigger" data-ca-open="${escapeHtml(key)}"><strong>[${escapeHtml(r.kode_indikator)}]</strong> ${escapeHtml(r.indikator)}<div style="font-size:10.5px;color:var(--text-muted);">${escapeHtml(r.polaritas)} • ${escapeHtml(r.satuan || "-")}</div></div><button type="button" class="cap-analytics-btn" data-ca-open="${escapeHtml(key)}">📊 Analitik &amp; Sulteng</button></td><td data-label="Target"><input type="text" inputmode="decimal" class="matrix-inline-input cap-inp-target" value="${escapeHtml(targetRaw)}" placeholder="-" style="max-width:100px;" /></td><td data-label="Realisasi"><input type="text" inputmode="decimal" class="matrix-inline-input cap-inp-real" value="${escapeHtml(realRaw)}" placeholder="-" style="max-width:100px;" /></td><td data-label="Capaian (%)"><strong class="cap-pct-cell ${toneByPct(pct)}">${pct !== null ? pct + "%" : "N/A"}</strong></td><td data-label="Sumber_Data"><div class="cap-sumber-combo"><input type="text" class="matrix-inline-input cap-inp-sumber" value="${escapeHtml(sumberRaw)}" placeholder="Pilih / ketik baru..." autocomplete="off" /><button type="button" class="cap-sumber-btn" title="Pilih Sumber Data unik">▾</button></div></td><td data-label="Update" style="font-size:11px;color:var(--text-muted);white-space:nowrap;">${escapeHtml(r.updated_at || "-")}</td><td data-label="Aksi"><div class="matrix-actions"><button type="button" class="btn-primary-glass cap-save-row" data-key="${escapeHtml(key)}" ${isDirty ? "" : "disabled"}>Simpan</button></div></td></tr>`;
        }).join("") : `<tr><td colspan="8" style="text-align:center;color:var(--text-muted);padding:14px;">Belum ada data capaian ${escapeHtml(lvl)} untuk tahun ${activeTahun}.</td></tr>`;
        return `<div class="capaian-level-group" data-level="${escapeHtml(lvlKey)}"><button type="button" class="matrix-group-header ${isCollapsed ? "is-collapsed" : ""}" aria-expanded="${String(!isCollapsed)}"><span class="matrix-group-left"><span class="matrix-group-chevron">▾</span><span>Level: ${escapeHtml(lvl)}</span></span><span class="badge-glass">${rows.length} Baris</span></button><div class="matrix-group-body ${isCollapsed ? "is-collapsed" : ""}"><div class="matrix-table-wrap"><table class="matrix-table capaian-table"><thead><tr><th style="width:170px;">Owner</th><th>Indikator</th><th style="width:108px;">Target</th><th style="width:108px;">Realisasi</th><th style="width:92px;">Capaian</th><th style="width:190px;">Sumber_Data</th><th style="width:128px;">updated_at</th><th style="width:88px;">Aksi</th></tr></thead><tbody>${bodyHtml}</tbody></table></div></div></div>`;
      }).join("");

      const rowMap = new Map(sourceRows.map(r => [capaianRowKey(r), r]));
      capaianBoardEl.innerHTML = stickyBarHtml + groupsHtml;
      capaianBoardEl.querySelectorAll("[data-ca-open]").forEach(el => {
        el.addEventListener("click", e => {
          e.stopPropagation();
          const rObj = rowMap.get(el.dataset.caOpen);
          if (rObj) openCapaianAnalyticsModal(rObj);
        });
      });

      capaianBoardEl.querySelectorAll(".matrix-group-header").forEach(btn => {
        btn.addEventListener("click", () => {
          const group = btn.closest(".capaian-level-group");
          const lvlKey = group?.dataset.level || "";
          const nextCollapsed = !btn.classList.contains("is-collapsed");
          capaianGroupCollapsedMap.set(lvlKey, nextCollapsed);
          btn.classList.toggle("is-collapsed", nextCollapsed);
          btn.setAttribute("aria-expanded", String(!nextCollapsed));
          group?.querySelector(".matrix-group-body")?.classList.toggle("is-collapsed", nextCollapsed);
          const allNowCollapsed = levels.every(l => capaianGroupCollapsedMap.get(l.toLowerCase()) === true);
          const toggleAllBtn = document.getElementById("capaianToggleAllGroupsBtn");
          if (toggleAllBtn) toggleAllBtn.textContent = allNowCollapsed ? "▸ Buka Semua Level" : "▾ Ringkas Semua Level";
        });
      });

      capaianBoardEl.querySelectorAll("tbody tr[data-key]").forEach(tr => {
        const key = tr.dataset.key;
        const baseRow = rowMap.get(key);
        if (!baseRow) return;
        const inpT = tr.querySelector(".cap-inp-target");
        const inpR = tr.querySelector(".cap-inp-real");
        const inpS = tr.querySelector(".cap-inp-sumber");
        const btnS = tr.querySelector(".cap-sumber-btn");
        const pctCell = tr.querySelector(".cap-pct-cell");
        const saveRowBtn = tr.querySelector(".cap-save-row");

        const onEdit = () => {
          const tVal = inpT.value.trim();
          const rVal = inpR.value.trim();
          const sVal = inpS.value.trim();
          const origT = baseRow.target === null || baseRow.target === undefined ? "" : String(baseRow.target);
          const origR = baseRow.realisasi === null || baseRow.realisasi === undefined ? "" : String(baseRow.realisasi);
          const origS = getSumberData(baseRow);
          const changed = tVal !== origT || rVal !== origR || sVal !== origS;
          if (changed) {
            capaianDirtyMap.set(key, {
              tahun: Number(baseRow.tahun || activeTahun),
              level: baseRow.level,
              kode_owner: baseRow.kode_owner,
              kode_indikator: baseRow.kode_indikator,
              polaritas: baseRow.polaritas,
              target: tVal,
              realisasi: rVal,
              sumber_data: sVal
            });
          } else {
            capaianDirtyMap.delete(key);
          }
          const pct = computeCapaianByPolaritas(tVal, rVal, baseRow.polaritas, null);
          pctCell.textContent = pct !== null ? `${pct}%` : "N/A";
          pctCell.className = `cap-pct-cell ${toneByPct(pct)}`;
          tr.classList.toggle("is-dirty", changed);
          if (saveRowBtn) saveRowBtn.disabled = !changed || isSavingCapaian;
          updateCapaianStickyBar();
        };

        inpT.addEventListener("input", onEdit);
        inpR.addEventListener("input", onEdit);
        inpS.addEventListener("input", () => { onEdit(); openFloatingCombo(inpS, inpS.parentElement, getUniqueSortedSumberData, onEdit); });
        inpS.addEventListener("focus", () => openFloatingCombo(inpS, inpS.parentElement, getUniqueSortedSumberData, onEdit));
        btnS?.addEventListener("click", e => {
          e.stopPropagation();
          if (floatingComboMenu.classList.contains("open") && activeComboOwner === inpS) closeFloatingCombo();
          else { inpS.focus(); openFloatingCombo(inpS, inpS.parentElement, () => getUniqueSortedSumberData(""), onEdit); }
        });
        saveRowBtn?.addEventListener("click", () => saveCapaianKeys([key]));
      });

      document.getElementById("capaianToggleAllGroupsBtn")?.addEventListener("click", () => {
        const shouldCollapse = !levels.every(lvl => capaianGroupCollapsedMap.get(lvl.toLowerCase()) === true);
        levels.forEach(lvl => capaianGroupCollapsedMap.set(lvl.toLowerCase(), shouldCollapse));
        renderCapaianBoard();
      });
      document.getElementById("capaianDiscardBtn")?.addEventListener("click", () => {
        capaianDirtyMap.clear();
        renderCapaianBoard();
        showToast("Draft perubahan capaian dibatalkan.");
      });
      document.getElementById("capaianSaveAllBtn")?.addEventListener("click", () => {
        saveCapaianKeys(Array.from(capaianDirtyMap.keys()));
      });
    }

    async function saveCapaianKeys(keys) {
      const payloadItems = (keys || []).map(k => capaianDirtyMap.get(k)).filter(Boolean);
      if (!payloadItems.length || isSavingCapaian) return;
      isSavingCapaian = true;
      updateCapaianStickyBar();
      try {
        const res = await fetch(APPS_SCRIPT_WEB_APP_URL, {
          method: "POST", redirect: "follow",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify(withAuthBody({ action: "save_capaian_batch", tahun: activeTahun, items: payloadItems }))
        });
        const data = await parseApiJson(res);
        if (!res.ok || !data.ok) throw new Error(data.message || "Gagal menyimpan capaian.");
        payloadItems.forEach(p => {
          const k = capaianRowKey(p);
          capaianDirtyMap.delete(k);
          const idx = capaianRowsCache.findIndex(r => capaianRowKey(r) === k);
          const tNum = parseNum(p.target), rNum = parseNum(p.realisasi);
          const pct = computeCapaianByPolaritas(tNum, rNum, p.polaritas, null);
          const sVal = String(p.sumber_data ?? "").trim();
          if (idx !== -1) {
            capaianRowsCache[idx] = { ...capaianRowsCache[idx], target: tNum, realisasi: rNum, capaian_pct: pct, sumber_data: sVal, Sumber_Data: sVal, updated_at: "Baru saja" };
          }
        });
        showToast(`${payloadItems.length} baris capaian tersimpan ke Sheet.`);
        renderCapaianBoard();
        syncFromBackend(true);
      } catch (err) {
        showToast("Gagal simpan capaian: " + err.message);
      } finally {
        isSavingCapaian = false;
        updateCapaianStickyBar();
      }
    }

    function renderIndikatorMatrix() {
      const q = (document.getElementById("matrixSearchInput")?.value || "").trim().toLowerCase(), lvlFilter = document.getElementById("matrixLevelFilter")?.value || "ALL";
      const filtered = (indikatorCatalog || []).filter(d => { const lvl = normalizeIndLevel(d.level); if (lvlFilter !== "ALL" && lvl !== lvlFilter) return false; return !q || `${d.kode_indikator} ${d.indikator} ${lvl} ${d.polaritas} ${d.satuan}`.toLowerCase().includes(q); });
      document.getElementById("matrixTotalCount").textContent = String(filtered.length);
      const groups = lvlFilter === "ALL" ? ["Tujuan", "Sasaran", "Lintas"] : [lvlFilter], container = document.getElementById("indikatorMatrixGroups");
      if (!container) return;
      container.innerHTML = groups.map(grp => {
        const rows = filtered.filter(d => normalizeIndLevel(d.level) === grp);
        const bodyHtml = rows.length ? rows.map(d => {
          const code = String(d.kode_indikator).trim(), isEditing = editingMatrixCode !== null && normCode(editingMatrixCode) === normCode(code);
          if (isEditing) {
            return `<tr data-code="${escapeHtml(code)}"><td data-label="Kode"><input class="matrix-inline-input m-edit-kode" value="${escapeHtml(code)}" style="width:78px;" /></td><td data-label="Nama Indikator"><input class="matrix-inline-input m-edit-nama" value="${escapeHtml(d.indikator)}" /></td><td data-label="Level"><select class="matrix-inline-input m-edit-level"><option value="Tujuan" ${normalizeIndLevel(d.level) === "Tujuan" ? "selected" : ""}>Tujuan</option><option value="Sasaran" ${normalizeIndLevel(d.level) === "Sasaran" ? "selected" : ""}>Sasaran</option><option value="Lintas" ${normalizeIndLevel(d.level) === "Lintas" ? "selected" : ""}>Lintas</option></select></td><td data-label="Polaritas"><select class="matrix-inline-input m-edit-pol"><option value="Maximize" ${normalizePolaritas(d.polaritas) === "Maximize" ? "selected" : ""}>Maximize</option><option value="Minimize" ${normalizePolaritas(d.polaritas) === "Minimize" ? "selected" : ""}>Minimize</option><option value="Stabil" ${normalizePolaritas(d.polaritas) === "Stabil" ? "selected" : ""}>Stabil</option></select></td><td data-label="Satuan"><input class="matrix-inline-input m-edit-sat" value="${escapeHtml(d.satuan || "")}" style="width:110px;" /></td><td data-label="Aksi"><div class="matrix-actions"><button type="button" class="btn-primary-glass m-save-edit" data-orig="${escapeHtml(code)}">Simpan</button><button type="button" class="btn-secondary-glass m-cancel-edit">Batal</button></div></td></tr>`;
          }
          return `<tr><td data-label="Kode"><span class="badge-glass">#${escapeHtml(code)}</span></td><td data-label="Nama Indikator" style="font-weight:600;">${escapeHtml(d.indikator)}</td><td data-label="Level"><span class="source-pill">${escapeHtml(normalizeIndLevel(d.level))}</span></td><td data-label="Polaritas">${escapeHtml(normalizePolaritas(d.polaritas))}</td><td data-label="Satuan">${escapeHtml(d.satuan || "-")}</td><td data-label="Aksi"><div class="matrix-actions"><button type="button" class="btn-secondary-glass m-edit-btn" data-code="${escapeHtml(code)}">✎ Edit</button><button type="button" class="btn-danger-glass m-del-btn" data-code="${escapeHtml(code)}">Hapus</button></div></td></tr>`;
        }).join("") : `<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:14px;">Belum ada indikator pada level ${escapeHtml(grp)}.</td></tr>`;
        return `<div class="matrix-group-header" style="cursor:default;"><span>Level: ${escapeHtml(grp)}</span><span class="badge-glass">${rows.length} Indikator</span></div><div class="matrix-table-wrap"><table class="matrix-table"><thead><tr><th style="width:92px;">Kode</th><th>Nama Indikator</th><th style="width:128px;">Level</th><th style="width:128px;">Polaritas</th><th style="width:126px;">Satuan</th><th style="width:155px;">Aksi</th></tr></thead><tbody>${bodyHtml}</tbody></table></div>`;
      }).join("");
    }
    async function postIndikatorAction(payload) {
      const res = await fetch(APPS_SCRIPT_WEB_APP_URL, { method: "POST", redirect: "follow", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(withAuthBody(payload)) });
      const data = await parseApiJson(res); if (!res.ok || !data.ok) throw new Error(data.message || "Operasi indikator gagal."); return data;
    }
    function setActiveModule(modName, sync = false) {
      activeModule = (modName === "dashboard" || modName === "opd_skpd" || modName === "matriks_indikator" || modName === "benchmark_sulteng" || modName === "admin_panel") ? modName : "evaluasi";
      const isDash = activeModule === "dashboard";
      const isMatrix = activeModule === "matriks_indikator";
      const isBench = activeModule === "benchmark_sulteng";
      const isAdmin = activeModule === "admin_panel";
      const isEval = activeModule === "evaluasi";
      if (!isEval) setCardBottomSheet(false);
      const isOpd = activeModule === "opd_skpd";
      document.getElementById("moduleLabel").textContent = isDash ? "Dashboard" : (isOpd ? "OPD / SKPD" : (isAdmin ? "Control Panel" : (isBench ? "Benchmark Sulteng" : (isMatrix ? "Matriks Indikator" : "Evaluasi"))));
      document.querySelectorAll("#moduleMenu .dd-item").forEach(btn => btn.classList.toggle("is-selected", btn.dataset.module === activeModule));
      const dashPanelEl = document.getElementById("dashboardPanel");
      if (dashPanelEl) dashPanelEl.style.display = isDash ? "flex" : "none";
      localHeaderBarEl.style.display = isEval ? "" : "none";
      mainPanelEl.style.display = isEval ? "" : "none";
      matrixPanelEl.style.display = isMatrix ? "" : "none";
      const bmPanel = document.getElementById("benchmarkPanel");
      if (bmPanel) bmPanel.style.display = isBench ? "" : "none";
      const admPanel = document.getElementById("adminPanel");
      if (admPanel) admPanel.style.display = isAdmin ? "" : "none";
      const opdP = document.getElementById("opdPanel");
      if (opdP) opdP.style.display = isOpd ? "flex" : "none";
      if (isDash) { if (typeof initExecDashboard === "function") initExecDashboard(sync); if (dashMainSubTab === "apbd" && typeof initApbdDashboard_ === "function") initApbdDashboard_(sync); }
      else if (isOpd) { if (typeof initOpdPanel_ === "function") initOpdPanel_(); }
      else if (isAdmin) { initAdminPanel(); }
      else if (isBench) { initBenchmarkPanel(sync); }
      else if (isMatrix) { renderIndikatorMatrix(); if (sync) syncFromBackend(true); }
      else render(true);
    }

    function renderMsChips() {
      editIndCsvInput.value = selectedIndikatorCodes.join(","); msCount.textContent = `${selectedIndikatorCodes.length} dipilih`;
      const chipsHtml = !selectedIndikatorCodes.length ? `<span style="color:var(--text-muted);">Pilih indikator...</span>` : selectedIndikatorCodes.map(code => `<span class="ms-chip">${escapeHtml(code)}<button type="button" class="ms-chip-remove" data-code="${escapeHtml(code)}">×</button></span>`).join("");
      msChips.innerHTML = chipsHtml; sasaranMsChips.innerHTML = chipsHtml; syncEditIndikatorDraftWithCodes();
    }
    document.addEventListener("click", e => { const rem = e.target.closest(".ms-chip-remove"); if (rem) { e.stopPropagation(); selectedIndikatorCodes = selectedIndikatorCodes.filter(c => normCode(c) !== normCode(rem.dataset.code || "")); renderMsChips(); renderMsOptions(); } });
    function renderMsOptions() {
      const q = (msSearch.value || "").trim().toLowerCase(), options = getCatalogOptions(selectedIndikatorCodes, msTargetMode === "Sasaran" ? "Sasaran" : "Tujuan").filter(o => !q || o.code.toLowerCase().includes(q) || o.nama.toLowerCase().includes(q));
      if (!options.length) { msList.innerHTML = `<div style="padding:10px;font-size:12px;color:var(--text-muted);">Tidak ada indikator cocok.</div>`; return; }
      const selectedSet = new Set(selectedIndikatorCodes.map(normCode));
      msList.innerHTML = options.map(o => `<label class="ms-option"><input type="checkbox" ${selectedSet.has(normCode(o.code)) ? "checked" : ""} data-code="${escapeHtml(o.code)}" /><span><span class="ms-code">[${escapeHtml(o.code)}]</span> ${escapeHtml(o.nama)}</span></label>`).join("");
      msList.querySelectorAll('input[type="checkbox"]').forEach(cb => cb.addEventListener("change", () => { const code = cb.dataset.code, key = normCode(code); if (cb.checked) { if (!selectedIndikatorCodes.some(c => normCode(c) === key)) selectedIndikatorCodes.push(code); } else selectedIndikatorCodes = selectedIndikatorCodes.filter(c => normCode(c) !== key); renderMsChips(); }));
    }
    function syncEditIndikatorDraftWithCodes() {
      const lookup = buildIndikatorLookup(), nextMap = new Map();
      selectedIndikatorCodes.forEach(code => {
        const key = normCode(code), master = lookup.get(key) || {}, prev = editCapaianDraft.get(key) || {};
        nextMap.set(key, { kode_indikator: code, indikator: master.indikator || prev.indikator || `Indikator #${code}`, polaritas: master.polaritas || prev.polaritas || "Maximize", satuan: master.satuan || prev.satuan || "", target: prev.target ?? "", realisasi: prev.realisasi ?? "", capaian_pct: prev.capaian_pct ?? "", manualPct: Boolean(prev.manualPct) });
      });
      editCapaianDraft = nextMap; renderEditIndikatorRows();
    }
    function renderEditIndikatorRows() {
      const codes = selectedIndikatorCodes, sasaranMode = String(activeHierarchyLevel || "").toLowerCase() === "sasaran";
      document.getElementById("editIndCount").textContent = String(codes.length); document.getElementById("editIndYearBadge").textContent = `Tahun ${activeTahun}`;
      document.getElementById("editSasaranIndCount").textContent = String(codes.length); document.getElementById("editSasaranIndYearBadge").textContent = `Tahun ${activeTahun}`;
      const bodyTarget = sasaranMode ? editSasaranIndBody : editIndBody;
      if (!codes.length) { bodyTarget.innerHTML = `<div style="font-size:11.5px;color:var(--text-muted);padding:4px 2px;">Pilih indikator terlebih dahulu.</div>`; return; }
      bodyTarget.innerHTML = codes.map(code => {
        const key = normCode(code), row = editCapaianDraft.get(key) || { kode_indikator: code, indikator: `Indikator #${code}`, polaritas: "Maximize", satuan: "", target: "", realisasi: "", capaian_pct: "" };
        return `<div class="edit-ind-row" data-key="${escapeHtml(key)}"><div class="edit-ind-name">${escapeHtml(row.indikator)}<div class="edit-ind-sub">Kode: ${escapeHtml(code)} • ${escapeHtml(row.polaritas)} (${escapeHtml(row.satuan || "-")})</div></div><div class="edit-ind-field"><label>Target</label><input type="text" inputmode="decimal" class="edit-ind-input inp-target" value="${escapeHtml(row.target)}" placeholder="-" /></div><div class="edit-ind-field"><label>Realisasi</label><input type="text" inputmode="decimal" class="edit-ind-input inp-realisasi" value="${escapeHtml(row.realisasi)}" placeholder="-" /></div><div class="edit-ind-field"><label>Polaritas &amp; Satuan</label><input type="text" class="edit-ind-input edit-ind-readonly" value="${escapeHtml(row.polaritas)} • ${escapeHtml(row.satuan || "-")}" readonly tabindex="-1" /></div><div class="edit-ind-field"><label>Capaian (%)</label><input type="text" inputmode="decimal" class="edit-ind-input inp-capaian" value="${escapeHtml(row.capaian_pct)}" placeholder="-" /></div></div>`;
      }).join("");
      bodyTarget.querySelectorAll(".edit-ind-row").forEach(el => {
        const row = editCapaianDraft.get(el.dataset.key); if (!row) return;
        const inpT = el.querySelector(".inp-target"), inpR = el.querySelector(".inp-realisasi"), inpC = el.querySelector(".inp-capaian");
        const recalcAuto = () => { row.target = inpT.value.trim(); row.realisasi = inpR.value.trim(); if (!row.manualPct) { const pct = computeCapaianByPolaritas(row.target, row.realisasi, row.polaritas, null); row.capaian_pct = pct !== null ? String(pct) : ""; inpC.value = row.capaian_pct; } };
        inpT.addEventListener("input", recalcAuto); inpR.addEventListener("input", recalcAuto); inpC.addEventListener("input", () => { row.manualPct = true; row.capaian_pct = inpC.value.trim(); });
      });
    }
    editIndToggleBtn.addEventListener("click", () => { const open = editIndBody.classList.toggle("open"); editIndToggleBtn.setAttribute("aria-expanded", String(open)); });
    editSasaranIndToggleBtn.addEventListener("click", () => { const open = editSasaranIndBody.classList.toggle("open"); editSasaranIndToggleBtn.setAttribute("aria-expanded", String(open)); });

    function positionMsMenu(triggerEl) {
      const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight; const r = (triggerEl || msTrigger).getBoundingClientRect(), width = Math.min(window.innerWidth - 28, Math.max(300, r.width)), left = Math.max(14, Math.min(window.innerWidth - width - 14, r.left)), spaceBelow = vh - r.bottom - 14, top = spaceBelow >= 240 ? r.bottom + 6 : Math.max(14, r.top - 296);
      msMenu.style.width = `${width}px`; msMenu.style.left = `${left}px`; msMenu.style.top = `${top}px`;
    }
    function openMsMenu(triggerEl, mode = "Tujuan") { msTargetMode = mode; renderMsOptions(); positionMsMenu(triggerEl); msMenu.classList.add("open"); msSearch.focus(); }
    function closeMsMenu() { msMenu.classList.remove("open"); }
    msTrigger.addEventListener("click", e => { e.stopPropagation(); if (msMenu.classList.contains("open") && msTargetMode === "Tujuan") closeMsMenu(); else openMsMenu(msTrigger, "Tujuan"); });
    sasaranMsTrigger.addEventListener("click", e => { e.stopPropagation(); if (msMenu.classList.contains("open") && msTargetMode === "Sasaran") closeMsMenu(); else openMsMenu(sasaranMsTrigger, "Sasaran"); });
    msSearch.addEventListener("input", renderMsOptions);
    document.getElementById("indikatorMsClearBtn").addEventListener("click", () => { selectedIndikatorCodes = []; renderMsChips(); renderMsOptions(); });
    document.getElementById("indikatorMsDoneBtn").addEventListener("click", closeMsMenu);
    window.addEventListener("resize", () => {
      if (msMenu.classList.contains("open")) positionMsMenu(msTargetMode === "Sasaran" ? sasaranMsTrigger : msTrigger);
      closeFloatingCombo();
      if (!isMobileView() && isBottomSheetOpen) setCardBottomSheet(false);
      wakeAnimation();
    }, { passive: true });

    function toneByPct(pct) { if (pct === null || pct === undefined || Number.isNaN(Number(pct))) return "tone-na"; const n = Number(pct); return n >= 80 ? "tone-high" : (n >= 60 ? "tone-mid" : "tone-low"); }
    function barGradientByPct(pct) { if (pct === null || pct === undefined || Number.isNaN(Number(pct))) return "rgba(148,163,184,0.45)"; const n = Number(pct); return n >= 80 ? "linear-gradient(90deg,#10b981,#059669)" : (n >= 60 ? "linear-gradient(90deg,#f59e0b,#eab308)" : "linear-gradient(90deg,#ef4444,#dc2626)"); }
    function dotColorByPct(pct) { if (pct === null || pct === undefined || Number.isNaN(Number(pct))) return "#94a3b8"; const n = Number(pct); return n >= 80 ? "#10b981" : (n >= 60 ? "#f59e0b" : "#ef4444"); }
    function fmtNum(v) { const n = parseNum(v); return n === null ? "-" : n.toLocaleString("id-ID", { maximumFractionDigits: 2 }); }
    function toggleIndAccordion(i) { const el = document.getElementById(`ind-acc-${i}`); if (el) el.classList.toggle("open"); }

    function getTujuanImageCandidates(item, kode) {
      const mRef = getMisiRef(item?.Kode_Misi), rawItemImg = String(item?.Image || "").trim().replace(/^\.\//, ""), rawMisiImg = String(mRef?.image || "").trim().replace(/^\.\//, "");
      return [...new Set([rawItemImg, `${kode}. Image.jpeg`, `${kode}.Image.jpeg`, rawMisiImg, `${item?.Kode_Misi || kode}. Image.jpeg`].filter(Boolean))].map(f => /^https?:\/\//i.test(f) ? f : encodeURI(f));
    }
    function handleCoverError(img) { const c = safeJsonParse(img.dataset.candidates || "[]", []), next = Number(img.dataset.idx || "0") + 1; if (next < c.length) { img.dataset.idx = String(next); img.src = c[next]; } else { img.onerror = null; img.style.opacity = "0"; } }

    function syncParentFilterOptions() {
      const sel = document.getElementById("misiFilter"), prev = sel.value;
      if (isCapaianMode()) {
        sel.innerHTML = `<option value="ALL">Semua Level</option>`;
        sel.disabled = true;
        return;
      }
      sel.disabled = false;
      if (isSasaranLevel()) {
        const codes = [...new Set((tujuanData || []).map(d => String(d.Kode_Tujuan ?? "").trim()).filter(Boolean))];
        sel.innerHTML = `<option value="ALL">Semua Tujuan</option>` + codes.map(c => `<option value="${escapeHtml(c)}">Tujuan #${escapeHtml(c)}</option>`).join("");
        sel.value = codes.includes(prev) ? prev : "ALL";
      } else {
        sel.innerHTML = `<option value="ALL">Semua Misi</option>` + misiCatalog.map(m => `<option value="${escapeHtml(m.kode_misi)}">Misi ${isCascadeMode() ? "" : "ke-"}${escapeHtml(m.kode_misi)}</option>`).join("");
        sel.value = misiCatalog.some(m => String(m.kode_misi) === prev) ? prev : "ALL";
      }
    }

    function getFilteredList(useCache = false) {
      if (useCache && Array.isArray(filteredCache)) return filteredCache;
      const q = document.getElementById("searchInput").value.trim().toLowerCase(), misi = document.getElementById("misiFilter").value, st = document.getElementById("statusFilter").value, sasaranMode = isSasaranLevel();
      const res = tujuanData.filter(d => {
        const kode = getItemKode(d), status = normalizeStatus(d.Status_AI), kodeTujuan = String(d.Kode_Tujuan ?? "").trim(), mRef = getMisiRef(d.Kode_Misi);
        const okM = misi === "ALL" || (sasaranMode ? kodeTujuan === misi : String(d.Kode_Misi) === misi), okS = st === "ALL" || status === st, sumber = getSumberData(d);
        const hay = sasaranMode ? `${kode} ${kodeTujuan} ${d.Tujuan_Narasi || ""} ${d.Sasaran || d.Tujuan || ""} ${resolveIndNames(getSasaranIndikatorCodes(d), getSasaranRawNarrative(d))} ${sumber} ${d.alasan_AI || ""}` : `${kode} ${mRef.misi} ${d.Misi || ""} ${d.Tujuan || ""} ${sumber} ${resolveIndNames(getTujuanIndikatorCodes(d), d.Indikator)}`;
        return okM && okS && (!q || hay.toLowerCase().includes(q));
      });
      filteredCache = res; return res;
    }

    function goToIndex(idx, total) {
      if (isCascadeMode() || isCapaianMode() || !total) return;
      const next = Math.max(0, Math.min(total - 1, idx));
      targetPos = next; dragBasePos = next; tooltip.classList.remove("show");
      if (isMobileView()) {
        const cards = stageCardsEl.querySelectorAll(".stage-card");
        if (cards[next]) cards[next].scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
        syncIndicators(getFilteredList(true));
        return;
      }
      if (isSasaranLevel()) return;
      syncIndicators(getFilteredList(true)); wakeAnimation();
    }
    function syncIndicators(list) {
      if (isCascadeMode() || isCapaianMode() || (isSasaranLevel() && !isMobileView())) { setCardBottomSheet(false); cardIndicatorsEl.innerHTML = ""; return; }
      if (!list.length) { setCardBottomSheet(false); cardCounterTextEl.textContent = "Card 0 dari 0"; cardIndicatorsEl.innerHTML = ""; return; }
      const active = Math.max(0, Math.min(list.length - 1, Math.round(targetPos))), item = list[active];
      cardCounterTextEl.textContent = `Card ${active + 1} dari ${list.length} • #${activeHierarchyLevel} ${getItemKode(item)}`;
      cardIndicatorsEl.innerHTML = list.map((d, i) => {
        const s = parseNum(d.skor_kesesuaian), pct = s !== null ? Math.max(0, Math.min(100, Math.round(s * 100))) : null, kode = getItemKode(d), narasiSingkat = String(d.Tujuan || d.Sasaran || "-").trim();
        const toneCls = pct === null ? "is-na" : (pct >= 80 ? "is-high" : (pct >= 60 ? "is-mid" : "is-low"));
        return `<button type="button" class="indicator-pill ${toneCls} ${i === active ? "active" : ""}" data-go-idx="${i}" title="Skor AI: ${pct !== null ? pct + "%" : "N/A"}"><span class="pill-label-wrap"><span class="pill-dot" style="background:${dotColorByPct(pct)};"></span><span style="flex-shrink:0;">#${escapeHtml(kode)}</span><span class="pill-title-sub">• ${escapeHtml(narasiSingkat)}</span></span><span class="pill-score" style="flex-shrink:0;">${pct !== null ? pct + "%" : "N/A"}</span></button>`;
      }).join("");
      cardIndicatorsEl.querySelector(".indicator-pill.active")?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
    }
    cardIndicatorsEl.addEventListener("click", e => { const btn = e.target.closest("[data-go-idx]"); if (btn) { goToIndex(Number(btn.dataset.goIdx), getFilteredList(true).length); if (isMobileView()) setCardBottomSheet(false); } });

    function bindScoreTooltips(rootEl, pool) {
      const map = new Map((pool || []).map(d => [`${String(d.Kode_Sasaran !== undefined && d.Kode_Sasaran !== "" ? "Sasaran" : "Tujuan").toLowerCase()}::${getItemKode(d)}`, d]));
      const fallbackMap = new Map((pool || []).map(d => [getItemKode(d), d]));
      const positionTip = (e) => {
        if (isMobileView()) return;
        const tipW = Math.min(340, window.innerWidth - 24);
        const left = Math.max(12, Math.min(window.innerWidth - tipW - 12, e.clientX - tipW / 2));
        const above = e.clientY - 128;
        const top = above >= 12 ? above : Math.min(window.innerHeight - 130, e.clientY + 18);
        tooltip.style.left = `${left}px`;
        tooltip.style.top = `${top}px`;
      };
      rootEl.querySelectorAll(".score-bar-trigger").forEach(el => {
        const lvl = String(el.dataset.level || activeHierarchyLevel || "Tujuan").trim();
        const k = String(el.dataset.kode || "").trim();
        const it = map.get(`${lvl.toLowerCase()}::${k}`) || fallbackMap.get(k);
        if (!it) return;
        const reviewText = String(it.alasan_AI || "").trim() || "Belum ada ulasan AI.";
        if (window.matchMedia && window.matchMedia("(hover: hover)").matches) {
          el.addEventListener("mouseenter", e => { tooltipBody.textContent = reviewText; tooltipBody.style.whiteSpace = "pre-line"; positionTip(e); tooltip.classList.add("show"); }, { passive: true });
          el.addEventListener("mousemove", e => { if (tooltip.classList.contains("show")) positionTip(e); }, { passive: true });
          el.addEventListener("mouseleave", () => tooltip.classList.remove("show"), { passive: true });
        }
        el.addEventListener("click", e => {
          e.stopPropagation();
          tooltip.classList.remove("show");
          openDetailAiModal(k, el.dataset.level || "");
        });
      });
    }
    function bindSasaranCursorMarkers() {
      if (window.matchMedia && !window.matchMedia("(hover: hover)").matches) return;
      stageCardsEl.querySelectorAll(".stage-card.is-sasaran-card").forEach(card => {
        let frame = 0;
        card.addEventListener("pointermove", e => { if (frame) return; const rect = card.getBoundingClientRect(); frame = requestAnimationFrame(() => { card.style.setProperty("--mx", `${Math.max(0, Math.min(rect.width, e.clientX - rect.left)).toFixed(1)}px`); card.style.setProperty("--my", `${Math.max(0, Math.min(rect.height, e.clientY - rect.top)).toFixed(1)}px`); frame = 0; }); }, { passive: true });
        card.addEventListener("pointerenter", () => card.classList.add("is-pointer-active"), { passive: true });
        card.addEventListener("pointerleave", () => card.classList.remove("is-pointer-active"), { passive: true });
      });
    }

    function rebuildCards(list) {
      const sasaranMode = isSasaranLevel(), readOnly = isReadOnlyLevel(activeHierarchyLevel);
      const sig = list.map(d => { const kode = getItemKode(d); return sasaranMode ? `S:${kode}:${d.Status_AI}:${d.skor_kesesuaian}:${d.agregat_capaian}:${d.Sasaran || d.Tujuan}:${getSasaranIndikatorCodes(d).join(",")}:${getSumberData(d)}` : `T:${kode}:${d.Status_AI}:${d.skor_kesesuaian}:${d.agregat_capaian}:${d.Kode_Misi}:${d.Tujuan}:${getTujuanIndikatorCodes(d).join(",")}:${getSumberData(d)}`; }).join("|");
      if (sig === renderedSig && stageCardsEl.children.length === list.length) return;
      renderedSig = sig;
      if (!list.length) { stageCardsEl.innerHTML = readOnly ? `<div class="glass-panel" style="text-align:center;color:var(--text-muted);">Level <strong>${escapeHtml(activeHierarchyLevel)}</strong> berstatus <strong>Read-Only / Segera Hadir</strong>.</div>` : `<div class="glass-panel">Tidak ada data sesuai filter.</div>`; return; }
      const sisa = typeof quota.remaining === "number" ? quota.remaining : 500;
      stageCardsEl.innerHTML = list.map((item, idx) => {
        const kode = safeKode(getItemKode(item)), st = readOnly ? "READ-ONLY" : normalizeStatus(item.Status_AI), isDone = st === "SELESAI", scoreNum = parseNum(item.skor_kesesuaian), pct = scoreNum !== null ? Math.max(0, Math.min(100, Math.round(scoreNum * 100))) : null;
        const sumber = getSumberData(item) || "-", details = getNormalizedDetails(item, kode), aggNum = item.agregat_capaian !== undefined && item.agregat_capaian !== null ? parseNum(item.agregat_capaian) : computeAgregatFromDetails(details);
        const rows = details.map(d => `<div class="ind-detail-row"><div><strong>${escapeHtml(d.indikator)}</strong><div style="font-size:10px;color:var(--text-muted);">${escapeHtml(d.polaritas || "Maximize")} • ${escapeHtml(d.satuan || "-")}</div></div><div>Target: ${fmtNum(d.target)}</div><div>Realisasi: ${fmtNum(d.realisasi)}</div><div class="${toneByPct(d.capaian_pct)}">Capaian: <strong>${d.capaian_pct !== null ? d.capaian_pct + "%" : "-"}</strong></div></div>`).join("");
        const actionButtons = readOnly ? `<button type="button" class="btn-secondary-glass btn-detail-ai" data-act="detail" data-kode="${escapeHtml(kode)}">Detail AI</button><button type="button" class="btn-primary-glass" disabled>Read-Only</button>` : `<button type="button" class="btn-secondary-glass btn-edit" data-act="edit" data-kode="${escapeHtml(kode)}">✎ Edit</button><button type="button" class="btn-secondary-glass btn-detail-ai" data-act="detail" data-kode="${escapeHtml(kode)}">Detail AI</button><button type="button" class="btn-primary-glass" data-act="eval" data-kode="${escapeHtml(kode)}" ${isDone || st === "ANTRI" || sisa <= 0 ? "disabled" : ""}>${isDone ? "✓ Selesai" : "Evaluasi AI"}</button>`;
        if (sasaranMode) {
          const indNarasi = resolveIndNames(getSasaranIndikatorCodes(item), getSasaranRawNarrative(item)), sibCount = getSiblingSasaran(item).length, parentTujuanCode = safeKode(item.Kode_Tujuan ?? "");
          const parentTujuanObj = (cascadeTujuanCache || []).find(t => normCode(t.Kode || t.Kode_Tujuan) === normCode(parentTujuanCode)) || null;
          const parentIndCodes = getSasaranLinkedTujuanIndikatorCodes(item, parentTujuanObj);
          const parentIndLookup = buildIndikatorLookup();
          const parentIndHtml = parentIndCodes.length
            ? parentIndCodes.map(c => { const nm = (parentIndLookup.get(normCode(c)) || {}).indikator || `Indikator #${c}`; return `<span class="sasaran-parent-ind-chip" title="${escapeHtml(nm)}">↳ IND #${escapeHtml(c)}</span><span style="color:var(--text-secondary);">${escapeHtml(nm)}</span>`; }).join("")
            : `<span class="sasaran-parent-ind-chip is-unmapped">↳ Belum dipetakan ke Indikator Tujuan</span>`;
          return `<article class="stage-card is-sasaran-card" data-kode="${escapeHtml(kode)}"><div class="card-body" style="height:100%;justify-content:space-between;"><div style="display:flex;flex-direction:column;gap:9px;"><div class="card-head"><div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;"><h2 class="font-display" style="margin:0;font-size:16px;"># Sasaran ${escapeHtml(kode)}</h2><span class="sasaran-cursor-pill">⌖ Fokus Sasaran</span></div><div class="card-head-right"><span class="source-pill">Sumber Data : ${escapeHtml(sumber)}</span><span class="status-badge ${statusClass(st)}">${st}</span></div></div>${(() => { const _km = String(item.Kode_Misi || parentTujuanObj?.Kode_Misi || "").trim(); const _mRef = getMisiRef(_km); const _mText = String(item.Misi_Narasi || _mRef?.misi || "").trim(); return _km ? `<div class="misi-inline-strip" title="Misi #${escapeHtml(_km)}: ${escapeHtml(_mText)}"><span class="misi-inline-badge">Misi #${escapeHtml(_km)}</span><span class="misi-inline-text">${escapeHtml(_mText)}</span></div>` : ""; })()}<div class="misi-box"><div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;"><div><strong>Tujuan #${escapeHtml(parentTujuanCode || "-")}:</strong> ${escapeHtml(item.Tujuan_Narasi || "-")}</div><button type="button" class="btn-secondary-glass" style="padding:3px 8px;min-height:26px;font-size:10px;flex-shrink:0;" data-act="cascade-parent" data-tujuan="${escapeHtml(parentTujuanCode)}">Node ↗</button></div><div class="sasaran-parent-ind-row"><span style="font-size:10px;font-weight:700;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.03em;">Indikator Tujuan:</span>${parentIndHtml}</div></div><div style="font-size:13px;font-weight:500;">${escapeHtml(item.Sasaran || item.Tujuan || "-")}</div><div class="kpi-grid"><div class="kpi-box"><div class="kpi-top"><span>Agregat ${activeTahun}</span><strong class="${toneByPct(aggNum)}">${aggNum !== null ? aggNum + "%" : "N/A"}</strong></div><div class="bar-track"><div class="bar-fill" style="width:${Math.min(100, aggNum ?? 0)}%;background:${barGradientByPct(aggNum)};"></div></div></div><div class="kpi-box score-bar-trigger" data-kode="${escapeHtml(kode)}" style="cursor:pointer;"><div class="kpi-top"><span>Skor AI</span><strong class="${toneByPct(pct)}">${pct !== null ? pct + "%" : "N/A"}</strong></div><div class="bar-track"><div class="bar-fill" style="width:${pct ?? 0}%;background:${barGradientByPct(pct)};"></div></div></div></div><div style="font-size:12px;color:var(--text-muted);"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap;"><span><strong>Indikator Sasaran:</strong> ${escapeHtml(indNarasi)}</span><div style="display:flex;gap:6px;align-items:center;"><span class="bridge-chip">${sibCount} Saudara</span>${details.length ? `<button type="button" class="btn-secondary-glass" style="padding:4px 9px;font-size:10px;min-height:30px;" data-act="acc" data-idx="${idx}">Detail (${details.length})</button>` : ""}</div></div>${rows ? `<div id="ind-acc-${idx}" class="ind-accordion">${rows}</div>` : ""}</div></div><div class="card-actions" style="margin-top:4px;">${actionButtons}<button type="button" class="nav-shortcut-pill" style="margin-left:auto;" data-act="jump-renstra" data-sasaran="${escapeHtml(kode)}" title="Lihat Renstra OPD (L2) turunan Sasaran #${escapeHtml(kode)}">↗ Renstra L2</button></div></div></article>`;
        }
        const mRef = getMisiRef(item.Kode_Misi), candidates = getTujuanImageCandidates(item, kode), tujuanIndNarasi = resolveIndNames(getTujuanIndikatorCodes(item), item.Indikator);
        return `<article class="stage-card" data-kode="${escapeHtml(kode)}"><div class="card-cover"><img src="${escapeHtml(candidates[0] || "")}" data-candidates='${escapeHtml(JSON.stringify(candidates))}' data-idx="0" loading="lazy" decoding="async" alt="${escapeHtml(activeHierarchyLevel)} ${escapeHtml(kode)}" onerror="handleCoverError(this);" /></div><div class="card-body"><div class="card-head"><h2 class="font-display" style="margin:0;font-size:17px;"># ${escapeHtml(activeHierarchyLevel)} ${escapeHtml(kode)}</h2><div class="card-head-right"><span class="source-pill">Sumber Data : ${escapeHtml(sumber)}</span><span class="status-badge ${statusClass(st)}">${st}</span></div></div><div class="misi-box"><strong>Ref Misi #${escapeHtml(mRef.kode_misi)}:</strong> ${escapeHtml(mRef.misi)}</div><div style="font-size:13px;font-weight:500;">${escapeHtml(item.Tujuan || "-")}</div><div class="kpi-grid"><div class="kpi-box"><div class="kpi-top"><span>Agregat ${activeTahun}</span><strong class="${toneByPct(aggNum)}">${aggNum !== null ? aggNum + "%" : "N/A"}</strong></div><div class="bar-track"><div class="bar-fill" style="width:${Math.min(100, aggNum ?? 0)}%;background:${barGradientByPct(aggNum)};"></div></div></div><div class="kpi-box score-bar-trigger" data-kode="${escapeHtml(kode)}" style="cursor:pointer;"><div class="kpi-top"><span>Skor AI</span><strong class="${toneByPct(pct)}">${pct !== null ? pct + "%" : "N/A"}</strong></div><div class="bar-track"><div class="bar-fill" style="width:${pct ?? 0}%;background:${barGradientByPct(pct)};"></div></div></div></div><div style="font-size:12px;color:var(--text-muted);"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center;"><span><strong>Indikator:</strong> ${escapeHtml(tujuanIndNarasi)}</span>${details.length ? `<button type="button" class="btn-secondary-glass" style="padding:4px 9px;font-size:10px;min-height:30px;" data-act="acc" data-idx="${idx}">Detail (${details.length})</button>` : ""}</div>${rows ? `<div id="ind-acc-${idx}" class="ind-accordion">${rows}</div>` : ""}</div><div class="card-actions">${actionButtons}</div></div></article>`;
      }).join("");
      bindScoreTooltips(stageCardsEl, list); if (sasaranMode) bindSasaranCursorMarkers();
    }

    stageCardsEl.addEventListener("click", e => {
      const btn = e.target.closest("[data-act]"); if (!btn) return; e.stopPropagation();
      const act = btn.dataset.act;
      if (act === "edit") openEditModal(btn.dataset.kode);
      else if (act === "detail") openDetailAiModal(btn.dataset.kode);
      else if (act === "eval") evaluateAI(btn.dataset.kode);
      else if (act === "acc") toggleIndAccordion(Number(btn.dataset.idx));
      else if (act === "cascade-parent") { const tKode = btn.dataset.tujuan || ""; setViewMode("cascading", true); const tItem = cascadeTujuanCache.find(x => String(x.Kode || "").trim() === tKode); if (tItem) { document.getElementById("misiFilter").value = String(tItem.Kode_Misi ?? "ALL"); renderCascadingBoard(); } }
    });

    function renderCascadingBoard() {
      const q = document.getElementById("searchInput").value.trim().toLowerCase(), misiKode = document.getElementById("misiFilter").value, st = document.getElementById("statusFilter").value;
      const tPool = cascadeTujuanCache.length ? cascadeTujuanCache : (String(activeHierarchyLevel).toLowerCase() === "tujuan" ? tujuanData : []);
      const sPool = cascadeSasaranCache.length ? cascadeSasaranCache : (String(activeHierarchyLevel).toLowerCase() === "sasaran" ? tujuanData : []);
      const filteredTujuan = tPool.filter(t => { const km = String(t.Kode_Misi ?? "").trim(), mRef = getMisiRef(km); return (misiKode === "ALL" || km === misiKode) && (st === "ALL" || normalizeStatus(t.Status_AI) === st) && (!q || `${t.Kode || ""} ${km} ${mRef.misi} ${t.Tujuan || ""} ${resolveIndNames(getTujuanIndikatorCodes(t), t.Indikator)} ${getSumberData(t)}`.toLowerCase().includes(q)); });
      const visibleSasaran = sPool.filter(s => (st === "ALL" || normalizeStatus(s.Status_AI) === st) && (!q || `${getItemKode(s)} ${s.Sasaran || s.Tujuan || ""} ${getSasaranRawNarrative(s)} ${getSumberData(s)}`.toLowerCase().includes(q)));
      const sasaranByTujuan = new Map();
      for (const s of visibleSasaran) { const kt = String(s.Kode_Tujuan ?? "").trim(); if (!kt) continue; if (!sasaranByTujuan.has(kt)) sasaranByTujuan.set(kt, []); sasaranByTujuan.get(kt).push(s); }
      document.getElementById("totalCountText").textContent = String(filteredTujuan.length); document.getElementById("totalUnitLabel").textContent = `Tujuan (${visibleSasaran.length} Sasaran)`;
      const avgAi = calcAvg([...filteredTujuan.map(d => { const v = parseNum(d.skor_kesesuaian); return v !== null ? v * 100 : null; }), ...visibleSasaran.map(d => { const v = parseNum(d.skor_kesesuaian); return v !== null ? v * 100 : null; })]);
      document.getElementById("avgScoreText").textContent = avgAi !== null ? `${avgAi}%` : "-";
      if (!filteredTujuan.length) { cascadeBoardEl.innerHTML = `<div class="glass-panel" style="text-align:center;color:var(--text-muted);">Tidak ada data Tujuan untuk Cascading 3-Node.</div>`; return; }
      const legendHtml = `<div class="cascade-legend"><div><strong>Alur Aktif:</strong> Level 1 (<strong>Tujuan &amp; Indikator Tujuan</strong>) → Level 2 (<strong>Sasaran &amp; Indikator Sasaran</strong>) ${selectedCascadeBridgeKey ? `<span class="bridge-chip" style="margin-left:6px;">Fokus: ${escapeHtml(selectedCascadeBridgeKey)}</span>` : ""}</div><div>${selectedCascadeBridgeKey ? `<button type="button" id="clearBridgeFocusBtn" class="btn-secondary-glass" style="padding:3px 9px;min-height:26px;font-size:11px;">Lepas Fokus Indikator</button>` : `Klik Indikator Tujuan di dalam kartu Tujuan untuk menyorot Sasaran pengampunya`}</div></div>`;
      const rowsHtml = filteredTujuan.map(t => {
        const kodeT = String(t.Kode || "").trim(), km = String(t.Kode_Misi ?? "").trim(), mRef = getMisiRef(km), stT = normalizeStatus(t.Status_AI), details = getNormalizedDetails(t, kodeT), aggT = t.agregat_capaian !== undefined ? parseNum(t.agregat_capaian) : computeAgregatFromDetails(details), aiT = parseNum(t.skor_kesesuaian), pctT = aiT !== null ? Math.max(0, Math.min(100, Math.round(aiT * 100))) : null;
        const isCollapsed = cascadeCollapsedMap.get(kodeT) === true, linkedSasaranAll = sasaranByTujuan.get(kodeT) || [], bridgeMap = new Map();
        details.forEach(det => { const nk = normCode(det.kode_indikator) || det.indikator.toLowerCase(); bridgeMap.set(nk, { key: `${kodeT}::${nk}`, kode: det.kode_indikator, nama: det.indikator, target: det.target, realisasi: det.realisasi, polaritas: det.polaritas, satuan: det.satuan, capaian: det.capaian_pct, sasaran: [] }); });
        const unmappedSasaran = [];
        linkedSasaranAll.forEach(s => { const refCodes = getSasaranLinkedTujuanIndikatorCodes(s, t); let matched = false; refCodes.forEach(rc => { const nk = normCode(rc); if (bridgeMap.has(nk)) { bridgeMap.get(nk).sasaran.push(s); matched = true; } }); if (!matched) { if (bridgeMap.size === 1) bridgeMap.values().next().value.sasaran.push(s); else unmappedSasaran.push(s); } });
        const bridges = Array.from(bridgeMap.values());
        const bridgeHtml = isCollapsed ? `<div class="cascade-ind-node" style="color:var(--text-muted);font-size:12px;">${bridges.length} Indikator Tujuan diringkas.</div>` : (bridges.length ? bridges.map(b => `<div class="cascade-ind-node ${selectedCascadeBridgeKey === b.key ? "is-selected" : ""}" data-bridge-key="${escapeHtml(b.key)}"><div class="card-head"><span class="bridge-chip">IND #${escapeHtml(b.kode)}</span><span class="bridge-chip ${b.sasaran.length ? "" : "warn"}">${b.sasaran.length} Sasaran</span></div><div style="font-size:12px;font-weight:600;">${escapeHtml(b.nama)}</div><div class="cascade-ind-metrics"><div class="cascade-ind-metric"><span class="cascade-ind-metric-lbl">Target</span><span class="cascade-ind-metric-val">${fmtNum(b.target)}</span></div><div class="cascade-ind-metric"><span class="cascade-ind-metric-lbl">Realisasi</span><span class="cascade-ind-metric-val">${fmtNum(b.realisasi)}</span></div><div class="cascade-ind-metric"><span class="cascade-ind-metric-lbl">Polaritas / Satuan</span><span class="cascade-ind-metric-val" style="font-weight:600;color:var(--text-secondary);">${escapeHtml(b.polaritas || "Maximize")} • ${escapeHtml(b.satuan || "-")}</span></div><div class="cascade-ind-metric"><span class="cascade-ind-metric-lbl">Capaian</span><span class="cascade-ind-metric-val ${toneByPct(b.capaian)}">${b.capaian !== null ? b.capaian + "%" : "N/A"}</span></div></div></div>`).join("") : `<div class="cascade-ind-node is-orphan" style="font-size:12px;color:var(--text-muted);">Belum ada Indikator Tujuan terdaftar.</div>`);
        const renderSasaranCardHtml = (s) => {
          const sKode = getItemKode(s);
          const sSt = normalizeStatus(s.Status_AI);
          const sDetails = getNormalizedDetails(s, sKode);
          const sAgg = s.agregat_capaian !== undefined && s.agregat_capaian !== null ? parseNum(s.agregat_capaian) : computeAgregatFromDetails(sDetails);
          const sAi = parseNum(s.skor_kesesuaian);
          const sPct = sAi !== null ? Math.max(0, Math.min(100, Math.round(sAi * 100))) : null;
          const sIndHtml = sDetails.length
            ? sDetails.map(sd => `<div class="cascade-sasaran-ind-item"><div style="font-weight:600;"><strong style="color:var(--accent-secondary);">[${escapeHtml(sd.kode_indikator)}]</strong> ${escapeHtml(sd.indikator)}</div><div class="cascade-ind-metrics"><div class="cascade-ind-metric"><span class="cascade-ind-metric-lbl">Target</span><span class="cascade-ind-metric-val">${fmtNum(sd.target)}</span></div><div class="cascade-ind-metric"><span class="cascade-ind-metric-lbl">Realisasi</span><span class="cascade-ind-metric-val">${fmtNum(sd.realisasi)}</span></div><div class="cascade-ind-metric"><span class="cascade-ind-metric-lbl">Polaritas / Satuan</span><span class="cascade-ind-metric-val" style="font-weight:600;color:var(--text-secondary);">${escapeHtml(sd.polaritas || "Maximize")} • ${escapeHtml(sd.satuan || "-")}</span></div><div class="cascade-ind-metric"><span class="cascade-ind-metric-lbl">Capaian</span><span class="cascade-ind-metric-val ${toneByPct(sd.capaian_pct)}">${sd.capaian_pct !== null ? sd.capaian_pct + "%" : "N/A"}</span></div></div></div>`).join("")
            : `<div style="font-size:10.5px;color:var(--text-muted);font-style:italic;">Belum ada indikator sasaran terdaftar.</div>`;
          return `<article class="cascade-sasaran-card"><div class="card-head"><strong style="font-size:12px;">Sasaran ${escapeHtml(sKode)}</strong><span class="status-badge ${statusClass(sSt)}">${sSt}</span></div><div style="font-size:12px;line-height:1.4;">${escapeHtml(s.Sasaran || s.Tujuan || "-")}</div><div class="cascade-sasaran-kpi"><div class="kpi-box"><div class="kpi-top"><span>Agregat ${activeTahun}</span><strong class="${toneByPct(sAgg)}">${sAgg !== null ? sAgg + "%" : "N/A"}</strong></div><div class="bar-track"><div class="bar-fill" style="width:${Math.min(100, sAgg ?? 0)}%;background:${barGradientByPct(sAgg)};"></div></div></div><div class="kpi-box score-bar-trigger" data-kode="${escapeHtml(sKode)}" data-level="Sasaran" style="cursor:pointer;" title="Arahkan kursor untuk ringkasan • Klik untuk modal detail AI"><div class="kpi-top"><span>Skor AI</span><strong class="${toneByPct(sPct)}">${sPct !== null ? sPct + "%" : "N/A"}</strong></div><div class="bar-track"><div class="bar-fill" style="width:${sPct ?? 0}%;background:${barGradientByPct(sPct)};"></div></div></div></div><div class="cascade-sasaran-ind-list"><span style="font-size:9.5px;font-weight:700;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.03em;">Indikator Sasaran (${sDetails.length})</span>${sIndHtml}</div></article>`;
        };
        const sasaranGroupsHtml = isCollapsed ? `<div class="cascade-sasaran-card" style="color:var(--text-muted);font-size:12px;">${linkedSasaranAll.length} Sasaran terkait diringkas.</div>` : [...bridges.map(b => { const hasFocus = Boolean(selectedCascadeBridgeKey), isMatch = selectedCascadeBridgeKey === b.key; const itemsHtml = b.sasaran.length ? b.sasaran.map(renderSasaranCardHtml).join("") : `<div style="font-size:11.5px;color:var(--text-muted);padding:4px;">Belum ada Sasaran menopang Indikator #${escapeHtml(b.kode)}.</div>`; return `<div class="cascade-sasaran-group ${hasFocus ? (isMatch ? "is-highlighted" : "is-dimmed") : ""}"><div style="font-size:10.5px;font-weight:700;color:var(--accent-primary);">Menopang IND #${escapeHtml(b.kode)} • ${escapeHtml(b.nama)}</div>${itemsHtml}</div>`; }), ...(unmappedSasaran.length ? [`<div class="cascade-sasaran-group" style="border-style:dashed;border-color:#d97706;"><div style="font-size:10.5px;font-weight:700;color:#b45309;">Perlu Pemetaan Indikator</div>${unmappedSasaran.map(renderSasaranCardHtml).join("")}</div>`] : [])].join("");
        const coverSrc = safeImageUrl(String(t.Image || "").trim() || `${kodeT}. Image.jpeg`);
        return `<div class="cascade-row"><div><div class="cascade-col-head"><span>1. Tujuan &amp; Indikator Tujuan</span><button type="button" class="btn-secondary-glass cascade-toggle-btn" data-kode="${escapeHtml(kodeT)}" style="padding:2px 8px;min-height:24px;font-size:10.5px;">${isCollapsed ? "▸ Buka" : "▾ Ringkas"}</button></div><article class="cascade-tujuan-card"><div style="display:flex;flex-direction:column;gap:7px;"><div class="card-head"><strong class="font-display" style="font-size:15px;"># Tujuan ${escapeHtml(kodeT)}</strong><span class="status-badge ${statusClass(stT)}">${stT}</span></div><div class="misi-ref-inline"><img src="${escapeHtml(coverSrc)}" alt="Tujuan ${escapeHtml(kodeT)}" loading="lazy" decoding="async" onerror="this.style.display='none';" /><div><strong>Ref Misi #${escapeHtml(mRef.kode_misi)}:</strong> ${escapeHtml(mRef.misi)}</div></div><div style="font-size:13px;font-weight:600;">${escapeHtml(t.Tujuan || "-")}</div></div><div class="kpi-grid"><div class="kpi-box"><div class="kpi-top"><span>Agregat ${activeTahun}</span><strong class="${toneByPct(aggT)}">${aggT !== null ? aggT + "%" : "N/A"}</strong></div><div class="bar-track"><div class="bar-fill" style="width:${Math.min(100, aggT ?? 0)}%;background:${barGradientByPct(aggT)};"></div></div></div><div class="kpi-box score-bar-trigger" data-kode="${escapeHtml(kodeT)}" data-level="Tujuan" style="cursor:pointer;" title="Arahkan kursor untuk ringkasan • Klik untuk modal detail AI"><div class="kpi-top"><span>Skor AI</span><strong class="${toneByPct(pctT)}">${pctT !== null ? pctT + "%" : "N/A"}</strong></div><div class="bar-track"><div class="bar-fill" style="width:${pctT ?? 0}%;background:${barGradientByPct(pctT)};"></div></div></div></div><div class="cascade-embedded-inds"><div class="cascade-embedded-label"><span>Indikator Tujuan</span><span>${bridges.length} Ind</span></div><div class="cascade-bridge-stack">${bridgeHtml}</div></div></article></div><div class="cascade-connector" aria-hidden="true" style="align-self:stretch;"><div class="cascade-connector-line"></div><span class="cascade-connector-arrow">›</span></div><div><div class="cascade-col-head"><span>2. Sasaran &amp; Indikator Sasaran</span><span>${linkedSasaranAll.length} Item</span></div><div class="cascade-sasaran-stack">${sasaranGroupsHtml}</div></div></div>`;
      }).join("");
      const frag = document.createDocumentFragment(), wrap = document.createElement("div"); wrap.style.display = "flex"; wrap.style.flexDirection = "column"; wrap.style.gap = "12px"; wrap.innerHTML = legendHtml + rowsHtml; frag.appendChild(wrap); cascadeBoardEl.replaceChildren(frag);
      document.getElementById("clearBridgeFocusBtn")?.addEventListener("click", () => { selectedCascadeBridgeKey = ""; renderCascadingBoard(); });
      cascadeBoardEl.querySelectorAll(".cascade-ind-node[data-bridge-key]").forEach(node => node.addEventListener("click", () => { const k = node.dataset.bridgeKey || ""; selectedCascadeBridgeKey = selectedCascadeBridgeKey === k ? "" : k; renderCascadingBoard(); }));
      cascadeBoardEl.querySelectorAll(".cascade-toggle-btn").forEach(btn => btn.addEventListener("click", () => { const k = btn.dataset.kode; cascadeCollapsedMap.set(k, !(cascadeCollapsedMap.get(k) === true)); renderCascadingBoard(); }));
      bindScoreTooltips(cascadeBoardEl, [...filteredTujuan, ...visibleSasaran]);
    }

    function render(force = false) {
      if (force) filteredCache = null;
      if (activeModule === "matriks_indikator") { renderIndikatorMatrix(); return; }
      const cascadeMode = isCascadeMode(), capaianMode = isCapaianMode(), sasaranMode = isSasaranLevel();
      mainPanelEl?.classList.toggle("is-cascade-mode", cascadeMode);
      mainPanelEl?.classList.toggle("is-capaian-mode", capaianMode);
      mainPanelEl?.classList.toggle("is-sasaran-mode", sasaranMode);
      cascadeExpandAllBtn.style.display = cascadeMode ? "" : "none";
      syncParentFilterOptions();
      document.getElementById("quotaText").textContent = quota.remaining ?? 500;

      if (capaianMode) {
        setCardBottomSheet(false);
        document.getElementById("stageHintText").textContent = "Matriks Capaian dikelompokkan menurut Level (klik header untuk expand/hide) • Sumber_Data dropdown / input baru";
        document.getElementById("activeLevelHint").textContent = `Mode: Capaian • ${activeTahun}`;
        renderCapaianBoard();
        return;
      }
      if (cascadeMode) {
        setCardBottomSheet(false);
        document.getElementById("stageHintText").textContent = "Cascading Full-Tree: Level 1 (Tujuan) → Level 2 (Sasaran) → Indikator → L5 Program → L6 Kegiatan → L7 Sub Kegiatan";
        document.getElementById("activeLevelHint").textContent = `Mode: Cascading L1–L7 • ${activeTahun}`;
        if (typeof window.renderCascadingFullTree === "function") window.renderCascadingFullTree(); else renderCascadingBoard();
        return;
      }
      const readOnly = isReadOnlyLevel(activeHierarchyLevel);
      document.getElementById("stageHintText").textContent = readOnly ? `Level ${activeHierarchyLevel} berstatus Read-Only` : (sasaranMode ? "Grid berderet proporsional" : "Geser kiri/kanan • Tarik bottom sheet bawah di HP");
      if (sasaranMode && rafId) { cancelAnimationFrame(rafId); rafId = 0; gestureActive = false; gestureLocked = null; setCardBottomSheet(false); }
      const list = getFilteredList(true);
      document.getElementById("totalCountText").textContent = list.length; document.getElementById("totalUnitLabel").textContent = activeHierarchyLevel;
      const scored = list.map(d => parseNum(d.skor_kesesuaian)).filter(n => n !== null);
      document.getElementById("avgScoreText").textContent = scored.length ? `${Math.round((scored.reduce((a, b) => a + b, 0) / scored.length) * 100)}%` : "-";
      document.getElementById("activeLevelHint").textContent = `Mode: ${activeHierarchyLevel}${readOnly ? " (Read-Only)" : ""} • ${activeTahun}`;
      if (force) renderedSig = "";
      rebuildCards(list); syncIndicators(list); wakeAnimation();
    }

    function applyCardTransforms() {
      if (isMobileView() || activeModule === "matriks_indikator" || isSasaranLevel() || isCascadeMode() || isCapaianMode()) return false;
      const list = getFilteredList(true); if (!list.length) return false;
      const goal = (gestureActive && gestureLocked === "x") ? dragBasePos : targetPos;
      currentPos += (goal - currentPos) * ((gestureActive && gestureLocked === "x") ? 0.34 : 0.16);
      const mobile = isMobileView(), spread = mobile ? 106 : 68, cards = stageCardsEl.querySelectorAll(".stage-card");
      for (let idx = 0; idx < cards.length; idx++) {
        const card = cards[idx], off = idx - currentPos, abs = Math.abs(off), isCenter = abs < 0.32;
        card.classList.toggle("is-center", isCenter);
        if (mobile) {
          if (abs > 0.65) { card.style.opacity = "0"; card.style.visibility = "hidden"; card.style.pointerEvents = "none"; continue; }
          card.style.visibility = "visible"; card.style.zIndex = isCenter ? "40" : "10"; card.style.opacity = isCenter ? "1" : "0.35"; card.style.pointerEvents = isCenter ? "auto" : "none";
          card.style.transform = `translate3d(${(off * spread).toFixed(1)}%, 0, 0)`;
        } else {
          if (abs > 1.15) { card.style.opacity = "0"; card.style.visibility = "hidden"; card.style.pointerEvents = "none"; continue; }
          card.style.visibility = "visible"; card.style.zIndex = String(Math.round(40 - abs * 12)); card.style.opacity = isCenter ? "1" : "0.62"; card.style.pointerEvents = abs < 0.85 ? "auto" : "none";
          card.style.transform = `translate3d(${(off * spread).toFixed(1)}%, ${(abs * 6).toFixed(1)}px, ${(-Math.min(100, abs * 80)).toFixed(0)}px) scale(${Math.max(0.84, 1 - abs * 0.15).toFixed(3)})`;
        }
      }
      return (gestureActive && gestureLocked === "x") || Math.abs(goal - currentPos) > 0.004;
    }
    function tickAnimation() { rafId = 0; if (!document.hidden && activeModule !== "matriks_indikator" && !isSasaranLevel() && !isCascadeMode() && !isCapaianMode() && applyCardTransforms()) rafId = requestAnimationFrame(tickAnimation); }
    function wakeAnimation() { if (!document.hidden && activeModule !== "matriks_indikator" && !isSasaranLevel() && !isCascadeMode() && !isCapaianMode()) { applyCardTransforms(); if (!rafId) rafId = requestAnimationFrame(tickAnimation); } }
    document.addEventListener("visibilitychange", () => { if (!document.hidden) wakeAnimation(); else if (rafId) { cancelAnimationFrame(rafId); rafId = 0; } });

    stageWrapEl.addEventListener("pointerdown", e => { if (isMobileView() || isSasaranLevel() || isCascadeMode() || isCapaianMode() || (e.pointerType === "mouse" && e.button !== 0) || e.target.closest("button, input, select, textarea, .score-bar-trigger, .ind-accordion")) return; gestureActive = true; gestureLocked = null; dragPointerId = e.pointerId; dragStartX = e.clientX; dragStartY = e.clientY; dragBasePos = currentPos; });
    stageWrapEl.addEventListener("pointermove", e => { if (isMobileView() || isSasaranLevel() || isCascadeMode() || isCapaianMode() || !gestureActive || e.pointerId !== dragPointerId) return; const dx = e.clientX - dragStartX, dy = e.clientY - dragStartY; if (!gestureLocked) { if (Math.hypot(dx, dy) < 10) return; gestureLocked = Math.abs(dx) > Math.abs(dy) * 1.25 ? "x" : "y"; if (gestureLocked === "x") { stageWrapEl.classList.add("is-dragging"); try { stageWrapEl.setPointerCapture(e.pointerId); } catch (_) {} } } if (gestureLocked === "x") { dragBasePos = Math.max(-0.25, Math.min(Math.max(0, getFilteredList(true).length - 1) + 0.25, Math.round(currentPos) - dx / 250)); wakeAnimation(); } });
    function finishDrag(e) { if (!gestureActive || (e && e.pointerId !== dragPointerId)) return; const wasHorizontal = gestureLocked === "x"; gestureActive = false; gestureLocked = null; dragPointerId = null; stageWrapEl.classList.remove("is-dragging"); if (!wasHorizontal) return; const maxIdx = Math.max(0, getFilteredList(true).length - 1), anchor = Math.round(currentPos), diff = dragBasePos - anchor; targetPos = Math.max(0, Math.min(maxIdx, anchor + (diff > 0.2 ? 1 : diff < -0.2 ? -1 : 0))); syncIndicators(getFilteredList(true)); wakeAnimation(); }
    stageWrapEl.addEventListener("pointerup", finishDrag); stageWrapEl.addEventListener("pointercancel", finishDrag);

    function setYearTransitionState(isOpen, fromYear = activeTahun, toYear = activeTahun, stepMsg = "") {
      clearTimeout(overlayHideTimer); topSyncBar.classList.toggle("active", isOpen); syncDot.classList.toggle("is-syncing", isOpen);
      mainPanelEl?.classList.toggle("stage-panel-dimmed", isOpen); matrixPanelEl?.classList.toggle("stage-panel-dimmed", isOpen); tahunSelectEl.disabled = isOpen; syncBtnEl.disabled = isOpen;
      if (isOpen) { yearFromBadge.textContent = String(fromYear); yearToBadge.textContent = String(toYear); yearRingLabel.textContent = String(toYear); if (stepMsg) yearStepText.textContent = stepMsg; yearOverlay.classList.add("open"); }
      else overlayHideTimer = setTimeout(() => yearOverlay.classList.remove("open"), 160);
    }
    async function parseApiJson(res) { const text = await res.text(), parsed = safeJsonParse(text, null); if (!parsed || typeof parsed !== "object") throw new Error(`Respons backend bukan JSON valid (HTTP ${res.status}).`); if (parsed.http_status && Number(parsed.http_status) >= 400 && !parsed.ok) throw new Error(parsed.message || `Error server (HTTP ${parsed.http_status}).`); return parsed; }
    async function fetchLevelPayload(level, tahun, signal) {
      const url = new URL(APPS_SCRIPT_WEB_APP_URL); url.searchParams.set("action", "get_dashboard"); url.searchParams.set("level", level); url.searchParams.set("tahun", String(tahun)); url.searchParams.set("_t", String(Date.now()));
      if (API_TOKEN) url.searchParams.set("token", API_TOKEN);
      const res = await fetch(url.toString(), { signal }); const data = await parseApiJson(res);
      if (!res.ok || !data.ok || !Array.isArray(data.items)) throw new Error(data.message || `Respons ${level} tidak valid.`); return data;
    }
    async function ensureCascadeData(signal) {
      const cT = loadCache("Tujuan", activeTahun), cS = loadCache("Sasaran", activeTahun), cM = loadCache("Misi", activeTahun);
      if (cM?.items?.length) normalizeMisiCatalog(cM.items); if (cT?.items?.length) { cascadeTujuanCache = cT.items; if (Array.isArray(cT.misi_list)) normalizeMisiCatalog(cT.misi_list); } if (cS?.items?.length) cascadeSasaranCache = cS.items;
      const dataT = await fetchLevelPayload("Tujuan", activeTahun, signal);
      cascadeTujuanCache = dataT.items || [];
      if (Array.isArray(dataT.misi_list) && dataT.misi_list.length) { normalizeMisiCatalog(dataT.misi_list); saveCache("Misi", activeTahun, { items: dataT.misi_list, quota: dataT.quota || quota }); }
      if (Array.isArray(dataT.tujuan_list) && dataT.tujuan_list.length) tujuanCatalog = dataT.tujuan_list;
      if (Array.isArray(dataT.sasaran_list)) { cascadeSasaranCache = dataT.sasaran_list; saveCache("Sasaran", activeTahun, { items: dataT.sasaran_list, quota: dataT.quota || quota }); }
      if (Array.isArray(dataT.indikator_list) && dataT.indikator_list.length) mergeIndikatorCatalog(dataT.indikator_list);
      if (dataT.quota) quota = dataT.quota;
      saveCache("Tujuan", activeTahun, dataT);
    }
    async function syncFromBackend(silent = false, options = {}) {
      const { fromYear = activeTahun, toYear = activeTahun, isYearSwitch = false } = options, statusEl = document.getElementById("syncStatusText"), reqSeq = ++activeSyncSeq;
      if (activeSyncController) { try { activeSyncController.abort(); } catch (_) {} }
      const controller = new AbortController(); activeSyncController = controller; const timeoutId = setTimeout(() => controller.abort(), 12000);
      statusEl.textContent = isYearSwitch ? `Memuat data ${toYear}...` : "Menyinkronkan...";
      if (isYearSwitch) setYearTransitionState(true, fromYear, toYear, `Mengambil Capaian ${toYear} & Master Indikator...`); else { topSyncBar.classList.add("active"); syncDot.classList.add("is-syncing"); }
      try {
        if (isCapaianMode()) {
          await ensureCascadeData(controller.signal);
          const capData = await fetchCapaianPayload(activeTahun, controller.signal);
          if (reqSeq !== activeSyncSeq) return;
          if (Array.isArray(capData.indikator_list) && capData.indikator_list.length) mergeIndikatorCatalog(capData.indikator_list);
          capaianRowsCache = capData.rows;
          if (capData.quota) quota = capData.quota;
          statusEl.textContent = `Terhubung • Capaian ${activeTahun}`;
          render(true);
          if (!silent) showToast(`Capaian tahun ${activeTahun} tersinkron.`);
          return;
        }
        if (isCascadeMode()) { await ensureCascadeData(controller.signal); if (reqSeq !== activeSyncSeq) return; tujuanData = cascadeTujuanCache.length ? cascadeTujuanCache : tujuanData; statusEl.textContent = `Terhubung • Cascading 3-Node ${activeTahun}`; render(true); if (!silent) showToast(`Cascading 3-node tahun ${activeTahun} tersinkron.`); return; }
        const readOnly = isReadOnlyLevel(activeHierarchyLevel), data = await fetchLevelPayload(activeHierarchyLevel, activeTahun, controller.signal); if (reqSeq !== activeSyncSeq) return;
        if (Array.isArray(data.misi_list) && data.misi_list.length) normalizeMisiCatalog(data.misi_list);
        if (Array.isArray(data.tujuan_list) && data.tujuan_list.length) tujuanCatalog = data.tujuan_list;
        if (Array.isArray(data.sasaran_list) && data.sasaran_list.length) { cascadeSasaranCache = data.sasaran_list; saveCache("Sasaran", activeTahun, { items: data.sasaran_list, quota: data.quota || quota }); }
        if (Array.isArray(data.indikator_list) && data.indikator_list.length) mergeIndikatorCatalog(data.indikator_list);
        tujuanData = data.items;
        if (String(activeHierarchyLevel).toLowerCase() === "tujuan") cascadeTujuanCache = data.items;
        if (String(activeHierarchyLevel).toLowerCase() === "sasaran") cascadeSasaranCache = data.items;
        if (data.quota) quota = data.quota; saveCache(activeHierarchyLevel, activeTahun, data);
        statusEl.textContent = readOnly ? `Read-Only • ${activeHierarchyLevel} ${activeTahun}` : `Terhubung • Tahun ${activeTahun}`;
        render(true); if (!silent) showToast(`Data ${activeHierarchyLevel} tahun ${activeTahun} tersinkron.`);
      } catch (err) {
        if (err?.name === "AbortError" && reqSeq !== activeSyncSeq) return;
        statusEl.textContent = isReadOnlyLevel(activeHierarchyLevel) && !tujuanData.length ? `Read-Only • ${activeHierarchyLevel}` : "Cache Lokal • Cek GAS";
        render(true); if (!silent) showToast("Sync gagal: " + err.message);
      } finally {
        clearTimeout(timeoutId);
        if (reqSeq === activeSyncSeq) { setYearTransitionState(false); topSyncBar.classList.remove("active"); syncDot.classList.remove("is-syncing"); }
      }
    }

    async function evaluateAI(kode, forceRefresh = false) {
      if (isReadOnlyLevel(activeHierarchyLevel)) { showToast(`Level ${activeHierarchyLevel} berstatus Read-Only.`); return; }
      const item = [...(tujuanData || []), ...cascadeTujuanCache, ...cascadeSasaranCache].find(d => getItemKode(d) === String(kode)); if (!item) return;
      const sasaranMode = String(activeHierarchyLevel).toLowerCase() === "sasaran";
      const modalOpenSame = detailAiBackdrop.classList.contains("open") && String(detailModalKode) === String(kode);
      item.Status_AI = "ANTRI";
      render(true);
      if (modalOpenSame) openDetailAiModal(kode);
      try {
        const indCodes = extractIndikatorCodes(sasaranMode ? getSasaranIndikatorCodes(item) : getTujuanIndikatorCodes(item));
        const parentTujuanObj = sasaranMode ? ((cascadeTujuanCache || []).find(t => normCode(t.Kode || t.Kode_Tujuan) === normCode(item.Kode_Tujuan ?? "")) || null) : null;
        const parentIndCodes = sasaranMode ? getSasaranLinkedTujuanIndikatorCodes(item, parentTujuanObj) : [];
        const indLookupEval = sasaranMode ? buildIndikatorLookup() : null;
        const parentIndDetail = parentIndCodes.map(c => { const m = indLookupEval.get(normCode(c)) || {}; return { kode_indikator: c, indikator: m.indikator || `Indikator #${c}`, polaritas: m.polaritas || "Maximize", satuan: m.satuan || "" }; });
        const payload = sasaranMode
          ? { action: "evaluate", level: "Sasaran", tahun: activeTahun, kode, kode_sasaran: kode, kode_misi: String(item.Kode_Misi || parentTujuanObj?.Kode_Misi || ""), misi: String(item.Misi_Narasi || getMisiRef(item.Kode_Misi || parentTujuanObj?.Kode_Misi || "").misi || ""), kode_tujuan: String(item.Kode_Tujuan ?? ""), tujuan_narasi: item.Tujuan_Narasi || "", kode_indikator_tujuan: parentIndCodes, indikator_tujuan_detail: parentIndDetail, sasaran: item.Sasaran || item.Tujuan || "", kode_indikator_sasaran: indCodes, indikator_detail: getNormalizedDetails(item, kode), sumber_data: getSumberData(item), force_refresh: Boolean(forceRefresh || item._forceRefreshNext) }
          : { action: "evaluate", level: activeHierarchyLevel, tahun: activeTahun, kode, kode_misi: item.Kode_Misi, misi: getMisiRef(item.Kode_Misi).misi, tujuan: item.Tujuan, kode_indikator: indCodes, indikator_detail: getNormalizedDetails(item, kode), sumber_data: getSumberData(item), force_refresh: Boolean(forceRefresh || item._forceRefreshNext) };
        const res = await fetch(APPS_SCRIPT_WEB_APP_URL, { method: "POST", redirect: "follow", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(withAuthBody(payload)) });
        const data = await parseApiJson(res);
        if (res.ok && data.ok) {
          item.skor_kesesuaian = parseNum(data.skor_kesesuaian); item.alasan_AI = data.alasan_AI ?? item.alasan_AI; item.Status_AI = normalizeStatus(data.Status_AI || "SELESAI"); item.Tgl_Analisis = data.Tgl_Analisis || new Date().toLocaleDateString("id-ID");
          if (data.quota) quota = data.quota;
          item.saran_narasi_sasaran = data.saran_narasi_sasaran || data.saran_narasi || "";
          item._forceRefreshNext = false; item.saran_indikator_sasaran = Array.isArray(data.saran_indikator_sasaran) ? data.saran_indikator_sasaran : (data.saran_indikator || []);
          saveCache(activeHierarchyLevel, activeTahun, { items: tujuanData, quota }); showToast(`Evaluasi #${kode} selesai.`);
        } else { item.Status_AI = "GAGAL"; showToast(data.message || "Evaluasi gagal."); }
      } catch (err) { item.Status_AI = "GAGAL"; showToast("Evaluasi gagal: " + err.message); }
      render(true);
      if (detailAiBackdrop.classList.contains("open") && String(detailModalKode) === String(kode)) openDetailAiModal(kode);
    }

    const detailAiBackdrop = document.getElementById("detailAiBackdrop"), sasaranAiSection = document.getElementById("detailSasaranAiSection"), applySuggestionBtn = document.getElementById("applySuggestionToEditBtn"), detailUnlockEvalBtn = document.getElementById("detailUnlockEvalBtn");
    function openDetailAiModal(kode, forceLevel = "") {
      setCardBottomSheet(false);
      const effectiveLevel = String(forceLevel || activeHierarchyLevel || "Tujuan").trim();
      const sasaranMode = effectiveLevel.toLowerCase() === "sasaran";
      const pool = sasaranMode ? [...cascadeSasaranCache, ...(tujuanData || [])] : [...cascadeTujuanCache, ...(tujuanData || [])];
      const item = pool.find(d => getItemKode(d) === String(kode)) || [...(tujuanData || []), ...cascadeTujuanCache, ...cascadeSasaranCache].find(d => getItemKode(d) === String(kode));
      if (!item) return;
      detailModalKode = String(kode);
      const st = isReadOnlyLevel(effectiveLevel) ? "READ-ONLY" : normalizeStatus(item.Status_AI), s = parseNum(item.skor_kesesuaian), pct = s !== null ? Math.max(0, Math.min(100, Math.round(s * 100))) : null;
      const sumber = getSumberData(item) || "-", details = getNormalizedDetails(item, kode), agg = item.agregat_capaian !== undefined ? parseNum(item.agregat_capaian) : computeAgregatFromDetails(details);
      document.getElementById("detailAiTitle").textContent = `Detail Hasil AI — ${effectiveLevel} #${kode}`;
      document.getElementById("detailAiStatus").innerHTML = `<span class="status-badge ${statusClass(st)}">${st}</span>`;
      document.getElementById("detailAiScoreDate").innerHTML = `<strong class="${toneByPct(pct)}">${pct !== null ? pct + "%" : "N/A"}</strong> • ${escapeHtml(item.Tgl_Analisis ?? "-")}`;
      document.getElementById("detailAiKodeLevel").textContent = `${effectiveLevel} • Kode ${kode} • Sumber Data : ${sumber}`;
      document.getElementById("detailAiAlasanText").textContent = item.alasan_AI ?? "Belum ada alasan evaluasi AI.";
      document.getElementById("detailAiAgregat").innerHTML = `<strong class="${toneByPct(agg)}">${agg !== null ? agg + "%" : "N/A"}</strong>`;
      sasaranAiSection.style.display = "none"; applySuggestionBtn.style.display = "none";
      if (sasaranMode) {
        const siblings = getSiblingSasaran(item), saranNarasi = String(item.saran_narasi_sasaran || item.saran_narasi || "").trim(), saranInd = Array.isArray(item.saran_indikator_sasaran) ? item.saran_indikator_sasaran : (item.saran_indikator || []);
        document.getElementById("detailAiSubtitle").textContent = `Tahun ${activeTahun} • ${resolveIndNames(getSasaranIndikatorCodes(item), getSasaranRawNarrative(item))}`;
        const parentTujuanModal = (cascadeTujuanCache || []).find(t => normCode(t.Kode || t.Kode_Tujuan) === normCode(item.Kode_Tujuan ?? "")) || null;
        const parentIndCodesModal = getSasaranLinkedTujuanIndikatorCodes(item, parentTujuanModal);
        const parentIndLookupModal = buildIndikatorLookup();
        const parentIndModalHtml = parentIndCodesModal.length
          ? parentIndCodesModal.map(c => { const nm = (parentIndLookupModal.get(normCode(c)) || {}).indikator || `Indikator #${c}`; return `<span class="sasaran-parent-ind-chip" title="${escapeHtml(nm)}">↳ IND #${escapeHtml(c)}</span><span style="color:var(--text-secondary);">${escapeHtml(nm)}</span>`; }).join("")
          : `<span class="sasaran-parent-ind-chip is-unmapped">↳ Belum dipetakan ke Indikator Tujuan</span>`;
        const _modalKm = String(item.Kode_Misi || parentTujuanModal?.Kode_Misi || "").trim();
        const _modalMisiText = String(item.Misi_Narasi || getMisiRef(_modalKm).misi || "").trim();
        document.getElementById("detailAiParentLabel").textContent = "MISI, TUJUAN INDUK & INDIKATOR TUJUAN";
        document.getElementById("detailAiMisi").innerHTML = `${_modalKm ? `<div class="misi-inline-strip" style="margin-bottom:6px;" title="Misi #${escapeHtml(_modalKm)}: ${escapeHtml(_modalMisiText)}"><span class="misi-inline-badge">Misi #${escapeHtml(_modalKm)}</span><span class="misi-inline-text">${escapeHtml(_modalMisiText)}</span></div>` : ""}<div><strong>Tujuan #${escapeHtml(String(item.Kode_Tujuan ?? "-"))}:</strong> ${escapeHtml(item.Tujuan_Narasi || "-")}</div><div class="sasaran-parent-ind-row"><span style="font-size:10px;font-weight:700;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.03em;">Indikator Tujuan:</span>${parentIndModalHtml}</div>`;
        document.getElementById("detailAiMainLabel").textContent = "NARASI SASARAN"; document.getElementById("detailAiTujuan").textContent = item.Sasaran || item.Tujuan || "-";
        sasaranAiSection.style.display = "flex";
        document.getElementById("detailAiDistribusi").parentElement.style.display = "";
        document.getElementById("detailAiSaranNarasi").previousElementSibling.textContent = "SARAN PERUBAHAN NARASI SASARAN";
        document.getElementById("detailAiSaranIndikator").previousElementSibling.textContent = "SARAN PERUBAHAN INDIKATOR SASARAN";
        document.getElementById("detailAiDistribusi").innerHTML = siblings.length ? siblings.map(s => `<div class="suggestion-item"><span><strong>Sasaran #${escapeHtml(getItemKode(s))}</strong>: ${escapeHtml(s.Sasaran || s.Tujuan || "-")}</span><span class="status-badge ${statusClass(normalizeStatus(s.Status_AI))}">${Math.round((parseNum(s.skor_kesesuaian) || 0) * 100)}%</span></div>`).join("") : `<div style="color:var(--text-muted);">Tidak ada sasaran saudara pada tujuan ini.</div>`;
        document.getElementById("detailAiSaranNarasi").textContent = saranNarasi || "Belum ada saran perubahan narasi sasaran.";
        document.getElementById("detailAiSaranIndikator").innerHTML = saranInd.length ? saranInd.map(sg => `<div class="suggestion-item"><div><strong>${escapeHtml(sg.indikator || sg.nama || "-")}</strong><div style="font-size:11px;color:var(--text-muted);">${escapeHtml(sg.alasan || "")}</div></div><span class="badge-glass">${escapeHtml(sg.satuan || "-")}</span></div>`).join("") : `<div style="color:var(--text-muted);">Belum ada saran indikator tambahan.</div>`;
        if (saranNarasi || saranInd.length) applySuggestionBtn.style.display = "inline-flex";
      } else {
        const mRef = getMisiRef(item.Kode_Misi);
        const saranNarasiT = String(item.saran_narasi_sasaran || item.Saran_Narasi || "").trim();
        const saranIndT = Array.isArray(item.saran_indikator_sasaran) ? item.saran_indikator_sasaran : (Array.isArray(item.Saran_Indikator) ? item.Saran_Indikator : safeJsonParse(item.Saran_Indikator || "[]", []));
        document.getElementById("detailAiSubtitle").textContent = `Tahun ${activeTahun} • ${resolveIndNames(getTujuanIndikatorCodes(item), item.Indikator)}`;
        document.getElementById("detailAiParentLabel").textContent = "REFERENSI TABEL MISI"; document.getElementById("detailAiMisi").textContent = `Misi #${mRef.kode_misi}: ${mRef.misi}`;
        document.getElementById("detailAiMainLabel").textContent = `NARASI ${activeHierarchyLevel.toUpperCase()}`; document.getElementById("detailAiTujuan").textContent = item.Tujuan || "-";
        if (saranNarasiT || (Array.isArray(saranIndT) && saranIndT.length) || (pct !== null && pct < 80)) {
          sasaranAiSection.style.display = "flex";
          document.getElementById("detailAiDistribusi").parentElement.style.display = "none";
          document.getElementById("detailAiSaranNarasi").previousElementSibling.textContent = "SARAN PERUBAHAN RUMUSAN TUJUAN";
          document.getElementById("detailAiSaranIndikator").previousElementSibling.textContent = "SARAN PERUBAHAN INDIKATOR TUJUAN";
          document.getElementById("detailAiSaranNarasi").textContent = saranNarasiT || "Skor belum hijau (< 80%). Jalankan Evaluasi AI ulang untuk mendapatkan saran revisi rumusan Tujuan.";
          document.getElementById("detailAiSaranIndikator").innerHTML = (Array.isArray(saranIndT) && saranIndT.length) ? saranIndT.map(sg => `<div class="suggestion-item"><div><strong>${escapeHtml(sg.indikator || sg.nama || "-")}</strong><div style="font-size:11px;color:var(--text-muted);">${escapeHtml(sg.alasan || "")}</div></div><span class="badge-glass">${escapeHtml(sg.satuan || "-")}</span></div>`).join("") : `<div style="color:var(--text-muted);">Belum ada saran indikator tambahan.</div>`;
          if (saranNarasiT || (Array.isArray(saranIndT) && saranIndT.length)) applySuggestionBtn.style.display = "inline-flex";
        }
      }
      document.getElementById("detailAiIndikator").innerHTML = details.length ? details.map(d => `<div class="ind-detail-row"><div><strong>${escapeHtml(d.indikator)}</strong><div style="font-size:10px;color:var(--text-muted);">${escapeHtml(d.polaritas || "Maximize")} • ${escapeHtml(d.satuan || "-")}</div></div><div>Target: ${fmtNum(d.target)}</div><div>Realisasi: ${fmtNum(d.realisasi)}</div><div class="${toneByPct(d.capaian_pct)}">Capaian: <strong>${d.capaian_pct !== null ? d.capaian_pct + "%" : "-"}</strong></div></div>`).join("") : "Belum ada rincian indikator.";
      if (detailUnlockEvalBtn) {
        const readOnly = isReadOnlyLevel(activeHierarchyLevel);
        const canUnlock = !readOnly && st === "SELESAI";
        detailUnlockEvalBtn.style.display = canUnlock ? "inline-flex" : "none";
      }
      detailAiBackdrop.classList.add("open");
    }
    function closeDetailAiModal() { detailAiBackdrop.classList.remove("open"); }
    document.getElementById("closeDetailAiBtn").addEventListener("click", closeDetailAiModal); document.getElementById("closeDetailAiFooterBtn").addEventListener("click", closeDetailAiModal); detailAiBackdrop.addEventListener("click", e => { if (e.target === detailAiBackdrop) closeDetailAiModal(); });
    applySuggestionBtn.addEventListener("click", () => { const kode = detailModalKode; closeDetailAiModal(); if (kode) openEditModal(kode, { applyAiSuggestion: true }); });
    detailUnlockEvalBtn?.addEventListener("click", () => {
      if (!detailModalKode || isReadOnlyLevel(activeHierarchyLevel)) return;
      const item = [...(tujuanData || []), ...cascadeTujuanCache, ...cascadeSasaranCache].find(d => getItemKode(d) === String(detailModalKode));
      if (!item) return;
      item.Status_AI = "SIAP";
      item._forceRefreshNext = true;
      saveCache(activeHierarchyLevel, activeTahun, { items: tujuanData, quota });
      render(true);
      closeDetailAiModal();
      showToast(`Tombol Evaluasi AI pada kartu #${detailModalKode} diaktifkan kembali.`);
    });

    const editBackdrop = document.getElementById("editTujuanBackdrop"), editTujuanFields = document.getElementById("editTujuanFields"), editSasaranFields = document.getElementById("editSasaranFields");
    function populateMisiSelect(selVal) { const sel = document.getElementById("editKodeMisiSelect"); sel.innerHTML = misiCatalog.map(m => `<option value="${escapeHtml(m.kode_misi)}">Misi #${escapeHtml(m.kode_misi)} — ${escapeHtml(m.misi)}</option>`).join(""); sel.value = String(selVal ?? misiCatalog[0]?.kode_misi ?? "1"); }
    function populateTujuanSelect(selVal) { const sel = document.getElementById("editKodeTujuanSelect"), pool = tujuanCatalog.length ? tujuanCatalog : (cascadeTujuanCache || []).map(t => ({ kode_tujuan: String(t.Kode || ""), tujuan: String(t.Tujuan || "") })); sel.innerHTML = `<option value="">-- Pilih Kode Tujuan --</option>` + pool.map(t => `<option value="${escapeHtml(t.kode_tujuan)}">Tujuan #${escapeHtml(t.kode_tujuan)} — ${escapeHtml(t.tujuan)}</option>`).join(""); sel.value = String(selVal ?? ""); }
    function openEditModal(kode, opts = {}) {
      if (isReadOnlyLevel(activeHierarchyLevel)) { showToast(`Level ${activeHierarchyLevel} berstatus Read-Only.`); return; }
      setCardBottomSheet(false);
      const item = tujuanData.find(d => getItemKode(d) === String(kode)); if (!item) return;
      const sasaranMode = String(activeHierarchyLevel).toLowerCase() === "sasaran", st = normalizeStatus(item.Status_AI);
      document.getElementById("editTargetKode").value = String(kode); document.getElementById("editStatusPill").textContent = `Status_AI: ${st}`;
      document.getElementById("editTujuanTitle").textContent = sasaranMode ? `Edit Data Sasaran #${kode}` : `Edit Data ${activeHierarchyLevel} #${kode}`;
      editCapaianDraft = new Map();
      getNormalizedDetails(item, kode).forEach(d => { if (d.kode_indikator && d.kode_indikator !== "-") editCapaianDraft.set(normCode(d.kode_indikator), { kode_indikator: d.kode_indikator, indikator: d.indikator, polaritas: d.polaritas || "Maximize", satuan: d.satuan || "", target: d.target !== null ? String(d.target) : "", realisasi: d.realisasi !== null ? String(d.realisasi) : "", capaian_pct: d.capaian_pct !== null ? String(d.capaian_pct) : "", manualPct: false }); });
      if (sasaranMode) {
        editTujuanFields.style.display = "none"; editSasaranFields.style.display = "flex"; populateTujuanSelect(item.Kode_Tujuan ?? "");
        const saranNarasi = String(item.saran_narasi_sasaran || item.saran_narasi || "").trim();
        document.getElementById("editSasaranText").value = opts.applyAiSuggestion && saranNarasi ? saranNarasi : (item.Sasaran || item.Tujuan || "");
        editSumberSasaranInput.value = getSumberData(item); selectedIndikatorCodes = getSasaranIndikatorCodes(item);
        if (opts.applyAiSuggestion && Array.isArray(item.saran_indikator_sasaran)) item.saran_indikator_sasaran.forEach(sg => { const nm = String(sg.indikator || sg.nama || "").trim(); if (!nm) return; const found = indikatorCatalog.find(x => String(x.indikator).toLowerCase() === nm.toLowerCase()); if (found && !selectedIndikatorCodes.some(c => normCode(c) === normCode(found.kode_indikator))) selectedIndikatorCodes.push(String(found.kode_indikator)); });
        renderMsChips(); editSasaranIndBody.classList.add("open"); editSasaranIndToggleBtn.setAttribute("aria-expanded", "true");
      } else {
        editSasaranFields.style.display = "none"; editTujuanFields.style.display = "flex"; editTujuanFields.style.flexDirection = "column"; populateMisiSelect(item.Kode_Misi);
        const saranNarasiT = String(item.saran_narasi_sasaran || item.Saran_Narasi || "").trim();
        document.getElementById("editTujuanText").value = opts.applyAiSuggestion && saranNarasiT ? saranNarasiT : (item.Tujuan || ""); editSumberDataInput.value = getSumberData(item); selectedIndikatorCodes = getTujuanIndikatorCodes(item);
        renderMsChips(); editIndBody.classList.add("open"); editIndToggleBtn.setAttribute("aria-expanded", "true");
      }
      editBackdrop.classList.add("open");
    }
    function closeEditModal() { closeMsMenu(); closeFloatingCombo(); editBackdrop.classList.remove("open"); }
    document.getElementById("closeEditTujuanBtn").addEventListener("click", closeEditModal); document.getElementById("cancelEditTujuanBtn").addEventListener("click", closeEditModal); editBackdrop.addEventListener("click", e => { if (e.target === editBackdrop) closeEditModal(); });

    document.getElementById("editTujuanForm").addEventListener("submit", async e => {
      e.preventDefault();
      if (isReadOnlyLevel(activeHierarchyLevel)) { showToast(`Level ${activeHierarchyLevel} berstatus Read-Only.`); return; }
      const kode = document.getElementById("editTargetKode").value, item = tujuanData.find(d => getItemKode(d) === String(kode)); if (!item) return;
      const sasaranMode = String(activeHierarchyLevel).toLowerCase() === "sasaran", lookup = buildIndikatorLookup();
      const capaianItems = selectedIndikatorCodes.map(code => {
        const key = normCode(code), master = lookup.get(key) || {}, draft = editCapaianDraft.get(key) || {}, pol = master.polaritas || draft.polaritas || "Maximize", sat = master.satuan || draft.satuan || "";
        const tNum = parseNum(draft.target), rNum = parseNum(draft.realisasi), pct = draft.manualPct ? parseNum(draft.capaian_pct) : computeCapaianByPolaritas(tNum, rNum, pol, draft.capaian_pct);
        return { tahun: activeTahun, level: sasaranMode ? "Sasaran" : "Tujuan", kode_owner: kode, kode_indikator: code, indikator: master.indikator || draft.indikator || `Indikator #${code}`, polaritas: pol, satuan: sat, target: tNum, realisasi: rNum, capaian_pct: pct };
      });
      const agg = computeAgregatFromDetails(capaianItems);
      if (sasaranMode) {
        const kodeTujuan = document.getElementById("editKodeTujuanSelect").value.trim(), narasi = document.getElementById("editSasaranText").value.trim(), sumber = editSumberSasaranInput.value.trim();
        item.Kode_Tujuan = kodeTujuan; item.Sasaran = narasi; item.Tujuan = narasi; item.Sumber_Data = sumber; item.kode_indikator_sasaran = selectedIndikatorCodes.slice(); item.Kode_Indikator_Sasaran = selectedIndikatorCodes.join(", "); item.indikator_detail = capaianItems; item.agregat_capaian = agg; item.Status_AI = "SIAP";
        saveCache(activeHierarchyLevel, activeTahun, { items: tujuanData, quota }); closeEditModal(); render(true); showToast(`Sasaran #${kode} disimpan ke cache & sinkron...`);
        try { const res = await fetch(APPS_SCRIPT_WEB_APP_URL, { method: "POST", redirect: "follow", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(withAuthBody({ action: "update_sasaran", tahun: activeTahun, originalKode: kode, item: { Kode_Sasaran: kode, Kode_Tujuan: kodeTujuan, Sasaran: narasi, kode_indikator_sasaran: selectedIndikatorCodes, Kode_Indikator_Sasaran: selectedIndikatorCodes.join(", "), Sumber_Data: sumber }, capaian_items: capaianItems })) }); const data = await parseApiJson(res); if (res.ok && data.ok) { showToast(`Sasaran #${kode} tersimpan ke Sheet.`); syncFromBackend(true); } else showToast("Cache OK, gagal sync: " + (data.message || "")); } catch (err) { showToast("Cache OK, gagal sync: " + err.message); }
        return;
      }
      const kodeMisi = document.getElementById("editKodeMisiSelect").value, tujuan = document.getElementById("editTujuanText").value.trim(), sumber = editSumberDataInput.value.trim();
      item.Kode_Misi = kodeMisi; item.Tujuan = tujuan; item.Sumber_Data = sumber; item.kode_indikator = selectedIndikatorCodes.slice(); item.Indikator = selectedIndikatorCodes.join(", "); item.indikator_detail = capaianItems; item.agregat_capaian = agg; item.Status_AI = "SIAP";
      saveCache(activeHierarchyLevel, activeTahun, { items: tujuanData, quota }); closeEditModal(); render(true); showToast(`Tujuan #${kode} disimpan ke cache & sinkron...`);
      try { const res = await fetch(APPS_SCRIPT_WEB_APP_URL, { method: "POST", redirect: "follow", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(withAuthBody({ action: "update_tujuan", tahun: activeTahun, originalKode: kode, item: { Kode: kode, Kode_Misi: kodeMisi, Tujuan: tujuan, kode_indikator: selectedIndikatorCodes, Sumber_Data: sumber }, capaian_items: capaianItems })) }); const data = await parseApiJson(res); if (res.ok && data.ok) { showToast(`Tujuan #${kode} tersimpan ke Sheet.`); syncFromBackend(true); } else showToast("Cache OK, gagal sync: " + (data.message || "")); } catch (err) { showToast("Cache OK, gagal sync: " + err.message); }
    });

    function syncTabSwitcherUI() {
      const cascadeMode = isCascadeMode(), capaianMode = isCapaianMode(), lvlLower = String(activeHierarchyLevel || "").toLowerCase();
      document.getElementById("tabBtnTujuan")?.classList.toggle("is-active", !cascadeMode && !capaianMode && lvlLower === "tujuan");
      document.getElementById("tabBtnSasaran")?.classList.toggle("is-active", !cascadeMode && !capaianMode && lvlLower === "sasaran");
      document.getElementById("tabBtnCapaian")?.classList.toggle("is-active", capaianMode);
      document.getElementById("tabBtnCascading")?.classList.toggle("is-active", cascadeMode);
      document.getElementById("activeStageLevelText").textContent = capaianMode ? "Tab Capaian" : (cascadeMode ? "Tab Cascading 3-Node" : `Tab ${activeHierarchyLevel}`);
      document.getElementById("panelHeadingTitle").innerHTML = capaianMode ? `Matriks <span class="text-gradient">Capaian</span>` : (cascadeMode ? `Cascading <span class="text-gradient">3-Node</span>` : `Evaluasi <span class="text-gradient">${escapeHtml(activeHierarchyLevel)}</span>`);
    }
    function setViewMode(mode, sync = false) {
      activeViewMode = mode === "cascading" ? "cascading" : (mode === "capaian" ? "capaian" : "carousel");
      setCardBottomSheet(false);
      syncTabSwitcherUI();
      if (activeViewMode === "cascading") {
        render(true);
        if (sync) syncFromBackend(true);
        return;
      }
      if (activeViewMode === "capaian") {
        const cachedCap = loadCache("Tujuan", activeTahun);
        if (cachedCap?.items?.length && !cascadeTujuanCache.length) cascadeTujuanCache = cachedCap.items;
        render(true);
        if (sync) syncFromBackend(true);
        return;
      }
      setHierarchyLevel(activeHierarchyLevel, sync);
    }
    function setHierarchyLevel(level, sync = true) {
      activeHierarchyLevel = String(level || "Tujuan"); activeViewMode = "carousel"; setCardBottomSheet(false);
      document.getElementById("hierarchyLabel").textContent = activeHierarchyLevel;
      document.querySelectorAll("#hierarchyMenu .dd-item").forEach(btn => btn.classList.toggle("is-selected", btn.dataset.value === activeHierarchyLevel));
      syncTabSwitcherUI();
      const cached = loadCache(activeHierarchyLevel, activeTahun);
      if (cached?.items?.length) { tujuanData = cached.items; if (Array.isArray(cached.misi_list) && cached.misi_list.length) normalizeMisiCatalog(cached.misi_list); if (Array.isArray(cached.tujuan_list) && cached.tujuan_list.length) tujuanCatalog = cached.tujuan_list; if (Array.isArray(cached.indikator_list) && cached.indikator_list.length) mergeIndikatorCatalog(cached.indikator_list); if (cached.quota) quota = cached.quota; }
      else tujuanData = isReadOnlyLevel(activeHierarchyLevel) ? [] : tujuanData;
      currentPos = 0; targetPos = 0; dragBasePos = 0; renderedSig = ""; if (stageCardsEl) stageCardsEl.scrollLeft = 0; render(true);
      if (sync) syncFromBackend(true);
    }

    document.querySelectorAll("[data-tab-level]").forEach(btn => btn.addEventListener("click", () => { if (activeModule !== "evaluasi") setActiveModule("evaluasi", false); setHierarchyLevel(btn.dataset.tabLevel, true); }));
    document.querySelectorAll("[data-view-mode]").forEach(btn => btn.addEventListener("click", () => { if (activeModule !== "evaluasi") setActiveModule("evaluasi", false); setViewMode(btn.dataset.viewMode, true); }));

    const moduleDdBtn = document.getElementById("moduleDdBtn"), moduleMenu = document.getElementById("moduleMenu"), hierarchyDdBtn = document.getElementById("hierarchyDdBtn"), hierarchyMenu = document.getElementById("hierarchyMenu");
    moduleDdBtn.addEventListener("click", e => { e.stopPropagation(); hierarchyMenu.classList.remove("open"); moduleMenu.classList.toggle("open"); });
    hierarchyDdBtn.addEventListener("click", e => { e.stopPropagation(); moduleMenu.classList.remove("open"); hierarchyMenu.classList.toggle("open"); });
    moduleMenu.querySelectorAll(".dd-item").forEach(btn => btn.addEventListener("click", () => { moduleMenu.classList.remove("open"); setActiveModule(btn.dataset.module, true); }));
    hierarchyMenu.querySelectorAll(".dd-item").forEach(btn => btn.addEventListener("click", () => { hierarchyMenu.classList.remove("open"); if (activeModule !== "evaluasi") setActiveModule("evaluasi", false); setHierarchyLevel(btn.dataset.value, true); }));

    filterToggleBtnEl?.addEventListener("click", () => { const open = localHeaderBarEl.classList.toggle("filters-open"); filterToggleBtnEl.setAttribute("aria-expanded", String(open)); });
    document.addEventListener("click", e => { if (!e.target.closest("#moduleDropdownWrap")) moduleMenu.classList.remove("open"); if (!e.target.closest("#hierarchyDropdownWrap")) hierarchyMenu.classList.remove("open"); if (!e.target.closest("#indikatorMsWrap") && !e.target.closest("#indikatorSasaranMsWrap") && !e.target.closest("#indikatorMsMenu")) closeMsMenu(); if (!e.target.closest("#sumberComboWrap") && !e.target.closest("#sumberSasaranComboWrap") && !e.target.closest(".cap-sumber-combo") && !e.target.closest("#floatingComboMenu")) closeFloatingCombo(); if (!e.target.closest(".score-bar-trigger") && !e.target.closest("#aiTooltip")) tooltip.classList.remove("show"); });

    cascadeExpandAllBtn.addEventListener("click", () => { const tPool = cascadeTujuanCache.length ? cascadeTujuanCache : tujuanData, anyOpen = tPool.some(t => cascadeCollapsedMap.get(String(t.Kode || "").trim()) !== true); tPool.forEach(t => cascadeCollapsedMap.set(String(t.Kode || "").trim(), anyOpen)); cascadeExpandAllBtn.textContent = anyOpen ? "Buka Semua" : "Ringkas Semua"; renderCascadingBoard(); });
    document.getElementById("prevCardBtn").addEventListener("click", () => goToIndex(Math.round(targetPos) - 1, getFilteredList(true).length));
    document.getElementById("nextCardBtn").addEventListener("click", () => goToIndex(Math.round(targetPos) + 1, getFilteredList(true).length));
    document.getElementById("searchInput").addEventListener("input", debounce(() => { currentPos = 0; targetPos = 0; dragBasePos = 0; render(true); }, 200));
    document.getElementById("misiFilter").addEventListener("change", () => { currentPos = 0; targetPos = 0; dragBasePos = 0; render(true); });
    document.getElementById("statusFilter").addEventListener("change", () => { currentPos = 0; targetPos = 0; dragBasePos = 0; render(true); });
    document.getElementById("clearFiltersBtn").addEventListener("click", () => { document.getElementById("searchInput").value = ""; document.getElementById("misiFilter").value = "ALL"; document.getElementById("statusFilter").value = "ALL"; selectedCascadeBridgeKey = ""; currentPos = 0; targetPos = 0; dragBasePos = 0; render(true); });
    tahunSelectEl.addEventListener("change", () => { const prevYear = activeTahun, nextYear = Number(tahunSelectEl.value) || 2026; if (nextYear === prevYear) return; activeTahun = nextYear; capaianDirtyMap.clear(); currentPos = 0; targetPos = 0; dragBasePos = 0; const cached = loadCache(activeHierarchyLevel, activeTahun); if (cached?.items?.length) { tujuanData = cached.items; if (Array.isArray(cached.indikator_list) && cached.indikator_list.length) mergeIndikatorCatalog(cached.indikator_list); if (cached.quota) quota = cached.quota; } render(true); if (activeModule === "dashboard" && typeof initExecDashboard === "function") { notifyDashFilterChange_(`Tahun anggaran: ${nextYear}`); initExecDashboard(true); } syncFromBackend(true, { fromYear: prevYear, toYear: nextYear, isYearSwitch: true }); });
    syncBtnEl.addEventListener("click", () => syncFromBackend(false));
    document.getElementById("fullscreenBtn").addEventListener("click", () => { if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {}); else document.exitFullscreen?.().catch(() => {}); });
    function applyTheme(theme) { const t = theme === "dark" ? "dark" : "light"; htmlEl.setAttribute("data-theme", t); document.getElementById("btnThemeToggle").textContent = t === "dark" ? "☀" : "☾"; try { localStorage.setItem("dask_theme", t); } catch (_) {} }
    document.getElementById("btnThemeToggle").addEventListener("click", () => applyTheme(htmlEl.getAttribute("data-theme") === "dark" ? "light" : "dark"));
    document.addEventListener("keydown", e => {
      if (e.key === "Escape") {
        if (confirmBackdrop.classList.contains("open")) { closeConfirmModal(false); return; }
        if (msMenu.classList.contains("open")) { closeMsMenu(); return; }
        if (floatingComboMenu.classList.contains("open")) { closeFloatingCombo(); return; }
        if (detailAiBackdrop.classList.contains("open")) { closeDetailAiModal(); return; }
        if (editBackdrop.classList.contains("open")) { closeEditModal(); return; }
        moduleMenu.classList.remove("open"); hierarchyMenu.classList.remove("open"); tooltip.classList.remove("show"); setCardBottomSheet(false);
        return;
      }
      if (e.target.closest("input, textarea, select") || confirmBackdrop.classList.contains("open") || detailAiBackdrop.classList.contains("open") || editBackdrop.classList.contains("open")) return;
      if (activeModule === "evaluasi" && !isSasaranLevel() && !isCascadeMode() && !isCapaianMode()) {
        if (e.key === "ArrowLeft") goToIndex(Math.round(targetPos) - 1, getFilteredList(true).length);
        else if (e.key === "ArrowRight") goToIndex(Math.round(targetPos) + 1, getFilteredList(true).length);
      }
    });

    const matrixAddDrawer = document.getElementById("matrixAddDrawer");
    document.getElementById("matrixAddToggleBtn").addEventListener("click", () => { matrixAddDrawer.classList.toggle("open"); document.getElementById("newIndNama")?.focus(); });
    document.getElementById("cancelNewIndBtn").addEventListener("click", () => matrixAddDrawer.classList.remove("open"));
    document.getElementById("matrixSearchInput").addEventListener("input", debounce(renderIndikatorMatrix, 200));
    document.getElementById("matrixLevelFilter").addEventListener("change", renderIndikatorMatrix);
    document.getElementById("saveNewIndBtn").addEventListener("click", async () => { const kode = document.getElementById("newIndKode").value.trim(), nama = document.getElementById("newIndNama").value.trim(), level = document.getElementById("newIndLevel").value, polaritas = document.getElementById("newIndPolaritas").value, satuan = document.getElementById("newIndSatuan").value.trim(); if (!nama) { showToast("Nama indikator wajib diisi."); return; } try { const res = await postIndikatorAction({ action: "create_indikator", item: { kode_indikator: kode, indikator: nama, level, polaritas, satuan } }); const created = res.data || { kode_indikator: kode || String(indikatorCatalog.length + 1), indikator: nama, level, polaritas, satuan }; mergeIndikatorCatalog([created]); document.getElementById("newIndKode").value = ""; document.getElementById("newIndNama").value = ""; document.getElementById("newIndSatuan").value = ""; matrixAddDrawer.classList.remove("open"); renderIndikatorMatrix(); showToast(`Indikator "${nama}" ditambahkan.`); } catch (err) { showToast("Gagal tambah indikator: " + err.message); } });
    document.getElementById("indikatorMatrixGroups").addEventListener("click", async e => {
      const editBtn = e.target.closest(".m-edit-btn"); if (editBtn) { editingMatrixCode = editBtn.dataset.code; renderIndikatorMatrix(); return; }
      const cancelBtn = e.target.closest(".m-cancel-edit"); if (cancelBtn) { editingMatrixCode = null; renderIndikatorMatrix(); return; }
      const saveBtn = e.target.closest(".m-save-edit"); if (saveBtn) { const orig = saveBtn.dataset.orig, tr = saveBtn.closest("tr"), kode = tr.querySelector(".m-edit-kode").value.trim(), nama = tr.querySelector(".m-edit-nama").value.trim(), level = tr.querySelector(".m-edit-level").value, polaritas = tr.querySelector(".m-edit-pol").value, satuan = tr.querySelector(".m-edit-sat").value.trim(); if (!nama) { showToast("Nama indikator wajib diisi."); return; } try { await postIndikatorAction({ action: "update_indikator", originalKode: orig, item: { kode_indikator: kode || orig, indikator: nama, level, polaritas, satuan } }); indikatorCatalog = indikatorCatalog.filter(x => normCode(x.kode_indikator) !== normCode(orig)); mergeIndikatorCatalog([{ kode_indikator: kode || orig, indikator: nama, level, polaritas, satuan }]); editingMatrixCode = null; renderIndikatorMatrix(); showToast("Indikator diperbarui."); } catch (err) { showToast("Gagal update indikator: " + err.message); } return; }
      const delBtn = e.target.closest(".m-del-btn"); if (delBtn) { const code = delBtn.dataset.code, ok = await openConfirmModal({ title: "Hapus Indikator Master", subtitle: "Tindakan permanen pada sheet Indikator", message: `Hapus indikator #${code}?`, okText: "Hapus", danger: true }); if (!ok) return; try { await postIndikatorAction({ action: "delete_indikator", kode_indikator: code }); indikatorCatalog = indikatorCatalog.filter(x => normCode(x.kode_indikator) !== normCode(code)); renderIndikatorMatrix(); showToast(`Indikator #${code} dihapus.`); } catch (err) { showToast("Gagal hapus indikator: " + err.message); } }
    });

    function init() {
      try { const savedTheme = localStorage.getItem("dask_theme"); applyTheme(savedTheme || (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")); } catch (_) {}
      normalizeMisiCatalog(FALLBACK_MISI_ROWS);
      const cached = loadCache(activeHierarchyLevel, activeTahun);
      if (cached?.items?.length) { tujuanData = cached.items; if (Array.isArray(cached.misi_list) && cached.misi_list.length) normalizeMisiCatalog(cached.misi_list); if (Array.isArray(cached.tujuan_list) && cached.tujuan_list.length) tujuanCatalog = cached.tujuan_list; if (Array.isArray(cached.indikator_list) && cached.indikator_list.length) mergeIndikatorCatalog(cached.indikator_list); if (cached.quota) quota = cached.quota; }
      syncTabSwitcherUI();
      render(true);
      syncFromBackend(true);
    }
    init();

    /* === Mobile Bottom Navigation, Draggable Bottom Sheet & Scroll-Snap Sync === */
    const mobileMenuSheetEl = document.getElementById("mobileMenuSheet");
    const mobileMenuBackdropEl = document.getElementById("mobileMenuBackdrop");
    const mobileMenuHandleEl = document.getElementById("mobileMenuHandle");
    const mobileMenuBtnEl = document.getElementById("mobileMenuBtn");
    const mbnMenuTriggerEl = document.getElementById("mbnMenuTrigger");
    const mobileActivePillEl = document.getElementById("mobileActivePill");

    function setMobileMenuOpen(open) {
      if (!mobileMenuSheetEl || !mobileMenuBackdropEl) return;
      mobileMenuSheetEl.classList.remove("is-dragging");
      mobileMenuSheetEl.style.transform = "";
      mobileMenuSheetEl.classList.toggle("open", open);
      mobileMenuBackdropEl.classList.toggle("open", open);
      mobileMenuBtnEl?.setAttribute("aria-expanded", String(open));
      mbnMenuTriggerEl?.setAttribute("aria-expanded", String(open));
      if (open) syncMobileMenuState();
    }

    function syncMobileMenuState() {
      const cascadeMode = isCascadeMode(), capaianMode = isCapaianMode(), lvl = String(activeHierarchyLevel || "Tujuan"), lvlLower = lvl.toLowerCase();
      if (mobileActivePillEl) {
        const lbl = activeModule === "dashboard" ? "Dashboard" : (activeModule === "opd_skpd" ? "OPD/SKPD" : (activeModule === "benchmark_sulteng" ? "Sulteng" : (activeModule === "admin_panel" ? "Admin" : (activeModule === "matriks_indikator" ? "Master Indikator" : (capaianMode ? "Capaian" : (cascadeMode ? "Cascading" : lvl))))));
        mobileActivePillEl.textContent = `${lbl} • ${activeTahun}`;
      }
      document.querySelectorAll("#mobileBottomNav .mbn-item[data-mbn-module]").forEach(btn => {
        btn.classList.toggle("is-active", activeModule === btn.dataset.mbnModule);
      });
      document.querySelectorAll("#mobileBottomNav .mbn-item[data-mbn-level]").forEach(btn => {
        btn.classList.toggle("is-active", activeModule === "evaluasi" && !cascadeMode && !capaianMode && btn.dataset.mbnLevel.toLowerCase() === lvlLower);
      });
      document.querySelectorAll("#mobileBottomNav .mbn-item[data-mbn-mode]").forEach(btn => {
        const m = btn.dataset.mbnMode;
        btn.classList.toggle("is-active", activeModule === "evaluasi" && ((m === "capaian" && capaianMode) || (m === "cascading" && cascadeMode)));
      });
      document.querySelectorAll("[data-mms-module]").forEach(btn => btn.classList.toggle("is-active", btn.dataset.mmsModule === activeModule && !capaianMode));
      document.querySelectorAll("[data-mms-mode]").forEach(btn => btn.classList.toggle("is-active", activeModule === "evaluasi" && btn.dataset.mmsMode === "capaian" && capaianMode));
      document.querySelectorAll("[data-mms-year]").forEach(btn => btn.classList.toggle("is-active", String(btn.dataset.mmsYear) === String(activeTahun)));
      document.querySelectorAll("[data-mms-level]").forEach(btn => btn.classList.toggle("is-active", activeModule === "evaluasi" && !cascadeMode && !capaianMode && btn.dataset.mmsLevel === lvl));
      const mmsSearch = document.getElementById("mmsSearchInput");
      const mmsMisi = document.getElementById("mmsMisiFilter");
      const mmsStatus = document.getElementById("mmsStatusFilter");
      if (mmsSearch && document.activeElement !== mmsSearch) mmsSearch.value = document.getElementById("searchInput").value;
      if (mmsMisi) { mmsMisi.innerHTML = document.getElementById("misiFilter").innerHTML; mmsMisi.value = document.getElementById("misiFilter").value; }
      if (mmsStatus) mmsStatus.value = document.getElementById("statusFilter").value;
      const mTc = document.getElementById("mmsTotalCount"), tc = document.getElementById("totalCountText"); if (mTc && tc) mTc.textContent = tc.textContent;
      const mTl = document.getElementById("mmsTotalLabel"), tl = document.getElementById("totalUnitLabel"); if (mTl && tl) mTl.textContent = tl.textContent;
      const mAs = document.getElementById("mmsAvgScore"), as = document.getElementById("avgScoreText"); if (mAs && as) mAs.textContent = as.textContent;
      const mQt = document.getElementById("mmsQuotaText"), qt = document.getElementById("quotaText"); if (mQt && qt) mQt.textContent = qt.textContent;
    }

    // Wrap syncTabSwitcherUI & setActiveModule so mobile bottom nav & pill always stay synced
    const _origSyncTabSwitcherUI = syncTabSwitcherUI;
    syncTabSwitcherUI = function() { _origSyncTabSwitcherUI(); syncMobileMenuState(); };
    const _origSetActiveModule = setActiveModule;
    setActiveModule = function(modName, sync = false) { _origSetActiveModule(modName, sync); syncMobileMenuState(); };

    // Bottom Navigation click handlers
    document.querySelectorAll("#mobileBottomNav .mbn-item[data-mbn-level]").forEach(btn => btn.addEventListener("click", () => {
      if (activeModule !== "evaluasi") setActiveModule("evaluasi", false);
      setHierarchyLevel(btn.dataset.mbnLevel, true);
      setMobileMenuOpen(false);
    }));
    document.querySelectorAll("#mobileBottomNav .mbn-item[data-mbn-mode]").forEach(btn => btn.addEventListener("click", () => {
      if (activeModule !== "evaluasi") setActiveModule("evaluasi", false);
      setViewMode(btn.dataset.mbnMode, true);
      setMobileMenuOpen(false);
    }));
    mbnMenuTriggerEl?.addEventListener("click", () => setMobileMenuOpen(!mobileMenuSheetEl.classList.contains("open")));
    mobileMenuBtnEl?.addEventListener("click", () => setMobileMenuOpen(true));
    document.getElementById("closeMobileMenuBtn")?.addEventListener("click", () => setMobileMenuOpen(false));
    mobileMenuBackdropEl?.addEventListener("click", () => setMobileMenuOpen(false));

    // Draggable pull-down-to-close gesture for Mobile Menu Bottom Sheet
    (() => {
      if (!mobileMenuHandleEl || !mobileMenuSheetEl) return;
      let dragging = false, startY = 0, lastDelta = 0, pid = null;
      mobileMenuHandleEl.addEventListener("pointerdown", e => {
        if (e.target.closest("button")) return;
        dragging = true; startY = e.clientY; lastDelta = 0; pid = e.pointerId;
        mobileMenuSheetEl.classList.add("is-dragging");
        try { mobileMenuHandleEl.setPointerCapture(pid); } catch (_) {}
      });
      mobileMenuHandleEl.addEventListener("pointermove", e => {
        if (!dragging || e.pointerId !== pid) return;
        const delta = Math.max(0, e.clientY - startY);
        lastDelta = delta;
        mobileMenuSheetEl.style.transform = `translateY(${delta}px)`;
      });
      const finish = e => {
        if (!dragging || (e && e.pointerId !== pid)) return;
        dragging = false; pid = null;
        mobileMenuSheetEl.classList.remove("is-dragging");
        if (lastDelta > 90) setMobileMenuOpen(false);
        else mobileMenuSheetEl.style.transform = "";
      };
      mobileMenuHandleEl.addEventListener("pointerup", finish);
      mobileMenuHandleEl.addEventListener("pointercancel", finish);
    })();

    // Inside Mobile Menu Sheet actions
    document.querySelectorAll("[data-mms-module]").forEach(btn => btn.addEventListener("click", () => {
      if (btn.dataset.mmsModule === "evaluasi" && isCapaianMode()) setViewMode("carousel", false);
      setActiveModule(btn.dataset.mmsModule, true);
      setMobileMenuOpen(false);
    }));
    document.querySelectorAll("[data-mms-mode]").forEach(btn => btn.addEventListener("click", () => {
      if (activeModule !== "evaluasi") setActiveModule("evaluasi", false);
      setViewMode(btn.dataset.mmsMode, true);
      setMobileMenuOpen(false);
    }));
    document.querySelectorAll("[data-mms-year]").forEach(btn => btn.addEventListener("click", () => {
      const sel = document.getElementById("tahunSelect");
      if (sel && sel.value !== btn.dataset.mmsYear) { sel.value = btn.dataset.mmsYear; sel.dispatchEvent(new Event("change")); }
      setMobileMenuOpen(false);
    }));
    document.querySelectorAll("[data-mms-level]").forEach(btn => btn.addEventListener("click", () => {
      if (activeModule !== "evaluasi") setActiveModule("evaluasi", false);
      setHierarchyLevel(btn.dataset.mmsLevel, true);
      setMobileMenuOpen(false);
    }));
    document.getElementById("mmsSearchInput")?.addEventListener("input", e => {
      const mainSearch = document.getElementById("searchInput");
      if (mainSearch) { mainSearch.value = e.target.value; mainSearch.dispatchEvent(new Event("input")); }
    });
    document.getElementById("mmsMisiFilter")?.addEventListener("change", e => {
      const mainMisi = document.getElementById("misiFilter");
      if (mainMisi) { mainMisi.value = e.target.value; mainMisi.dispatchEvent(new Event("change")); }
    });
    document.getElementById("mmsStatusFilter")?.addEventListener("change", e => {
      const mainStatus = document.getElementById("statusFilter");
      if (mainStatus) { mainStatus.value = e.target.value; mainStatus.dispatchEvent(new Event("change")); }
    });
    document.getElementById("mmsResetFilterBtn")?.addEventListener("click", () => {
      document.getElementById("clearFiltersBtn")?.click();
      syncMobileMenuState();
    });
    document.getElementById("mmsSyncBtn")?.addEventListener("click", () => {
      setMobileMenuOpen(false);
      document.getElementById("syncBtn")?.click();
    });
    document.getElementById("mmsThemeBtn")?.addEventListener("click", () => {
      document.getElementById("btnThemeToggle")?.click();
    });

    // Close bottom sheet on Escape key
    document.addEventListener("keydown", e => {
      if (e.key === "Escape" && mobileMenuSheetEl?.classList.contains("open")) setMobileMenuOpen(false);
    });

    // Mobile horizontal scroll-snap listener syncing active card & indicator pills
    let snapScrollRaf = 0;
    stageCardsEl.addEventListener("scroll", () => {
      if (!isMobileView() || isCascadeMode() || isCapaianMode()) return;
      if (snapScrollRaf) return;
      snapScrollRaf = requestAnimationFrame(() => {
        snapScrollRaf = 0;
        const cards = stageCardsEl.querySelectorAll(".stage-card");
        if (!cards.length) return;
        const midX = stageCardsEl.scrollLeft + stageCardsEl.clientWidth / 2;
        let bestIdx = 0, bestDist = Infinity;
        cards.forEach((c, i) => {
          const cMid = c.offsetLeft + c.offsetWidth / 2;
          const d = Math.abs(cMid - midX);
          if (d < bestDist) { bestDist = d; bestIdx = i; }
        });
        if (Math.round(targetPos) !== bestIdx) {
          targetPos = bestIdx; currentPos = bestIdx; dragBasePos = bestIdx;
          cards.forEach((c, i) => c.classList.toggle("is-center", i === bestIdx));
          syncIndicators(getFilteredList(true));
        }
      });
    }, { passive: true });

    // Initial sync
    syncMobileMenuState();


    /* === Modal Analitik Capaian (RPJMD / Provinsi / Nasional + Benchmark Sulteng) === */
    const caBackdropEl = document.getElementById("capaianAnalyticsBackdrop");
    let caCurrentRow = null;
    let caTargetMode = "rpjmd"; // "rpjmd" | "provinsi" | "nasional"
    let caPayload = null;
    let caBenchYearOverride = null;
    const SULTENG_KABS_DEFAULT = [
      "Banggai Kepulauan", "Banggai", "Morowali", "Poso", "Donggala",
      "Tolitoli", "Buol", "Parigi Moutong", "Tojo Una-Una", "Sigi",
      "Banggai Laut", "Morowali Utara", "Kota Palu"
    ];
    let CA_FOCUS_KAB = "Banggai Kepulauan";
    let caHighlightKab = null; // read-only highlight override inside modal

    function normKab_(s) { return String(s || "").toLowerCase().replace(/[^a-z0-9]/g, ""); }
    function fmtIdNum_(v, dec = 2) {
      if (v === null || v === undefined || !Number.isFinite(Number(v))) return "-";
      const n = Number(v);
      return n.toLocaleString("id-ID", { minimumFractionDigits: Math.abs(n % 1) > 0.0001 ? dec : 0, maximumFractionDigits: dec });
    }
    function pctDiffByMode_(target, real, pol) {
      return computeCapaianByPolaritas(target, real, pol, null);
    }
    function closeCaModal() { caBackdropEl?.classList.remove("open"); }
    document.getElementById("closeCaModalBtn")?.addEventListener("click", closeCaModal);
    caBackdropEl?.addEventListener("click", e => { if (e.target === caBackdropEl) closeCaModal(); });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && caBackdropEl?.classList.contains("open")) closeCaModal(); });
    document.querySelectorAll("[data-ca-target]").forEach(btn => {
      btn.addEventListener("click", () => {
        caTargetMode = btn.dataset.caTarget || "rpjmd";
        document.querySelectorAll("[data-ca-target]").forEach(b => b.classList.toggle("is-active", b === btn));
        renderCapaianAnalyticsView();
      });
    });

    async function openCapaianAnalyticsModal(row) {
      caCurrentRow = row;
      caTargetMode = "rpjmd";
      caBenchYearOverride = null;
      caHighlightKab = null;
      document.querySelectorAll("[data-ca-target]").forEach(b => b.classList.toggle("is-active", b.dataset.caTarget === "rpjmd"));
      document.getElementById("caKodeBadge").textContent = `IND #${row.kode_indikator || "-"}`;
      document.getElementById("caPolaritasBadge").textContent = row.polaritas || "Maximize";
      document.getElementById("caSatuanBadge").textContent = row.satuan || "-";
      document.getElementById("caModalTitle").textContent = row.indikator || `Indikator #${row.kode_indikator}`;

      // Immediate local fallback series while fetching full multi-year + benchmark
      const draft = capaianDirtyMap.get(capaianRowKey(row));
      caPayload = {
        ok: true,
        tahun: Number(row.tahun || activeTahun),
        focus_kab: CA_FOCUS_KAB,
        meta: { kode_indikator: String(row.kode_indikator || ""), indikator: row.indikator || "", polaritas: row.polaritas || "Maximize", satuan: row.satuan || "" },
        series: [{
          tahun: Number(row.tahun || activeTahun),
          target_rpjmd: parseNum(draft ? draft.target : row.target),
          target_provinsi: parseNum(row.target_provinsi),
          target_nasional: parseNum(row.target_nasional),
          realisasi: parseNum(draft ? draft.realisasi : row.realisasi),
          is_proyeksi: Boolean(row.is_proyeksi),
        }],
        benchmark_by_year: {},
        benchmark_years: [],
      };
      caBackdropEl?.classList.add("open");
      const banner = document.getElementById("caStatusBanner");
      if (banner) { banner.style.display = "block"; banner.textContent = "Memuat histori multi-tahun & posisi relatif se-Sulawesi Tengah..."; }
      renderCapaianAnalyticsView();

      try {
        const url = new URL(APPS_SCRIPT_WEB_APP_URL);
        url.searchParams.set("action", "get_indikator_analytics");
        url.searchParams.set("kode_indikator", String(row.kode_indikator || ""));
        url.searchParams.set("tahun", String(activeTahun));
        url.searchParams.set("focus_kab", CA_FOCUS_KAB);
        if (API_TOKEN) url.searchParams.set("token", API_TOKEN);
        const res = await fetch(url.toString());
        const data = await parseApiJson(res);
        if (data && data.ok) {
          caPayload = data;
          if (banner) banner.style.display = "none";
          renderCapaianAnalyticsView();
        } else if (banner) {
          banner.textContent = "Menampilkan data lokal tahun aktif (backend belum mendukung get_indikator_analytics).";
        }
      } catch (err) {
        if (banner) banner.textContent = "Menampilkan data lokal tahun aktif (gagal memuat data multi-tahun / benchmark).";
      }
    }

    function renderCapaianAnalyticsView() {
      if (!caPayload) return;
      const meta = caPayload.meta || {};
      const pol = normalizePolaritas(meta.polaritas || caCurrentRow?.polaritas || "Maximize");
      const isMin = pol === "Minimize";
      const targetKey = caTargetMode === "provinsi" ? "target_provinsi" : (caTargetMode === "nasional" ? "target_nasional" : "target_rpjmd");
      const targetLbl = caTargetMode === "provinsi" ? "Provinsi" : (caTargetMode === "nasional" ? "Nasional" : "RPJMD");
      document.getElementById("caActiveTargetLbl").textContent = targetLbl;

      // Clone series & auto-compute projection for next year if >= 2 realisasi points & next year not manually projected
      const rawSeries = Array.isArray(caPayload.series) ? caPayload.series.map(s => ({ ...s })) : [];
      rawSeries.sort((a, b) => a.tahun - b.tahun);
      const validReal = rawSeries.filter(s => s.realisasi !== null && s.realisasi !== undefined && !s.is_proyeksi);
      let projPoint = null;
      if (validReal.length >= 2) {
        const last = validReal[validReal.length - 1];
        const prev = validReal[validReal.length - 2];
        const nextYr = last.tahun + 1;
        const slope = (last.realisasi - prev.realisasi) / Math.max(1, last.tahun - prev.tahun);
        const existingNext = rawSeries.find(s => s.tahun === nextYr);
        if (existingNext && existingNext.realisasi !== null && existingNext.is_proyeksi) {
          projPoint = { tahun: nextYr, val: existingNext.realisasi, manual: true };
        } else if (!existingNext) {
          const estVal = Number((last.realisasi + slope).toFixed(2));
          projPoint = { tahun: nextYr, val: estVal, manual: false };
          rawSeries.push({ tahun: nextYr, target_rpjmd: null, target_provinsi: null, target_nasional: null, realisasi: estVal, is_proyeksi: true });
        }
      }

      const activeYr = Number(activeTahun);
      const curRow = rawSeries.find(s => s.tahun === activeYr) || validReal[validReal.length - 1] || rawSeries[0] || {};
      const curReal = curRow.realisasi !== undefined ? curRow.realisasi : null;
      const curTarget = curRow[targetKey] !== undefined ? curRow[targetKey] : null;
      const pctActive = pctDiffByMode_(curTarget, curReal, pol);
      const pctRpjmd = pctDiffByMode_(curRow.target_rpjmd, curReal, pol);
      const pctProv = pctDiffByMode_(curRow.target_provinsi, curReal, pol);
      const pctNas = pctDiffByMode_(curRow.target_nasional, curReal, pol);

      // YoY Growth
      const prevRow = rawSeries.filter(s => s.tahun < (curRow.tahun || activeYr) && s.realisasi !== null && !s.is_proyeksi).slice(-1)[0];
      const yoyPct = (curReal !== null && prevRow && prevRow.realisasi) ? Number((((curReal - prevRow.realisasi) / Math.abs(prevRow.realisasi)) * 100).toFixed(2)) : null;
      const projGrowth = (projPoint && curReal) ? Number((((projPoint.val - curReal) / Math.abs(curReal)) * 100).toFixed(2)) : null;

      // 1. KPI Strip
      document.getElementById("caKpiStrip").innerHTML = `
        <div class="ca-kpi-mini"><span>Realisasi (${curRow.tahun || activeYr})</span><strong>${fmtIdNum_(curReal)}</strong></div>
        <div class="ca-kpi-mini"><span>Target ${targetLbl}</span><strong>${fmtIdNum_(curTarget)}</strong></div>
        <div class="ca-kpi-mini"><span>Capaian ${targetLbl}</span><strong class="${toneByPct(pctActive)}">${pctActive !== null ? fmtIdNum_(pctActive) + "%" : "N/A"}</strong></div>
        <div class="ca-kpi-mini"><span>Pertumbuhan YoY</span><strong>${yoyPct !== null ? (yoyPct > 0 ? "+" : "") + fmtIdNum_(yoyPct) + "%" : "-"}</strong></div>
      `;

      // 2. Donut SVG
      const pctClamped = pctActive !== null ? Math.max(0, Math.min(100, pctActive)) : 0;
      const r = 46, circ = 2 * Math.PI * r, dash = (pctClamped / 100) * circ;
      const strokeColor = pctActive === null ? "#94a3b8" : (pctActive >= 80 ? "#059669" : (pctActive >= 60 ? "#d97706" : "#e11d48"));
      document.getElementById("caDonutWrap").innerHTML = `
        <svg viewBox="0 0 120 120" width="136" height="136" aria-label="Donut Capaian">
          <circle cx="60" cy="60" r="${r}" fill="none" stroke="rgba(126,34,206,0.12)" stroke-width="14"></circle>
          <circle cx="60" cy="60" r="${r}" fill="none" stroke="${strokeColor}" stroke-width="14" stroke-linecap="round"
            stroke-dasharray="${dash.toFixed(1)} ${circ.toFixed(1)}" transform="rotate(-90 60 60)"></circle>
          <text x="60" y="60" text-anchor="middle" dominant-baseline="central" font-size="18" font-weight="800" fill="currentColor">${pctActive !== null ? fmtIdNum_(pctActive, 1) + "%" : "N/A"}</text>
        </svg>
        <div style="font-size:11px;color:var(--text-muted);">Realisasi <strong>${fmtIdNum_(curReal)}</strong> vs Target ${targetLbl} <strong>${fmtIdNum_(curTarget)}</strong></div>
      `;

      // 3. Compare 3 targets table
      document.getElementById("caTargetCompareTable").innerHTML = `
        <tr><td>Target RPJMD (${fmtIdNum_(curRow.target_rpjmd)})</td><td class="${toneByPct(pctRpjmd)}">${pctRpjmd !== null ? fmtIdNum_(pctRpjmd) + "%" : "N/A"}</td></tr>
        <tr><td>Target Provinsi (${fmtIdNum_(curRow.target_provinsi)})</td><td class="${toneByPct(pctProv)}">${pctProv !== null ? fmtIdNum_(pctProv) + "%" : "N/A"}</td></tr>
        <tr><td>Target Nasional (${fmtIdNum_(curRow.target_nasional)})</td><td class="${toneByPct(pctNas)}">${pctNas !== null ? fmtIdNum_(pctNas) + "%" : "N/A"}</td></tr>
      `;

      // 4. Trend & Projection table
      document.getElementById("caTrendTable").innerHTML = `
        <tr><td>Pertumbuhan YoY</td><td>${yoyPct !== null ? (yoyPct > 0 ? "+" : "") + fmtIdNum_(yoyPct) + "%" : "-"}</td></tr>
        <tr><td>Proyeksi ${projPoint ? projPoint.tahun : "-"}</td><td>${projPoint ? fmtIdNum_(projPoint.val) : "-"}</td></tr>
        <tr><td>Proyeksi Pertumbuhan</td><td>${projGrowth !== null ? (projGrowth > 0 ? "+" : "") + fmtIdNum_(projGrowth) + "%" : "-"}</td></tr>
      `;

      // 5. Combo Chart SVG (Bars = Realisasi + Projection, Dashed Line = Target)
      const chartBox = document.getElementById("caComboChart");
      if (!rawSeries.length) {
        chartBox.innerHTML = `<div style="font-size:12px;color:var(--text-muted);padding:20px;text-align:center;">Belum ada data histori tahunan.</div>`;
      } else {
        const W = 580, H = 235, padL = 36, padR = 20, padT = 28, padB = 34;
        const innerW = W - padL - padR, innerH = H - padT - padB;
        const allVals = [];
        rawSeries.forEach(s => { if (s.realisasi !== null) allVals.push(Number(s.realisasi)); if (s[targetKey] !== null) allVals.push(Number(s[targetKey])); });
        const maxVal = allVals.length ? Math.max(...allVals) * 1.18 : 100;
        const safeMax = maxVal > 0 ? maxVal : 100;
        const step = innerW / rawSeries.length;
        const barW = Math.min(54, step * 0.56);
        const yOf = v => padT + innerH - (Math.max(0, Number(v || 0)) / safeMax) * innerH;

        let barsSvg = "", xLabels = "", linePts = [], dotsSvg = "";
        rawSeries.forEach((s, idx) => {
          const cx = padL + idx * step + step / 2;
          const isCur = s.tahun === (curRow.tahun || activeYr);
          const isProj = Boolean(s.is_proyeksi);
          if (s.realisasi !== null) {
            const y = yOf(s.realisasi), h = Math.max(2, padT + innerH - y);
            const fill = isProj ? "#f59e0b" : (isCur ? "#7e22ce" : "#4c1d95");
            const op = isProj ? "0.78" : (isCur ? "1" : "0.72");
            barsSvg += `<rect x="${(cx - barW / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="6" fill="${fill}" opacity="${op}" ${isProj ? 'stroke="#b45309" stroke-dasharray="4 2"' : ''}></rect>`;
            barsSvg += `<text x="${cx.toFixed(1)}" y="${Math.max(padT + 12, Math.min(padT + innerH - 6, y + 14)).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="700" fill="${h > 22 ? '#fff' : 'currentColor'}">${fmtIdNum_(s.realisasi)}</text>`;
          }
          if (s[targetKey] !== null && s[targetKey] !== undefined) {
            const ty = yOf(s[targetKey]);
            linePts.push(`${cx.toFixed(1)},${ty.toFixed(1)}`);
            dotsSvg += `<circle cx="${cx.toFixed(1)}" cy="${ty.toFixed(1)}" r="4" fill="#fff" stroke="#d97706" stroke-width="2.5"></circle>`;
            dotsSvg += `<rect x="${(cx - 21).toFixed(1)}" y="${(ty - 22).toFixed(1)}" width="42" height="15" rx="4" fill="#d97706"></rect>`;
            dotsSvg += `<text x="${cx.toFixed(1)}" y="${(ty - 11.5).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#fff">${fmtIdNum_(s[targetKey])}</text>`;
          }
          xLabels += `<text x="${cx.toFixed(1)}" y="${H - 12}" text-anchor="middle" font-size="11" font-weight="${isCur ? '800' : '600'}" fill="currentColor">${s.tahun}${isProj ? '*' : ''}</text>`;
        });

        const lineSvg = linePts.length > 1 ? `<polyline fill="none" stroke="#d97706" stroke-width="2.5" stroke-dasharray="5 3" points="${linePts.join(' ')}"></polyline>` : "";
        chartBox.innerHTML = `<svg viewBox="0 0 ${W} ${H}" style="width:100%;min-width:300px;height:auto;display:block;">
          <line x1="${padL}" y1="${padT + innerH}" x2="${W - padR}" y2="${padT + innerH}" stroke="currentColor" stroke-opacity="0.2"></line>
          <line x1="${padL}" y1="${padT + innerH / 2}" x2="${W - padR}" y2="${padT + innerH / 2}" stroke="currentColor" stroke-opacity="0.08" stroke-dasharray="4 4"></line>
          ${barsSvg}${lineSvg}${dotsSvg}${xLabels}
        </svg>`;
      }

      // 6. Benchmark 13 Kab/Kota Sulawesi Tengah (strictly filtered by selected year!)
      const bMap = caPayload.benchmark_by_year || {};
      const bYears = (caPayload.benchmark_years || []).slice().sort((a, b) => a - b);
      const useYr = caBenchYearOverride !== null ? Number(caBenchYearOverride) : activeYr;
      const yrBadge = document.getElementById("caBenchYearBadge");
      const rankBox = document.getElementById("caRankSummary");
      const listBox = document.getElementById("caBenchChart");
      const yearSwitchHtml = bYears.length
        ? `<div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:6px;">${bYears.map(y => `<button type="button" class="ca-target-tab ${y === useYr ? "is-active" : ""}" style="min-height:26px;padding:3px 9px;font-size:10.5px;" data-ca-bench-yr="${y}">${y}</button>`).join("")}</div>`
        : "";
      if (!bMap[useYr]?.length) {
        if (yrBadge) yrBadge.textContent = `Tahun ${useYr}`;
        if (rankBox) rankBox.innerHTML = "";
        listBox.innerHTML = `<div style="font-size:12px;color:var(--text-muted);padding:10px 4px;">Belum ada data <strong>Benchmark_Sulteng</strong> untuk <strong>Tahun ${useYr}</strong>.${bYears.length ? `<div style="margin-top:4px;">Tahun tersedia:</div>${yearSwitchHtml}` : ""}</div>`;
        listBox.querySelectorAll("[data-ca-bench-yr]").forEach(btn => btn.addEventListener("click", () => { caBenchYearOverride = Number(btn.dataset.caBenchYr); renderCapaianAnalyticsView(); }));
        return;
      }
      if (yrBadge) yrBadge.textContent = `Tahun ${useYr}`;
      const sortFn = (a, b) => isMin ? (a.nilai - b.nilai) : (b.nilai - a.nilai);
      const ranked = bMap[useYr].slice().sort(sortFn);
      const maxBench = Math.max(...ranked.map(x => Math.abs(x.nilai)), 0.0001);
      if (caPayload.focus_kab) CA_FOCUS_KAB = caPayload.focus_kab;
      const activeHighlight = caHighlightKab || caPayload.focus_kab || CA_FOCUS_KAB;
      const focusSel = document.getElementById("caFocusKabSelect");
      if (focusSel) {
        const availKabs = [...new Set([...SULTENG_KABS_DEFAULT, ...(bMap[useYr] || []).map(x => x.kab_kota)])];
        focusSel.innerHTML = availKabs.map(k => `<option value="${escapeHtml(k)}" ${normKab_(k) === normKab_(activeHighlight) ? "selected" : ""}>${escapeHtml(k)}</option>`).join("");
      }
      const focusNorm = normKab_(activeHighlight);
      const fIdx = ranked.findIndex(x => (x.kab_norm || normKab_(x.kab_kota)) === focusNorm);

      // Previous year rank comparison if exists
      let prevRankInfo = "";
      const prevYr = useYr - 1;
      if (fIdx >= 0 && bMap[prevYr]?.length) {
        const prevRanked = bMap[prevYr].slice().sort(sortFn);
        const pfIdx = prevRanked.findIndex(x => (x.kab_norm || normKab_(x.kab_kota)) === focusNorm);
        if (pfIdx >= 0) {
          const delta = pfIdx - fIdx;
          prevRankInfo = delta > 0 ? ` • Naik ${delta} tingkat dari tahun ${prevYr} (#${pfIdx + 1})` : (delta < 0 ? ` • Turun ${Math.abs(delta)} tingkat dari tahun ${prevYr} (#${pfIdx + 1})` : ` • Tetap dari tahun ${prevYr} (#${pfIdx + 1})`);
        }
      }
      if (fIdx >= 0) {
        const me = ranked[fIdx];
        const above = fIdx > 0 ? ranked[fIdx - 1] : null;
        const below = fIdx < ranked.length - 1 ? ranked[fIdx + 1] : null;
        const dAbove = above ? (me.nilai - above.nilai) : null;
        const dBelow = below ? (me.nilai - below.nilai) : null;
        rankBox.innerHTML = `<div class="ca-rank-box">
          <strong>${escapeHtml(me.kab_kota)}: Peringkat #${fIdx + 1} dari ${ranked.length}</strong>${prevRankInfo}<br/>
          ${above ? `Jarak dari atas (${escapeHtml(above.kab_kota)}): <strong>${fmtIdNum_(Math.abs(dAbove))} poin</strong>` : `Posisi teratas se-Sulawesi Tengah`}
          ${below ? ` • Jarak dari bawah (${escapeHtml(below.kab_kota)}): <strong>${fmtIdNum_(Math.abs(dBelow))} poin</strong>` : ""}
        </div>`;
      } else {
        rankBox.innerHTML = "";
      }

      listBox.innerHTML = ranked.map((x, idx) => {
        const isF = (x.kab_norm || normKab_(x.kab_kota)) === focusNorm;
        const w = Math.max(4, (Math.abs(x.nilai) / maxBench) * 100);
        return `<div class="ca-bench-row ${isF ? "is-focus" : ""}">
          <span class="ca-bench-rank">${idx + 1}</span>
          <span class="ca-bench-name" title="${escapeHtml(x.kab_kota)}">${escapeHtml(x.kab_kota)}</span>
          <div class="ca-bench-track"><div class="ca-bench-fill" style="width:${w.toFixed(1)}%;"></div></div>
          <span class="ca-bench-val">${fmtIdNum_(x.nilai)}</span>
        </div>`;
      }).join("") + (bYears.length > 1 ? `<div style="margin-top:6px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;"><span style="font-size:10px;color:var(--text-muted);font-weight:600;">Pilih Tahun:</span>${bYears.map(y => `<button type="button" class="ca-target-tab ${y === useYr ? "is-active" : ""}" style="min-height:24px;padding:2px 8px;font-size:10px;" data-ca-bench-yr="${y}">${y}</button>`).join("")}</div>` : "");
      listBox.querySelectorAll("[data-ca-bench-yr]").forEach(btn => btn.addEventListener("click", () => { caBenchYearOverride = Number(btn.dataset.caBenchYr); renderCapaianAnalyticsView(); }));
    }


    /* === Sorot Kab/Kota Read-Only Dropdown in Analytics Modal === */
    document.getElementById("caFocusKabSelect")?.addEventListener("change", e => {
      caHighlightKab = e.target.value || null;
      renderCapaianAnalyticsView();
    });

    /* === Modul CRUD Benchmark_Sulteng + Paste Excel / CSV (0 Library) === */
    let bmAllRows = [];
    let bmParsedPreview = [];
    let bmLoaded = false;

    function normKabClient_(s) {
      const n = normKab_(s);
      const exact = SULTENG_KABS_DEFAULT.find(k => normKab_(k) === n);
      return exact || String(s || "").trim();
    }
    function parseIdNumber_(raw) {
      const s = String(raw ?? "").trim();
      if (!s || s === "-") return null;
      const cleaned = s.includes(",") && s.includes(".") ? s.replace(/\./g, "").replace(",", ".") : s.replace(",", ".");
      const n = Number(cleaned);
      return Number.isFinite(n) ? n : null;
    }
    function updateBmFocusLabels_() {
      const b = document.getElementById("bmFocusBadge");
      if (b) b.innerHTML = `Pemilik: <strong>${escapeHtml(CA_FOCUS_KAB)}</strong>`;
      const l1 = document.getElementById("bmSyncKabLbl1");
      const l2 = document.getElementById("bmSyncKabLbl2");
      if (l1) l1.textContent = CA_FOCUS_KAB;
      if (l2) l2.textContent = CA_FOCUS_KAB;
    }

    async function initBenchmarkPanel(forceFetch = false) {
      const indSel = document.getElementById("bmIndSelect");
      const yrSel = document.getElementById("bmYearSelect");
      if (yrSel) yrSel.value = String(activeTahun);
      updateBmFocusLabels_();
      populateBmIndSelect_();
      if (forceFetch || !bmLoaded) await fetchBenchmarkRows_();
      else renderBmGrid_();
    }

    function populateBmIndSelect_() {
      const indSel = document.getElementById("bmIndSelect");
      if (!indSel) return;
      const prev = indSel.value;
      const lookup = buildIndikatorLookup();
      const opts = Array.from(lookup.values()).sort((a, b) => String(a.kode_indikator).localeCompare(String(b.kode_indikator), "id", { numeric: true }));
      indSel.innerHTML = opts.length
        ? opts.map(m => `<option value="${escapeHtml(m.kode_indikator)}">[${escapeHtml(m.kode_indikator)}] ${escapeHtml(m.indikator)}</option>`).join("")
        : `<option value="1">[1] Indikator #1</option>`;
      if (prev && Array.from(indSel.options).some(o => o.value === prev)) indSel.value = prev;
    }

    async function fetchBenchmarkRows_() {
      try {
        const url = new URL(APPS_SCRIPT_WEB_APP_URL);
        url.searchParams.set("action", "get_benchmark");
        if (API_TOKEN) url.searchParams.set("token", API_TOKEN);
        const res = await fetch(url.toString());
        const data = await parseApiJson(res);
        if (data && data.ok) {
          bmAllRows = Array.isArray(data.rows) ? data.rows : [];
          if (data.focus_kab) CA_FOCUS_KAB = data.focus_kab;
          if (Array.isArray(data.indikator_list) && data.indikator_list.length) mergeIndikatorCatalog(data.indikator_list);
          bmLoaded = true;
          updateBmFocusLabels_();
          populateBmIndSelect_();
          renderBmGrid_();
        }
      } catch (err) {
        showToast("Gagal memuat Benchmark_Sulteng: " + (err.message || err), "error");
        renderBmGrid_();
      }
    }

    function renderBmGrid_() {
      const yr = Number(document.getElementById("bmYearSelect")?.value || activeTahun);
      const kInd = String(document.getElementById("bmIndSelect")?.value || "");
      const grid = document.getElementById("bmGridWrap");
      if (!grid) return;

      const byKab = new Map();
      bmAllRows.forEach(r => {
        if (Number(r.tahun) === yr && normCode(r.kode_indikator) === normCode(kInd)) {
          byKab.set(normKab_(r.kab_kota), r);
        }
      });

      const filled = SULTENG_KABS_DEFAULT.filter(k => {
        const r = byKab.get(normKab_(k));
        return r && r.nilai !== null && r.nilai !== undefined;
      }).length;
      const badge = document.getElementById("bmCompleteBadge");
      if (badge) badge.textContent = `${filled}/${SULTENG_KABS_DEFAULT.length} Kab/Kota`;

      const focusNorm = normKab_(CA_FOCUS_KAB);
      grid.innerHTML = SULTENG_KABS_DEFAULT.map(kab => {
        const r = byKab.get(normKab_(kab));
        const isF = normKab_(kab) === focusNorm;
        return `<div class="bm-kab-card ${isF ? "is-focus" : ""}" data-bm-kab="${escapeHtml(kab)}">
          <div class="bm-kab-head">
            <span>${escapeHtml(kab)}</span>
            ${isF ? `<span class="bridge-chip" style="background:rgba(16,185,129,0.16);color:#059669;border-color:rgba(16,185,129,0.38);">Pemilik</span>` : ""}
          </div>
          <div class="bm-kab-inputs">
            <input type="text" inputmode="decimal" class="glass-input bm-val-inp" placeholder="Nilai" value="${r && r.nilai !== null ? escapeHtml(String(r.nilai)) : ""}" />
            <input type="text" class="glass-input bm-src-inp" placeholder="Sumber (BPS)" value="${escapeHtml(r?.sumber_data || "BPS")}" />
          </div>
        </div>`;
      }).join("");
    }

    document.getElementById("bmYearSelect")?.addEventListener("change", renderBmGrid_);
    document.getElementById("bmIndSelect")?.addEventListener("change", renderBmGrid_);
    document.getElementById("bmReloadBtn")?.addEventListener("click", () => fetchBenchmarkRows_());
    document.getElementById("bmPasteToggleBtn")?.addEventListener("click", () => {
      const box = document.getElementById("bmPasteBox");
      if (box) box.style.display = box.style.display === "none" ? "block" : "none";
    });
    document.getElementById("bmPasteCloseBtn")?.addEventListener("click", () => {
      const box = document.getElementById("bmPasteBox");
      if (box) box.style.display = "none";
    });

    document.getElementById("bmSaveGridBtn")?.addEventListener("click", async () => {
      const yr = Number(document.getElementById("bmYearSelect")?.value || activeTahun);
      const kInd = String(document.getElementById("bmIndSelect")?.value || "");
      const syncCap = Boolean(document.getElementById("bmGridSyncChk")?.checked);
      const items = [];
      document.querySelectorAll("#bmGridWrap .bm-kab-card").forEach(card => {
        const kab = card.dataset.bmKab;
        const valRaw = card.querySelector(".bm-val-inp")?.value || "";
        const src = card.querySelector(".bm-src-inp")?.value || "BPS";
        const nilai = parseIdNumber_(valRaw);
        if (nilai !== null) items.push({ tahun: yr, kode_indikator: kInd, kab_kota: kab, nilai, sumber_data: src });
      });
      if (!items.length) { showToast("Isi minimal 1 nilai Kab/Kota sebelum menyimpan.", "warn"); return; }
      try {
        const res = await fetch(APPS_SCRIPT_WEB_APP_URL, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({ action: "save_benchmark_batch", token: API_TOKEN, tahun: yr, items, sync_capaian: syncCap }),
        });
        const data = await parseApiJson(res);
        if (!data.ok) throw new Error(data.message || "Gagal menyimpan.");
        const d = data.data || {};
        showToast(`Tersimpan! Baru: ${d.inserted || 0}, Update: ${d.updated || 0}${d.capaian_synced ? `, Sync Capaian: ${d.capaian_synced}` : ""}`, "success");
        await fetchBenchmarkRows_();
      } catch (err) {
        showToast("Gagal simpan benchmark: " + (err.message || err), "error");
      }
    });

    document.getElementById("bmDeletePkgBtn")?.addEventListener("click", async () => {
      const yr = Number(document.getElementById("bmYearSelect")?.value || activeTahun);
      const kInd = String(document.getElementById("bmIndSelect")?.value || "");
      if (!confirm(`Hapus semua baris Benchmark_Sulteng untuk Tahun ${yr}, Indikator #${kInd}?\n(Data di sheet Capaian & Indikator TIDAK akan terhapus.)`)) return;
      try {
        const res = await fetch(APPS_SCRIPT_WEB_APP_URL, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({ action: "delete_benchmark", token: API_TOKEN, tahun: yr, kode_indikator: kInd }),
        });
        const data = await parseApiJson(res);
        if (!data.ok) throw new Error(data.message || "Gagal menghapus.");
        showToast(`Terhapus ${data.data?.deleted || 0} baris Benchmark_Sulteng (Capaian tetap aman).`, "success");
        await fetchBenchmarkRows_();
      } catch (err) {
        showToast("Gagal hapus: " + (err.message || err), "error");
      }
    });

    document.getElementById("bmChangeFocusBtn")?.addEventListener("click", async () => {
      const next = prompt(`Masukkan nama Kab/Kota Pemilik Data (untuk sinkronisasi otomatis Capaian ↔ Benchmark_Sulteng):\n\nPERINGATAN: Pastikan data di sheet Capaian memang milik daerah baru tersebut.\n\nDaftar: ${SULTENG_KABS_DEFAULT.join(", ")}`, CA_FOCUS_KAB);
      if (!next || normKab_(next) === normKab_(CA_FOCUS_KAB)) return;
      const canonical = normKabClient_(next);
      try {
        const res = await fetch(APPS_SCRIPT_WEB_APP_URL, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({ action: "save_focus_kab", token: API_TOKEN, focus_kab: canonical }),
        });
        const data = await parseApiJson(res);
        if (!data.ok) throw new Error(data.message || "Gagal menyimpan.");
        CA_FOCUS_KAB = canonical;
        updateBmFocusLabels_();
        renderBmGrid_();
        showToast(`Kab/Kota Pemilik Data diubah ke ${canonical} (disimpan di Config_AI).`, "success");
      } catch (err) {
        showToast("Gagal ubah Kab/Kota: " + (err.message || err), "error");
      }
    });

    document.getElementById("bmPreviewBtn")?.addEventListener("click", () => {
      const raw = document.getElementById("bmPasteInput")?.value || "";
      const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
      const wrap = document.getElementById("bmPreviewWrap");
      const impBtn = document.getElementById("bmImportBtn");
      bmParsedPreview = [];
      if (!lines.length) {
        if (wrap) wrap.innerHTML = `<div style="font-size:12px;color:var(--text-muted);padding:6px;">Paste data dari Excel terlebih dahulu.</div>`;
        if (impBtn) impBtn.disabled = true;
        return;
      }

      const existingKeys = new Set(bmAllRows.map(r => `${r.tahun}::${normCode(r.kode_indikator)}::${normKab_(r.kab_kota)}`));
      const indLookup = buildIndikatorLookup();

      lines.forEach((line, idx) => {
        const delim = line.includes("\t") ? "\t" : (line.includes(";") ? ";" : ",");
        const cols = line.split(delim).map(c => c.replace(/^"|"$/g, "").trim());
        // Skip header row automatically
        if (idx === 0 && /tahun|year|kab/i.test(cols.join(" "))) return;
        const yr = parseInt(cols[0], 10);
        const kInd = String(cols[1] || "").trim();
        const kabRaw = String(cols[2] || "").trim();
        const kabNorm = normKabClient_(kabRaw);
        const nilai = parseIdNumber_(cols[3]);
        const sumber = String(cols[4] || "BPS").trim();

        let status = "new", errMsg = "";
        if (!yr || yr < 2000 || yr > 2100) { status = "err"; errMsg = "Tahun tidak valid"; }
        else if (!kInd) { status = "err"; errMsg = "Kode_Indikator kosong"; }
        else if (!kabRaw) { status = "err"; errMsg = "Kab_Kota kosong"; }
        else if (nilai === null) { status = "err"; errMsg = "Nilai bukan angka"; }
        else {
          if (!indLookup.has(normCode(kInd))) errMsg = "Kode belum di Master Indikator";
          const k = `${yr}::${normCode(kInd)}::${normKab_(kabNorm)}`;
          status = existingKeys.has(k) ? "upd" : "new";
        }
        bmParsedPreview.push({ tahun: yr, kode_indikator: kInd, kab_kota: kabNorm, nilai, sumber_data: sumber, status, errMsg });
      });

      const validCnt = bmParsedPreview.filter(x => x.status !== "err").length;
      if (impBtn) { impBtn.disabled = validCnt === 0; impBtn.textContent = `Import Sekarang (${validCnt})`; }
      if (wrap) {
        wrap.innerHTML = `<table class="ca-summary-table" style="margin-top:8px;"><thead><tr><th>Status</th><th>Tahun</th><th>IND</th><th>Kab/Kota</th><th>Nilai</th><th>Catatan</th></tr></thead><tbody>${bmParsedPreview.map(p => `<tr><td><span class="bm-prev-tag ${p.status}">${p.status === "new" ? "BARU" : (p.status === "upd" ? "UPDATE" : "ERROR")}</span></td><td>${p.tahun || "-"}</td><td>${escapeHtml(p.kode_indikator || "-")}</td><td>${escapeHtml(p.kab_kota || "-")}</td><td>${p.nilai !== null ? escapeHtml(String(p.nilai)) : "-"}</td><td style="text-align:left;font-weight:400;color:var(--text-muted);">${escapeHtml(p.errMsg || p.sumber_data || "-")}</td></tr>`).join("")}</tbody></table>`;
      }
    });

    document.getElementById("bmImportBtn")?.addEventListener("click", async () => {
      const skipErr = Boolean(document.getElementById("bmSkipErrChk")?.checked);
      const syncCap = Boolean(document.getElementById("bmImportSyncChk")?.checked);
      const hasErr = bmParsedPreview.some(x => x.status === "err");
      if (hasErr && !skipErr) { showToast("Perbaiki baris ERROR dulu atau centang 'Lewati baris error'.", "warn"); return; }
      const items = bmParsedPreview.filter(x => x.status !== "err").map(({ tahun, kode_indikator, kab_kota, nilai, sumber_data }) => ({ tahun, kode_indikator, kab_kota, nilai, sumber_data }));
      if (!items.length) return;
      try {
        const res = await fetch(APPS_SCRIPT_WEB_APP_URL, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({ action: "import_benchmark_batch", token: API_TOKEN, items, sync_capaian: syncCap }),
        });
        const data = await parseApiJson(res);
        if (!data.ok) throw new Error(data.message || "Gagal import.");
        const d = data.data || {};
        showToast(`Import selesai! Baru: ${d.inserted || 0}, Update: ${d.updated || 0}${d.capaian_synced ? `, Sync Capaian: ${d.capaian_synced}` : ""}`, "success");
        document.getElementById("bmPasteInput").value = "";
        document.getElementById("bmPreviewWrap").innerHTML = "";
        document.getElementById("bmImportBtn").disabled = true;
        await fetchBenchmarkRows_();
      } catch (err) {
        showToast("Gagal import: " + (err.message || err), "error");
      }
    });


    /* === RBAC 4-Role Session Auth + Global Fetch Interceptor + Admin Control Panel === */
    const SESS_STORAGE_KEY = "dask_session_v1";
    let daskSession = null;
    let daskPerms = {};
    let adminPermRows = [];
    let adminUsersRows = [];

    function can(permKey) {
      if (!daskSession) return false;
      return Boolean(daskPerms[permKey]);
    }
    function loadStoredSession_() {
      try {
        const raw = sessionStorage.getItem(SESS_STORAGE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed || !parsed.session_token) return null;
        return parsed;
      } catch (_) { return null; }
    }
    function saveStoredSession_(sessObj) {
      daskSession = sessObj;
      daskPerms = (sessObj && sessObj.permissions) || {};
      try {
        if (sessObj) sessionStorage.setItem(SESS_STORAGE_KEY, JSON.stringify(sessObj));
        else sessionStorage.removeItem(SESS_STORAGE_KEY);
      } catch (_) {}
      applyAuthUi_();
    }
    function showLoginOverlay_(errMsg = "") {
      const ov = document.getElementById("loginOverlay");
      const eb = document.getElementById("loginErrBox");
      if (ov) ov.classList.add("open");
      if (eb) {
        if (errMsg) { eb.textContent = errMsg; eb.classList.add("show"); }
        else { eb.textContent = ""; eb.classList.remove("show"); }
      }
    }
    function hideLoginOverlay_() {
      document.getElementById("loginOverlay")?.classList.remove("open");
    }
    function applyAuthUi_() {
      const loggedIn = Boolean(daskSession && daskSession.session_token);
      const pill = document.getElementById("userProfilePill");
      const outBtn = document.getElementById("logoutBtn");
      const mmsLbl = document.getElementById("mmsUserLbl");
      if (loggedIn) {
        const u = daskSession.user || {};
        const txt = `${u.nama || u.username || "User"} • ${u.role || "VIEWER"}`;
        if (pill) { pill.textContent = txt; pill.style.display = "inline-flex"; }
        if (outBtn) outBtn.style.display = "inline-flex";
        if (mmsLbl) mmsLbl.textContent = `${u.username || "User"} (${u.role || "VIEWER"})`;
      } else {
        if (pill) pill.style.display = "none";
        if (outBtn) outBtn.style.display = "none";
        if (mmsLbl) mmsLbl.textContent = "-";
      }
      const isAdminCap = can("kelola_permissions") || can("kelola_users") || can("view_audit_log");
      const ddAdm = document.getElementById("ddAdminPanelItem");
      const mmAdm = document.getElementById("mmsAdminPanelBtn");
      if (ddAdm) ddAdm.style.display = isAdminCap ? "flex" : "none";
      if (mmAdm) mmAdm.style.display = isAdminCap ? "inline-flex" : "none";
      const focBtn = document.getElementById("bmChangeFocusBtn");
      if (focBtn) focBtn.style.display = can("ubah_focus_kab") ? "inline-flex" : "none";
      const delPkg = document.getElementById("bmDeletePkgBtn");
      if (delPkg) delPkg.style.display = can("delete_data") ? "inline-flex" : "none";
    }

    // Intercept fetch() targeting Apps Script Web App to inject session_token automatically
    const _origFetch = window.fetch.bind(window);
    window.fetch = async function(input, init) {
      let urlStr = typeof input === "string" ? input : (input && input.url ? input.url : "");
      if (urlStr && typeof APPS_SCRIPT_WEB_APP_URL === "string" && urlStr.startsWith(APPS_SCRIPT_WEB_APP_URL)) {
        const token = daskSession?.session_token || "";
        const isLoginCall = urlStr.includes("action=login") || (init && typeof init.body === "string" && init.body.includes('"action":"login"'));
        if (token && !isLoginCall) {
          if (init && init.method && String(init.method).toUpperCase() === "POST" && typeof init.body === "string") {
            try {
              const obj = JSON.parse(init.body);
              obj.session_token = token;
              init = { ...init, body: JSON.stringify(obj) };
            } catch (_) {}
          } else {
            try {
              const u = new URL(urlStr);
              u.searchParams.set("session_token", token);
              input = u.toString();
            } catch (_) {}
          }
        }
        const res = await _origFetch(input, init);
        if (!isLoginCall && res.status === 401) {
          saveStoredSession_(null);
          showLoginOverlay_("Sesi Anda berakhir. Silakan login kembali.");
        }
        return res;
      }
      return _origFetch(input, init);
    };

    document.getElementById("loginForm")?.addEventListener("submit", async e => {
      e.preventDefault();
      const u = document.getElementById("loginUsername").value.trim();
      const p = document.getElementById("loginPassword").value;
      const btn = document.getElementById("loginSubmitBtn");
      const eb = document.getElementById("loginErrBox");
      if (eb) eb.classList.remove("show");
      if (btn) { btn.disabled = true; btn.textContent = "Memeriksa..."; }
      try {
        const res = await _origFetch(APPS_SCRIPT_WEB_APP_URL, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({ action: "login", username: u, password: p }),
        });
        const data = await res.json();
        if (!data || !data.ok) {
          showLoginOverlay_(data?.message || "Username atau password salah.");
        } else {
          saveStoredSession_({ session_token: data.session_token, expires_at: data.expires_at, user: data.user, permissions: data.permissions || {} });
          hideLoginOverlay_();
          document.getElementById("loginPassword").value = "";
          showToast(`Selamat datang, ${data.user?.nama || u} (${data.user?.role})`, "success");
          setActiveModule("dashboard", true);
          if (typeof syncFromBackend === "function") syncFromBackend(true);
        }
      } catch (err) {
        showLoginOverlay_("Gagal menghubungi server: " + (err.message || err));
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = "Masuk"; }
      }
    });

    async function performLogout_() {
      try {
        if (daskSession?.session_token) {
          await fetch(APPS_SCRIPT_WEB_APP_URL, {
            method: "POST",
            headers: { "Content-Type": "text/plain;charset=utf-8" },
            body: JSON.stringify({ action: "logout" }),
          });
        }
      } catch (_) {}
      saveStoredSession_(null);
      setActiveModule("evaluasi", false);
      showLoginOverlay_("");
    }
    document.getElementById("logoutBtn")?.addEventListener("click", performLogout_);
    document.getElementById("mmsLogoutBtn")?.addEventListener("click", () => { if (typeof setMobileMenuOpen === "function") setMobileMenuOpen(false); performLogout_(); });

    // Admin Control Panel tabs & handlers
    document.querySelectorAll("[data-admin-tab]").forEach(btn => {
      btn.addEventListener("click", () => {
        const t = btn.dataset.adminTab;
        document.querySelectorAll("[data-admin-tab]").forEach(b => b.classList.toggle("is-active", b === btn));
        document.getElementById("adminTabPerms").style.display = t === "perms" ? "block" : "none";
        document.getElementById("adminTabUsers").style.display = t === "users" ? "block" : "none";
        document.getElementById("adminTabAudit").style.display = t === "audit" ? "block" : "none";
      });
    });

    async function initAdminPanel() {
      await Promise.all([loadAdminPerms_(), loadAdminUsers_(), loadAdminAudit_()]);
    }
    document.getElementById("adminReloadBtn")?.addEventListener("click", initAdminPanel);

    async function loadAdminPerms_() {
      const tb = document.getElementById("adminPermBody");
      if (!tb) return;
      try {
        const u = new URL(APPS_SCRIPT_WEB_APP_URL); u.searchParams.set("action", "get_permissions");
        const data = await parseApiJson(await fetch(u.toString()));
        if (!data.ok) { tb.innerHTML = `<tr><td colspan="5">${escapeHtml(data.message || "Akses ditolak.")}</td></tr>`; return; }
        adminPermRows = Array.isArray(data.items) ? data.items : [];
        let lastGrp = "", html = "";
        adminPermRows.forEach(p => {
          if (p.grup !== lastGrp) { lastGrp = p.grup; html += `<tr class="perm-group-row"><td colspan="5">${escapeHtml(lastGrp)}</td></tr>`; }
          const locked = p.lock === "ADMIN_ONLY_LOCKED";
          html += `<tr data-perm-key="${escapeHtml(p.key)}"><td>${locked ? "🔒 " : ""}${escapeHtml(p.label)}</td>${["ADMIN", "ANALIS", "OPERATOR", "VIEWER"].map(r => `<td><input type="checkbox" class="perm-chk" data-role="${r}" ${p[r] ? "checked" : ""} ${locked ? "disabled" : ""} /></td>`).join("")}</tr>`;
        });
        tb.innerHTML = html;
      } catch (err) { tb.innerHTML = `<tr><td colspan="5">Gagal memuat matriks: ${escapeHtml(err.message || err)}</td></tr>`; }
    }

    document.getElementById("adminSavePermBtn")?.addEventListener("click", async () => {
      const items = [];
      document.querySelectorAll("#adminPermBody tr[data-perm-key]").forEach(tr => {
        const key = tr.dataset.permKey;
        const obj = { key };
        ["ADMIN", "ANALIS", "OPERATOR", "VIEWER"].forEach(r => { obj[r] = Boolean(tr.querySelector(`[data-role="${r}"]`)?.checked); });
        items.push(obj);
      });
      try {
        const data = await parseApiJson(await fetch(APPS_SCRIPT_WEB_APP_URL, {
          method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({ action: "save_permissions", items }),
        }));
        if (!data.ok) throw new Error(data.message || "Gagal menyimpan.");
        showToast("Matriks hak akses berhasil disimpan!", "success");
        await loadAdminPerms_();
      } catch (err) { showToast("Gagal simpan matriks: " + (err.message || err), "error"); }
    });

    document.getElementById("adminResetPermBtn")?.addEventListener("click", async () => {
      if (!confirm("Reset seluruh matriks hak akses ke pengaturan default?")) return;
      try {
        const data = await parseApiJson(await fetch(APPS_SCRIPT_WEB_APP_URL, {
          method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({ action: "reset_permissions" }),
        }));
        if (!data.ok) throw new Error(data.message || "Gagal reset.");
        showToast("Matriks dikembalikan ke default.", "success");
        await loadAdminPerms_();
      } catch (err) { showToast("Gagal reset: " + (err.message || err), "error"); }
    });

    async function loadAdminUsers_() {
      const tb = document.getElementById("adminUsersBody");
      const pBadge = document.getElementById("adminPendingBadge");
      const pCard = document.getElementById("adminPendingCard");
      const pList = document.getElementById("adminPendingList");
      if (!tb) return;
      try {
        const u = new URL(APPS_SCRIPT_WEB_APP_URL); u.searchParams.set("action", "get_users");
        const data = await parseApiJson(await fetch(u.toString()));
        if (!data.ok) { tb.innerHTML = `<tr><td colspan="6">${escapeHtml(data.message || "Akses ditolak.")}</td></tr>`; return; }
        adminUsersRows = Array.isArray(data.items) ? data.items : [];
        const pendings = adminUsersRows.filter(x => x.status === "PENDING");
        if (pBadge) { pBadge.textContent = String(pendings.length); pBadge.style.display = pendings.length ? "inline-flex" : "none"; }
        if (pCard && pList) {
          pCard.classList.toggle("show", pendings.length > 0);
          pList.innerHTML = pendings.map(p => `<div class="pending-row" data-p-user="${escapeHtml(p.username)}">
            <div style="min-width:180px;flex:1;">
              <strong style="font-size:12.5px;">${escapeHtml(p.nama_lengkap)}</strong> <span class="source-pill">@${escapeHtml(p.username)}</span>
              <div style="font-size:11px;color:var(--text-muted);margin-top:2px;">${escapeHtml(p.unit_kerja || "-")}${p.catatan ? " • " + escapeHtml(p.catatan) : ""}</div>
            </div>
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <select class="glass-input p-role-sel" style="min-height:32px;padding:2px 8px;font-size:11.5px;">
                ${["VIEWER","OPERATOR","ANALIS","ADMIN"].map(r => `<option value="${r}" ${p.role === r ? "selected" : ""}>${r}</option>`).join("")}
              </select>
              <button type="button" class="btn-primary-glass p-approve-btn" style="min-height:32px;padding:3px 10px;font-size:11.5px;background:linear-gradient(135deg,#059669,#10b981);">✓ Setujui</button>
              <button type="button" class="btn-danger-glass p-reject-btn" style="min-height:32px;padding:3px 10px;font-size:11.5px;">✕ Tolak</button>
            </div>
          </div>`).join("");
          pList.querySelectorAll(".pending-row").forEach(rowEl => {
            const uname = rowEl.dataset.pUser;
            rowEl.querySelector(".p-approve-btn")?.addEventListener("click", async () => {
              const role = rowEl.querySelector(".p-role-sel")?.value || "VIEWER";
              try {
                const res = await parseApiJson(await fetch(APPS_SCRIPT_WEB_APP_URL, {
                  method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" },
                  body: JSON.stringify({ action: "approve_user", username: uname, role }),
                }));
                if (!res.ok) throw new Error(res.message || "Gagal menyetujui.");
                showToast(`Akun @${uname} disetujui sebagai ${role}!`, "success");
                await loadAdminUsers_();
              } catch (e) { showToast("Gagal: " + (e.message || e), "error"); }
            });
            rowEl.querySelector(".p-reject-btn")?.addEventListener("click", async () => {
              if (!confirm(`Tolak permohonan akun @${uname}?`)) return;
              try {
                const res = await parseApiJson(await fetch(APPS_SCRIPT_WEB_APP_URL, {
                  method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" },
                  body: JSON.stringify({ action: "reject_user", username: uname }),
                }));
                if (!res.ok) throw new Error(res.message || "Gagal menolak.");
                showToast(`Permohonan @${uname} ditolak.`, "success");
                await loadAdminUsers_();
              } catch (e) { showToast("Gagal: " + (e.message || e), "error"); }
            });
          });
        }
        tb.innerHTML = adminUsersRows.map(x => {
          const stLbl = x.status === "PENDING" ? "⏳ Pending" : (x.status === "REJECTED" ? "✕ Ditolak" : (x.is_active ? "Aktif" : "Nonaktif"));
          return `<tr><td><strong>${escapeHtml(x.username)}</strong></td><td style="text-align:left;">${escapeHtml(x.nama_lengkap)}${x.unit_kerja ? `<div style="font-size:10px;color:var(--text-muted);">${escapeHtml(x.unit_kerja)}</div>` : ""}</td><td><span class="bridge-chip">${escapeHtml(x.role)}</span></td><td>${stLbl}</td><td>${escapeHtml(x.last_login || "-")}</td><td><button type="button" class="btn-secondary-glass" style="min-height:28px;padding:2px 8px;font-size:10.5px;" data-edit-usr="${escapeHtml(x.username)}">Edit</button></td></tr>`;
        }).join("");
        tb.querySelectorAll("[data-edit-usr]").forEach(b => b.addEventListener("click", () => {
          const usr = adminUsersRows.find(r => r.username === b.dataset.editUsr);
          if (!usr) return;
          document.getElementById("usrUsernameInp").value = usr.username;
          document.getElementById("usrNamaInp").value = usr.nama_lengkap;
          document.getElementById("usrPassInp").value = "";
          document.getElementById("usrRoleSel").value = usr.role;
          document.getElementById("usrActiveChk").checked = Boolean(usr.is_active);
        }));
      } catch (err) { tb.innerHTML = `<tr><td colspan="6">Gagal memuat user: ${escapeHtml(err.message || err)}</td></tr>`; }
    }

    document.getElementById("usrClearBtn")?.addEventListener("click", () => {
      document.getElementById("usrUsernameInp").value = "";
      document.getElementById("usrNamaInp").value = "";
      document.getElementById("usrPassInp").value = "";
      document.getElementById("usrRoleSel").value = "VIEWER";
      document.getElementById("usrActiveChk").checked = true;
    });

    document.getElementById("usrSaveBtn")?.addEventListener("click", async () => {
      const payload = {
        action: "save_user",
        username: document.getElementById("usrUsernameInp").value.trim(),
        nama_lengkap: document.getElementById("usrNamaInp").value.trim(),
        password: document.getElementById("usrPassInp").value,
        role: document.getElementById("usrRoleSel").value,
        is_active: Boolean(document.getElementById("usrActiveChk").checked),
      };
      if (!payload.username) { showToast("Username wajib diisi.", "warn"); return; }
      try {
        const data = await parseApiJson(await fetch(APPS_SCRIPT_WEB_APP_URL, {
          method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify(payload),
        }));
        if (!data.ok) throw new Error(data.message || "Gagal menyimpan.");
        showToast(`Pengguna '${payload.username}' (${payload.role}) tersimpan!`, "success");
        document.getElementById("usrPassInp").value = "";
        await loadAdminUsers_();
      } catch (err) { showToast("Gagal simpan pengguna: " + (err.message || err), "error"); }
    });

    async function loadAdminAudit_() {
      const tb = document.getElementById("adminAuditBody");
      if (!tb) return;
      try {
        const u = new URL(APPS_SCRIPT_WEB_APP_URL); u.searchParams.set("action", "get_audit_log");
        const data = await parseApiJson(await fetch(u.toString()));
        if (!data.ok) { tb.innerHTML = `<tr><td colspan="5">${escapeHtml(data.message || "Akses ditolak.")}</td></tr>`; return; }
        const items = Array.isArray(data.items) ? data.items : [];
        tb.innerHTML = items.length ? items.map(r => `<tr><td>${escapeHtml(String(r.Waktu || r.Tanggal || r.Timestamp || "-"))}</td><td>${escapeHtml(String(r.Level || "-"))}</td><td>${escapeHtml(String(r.Kode || "-"))}</td><td>${escapeHtml(String(r.Status || r.Aksi || "-"))}</td><td style="text-align:left;max-width:280px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(String(r.Pesan || r.Alasan || r.Detail || "-"))}</td></tr>`).join("") : `<tr><td colspan="5" style="color:var(--text-muted);">Belum ada log aktivitas.</td></tr>`;
      } catch (err) { tb.innerHTML = `<tr><td colspan="5">Gagal memuat log.</td></tr>`; }
    }

    // Boot Auth Check: enforce mandatory login!
    (() => {
      const stored = loadStoredSession_();
      if (stored && stored.session_token) {
        daskSession = stored;
        daskPerms = stored.permissions || {};
        applyAuthUi_();
        hideLoginOverlay_();
      } else {
        applyAuthUi_();
        showLoginOverlay_("");
      }
    })();


    // Segmented Auth Mode Tabs (Masuk | Ajukan Akun) & Show/Hide Password
    document.querySelectorAll("[data-auth-mode]").forEach(btn => {
      btn.addEventListener("click", () => {
        const mode = btn.dataset.authMode;
        document.querySelectorAll("[data-auth-mode]").forEach(b => b.classList.toggle("is-active", b === btn));
        document.getElementById("loginForm").style.display = mode === "login" ? "flex" : "none";
        document.getElementById("reqAccountForm").style.display = mode === "request" ? "flex" : "none";
        document.getElementById("loginErrBox")?.classList.remove("show");
        document.getElementById("loginOkBox")?.classList.remove("show");
      });
    });
    document.querySelectorAll("[data-toggle-pw]").forEach(btn => {
      btn.addEventListener("click", () => {
        const inp = document.getElementById(btn.dataset.togglePw);
        if (!inp) return;
        inp.type = inp.type === "password" ? "text" : "password";
        btn.textContent = inp.type === "password" ? "👁" : "🙈";
      });
    });
    document.getElementById("reqAccountForm")?.addEventListener("submit", async e => {
      e.preventDefault();
      const eb = document.getElementById("loginErrBox");
      const ob = document.getElementById("loginOkBox");
      const btn = document.getElementById("reqSubmitBtn");
      eb?.classList.remove("show"); ob?.classList.remove("show");
      if (btn) { btn.disabled = true; btn.textContent = "Mengirim..."; }
      try {
        const res = await _origFetch(APPS_SCRIPT_WEB_APP_URL, {
          method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({
            action: "request_account",
            username: document.getElementById("reqUsername").value.trim(),
            nama_lengkap: document.getElementById("reqNama").value.trim(),
            unit_kerja: document.getElementById("reqUnit").value.trim(),
            role: document.getElementById("reqRole").value,
            password: document.getElementById("reqPassword").value,
            catatan: document.getElementById("reqCatatan").value.trim(),
          }),
        });
        const data = await res.json();
        if (!data || !data.ok) {
          if (eb) { eb.textContent = data?.message || "Gagal mengirim permohonan."; eb.classList.add("show"); }
        } else {
          if (ob) { ob.textContent = data.message || "Permohonan berhasil dikirim! Menunggu persetujuan Administrator."; ob.classList.add("show"); }
          document.getElementById("reqAccountForm").reset();
        }
      } catch (err) {
        if (eb) { eb.textContent = "Gagal menghubungi server: " + (err.message || err); eb.classList.add("show"); }
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = "Kirim Permohonan Akun"; }
      }
    });

  
    // ========================================================================
    // DASHBOARD EKSEKUTIF INTERAKTIF (L1 - L7) + IMPORT ANGGARAN EXCEL/CSV
    // ========================================================================
    let execDashData = null;
    let execDashViewMode = "gabungan";
    let execDashLevel = "ALL";
    let execDashTableTab = "low_cap";
    let execDashMisi = "ALL";
    let parsedAnggaranPreview = [];

    function fmtRupiahShort_(num) {
      const n = Number(num) || 0;
      if (n === 0) return "Rp 0";
      const abs = Math.abs(n);
      if (abs >= 1e12) return "Rp " + (n / 1e12).toLocaleString("id-ID", { maximumFractionDigits: 2 }) + " T";
      if (abs >= 1e9) return "Rp " + (n / 1e9).toLocaleString("id-ID", { maximumFractionDigits: 2 }) + " M";
      if (abs >= 1e6) return "Rp " + (n / 1e6).toLocaleString("id-ID", { maximumFractionDigits: 1 }) + " Jt";
      return "Rp " + n.toLocaleString("id-ID", { maximumFractionDigits: 0 });
    }

    function parseIndoNumClient_(val) {
      if (val === null || val === undefined || val === "") return null;
      if (typeof val === "number") return Number.isFinite(val) ? val : null;
      let s = String(val).trim();
      if (!s || s === "-" || s.toUpperCase() === "N/A") return null;
      s = s.replace(/rp\.?/gi, "").replace(/\s+/g, "").replace(/%$/, "");
      const hasComma = s.includes(","), hasDot = s.includes(".");
      if (hasComma && hasDot) {
        if (s.lastIndexOf(",") > s.lastIndexOf(".")) s = s.replace(/\./g, "").replace(",", ".");
        else s = s.replace(/,/g, "");
      } else if (hasComma) {
        const parts = s.split(",");
        if (parts.length === 2 && parts[1].length <= 2) s = s.replace(",", ".");
        else s = s.replace(/,/g, "");
      } else if (hasDot) {
        const parts = s.split(".");
        if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3 && Number(parts[0]) >= 1)) s = s.replace(/\./g, "");
      }
      const n = Number(s);
      return Number.isFinite(n) ? n : null;
    }

    function canManageAnggaran_() {
      try {
        if (typeof daskSession !== "undefined" && daskSession?.user?.role === "ADMIN") return true;
        if (typeof daskSession !== "undefined" && daskSession?.permissions && "kelola_anggaran" in daskSession.permissions) {
          return Boolean(daskSession.permissions.kelola_anggaran);
        }
      } catch (_) {}
      return false;
    }

    let _dashFilterToastTimer = 0;
    function notifyDashFilterChange_(label, targetId) {
      const toast = document.getElementById("dashFilterToast");
      const text = document.getElementById("dashFilterToastText");
      if (toast && text) {
        text.textContent = label;
        toast.classList.add("show");
        clearTimeout(_dashFilterToastTimer);
        _dashFilterToastTimer = setTimeout(() => toast.classList.remove("show"), 1350);
      }
      const targets = targetId ? [document.getElementById(targetId)] : [
        document.getElementById("dashKpiGrid"),
        document.getElementById("dashBarList"),
        document.getElementById("dashScatterWrap"),
        document.getElementById("dashTableWrap"),
      ];
      targets.forEach(el => {
        if (!el) return;
        el.classList.remove("is-filter-flash");
        void el.offsetWidth;
        el.classList.add("is-filter-flash");
      });
    }

    async function initExecDashboard(forceFresh = false) {
      const panelEl = document.getElementById("dashboardPanel");
      if (panelEl) panelEl.classList.add("is-fetching");
      const impBtn = document.getElementById("dashOpenAnggaranImportBtn");
      if (impBtn) impBtn.style.display = canManageAnggaran_() ? "" : "none";
      const yrBadge = document.getElementById("dashTahunBadge");
      if (yrBadge) yrBadge.textContent = String(activeTahun);

      try {
        const u = new URL(APPS_SCRIPT_WEB_APP_URL);
        u.searchParams.set("action", "get_exec_dashboard");
        u.searchParams.set("tahun", String(activeTahun));
        u.searchParams.set("misi", execDashMisi || "ALL");
        if (forceFresh) u.searchParams.set("fresh", "1");
        const res = await fetch(u.toString());
        const data = await parseApiJson(res);
        if (!data || !data.ok) throw new Error(data?.message || "Gagal memuat Dashboard");
        execDashData = data;
      } catch (err) {
        execDashData = buildExecDashboardFallback_();
        const sub = document.getElementById("dashSubText");
        if (sub) sub.textContent = "Menampilkan ringkasan lokal • " + (err.message || "Belum tersambung backend terbaru");
      }
      if (panelEl) panelEl.classList.remove("is-fetching");
      renderExecDashboard_();
    }

    function buildExecDashboardFallback_() {
      const tRows = Array.isArray(window.tujuanData) ? window.tujuanData : [];
      const sRows = Array.isArray(window.sasaranData) ? window.sasaranData : [];
      const levels = [
        { level: "Tujuan", code: "L1", item_count: tRows.length, avg_capaian: null, avg_skor_ai: null, pagu_aktif: 0, realisasi_anggaran: 0, serapan_pct: null, anggaran_rows: 0 },
        { level: "Sasaran", code: "L2", item_count: sRows.length, avg_capaian: null, avg_skor_ai: null, pagu_aktif: 0, realisasi_anggaran: 0, serapan_pct: null, anggaran_rows: 0 },
        { level: "Urusan", code: "L3", item_count: 0, avg_capaian: null, avg_skor_ai: null, pagu_aktif: 0, realisasi_anggaran: 0, serapan_pct: null, anggaran_rows: 0 },
        { level: "Bidang Urusan", code: "L4", item_count: 0, avg_capaian: null, avg_skor_ai: null, pagu_aktif: 0, realisasi_anggaran: 0, serapan_pct: null, anggaran_rows: 0 },
        { level: "Program", code: "L5", item_count: 0, avg_capaian: null, avg_skor_ai: null, pagu_aktif: 0, realisasi_anggaran: 0, serapan_pct: null, anggaran_rows: 0 },
        { level: "Kegiatan", code: "L6", item_count: 0, avg_capaian: null, avg_skor_ai: null, pagu_aktif: 0, realisasi_anggaran: 0, serapan_pct: null, anggaran_rows: 0 },
        { level: "Sub Kegiatan", code: "L7", item_count: 0, avg_capaian: null, avg_skor_ai: null, pagu_aktif: 0, realisasi_anggaran: 0, serapan_pct: null, anggaran_rows: 0 },
      ];
      return {
        ok: true, tahun: activeTahun, focus_kab: "Banggai Kepulauan",
        has_anggaran: false, has_budget_scatter: false,
        kpi: { avg_capaian: null, capaian_yoy_delta: null, avg_skor_ai: null, ai_review_count: 0, pagu_aktif: 0, realisasi_anggaran: 0, serapan_pct: null, budget_source_level: null, bench_total: 0, bench_top3: 0, bench_mid: 0, bench_low: 0, active_levels: levels.filter(l => l.item_count > 0).length, total_levels: 7, filled_ind: 0, total_ind: 0 },
        levels, misi_options: [], drilldown: [], scatter: [], priority_low_capaian: [], priority_low_ai: [], anggaran_count: 0, anggaran_sample: []
      };
    }

    function renderExecDashboard_() {
      const d = execDashData;
      if (!d) return;
      const k = d.kpi || {};
      const fk = document.getElementById("dashFocusKabBadge"); if (fk) fk.textContent = d.focus_kab || "Banggai Kepulauan";
      const yrB = document.getElementById("dashTahunBadge"); if (yrB) yrB.textContent = String(d.tahun || activeTahun);

      // Populate Misi filter safely
      const mSel = document.getElementById("dashMisiSelect");
      if (mSel && Array.isArray(d.misi_options)) {
        const opts = `<option value="ALL">Semua Misi</option>` + d.misi_options.map(m => `<option value="${escapeHtml(m.kode)}">Misi ${escapeHtml(m.kode)}: ${escapeHtml((m.nama || "").slice(0, 42))}</option>`).join("");
        if (mSel.innerHTML !== opts) { mSel.innerHTML = opts; mSel.value = execDashMisi || "ALL"; }
      }

      // KPI 1: Capaian Indikator
      const capEl = document.getElementById("dashKpiCapaian"), capMeta = document.getElementById("dashKpiCapaianMeta"), capBar = document.getElementById("dashKpiCapaianBar");
      if (capEl) capEl.textContent = k.avg_capaian !== null && k.avg_capaian !== undefined ? k.avg_capaian + "%" : "N/A";
      if (capMeta) {
        const delta = k.capaian_yoy_delta;
        capMeta.innerHTML = delta !== null && delta !== undefined
          ? `<span class="dash-pill ${delta >= 0 ? "" : "bad"}">${delta >= 0 ? "▲ +" : "▼ "}${delta}% YoY</span>`
          : `<span>Rata-rata Tujuan &amp; Sasaran</span>`;
      }
      if (capBar) capBar.style.width = `${Math.max(0, Math.min(100, Number(k.avg_capaian) || 0))}%`;

      // KPI 2: Serapan Anggaran
      const serEl = document.getElementById("dashKpiSerapan"), serMeta = document.getElementById("dashKpiSerapanMeta"), serBar = document.getElementById("dashKpiSerapanBar");
      if (d.has_anggaran && k.pagu_aktif > 0) {
        if (serEl) serEl.textContent = (k.serapan_pct !== null ? k.serapan_pct + "%" : "0%");
        if (serMeta) serMeta.innerHTML = `<span>${fmtRupiahShort_(k.realisasi_anggaran)} / ${fmtRupiahShort_(k.pagu_aktif)}</span><span class="dash-pill muted">${escapeHtml(k.budget_source_level || "")}</span>`;
        if (serBar) serBar.style.width = `${Math.max(0, Math.min(100, Number(k.serapan_pct) || 0))}%`;
      } else {
        if (serEl) serEl.textContent = "—";
        if (serMeta) serMeta.innerHTML = `<span class="dash-pill muted">Sheet Anggaran kosong</span>`;
        if (serBar) serBar.style.width = "0%";
      }

      // KPI 3: Skor AI
      const aiEl = document.getElementById("dashKpiAi"), aiMeta = document.getElementById("dashKpiAiMeta"), aiBar = document.getElementById("dashKpiAiBar");
      const aiPct = k.avg_skor_ai !== null && k.avg_skor_ai !== undefined ? Math.round(k.avg_skor_ai * 100) : null;
      if (aiEl) aiEl.textContent = k.avg_skor_ai !== null && k.avg_skor_ai !== undefined ? k.avg_skor_ai.toFixed(2) : "N/A";
      if (aiMeta) aiMeta.innerHTML = k.ai_review_count > 0 ? `<span class="dash-pill warn">${k.ai_review_count} Perlu Review</span>` : `<span class="dash-pill">Semua selaras</span>`;
      if (aiBar) aiBar.style.width = `${aiPct ?? 0}%`;

      // KPI 4: Benchmark Sulteng
      const bEl = document.getElementById("dashKpiBench"), bMeta = document.getElementById("dashKpiBenchMeta"), bBar = document.getElementById("dashKpiBenchBar");
      if (k.bench_total > 0) {
        if (bEl) bEl.textContent = `${k.bench_top3}/${k.bench_total}`;
        if (bMeta) bMeta.innerHTML = `<span>Top 3 • Mid ${k.bench_mid} • Low ${k.bench_low}</span>`;
        if (bBar) bBar.style.width = `${Math.round((k.bench_top3 / k.bench_total) * 100)}%`;
      } else {
        if (bEl) bEl.textContent = "—";
        if (bMeta) bMeta.innerHTML = `<span>Belum ada data ${escapeHtml(String(d.tahun))}</span>`;
        if (bBar) bBar.style.width = "0%";
      }

      // KPI 5: Kesiapan L1-L7
      const lvEl = document.getElementById("dashKpiLevels"), lvMeta = document.getElementById("dashKpiLevelsMeta"), lvBar = document.getElementById("dashKpiLevelsBar");
      if (lvEl) lvEl.textContent = `${k.active_levels || 0}/${k.total_levels || 7}`;
      const audSum = d.audit_indikator_summary || {};
      const wajibOk = typeof audSum.lengkap_wajib === "number" ? audSum.lengkap_wajib : null;
      const wajibTot = typeof audSum.total_wajib === "number" ? audSum.total_wajib : 5;
      if (lvEl && wajibOk !== null) lvEl.textContent = `${wajibOk}/${wajibTot} Wajib`;
      if (lvMeta) lvMeta.innerHTML = `<span>${k.filled_ind || 0}/${k.total_ind || 0} indikator berdata capaian</span>`;
      if (lvBar) lvBar.style.width = `${wajibOk !== null ? Math.round((wajibOk / (wajibTot || 5)) * 100) : Math.round(((k.active_levels || 0) / (k.total_levels || 7)) * 100)}%`;

      renderDashDrilldown_(d);
      renderDashScatter_(d);
      renderDashTable_(d);
    }

    function gradIndikator_(val) {
      const v = Number(val);
      if (!Number.isFinite(v)) return "linear-gradient(90deg,#94a3b8,#cbd5e1)";
      if (v >= 85) return "linear-gradient(90deg,#059669,#10b981,#2dd4bf)";
      if (v >= 70) return "linear-gradient(90deg,#0284c7,#0ea5e9,#38bdf8)";
      if (v >= 50) return "linear-gradient(90deg,#d97706,#f59e0b,#fbbf24)";
      return "linear-gradient(90deg,#dc2626,#ef4444,#f87171)";
    }
    function accentIndikator_(val) {
      const v = Number(val);
      if (!Number.isFinite(v)) return "#94a3b8";
      if (v >= 85) return "#10b981";
      if (v >= 70) return "#0ea5e9";
      if (v >= 50) return "#f59e0b";
      return "#ef4444";
    }
    function gradAnggaran_(val) {
      const v = Number(val);
      if (!Number.isFinite(v)) return "linear-gradient(90deg,#94a3b8,#cbd5e1)";
      if (v > 100) return "linear-gradient(90deg,#d97706,#dc2626)";
      if (v >= 75) return "linear-gradient(90deg,#0369a1,#0ea5e9,#38bdf8)";
      if (v >= 45) return "linear-gradient(90deg,#0284c7,#38bdf8,#7dd3fc)";
      return "linear-gradient(90deg,#d97706,#f59e0b)";
    }
    function gradAi_(val) {
      const v = Number(val);
      if (!Number.isFinite(v)) return "linear-gradient(90deg,#94a3b8,#cbd5e1)";
      if (v >= 80) return "linear-gradient(90deg,#6d28d9,#8b5cf6,#c084fc)";
      return "linear-gradient(90deg,#d97706,#f59e0b,#fbbf24)";
    }

    function renderDashDrilldown_(d) {
      const pillsEl = document.getElementById("dashLevelPills");
      const listEl = document.getElementById("dashBarList");
      if (!listEl || !pillsEl) return;

      const levels = d.levels || [];
      pillsEl.innerHTML = `<button type="button" data-dl="ALL" class="${execDashLevel === "ALL" ? "is-active" : ""}">Semua L1–L7</button>` +
        levels.filter(l => l.item_count > 0 || l.anggaran_rows > 0).map(l => `<button type="button" data-dl="${escapeHtml(l.level)}" class="${execDashLevel === l.level ? "is-active" : ""}">${escapeHtml(l.code)}</button>`).join("");
      pillsEl.querySelectorAll("button").forEach(b => b.addEventListener("click", () => { execDashLevel = b.dataset.dl; renderDashDrilldown_(d); notifyDashFilterChange_(execDashLevel === "ALL" ? "Drill-Down: Semua Level L1–L7" : `Drill-Down: ${execDashLevel}`, "dashBarList"); }));

      const showInd = execDashViewMode !== "anggaran";
      const showAng = execDashViewMode !== "indikator";

      if (execDashLevel === "ALL") {
        listEl.innerHTML = levels.map(l => {
          const cap = l.avg_capaian, ser = l.serapan_pct, ai = l.avg_skor_ai !== null && l.avg_skor_ai !== undefined ? Math.round(l.avg_skor_ai * 100) : null;
          const empty = l.item_count === 0 && l.anggaran_rows === 0;
          return `<div class="dash-bar-row" style="--row-accent:${empty ? "#94a3b8" : accentIndikator_(cap)};" data-jump-level="${escapeHtml(l.level)}">
            <div class="dash-bar-label">
              <span class="dash-bar-name"><span class="dash-pill ${empty ? "muted" : ""}">${escapeHtml(l.code)}</span> ${escapeHtml(l.level)}</span>
              <span style="font-size:11px;color:var(--text-muted);white-space:nowrap;">${empty ? "Siap diisi" : `${l.item_count} item${l.anggaran_rows ? ` • ${fmtRupiahShort_(l.pagu_aktif)}` : ""}`}</span>
            </div>
            <div class="dash-bar-tracks">
              ${showInd ? `<div class="dash-track-line"><span>Indikator</span><div class="dash-track"><span style="width:${Math.max(0, Math.min(100, cap || 0))}%;background:${gradIndikator_(cap)};"></span></div><strong style="text-align:right;">${cap !== null ? cap + "%" : "—"}</strong></div>` : ""}
              ${showAng ? `<div class="dash-track-line"><span>Anggaran</span><div class="dash-track"><span style="width:${Math.max(0, Math.min(100, ser || 0))}%;background:${gradAnggaran_(ser)};"></span></div><strong style="text-align:right;">${ser !== null ? ser + "%" : "—"}</strong></div>` : ""}
              <div class="dash-track-line"><span>Skor AI</span><div class="dash-track"><span style="width:${ai ?? 0}%;background:${gradAi_(ai)};"></span></div><strong style="text-align:right;">${ai !== null ? ai + "%" : "—"}</strong></div>
            </div>
          </div>`;
        }).join("");
        listEl.querySelectorAll("[data-jump-level]").forEach(row => row.addEventListener("click", () => {
          const lv = row.dataset.jumpLevel;
          const found = levels.find(x => x.level === lv);
          if (found && (found.item_count > 0 || found.anggaran_rows > 0)) { execDashLevel = lv; renderDashDrilldown_(d); }
          else { showToast(`Level ${lv} siap dihubungkan. Tambahkan sheet/data ${lv} di Spreadsheet saat sudah tersedia.`, "info"); }
        }));
      } else {
        const items = (d.drilldown || []).filter(it => it.level === execDashLevel);
        if (!items.length) {
          listEl.innerHTML = `<div class="dash-empty">Belum ada item di level ${escapeHtml(execDashLevel)}.</div>`;
          return;
        }
        listEl.innerHTML = items.map(it => {
          const cap = it.capaian_pct, ser = it.serapan_pct, ai = it.skor_ai !== null && it.skor_ai !== undefined ? Math.round(it.skor_ai * 100) : null;
          return `<div class="dash-bar-row" style="--row-accent:${accentIndikator_(cap)};" data-open-lvl="${escapeHtml(it.level)}" data-open-kode="${escapeHtml(it.kode)}">
            <div class="dash-bar-label">
              <span class="dash-bar-name"><strong>[${escapeHtml(it.kode)}]</strong> ${escapeHtml(it.nama)}</span>
              <span class="dash-pill ${it.perlu_review ? "warn" : ""}">${it.perlu_review ? "Review" : escapeHtml(it.level_code)}</span>
            </div>
            <div class="dash-bar-tracks">
              ${showInd ? `<div class="dash-track-line"><span>Indikator</span><div class="dash-track"><span style="width:${Math.max(0, Math.min(100, cap || 0))}%;background:${gradIndikator_(cap)};"></span></div><strong style="text-align:right;">${cap !== null ? cap + "%" : "—"}</strong></div>` : ""}
              ${showAng ? `<div class="dash-track-line"><span>Anggaran</span><div class="dash-track"><span style="width:${Math.max(0, Math.min(100, ser || 0))}%;background:${gradAnggaran_(ser)};"></span></div><strong style="text-align:right;">${ser !== null ? ser + "%" : "—"}</strong></div>` : ""}
              <div class="dash-track-line"><span>Skor AI</span><div class="dash-track"><span style="width:${ai ?? 0}%;background:${gradAi_(ai)};"></span></div><strong style="text-align:right;">${ai !== null ? ai + "%" : "—"}</strong></div>
            </div>
          </div>`;
        }).join("");
        listEl.querySelectorAll("[data-open-lvl]").forEach(row => row.addEventListener("click", () => {
          const lv = row.dataset.openLvl;
          if (lv === "Tujuan" || lv === "Sasaran") {
            setActiveModule("evaluasi", false);
            setHierarchyLevel(lv, true);
          }
        }));
      }
    }

    function renderDashScatter_(d) {
      const wrap = document.getElementById("dashScatterWrap");
      const title = document.getElementById("dashScatterTitle");
      const sub = document.getElementById("dashScatterSub");
      const badge = document.getElementById("dashScatterBadge");
      const tip = document.getElementById("dashScatterTooltip");
      if (!wrap) return;

      const useBudget = Boolean(d.has_budget_scatter);
      const pts = (d.scatter || []).filter(p => useBudget ? (p.serapan_pct !== null && p.capaian_pct !== null) : (p.skor_ai !== null && p.capaian_pct !== null));
      if (title) title.textContent = useBudget ? "Kuadran Capaian vs Serapan Anggaran" : "Kuadran Capaian vs Skor AI";
      if (sub) sub.textContent = useBudget ? "Sumbu X: Serapan (%) • Sumbu Y: Capaian Indikator (%)" : "Sumbu X: Skor Kesesuaian AI (%) • Sumbu Y: Capaian Indikator (%)";
      if (badge) { badge.textContent = useBudget ? "Anggaran + Kinerja" : "Mode AI"; badge.className = "dash-pill " + (useBudget ? "" : "muted"); }

      if (!pts.length) {
        wrap.innerHTML = `<div class="dash-empty">Belum ada titik data lengkap untuk grafik kuadran tahun ${escapeHtml(String(d.tahun))}.</div>`;
        return;
      }

      const W = 420, H = 265, PL = 42, PR = 16, PT = 16, PB = 34;
      const pw = W - PL - PR, ph = H - PT - PB;
      const maxX = Math.max(100, ...pts.map(p => Number(useBudget ? p.serapan_pct : p.skor_ai) || 0));
      const maxY = Math.max(100, ...pts.map(p => Number(p.capaian_pct) || 0));
      const sx = v => PL + (Math.max(0, v) / maxX) * pw;
      const sy = v => PT + ph - (Math.max(0, v) / maxY) * ph;
      const mx = sx(80), my = sy(80);

      const circles = pts.map((p, i) => {
        const xv = Number(useBudget ? p.serapan_pct : p.skor_ai) || 0;
        const yv = Number(p.capaian_pct) || 0;
        const color = (xv >= 80 && yv >= 80) ? "#0f766e" : ((xv >= 80 && yv < 80) ? "#dc2626" : ((xv < 80 && yv >= 80) ? "#0284c7" : "#d97706"));
        return `<circle cx="${sx(xv).toFixed(1)}" cy="${sy(yv).toFixed(1)}" r="6" fill="${color}" fill-opacity="0.82" stroke="#fff" stroke-width="1.5" style="cursor:pointer;" data-sidx="${i}" />`;
      }).join("");

      wrap.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Peta Kuadran">
        <rect x="${PL}" y="${PT}" width="${pw}" height="${ph}" rx="6" fill="rgba(148,163,184,0.08)" stroke="rgba(148,163,184,0.28)" />
        <line x1="${mx}" y1="${PT}" x2="${mx}" y2="${PT + ph}" stroke="rgba(148,163,184,0.45)" stroke-dasharray="4 3" />
        <line x1="${PL}" y1="${my}" x2="${PL + pw}" y2="${my}" stroke="rgba(148,163,184,0.45)" stroke-dasharray="4 3" />
        <text x="${PL + 6}" y="${PT + 13}" font-size="9" fill="#0284c7" font-weight="700">Efisien</text>
        <text x="${W - PR - 44}" y="${PT + 13}" font-size="9" fill="#0f766e" font-weight="700">Optimal</text>
        <text x="${PL + 6}" y="${PT + ph - 6}" font-size="9" fill="#d97706" font-weight="700">Stagnan</text>
        <text x="${W - PR - 52}" y="${PT + ph - 6}" font-size="9" fill="#dc2626" font-weight="700">${useBudget ? "Boros" : "Review AI"}</text>
        ${circles}
        <text x="${PL - 6}" y="${PT + 8}" font-size="9" fill="currentColor" opacity="0.6" text-anchor="end">${Math.round(maxY)}%</text>
        <text x="${PL - 6}" y="${PT + ph}" font-size="9" fill="currentColor" opacity="0.6" text-anchor="end">0%</text>
        <text x="${PL + pw / 2}" y="${H - 8}" font-size="10" fill="currentColor" opacity="0.7" text-anchor="middle">${useBudget ? "Serapan Anggaran (%)" : "Skor Kesesuaian AI (%)"}</text>
      </svg>`;
      wrap.querySelectorAll("circle[data-sidx]").forEach(c => {
        const show = () => {
          const p = pts[Number(c.dataset.sidx)];
          if (!p || !tip) return;
          tip.innerHTML = `<strong>[${escapeHtml(p.level_code)} ${escapeHtml(p.kode)}]</strong> ${escapeHtml(p.nama)} • Capaian <strong>${p.capaian_pct}%</strong> • ${useBudget ? `Serapan <strong>${p.serapan_pct}%</strong>` : `Skor AI <strong>${p.skor_ai}%</strong>`}`;
        };
        c.addEventListener("mouseenter", show);
        c.addEventListener("click", show);
      });
    }

    function dtMeterHtml_(val, gradFn, suffix = "%") {
      if (val === null || val === undefined || !Number.isFinite(Number(val))) return `<span style="color:var(--text-muted);">—</span>`;
      const n = Number(val);
      const w = Math.max(0, Math.min(100, suffix === "%" ? n : n * 100));
      const lbl = suffix === "%" ? `${n}%` : n.toFixed(2);
      return `<div class="dt-meter"><div class="dt-meter-track"><span class="dt-meter-fill" style="width:${w}%;background:${gradFn(suffix === "%" ? n : n * 100)};"></span></div><span class="dt-meter-val">${lbl}</span></div>`;
    }

    function renderDashTable_(d) {
      const wrap = document.getElementById("dashTableWrap");
      const badge = document.getElementById("dashTableCountBadge");
      if (!wrap) return;
      if (execDashTableTab === "low_cap") {
        const rows = d.priority_low_capaian || [];
        if (badge) badge.textContent = `${rows.length} item`;
        if (!rows.length) { wrap.innerHTML = `<div class="dash-empty">Tidak ada item dengan capaian di bawah 70% untuk tahun ${escapeHtml(String(d.tahun))}. 🎉</div>`; return; }
        wrap.innerHTML = `<table class="dash-table"><thead><tr><th>Level</th><th>Kode</th><th>Uraian</th><th>Capaian Indikator</th><th>Serapan Anggaran</th><th>Skor AI</th></tr></thead><tbody>` +
          rows.map(r => `<tr><td><span class="dash-pill muted">${escapeHtml(r.level_code)}</span></td><td><span class="dt-code-chip">${escapeHtml(r.kode)}</span></td><td class="dt-title-cell">${escapeHtml(r.nama)}</td><td>${dtMeterHtml_(r.capaian_pct, gradIndikator_, "%")}</td><td>${dtMeterHtml_(r.serapan_pct, gradAnggaran_, "%")}</td><td>${dtMeterHtml_(r.skor_ai, gradAi_, "")}</td></tr>`).join("") + `</tbody></table>`;
      } else if (execDashTableTab === "low_ai") {
        const rows = d.priority_low_ai || [];
        if (badge) badge.textContent = `${rows.length} item`;
        if (!rows.length) { wrap.innerHTML = `<div class="dash-empty">Semua item yang sudah dievaluasi memiliki Skor AI &ge; 0.80.</div>`; return; }
        wrap.innerHTML = `<table class="dash-table"><thead><tr><th>Level</th><th>Kode</th><th>Uraian</th><th>Skor AI</th><th>Capaian Indikator</th><th>Status AI</th></tr></thead><tbody>` +
          rows.map(r => `<tr><td><span class="dash-pill muted">${escapeHtml(r.level_code)}</span></td><td><span class="dt-code-chip">${escapeHtml(r.kode)}</span></td><td class="dt-title-cell">${escapeHtml(r.nama)}</td><td>${dtMeterHtml_(r.skor_ai, gradAi_, "")}</td><td>${dtMeterHtml_(r.capaian_pct, gradIndikator_, "%")}</td><td><span class="dash-pill warn">${escapeHtml(r.status_ai || "REVIEW")}</span></td></tr>`).join("") + `</tbody></table>`;
      } else if (execDashTableTab === "levels") {
        const rows = d.levels || [];
        if (badge) badge.textContent = `${rows.filter(l => l.item_count > 0 || l.anggaran_rows > 0).length}/${rows.length} aktif`;
        wrap.innerHTML = `<table class="dash-table"><thead><tr><th>Level</th><th>Sheet</th><th>Jumlah</th><th>Avg Capaian</th><th>Pagu Aktif</th><th>Realisasi</th><th>Serapan</th><th>Skor AI</th></tr></thead><tbody>` +
          rows.map(l => `<tr><td><strong>${escapeHtml(l.code)}</strong> <span style="color:var(--text-secondary);">${escapeHtml(l.level)}</span></td><td><span class="dash-pill ${l.sheet_exists ? "" : "muted"}">${l.sheet_exists ? "✓ Siap" : "Belum Ada"}</span></td><td><strong>${l.item_count}</strong></td><td>${dtMeterHtml_(l.avg_capaian, gradIndikator_, "%")}</td><td>${l.pagu_aktif > 0 ? `<strong>${fmtRupiahShort_(l.pagu_aktif)}</strong>` : "—"}</td><td>${l.realisasi_anggaran > 0 ? fmtRupiahShort_(l.realisasi_anggaran) : "—"}</td><td>${dtMeterHtml_(l.serapan_pct, gradAnggaran_, "%")}</td><td>${dtMeterHtml_(l.avg_skor_ai, gradAi_, "")}</td></tr>`).join("") + `</tbody></table>`;
      } else if (execDashTableTab === "audit_ind") {
        const rows = d.levels || [];
        const sum = d.audit_indikator_summary || {};
        const wajibRows = rows.filter(l => l.ind_wajib);
        const lengkapWajib = typeof sum.lengkap_wajib === "number" ? sum.lengkap_wajib : wajibRows.filter(l => l.audit_status === "LENGKAP").length;
        const totalWajib = typeof sum.total_wajib === "number" ? sum.total_wajib : wajibRows.length;
        const brokenTot = typeof sum.total_broken_fk === "number" ? sum.total_broken_fk : rows.reduce((s, l) => s + (Number(l.fk_broken) || 0), 0);
        if (badge) badge.textContent = `${lengkapWajib}/${totalWajib} wajib lengkap${brokenTot > 0 ? ` · ${brokenTot} FK putus` : ""}`;
        const viewMap = { L1: "tujuan", L2: "sasaran", L3: "urusan", L4: "bidang_urusan", L5: "program", L6: "kegiatan", L7: "sub_kegiatan" };
        wrap.innerHTML = `<table class="dash-table"><thead><tr><th>Level</th><th>Sifat</th><th>Terisi</th><th>Kelengkapan</th><th>Cek FK</th><th>Relasi Cascading</th><th>Status Audit</th><th>Aksi</th></tr></thead><tbody>` +
          rows.map(l => {
            const pct = typeof l.ind_pct === "number" ? l.ind_pct : (l.item_count > 0 && typeof l.ind_filled === "number" ? Math.round((l.ind_filled / l.item_count) * 1000) / 10 : null);
            const filledTxt = typeof l.ind_filled === "number" ? `${l.ind_filled} / ${l.item_count}` : `— / ${l.item_count}`;
            const sifatPill = l.ind_wajib ? `<span class="dash-pill">Wajib</span>` : `<span class="dash-pill muted">Opsional</span>`;
            const fkBroken = Number(l.fk_broken) || 0;
            const fkValid = Number(l.fk_valid) || 0;
            const fkTxt = (fkBroken > 0)
              ? `<span class="dash-pill warn">⚠ ${fkBroken} putus</span>`
              : (fkValid > 0 ? `<span class="dash-pill">✓ ${fkValid} valid</span>` : `<span style="color:var(--text-muted);">—</span>`);
            const relTxt = l.relasi_count > 0
              ? `<strong>${l.relasi_count}</strong> <span style="color:var(--text-muted);font-size:11px;">(${escapeHtml(l.relasi_label || "")})</span>`
              : (l.relasi_label ? `<span style="color:var(--text-muted);font-size:11px;">0 (${escapeHtml(l.relasi_label)})</span>` : `<span style="color:var(--text-muted);">—</span>`);
            const st = l.audit_status || (pct === 100 ? "LENGKAP" : (l.ind_wajib ? "PRIORITAS" : "OPSIONAL"));
            const stPill = st === "LENGKAP" ? `<span class="dash-pill">✓ Lengkap</span>`
              : st === "BROKEN_FK" ? `<span class="dash-pill warn">⚠ Cek FK</span>`
              : st === "PRIORITAS" ? `<span class="dash-pill warn">⚠ Prioritas</span>`
              : `<span class="dash-pill muted">○ Opsional</span>`;
            const targetView = viewMap[l.code] || "";
            const btn = l.code === "L3" ? `<span class="dash-pill muted" title="Tab L3 disembunyikan dari navigasi Perencanaan">Disembunyikan</span>` : (targetView ? `<button type="button" class="btn-secondary-glass dash-audit-jump" data-jump-level="${escapeHtml(targetView)}" style="padding:4px 10px;font-size:11px;white-space:nowrap;">Buka ${escapeHtml(l.code)}</button>` : "—");
            return `<tr><td><strong>${escapeHtml(l.code)}</strong> <span style="color:var(--text-secondary);">${escapeHtml(l.level)}</span></td><td>${sifatPill}</td><td><strong>${escapeHtml(filledTxt)}</strong></td><td>${dtMeterHtml_(pct, st === "LENGKAP" ? gradIndikator_ : gradAi_, "%")}</td><td>${fkTxt}</td><td>${relTxt}</td><td>${stPill}</td><td>${btn}</td></tr>`;
          }).join("") + `</tbody></table>`;
        wrap.querySelectorAll(".dash-audit-jump").forEach(btn => btn.addEventListener("click", () => {
          const lv = btn.dataset.jumpLevel;
          if (!lv) return;
          const navBtn = document.querySelector(`[data-plan-tab="${lv}"], [data-tab="${lv}"], [data-subtab="${lv}"]`);
          if (navBtn) { navBtn.click(); }
          else if (typeof switchMainTab === "function") { switchMainTab("perencanaan"); }
        }));
      } else {
        const rows = d.anggaran_sample || [];
        if (badge) badge.textContent = `${rows.length} baris`;
        if (!rows.length) {
          wrap.innerHTML = `<div class="dash-empty">Sheet <strong>Anggaran</strong> masih kosong (header siap isi). ${canManageAnggaran_() ? `Klik <strong>📥 Import Anggaran</strong> di atas untuk paste dari Excel/CSV.` : ""}</div>`;
          return;
        }
        wrap.innerHTML = `<table class="dash-table"><thead><tr><th>Level</th><th>Kode</th><th>Nama / Uraian</th><th>OPD</th><th>Pagu Aktif</th><th>Realisasi</th><th>Serapan</th></tr></thead><tbody>` +
          rows.map(a => `<tr><td><span class="dash-pill muted">${escapeHtml(a.level)}</span></td><td><span class="dt-code-chip">${escapeHtml(a.kode_owner)}</span></td><td class="dt-title-cell">${escapeHtml(a.nama_owner || "-")}</td><td>${escapeHtml(a.opd || "-")}</td><td><strong>${fmtRupiahShort_(a.pagu_aktif)}</strong></td><td>${fmtRupiahShort_(a.realisasi_anggaran)}</td><td>${dtMeterHtml_(a.serapan_pct, gradAnggaran_, "%")}</td></tr>`).join("") + `</tbody></table>`;
      }
    }

    // Dashboard listeners
    document.querySelectorAll("#dashViewModeSeg button").forEach(b => b.addEventListener("click", () => {
      execDashViewMode = b.dataset.dashMode;
      document.querySelectorAll("#dashViewModeSeg button").forEach(x => x.classList.toggle("is-active", x === b));
      if (execDashData) renderDashDrilldown_(execDashData);
      notifyDashFilterChange_(`Mode tampilan: ${b.textContent.trim()}`, "dashBarList");
    }));
    document.querySelectorAll("#dashTableSeg button").forEach(b => b.addEventListener("click", () => {
      execDashTableTab = b.dataset.dashTab;
      document.querySelectorAll("#dashTableSeg button").forEach(x => x.classList.toggle("is-active", x === b));
      if (execDashData) renderDashTable_(execDashData);
      notifyDashFilterChange_(`Tabel: ${b.textContent.trim()}`, "dashTableWrap");
    }));
    document.getElementById("dashMisiSelect")?.addEventListener("change", e => { execDashMisi = e.target.value || "ALL"; notifyDashFilterChange_(execDashMisi === "ALL" ? "Filter: Semua Misi" : `Filter: Misi ${execDashMisi}`); initExecDashboard(true); });
    document.getElementById("dashRefreshBtn")?.addEventListener("click", () => { notifyDashFilterChange_(`Memperbarui Dashboard ${activeTahun}...`); initExecDashboard(true); });
    document.getElementById("kpiCardCapaian")?.addEventListener("click", () => { setActiveModule("evaluasi", false); setViewMode("capaian", true); });
    document.getElementById("kpiCardBench")?.addEventListener("click", () => setActiveModule("benchmark_sulteng", true));
    document.getElementById("kpiCardAi")?.addEventListener("click", () => {
      execDashTableTab = "low_ai";
      document.querySelectorAll("#dashTableSeg button").forEach(x => x.classList.toggle("is-active", x.dataset.dashTab === "low_ai"));
      if (execDashData) renderDashTable_(execDashData);
      document.getElementById("dashTableWrap")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
    document.getElementById("kpiCardAnggaran")?.addEventListener("click", () => {
      if (canManageAnggaran_() && (!execDashData || !execDashData.has_anggaran)) openAnggaranImportModal_();
      else {
        execDashTableTab = "anggaran";
        document.querySelectorAll("#dashTableSeg button").forEach(x => x.classList.toggle("is-active", x.dataset.dashTab === "anggaran"));
        if (execDashData) renderDashTable_(execDashData);
      }
    });

    // Mobile bottom nav Dashboard button handler
    document.querySelectorAll("#mobileBottomNav .mbn-item[data-mbn-module]").forEach(btn => btn.addEventListener("click", () => {
      setActiveModule(btn.dataset.mbnModule, false);
      setMobileMenuOpen(false);
    }));

    // Anggaran Excel/CSV Paste Importer
    function openAnggaranImportModal_() {
      parsedAnggaranPreview = [];
      document.getElementById("anggaranPreviewWrap").style.display = "none";
      document.getElementById("anggaranSaveBatchBtn").disabled = true;
      document.getElementById("anggaranImportStatus").textContent = "Paste baris dari Excel/Sheets lalu klik Pratinjau & Validasi.";
      document.getElementById("anggaranImportBackdrop")?.classList.add("open");
    }
    document.getElementById("dashOpenAnggaranImportBtn")?.addEventListener("click", openAnggaranImportModal_);
    document.getElementById("closeAnggaranImportBtn")?.addEventListener("click", () => document.getElementById("anggaranImportBackdrop")?.classList.remove("open"));
    document.getElementById("anggaranImportBackdrop")?.addEventListener("click", e => { if (e.target.id === "anggaranImportBackdrop") e.currentTarget.classList.remove("open"); });

    function splitPasteLine_(line, delim) {
      if (delim === "\t") return line.split("\t").map(c => c.trim());
      const out = []; let cur = "", inQ = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') { inQ = !inQ; continue; }
        if (ch === delim && !inQ) { out.push(cur.trim()); cur = ""; }
        else cur += ch;
      }
      out.push(cur.trim());
      return out;
    }

    document.getElementById("anggaranPreviewBtn")?.addEventListener("click", () => {
      const raw = (document.getElementById("anggaranPasteInput").value || "").trim();
      const statusEl = document.getElementById("anggaranImportStatus");
      const wrap = document.getElementById("anggaranPreviewWrap");
      const saveBtn = document.getElementById("anggaranSaveBatchBtn");
      if (!raw) { statusEl.textContent = "Textarea masih kosong."; return; }
      const lines = raw.split(/\r?\n/).filter(l => l.trim() !== "");
      const delim = lines[0].includes("\t") ? "\t" : (lines[0].includes(";") ? ";" : ",");
      const firstCols = splitPasteLine_(lines[0], delim).map(h => h.toLowerCase().replace(/[^a-z0-9]/g, ""));
      const looksHeader = firstCols.some(c => ["tahun", "level", "kodeowner", "pagumurni", "pagu", "realisasianggaran", "realisasi"].includes(c));
      const defaultCols = ["tahun", "level", "kodeowner", "namaowner", "koderekening", "opd", "pagumurni", "paguperubahan", "realisasianggaran", "serapanpct", "skoraianggaran", "catatanai", "sumberdata"];
      const cols = looksHeader ? firstCols : defaultCols;
      const startRow = looksHeader ? 1 : 0;

      const parsed = [];
      let errCount = 0;
      for (let i = startRow; i < lines.length; i++) {
        const vals = splitPasteLine_(lines[i], delim);
        const map = {};
        cols.forEach((ck, idx) => { map[ck] = vals[idx] ?? ""; });
        const kode = String(map.kodeowner || map.kode || "").trim();
        const item = {
          tahun: parseInt(map.tahun, 10) || activeTahun,
          level: String(map.level || "Program").trim(),
          kode_owner: kode,
          nama_owner: String(map.namaowner || map.nama || "").trim(),
          kode_rekening: String(map.koderekening || map.koderek || "").trim(),
          opd: String(map.opd || map.perangkatdaerah || "").trim(),
          pagu_murni: parseIndoNumClient_(map.pagumurni || map.pagu) || 0,
          pagu_perubahan: parseIndoNumClient_(map.paguperubahan) || 0,
          realisasi_anggaran: parseIndoNumClient_(map.realisasianggaran || map.realisasi) || 0,
          serapan_pct: parseIndoNumClient_(map.serapanpct),
          skor_ai_anggaran: parseIndoNumClient_(map.skoraianggaran || map.skorai),
          catatan_ai: String(map.catatanai || "").trim(),
          sumber_data: String(map.sumberdata || "Excel Import").trim(),
          _err: !kode ? "Kode_Owner kosong" : "",
        };
        if (item._err) errCount++;
        parsed.push(item);
      }
      parsedAnggaranPreview = parsed.filter(x => !x._err);
      statusEl.innerHTML = `Terdeteksi <strong>${parsed.length}</strong> baris • Valid: <strong style="color:#0f766e;">${parsedAnggaranPreview.length}</strong>${errCount ? ` • Error: <strong style="color:#dc2626;">${errCount}</strong>` : ""}`;
      wrap.style.display = "block";
      wrap.innerHTML = `<table class="dash-table"><thead><tr><th>Status</th><th>Tahun</th><th>Level</th><th>Kode</th><th>Pagu Aktif</th><th>Realisasi</th></tr></thead><tbody>` +
        parsed.slice(0, 80).map(r => {
          const pAktif = r.pagu_perubahan > 0 ? r.pagu_perubahan : r.pagu_murni;
          return `<tr><td><span class="dash-pill ${r._err ? "bad" : ""}">${r._err ? escapeHtml(r._err) : "SIAP"}</span></td><td>${r.tahun}</td><td>${escapeHtml(r.level)}</td><td><strong>${escapeHtml(r.kode_owner || "-")}</strong></td><td>${fmtRupiahShort_(pAktif)}</td><td>${fmtRupiahShort_(r.realisasi_anggaran)}</td></tr>`;
        }).join("") + `</tbody></table>`;
      saveBtn.disabled = parsedAnggaranPreview.length === 0;
    });

    document.getElementById("anggaranSaveBatchBtn")?.addEventListener("click", async () => {
      if (!parsedAnggaranPreview.length) return;
      const btn = document.getElementById("anggaranSaveBatchBtn");
      const statusEl = document.getElementById("anggaranImportStatus");
      btn.disabled = true; btn.textContent = "Menyimpan...";
      if (statusEl) { statusEl.style.color = "var(--accent-primary)"; statusEl.innerHTML = `⏳ Menyimpan <strong>${parsedAnggaranPreview.length}</strong> baris ke Sheet Anggaran...`; }
      try {
        const res = await fetch(APPS_SCRIPT_WEB_APP_URL, {
          method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({ action: "save_anggaran_batch", items: parsedAnggaranPreview }),
        });
        const data = await parseApiJson(res);
        if (!data || !data.ok) throw new Error(data?.message || "Gagal menyimpan anggaran.");
        showToast(`Anggaran tersimpan: ${data.data?.inserted || 0} baru, ${data.data?.updated || 0} update!`, "success");
        document.getElementById("anggaranImportBackdrop")?.classList.remove("open");
        document.getElementById("anggaranPasteInput").value = "";
        await initExecDashboard(true);
      } catch (err) {
        const rawMsg = String(err?.message || err || "Error tidak diketahui.");
        if (statusEl) { statusEl.style.color = "#dc2626"; statusEl.innerHTML = `<strong>✕ Gagal simpan:</strong> ${escapeHtml(rawMsg)}`; }
        showToast("Gagal simpan anggaran: " + rawMsg, "error");
      } finally {
        btn.disabled = false; btn.textContent = "Simpan ke Sheet Anggaran";
      }
    });

    // Trigger Dashboard automatically if session is already valid on load
    setTimeout(() => {
      try {
        if (typeof daskSession !== "undefined" && daskSession?.session_token) {
          setActiveModule("dashboard", true);
        }
      } catch (_) {}
    }, 120);

  
    // ========================================================================
    // DASHBOARD SUB-TAB: STRUKTUR APBD & PRIORITAS + OPD/SKPD + LINEAGE & SSH
    // ========================================================================
    let dashMainSubTab = "kinerja";
    let apbdDashData = null;
    let apbdSelectedStage = "";
    let opdRowsCache = [];
    let parsedApbdItems = [];

    const APBD_TARGET_HEADERS = {
      OPD_SKPD: ["Kode_OPD", "Nama_OPD", "Singkatan", "Jenis", "PIC_Username", "Is_Active"],
      APBD_TAHAPAN: ["Tahun", "Kode_Tahap", "Urut_Tahap", "Nama_Tahap", "Kategori_Tahap", "Parent_Tahap", "Tanggal_Penetapan", "No_Dokumen", "Is_Active_Stage", "Total_Belanja"],
      APBD_REKENING: ["Tahun", "Kode_Tahap", "Kode_Rekening", "Uraian", "Kelompok", "Pagu_Sebelum", "Pagu_Sesudah", "Realisasi", "Sumber_Data"],
      APBD_PRIORITAS: ["Tahun", "Kode_Tahap", "Kategori", "Label_Pendek", "Jumlah_Sub_Kegiatan", "Persen_APBD", "Nominal_Rp", "Total_Program", "Total_Kegiatan", "Total_Sub_Kegiatan"],
      APBD_URUSAN: ["Tahun", "Kode_Tahap", "Kode_Urusan", "Nama_Urusan", "Pagu", "Realisasi", "Persen_APBD"],
      APBD_LINEAGE: ["Tahun", "Kode_Tahap", "Budget_Line_ID", "Level", "Kode_Owner", "Nama_Owner", "Kode_Rekening", "Kode_OPD", "Sumber_Usulan", "Jenis_Perubahan", "Pagu_Sebelum", "Pagu_Sesudah", "Alasan_Perubahan", "No_Dokumen"],
      APBD_SSH_MASTER: ["Tahun", "Jenis_Standar", "Kode_SSH", "Nama_Komponen", "Spesifikasi", "Satuan", "Harga_Satuan_Max", "Kode_Rekening_Ref"],
      APBD_RINCIAN_SSH: ["Tahun", "Kode_Tahap", "Budget_Line_ID", "Kode_Owner", "Kode_Rekening", "Kode_OPD", "Kode_SSH", "Nama_Komponen", "Spesifikasi", "Koefisien", "Volume", "Satuan", "Harga_Satuan", "Pajak_Pct", "Jumlah_Rp", "Sumber_Data"],
    };

    document.querySelectorAll("#dashMainSubTabSeg button").forEach(btn => btn.addEventListener("click", () => {
      dashMainSubTab = btn.dataset.dashSub;
      document.querySelectorAll("#dashMainSubTabSeg button").forEach(b => b.classList.toggle("is-active", b === btn));
      const kp = document.getElementById("dashKinerjaPane");
      const ap = document.getElementById("dashApbdPane");
      const mSel = document.getElementById("dashMisiSelect");
      const vSeg = document.getElementById("dashViewModeSeg");
      if (kp) kp.style.display = dashMainSubTab === "kinerja" ? "flex" : "none";
      if (ap) ap.style.display = dashMainSubTab === "apbd" ? "flex" : "none";
      if (mSel) mSel.style.display = dashMainSubTab === "kinerja" ? "" : "none";
      if (vSeg) vSeg.style.display = dashMainSubTab === "kinerja" ? "" : "none";
      notifyDashFilterChange_(dashMainSubTab === "apbd" ? "Sub-Tab: Struktur APBD & Prioritas" : "Sub-Tab: Kinerja & AI", dashMainSubTab === "apbd" ? "dashApbdPane" : "dashKinerjaPane");
      if (dashMainSubTab === "apbd") initApbdDashboard_(false);
    }));

    function fmtRpFull_(v) {
      const n = Number(v) || 0;
      return n < 0 ? `(Rp ${Math.abs(n).toLocaleString("id-ID", { maximumFractionDigits: 0 })})` : `Rp ${n.toLocaleString("id-ID", { maximumFractionDigits: 0 })}`;
    }

    async function initApbdDashboard_(forceFresh = false) {
      const panelEl = document.getElementById("dashboardPanel");
      if (panelEl) panelEl.classList.add("is-fetching");
      try {
        const u = new URL(APPS_SCRIPT_WEB_APP_URL);
        u.searchParams.set("action", "get_apbd_dashboard");
        u.searchParams.set("tahun", String(activeTahun));
        if (apbdSelectedStage) u.searchParams.set("kode_tahap", apbdSelectedStage);
        if (forceFresh) u.searchParams.set("fresh", "1");
        const data = await parseApiJson(await fetch(u.toString()));
        if (!data || !data.ok) throw new Error(data?.message || "Gagal memuat APBD.");
        apbdDashData = data;
      } catch (err) {
        apbdDashData = { ok: true, tahun: activeTahun, has_data: false, stages: [], active_stage: null, kpi: {}, prioritas: [], structure: { program: 0, kegiatan: 0, sub_kegiatan: 0 }, multi_year: [], kelompok_belanja: [], urusan: [], ringkasan_rekening: [] };
      } finally {
        if (panelEl) panelEl.classList.remove("is-fetching");
      }
      renderApbdDashboard_();
    }

    function renderApbdDashboard_() {
      const d = apbdDashData; if (!d) return;
      const k = d.kpi || {};
      const stSel = document.getElementById("apbdStageSelect");
      const stBadge = document.getElementById("apbdStageBadge");
      if (stBadge) stBadge.textContent = d.active_stage ? `Tahap: ${d.active_stage.nama_tahap || d.active_stage.kode_tahap}` : "Tahap Aktif: Belum diisi";
      if (stSel) {
        const opts = `<option value="">Tahap Berjalan (Otomatis)</option>` + (d.stages || []).map(s => `<option value="${escapeHtml(s.kode_tahap)}">${s.urut_tahap ? s.urut_tahap + ". " : ""}${escapeHtml(s.nama_tahap || s.kode_tahap)}</option>`).join("");
        if (stSel.innerHTML !== opts) { stSel.innerHTML = opts; stSel.value = apbdSelectedStage || ""; }
      }

      const yoyPill = v => (v === null || v === undefined) ? `<span>—</span>` : `<span class="dash-pill ${v >= 0 ? "" : "bad"}">${v >= 0 ? "▲ +" : "▼ "}${v}% YoY</span>`;
      document.getElementById("apbdKpiTotal").textContent = k.total_apbd ? fmtRupiahShort_(k.total_apbd) : "—";
      document.getElementById("apbdKpiTotalYoy").innerHTML = k.total_apbd ? `${fmtRpFull_(k.total_apbd)} ${yoyPill(k.total_apbd_yoy)}` : "Siap diisi";
      document.getElementById("apbdKpiPend").textContent = k.pendapatan ? fmtRupiahShort_(k.pendapatan) : "—";
      document.getElementById("apbdKpiPendYoy").innerHTML = yoyPill(k.pendapatan_yoy);
      document.getElementById("apbdKpiBel").textContent = k.belanja ? fmtRupiahShort_(k.belanja) : "—";
      document.getElementById("apbdKpiBelYoy").innerHTML = yoyPill(k.belanja_yoy);
      document.getElementById("apbdKpiPemb").textContent = k.pembiayaan ? fmtRupiahShort_(k.pembiayaan) : "—";
      document.getElementById("apbdKpiPembYoy").innerHTML = yoyPill(k.pembiayaan_yoy);
      document.getElementById("apbdKpiReal").textContent = k.realisasi ? fmtRupiahShort_(k.realisasi) : "—";
      document.getElementById("apbdKpiRealPct").textContent = k.realisasi_pct !== null && k.realisasi_pct !== undefined ? `${k.realisasi_pct}% dari APBD` : "Belum ada realisasi";
      document.getElementById("apbdKpiRealBar").style.width = `${Math.max(0, Math.min(100, Number(k.realisasi_pct) || 0))}%`;

      // Insight alert bar (Belanja Pegawai > 30%, Belanja Modal, Surplus/Defisit)
      const ins = document.getElementById("apbdInsightBar");
      if (ins) {
        const msgs = [];
        if (k.rasio_pegawai_pct !== null && k.rasio_pegawai_pct !== undefined) {
          msgs.push(`⚠️ Rasio <strong>Belanja Pegawai (5.1.01)</strong>: <strong>${k.rasio_pegawai_pct}%</strong>${k.rasio_pegawai_pct > 30 ? " (di atas rujukan ideal 30%)" : ""}`);
        }
        if (k.rasio_modal_pct !== null && k.rasio_modal_pct !== undefined) {
          msgs.push(`🏗 <strong>Belanja Modal (5.2)</strong>: <strong>${k.rasio_modal_pct}%</strong>`);
        }
        if (k.total_apbd > 0) {
          msgs.push(`⚖️ <strong>Surplus/Defisit Akhir</strong>: ${fmtRpFull_(k.surplus_defisit_akhir || 0)}`);
        }
        ins.style.display = msgs.length ? "flex" : "none";
        ins.innerHTML = msgs.join(`<span style="opacity:0.35;">|</span>`);
      }

      // 6 Prioritas + 3 Struktur
      const pr = document.getElementById("apbdPrioRow");
      const prioList = d.prioritas || [];
      const st = d.structure || {};
      if (pr) {
        if (!prioList.length && !st.program && !st.kegiatan && !st.sub_kegiatan) {
          pr.innerHTML = `<div class="dash-empty" style="grid-column:1 / -1;">Belum ada data tagging prioritas di <strong>APBD_Prioritas</strong>. Klik <strong>📥 Import APBD / SSH</strong> untuk paste dari Excel/CSV.</div>`;
        } else {
          pr.innerHTML = prioList.slice(0, 6).map(p => `<div class="apbd-prio-card"><div class="apbd-prio-label">${escapeHtml(p.label_pendek || p.kategori)}</div><div class="apbd-prio-count">${Number(p.jumlah_sub).toLocaleString("id-ID")}</div><div class="apbd-prio-pct">${p.persen_apbd}%</div><div class="apbd-prio-rp">${fmtRupiahShort_(p.nominal_rp)}</div></div>`).join("") +
            `<div class="apbd-struct-card"><div class="apbd-prio-label">Program</div><div class="apbd-struct-val">${st.program || 0}</div></div>` +
            `<div class="apbd-struct-card"><div class="apbd-prio-label">Kegiatan</div><div class="apbd-struct-val">${st.kegiatan || 0}</div></div>` +
            `<div class="apbd-struct-card"><div class="apbd-prio-label">Sub Kegiatan</div><div class="apbd-struct-val">${st.sub_kegiatan || 0}</div></div>`;
        }
      }

      // SVG Multi-Year Grouped Bar
      const myWrap = document.getElementById("apbdMultiYearSvg");
      const my = d.multi_year || [];
      if (myWrap) {
        if (!my.length) myWrap.innerHTML = `<div class="dash-empty">Belum ada data multi-tahun di <strong>APBD_Rekening</strong>.</div>`;
        else {
          const W = 440, H = 200, PL = 18, PR = 18, PT = 22, PB = 28, ph = H - PT - PB, maxV = Math.max(1, ...my.map(x => x.total_apbd));
          const gw = (W - PL - PR) / my.length;
          myWrap.innerHTML = `<svg viewBox="0 0 ${W} ${H}"><defs><linearGradient id="gPend" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#6d28d9"/><stop offset="100%" stop-color="#a78bfa"/></linearGradient><linearGradient id="gBel" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0f766e"/><stop offset="100%" stop-color="#2dd4bf"/></linearGradient></defs>` +
            my.map((y, i) => {
              const cx = PL + i * gw + gw / 2;
              const hP = (y.pendapatan / maxV) * ph, hB = (y.belanja / maxV) * ph;
              const isAct = Number(y.tahun) === Number(d.tahun);
              return `<g>${isAct ? `<rect x="${cx - gw * 0.44}" y="${PT - 8}" width="${gw * 0.88}" height="${ph + 12}" rx="8" fill="rgba(20,184,166,0.08)" stroke="#0d9488" stroke-width="1.5" />` : ""}<rect x="${cx - 19}" y="${PT + ph - hP}" width="17" height="${hP}" rx="3" fill="url(#gPend)" /><rect x="${cx + 2}" y="${PT + ph - hB}" width="17" height="${hB}" rx="3" fill="url(#gBel)" /><text x="${cx}" y="${Math.min(PT + ph - hP, PT + ph - hB) - 4}" font-size="8.5" text-anchor="middle" fill="currentColor" font-weight="700">${fmtRupiahShort_(y.total_apbd).replace("Rp ", "")}</text><text x="${cx}" y="${H - 8}" font-size="10" text-anchor="middle" fill="currentColor" font-weight="${isAct ? "800" : "600"}">${y.tahun}</text></g>`;
            }).join("") + `</svg>`;
        }
      }

      // SVG Histori Perubahan Belanja (Area/Line + Delta %)
      const thWrap = document.getElementById("apbdTahapanSvg");
      const stages = (d.stages || []).filter(s => s.total_belanja > 0);
      if (thWrap) {
        if (!stages.length) thWrap.innerHTML = `<div class="dash-empty">Belum ada data tahapan di <strong>APBD_Tahapan</strong>.</div>`;
        else {
          const W = 440, H = 200, PL = 18, PR = 18, PT = 28, PB = 28, pw = W - PL - PR, ph = H - PT - PB;
          const maxB = Math.max(1, ...stages.map(s => s.total_belanja));
          const xAt = i => stages.length === 1 ? W / 2 : PL + (i / (stages.length - 1)) * pw;
          const yAt = v => PT + ph - (v / maxB) * ph;
          const linePts = stages.map((s, i) => `${xAt(i).toFixed(1)},${yAt(s.total_belanja).toFixed(1)}`).join(" ");
          const areaPts = `${xAt(0).toFixed(1)},${PT + ph} ${linePts} ${xAt(stages.length - 1).toFixed(1)},${PT + ph}`;
          thWrap.innerHTML = `<svg viewBox="0 0 ${W} ${H}"><defs><linearGradient id="gArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#8b5cf6" stop-opacity="0.45"/><stop offset="100%" stop-color="#8b5cf6" stop-opacity="0.03"/></linearGradient></defs><polygon points="${areaPts}" fill="url(#gArea)" /><polyline points="${linePts}" fill="none" stroke="#6d28d9" stroke-width="2.2" />` +
            stages.map((s, i) => `<g><circle cx="${xAt(i).toFixed(1)}" cy="${yAt(s.total_belanja).toFixed(1)}" r="4" fill="${s.delta_pct && s.delta_pct < 0 ? "#dc2626" : "#10b981"}" stroke="#fff" stroke-width="1.2" />${s.delta_pct !== null && Math.abs(s.delta_pct) >= 0.5 ? `<text x="${xAt(i).toFixed(1)}" y="${Math.max(11, yAt(s.total_belanja) + (i % 2 === 0 ? -9 : 13))}" font-size="7.5" text-anchor="middle" fill="${s.delta_pct < 0 ? "#dc2626" : "#059669"}" font-weight="700">${s.delta_pct > 0 ? "+" : ""}${s.delta_pct}%</text>` : ""}<text x="${xAt(i).toFixed(1)}" y="${H - 8}" font-size="8" text-anchor="middle" fill="currentColor" opacity="0.7">${s.urut_tahap || i + 1}</text></g>`).join("") + `</svg>`;
        }
      }

      // Kelompok Belanja horizontal bars (image_3b08dc style)
      const kbWrap = document.getElementById("apbdKelompokWrap");
      const kb = d.kelompok_belanja || [];
      if (kbWrap) {
        if (!kb.length) kbWrap.innerHTML = `<div class="dash-empty">Belum ada data kelompok belanja <code>5.x.xx</code>.</div>`;
        else {
          const maxPct = Math.max(1, ...kb.map(x => Number(x.persen) || 0));
          const fmtPctId = v => Number(v || 0).toFixed(2).replace(".", ",") + "%";
          kbWrap.className = "kb-list";
          kbWrap.style.maxHeight = "340px";
          kbWrap.style.overflowY = "auto";
          kbWrap.innerHTML = kb.map(r => {
            const w = Math.max(0.8, ((Number(r.persen) || 0) / maxPct) * 86);
            const fullLbl = `${r.kode} - ${r.uraian}`;
            return `<div class="kb-row" title="${escapeHtml(fullLbl)} • ${fmtRpFull_(r.pagu)} (${fmtPctId(r.persen)})">
              <div class="kb-label">${escapeHtml(fullLbl)}</div>
              <div class="kb-bar-area"><div class="kb-bar" style="width:${w.toFixed(2)}%;"></div><span class="kb-pct">${fmtPctId(r.persen)}</span></div>
            </div>`;
          }).join("");
        }
      }

      // Urusan vertical bars SVG
      const urWrap = document.getElementById("apbdUrusanSvg");
      const ur = d.urusan || [];
      if (urWrap) {
        if (!ur.length) urWrap.innerHTML = `<div class="dash-empty">Belum ada data di <strong>APBD_Urusan</strong>.</div>`;
        else {
          const W = 440, H = 210, PL = 12, PR = 12, PT = 20, PB = 42, ph = H - PT - PB, maxP = Math.max(1, ...ur.map(x => x.persen_apbd || x.pagu));
          const bw = (W - PL - PR) / ur.length;
          urWrap.innerHTML = `<svg viewBox="0 0 ${W} ${H}"><defs><linearGradient id="gUr" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0f766e"/><stop offset="100%" stop-color="#38bdf8"/></linearGradient></defs>` +
            ur.map((u, i) => {
              const v = u.persen_apbd || u.pagu; const h = (v / maxP) * ph; const cx = PL + i * bw + bw / 2;
              return `<g><rect x="${cx - Math.min(20, bw * 0.34)}" y="${PT + ph - h}" width="${Math.min(40, bw * 0.68)}" height="${Math.max(2, h)}" rx="4" fill="url(#gUr)" /><text x="${cx}" y="${PT + ph - h - 4}" font-size="8.5" text-anchor="middle" fill="currentColor" font-weight="700">${u.persen_apbd ? u.persen_apbd + "%" : fmtRupiahShort_(u.pagu).replace("Rp ", "")}</text><text x="${cx}" y="${H - 22}" font-size="8.5" text-anchor="middle" fill="currentColor" font-weight="700">${escapeHtml(u.kode_urusan)}</text><text x="${cx}" y="${H - 10}" font-size="7" text-anchor="middle" fill="currentColor" opacity="0.65">${escapeHtml((u.nama_urusan || "").slice(0, 10))}</text></g>`;
            }).join("") + `</svg>`;
        }
      }

      // Ringkasan APBD hierarchical table (image_3d3045 style)
      const rtWrap = document.getElementById("apbdRekTableWrap");
      const rtBadge = document.getElementById("apbdRekCountBadge");
      const rek = d.ringkasan_rekening || [];
      const sshBadge = document.getElementById("apbdSshCheckBadge");
      if (sshBadge) {
        const sc = d.ssh_check || {};
        sshBadge.style.display = "";
        if (sc.status === "DIARSIPKAN") { sshBadge.className = "dash-pill muted"; sshBadge.textContent = `🗄️ SSH ${activeTahun} Diarsipkan`; }
        else if (sc.status === "AKTIF" && sc.diff_vs_belanja !== null && Math.abs(sc.diff_vs_belanja) < 10) { sshBadge.className = "dash-pill"; sshBadge.textContent = "✓ Cocok dgn SSH"; }
        else if (sc.status === "AKTIF") { sshBadge.className = "dash-pill warn"; sshBadge.textContent = `Δ SSH ${fmtRupiahShort_(sc.diff_vs_belanja)}`; }
        else { sshBadge.className = "dash-pill muted"; sshBadge.textContent = "SSH Belum Diisi"; }
      }
      if (rtBadge) rtBadge.textContent = `${rek.length} baris`;
      if (rtWrap) {
        if (!rek.length) rtWrap.innerHTML = `<div class="dash-empty">Sheet <strong>APBD_Rekening</strong> masih kosong. Klik <strong>📥 Import APBD / SSH</strong> untuk paste dari Excel/CSV.</div>`;
        else {
          const fmtAcct = v => {
            const n = Number(v || 0);
            if (!n) return "-";
            const s = Math.round(Math.abs(n)).toLocaleString("id-ID");
            return n < 0 ? `(${s})` : s;
          };
          const sortKode = (a, b) => {
            const pa = String(a.kode_rekening || "").split(".").map(x => parseInt(x, 10));
            const pb = String(b.kode_rekening || "").split(".").map(x => parseInt(x, 10));
            for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
              const va = isNaN(pa[i]) ? -1 : pa[i], vb = isNaN(pb[i]) ? -1 : pb[i];
              if (va !== vb) return va - vb;
            }
            return 0;
          };
          const byParent = (pref) => rek.filter(r => r.kode_rekening === pref || r.kode_rekening.indexOf(pref + ".") === 0).sort(sortKode);
          const sumTop = (list, pref) => {
            const l2 = list.filter(r => r.kode_rekening.split(".").length === 2 && r.kode_rekening.indexOf(pref) === 0);
            if (l2.length) return l2.reduce((s, x) => s + (x.pagu_sesudah || 0), 0);
            const l3 = list.filter(r => r.kode_rekening.split(".").length === 3 && r.kode_rekening.indexOf(pref) === 0);
            return l3.reduce((s, x) => s + (x.pagu_sesudah || 0), 0);
          };
          const sumRealTop = (list, pref) => {
            const l2 = list.filter(r => r.kode_rekening.split(".").length === 2 && r.kode_rekening.indexOf(pref) === 0);
            if (l2.length && l2.some(x => x.realisasi > 0)) return l2.reduce((s, x) => s + (x.realisasi || 0), 0);
            const l3 = list.filter(r => r.kode_rekening.split(".").length === 3 && r.kode_rekening.indexOf(pref) === 0);
            return l3.reduce((s, x) => s + (x.realisasi || 0), 0);
          };
          const renderRow = r => {
            const isParent = r.kode_rekening.split(".").length <= 2;
            const cls = isParent ? "apbd-row-parent" : "apbd-row-child";
            const lbl = `${r.kode_rekening} - ${r.uraian}`;
            return `<tr class="${cls}"><td>${escapeHtml(lbl)}</td><td style="text-align:right;">${fmtAcct(r.pagu_sesudah)}</td><td style="text-align:right;">${r.realisasi > 0 ? fmtAcct(r.realisasi) : "-"}</td><td style="text-align:center;"><button type="button" class="btn-secondary-glass" style="min-height:24px;padding:1px 7px;font-size:10px;" onclick="openLineageSshModal_('', '${escapeHtml(r.kode_rekening)}', '${escapeHtml(r.uraian)}')">🔍</button></td></tr>`;
          };
          const pRows = byParent("4");
          const bRows = byParent("5");
          const pbInRows = byParent("6.1");
          const pbOutRows = byParent("6.2");
          const totPend = (d.kpi?.pendapatan > 0 ? d.kpi.pendapatan : sumTop(pRows, "4."));
          const totBel = (d.kpi?.belanja > 0 ? d.kpi.belanja : sumTop(bRows, "5."));
          const totPbIn = sumTop(pbInRows, "6.1");
          const totPbOut = sumTop(pbOutRows, "6.2");
          const totPbNet = (d.kpi?.pembiayaan !== undefined ? d.kpi.pembiayaan : (totPbIn - totPbOut));
          const surplus1 = totPend - totBel;
          const totalApbd = Math.max(totBel, totPend + totPbNet);
          const surplusAkhir = surplus1 + totPbNet;

          const bodyHtml = [
            ...pRows.map(renderRow),
            `<tr class="apbd-row-subtotal"><td>PENDAPATAN</td><td style="text-align:right;">${fmtAcct(totPend)}</td><td style="text-align:right;">${sumRealTop(pRows, "4.") > 0 ? fmtAcct(sumRealTop(pRows, "4.")) : "-"}</td><td></td></tr>`,
            ...bRows.map(renderRow),
            `<tr class="apbd-row-subtotal"><td>BELANJA</td><td style="text-align:right;">${fmtAcct(totBel)}</td><td style="text-align:right;">${sumRealTop(bRows, "5.") > 0 ? fmtAcct(sumRealTop(bRows, "5.")) : "-"}</td><td></td></tr>`,
            `<tr class="apbd-row-surplus"><td>Surplus / Defisit</td><td style="text-align:right;">${fmtAcct(surplus1)}</td><td></td><td></td></tr>`,
            ...pbInRows.map(renderRow),
            ...pbOutRows.map(renderRow),
            `<tr class="apbd-row-subtotal"><td>PEMBIAYAAN (NETTO)</td><td style="text-align:right;">${fmtAcct(totPbNet)}</td><td></td><td></td></tr>`,
            `<tr class="apbd-row-grand"><td>TOTAL</td><td style="text-align:right;">${fmtAcct(totalApbd)}</td><td></td><td></td></tr>`,
            `<tr class="apbd-row-surplus"><td>Surplus / Defisit</td><td style="text-align:right;">${fmtAcct(surplusAkhir)}</td><td></td><td></td></tr>`,
          ].join("");

          rtWrap.innerHTML = `<table class="apbd-hier-table"><thead><tr><th>RINGKASAN APBD</th><th style="text-align:right;">ANGGARAN (RP)</th><th style="text-align:right;">REALISASI (RP)</th><th style="text-align:center;width:54px;">SSH</th></tr></thead><tbody>${bodyHtml}</tbody></table>`;
        }
      }
    }

    document.getElementById("apbdStageSelect")?.addEventListener("change", e => { apbdSelectedStage = e.target.value || ""; notifyDashFilterChange_("Tahap APBD diperbarui", "dashApbdPane"); initApbdDashboard_(true); });
    document.getElementById("apbdOpenOpdBtn")?.addEventListener("click", () => setActiveModule("opd_skpd", true));

    // === OPD / SKPD PANEL (PENDEKATAN A: DIMENSI PELAKSANA TERPADU) ===
    async function initOpdPanel_() {
      const grid = document.getElementById("opdGrid");
      try {
        const u = new URL(APPS_SCRIPT_WEB_APP_URL);
        u.searchParams.set("action", "get_opd_list");
        u.searchParams.set("tahun", String(activeTahun));
        const data = await parseApiJson(await fetch(u.toString()));
        if (!data || !data.ok) throw new Error(data?.message || "Gagal memuat SKPD.");
        opdRowsCache = data.items || [];
        document.getElementById("opdCountBadge").textContent = `${opdRowsCache.length} SKPD`;
        const sb = document.getElementById("opdScopeBadge");
        if (sb) {
          const sshTxt = data.ssh_status === "DIARSIPKAN" ? " • SSH Diarsipkan" : "";
          sb.textContent = (data.scope?.isScoped ? `PIC Terbatas (${(data.scope.allowedCodes || []).join(", ") || "Belum ditugaskan"})` : "Akses Penuh") + sshTxt;
        }
      } catch (err) {
        if (grid) grid.innerHTML = `<div class="dash-empty" style="grid-column:1 / -1;">Gagal memuat SKPD: ${escapeHtml(err.message || err)}</div>`;
        return;
      }
      renderOpdGrid_();
    }

    function renderOpdGrid_() {
      const grid = document.getElementById("opdGrid"); if (!grid) return;
      const q = (document.getElementById("opdSearchInput")?.value || "").trim().toLowerCase();
      const list = opdRowsCache.filter(o => !q || o.nama_opd.toLowerCase().includes(q) || o.kode_opd.toLowerCase().includes(q) || (o.pic_username || "").toLowerCase().includes(q));
      if (!list.length) {
        grid.innerHTML = `<div class="dash-empty" style="grid-column:1 / -1;">Belum ada data SKPD. Klik <strong>📥 Import OPD / APBD / SSH</strong> atau pastikan sheet <strong>Program</strong> sudah terisi.</div>`;
        return;
      }
      grid.className = "hs-grid";
      grid.innerHTML = list.map(o => {
        const ser = o.serapan_pct;
        const drillProg = escapeHtml(JSON.stringify({ opd: o.nama_opd }));
        return `<article class="hs-card">
          <div style="display:flex;flex-direction:column;gap:7px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">
              <span class="dt-code-chip">${escapeHtml(o.kode_opd)}</span>
              <span class="status-badge ${o.is_mine ? "is-ok" : (ser !== null && ser < 50 ? "is-bad" : (ser !== null && ser >= 75 ? "is-ok" : "is-warn"))}">${o.is_mine ? "PIC Anda" : (ser !== null ? ser + "%" : escapeHtml(o.jenis || "SKPD"))}</span>
            </div>
            <strong class="font-display" style="font-size:13px;line-height:1.38;">${escapeHtml(o.nama_opd)}</strong>
            <div class="hs-bread-box">
              <div>PIC: <strong>${escapeHtml(o.pic_username || "Belum ditunjuk")}</strong></div>
              <div style="opacity:0.85;">${o.program_count || 0} Program • ${o.kegiatan_count || 0} Kegiatan • ${o.sub_count || 0} Sub</div>
            </div>
          </div>
          <div style="display:flex;flex-direction:column;gap:7px;">
            <div class="kpi-grid">
              <div class="kpi-box"><div class="kpi-top"><span>Serapan ${activeTahun}</span><strong class="${toneByPct(ser)}">${ser !== null ? ser + "%" : "—"}</strong></div><div class="bar-track"><div class="bar-fill" style="width:${Math.max(0, Math.min(100, ser || 0))}%;background:${gradIndikator_(ser)};"></div></div></div>
              <div class="kpi-box"><div class="kpi-top"><span>Pagu</span><strong>${fmtRupiahShort_(o.pagu || 0)}</strong></div><div style="font-size:10px;color:var(--text-muted);">Real: ${fmtRupiahShort_(o.realisasi || 0)}</div></div>
            </div>
            <div style="display:flex;gap:8px;font-size:10.5px;color:var(--text-muted);flex-wrap:wrap;">
              <span>Lineage: <strong>${o.lineage_rows || 0}</strong></span>
              <span>SSH: <strong>${o.ssh_rows || 0}</strong></span>
            </div>
            <div class="hs-card-actions">
              <button type="button" class="btn-secondary-glass" style="min-height:28px;padding:3px 9px;font-size:10.5px;" onclick="openLineageSshModal_('${escapeHtml(o.kode_opd)}', '', '${escapeHtml(o.nama_opd)}')">🔍 SSH</button>
              <button type="button" class="btn-secondary-glass" style="min-height:28px;padding:3px 9px;font-size:10.5px;margin-left:auto;" data-opd-drill="Program" data-opd-json="${drillProg}">↗ Program</button>
              <button type="button" class="btn-secondary-glass" style="min-height:28px;padding:3px 9px;font-size:10.5px;" data-opd-drill="Sub Kegiatan" data-opd-json="${drillProg}">↗ Sub</button>
            </div>
          </div>
        </article>`;
      }).join("");
      grid.querySelectorAll("[data-opd-drill]").forEach(btn => {
        btn.addEventListener("click", () => {
          try { drillDownExtHier_(btn.dataset.opdDrill, JSON.parse(btn.dataset.opdJson || "{}")); } catch (e) {}
        });
      });
    }
    document.getElementById("opdSearchInput")?.addEventListener("input", renderOpdGrid_);
    document.getElementById("opdRefreshBtn")?.addEventListener("click", initOpdPanel_);

    // === LAZY MODAL: LINEAGE TIMELINE & RINCIAN SSH ===
    async function openLineageSshModal_(kodeOwner, kodeRekening, titleText) {
      document.getElementById("linModalTitle").textContent = titleText ? `${titleText}` : "Lacak Asal-Usul & Rincian SSH";
      document.getElementById("linModalSub").textContent = `Tahun ${activeTahun}${kodeOwner ? " • " + kodeOwner : ""}${kodeRekening ? " • Rek " + kodeRekening : ""}`;
      document.getElementById("linTimelineWrap").innerHTML = `<div class="dash-empty">Memuat jejak tahapan...</div>`;
      document.getElementById("linSshTableWrap").innerHTML = `<div class="dash-empty">Memuat rincian SSH...</div>`;
      document.getElementById("linReconcileBanner").style.display = "none";
      document.getElementById("lineageSshBackdrop")?.classList.add("open");
      try {
        const u = new URL(APPS_SCRIPT_WEB_APP_URL);
        u.searchParams.set("action", "get_budget_lineage_ssh");
        u.searchParams.set("tahun", String(activeTahun));
        if (kodeOwner) u.searchParams.set("kode_owner", kodeOwner);
        if (kodeRekening) u.searchParams.set("kode_rekening", kodeRekening);
        if (apbdSelectedStage) u.searchParams.set("kode_tahap", apbdSelectedStage);
        const data = await parseApiJson(await fetch(u.toString()));
        if (!data || !data.ok) throw new Error(data?.message || "Gagal memuat lineage.");
        const rec = data.reconciliation || {};
        const ban = document.getElementById("linReconcileBanner");
        if (ban) {
          ban.style.display = "block";
          const stTxt = rec.status === "DIARSIPKAN" ? `🗄️ SSH Tahun ${activeTahun} telah diarsipkan / dihapus (histori tersedia hingga Rincian Anggaran)` : (rec.status === "COCOK" ? "✅ COCOK (Selisih Rp 0)" : (rec.status === "SELISIH" ? `⚠️ SELISIH ${fmtRpFull_(rec.selisih)}` : "ℹ️ Belum ada rincian SSH untuk item ini"));
          ban.innerHTML = `<strong>Rekonsiliasi Bottom-Up:</strong> ${stTxt} • Pagu: <strong>${fmtRpFull_(rec.pagu_tahap_berjalan || 0)}</strong> vs SSH: <strong>${fmtRpFull_(rec.total_rincian_ssh || 0)}</strong>${rec.over_ssh_count ? ` • <span class="dash-pill bad">⛔ ${rec.over_ssh_count} item melebihi harga SSH</span>` : ""}`;
        }
        const tl = data.timeline || [];
        const tlWrap = document.getElementById("linTimelineWrap");
        if (!tl.length) {
          tlWrap.innerHTML = `<div class="dash-empty">Belum ada jejak perubahan di <strong>APBD_Lineage</strong>.</div>`;
        } else {
          const lastPagu = tl[tl.length - 1]?.pagu_sesudah || 0;
          const openDef = tl.length <= 2 ? " open" : "";
          const tlItemsHtml = tl.map(t => `<div class="lin-item"><div style="display:flex;justify-content:space-between;gap:6px;flex-wrap:wrap;"><strong>${escapeHtml(t.kode_tahap)} • ${escapeHtml(t.jenis_perubahan || "UPDATE")}</strong><span class="dash-pill ${t.delta_rp < 0 ? "bad" : ""}">${t.delta_rp >= 0 ? "+" : ""}${fmtRupiahShort_(t.delta_rp)} ${t.delta_pct !== null ? `(${t.delta_pct}%)` : ""}</span></div><div>Asal usulan: <strong>${escapeHtml(t.sumber_usulan || "-")}</strong> • Pagu: ${fmtRpFull_(t.pagu_sebelum)} → <strong>${fmtRpFull_(t.pagu_sesudah)}</strong></div>${t.alasan_perubahan ? `<div style="color:var(--text-muted);">${escapeHtml(t.alasan_perubahan)}</div>` : ""}</div>`).join("");
          tlWrap.innerHTML = `<details class="cad-acc"${openDef}><summary><span style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;"><strong>Timeline Kelahiran &amp; Perubahan Anggaran</strong><span class="dash-pill muted">${tl.length} tahapan</span></span><span style="font-size:11.5px;">Pagu akhir: <strong>${fmtRpFull_(lastPagu)}</strong></span></summary><div class="cad-acc-body" style="display:flex;flex-direction:column;gap:6px;">${tlItemsHtml}</div></details>`;
        }
        const ss = data.ssh_items || [];
        const sshWrap = document.getElementById("linSshTableWrap");
        if (!ss.length) {
          sshWrap.innerHTML = data.ssh_status === "DIARSIPKAN"
            ? `<div class="dash-empty">🗄️ Rincian SSH tahun <strong>${activeTahun}</strong> telah dibersihkan dari database aktif (siklus 2 tahun). Histori tetap aman hingga level <strong>Rincian Anggaran</strong>.</div>`
            : `<div class="dash-empty">Belum ada rincian belanja di <strong>${escapeHtml(data.ssh_sheet_name || "APBD_Rincian_SSH")}</strong>.</div>`;
        } else {
          const grpMap = new Map();
          ss.forEach(s => {
            const kr = String(s.kode_rekening || "").trim() || "Tanpa Kode Rekening";
            if (!grpMap.has(kr)) grpMap.set(kr, []);
            grpMap.get(kr).push(s);
          });
          const sortRek = (a, b) => {
            const pa = String(a).split(".").map(x => parseInt(x, 10));
            const pb = String(b).split(".").map(x => parseInt(x, 10));
            for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
              const va = isNaN(pa[i]) ? -1 : pa[i], vb = isNaN(pb[i]) ? -1 : pb[i];
              if (va !== vb) return va - vb;
            }
            return String(a).localeCompare(String(b));
          };
          const keys = Array.from(grpMap.keys()).sort(sortRek);
          const autoOpen = keys.length <= 2;
          const barHtml = `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
            <span class="dash-pill muted">${keys.length} Rekening • ${ss.length} Item SSH</span>
            <div style="display:flex;gap:6px;">
              <button type="button" id="linSshExpandAll" class="btn-secondary-glass" style="min-height:26px;padding:2px 9px;font-size:10.5px;">▾ Buka Semua</button>
              <button type="button" id="linSshCollapseAll" class="btn-secondary-glass" style="min-height:26px;padding:2px 9px;font-size:10.5px;">▸ Tutup Semua</button>
            </div>
          </div>`;
          const accHtml = keys.map(kr => {
            const list = grpMap.get(kr);
            const subTot = list.reduce((sum, x) => sum + (x.jumlah_rp || 0), 0);
            const overCnt = list.filter(x => x.over_ssh).length;
            const rekNarasi = (list.find(x => x.nama_rekening) || {}).nama_rekening || "";
            const fmtVolKoef = (s) => {
              const kt = String(s.koefisien_teks || "").trim();
              const kNum = Number(s.koefisien);
              const vNum = Number(s.volume);
              if (kt && /[a-zA-Z]/.test(kt)) return `${escapeHtml(kt)}`;
              if (!isNaN(kNum) && kNum > 0 && kNum !== 1) {
                const kFmt = kNum.toLocaleString("id-ID");
                return (vNum && vNum !== 1) ? `${vNum.toLocaleString("id-ID")} × ${kFmt}` : `${kFmt} ${escapeHtml(s.satuan || "")}`.trim();
              }
              return `${(isNaN(vNum) ? s.volume : vNum.toLocaleString("id-ID"))} ${escapeHtml(s.satuan || "")}`.trim();
            };
            const rowsHtml = list.map(s => {
              const vkTip = `Vol: ${s.volume ?? 0} • Koef: ${s.koefisien ?? 1}${s.koefisien_teks ? " (" + s.koefisien_teks + ")" : ""}`;
              return `<tr><td><span class="dt-code-chip">${escapeHtml(s.kode_ssh || "-")}</span></td><td>${escapeHtml(s.nama_komponen)}<div style="font-size:10px;color:var(--text-muted);">${escapeHtml(s.spesifikasi || "")}</div></td><td title="${escapeHtml(vkTip)}" style="white-space:nowrap;">${fmtVolKoef(s)}</td><td>${fmtRpFull_(s.harga_satuan)}</td><td><strong>${fmtRpFull_(s.jumlah_rp)}</strong></td><td>${s.over_ssh ? `<span class="dash-pill bad">⛔ &gt; Max</span>` : `<span class="dash-pill">✓ Wajar</span>`}</td></tr>`;
            }).join("");
            return `<details class="cad-acc lin-ssh-grp" style="margin-bottom:7px;"${autoOpen ? " open" : ""}>
              <summary>
                <span style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;flex:1 1 240px;min-width:0;">
                  <span class="dt-code-chip">${escapeHtml(kr)}</span>
                  ${rekNarasi ? `<strong style="font-size:12px;">${escapeHtml(rekNarasi)}</strong>` : ""}
                  <span class="dash-pill muted">${list.length} item</span>
                  ${overCnt > 0 ? `<span class="dash-pill bad">⛔ ${overCnt} &gt; Max</span>` : ""}
                </span>
                <strong style="font-size:12px;white-space:nowrap;">${fmtRpFull_(subTot)}</strong>
              </summary>
              <div class="cad-acc-body" style="padding:0;overflow-x:auto;">
                <table class="dash-table" style="margin:0;"><thead><tr><th>Kode SSH</th><th>Komponen</th><th>Vol / Koef</th><th>Harga Satuan</th><th>Jumlah</th><th>Cek SSH</th></tr></thead><tbody>${rowsHtml}</tbody></table>
              </div>
            </details>`;
          }).join("");
          sshWrap.innerHTML = barHtml + accHtml;
          document.getElementById("linSshExpandAll")?.addEventListener("click", () => sshWrap.querySelectorAll(".lin-ssh-grp").forEach(d => d.open = true));
          document.getElementById("linSshCollapseAll")?.addEventListener("click", () => sshWrap.querySelectorAll(".lin-ssh-grp").forEach(d => d.open = false));
        }
      } catch (err) {
        document.getElementById("linTimelineWrap").innerHTML = `<div class="dash-empty">Gagal memuat: ${escapeHtml(err.message || err)}</div>`;
      }
    }
    window.openLineageSshModal_ = openLineageSshModal_;
    document.getElementById("closeLineageSshBtn")?.addEventListener("click", () => document.getElementById("lineageSshBackdrop")?.classList.remove("open"));
    document.getElementById("lineageSshBackdrop")?.addEventListener("click", e => { if (e.target.id === "lineageSshBackdrop") e.currentTarget.classList.remove("open"); });

    // === UNIVERSAL PASTE EXCEL/CSV IMPORTER (8 SHEETS) ===
    function updateApbdImportHint_() {
      const t = document.getElementById("apbdImportTarget")?.value || "APBD_REKENING";
      const cols = APBD_TARGET_HEADERS[t] || [];
      const h = document.getElementById("apbdImportHint");
      if (h) h.innerHTML = `<strong>Header sheet ${escapeHtml(t)}:</strong> <code>${cols.join("</code>, <code>")}</code> (baris header wajib ikut di-copy agar urutan kolom bebas).`;
    }
    function openApbdImportModal_(defaultTarget) {
      const sel = document.getElementById("apbdImportTarget");
      if (sel && defaultTarget) sel.value = defaultTarget;
      updateApbdImportHint_();
      parsedApbdItems = [];
      document.getElementById("apbdPreviewWrap").style.display = "none";
      document.getElementById("apbdSaveBtn").disabled = true;
      document.getElementById("apbdImportStatus").textContent = "Paste baris dari Excel/Sheets lalu klik Pratinjau & Validasi.";
      document.getElementById("apbdImportBackdrop")?.classList.add("open");
    }
    document.getElementById("apbdOpenImportBtn")?.addEventListener("click", () => openApbdImportModal_("APBD_REKENING"));
    document.getElementById("opdImportBtn")?.addEventListener("click", () => openApbdImportModal_("OPD_SKPD"));
    document.getElementById("apbdImportTarget")?.addEventListener("change", updateApbdImportHint_);
    document.getElementById("closeApbdImportBtn")?.addEventListener("click", () => document.getElementById("apbdImportBackdrop")?.classList.remove("open"));
    document.getElementById("apbdImportBackdrop")?.addEventListener("click", e => { if (e.target.id === "apbdImportBackdrop") e.currentTarget.classList.remove("open"); });

    document.getElementById("apbdPreviewBtn")?.addEventListener("click", () => {
      const target = document.getElementById("apbdImportTarget").value;
      const raw = (document.getElementById("apbdPasteInput").value || "").trim();
      const statusEl = document.getElementById("apbdImportStatus");
      const wrap = document.getElementById("apbdPreviewWrap");
      const saveBtn = document.getElementById("apbdSaveBtn");
      if (!raw) { statusEl.textContent = "Textarea masih kosong."; return; }
      const lines = raw.split(/\r?\n/).filter(l => l.trim() !== "");
      if (lines.length < 2) { statusEl.textContent = "Sertakan minimal 1 baris header + 1 baris data."; return; }
      const delim = lines[0].includes("\t") ? "\t" : (lines[0].includes(";") ? ";" : ",");
      const hdrs = splitPasteLine_(lines[0], delim);
      parsedApbdItems = [];
      for (let i = 1; i < lines.length; i++) {
        const vals = splitPasteLine_(lines[i], delim);
        const obj = {};
        hdrs.forEach((h, idx) => { if (h) obj[h.trim()] = vals[idx] ?? ""; });
        parsedApbdItems.push(obj);
      }
      statusEl.innerHTML = `Terdeteksi <strong>${parsedApbdItems.length}</strong> baris siap di-import ke <strong>${escapeHtml(target)}</strong> (${hdrs.length} kolom).`;
      wrap.style.display = "block";
      wrap.innerHTML = `<table class="dash-table"><thead><tr>${hdrs.slice(0, 6).map(h => `<th>${escapeHtml(h)}</th>`).join("")}</tr></thead><tbody>` +
        parsedApbdItems.slice(0, 20).map(r => `<tr>${hdrs.slice(0, 6).map(h => `<td>${escapeHtml(String(r[h] ?? ""))}</td>`).join("")}</tr>`).join("") + `</tbody></table>`;
      saveBtn.disabled = parsedApbdItems.length === 0;
    });

    document.getElementById("apbdSaveBtn")?.addEventListener("click", async () => {
      if (!parsedApbdItems.length) return;
      const target = document.getElementById("apbdImportTarget").value;
      const btn = document.getElementById("apbdSaveBtn");
      const statusEl = document.getElementById("apbdImportStatus");
      btn.disabled = true; btn.textContent = "Menyimpan...";
      if (statusEl) { statusEl.style.color = "var(--accent-primary)"; statusEl.innerHTML = `⏳ Menyimpan <strong>${parsedApbdItems.length}</strong> baris ke <strong>${escapeHtml(target)}</strong>...`; }
      try {
        const res = await fetch(APPS_SCRIPT_WEB_APP_URL, {
          method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({ action: "save_apbd_batch", target, items: parsedApbdItems }),
        });
        const data = await parseApiJson(res);
        if (!data || !data.ok) throw new Error(data?.message || "Gagal menyimpan batch.");
        const okMsg = `✓ ${target}: ${data.data?.inserted || 0} baru, ${data.data?.updated || 0} update!`;
        if (statusEl) { statusEl.style.color = "#059669"; statusEl.innerHTML = `<strong>${escapeHtml(okMsg)}</strong>`; }
        showToast(okMsg, "success");
        document.getElementById("apbdImportBackdrop")?.classList.remove("open");
        document.getElementById("apbdPasteInput").value = "";
        if (target === "OPD_SKPD") initOpdPanel_();
        else if (dashMainSubTab === "apbd") initApbdDashboard_(true);
      } catch (err) {
        const rawMsg = String(err?.message || err || "Error tidak diketahui.");
        const hint = /unsupported post action/i.test(rawMsg)
          ? " — Pastikan gs.txt terbaru sudah di-deploy ulang sebagai New version di Apps Script."
          : "";
        if (statusEl) { statusEl.style.color = "#dc2626"; statusEl.innerHTML = `<strong>✕ Gagal simpan:</strong> ${escapeHtml(rawMsg + hint)}`; }
        showToast("Gagal import: " + rawMsg + hint, "error");
      } finally {
        btn.disabled = false; btn.textContent = "Simpan ke Spreadsheet";
      }
    });

  
    // ========================================================================
    // ACTIVE HIERARCHY L3 - L7 PANEL (SASARAN STYLE + CASCADING FILTERS + DRILL-DOWN)
    // ========================================================================
    const EXT_HIER_LEVELS = new Set(["urusan", "bidang urusan", "program", "kegiatan", "sub kegiatan"]);
    const HS_PARENT_META = {
      "Urusan": { next: "Bidang Urusan", nextKey: "urusan", parents: [] },
      "Bidang Urusan": { next: "Program", nextKey: "bidang", parents: [{ key: "urusan", label: "Urusan (L3)", kodeField: "kode_urusan", namaField: "nama_urusan" }] },
      "Program": { next: "Kegiatan", nextKey: "program", parents: [
        { key: "opd", label: "OPD / SKPD", kodeField: "nama_opd", namaField: "nama_opd" },
        { key: "urusan", label: "Urusan (L3)", kodeField: "kode_urusan", namaField: "nama_urusan" },
        { key: "bidang", label: "Bidang Urusan (L4)", kodeField: "kode_bidang", namaField: "nama_bidang" },
      ] },
      "Kegiatan": { next: "Sub Kegiatan", nextKey: "kegiatan", parents: [
        { key: "opd", label: "OPD / SKPD", kodeField: "nama_opd", namaField: "nama_opd" },
        { key: "urusan", label: "Urusan (L3)", kodeField: "kode_urusan", namaField: "nama_urusan" },
        { key: "bidang", label: "Bidang Urusan (L4)", kodeField: "kode_bidang", namaField: "nama_bidang" },
        { key: "program", label: "Program (L5)", kodeField: "kode_program", namaField: "nama_program" },
      ] },
      "Sub Kegiatan": { next: "", nextKey: "", parents: [
        { key: "opd", label: "OPD / SKPD", kodeField: "nama_opd", namaField: "nama_opd" },
        { key: "urusan", label: "Urusan (L3)", kodeField: "kode_urusan", namaField: "nama_urusan" },
        { key: "bidang", label: "Bidang Urusan (L4)", kodeField: "kode_bidang", namaField: "nama_bidang" },
        { key: "program", label: "Program (L5)", kodeField: "kode_program", namaField: "nama_program" },
        { key: "kegiatan", label: "Kegiatan (L6)", kodeField: "kode_kegiatan", namaField: "nama_kegiatan" },
      ] },
    };

    let hsDataCache = null;
    let hsPage = 1;
    const HS_AUDIT_LEVELS = new Set(["Program", "Kegiatan", "Sub Kegiatan"]);
    function defaultHsFilterState_() {
      return {
        opd: "ALL", urusan: "ALL", bidang: "ALL", program: "ALL", kegiatan: "ALL",
        indStatus: "ALL", realStatus: "ALL", uplineStatus: "ALL",
      };
    }
    function hsItemHasInd_(it) {
      return Boolean(it.kode_indikator || it.nama_indikator || (Array.isArray(it.indikators) && it.indikators.length > 0));
    }
    function hsItemHasTarget_(it) {
      if (it.target_indikator !== undefined && it.target_indikator !== null && String(it.target_indikator).trim() !== "") return true;
      return Array.isArray(it.indikators) && it.indikators.some(x => x && x.target !== undefined && x.target !== null && String(x.target).trim() !== "");
    }
    function hsItemHasRealAng_(it) {
      return Number(it.realisasi || 0) > 0;
    }
    function hsItemHasRealKin_(it) {
      return Boolean(it.realisasi_indikator !== undefined && it.realisasi_indikator !== null && String(it.realisasi_indikator).trim() !== "");
    }
    function hsItemHasUpline_(it) {
      return Array.isArray(it.parent_indikators) && it.parent_indikators.length > 0;
    }
    function hsMatchAuditFilters_(it, state) {
      const fInd = state.indStatus || "ALL";
      if (fInd === "HAS" && !hsItemHasInd_(it)) return false;
      if (fInd === "EMPTY" && hsItemHasInd_(it)) return false;
      if (fInd === "NO_TARGET" && !(hsItemHasInd_(it) && !hsItemHasTarget_(it))) return false;
      const fReal = state.realStatus || "ALL";
      const hAng = hsItemHasRealAng_(it);
      const hKin = hsItemHasRealKin_(it);
      if (fReal === "HAS_REAL" && !(hAng || hKin)) return false;
      if (fReal === "REAL_ANG" && !hAng) return false;
      if (fReal === "REAL_KIN" && !hKin) return false;
      if (fReal === "NO_REAL" && (hAng || hKin)) return false;
      const fUp = state.uplineStatus || "ALL";
      if (fUp === "HAS" && !hsItemHasUpline_(it)) return false;
      if (fUp === "EMPTY" && hsItemHasUpline_(it)) return false;
      return true;
    }
    let hsFilterState = defaultHsFilterState_();
    let hsPendingFilters = null;
    const HS_PAGE_SIZE = 24;

    function isExtHierLevel_(lvl = activeHierarchyLevel) {
      return EXT_HIER_LEVELS.has(String(lvl || "").trim().toLowerCase());
    }

    function hideAllExtHierIfNeeded_() {
      const hsP = document.getElementById("hierarchyStagePanel");
      if (hsP) hsP.style.display = "none";
    }

    function drillDownExtHier_(targetLevel, presetFilters) {
      hsPendingFilters = Object.assign(defaultHsFilterState_(), presetFilters || {});
      setHierarchyLevel(targetLevel, true);
    }
    window.drillDownExtHier_ = drillDownExtHier_;

    const _origSetHierLevel_v32 = setHierarchyLevel;
    setHierarchyLevel = function(level, sync = true) {
      if (String(level || "").trim().toUpperCase() === "SKPD") {
        setActiveModule("opd_skpd", true);
        const hl = document.getElementById("hierarchyLabel"); if (hl) hl.textContent = "SKPD / OPD";
        return;
      }
      const hsP = document.getElementById("hierarchyStagePanel");
      if (isExtHierLevel_(level)) {
        activeModule = "evaluasi";
        activeHierarchyLevel = String(level);
        activeViewMode = "carousel";
        setCardBottomSheet(false);
        document.getElementById("hierarchyLabel").textContent = activeHierarchyLevel;
        document.querySelectorAll("#hierarchyMenu .dd-item").forEach(btn => btn.classList.toggle("is-selected", btn.dataset.value === activeHierarchyLevel));
        document.getElementById("dashboardPanel").style.display = "none";
        document.getElementById("opdPanel").style.display = "none";
        document.getElementById("benchmarkPanel").style.display = "none";
        document.getElementById("adminPanel").style.display = "none";
        matrixPanelEl.style.display = "none";
        mainPanelEl.style.display = "none";
        localHeaderBarEl.style.display = "none";
        if (hsP) hsP.style.display = "flex";
        hsPage = 1;
        hsFilterState = hsPendingFilters || defaultHsFilterState_();
        hsPendingFilters = null;
        loadExtHierPanel_(level);
        if (typeof syncMobileMenuState === "function") syncMobileMenuState();
        return;
      }
      if (hsP) hsP.style.display = "none";
      _origSetHierLevel_v32(level, sync);
    };

    const _origSetActiveMod_v32 = setActiveModule;
    setActiveModule = function(modName, sync = false) {
      if (typeof startTopProgress_ === 'function') { startTopProgress_(); setTimeout(() => stopTopProgress_(), 260); }
      hideAllExtHierIfNeeded_();
      _origSetActiveMod_v32(modName, sync);
    };

    function ensureTopProgressBar_() {
      let bar = document.getElementById("appTopProgress");
      if (!bar) {
        bar = document.createElement("div");
        bar.id = "appTopProgress";
        bar.className = "app-top-progress";
        bar.innerHTML = `<div class="app-top-progress-inner"></div>`;
        document.body.appendChild(bar);
      }
      return bar;
    }
    let _topProgTimer = null;
    function startTopProgress_() {
      const bar = ensureTopProgressBar_();
      clearTimeout(_topProgTimer);
      bar.classList.remove("is-done");
      bar.classList.add("is-active");
    }
    function stopTopProgress_() {
      const bar = document.getElementById("appTopProgress");
      if (!bar) return;
      bar.classList.add("is-done");
      clearTimeout(_topProgTimer);
      _topProgTimer = setTimeout(() => { bar.classList.remove("is-active", "is-done"); }, 280);
    }
    function buildHsSkeletonHtml_(count) {
      return Array.from({ length: count || 8 }).map(() => `
        <div class="hs-skeleton-card" aria-hidden="true">
          <div class="hs-skel-row"><span class="hs-skel-line w-45"></span><span class="hs-skel-pill"></span></div>
          <div class="hs-skel-box"><span class="hs-skel-line w-85"></span><span class="hs-skel-line w-65"></span><span class="hs-skel-line w-75"></span></div>
          <span class="hs-skel-line w-90"></span>
          <div class="hs-skel-row"><span class="hs-skel-bar"></span><span class="hs-skel-bar"></span></div>
          <div class="hs-skel-row"><span class="hs-skel-btn"></span><span class="hs-skel-btn"></span></div>
        </div>`).join("");
    }
    function formatIndChipCode_(rawKode) {
      const k = String(rawKode || "").trim();
      if (!k) return "";
      if (/^IND[\s_#-]/i.test(k)) return k;
      return "IND #" + k;
    }
    function renderHsFilterPulse_(cb) {
      const grid = document.getElementById("hsGrid");
      const subEl = document.getElementById("hsSub");
      startTopProgress_();
      if (grid) grid.classList.add("is-filtering");
      if (subEl && !document.getElementById("hsProcPill")) {
        const pill = document.createElement("span");
        pill.id = "hsProcPill";
        pill.className = "hs-proc-pill";
        pill.innerHTML = `<span class="hs-mini-spin"></span> Memproses...`;
        subEl.appendChild(pill);
      }
      requestAnimationFrame(() => {
        setTimeout(() => {
          try { cb(); } finally {
            if (grid) grid.classList.remove("is-filtering");
            document.getElementById("hsProcPill")?.remove();
            stopTopProgress_();
          }
        }, 70);
      });
    }
    window.startTopProgress_ = startTopProgress_;
    window.stopTopProgress_ = stopTopProgress_;

    async function loadExtHierPanel_(level) {
      const grid = document.getElementById("hsGrid");
      document.getElementById("hsTitle").textContent = level;
      document.getElementById("hsYearBadge").textContent = String(activeTahun);
      startTopProgress_();
      if (grid) grid.innerHTML = buildHsSkeletonHtml_(8);
      try {
        const u = new URL(APPS_SCRIPT_WEB_APP_URL);
        u.searchParams.set("action", "get_hierarchy_level");
        u.searchParams.set("level", level);
        u.searchParams.set("tahun", String(activeTahun));
        const data = await parseApiJson(await fetch(u.toString()));
        if (!data || !data.ok) throw new Error(data?.message || "Gagal memuat " + level);
        hsDataCache = data;
        document.getElementById("hsCodeBadge").textContent = data.code || "L";
        const hsSubEl = document.getElementById("hsSub"); if (hsSubEl) hsSubEl.textContent = "Grid berderet proporsional • Indikator & Skor AI";
        renderExtHierGrid_();
      } catch (err) {
        if (grid) grid.innerHTML = `<div class="dash-empty" style="grid-column:1 / -1;">Gagal memuat: ${escapeHtml(err.message || err)}</div>`;
      } finally {
        stopTopProgress_();
      }
    }

    function renderHsCascadingFilters_(d) {
      const bar = document.getElementById("hsCascadingFilters");
      const resetBtn = document.getElementById("hsResetFilterBtn");
      if (!bar) return;
      const meta = HS_PARENT_META[d.level] || { parents: [] };
      const allItems = d.items || [];
      if (!meta.parents.length || !allItems.length) {
        bar.style.display = "none";
        bar.innerHTML = "";
        if (resetBtn) resetBtn.style.display = "none";
        return;
      }

      // Compute dependent options for each parent filter based on ALL OTHER active filters above it
      bar.style.display = "flex";
      const htmlFields = meta.parents.map((p, idx) => {
        const subset = allItems.filter(it => {
          for (let j = 0; j < idx; j++) {
            const up = meta.parents[j];
            const val = hsFilterState[up.key] || "ALL";
            if (val !== "ALL" && String(it[up.kodeField] || "") !== val) return false;
          }
          return true;
        });
        const optMap = new Map();
        subset.forEach(it => {
          const kv = String(it[p.kodeField] || "").trim();
          const nm = String(it[p.namaField] || kv).trim();
          if (kv && !optMap.has(kv)) optMap.set(kv, nm);
        });
        const sortedOpts = Array.from(optMap.entries()).sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }));
        const curVal = hsFilterState[p.key] || "ALL";
        const validVal = (curVal !== "ALL" && optMap.has(curVal)) ? curVal : "ALL";
        hsFilterState[p.key] = validVal;
        const optHtml = `<option value="ALL">Semua (${sortedOpts.length})</option>` + sortedOpts.map(([kv, nm]) => {
          const text = p.key === "opd" ? nm : `${kv} - ${nm}`;
          return `<option value="${escapeHtml(kv)}" ${validVal === kv ? "selected" : ""}>${escapeHtml(text)}</option>`;
        }).join("");
        return `<div class="hs-filter-field"><label>${escapeHtml(p.label)}</label><select class="glass-input hs-casc-sel" data-fkey="${escapeHtml(p.key)}">${optHtml}</select></div>`;
      }).join("");

      let auditHtml = "";
      if (HS_AUDIT_LEVELS.has(d.level)) {
        const qNow = (document.getElementById("hsSearchInput")?.value || "").trim().toLowerCase();
        const baseSubset = allItems.filter(it => {
          for (const p of meta.parents) {
            const fv = hsFilterState[p.key] || "ALL";
            if (fv !== "ALL" && String(it[p.kodeField] || "") !== fv) return false;
          }
          if (qNow && !`${it.kode} ${it.nama} ${it.nama_opd} ${it.nama_urusan || ""} ${it.nama_bidang || ""} ${it.nama_program || ""} ${it.nama_kegiatan || ""}`.toLowerCase().includes(qNow)) return false;
          return true;
        });
        const cntIndHas = baseSubset.filter(hsItemHasInd_).length;
        const cntIndEmpty = baseSubset.length - cntIndHas;
        const cntNoTgt = baseSubset.filter(it => hsItemHasInd_(it) && !hsItemHasTarget_(it)).length;
        const cntRealAny = baseSubset.filter(it => hsItemHasRealAng_(it) || hsItemHasRealKin_(it)).length;
        const cntRealAng = baseSubset.filter(hsItemHasRealAng_).length;
        const cntRealKin = baseSubset.filter(hsItemHasRealKin_).length;
        const cntRealNone = baseSubset.length - cntRealAny;
        const cntUpHas = baseSubset.filter(hsItemHasUpline_).length;
        const cntUpEmpty = baseSubset.length - cntUpHas;
        const upLvlName = d.level === "Program" ? "Sasaran" : (d.level === "Kegiatan" ? "Program" : "Kegiatan");
        const vInd = hsFilterState.indStatus || "ALL";
        const vReal = hsFilterState.realStatus || "ALL";
        const vUp = hsFilterState.uplineStatus || "ALL";
        const cls = (v) => v !== "ALL" ? "glass-input hs-casc-sel hs-audit-sel is-active-filter" : "glass-input hs-casc-sel hs-audit-sel";
        auditHtml = `
          <div class="hs-audit-row">
            <div class="hs-filter-field">
              <label>Status Indikator</label>
              <select class="${cls(vInd)}" data-audit-key="indStatus">
                <option value="ALL" ${vInd === "ALL" ? "selected" : ""}>Semua (${baseSubset.length})</option>
                <option value="HAS" ${vInd === "HAS" ? "selected" : ""}>Ada Indikator (${cntIndHas})</option>
                <option value="EMPTY" ${vInd === "EMPTY" ? "selected" : ""}>Belum Ada Indikator (${cntIndEmpty})</option>
                <option value="NO_TARGET" ${vInd === "NO_TARGET" ? "selected" : ""}>Ada Ind, Target Kosong (${cntNoTgt})</option>
              </select>
            </div>
            <div class="hs-filter-field">
              <label>Keterisian Realisasi</label>
              <select class="${cls(vReal)}" data-audit-key="realStatus">
                <option value="ALL" ${vReal === "ALL" ? "selected" : ""}>Semua (${baseSubset.length})</option>
                <option value="HAS_REAL" ${vReal === "HAS_REAL" ? "selected" : ""}>Terisi (Angg. / Kinerja) (${cntRealAny})</option>
                <option value="REAL_ANG" ${vReal === "REAL_ANG" ? "selected" : ""}>Realisasi Anggaran &gt; 0 (${cntRealAng})</option>
                <option value="REAL_KIN" ${vReal === "REAL_KIN" ? "selected" : ""}>Realisasi Kinerja Terisi (${cntRealKin})</option>
                <option value="NO_REAL" ${vReal === "NO_REAL" ? "selected" : ""}>Belum Ada Realisasi (${cntRealNone})</option>
              </select>
            </div>
            <div class="hs-filter-field">
              <label>Indikator Upline (${escapeHtml(upLvlName)})</label>
              <select class="${cls(vUp)}" data-audit-key="uplineStatus">
                <option value="ALL" ${vUp === "ALL" ? "selected" : ""}>Semua (${baseSubset.length})</option>
                <option value="HAS" ${vUp === "HAS" ? "selected" : ""}>Upline Dipetakan (${cntUpHas})</option>
                <option value="EMPTY" ${vUp === "EMPTY" ? "selected" : ""}>Upline Belum Dipetakan (${cntUpEmpty})</option>
              </select>
            </div>
          </div>`;
      }

      bar.innerHTML = `<div class="hs-parent-row">${htmlFields}</div>${auditHtml}`;
      bar.querySelectorAll("[data-fkey]").forEach(sel => {
        sel.addEventListener("change", () => {
          const fk = sel.dataset.fkey;
          hsFilterState[fk] = sel.value || "ALL";
          // Reset downstream filters when a parent changes
          const idx = meta.parents.findIndex(x => x.key === fk);
          for (let j = idx + 1; j < meta.parents.length; j++) hsFilterState[meta.parents[j].key] = "ALL";
          hsPage = 1;
          renderHsFilterPulse_(() => renderExtHierGrid_());
        });
      });
      bar.querySelectorAll("[data-audit-key]").forEach(sel => {
        sel.addEventListener("change", () => {
          const ak = sel.dataset.auditKey;
          hsFilterState[ak] = sel.value || "ALL";
          hsPage = 1;
          renderHsFilterPulse_(() => renderExtHierGrid_());
        });
      });

      const anyAuditActive = HS_AUDIT_LEVELS.has(d.level) && (
        (hsFilterState.indStatus || "ALL") !== "ALL" ||
        (hsFilterState.realStatus || "ALL") !== "ALL" ||
        (hsFilterState.uplineStatus || "ALL") !== "ALL"
      );
      const anyActive = meta.parents.some(p => (hsFilterState[p.key] || "ALL") !== "ALL") || anyAuditActive || Boolean((document.getElementById("hsSearchInput")?.value || "").trim());
      if (resetBtn) resetBtn.style.display = anyActive ? "" : "none";
    }

    function renderExtHierGrid_() {
      const d = hsDataCache; if (!d) return;
      renderHsCascadingFilters_(d);
      const meta = HS_PARENT_META[d.level] || { parents: [], next: "", nextKey: "" };
      const q = (document.getElementById("hsSearchInput")?.value || "").trim().toLowerCase();
      const filtered = (d.items || []).filter(it => {
        for (const p of meta.parents) {
          const fv = hsFilterState[p.key] || "ALL";
          if (fv !== "ALL" && String(it[p.kodeField] || "") !== fv) return false;
        }
        if (q && !`${it.kode} ${it.nama} ${it.nama_opd} ${it.nama_urusan || ""} ${it.nama_bidang || ""} ${it.nama_program || ""} ${it.nama_kegiatan || ""}`.toLowerCase().includes(q)) return false;
        if (HS_AUDIT_LEVELS.has(d.level) && !hsMatchAuditFilters_(it, hsFilterState)) return false;
        return true;
      });
      const sumPagu = filtered.reduce((s, x) => s + (x.pagu || 0), 0);
      const sumReal = filtered.reduce((s, x) => s + (x.realisasi || 0), 0);
      const avgPct = sumPagu > 0 ? Math.round((sumReal / sumPagu) * 10000) / 100 : null;

      const withInd = filtered.filter(x => Boolean(x.kode_indikator || x.nama_indikator)).length;
      const aiVals = filtered.filter(x => x.skor_ai !== null && x.skor_ai !== undefined).map(x => Number(x.skor_ai) <= 1 ? Number(x.skor_ai) * 100 : Number(x.skor_ai));
      const avgAi = aiVals.length ? Math.round((aiVals.reduce((a, b) => a + b, 0) / aiVals.length) * 10) / 10 : null;
      const revCnt = filtered.filter(x => x.perlu_review).length;
      const hsSubEl2 = document.getElementById("hsSub");
      if (hsSubEl2) hsSubEl2.innerHTML = `<span class="badge-glass" style="font-size:11px;padding:3px 9px;"><strong>${filtered.length.toLocaleString("id-ID")}</strong> ${escapeHtml(d.level)}</span> <span class="badge-glass" style="font-size:11px;padding:3px 9px;">Rata-rata: <strong>${avgAi !== null ? avgAi + "%" : "-"}</strong></span>`;
      const _hc = document.getElementById("hsKpiCount"); if (_hc) _hc.textContent = filtered.length.toLocaleString("id-ID");
      const k2 = document.getElementById("hsKpiPagu"); if (k2) { k2.textContent = withInd.toLocaleString("id-ID"); const t = k2.previousElementSibling?.querySelector("span"); if (t) t.textContent = "Ada Indikator"; }
      const k3 = document.getElementById("hsKpiReal"); if (k3) { k3.textContent = revCnt.toLocaleString("id-ID"); const t = k3.previousElementSibling?.querySelector("span"); if (t) t.textContent = "Perlu Review"; }
      const k4 = document.getElementById("hsKpiPct"); if (k4) { k4.textContent = avgAi !== null ? `${avgAi}%` : "—"; const t = k4.previousElementSibling?.querySelector("span"); if (t) t.textContent = "Rata-rata Skor AI"; }

      const grid = document.getElementById("hsGrid");
      const pager = document.getElementById("hsPager");
      if (!filtered.length) {
        grid.innerHTML = `<div class="dash-empty" style="grid-column:1 / -1;">Tidak ada data cocok untuk ${escapeHtml(d.level)}.</div>`;
        pager.innerHTML = "";
        return;
      }
      const totalPages = Math.max(1, Math.ceil(filtered.length / HS_PAGE_SIZE));
      if (hsPage > totalPages) hsPage = totalPages;
      const slice = filtered.slice((hsPage - 1) * HS_PAGE_SIZE, hsPage * HS_PAGE_SIZE);
      const canTrace = ["Program", "Kegiatan", "Sub Kegiatan"].includes(d.level);

      grid.innerHTML = slice.map(it => {
        const rawAi = it.skor_ai !== null && it.skor_ai !== undefined ? (Number(it.skor_ai) <= 1 ? Math.round(Number(it.skor_ai) * 100) : Math.round(Number(it.skor_ai))) : null;
        const cap = it.capaian_pct;
        const st = normalizeStatus(it.status_ai || (rawAi !== null ? "SELESAI" : "SIAP"));
        const ownIndList = Array.isArray(it.indikators) ? it.indikators : [];
        const indCodes = it.kode_indikator ? String(it.kode_indikator).split(/[;,]+/).map(x => x.trim()).filter(Boolean) : ownIndList.map(x => x.kode).filter(Boolean);
        const indTxt = ownIndList.length
          ? ownIndList.map(x => x.nama ? (x.satuan ? `${x.nama} (${x.satuan})` : x.nama) : `Indikator #${x.kode}`).join("; ")
          : (it.nama_indikator
              ? (it.satuan_indikator && !String(it.nama_indikator).includes(`(${it.satuan_indikator})`) ? `${it.nama_indikator} (${it.satuan_indikator})` : it.nama_indikator)
              : (it.kode_indikator ? `Indikator #${it.kode_indikator}` : "Belum ada indikator"));
        const parentLbl = d.level === "Bidang Urusan" ? `Urusan #${it.kode_urusan}: ${it.nama_urusan || "-"}`
          : d.level === "Program" ? `Bidang #${it.kode_bidang}: ${it.nama_bidang || "-"}`
          : d.level === "Kegiatan" ? `Program #${it.kode_program}: ${it.nama_program || "-"}`
          : d.level === "Sub Kegiatan" ? `Kegiatan #${it.kode_kegiatan}: ${it.nama_kegiatan || "-"}`
          : `Hierarki RPJMD & APBD (L3)`;

        const drillPayload = {};
        if (it.nama_opd) drillPayload.opd = it.nama_opd;
        if (it.kode_urusan) drillPayload.urusan = it.kode_urusan;
        if (it.kode_bidang) drillPayload.bidang = it.kode_bidang;
        if (it.kode_program) drillPayload.program = it.kode_program;
        if (it.kode_kegiatan) drillPayload.kegiatan = it.kode_kegiatan;
        if (d.level === "Urusan") drillPayload.urusan = it.kode;
        if (d.level === "Bidang Urusan") drillPayload.bidang = it.kode;
        if (d.level === "Program") drillPayload.program = it.kode;
        if (d.level === "Kegiatan") drillPayload.kegiatan = it.kode;
        const drillAttr = escapeHtml(JSON.stringify(drillPayload));
        const itemJson = escapeHtml(JSON.stringify(it));

        const pIndLabel = it.parent_ind_label || (d.level === "Program" ? "Indikator Sasaran" : d.level === "Kegiatan" ? "Indikator Program" : d.level === "Sub Kegiatan" ? "Indikator Kegiatan" : d.level === "Bidang Urusan" ? "Indikator Sasaran Terkait" : "");
        const pInds = Array.isArray(it.parent_indikators) ? it.parent_indikators : [];
        const pIndHtml = pIndLabel
          ? `<div class="hs-parent-ind-divider">
              <div class="hs-parent-ind-head">
                <span class="hs-parent-ind-title">${escapeHtml(pIndLabel.toUpperCase())}:</span>
                ${pInds.length
                  ? `<span class="hs-parent-ind-count">${pInds.length} IND</span>`
                  : `<span class="hs-unmapped-pill">Belum dipetakan</span>`}
              </div>
              ${pInds.length
                ? `<div class="hs-parent-ind-list">${pInds.map(pi => `<div class="hs-parent-ind-item">${pi.kode ? `<span class="hs-parent-ind-chip">${escapeHtml(formatIndChipCode_(pi.kode))}</span>` : ""}<span class="hs-parent-ind-text">${pi.nama ? escapeHtml(pi.nama) : `<em style="opacity:0.65;">Narasi belum ada di Master_Node/Indikator</em>`}</span></div>`).join("")}</div>`
                : `<div class="hs-parent-ind-empty">${d.level === "Program" ? "Hubungkan di sheet Relasi_Cascading (IND_L2 → L5)" : "Isi indikator pada level induk"}</div>`}
            </div>`
          : "";
        const isDoneEval = st === "SELESAI" && rawAi !== null;
        const isRev = Boolean(it.perlu_review) || (rawAi !== null && rawAi < 80);
        const sisaQuota = typeof quota === "object" && quota && typeof quota.remaining === "number" ? quota.remaining : 250;
        const evalBtnLabel = isDoneEval ? (isRev ? "↻ Review" : "✓ Selesai") : (st === "ANTRI" ? "Menilai..." : "Evaluasi AI");
        const evalBtnCls = isDoneEval ? (isRev ? "btn-primary-glass hs-eval-btn is-review" : "btn-primary-glass hs-eval-btn is-done") : "btn-primary-glass hs-eval-btn";
        const readOnlyLvl = typeof isReadOnlyLevel === "function" ? isReadOnlyLevel(d.level) : false;

        return `<article class="stage-card is-sasaran-card hs-card-enter" style="padding:14px;">
          <div class="card-body" style="height:100%;justify-content:space-between;gap:9px;">
            <div style="display:flex;flex-direction:column;gap:8px;">
              <div class="card-head">
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                  <strong class="font-display" style="font-size:14px;"># ${escapeHtml(d.level)} ${escapeHtml(it.kode)}</strong>
                </div>
                <span class="status-badge ${statusClass(st)}">${escapeHtml(st)}</span>
              </div>
              <div class="misi-box" style="font-size:11px;">
                <div><strong>${escapeHtml(parentLbl)}</strong></div>
                ${it.nama_opd ? `<div style="margin-top:2px;color:var(--text-secondary);">SKPD: ${escapeHtml(it.nama_opd)}</div>` : ""}
                ${pIndHtml}
              </div>
              <div style="font-size:13px;font-weight:600;line-height:1.38;">${escapeHtml(it.nama)}</div>
              <div class="kpi-grid">
                <div class="kpi-box"><div class="kpi-top"><span>Agregat ${activeTahun}</span><strong class="${toneByPct(cap)}">${cap !== null ? cap + "%" : "N/A"}</strong></div><div class="bar-track"><div class="bar-fill" style="width:${Math.min(100, cap ?? 0)}%;background:${barGradientByPct(cap)};"></div></div></div>
                <div class="kpi-box"><div class="kpi-top"><span>Skor AI</span><strong class="${toneByPct(rawAi)}">${rawAi !== null ? rawAi + "%" : "N/A"}</strong></div><div class="bar-track"><div class="bar-fill" style="width:${rawAi ?? 0}%;background:${barGradientByPct(rawAi)};"></div></div></div>
              </div>
              <div style="font-size:11.5px;color:var(--text-muted);display:flex;align-items:flex-start;justify-content:space-between;gap:8px;flex-wrap:nowrap;">
                <span style="min-width:0;flex:1 1 auto;line-height:1.4;"><strong>Indikator:</strong> ${escapeHtml(indTxt)}</span>
                <span class="bridge-chip" style="flex-shrink:0;white-space:nowrap;">${indCodes.length} Ind</span>
              </div>
              ${canTrace ? (() => {
                const rawTgt = it.target_indikator !== undefined && it.target_indikator !== null && String(it.target_indikator).trim() !== ""
                  ? String(it.target_indikator).trim()
                  : ((ownIndList.find(x => x.target) || {}).target || "");
                const unitTgt = it.satuan_indikator || ((ownIndList[0] || {}).satuan || "");
                const tgtLabel = rawTgt
                  ? (unitTgt && !rawTgt.toLowerCase().includes(unitTgt.toLowerCase()) ? `${rawTgt} ${unitTgt}` : rawTgt)
                  : "";
                const srcTitle = it.target_sumber ? ` title="${escapeHtml(it.target_sumber)}"` : "";
                return tgtLabel
                  ? `<div style="font-size:11px;display:flex;align-items:center;justify-content:space-between;gap:6px;padding:4px 8px;border-radius:8px;background:rgba(16,185,129,0.08);border:1px solid rgba(16,185,129,0.22);color:var(--text-primary);"${srcTitle}>
                      <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"><strong>Target ${activeTahun}:</strong> ${escapeHtml(tgtLabel)}</span>
                      <span style="font-size:9.5px;font-weight:700;color:#059669;flex-shrink:0;white-space:nowrap;">Sesudah</span>
                    </div>`
                  : (indCodes.length
                      ? `<div style="font-size:10.5px;color:var(--text-muted);opacity:0.75;padding:1px 2px;">Target ${activeTahun}: —</div>`
                      : "");
              })() : ""}
            </div>
            <div class="hs-card-actions" style="margin-top:4px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              ${(() => {
                if (d.level === "Bidang Urusan") return `<button type="button" class="nav-shortcut-pill" data-hs-upline="RPJMD">↖ RPJMD L1</button>`;
                if (d.level === "Program") return `<button type="button" class="nav-shortcut-pill" data-hs-upline="Renstra OPD" data-hs-up-opd="${escapeHtml(it.nama_opd || "")}">↖ Renstra L2</button>`;
                if (d.level === "Kegiatan") return `<button type="button" class="nav-shortcut-pill" data-hs-upline="Program" data-hs-up-code="${escapeHtml(it.kode_program || "")}">↖ Program</button>`;
                if (d.level === "Sub Kegiatan") return `<button type="button" class="nav-shortcut-pill" data-hs-upline="Kegiatan" data-hs-up-code="${escapeHtml(it.kode_kegiatan || "")}">↖ Kegiatan</button>`;
                return "";
              })()}
              <button type="button" class="btn-secondary-glass" style="min-height:28px;padding:3px 10px;font-size:10.5px;" data-hs-detail-json="${itemJson}" data-hs-lvl="${escapeHtml(d.level)}">Detail AI</button>
              <button type="button" class="${evalBtnCls}" data-hs-eval-json="${itemJson}" data-hs-lvl="${escapeHtml(d.level)}" ${readOnlyLvl || st === "ANTRI" || sisaQuota <= 0 ? "disabled" : ""}>${escapeHtml(evalBtnLabel)}</button>
              ${meta.next ? `<button type="button" class="btn-secondary-glass" style="min-height:28px;padding:3px 9px;font-size:10.5px;margin-left:auto;" data-drill-target="${escapeHtml(meta.next)}" data-drill-json="${drillAttr}">↗ ${escapeHtml(meta.next)}</button>` : ""}
            </div>
          </div>
        </article>`;
      }).join("");

      grid.querySelectorAll("[data-hs-detail-json]").forEach(btn => {
        btn.addEventListener("click", () => {
          try { openUnifiedNodeModal_(JSON.parse(btn.dataset.hsDetailJson || "{}"), btn.dataset.hsLvl || d.level, "kinerja"); } catch (e) {}
        });
      });
      grid.querySelectorAll("[data-hs-eval-json]").forEach(btn => {
        btn.addEventListener("click", () => {
          try {
            const obj = JSON.parse(btn.dataset.hsEvalJson || "{}");
            const force = btn.classList.contains("is-done") || btn.classList.contains("is-review");
            evaluateExtHierItem_(obj, btn.dataset.hsLvl || d.level, force, btn);
          } catch (e) {}
        });
      });
      grid.querySelectorAll("[data-hs-upline]").forEach(btn => {
        btn.addEventListener("click", () => {
          const target = btn.dataset.hsUpline;
          pushNavSnapshot_(d.level, Object.assign({}, hsFilterState));
          if (target === "RPJMD") { jumpToRpjmdL1_(""); return; }
          if (target === "Renstra OPD") { jumpToRenstraOpd_({ opd: btn.dataset.hsUpOpd || "" }); return; }
          if (target === "Program") { drillDownExtHier_("Program", { search: btn.dataset.hsUpCode || "" }); return; }
          if (target === "Kegiatan") { drillDownExtHier_("Kegiatan", { search: btn.dataset.hsUpCode || "" }); return; }
        });
      });
      grid.querySelectorAll("[data-drill-target]").forEach(btn => {
        btn.addEventListener("click", () => {
          try {
            pushNavSnapshot_(d.level, Object.assign({}, hsFilterState));
            drillDownExtHier_(btn.dataset.drillTarget, JSON.parse(btn.dataset.drillJson || "{}"));
          } catch (e) {}
        });
      });

      pager.innerHTML = totalPages > 1
        ? `<button type="button" class="btn-secondary-glass" style="min-height:32px;padding:4px 10px;font-size:11.5px;" ${hsPage <= 1 ? "disabled" : ""} id="hsPrevBtn">« Sebelumnya</button>
           <span class="dash-pill muted">Hal ${hsPage} / ${totalPages} • ${filtered.length} item</span>
           <button type="button" class="btn-secondary-glass" style="min-height:32px;padding:4px 10px;font-size:11.5px;" ${hsPage >= totalPages ? "disabled" : ""} id="hsNextBtn">Berikutnya »</button>`
        : "";
      document.getElementById("hsPrevBtn")?.addEventListener("click", () => { if (hsPage > 1) { hsPage--; renderExtHierGrid_(); } });
      document.getElementById("hsNextBtn")?.addEventListener("click", () => { if (hsPage < totalPages) { hsPage++; renderExtHierGrid_(); } });
    }

    let _hsSearchTimer = null;
    document.getElementById("hsSearchInput")?.addEventListener("input", () => {
      clearTimeout(_hsSearchTimer);
      startTopProgress_();
      _hsSearchTimer = setTimeout(() => { hsPage = 1; renderHsFilterPulse_(() => renderExtHierGrid_()); }, 140);
    });
    document.getElementById("hsResetFilterBtn")?.addEventListener("click", () => {
      hsFilterState = defaultHsFilterState_();
      const si = document.getElementById("hsSearchInput"); if (si) si.value = "";
      hsPage = 1; renderHsFilterPulse_(() => renderExtHierGrid_());
    });
    document.getElementById("hsRefreshBtn")?.addEventListener("click", () => loadExtHierPanel_(activeHierarchyLevel));

    // ========================================================================
    // CASCADING INTEGRASI L3 - L7 (PROGRAM / KEGIATAN / SUB KEGIATAN PER OPD)
    // ========================================================================
    let cascadeApbdCache = null;
    let cascadeApbdOpen = false;
    let cascadeApbdOpd = "ALL";
    let cascadeApbdQ = "";

    const _origRenderCascading_v32 = renderCascadingBoard;
    renderCascadingBoard = function() {
      _origRenderCascading_v32();
      const host = cascadeBoardEl.firstElementChild;
      if (!host) return;
      const drawer = document.createElement("div");
      drawer.id = "cascadeApbdDrawer";
      drawer.className = "cascade-apbd-drawer";
      drawer.innerHTML = `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
        <div>
          <strong class="font-display" style="font-size:14px;">Integrasi Anggaran L3–L7 &amp; Rincian SSH (${activeTahun})</strong>
          <div style="font-size:11px;color:var(--text-muted);">Terhubung otomatis ke Sasaran jika <code>Kode_Sasaran</code> diisi • data belum terpetakan dikelompokkan per OPD</div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
          <button type="button" id="cadToggleBtn" class="btn-secondary-glass" style="min-height:32px;padding:4px 12px;font-size:11.5px;">${cascadeApbdOpen ? "▾ Tutup Panel L3–L7" : "▸ Muat Integrasi L5–L7 (Program / Sub Kegiatan)"}</button>
        </div>
      </div>
      <div id="cadContentWrap" style="display:${cascadeApbdOpen ? "flex" : "none"};flex-direction:column;gap:8px;"></div>`;
      host.appendChild(drawer);

      document.getElementById("cadToggleBtn")?.addEventListener("click", async () => {
        cascadeApbdOpen = !cascadeApbdOpen;
        document.getElementById("cadToggleBtn").textContent = cascadeApbdOpen ? "▾ Tutup Panel L3–L7" : "▸ Muat Integrasi L5–L7 (Program / Sub Kegiatan)";
        const cw = document.getElementById("cadContentWrap");
        if (!cw) return;
        cw.style.display = cascadeApbdOpen ? "flex" : "none";
        if (cascadeApbdOpen) {
          if (!cascadeApbdCache || cascadeApbdCache.tahun !== activeTahun) await fetchCascadeApbdData_();
          renderCascadeApbdDrawer_();
        }
      });
      if (cascadeApbdOpen && cascadeApbdCache && cascadeApbdCache.tahun === activeTahun) renderCascadeApbdDrawer_();
    };

    async function fetchCascadeApbdData_() {
      const cw = document.getElementById("cadContentWrap");
      if (cw) cw.innerHTML = `<div class="dash-empty">Memuat Program, Kegiatan &amp; Sub Kegiatan ${activeTahun}...</div>`;
      const getLvl = async (lvl) => {
        const u = new URL(APPS_SCRIPT_WEB_APP_URL);
        u.searchParams.set("action", "get_hierarchy_level");
        u.searchParams.set("level", lvl);
        u.searchParams.set("tahun", String(activeTahun));
        return await parseApiJson(await fetch(u.toString()));
      };
      try {
        const [pRes, kRes, sRes] = await Promise.all([getLvl("Program"), getLvl("Kegiatan"), getLvl("Sub Kegiatan")]);
        cascadeApbdCache = {
          tahun: activeTahun,
          programs: pRes?.items || [],
          kegiatans: kRes?.items || [],
          subs: sRes?.items || [],
        };
      } catch (err) {
        if (cw) cw.innerHTML = `<div class="dash-empty">Gagal memuat integrasi L3–L7: ${escapeHtml(err.message || err)}</div>`;
      }
    }

    function renderCascadeApbdDrawer_() {
      const cw = document.getElementById("cadContentWrap");
      if (!cw || !cascadeApbdCache) return;
      const progs = cascadeApbdCache.programs || [];
      const kegs = cascadeApbdCache.kegiatans || [];
      const subs = cascadeApbdCache.subs || [];
      const opds = Array.from(new Set(progs.map(p => p.nama_opd).filter(Boolean))).sort();
      const q = cascadeApbdQ.trim().toLowerCase();

      const filteredProgs = progs.filter(p => {
        if (cascadeApbdOpd !== "ALL" && p.nama_opd !== cascadeApbdOpd) return false;
        if (q && !`${p.kode} ${p.nama} ${p.nama_opd}`.toLowerCase().includes(q)) return false;
        return true;
      });

      const byOpd = new Map();
      filteredProgs.forEach(p => {
        const nm = p.nama_opd || "OPD Belum Teridentifikasi";
        if (!byOpd.has(nm)) byOpd.set(nm, []);
        byOpd.get(nm).push(p);
      });

      const ctrlHtml = `<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <select id="cadOpdSel" class="glass-input" style="min-height:32px;font-size:11px;max-width:260px;"><option value="ALL">Semua OPD (${opds.length})</option>${opds.map(o => `<option value="${escapeHtml(o)}" ${cascadeApbdOpd === o ? "selected" : ""}>${escapeHtml(o)}</option>`).join("")}</select>
        <input id="cadSearchInp" type="search" class="glass-input" value="${escapeHtml(cascadeApbdQ)}" placeholder="Cari program / OPD..." style="min-height:32px;font-size:11px;width:210px;" />
        <span class="dash-pill muted">${filteredProgs.length} Program • ${kegs.length} Kegiatan • ${subs.length} Sub</span>
      </div>`;

      const groupsHtml = Array.from(byOpd.entries()).slice(0, 45).map(([opdName, list]) => {
        const opdPagu = list.reduce((s, x) => s + (x.pagu || 0), 0);
        const opdReal = list.reduce((s, x) => s + (x.realisasi || 0), 0);
        const opdPct = opdPagu > 0 ? Math.round((opdReal / opdPagu) * 10000) / 100 : null;
        const rows = list.map(p => {
          const kCnt = kegs.filter(k => k.kode_opd === p.kode_opd && k.kode_program === p.kode).length;
          const sCnt = subs.filter(sb => sb.kode_opd === p.kode_opd && sb.kode_program === p.kode).length;
          return `<div class="cad-item-row">
            <div style="flex:1 1 260px;min-width:0;">
              <span class="dt-code-chip">${escapeHtml(p.kode)}</span>
              <strong>${escapeHtml(p.nama)}</strong>
              ${p.kode_sasaran ? `<span class="bridge-chip" style="margin-left:4px;">↳ Sasaran ${escapeHtml(p.kode_sasaran)}</span>` : ""}
              <div style="font-size:10px;color:var(--text-muted);margin-top:2px;">${kCnt} Kegiatan • ${sCnt} Sub Kegiatan</div>
            </div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <span style="font-size:11px;"><strong>${fmtRupiahShort_(p.pagu)}</strong> (${p.serapan_pct !== null ? p.serapan_pct + "%" : "—"})</span>
              <button type="button" class="btn-secondary-glass" style="min-height:26px;padding:2px 8px;font-size:10px;" onclick="drillDownExtHier_('Sub Kegiatan', ${escapeHtml(JSON.stringify({ opd: p.nama_opd, program: p.kode }))})">↗ Sub Kegiatan</button>
              <button type="button" class="btn-secondary-glass" style="min-height:26px;padding:2px 8px;font-size:10px;" onclick="openLineageSshModal_('${escapeHtml(p.kode)}', '', '${escapeHtml(p.nama)}')">🔍 SSH</button>
            </div>
          </div>`;
        }).join("");
        return `<details class="cad-acc"${byOpd.size <= 3 ? " open" : ""}>
          <summary><span>${escapeHtml(opdName)} <span class="dash-pill muted">${list.length} Program</span></span><span>${fmtRupiahShort_(opdPagu)} • <strong class="${toneByPct(opdPct)}">${opdPct !== null ? opdPct + "%" : "—"}</strong></span></summary>
          <div class="cad-acc-body">${rows}</div>
        </details>`;
      }).join("");

      cw.innerHTML = ctrlHtml + (groupsHtml || `<div class="dash-empty">Tidak ada Program yang cocok dengan filter.</div>`);
      document.getElementById("cadOpdSel")?.addEventListener("change", e => { cascadeApbdOpd = e.target.value || "ALL"; renderCascadeApbdDrawer_(); });
      document.getElementById("cadSearchInp")?.addEventListener("input", e => { cascadeApbdQ = e.target.value || ""; renderCascadeApbdDrawer_(); });
    }


    // === ONBOARDING OPERATOR (1 LAYAR) ===
    function openOnboardingModal_() { document.getElementById("onboardingBackdrop")?.classList.add("open"); }
    function closeOnboardingModal_() {
      document.getElementById("onboardingBackdrop")?.classList.remove("open");
      try { localStorage.setItem("dask_onboarding_seen_v33", "1"); } catch (e) {}
    }
    document.getElementById("btnGuideToggle")?.addEventListener("click", openOnboardingModal_);
    document.getElementById("closeOnboardingBtn")?.addEventListener("click", closeOnboardingModal_);
    document.getElementById("doneOnboardingBtn")?.addEventListener("click", closeOnboardingModal_);
    document.getElementById("onboardingBackdrop")?.addEventListener("click", e => { if (e.target.id === "onboardingBackdrop") closeOnboardingModal_(); });
    setTimeout(() => {
      try {
        if (!localStorage.getItem("dask_onboarding_seen_v33") && document.getElementById("userProfilePill")?.textContent?.includes("OPERATOR")) {
          openOnboardingModal_();
        }
      } catch (e) {}
    }, 1800);

// ============================================================================
// V34: 6-PILLAR NAVIGATION, CONTEXT SUB-TAB BAR & NEW PANELS
// ============================================================================
(function initV34Navigation_() {
  let v34Pillar = "home";
  let v34Sub = "kinerja";
  let amxCache = null;

  const V34_SUBTABS = {
    home: [
      { id: "kinerja", label: "Kinerja & AI" },
      { id: "apbd", label: "Struktur APBD" },
    ],
    perencanaan: [
      { id: "Sasaran", label: "RPJMD", tag: "L1" },
      { id: "Renstra OPD", label: "Renstra OPD", tag: "L2" },
      { id: "Bidang Urusan", label: "Bidang Urusan", tag: "L4" },
      { id: "Program", label: "Program", tag: "L5" },
      { id: "Kegiatan", label: "Kegiatan", tag: "L6" },
      { id: "Sub Kegiatan", label: "Sub Kegiatan", tag: "L7" },
      { id: "cascading", label: "Cascading" },
    ],
    anggaran: [], // Single view (SKPD Matriks Expand/Collapse) -> Panel judul kedua hidden
    evaluasi: [
      { id: "capaian", label: "Capaian Indikator" },
      { id: "benchmark", label: "Benchmark Sulteng" },
      { id: "realisasi_opd", label: "Realisasi Anggaran" },
      { id: "tagging", label: "Tagging", tag: "Segera" },
      { id: "sumber_dana", label: "Sumber Dana", tag: "Segera" },
    ],
    input: [
      { id: "kinerja_ref", label: "Kinerja & Referensi" },
      { id: "hierarki_org", label: "Hierarki Organisasi" },
      { id: "transaksi_apbd", label: "Transaksi APBD" },
    ],
    settings: [], // Single view (Kontrol Panel) -> Panel judul kedua hidden
  };

  function hideAllV34Panels_() {
    ["anggaranMatrixPanel", "realisasiOpdPanel", "placeholderEvalPanel", "inputHubPanel", "renstraOpdPanel"].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.style.display = "none";
    });
  }

  function hideAllCorePanels_() {
    ["dashboardPanel", "hierarchyStagePanel", "renstraOpdPanel", "opdPanel", "benchmarkPanel", "adminPanel"].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.style.display = "none";
    });
    if (typeof matrixPanelEl !== "undefined" && matrixPanelEl) matrixPanelEl.style.display = "none";
    if (typeof mainPanelEl !== "undefined" && mainPanelEl) mainPanelEl.style.display = "none";
    if (typeof localHeaderBarEl !== "undefined" && localHeaderBarEl) localHeaderBarEl.style.display = "none";
  }

  function syncV34RbacVisibility_() {
    const role = String(daskSession?.user?.role || "").toUpperCase();
    const inpBtn = document.getElementById("pillarInputBtn");
    const setBtn = document.getElementById("pillarSettingsBtn");
    if (inpBtn) inpBtn.style.display = (!role || role === "VIEWER") ? "none" : "";
    if (setBtn) setBtn.style.display = (role === "ADMIN") ? "" : "none";
  }

  function renderContextSubTabBar_(pillar, activeSub) {
    const bar = document.getElementById("contextSubTabBar");
    if (!bar) return;
    const tabs = V34_SUBTABS[pillar] || [];
    if (tabs.length < 2) {
      bar.style.display = "none";
      bar.innerHTML = "";
      return;
    }
    bar.style.display = "flex";
    bar.innerHTML = tabs.map(t => `<button type="button" class="ctx-tab-btn ${t.id === activeSub ? "is-active" : ""}" data-ctx-sub="${escapeHtml(t.id)}">${escapeHtml(t.label)}${t.tag ? `<span class="ctx-tab-tag">${escapeHtml(t.tag)}</span>` : ""}</button>`).join("");
    bar.querySelectorAll("[data-ctx-sub]").forEach(btn => {
      btn.addEventListener("click", () => selectV34Route_(pillar, btn.dataset.ctxSub));
    });
  }

  function updateActivePillarButtons_(pillar) {
    document.querySelectorAll(".v34-pillar-btn").forEach(b => b.classList.toggle("is-active", b.dataset.pillar === pillar));
    document.querySelectorAll("[data-v34-mbn]").forEach(b => b.classList.toggle("is-active", b.dataset.v34Mbn === pillar));
  }

  function selectV34Route_(pillar, sub) {
    v34Pillar = pillar;
    const tabs = V34_SUBTABS[pillar] || [];
    v34Sub = sub || (tabs.length ? tabs[0].id : "");
    updateActivePillarButtons_(pillar);
    renderContextSubTabBar_(pillar, v34Sub);
    hideAllV34Panels_();

    if (pillar === "home") {
      setActiveModule("dashboard", true);
      if (typeof switchDashMainSubTab_ === "function") switchDashMainSubTab_(v34Sub === "apbd" ? "apbd" : "kinerja");
      return;
    }

    if (pillar === "perencanaan") {
      if (v34Sub === "cascading") {
        setActiveModule("evaluasi", false);
        setViewMode("cascading", true);
      } else if (v34Sub === "Renstra OPD") {
        hideAllCorePanels_();
        const rp = document.getElementById("renstraOpdPanel");
        if (rp) rp.style.display = "flex";
        if (typeof loadRenstraOpdPanel_ === "function") loadRenstraOpdPanel_(false);
      } else {
        setActiveModule("evaluasi", false);
        setHierarchyLevel(v34Sub, true);
      }
      return;
    }

    if (pillar === "anggaran") {
      hideAllCorePanels_();
      const p = document.getElementById("anggaranMatrixPanel");
      if (p) p.style.display = "flex";
      loadAnggaranMatrix_();
      return;
    }

    if (pillar === "evaluasi") {
      if (v34Sub === "capaian") {
        setActiveModule("evaluasi", false);
        setViewMode("capaian", true);
      } else if (v34Sub === "benchmark") {
        setActiveModule("benchmark_sulteng", true);
      } else if (v34Sub === "realisasi_opd") {
        hideAllCorePanels_();
        const p = document.getElementById("realisasiOpdPanel");
        if (p) p.style.display = "flex";
        loadRealisasiOpdPanel_();
      } else {
        hideAllCorePanels_();
        const p = document.getElementById("placeholderEvalPanel");
        if (p) p.style.display = "flex";
        const isTag = v34Sub === "tagging";
        document.getElementById("peTitle").textContent = isTag ? "Tagging Prioritas" : "Sumber Dana";
        document.getElementById("peSub").textContent = isTag
          ? "Pemetaan anggaran ke prioritas tematik (Stunting, Kemiskinan Ekstrem, Infrastruktur, dll.)"
          : "Distribusi anggaran menurut sumber pendanaan (DAU, DAK, PAD, DBH, dll.)";
        document.getElementById("peBody").innerHTML = isTag
          ? `<strong>Belum ada data Tagging untuk tahun ${activeTahun}.</strong><br/>Struktur halaman sudah siap. Ketika file Tagging tersedia, unggah melalui menu <strong>Input → Kinerja &amp; Referensi</strong> untuk mengaktifkan grafik dan filter otomatis.`
          : `<strong>Belum ada data Sumber Dana untuk tahun ${activeTahun}.</strong><br/>Struktur halaman sudah siap. Siapkan kolom <code>Tahun, Kode_SKPD, Kode_Sub_Kegiatan, Sumber_Dana, Pagu, Realisasi</code> dan impor melalui menu <strong>Input → Transaksi APBD</strong>.`;
      }
      return;
    }

    if (pillar === "input") {
      hideAllCorePanels_();
      const p = document.getElementById("inputHubPanel");
      if (p) p.style.display = "flex";
      renderInputHub_(v34Sub || "kinerja_ref");
      return;
    }

    if (pillar === "settings") {
      setActiveModule("admin_panel", true);
      return;
    }
  }
  window.selectV34Route_ = selectV34Route_;

  // === INPUT HUB (3 GROUPED CATEGORIES) ===
  const INPUT_HUB_ITEMS = {
    kinerja_ref: {
      title: "Input Data — Kinerja & Referensi",
      cards: [
        { title: "Matriks Indikator", desc: "Kelola master indikator RPJMD & Renstra (tambah, edit, hapus).", action: "matriks" },
        { title: "Tujuan (L1)", desc: "CRUD & import daftar Tujuan pembangunan daerah.", action: "hier", val: "Tujuan" },
        { title: "Sasaran (L2)", desc: "CRUD & import daftar Sasaran serta tautan ke Indikator Tujuan.", action: "hier", val: "Sasaran" },
        { title: "Benchmark Sulteng", desc: "Kelola data pembanding 13 Kabupaten/Kota Sulawesi Tengah.", action: "benchmark" },
        { title: "Tagging Prioritas", desc: "Siap pakai untuk impor daftar tagging prioritas (Paste Excel/CSV).", action: "apbd_imp", val: "APBD_PRIORITAS" },
      ],
    },
    hierarki_org: {
      title: "Input Data — Hierarki Organisasi",
      cards: [
        { title: "OPD / SKPD", desc: "Import daftar SKPD dan penugasan akun PIC Operator.", action: "apbd_imp", val: "OPD_SKPD" },
        { title: "Urusan (L3)", desc: "Kelola referensi Urusan pemerintahan (Kode_Urusan, Pagu, Realisasi).", action: "hier", val: "Urusan" },
        { title: "Bidang Urusan (L4)", desc: "Kelola Bidang Urusan di bawah masing-masing Urusan.", action: "hier", val: "Bidang Urusan" },
        { title: "Program (L5)", desc: "Kelola Program per SKPD (kunci Kode_SKPD|Kode).", action: "hier", val: "Program" },
        { title: "Kegiatan (L6)", desc: "Kelola Kegiatan di bawah Program per SKPD.", action: "hier", val: "Kegiatan" },
        { title: "Sub Kegiatan (L7)", desc: "Kelola Sub Kegiatan & realisasi anggaran per SKPD.", action: "hier", val: "Sub Kegiatan" },
      ],
    },
    transaksi_apbd: {
      title: "Input Data — Transaksi APBD & SSH",
      cards: [
        { title: "APBD_Tahapan", desc: "Import daftar tahapan anggaran (T1–T25) & total belanja.", action: "apbd_imp", val: "APBD_TAHAPAN" },
        { title: "APBD_Rekening", desc: "Import ringkasan rekening 4.x / 5.x / 6.x (otomatis Plain Text).", action: "apbd_imp", val: "APBD_REKENING" },
        { title: "APBD_Urusan", desc: "Import rekapitulasi anggaran menurut Urusan.", action: "apbd_imp", val: "APBD_URUSAN" },
        { title: "APBD_Lineage", desc: "Import jejak perubahan/kelahiran anggaran antar tahapan.", action: "apbd_imp", val: "APBD_LINEAGE" },
        { title: "APBD_Rincian_SSH", desc: "Import rincian komponen SSH (jendela aktif 2 tahun).", action: "apbd_imp", val: "APBD_RINCIAN_SSH" },
        { title: "APBD_SSH_Master", desc: "Import daftar harga satuan standar maksimum (cek > Max).", action: "apbd_imp", val: "APBD_SSH_MASTER" },
      ],
    },
  };

  function renderInputHub_(cat) {
    const def = INPUT_HUB_ITEMS[cat] || INPUT_HUB_ITEMS.kinerja_ref;
    document.getElementById("ihTitle").textContent = def.title;
    const grid = document.getElementById("inputHubGrid");
    if (!grid) return;
    grid.innerHTML = def.cards.map((c, i) => `<article class="hs-card">
      <div>
        <strong class="font-display" style="font-size:14px;">${escapeHtml(c.title)}</strong>
        <p style="margin:6px 0 0;font-size:12px;color:var(--text-secondary);line-height:1.45;">${escapeHtml(c.desc)}</p>
      </div>
      <div class="hs-card-actions" style="margin-top:8px;">
        <button type="button" class="btn-primary-glass" style="min-height:32px;padding:5px 14px;font-size:11.5px;" data-ih-idx="${i}">Buka / Import</button>
      </div>
    </article>`).join("");
    grid.querySelectorAll("[data-ih-idx]").forEach(btn => {
      btn.addEventListener("click", () => {
        const c = def.cards[Number(btn.dataset.ihIdx)];
        if (!c) return;
        if (c.action === "matriks") setActiveModule("matriks_indikator", true);
        else if (c.action === "benchmark") setActiveModule("benchmark_sulteng", true);
        else if (c.action === "apbd_imp") openApbdImportModal_(c.val);
        else if (c.action === "hier") selectV34Route_("perencanaan", c.val);
      });
    });
  }

  // === ANGGARAN -> SKPD (MATRIKS EXPAND / COLLAPSE + FULL NARASI L3-L7 + HYBRID PRO) ===
  async function loadAnggaranMatrix_() {
    const wrap = document.getElementById("amxTreeWrap");
    document.getElementById("amxYearBadge").textContent = String(activeTahun);
    if (wrap) wrap.innerHTML = `<div class="dash-empty">Memuat matriks lengkap SKPD → Urusan → Bidang → Program → Kegiatan → Sub Kegiatan...</div>`;
    const getLvl = async (lvl) => {
      const u = new URL(APPS_SCRIPT_WEB_APP_URL);
      u.searchParams.set("action", "get_hierarchy_level");
      u.searchParams.set("level", lvl);
      u.searchParams.set("tahun", String(activeTahun));
      return await parseApiJson(await fetch(u.toString()));
    };
    try {
      const [uRes, bRes, pRes, kRes, sRes] = await Promise.all([
        getLvl("Urusan"), getLvl("Bidang Urusan"), getLvl("Program"), getLvl("Kegiatan"), getLvl("Sub Kegiatan")
      ]);
      const urMap = {}, bdMap = {}, prMap = {}, kgMap = {}, prObj = {}, kgObj = {};
      (uRes?.items || []).forEach(x => { if (x.kode) urMap[x.kode] = x.nama || x.kode; });
      (bRes?.items || []).forEach(x => { if (x.kode) bdMap[x.kode] = x.nama || x.kode; });
      (pRes?.items || []).forEach(x => {
        if (x.kode) {
          if (x.kode_opd) { prMap[x.kode_opd + "|" + x.kode] = x.nama || x.kode; prObj[x.kode_opd + "|" + x.kode] = x; }
          if (!prMap[x.kode]) prMap[x.kode] = x.nama || x.kode;
          if (!prObj[x.kode]) prObj[x.kode] = x;
        }
      });
      (kRes?.items || []).forEach(x => {
        if (x.kode) {
          if (x.kode_opd) { kgMap[x.kode_opd + "|" + x.kode] = x.nama || x.kode; kgObj[x.kode_opd + "|" + x.kode] = x; }
          if (!kgMap[x.kode]) kgMap[x.kode] = x.nama || x.kode;
          if (!kgObj[x.kode]) kgObj[x.kode] = x;
        }
      });
      amxCache = { tahun: activeTahun, progs: pRes?.items || [], kegs: kRes?.items || [], subs: sRes?.items || [], urMap, bdMap, prMap, kgMap, prObj, kgObj };
      const opds = Array.from(new Set(amxCache.progs.map(p => p.nama_opd).filter(Boolean))).sort();
      const opdSel = document.getElementById("amxOpdFilter");
      if (opdSel) opdSel.innerHTML = `<option value="ALL">Semua SKPD (${opds.length})</option>` + opds.map(o => `<option value="${escapeHtml(o)}">${escapeHtml(o)}</option>`).join("");
      renderAnggaranMatrix_();
    } catch (err) {
      if (wrap) wrap.innerHTML = `<div class="dash-empty">Gagal memuat matriks: ${escapeHtml(err.message || err)}</div>`;
    }
  }

  function renderAiPill_(item, levelLabel) {
    if (!item) return "";
    const indCnt = item.kode_indikator ? item.kode_indikator.split(/[;,]+/).map(x => x.trim()).filter(Boolean).length : 0;
    const rawAi = item.skor_ai !== null && item.skor_ai !== undefined ? (Number(item.skor_ai) <= 1 ? Math.round(Number(item.skor_ai) * 100) : Math.round(Number(item.skor_ai))) : null;
    const cls = rawAi === null ? "muted" : (rawAi >= 80 ? "" : (rawAi >= 60 ? "warn" : "bad"));
    const lbl = rawAi !== null ? `🎯 ${indCnt} Ind • AI ${rawAi}%` : (indCnt ? `🎯 ${indCnt} Ind • AI —` : `🎯 Kinerja & AI`);
    const payload = escapeHtml(JSON.stringify(item));
    return `<button type="button" class="dash-pill ${cls}" style="cursor:pointer;border:none;" data-amx-node-json="${payload}" data-amx-node-lvl="${escapeHtml(levelLabel)}" onclick="event.stopPropagation();">${escapeHtml(lbl)}</button>`;
  }

  function renderAnggaranMatrix_() {
    const wrap = document.getElementById("amxTreeWrap");
    if (!wrap || !amxCache) return;
    const { urMap, bdMap, prMap, kgMap, prObj, kgObj } = amxCache;
    const q = (document.getElementById("amxSearchInput")?.value || "").trim().toLowerCase();
    const opdF = document.getElementById("amxOpdFilter")?.value || "ALL";
    const subs = (amxCache.subs || []).filter(s => {
      if (opdF !== "ALL" && s.nama_opd !== opdF) return false;
      const uN = urMap[s.kode_urusan] || s.nama_urusan || "";
      const bN = bdMap[s.kode_bidang] || s.nama_bidang || "";
      const pN = prMap[s.kode_opd + "|" + s.kode_program] || prMap[s.kode_program] || s.nama_program || "";
      const kN = kgMap[s.kode_opd + "|" + s.kode_kegiatan] || kgMap[s.kode_kegiatan] || s.nama_kegiatan || "";
      if (q && !`${s.kode} ${s.nama} ${s.nama_opd} ${uN} ${bN} ${pN} ${kN}`.toLowerCase().includes(q)) return false;
      return true;
    });

    const skpdMap = new Map();
    subs.forEach(s => {
      const opd = s.nama_opd || "SKPD Belum Teridentifikasi";
      const uNama = urMap[s.kode_urusan] || s.nama_urusan || s.kode_urusan || "Urusan";
      const bNama = bdMap[s.kode_bidang] || s.nama_bidang || s.kode_bidang || "Bidang";
      const pNama = prMap[s.kode_opd + "|" + s.kode_program] || prMap[s.kode_program] || s.nama_program || s.kode_program || "Program";
      const kNama = kgMap[s.kode_opd + "|" + s.kode_kegiatan] || kgMap[s.kode_kegiatan] || s.nama_kegiatan || s.kode_kegiatan || "Kegiatan";
      const ur = `${s.kode_urusan || "-"}||${uNama}`;
      const bd = `${s.kode_bidang || "-"}||${bNama}`;
      const pr = `${s.kode_opd || ""}|${s.kode_program || "-"}||${pNama}`;
      const kg = `${s.kode_opd || ""}|${s.kode_kegiatan || "-"}||${kNama}`;
      if (!skpdMap.has(opd)) skpdMap.set(opd, new Map());
      const mUr = skpdMap.get(opd);
      if (!mUr.has(ur)) mUr.set(ur, new Map());
      const mBd = mUr.get(ur);
      if (!mBd.has(bd)) mBd.set(bd, new Map());
      const mPr = mBd.get(bd);
      if (!mPr.has(pr)) mPr.set(pr, new Map());
      const mKg = mPr.get(pr);
      if (!mKg.has(kg)) mKg.set(kg, []);
      mKg.get(kg).push(s);
    });

    const totPagu = subs.reduce((a, b) => a + (b.pagu || 0), 0);
    const totReal = subs.reduce((a, b) => a + (b.realisasi || 0), 0);
    const avgPct = totPagu > 0 ? Math.round((totReal / totPagu) * 10000) / 100 : null;
    document.getElementById("amxCountBadge").textContent = `${skpdMap.size} SKPD`;
    document.getElementById("amxKpiSkpd").textContent = String(skpdMap.size);
    document.getElementById("amxKpiPagu").textContent = fmtRupiahShort_(totPagu);
    document.getElementById("amxKpiReal").textContent = fmtRupiahShort_(totReal);
    document.getElementById("amxKpiPct").textContent = avgPct !== null ? `${avgPct}%` : "—";

    const fmtMetrics = (pg, rl) => {
      const pct = pg > 0 ? Math.round((rl / pg) * 10000) / 100 : null;
      return `<div class="amx-metrics"><span>${fmtRupiahShort_(pg)}</span><span style="color:var(--text-muted);">Real ${fmtRupiahShort_(rl)}</span><span class="amx-mini-bar"><span style="width:${Math.max(0, Math.min(100, pct || 0))}%;background:${gradIndikator_(pct)};"></span></span><strong class="${toneByPct(pct)}">${pct !== null ? pct + "%" : "—"}</strong></div>`;
    };
    const sumList = (arr) => ({ p: arr.reduce((a, x) => a + (x.pagu || 0), 0), r: arr.reduce((a, x) => a + (x.realisasi || 0), 0) });

    if (!skpdMap.size) {
      wrap.innerHTML = `<div class="dash-empty">Tidak ada data cocok untuk matriks SKPD.</div>`;
      return;
    }

    const html = Array.from(skpdMap.entries()).sort((a, b) => a[0].localeCompare(b[0])).map(([opdName, mUr]) => {
      const allOpdSubs = [];
      const urHtml = Array.from(mUr.entries()).map(([urKey, mBd]) => {
        const [uKode, uNama] = urKey.split("||");
        const allUrSubs = [];
        const bdHtml = Array.from(mBd.entries()).map(([bdKey, mPr]) => {
          const [bKode, bNama] = bdKey.split("||");
          const allBdSubs = [];
          const prHtml = Array.from(mPr.entries()).map(([prKey, mKg]) => {
            const [pFullKey, pNama] = prKey.split("||");
            const pKode = pFullKey.split("|")[1] || pFullKey;
            const pItem = prObj[pFullKey] || prObj[pKode] || { kode: pKode, nama: pNama, nama_opd: opdName, kode_urusan: uKode, nama_urusan: uNama, kode_bidang: bKode, nama_bidang: bNama };
            const allPrSubs = [];
            const kgHtml = Array.from(mKg.entries()).map(([kgKey, leafArr]) => {
              const [kFullKey, kNama] = kgKey.split("||");
              const kKode = kFullKey.split("|")[1] || kFullKey;
              const kItem = kgObj[kFullKey] || kgObj[kKode] || { kode: kKode, nama: kNama, nama_opd: opdName, kode_urusan: uKode, nama_urusan: uNama, kode_bidang: bKode, nama_bidang: bNama, kode_program: pKode, nama_program: pNama };
              allPrSubs.push(...leafArr);
              const kt = sumList(leafArr);
              const leavesHtml = leafArr.map(lf => {
                const lfEnriched = Object.assign({}, lf, { nama_urusan: uNama, nama_bidang: bNama, nama_program: pNama, nama_kegiatan: kNama });
                return `<div class="amx-leaf">
                  <div style="flex:1 1 240px;min-width:0;"><span class="dt-code-chip">${escapeHtml(lf.kode)}</span> <strong>${escapeHtml(lf.nama)}</strong></div>
                  <div class="amx-metrics">
                    ${renderAiPill_(lfEnriched, "Sub Kegiatan")}
                    <span>${fmtRupiahShort_(lf.pagu)}</span>
                    <strong class="${toneByPct(lf.serapan_pct)}">${lf.serapan_pct !== null ? lf.serapan_pct + "%" : "—"}</strong>
                    <button type="button" class="btn-secondary-glass" style="min-height:24px;padding:1px 7px;font-size:10px;" onclick="openUnifiedNodeModal_(${escapeHtml(JSON.stringify(lfEnriched))}, 'Sub Kegiatan', 'anggaran')">📋 Rekening &amp; SSH</button>
                  </div>
                </div>`;
              }).join("");
              return `<details class="amx-node"><summary><span><span class="dt-code-chip">L6 ${escapeHtml(kKode)}</span> ${escapeHtml(kNama)}</span><span style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">${renderAiPill_(kItem, "Kegiatan")}${fmtMetrics(kt.p, kt.r)}</span></summary><div class="amx-body">${leavesHtml}</div></details>`;
            }).join("");
            allBdSubs.push(...allPrSubs);
            const pt = sumList(allPrSubs);
            return `<details class="amx-node lvl-prog"><summary><span><span class="dt-code-chip">L5 ${escapeHtml(pKode)}</span> ${escapeHtml(pNama)}</span><span style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">${renderAiPill_(pItem, "Program")}${fmtMetrics(pt.p, pt.r)}</span></summary><div class="amx-body">${kgHtml}</div></details>`;
          }).join("");
          allUrSubs.push(...allBdSubs);
          const bt = sumList(allBdSubs);
          return `<details class="amx-node"><summary><span><span class="dt-code-chip">L4 ${escapeHtml(bKode)}</span> ${escapeHtml(bNama)}</span>${fmtMetrics(bt.p, bt.r)}</summary><div class="amx-body">${prHtml}</div></details>`;
        }).join("");
        allOpdSubs.push(...allUrSubs);
        const ut = sumList(allUrSubs);
        return `<details class="amx-node lvl-urusan"><summary><span><span class="dt-code-chip">L3 ${escapeHtml(uKode)}</span> ${escapeHtml(uNama)}</span>${fmtMetrics(ut.p, ut.r)}</summary><div class="amx-body">${bdHtml}</div></details>`;
      }).join("");
      const ot = sumList(allOpdSubs);
      return `<details class="amx-node lvl-skpd"${skpdMap.size <= 2 ? " open" : ""}><summary><span>🏛 ${escapeHtml(opdName)} <span class="dash-pill muted">${allOpdSubs.length} Sub</span></span>${fmtMetrics(ot.p, ot.r)}</summary><div class="amx-body">${urHtml}</div></details>`;
    }).join("");

    wrap.innerHTML = html;
    wrap.querySelectorAll("[data-amx-node-json]").forEach(btn => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        try { openUnifiedNodeModal_(JSON.parse(btn.dataset.amxNodeJson || "{}"), btn.dataset.amxNodeLvl || "Program", "kinerja"); } catch (err) {}
      });
    });
  }

  // === EVALUASI AI LANGSUNG UNTUK LEVEL L3 - L7 ===
  async function evaluateExtHierItem_(item, levelLabel, forceRefresh, triggerBtn) {
    if (!item || !item.kode) return;
    const lvl = String(levelLabel || activeHierarchyLevel || "Program").trim();
    const pInds = Array.isArray(item.parent_indikators) ? item.parent_indikators : [];
    const parentKode = lvl === "Bidang Urusan" ? (item.kode_urusan || "")
      : lvl === "Program" ? (item.kode_bidang || "")
      : lvl === "Kegiatan" ? (item.kode_program || "")
      : lvl === "Sub Kegiatan" ? (item.kode_kegiatan || "")
      : "";
    const parentNarasi = lvl === "Bidang Urusan" ? (item.nama_urusan || "")
      : lvl === "Program" ? (item.nama_bidang || "")
      : lvl === "Kegiatan" ? (item.nama_program || "")
      : lvl === "Sub Kegiatan" ? (item.nama_kegiatan || "")
      : "";
    const indDetails = (item.kode_indikator || item.nama_indikator)
      ? [{
          kode_indikator: item.kode_indikator || "",
          indikator: item.nama_indikator || (item.kode_indikator ? `Indikator #${item.kode_indikator}` : ""),
          polaritas: item.polaritas_indikator || "Maximize",
          satuan: item.satuan_indikator || ""
        }]
      : [];

    if (!pInds.length && lvl === "Program") {
      showToast(`Catatan: Program ${item.kode} belum punya Indikator Sasaran di Relasi_Cascading — AI akan memberi catatan pemetaan.`);
    }

    const prevText = triggerBtn ? triggerBtn.textContent : "";
    if (triggerBtn) { triggerBtn.disabled = true; triggerBtn.textContent = "Menilai..."; }
    item.status_ai = "ANTRI";

    try {
      const payload = {
        action: "evaluate",
        level: lvl,
        tahun: activeTahun,
        kode: item.kode,
        kode_opd: item.kode_opd || "",
        parent_kode: parentKode,
        parent_narasi: parentNarasi,
        parent_indikators: pInds,
        rumusan: item.nama || "",
        indikator_detail: indDetails,
        sumber_data: `RKPD/APBD ${activeTahun}`,
        force_refresh: Boolean(forceRefresh),
      };
      const res = await fetch(APPS_SCRIPT_WEB_APP_URL, {
        method: "POST",
        redirect: "follow",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(withAuthBody(payload)),
      });
      const data = await parseApiJson(res);
      if (!res.ok || !data || !data.ok) {
        throw new Error((data && data.message) || "Evaluasi AI gagal.");
      }

      item.skor_ai = data.skor_kesesuaian;
      item.alasan_ai = data.alasan_AI || item.alasan_ai || "";
      item.ulasan_ai = item.alasan_ai;
      item.status_ai = normalizeStatus(data.Status_AI || "SELESAI");
      item.tgl_analisis = data.Tgl_Analisis || new Date().toLocaleDateString("id-ID");
      item.saran_narasi = data.saran_narasi_sasaran || data.saran_narasi || "";
      item.saran_indikator = Array.isArray(data.saran_indikator_sasaran) ? data.saran_indikator_sasaran : (Array.isArray(data.saran_indikator) ? data.saran_indikator : []);
      item.perlu_review = typeof data.Perlu_Review === "boolean" ? data.Perlu_Review : (Number(data.skor_kesesuaian) < 0.8);

      // Update cache item agar re-render kartu langsung sinkron
      if (hsDataCache && Array.isArray(hsDataCache.items)) {
        const idx = hsDataCache.items.findIndex(x => String(x.kode) === String(item.kode) && String(x.kode_opd || "") === String(item.kode_opd || ""));
        if (idx !== -1) Object.assign(hsDataCache.items[idx], item);
      }
      if (data.quota) {
        quota = data.quota;
        if (typeof renderQuotaBadge === "function") renderQuotaBadge();
      }
      showToast(`Evaluasi AI ${lvl} #${item.kode} selesai${data.data && data.data.cached ? " (cache hemat kuota)" : ""}.`);
      if (typeof renderExtHierGrid_ === "function" && hsDataCache) renderExtHierGrid_();
      const linBackdrop = document.getElementById("lineageSshBackdrop");
      if (linBackdrop && linBackdrop.classList.contains("open")) {
        openUnifiedNodeModal_(item, lvl, "kinerja");
      }
    } catch (err) {
      item.status_ai = "GAGAL";
      if (triggerBtn) { triggerBtn.disabled = false; triggerBtn.textContent = prevText || "Evaluasi AI"; }
      showToast("Evaluasi AI gagal: " + (err.message || err));
    }
  }
  window.evaluateExtHierItem_ = evaluateExtHierItem_;

  // === UNIFIED 2-TAB MODAL: KINERJA & AI | ANGGARAN & SSH ===
  function openUnifiedNodeModal_(item, levelLabel, initialTab) {
    if (!item) return;
    const kode = item.kode || "";
    const nama = item.nama || kode;
    openLineageSshModal_(kode, "", nama);

    const tlWrap = document.getElementById("linTimelineWrap");
    if (!tlWrap || !tlWrap.parentElement) return;
    const bodyEl = tlWrap.parentElement;

    let tabBar = document.getElementById("uniNodeTabBar");
    let kinPane = document.getElementById("uniKinerjaPane");
    if (!tabBar) {
      tabBar = document.createElement("div");
      tabBar.id = "uniNodeTabBar";
      tabBar.style.cssText = "display:flex;gap:6px;margin-bottom:10px;border-bottom:1px solid rgba(148,163,184,0.25);padding-bottom:8px;";
      tabBar.innerHTML = `<button type="button" class="ctx-tab-btn" data-uni-tab="kinerja">🎯 Kinerja &amp; AI</button><button type="button" class="ctx-tab-btn" data-uni-tab="anggaran">💰 Anggaran &amp; SSH</button>`;
      bodyEl.insertBefore(tabBar, bodyEl.firstChild);

      kinPane = document.createElement("div");
      kinPane.id = "uniKinerjaPane";
      kinPane.style.cssText = "display:none;flex-direction:column;gap:10px;margin-bottom:10px;";
      bodyEl.insertBefore(kinPane, tabBar.nextSibling);
    }

    const rawAi = item.skor_ai !== null && item.skor_ai !== undefined ? (Number(item.skor_ai) <= 1 ? Math.round(Number(item.skor_ai) * 100) : Math.round(Number(item.skor_ai))) : null;
    const st = normalizeStatus(item.status_ai || (rawAi !== null ? "SELESAI" : "SIAP"));
    const isRev = Boolean(item.perlu_review) || (rawAi !== null && rawAi < 80);
    const crumbs = [item.nama_urusan, item.nama_bidang, item.nama_program, item.nama_kegiatan].filter(Boolean);
    const pIndLabel = item.parent_ind_label || (levelLabel === "Program" ? "Indikator Sasaran" : levelLabel === "Kegiatan" ? "Indikator Program" : levelLabel === "Sub Kegiatan" ? "Indikator Kegiatan" : "Indikator Induk");
    const pInds = Array.isArray(item.parent_indikators) ? item.parent_indikators : [];
    const alasanText = item.alasan_ai || item.ulasan_ai || "";
    const saranNarasi = String(item.saran_narasi || "").trim();
    const saranInd = Array.isArray(item.saran_indikator) ? item.saran_indikator : [];
    const fmtRp = (v) => "Rp " + Math.round(Number(v || 0)).toLocaleString("id-ID");
    const sisaQuota = typeof quota === "object" && quota && typeof quota.remaining === "number" ? quota.remaining : 250;

    kinPane.innerHTML = `
      <div class="hs-bread-box uni-ai-section">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <div>
            <strong>${escapeHtml(levelLabel)} • ${escapeHtml(kode)}</strong>
            ${item.tgl_analisis ? `<span style="margin-left:8px;font-size:11px;color:var(--text-muted);">Analisis: ${escapeHtml(item.tgl_analisis)}</span>` : ""}
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            ${isRev && rawAi !== null ? `<span class="hs-unmapped-pill">Perlu Review</span>` : ""}
            <span class="status-badge ${statusClass(st)}">${escapeHtml(st)}</span>
            <button type="button" id="uniModalEvalBtn" class="btn-primary-glass hs-eval-btn" ${sisaQuota <= 0 ? "disabled" : ""}>${rawAi !== null ? "↻ Evaluasi Ulang" : "✦ Evaluasi AI Sekarang"}</button>
          </div>
        </div>
        ${crumbs.length ? `<div style="margin-top:4px;font-size:11px;opacity:0.88;">${escapeHtml(crumbs.join(" › "))}</div>` : ""}
        ${item.nama_opd ? `<div style="margin-top:4px;font-size:11.5px;color:var(--text-secondary);"><strong>OPD / SKPD:</strong> ${escapeHtml(item.nama_opd)}${item.kode_opd ? ` <span style="opacity:0.75;">(${escapeHtml(item.kode_opd)})</span>` : ""}</div>` : ""}
      </div>

      <div class="hs-bread-box uni-ai-section">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
          <strong>${escapeHtml(pIndLabel)} (Rujukan Induk untuk AI)</strong>
          ${pInds.length ? `<span class="bridge-chip">${pInds.length} Ind</span>` : `<span class="hs-unmapped-pill">Belum dipetakan</span>`}
        </div>
        ${pInds.length
          ? `<div class="hs-parent-ind-list" style="margin-top:6px;">${pInds.map(pi => `<div class="hs-parent-ind-item">${pi.kode ? `<span class="hs-parent-ind-chip">${escapeHtml(formatIndChipCode_(pi.kode))}</span>` : ""}<span class="hs-parent-ind-text">${pi.nama ? `<strong>${escapeHtml(pi.nama)}</strong>` : `<em style="opacity:0.68;">Narasi belum tersedia di Master_Node / Indikator</em>`}${pi.polaritas ? ` <span style="opacity:0.72;">(${escapeHtml(pi.polaritas)}${pi.satuan ? " • " + escapeHtml(pi.satuan) : ""})</span>` : ""}</span></div>`).join("")}</div>`
          : `<div style="margin-top:4px;font-size:11.5px;color:var(--text-muted);">${levelLabel === "Program" ? "Belum ada relasi IND_L2 → L5 di sheet Relasi_Cascading. Evaluasi AI tetap bisa dijalankan, tetapi skor keselarasan akan memberi catatan pemetaan." : "Belum ada indikator induk yang terpetakan pada level di atasnya."}</div>`}
      </div>

      <div class="kpi-grid">
        <div class="kpi-box"><div class="kpi-top"><span>Agregat Capaian ${activeTahun}</span><strong class="${toneByPct(item.capaian_pct)}">${item.capaian_pct !== null && item.capaian_pct !== undefined ? item.capaian_pct + "%" : "N/A"}</strong></div><div class="bar-track"><div class="bar-fill" style="width:${Math.min(100, item.capaian_pct || 0)}%;background:${barGradientByPct(item.capaian_pct)};"></div></div></div>
        <div class="kpi-box"><div class="kpi-top"><span>Skor AI (70% Induk / 30% Indikator)</span><strong class="${toneByPct(rawAi)}">${rawAi !== null ? rawAi + "%" : "N/A"}</strong></div><div class="bar-track"><div class="bar-fill" style="width:${rawAi || 0}%;background:${barGradientByPct(rawAi)};"></div></div></div>
      </div>

      <div class="hs-bread-box uni-ai-section">
        <strong>Indikator &amp; Target Level Ini</strong>
        ${(item.kode_indikator || item.nama_indikator)
          ? `<div style="margin-top:5px;font-size:12px;"><code>${escapeHtml(item.kode_indikator || "-")}</code> — ${escapeHtml(item.nama_indikator || "Indikator terpetakan")}<div style="margin-top:3px;color:var(--text-muted);">Target: <strong>${escapeHtml(item.target_indikator || "-")}</strong> • Realisasi: <strong>${escapeHtml(item.realisasi_indikator || "-")}</strong> ${escapeHtml(item.satuan_indikator || "")}${item.polaritas_indikator ? ` • Polaritas: <strong>${escapeHtml(item.polaritas_indikator)}</strong>` : ""}</div></div>`
          : `<div style="margin-top:4px;font-size:11.5px;color:var(--text-muted);">Belum ada indikator &amp; target terdaftar untuk item ini. Isi kolom <code>Kode_Indikator</code>, <code>Indikator</code>, <code>Target_${activeTahun}</code>, dan <code>Satuan</code> pada sheet <strong>${escapeHtml(levelLabel.replace(/ /g, "_"))}</strong>.</div>`}
      </div>

      <div class="hs-bread-box uni-ai-section">
        <strong>Ulasan &amp; Rincian Skor AI</strong>
        <div style="margin-top:5px;font-size:12px;line-height:1.5;white-space:pre-line;">${alasanText ? escapeHtml(alasanText) : `<span style="color:var(--text-muted);">Belum ada ulasan AI untuk item ini. Klik <strong>Evaluasi AI Sekarang</strong> di atas untuk menjalankan analisis.</span>`}</div>
        ${saranNarasi ? `<div style="margin-top:8px;padding-top:8px;border-top:1px dashed rgba(126,34,206,0.22);font-size:12px;"><strong>Saran Perbaikan Narasi:</strong><div style="margin-top:3px;line-height:1.45;">${escapeHtml(saranNarasi)}</div></div>` : ""}
        ${saranInd.length ? `<div style="margin-top:8px;padding-top:8px;border-top:1px dashed rgba(126,34,206,0.22);font-size:12px;"><strong>Saran Indikator:</strong><ul class="uni-saran-list">${saranInd.map(si => `<li>${escapeHtml(typeof si === "string" ? si : (si.indikator || si.nama || JSON.stringify(si)))}</li>`).join("")}</ul></div>` : ""}
      </div>

      <div class="uni-budget-strip">
        <div><span>Pagu ${activeTahun}</span><strong>${fmtRp(item.pagu)}</strong></div>
        <div><span>Realisasi</span><strong>${fmtRp(item.realisasi)}</strong></div>
        <div><span>Serapan</span><strong>${item.serapan_pct !== null && item.serapan_pct !== undefined ? item.serapan_pct + "%" : "N/A"}</strong></div>
        <div class="uni-budget-note">Konteks pendukung saja (tidak memengaruhi skor keselarasan narasi AI)</div>
      </div>`;

    document.getElementById("uniModalEvalBtn")?.addEventListener("click", (e) => {
      evaluateExtHierItem_(item, levelLabel, rawAi !== null, e.currentTarget);
    });

    const angChildren = Array.from(bodyEl.children).filter(el => el !== tabBar && el !== kinPane);
    const applyTab = (tab) => {
      tabBar.querySelectorAll("[data-uni-tab]").forEach(b => b.classList.toggle("is-active", b.dataset.uniTab === tab));
      kinPane.style.display = tab === "kinerja" ? "flex" : "none";
      angChildren.forEach(el => { if (el.dataset._origDisp === undefined) el.dataset._origDisp = el.style.display || ""; el.style.display = tab === "anggaran" ? el.dataset._origDisp : "none"; });
    };
    tabBar.querySelectorAll("[data-uni-tab]").forEach(b => b.onclick = () => applyTab(b.dataset.uniTab));
    applyTab(initialTab || "kinerja");
  }
  window.openUnifiedNodeModal_ = openUnifiedNodeModal_;

  // === EVALUASI -> REALISASI ANGGARAN PER OPD ===
  async function loadRealisasiOpdPanel_() {
    const wrap = document.getElementById("roTableWrap");
    document.getElementById("roYearBadge").textContent = String(activeTahun);
    if (wrap) wrap.innerHTML = `<div class="dash-empty">Memuat realisasi per OPD...</div>`;
    try {
      const u = new URL(APPS_SCRIPT_WEB_APP_URL);
      u.searchParams.set("action", "get_opd_list");
      u.searchParams.set("tahun", String(activeTahun));
      const data = await parseApiJson(await fetch(u.toString()));
      opdRowsCache = data?.items || [];
      renderRealisasiOpdPanel_();
    } catch (err) {
      if (wrap) wrap.innerHTML = `<div class="dash-empty">Gagal memuat: ${escapeHtml(err.message || err)}</div>`;
    }
  }

  function renderRealisasiOpdPanel_() {
    const wrap = document.getElementById("roTableWrap");
    const kpi = document.getElementById("roKpiStrip");
    if (!wrap) return;
    const q = (document.getElementById("roSearchInput")?.value || "").trim().toLowerCase();
    const srt = document.getElementById("roSortSelect")?.value || "serapan_desc";
    const list = (opdRowsCache || []).filter(o => !q || `${o.kode_opd} ${o.nama_opd}`.toLowerCase().includes(q)).slice();
    if (srt === "serapan_desc") list.sort((a, b) => (b.serapan_pct ?? -1) - (a.serapan_pct ?? -1));
    else if (srt === "serapan_asc") list.sort((a, b) => (a.serapan_pct ?? 999) - (b.serapan_pct ?? 999));
    else list.sort((a, b) => (b.pagu || 0) - (a.pagu || 0));

    const totP = list.reduce((s, x) => s + (x.pagu || 0), 0);
    const totR = list.reduce((s, x) => s + (x.realisasi || 0), 0);
    const avg = totP > 0 ? Math.round((totR / totP) * 10000) / 100 : null;
    document.getElementById("roCountBadge").textContent = `${list.length} OPD`;
    if (kpi) {
      kpi.innerHTML = `
        <div class="dash-kpi-card" style="--kpi-accent:linear-gradient(90deg,#6d28d9,#a78bfa);"><div class="dash-kpi-top"><span>Total OPD</span><span>🏛</span></div><div class="dash-kpi-val">${list.length}</div></div>
        <div class="dash-kpi-card" style="--kpi-accent:linear-gradient(90deg,#0369a1,#38bdf8);"><div class="dash-kpi-top"><span>Total Pagu</span><span>💰</span></div><div class="dash-kpi-val">${fmtRupiahShort_(totP)}</div></div>
        <div class="dash-kpi-card" style="--kpi-accent:linear-gradient(90deg,#059669,#34d399);"><div class="dash-kpi-top"><span>Total Realisasi</span><span>✅</span></div><div class="dash-kpi-val">${fmtRupiahShort_(totR)}</div></div>
        <div class="dash-kpi-card" style="--kpi-accent:linear-gradient(90deg,#0f766e,#14b8a6);"><div class="dash-kpi-top"><span>Serapan Rata-Rata</span><span>📊</span></div><div class="dash-kpi-val">${avg !== null ? avg + "%" : "—"}</div></div>`;
    }
    if (!list.length) { wrap.innerHTML = `<div class="dash-empty">Belum ada data realisasi OPD.</div>`; return; }
    wrap.innerHTML = `<table class="dash-table"><thead><tr><th>Kode</th><th>Nama OPD / SKPD</th><th style="text-align:right;">Pagu</th><th style="text-align:right;">Realisasi</th><th style="text-align:right;">Sisa</th><th style="min-width:130px;">Serapan</th></tr></thead><tbody>` +
      list.map(o => {
        const sisa = Math.max(0, (o.pagu || 0) - (o.realisasi || 0));
        const pct = o.serapan_pct;
        return `<tr><td><span class="dt-code-chip">${escapeHtml(o.kode_opd)}</span></td><td><strong>${escapeHtml(o.nama_opd)}</strong></td><td style="text-align:right;">${fmtRpFull_(o.pagu || 0)}</td><td style="text-align:right;">${fmtRpFull_(o.realisasi || 0)}</td><td style="text-align:right;">${fmtRpFull_(sisa)}</td><td><div style="display:flex;align-items:center;gap:6px;"><span class="amx-mini-bar" style="flex:1;"><span style="width:${Math.max(0, Math.min(100, pct || 0))}%;background:${gradIndikator_(pct)};"></span></span><strong class="${toneByPct(pct)}">${pct !== null ? pct + "%" : "—"}</strong></div></td></tr>`;
      }).join("") + `</tbody></table>`;
  }

  // Bind listeners
  document.querySelectorAll(".v34-pillar-btn").forEach(btn => btn.addEventListener("click", () => selectV34Route_(btn.dataset.pillar)));
  document.querySelectorAll("[data-v34-mbn]").forEach(btn => btn.addEventListener("click", () => selectV34Route_(btn.dataset.v34Mbn)));
  document.getElementById("amxSearchInput")?.addEventListener("input", renderAnggaranMatrix_);
  document.getElementById("amxOpdFilter")?.addEventListener("change", renderAnggaranMatrix_);
  document.getElementById("amxRefreshBtn")?.addEventListener("click", loadAnggaranMatrix_);
  document.getElementById("amxExpandAllBtn")?.addEventListener("click", () => document.querySelectorAll("#amxTreeWrap > details.lvl-skpd").forEach(d => d.open = true));
  document.getElementById("amxCollapseAllBtn")?.addEventListener("click", () => document.querySelectorAll("#amxTreeWrap details").forEach(d => d.open = false));
  document.getElementById("roSearchInput")?.addEventListener("input", renderRealisasiOpdPanel_);
  document.getElementById("roSortSelect")?.addEventListener("change", renderRealisasiOpdPanel_);
  document.getElementById("roRefreshBtn")?.addEventListener("click", loadRealisasiOpdPanel_);

  // Sync RBAC visibility & initial context bar after auth
  setInterval(syncV34RbacVisibility_, 1500);
  syncV34RbacVisibility_();
  renderContextSubTabBar_("home", "kinerja");
})();

/**
 * ============================================================================
 * FULL-TREE CASCADING ENGINE (L0 Misi -> L1 Tujuan -> L2 Sasaran ->
 * L3 Urusan -> L4 Bidang Urusan -> L5 Program -> L6 Kegiatan -> L7 Sub Kegiatan)
 *
 * Fitur:
 * 1. Memuat semua level L1-L7 beserta indikator & metrik (Target, Realisasi,
 *    Polaritas/Satuan, Capaian %, Pagu, Realisasi Keuangan, Serapan %).
 * 2. Penghubung pohon kinerja via Indikator menggunakan Relasi_Cascading
 *    (IND_L1 -> L2, L2 -> L4, IND_L2 -> L5) + hierarki kode SIPD (L3 -> L7).
 * 3. Behavior klik identik dengan Cascading lama:
 *    - Klik Indikator Tujuan (IND L1) atau Indikator Sasaran (IND L2)
 *      untuk menyorot (highlight) rantai atas-bawah dan meredupkan cabang lain.
 *    - Expand/Collapse per node + tombol kedalaman cepat (L2 / L5 / L6 / L7).
 *    - Deteksi otomatis Indikator Orphan (belum punya Sasaran / Program).
 *
 * Cara pakai:
 * Muat file ini SETELAH app.js, atau tempel isinya di bawah fungsi
 * renderCascadingBoard() di dalam app.js.
 * ============================================================================
 */

(function () {
  "use strict";

  // State khusus Full-Tree Cascading (tidak menimpa state lama)
  const ftState = {
    loading: false,
    loadedKey: "", // `${tahun}::${dokumen}`
    dokumen: "ALL", // ALL | RPJMD | RENSTRA | RENJA
    maxDepth: 5, // 2 = L1-L2, 5 = sampai Program, 6 = sampai Kegiatan, 7 = penuh sampai Sub Kegiatan
    selectedFocus: null, // { type: 'ind_l1' | 'ind_l2' | 'node', key: string }
    expandedNodes: new Set(), // node keys yang dibuka (lazy expand)
    rawV2: null, // { nodes, relasi, fakta }
    hierarchyByLevel: {
      "Urusan": [],
      "Bidang Urusan": [],
      "Program": [],
      "Kegiatan": [],
      "Sub Kegiatan": [],
    },
    indByCode: new Map(),
    nodeByKode: new Map(),
    childrenByParent: new Map(), // kode_parent -> child nodes[]
    relasiByDari: new Map(),     // norm(Dari_Kode) -> relasi[]
    relasiByKe: new Map(),       // normSipd(Ke_Kode) -> relasi[]
    faktaByNode: new Map(),      // normSipd(Kode_Node) -> fakta[]
    faktaByInd: new Map(),       // normCode(Kode_Indikator) -> fakta[]
  };

  function ftNormCode(v) {
    return String(v === null || v === undefined ? "" : v)
      .trim()
      .replace(/\.0+$/, "")
      .toLowerCase()
      .replace(/^(ind|i)[-_.\s:]*/i, "")
      .replace(/^0+(?=\d)/, "");
  }

  function ftNormSipd(kode) {
    const s = String(kode || "").trim().replace(/\.0+$/, "");
    if (!s) return "";
    const parts = s.split(".");
    if (parts.length >= 2 && /^0\d$/.test(parts[0])) {
      parts[0] = String(parseInt(parts[0], 10));
    }
    return parts.join(".");
  }

  function ftEsc(str) {
    return String(str === null || str === undefined ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function ftNum(v) {
    if (v === null || v === undefined || v === "") return null;
    if (typeof v === "number") return Number.isFinite(v) ? v : null;
    const n = Number(String(v).trim().replace(/[^\d.,-]/g, "").replace(",", "."));
    return Number.isFinite(n) ? n : null;
  }

  function ftFmtRp(v) {
    const n = ftNum(v);
    if (n === null || n === 0) return "-";
    if (n >= 1e12) return "Rp " + (n / 1e12).toFixed(2).replace(".", ",") + " T";
    if (n >= 1e9) return "Rp " + (n / 1e9).toFixed(2).replace(".", ",") + " M";
    if (n >= 1e6) return "Rp " + (n / 1e6).toFixed(1).replace(".", ",") + " Jt";
    return "Rp " + Math.round(n).toLocaleString("id-ID");
  }

  function ftFmtNum(v) {
    const n = ftNum(v);
    if (n === null) return "-";
    return n.toLocaleString("id-ID", { maximumFractionDigits: 2 });
  }

  function ftTone(pct) {
    const n = ftNum(pct);
    if (n === null) return "";
    if (n >= 80) return "text-good";
    if (n >= 60) return "text-warn";
    return "text-bad";
  }

  function ftGetSessionToken() {
    try {
      return (
        localStorage.getItem("dask_session_token") ||
        sessionStorage.getItem("dask_session_token") ||
        (typeof sessionToken !== "undefined" ? sessionToken : "") ||
        ""
      );
    } catch (_) {
      return "";
    }
  }

  function ftGetApiUrl() {
    if (typeof APPS_SCRIPT_WEB_APP_URL !== "undefined" && APPS_SCRIPT_WEB_APP_URL) {
      return APPS_SCRIPT_WEB_APP_URL;
    }
    return "";
  }

  async function ftFetchJson(action, extraParams = {}) {
    const base = ftGetApiUrl();
    if (!base) throw new Error("APPS_SCRIPT_WEB_APP_URL belum tersedia.");
    const url = new URL(base);
    url.searchParams.set("action", action);
    Object.keys(extraParams).forEach((k) => {
      if (extraParams[k] !== undefined && extraParams[k] !== null && extraParams[k] !== "") {
        url.searchParams.set(k, String(extraParams[k]));
      }
    });
    const tok = ftGetSessionToken();
    if (tok) url.searchParams.set("session_token", tok);
    url.searchParams.set("_t", String(Date.now()));
    const res = await fetch(url.toString());
    const data = await res.json();
    if (!res.ok || data.ok === false) {
      throw new Error(data.message || `Gagal memuat ${action}`);
    }
    return data;
  }

  function ftBuildIndexes() {
    ftState.nodeByKode.clear();
    ftState.childrenByParent.clear();
    ftState.relasiByDari.clear();
    ftState.relasiByKe.clear();
    ftState.faktaByNode.clear();
    ftState.faktaByInd.clear();

    const addToMapList = (map, key, val) => {
      if (!key) return;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(val);
    };

    // 1. Index dari Master_Node + Relasi_Cascading + Fakta (V2)
    if (ftState.rawV2) {
      (ftState.rawV2.nodes || []).forEach((n) => {
        const k = ftNormSipd(n.kode);
        if (k) ftState.nodeByKode.set(k, n);
        if (n.parent) addToMapList(ftState.childrenByParent, ftNormSipd(n.parent), n);
      });
      (ftState.rawV2.relasi || []).forEach((r) => {
        addToMapList(ftState.relasiByDari, ftNormCode(r.dari), r);
        addToMapList(ftState.relasiByKe, ftNormSipd(r.ke), r);
      });
      (ftState.rawV2.fakta || []).forEach((f) => {
        const kn = ftNormSipd(f.Kode_Node);
        const ki = ftNormCode(f.Kode_Indikator);
        if (kn) addToMapList(ftState.faktaByNode, kn, f);
        if (ki) addToMapList(ftState.faktaByInd, ki, f);
      });
    }

    // 2. Index tambahan dari get_hierarchy_level (L3-L7) agar indikator/pagu/SKPD lengkap
    ["Urusan", "Bidang Urusan", "Program", "Kegiatan", "Sub Kegiatan"].forEach((lvlName) => {
      const rows = ftState.hierarchyByLevel[lvlName] || [];
      rows.forEach((it) => {
        const kSipd = ftNormSipd(it.kode);
        if (!kSipd) return;
        const existing = ftState.nodeByKode.get(kSipd) || {};
        ftState.nodeByKode.set(kSipd, Object.assign({}, existing, {
          kode: kSipd,
          level: lvlName === "Urusan" ? "L3"
               : lvlName === "Bidang Urusan" ? "L4"
               : lvlName === "Program" ? "L5"
               : lvlName === "Kegiatan" ? "L6" : "L7",
          narasi: it.nama || existing.narasi || kSipd,
          opd: it.nama_opd || it.kode_opd || existing.opd || "",
          kode_opd: it.kode_opd || "",
          kode_urusan: ftNormSipd(it.kode_urusan),
          kode_bidang: ftNormSipd(it.kode_bidang),
          kode_program: ftNormSipd(it.kode_program),
          kode_kegiatan: ftNormSipd(it.kode_kegiatan),
          kode_sasaran: it.kode_sasaran || "",
          kode_indikator: it.kode_indikator || "",
          nama_indikator: it.nama_indikator || "",
          target_indikator: it.target_indikator,
          realisasi_indikator: it.realisasi_indikator,
          satuan_indikator: it.satuan_indikator || "",
          capaian_pct: it.capaian_pct,
          pagu: it.pagu || 0,
          realisasi: it.realisasi || 0,
          serapan_pct: it.serapan_pct,
          skor_ai: it.skor_ai,
          status_ai: it.status_ai || "",
          parent: ftNormSipd(
            lvlName === "Bidang Urusan" ? it.kode_urusan
            : lvlName === "Program" ? it.kode_bidang
            : lvlName === "Kegiatan" ? it.kode_program
            : lvlName === "Sub Kegiatan" ? it.kode_kegiatan
            : ""
          ),
        }));
      });
    });

    // Rebuild childrenByParent untuk L3 -> L4 -> L5 -> L6 -> L7 agar konsisten
    ftState.childrenByParent.clear();
    ftState.nodeByKode.forEach((node) => {
      if (node.parent && ["L4", "L5", "L6", "L7"].includes(node.level)) {
        addToMapList(ftState.childrenByParent, ftNormSipd(node.parent), node);
      }
    });
  }

  async function ftEnsureLoaded(tahun, force = false) {
    const key = `${tahun}::${ftState.dokumen}`;
    if (!force && ftState.loadedKey === key) return;
    if (ftState.loading) return;
    ftState.loading = true;
    try {
      const [v2Res, l3, l4, l5, l6, l7] = await Promise.allSettled([
        ftFetchJson("bootstrap_v2", { tahun, dokumen: ftState.dokumen === "ALL" ? "" : ftState.dokumen }),
        ftFetchJson("get_hierarchy_level", { level: "Urusan", tahun }),
        ftFetchJson("get_hierarchy_level", { level: "Bidang Urusan", tahun }),
        ftFetchJson("get_hierarchy_level", { level: "Program", tahun }),
        ftFetchJson("get_hierarchy_level", { level: "Kegiatan", tahun }),
        ftFetchJson("get_hierarchy_level", { level: "Sub Kegiatan", tahun }),
      ]);

      ftState.rawV2 = v2Res.status === "fulfilled" ? (v2Res.value.data || null) : null;
      ftState.hierarchyByLevel["Urusan"] = l3.status === "fulfilled" ? (l3.value.items || []) : [];
      ftState.hierarchyByLevel["Bidang Urusan"] = l4.status === "fulfilled" ? (l4.value.items || []) : [];
      ftState.hierarchyByLevel["Program"] = l5.status === "fulfilled" ? (l5.value.items || []) : [];
      ftState.hierarchyByLevel["Kegiatan"] = l6.status === "fulfilled" ? (l6.value.items || []) : [];
      ftState.hierarchyByLevel["Sub Kegiatan"] = l7.status === "fulfilled" ? (l7.value.items || []) : [];

      ftBuildIndexes();
      ftState.loadedKey = key;
    } finally {
      ftState.loading = false;
    }
  }

  // Ambil daftar Program (L5) yang terhubung ke satu Indikator Sasaran (IND L2)
  function ftGetProgramsForIndikatorL2(indCode, sasaranKode) {
    const normInd = ftNormCode(indCode);
    const matches = [];
    const seen = new Set();

    // Sumber utama: Relasi_Cascading (Dari_Level = IND_L2 -> Ke_Level = L5)
    const rels = ftState.relasiByDari.get(normInd) || [];
    rels.forEach((rel) => {
      if (String(rel.keLevel || "").toUpperCase() !== "L5") return;
      const kp = ftNormSipd(rel.ke);
      if (!kp || seen.has(kp)) return;
      seen.add(kp);
      const node = ftState.nodeByKode.get(kp) || { kode: kp, level: "L5", narasi: kp, pagu: 0, realisasi: 0 };
      matches.push({ node, rel });
    });

    // Fallback: jika relasi IND_L2 belum ada, cek kolom Kode_Sasaran pada sheet Program
    if (!matches.length && sasaranKode) {
      const skNorm = ftNormCode(sasaranKode);
      ftState.nodeByKode.forEach((node) => {
        if (node.level !== "L5") return;
        const ksList = String(node.kode_sasaran || "").split(/[,;|]/).map(ftNormCode).filter(Boolean);
        if (ksList.includes(skNorm) && !seen.has(node.kode)) {
          seen.add(node.kode);
          matches.push({ node, rel: { tipe: "Via Sasaran", catatan: "" } });
        }
      });
    }

    return matches;
  }

  function ftRenderIndBox(node) {
    const hasInd = Boolean(node.nama_indikator || node.kode_indikator);
    if (!hasInd) {
      return `<div class="cascade-node-ind-box" style="color:var(--text-muted);font-style:italic;">Indikator belum dipetakan pada node ini.</div>`;
    }
    return `
      <div class="cascade-node-ind-box">
        <div><strong style="color:var(--accent-primary);">[${ftEsc(node.kode_indikator || node.level)}]</strong> ${ftEsc(node.nama_indikator || "-")}</div>
        <div class="cascade-node-metrics">
          <div class="cascade-ind-metric"><span class="cascade-ind-metric-lbl">Target</span><span class="cascade-ind-metric-val">${ftEsc(node.target_indikator || "-")}</span></div>
          <div class="cascade-ind-metric"><span class="cascade-ind-metric-lbl">Realisasi</span><span class="cascade-ind-metric-val">${ftEsc(node.realisasi_indikator || "-")}</span></div>
          <div class="cascade-ind-metric"><span class="cascade-ind-metric-lbl">Satuan</span><span class="cascade-ind-metric-val">${ftEsc(node.satuan_indikator || "-")}</span></div>
          <div class="cascade-ind-metric"><span class="cascade-ind-metric-lbl">Capaian</span><span class="cascade-ind-metric-val ${ftTone(node.capaian_pct)}">${node.capaian_pct !== null && node.capaian_pct !== undefined ? ftEsc(node.capaian_pct) + "%" : "N/A"}</span></div>
        </div>
      </div>`;
  }

  function ftRenderNodeTree(node, levelNum, maxDepth, q, relMeta) {
    const lvlTag = `L${levelNum}`;
    const lvlLabel = levelNum === 5 ? "Program" : levelNum === 6 ? "Kegiatan" : "Sub Kegiatan";
    const children = levelNum < 7 ? (ftState.childrenByParent.get(ftNormSipd(node.kode)) || []) : [];
    const nodeKey = `${lvlTag}::${node.kode}`;
    const isExpanded = ftState.expandedNodes.has(nodeKey) || (levelNum < maxDepth && Boolean(q));
    const canExpand = levelNum < 7 && children.length > 0;
    const isMatchFocus = ftState.selectedFocus && ftState.selectedFocus.type === "node" && ftState.selectedFocus.key === nodeKey;

    let childrenHtml = "";
    if (canExpand && isExpanded && levelNum < maxDepth) {
      const renderedKids = children
        .filter((ch) => !q || `${ch.kode} ${ch.narasi} ${ch.nama_indikator || ""} ${ch.opd || ""}`.toLowerCase().includes(q) || levelNum < 6)
        .map((ch) => ftRenderNodeTree(ch, levelNum + 1, maxDepth, q, null))
        .join("");
      if (renderedKids) {
        childrenHtml = `<div class="cascade-lvl-list">${renderedKids}</div>`;
      }
    }

    const relChip = relMeta
      ? `<span class="cascade-rel-chip">${ftEsc(relMeta.tipe || "Terkait")}${relMeta.bobot ? " • " + ftEsc(relMeta.bobot) + "%" : ""}</span>`
      : "";

    return `
      <article class="cascade-node-card ${isMatchFocus ? "is-highlighted" : ""}" data-lvl="${lvlTag}" data-node-key="${ftEsc(nodeKey)}">
        <div class="cascade-node-head">
          <div style="display:flex;flex-wrap:wrap;align-items:center;gap:4px;min-width:0;">
            <span class="cascade-lvl-badge lvl-${lvlTag.toLowerCase()}">${lvlTag} ${lvlLabel}</span>
            <strong style="font-size:10.5px;">${ftEsc(node.kode)}</strong>
            ${relChip}
            ${node.opd ? `<span style="font-size:9.5px;color:var(--text-muted);">• ${ftEsc(node.opd)}</span>` : ""}
          </div>
          ${canExpand ? `<button type="button" class="cascade-node-toggle" data-toggle-node="${ftEsc(nodeKey)}">${isExpanded ? "▾" : "▸"} ${children.length}</button>` : ""}
        </div>
        <div style="font-size:11px;line-height:1.35;font-weight:600;">${ftEsc(node.narasi || node.kode)}</div>
        ${ftRenderIndBox(node)}
        <div class="cascade-node-metrics">
          <div class="cascade-ind-metric"><span class="cascade-ind-metric-lbl">Pagu</span><span class="cascade-ind-metric-val">${ftFmtRp(node.pagu)}</span></div>
          <div class="cascade-ind-metric"><span class="cascade-ind-metric-lbl">Realisasi Rp</span><span class="cascade-ind-metric-val">${ftFmtRp(node.realisasi)}</span></div>
          <div class="cascade-ind-metric"><span class="cascade-ind-metric-lbl">Serapan</span><span class="cascade-ind-metric-val ${ftTone(node.serapan_pct)}">${node.serapan_pct !== null && node.serapan_pct !== undefined ? ftEsc(node.serapan_pct) + "%" : "-"}</span></div>
          <div class="cascade-ind-metric"><span class="cascade-ind-metric-lbl">Skor AI</span><span class="cascade-ind-metric-val">${node.skor_ai !== null && node.skor_ai !== undefined ? Math.round(Number(node.skor_ai) * 100) + "%" : "-"}</span></div>
        </div>
        ${childrenHtml}
      </article>`;
  }

  // Override renderCascadingBoard() bawaan app.js secara aman
  window.renderCascadingFullTree = async function renderCascadingFullTree() {
    const board = document.getElementById("cascadeBoard");
    if (!board) return;

    const tahun = typeof activeTahun !== "undefined" ? activeTahun : 2025;
    const q = (document.getElementById("searchInput")?.value || "").trim().toLowerCase();
    const misiKode = document.getElementById("misiFilter")?.value || "ALL";
    const st = document.getElementById("statusFilter")?.value || "ALL";

    const tPool = (typeof cascadeTujuanCache !== "undefined" && cascadeTujuanCache.length)
      ? cascadeTujuanCache
      : (typeof tujuanData !== "undefined" ? tujuanData : []);
    const sPool = (typeof cascadeSasaranCache !== "undefined" && cascadeSasaranCache.length)
      ? cascadeSasaranCache : [];

    // Lazy load V2 + L3-L7 pertama kali saat tab Cascading dibuka
    if (ftState.loadedKey !== `${tahun}::${ftState.dokumen}`) {
      board.innerHTML = `<div class="glass-panel" style="text-align:center;color:var(--text-muted);padding:20px;">Memuat pohon kinerja lengkap (L1–L7) &amp; relasi indikator tahun ${ftEsc(tahun)}...</div>`;
      try {
        await ftEnsureLoaded(tahun);
      } catch (err) {
        console.warn("Full-tree fallback ke L1-L2:", err);
      }
    }

    const filteredTujuan = tPool.filter((t) => {
      const km = String(t.Kode_Misi ?? "").trim();
      const stT = typeof normalizeStatus === "function" ? normalizeStatus(t.Status_AI) : String(t.Status_AI || "");
      return (misiKode === "ALL" || km === misiKode) &&
        (st === "ALL" || stT === st) &&
        (!q || `${t.Kode || ""} ${t.Tujuan || ""}`.toLowerCase().includes(q));
    });

    const totalL5 = ftState.hierarchyByLevel["Program"].length;
    const totalL6 = ftState.hierarchyByLevel["Kegiatan"].length;
    const totalL7 = ftState.hierarchyByLevel["Sub Kegiatan"].length;
    const totalRel = ftState.rawV2 ? (ftState.rawV2.relasi || []).length : 0;

    const focus = ftState.selectedFocus;
    const toolbarHtml = `
      <div class="cascade-toolbar">
        <div class="cascade-toolbar-group">
          <strong>Kedalaman Pohon:</strong>
          ${[
            { d: 2, lbl: "L1–L2 (RPJMD)" },
            { d: 5, lbl: "L1–L5 (+Program)" },
            { d: 6, lbl: "L1–L6 (+Kegiatan)" },
            { d: 7, lbl: "L1–L7 (Penuh)" },
          ].map((opt) => `<button type="button" class="cascade-depth-pill ${ftState.maxDepth === opt.d ? "is-active" : ""}" data-depth="${opt.d}">${opt.lbl}</button>`).join("")}
        </div>
        <div class="cascade-toolbar-group">
          ${focus ? `<button type="button" id="ftClearFocusBtn" class="btn-secondary-glass" style="padding:3px 9px;min-height:26px;font-size:11px;">Lepas Fokus (${ftEsc(focus.key)})</button>` : `<span>Klik Indikator L1 atau Indikator L2 untuk menyorot rantai kinerja</span>`}
        </div>
      </div>
      <div class="cascade-summary-strip">
        <div class="cascade-stat-chip"><span class="cascade-stat-chip-lbl">L1 Tujuan</span><span class="cascade-stat-chip-val">${filteredTujuan.length}</span></div>
        <div class="cascade-stat-chip"><span class="cascade-stat-chip-lbl">L2 Sasaran</span><span class="cascade-stat-chip-val">${sPool.length}</span></div>
        <div class="cascade-stat-chip"><span class="cascade-stat-chip-lbl">L3 Urusan</span><span class="cascade-stat-chip-val">${ftState.hierarchyByLevel["Urusan"].length}</span></div>
        <div class="cascade-stat-chip"><span class="cascade-stat-chip-lbl">L4 Bidang</span><span class="cascade-stat-chip-val">${ftState.hierarchyByLevel["Bidang Urusan"].length}</span></div>
        <div class="cascade-stat-chip"><span class="cascade-stat-chip-lbl">L5 Program</span><span class="cascade-stat-chip-val">${totalL5}</span></div>
        <div class="cascade-stat-chip"><span class="cascade-stat-chip-lbl">L6 Kegiatan</span><span class="cascade-stat-chip-val">${totalL6}</span></div>
        <div class="cascade-stat-chip"><span class="cascade-stat-chip-lbl">L7 Sub Keg.</span><span class="cascade-stat-chip-val">${totalL7}</span></div>
        <div class="cascade-stat-chip"><span class="cascade-stat-chip-lbl">Relasi Indikator</span><span class="cascade-stat-chip-val">${totalRel}</span></div>
      </div>`;

    if (!filteredTujuan.length) {
      board.innerHTML = toolbarHtml + `<div class="glass-panel" style="text-align:center;color:var(--text-muted);">Tidak ada data Tujuan untuk ditampilkan.</div>`;
      return;
    }

    const rowsHtml = filteredTujuan.map((t) => {
      const kodeT = String(t.Kode || t.Kode_Tujuan || "").trim();
      const detT = typeof getNormalizedDetails === "function" ? getNormalizedDetails(t, kodeT) : (t.indikator_detail || []);
      const linkedSas = sPool.filter((s) => ftNormCode(s.Kode_Tujuan) === ftNormCode(kodeT));

      const bridgeHtml = detT.map((ind) => {
        const indKey = `IND_L1::${kodeT}::${ftNormCode(ind.kode_indikator)}`;
        const isSel = focus && focus.type === "ind_l1" && focus.key === indKey;
        const isDim = focus && focus.type === "ind_l1" && focus.key !== indKey;
        return `
          <div class="cascade-ind-node ${isSel ? "is-selected" : ""}" style="${isDim ? "opacity:0.38;" : ""}" data-ft-focus="ind_l1" data-ft-key="${ftEsc(indKey)}">
            <div class="card-head">
              <span class="bridge-chip">IND L1 #${ftEsc(ind.kode_indikator)}</span>
              <span class="bridge-chip">${ftEsc(ind.polaritas || "Maximize")}</span>
            </div>
            <div style="font-size:11.5px;font-weight:700;">${ftEsc(ind.indikator)}</div>
            <div class="cascade-ind-metrics">
              <div class="cascade-ind-metric"><span class="cascade-ind-metric-lbl">Target</span><span class="cascade-ind-metric-val">${ftFmtNum(ind.target)}</span></div>
              <div class="cascade-ind-metric"><span class="cascade-ind-metric-lbl">Realisasi</span><span class="cascade-ind-metric-val">${ftFmtNum(ind.realisasi)}</span></div>
              <div class="cascade-ind-metric"><span class="cascade-ind-metric-lbl">Satuan</span><span class="cascade-ind-metric-val">${ftEsc(ind.satuan || "-")}</span></div>
              <div class="cascade-ind-metric"><span class="cascade-ind-metric-lbl">Capaian</span><span class="cascade-ind-metric-val ${ftTone(ind.capaian_pct)}">${ind.capaian_pct !== null && ind.capaian_pct !== undefined ? ind.capaian_pct + "%" : "N/A"}</span></div>
            </div>
          </div>`;
      }).join("");

      const sasHtml = linkedSas.map((s) => {
        const sKode = String(s.Kode_Sasaran || s.Kode || "").trim();
        const detS = typeof getNormalizedDetails === "function" ? getNormalizedDetails(s, sKode) : (s.indikator_detail || []);
        const l2IndsHtml = detS.map((sd) => {
          const l2Key = `IND_L2::${ftNormCode(sd.kode_indikator)}`;
          const progs = ftState.maxDepth >= 5 ? ftGetProgramsForIndikatorL2(sd.kode_indikator, sKode) : [];
          const isSel = focus && focus.type === "ind_l2" && focus.key === l2Key;
          const isDim = focus && focus.type === "ind_l2" && focus.key !== l2Key;
          const isOpen = ftState.expandedNodes.has(l2Key) || Boolean(q) || isSel;

          const progHtml = (ftState.maxDepth >= 5 && isOpen)
            ? (progs.length
                ? `<div class="cascade-lvl-list">${progs.map((p) => ftRenderNodeTree(p.node, 5, ftState.maxDepth, q, p.rel)).join("")}</div>`
                : `<div style="font-size:10px;color:#b45309;padding:3px 2px;">Belum ada Program L5 terhubung ke indikator ini di Relasi_Cascading.</div>`)
            : "";

          return `
            <div class="cascade-ind-bridge-l2 ${isSel ? "is-selected" : ""} ${isDim ? "is-dimmed" : ""} ${ftState.maxDepth >= 5 && !progs.length ? "is-orphan" : ""}" data-ft-focus="ind_l2" data-ft-key="${ftEsc(l2Key)}">
              <div class="cascade-node-head">
                <div style="display:flex;flex-wrap:wrap;align-items:center;gap:4px;">
                  <span class="bridge-chip">IND L2 #${ftEsc(sd.kode_indikator)}</span>
                  <span class="cascade-rel-chip ${progs.length ? "" : "is-warn"}">${progs.length} Program</span>
                </div>
                ${ftState.maxDepth >= 5 ? `<button type="button" class="cascade-node-toggle" data-toggle-node="${ftEsc(l2Key)}">${isOpen ? "▾ Sembunyi" : "▸ Buka L5–L" + ftState.maxDepth}</button>` : ""}
              </div>
              <div style="font-size:11px;font-weight:700;">${ftEsc(sd.indikator)}</div>
              <div class="cascade-ind-metrics">
                <div class="cascade-ind-metric"><span class="cascade-ind-metric-lbl">Target</span><span class="cascade-ind-metric-val">${ftFmtNum(sd.target)}</span></div>
                <div class="cascade-ind-metric"><span class="cascade-ind-metric-lbl">Realisasi</span><span class="cascade-ind-metric-val">${ftFmtNum(sd.realisasi)}</span></div>
                <div class="cascade-ind-metric"><span class="cascade-ind-metric-lbl">Satuan</span><span class="cascade-ind-metric-val">${ftEsc(sd.satuan || "-")}</span></div>
                <div class="cascade-ind-metric"><span class="cascade-ind-metric-lbl">Capaian</span><span class="cascade-ind-metric-val ${ftTone(sd.capaian_pct)}">${sd.capaian_pct !== null && sd.capaian_pct !== undefined ? sd.capaian_pct + "%" : "N/A"}</span></div>
              </div>
              ${progHtml}
            </div>`;
        }).join("");

        return `
          <article class="cascade-sasaran-card">
            <div class="card-head">
              <strong style="font-size:12px;">Sasaran L2 #${ftEsc(sKode)}</strong>
              <span class="status-badge">${ftEsc(s.Status_AI || "SIAP")}</span>
            </div>
            <div style="font-size:11.5px;line-height:1.38;">${ftEsc(s.Sasaran || "-")}</div>
            <div class="cascade-subtree-wrap">${l2IndsHtml || `<div style="font-size:10.5px;color:var(--text-muted);">Belum ada indikator sasaran.</div>`}</div>
          </article>`;
      }).join("");

      return `
        <div class="cascade-row">
          <div>
            <div class="cascade-col-head"><span>1. Tujuan L1 &amp; Indikator</span><span>${detT.length} Ind</span></div>
            <article class="cascade-tujuan-card">
              <div class="card-head">
                <strong class="font-display" style="font-size:14.5px;"># Tujuan ${ftEsc(kodeT)}</strong>
                <span class="status-badge">${ftEsc(t.Status_AI || "SIAP")}</span>
              </div>
              <div style="font-size:12.5px;font-weight:600;line-height:1.4;">${ftEsc(t.Tujuan || "-")}</div>
              <div class="cascade-embedded-inds">
                <div class="cascade-embedded-label"><span>Indikator Tujuan (IND L1)</span><span>${detT.length} Ind</span></div>
                <div class="cascade-bridge-stack">${bridgeHtml}</div>
              </div>
            </article>
          </div>
          <div class="cascade-connector" aria-hidden="true"><div class="cascade-connector-line"></div><span class="cascade-connector-arrow">›</span></div>
          <div>
            <div class="cascade-col-head"><span>2. Sasaran L2 → Indikator L2 → Program–Sub Kegiatan (L5–L7)</span><span>${linkedSas.length} Sasaran</span></div>
            <div class="cascade-sasaran-stack">${sasHtml || `<div style="font-size:11.5px;color:var(--text-muted);">Belum ada Sasaran terkait.</div>`}</div>
          </div>
        </div>`;
    }).join("");

    board.innerHTML = `<div style="display:flex;flex-direction:column;gap:12px;">${toolbarHtml}${rowsHtml}</div>`;

    // Event bindings
    board.querySelectorAll("[data-depth]").forEach((btn) => {
      btn.addEventListener("click", () => {
        ftState.maxDepth = Number(btn.dataset.depth) || 5;
        window.renderCascadingFullTree();
      });
    });

    document.getElementById("ftClearFocusBtn")?.addEventListener("click", () => {
      ftState.selectedFocus = null;
      window.renderCascadingFullTree();
    });

    board.querySelectorAll("[data-toggle-node]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const k = btn.dataset.toggleNode;
        if (ftState.expandedNodes.has(k)) ftState.expandedNodes.delete(k);
        else ftState.expandedNodes.add(k);
        window.renderCascadingFullTree();
      });
    });

    board.querySelectorAll("[data-ft-focus]").forEach((el) => {
      el.addEventListener("click", (e) => {
        if (e.target.closest("button")) return;
        const type = el.dataset.ftFocus;
        const key = el.dataset.ftKey;
        const same = ftState.selectedFocus && ftState.selectedFocus.type === type && ftState.selectedFocus.key === key;
        ftState.selectedFocus = same ? null : { type, key };
        if (!same && type === "ind_l2") ftState.expandedNodes.add(key);
        window.renderCascadingFullTree();
      });
    });
  };
})();


// ============================================================================
// RENSTRA OPD (L2) PANEL — PILOT & SCALABLE MULTI-OPD VIEW
// ============================================================================
let roDataCache = null;
let roLoading = false;
let roEventsBound = false;

function bindRenstraOpdEvents_() {
  if (roEventsBound) return;
  roEventsBound = true;
  document.getElementById("roSearchInput")?.addEventListener("input", () => renderRenstraOpdGrid_());
  document.getElementById("roOpdSelect")?.addEventListener("change", () => renderRenstraOpdGrid_());
  document.getElementById("roSasaranSelect")?.addEventListener("change", () => renderRenstraOpdGrid_());
  document.getElementById("roReviewSelect")?.addEventListener("change", () => renderRenstraOpdGrid_());
  document.getElementById("roResetFilterBtn")?.addEventListener("click", () => {
    const s = document.getElementById("roSearchInput"); if (s) s.value = "";
    const o = document.getElementById("roOpdSelect"); if (o) o.value = "ALL";
    const sr = document.getElementById("roSasaranSelect"); if (sr) sr.value = "ALL";
    const rv = document.getElementById("roReviewSelect"); if (rv) rv.value = "ALL";
    renderRenstraOpdGrid_();
  });
  document.getElementById("roRefreshBtn")?.addEventListener("click", () => loadRenstraOpdPanel_(true));
}

async function loadRenstraOpdPanel_(force = false) {
  bindRenstraOpdEvents_();
  const yrBadge = document.getElementById("roYearBadge");
  if (yrBadge) yrBadge.textContent = String(activeTahun);
  const grid = document.getElementById("roGrid");
  if (!force && roDataCache && String(roDataCache.tahun) === String(activeTahun)) {
    populateRenstraOpdFilters_(roDataCache);
    renderRenstraOpdGrid_();
    return;
  }
  if (roLoading) return;
  roLoading = true;
  if (grid) grid.innerHTML = `<div class="dash-empty" style="grid-column:1 / -1;">Memuat data Renstra OPD ${escapeHtml(activeTahun)}...</div>`;
  try {
    const url = new URL(APPS_SCRIPT_WEB_APP_URL);
    url.searchParams.set("action", "get_renstra_opd");
    url.searchParams.set("tahun", String(activeTahun));
    if (daskSession?.token) url.searchParams.set("token", daskSession.token);
    const res = await fetch(url.toString(), { method: "GET", redirect: "follow" });
    const data = await parseApiJson(res);
    if (res.ok && data.ok) {
      roDataCache = data;
      populateRenstraOpdFilters_(data);
      renderRenstraOpdGrid_();
    } else {
      if (grid) grid.innerHTML = `<div class="dash-empty" style="grid-column:1 / -1;">Gagal memuat Renstra OPD: ${escapeHtml(data.message || "Error")}</div>`;
    }
  } catch (err) {
    if (grid) grid.innerHTML = `<div class="dash-empty" style="grid-column:1 / -1;">Koneksi gagal: ${escapeHtml(err.message)}</div>`;
  } finally {
    roLoading = false;
  }
}

function populateRenstraOpdFilters_(data) {
  const opdSel = document.getElementById("roOpdSelect");
  if (opdSel) {
    const prev = opdSel.value || "ALL";
    const opts = [`<option value="ALL">Semua OPD</option>`];
    (data.opd_options || []).forEach(o => {
      const mark = o.has_data ? "✓ " : "○ ";
      opts.push(`<option value="${escapeHtml(o.kode)}">${mark}${escapeHtml(o.nama)}${o.has_data ? "" : " (belum ada Renstra)"}</option>`);
    });
    opdSel.innerHTML = opts.join("");
    opdSel.value = [...opdSel.options].some(x => x.value === prev) ? prev : "ALL";
  }
  const sasSel = document.getElementById("roSasaranSelect");
  if (sasSel) {
    const prev = sasSel.value || "ALL";
    const opts = [`<option value="ALL">Semua Sasaran RPJMD</option>`];
    (data.sasaran_rpjmd_options || []).forEach(s => {
      const short = s.nama.length > 60 ? s.nama.slice(0, 60) + "…" : s.nama;
      opts.push(`<option value="${escapeHtml(s.kode)}">Sasaran #${escapeHtml(s.kode)}: ${escapeHtml(short)}</option>`);
    });
    sasSel.innerHTML = opts.join("");
    sasSel.value = [...sasSel.options].some(x => x.value === prev) ? prev : "ALL";
  }
}

// === GLOBAL NAVIGASI BACK / SHORTCUT LINTAS LEVEL (L1-L7) ===
window.__navBackStack = window.__navBackStack || [];
function pushNavSnapshot_(fromLevel, filters) {
  window.__navBackStack.push({ level: fromLevel, filters: Object.assign({}, filters || {}) });
  if (window.__navBackStack.length > 20) window.__navBackStack.shift();
}
function jumpToRenstraOpd_(opts) {
  const o = opts || {};
  if (typeof setHierarchyLevel === "function") setHierarchyLevel("Renstra OPD", true);
  setTimeout(() => {
    const opdSel = document.getElementById("roOpdSelect");
    const sasSel = document.getElementById("roSasaranSelect");
    const srch = document.getElementById("roSearchInput");
    if (opdSel) {
      if (o.opd && o.opd !== "ALL") {
        const want = String(o.opd).trim().toLowerCase();
        const match = Array.from(opdSel.options).find(opt =>
          String(opt.value).toLowerCase() === want ||
          String(opt.textContent || "").toLowerCase().includes(want)
        );
        opdSel.value = match ? match.value : "ALL";
      } else opdSel.value = "ALL";
    }
    if (sasSel) sasSel.value = o.sasaran ? String(o.sasaran) : "ALL";
    if (srch) srch.value = o.search ? String(o.search) : "";
    if (typeof renderRenstraOpdGrid_ === "function") renderRenstraOpdGrid_();
  }, 180);
}
window.jumpToRenstraOpd_ = jumpToRenstraOpd_;

function jumpToRpjmdL1_(searchKode) {
  if (typeof setHierarchyLevel === "function") setHierarchyLevel("Sasaran", true);
  setTimeout(() => {
    const si = document.getElementById("searchInput") || document.querySelector('#stageToolbar input[type="search"]');
    if (si) {
      si.value = searchKode ? String(searchKode) : "";
      si.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }, 180);
}
window.jumpToRpjmdL1_ = jumpToRpjmdL1_;

function handleContextualBack_(currentLevel) {
  const prev = window.__navBackStack.pop();
  if (prev && prev.level) {
    if (prev.level === "Renstra OPD") {
      jumpToRenstraOpd_(prev.filters);
      return;
    }
    if (prev.level === "Sasaran" || prev.level === "RPJMD") {
      jumpToRpjmdL1_(prev.filters.search || "");
      return;
    }
    if (typeof drillDownExtHier_ === "function") {
      drillDownExtHier_(prev.level, prev.filters || {});
      return;
    }
  }
  // Fallback: Reset filter pada level aktif saat ini
  if (currentLevel === "Renstra OPD") {
    document.getElementById("roResetFilterBtn")?.click();
  } else if (currentLevel === "Sasaran" || currentLevel === "RPJMD") {
    const rst = document.querySelector('#stageToolbar [id*="Reset" i], #stageToolbar [id*="reset" i]');
    if (rst) rst.click();
    else {
      const si = document.getElementById("searchInput");
      if (si) { si.value = ""; si.dispatchEvent(new Event("input", { bubbles: true })); }
    }
  } else {
    document.getElementById("hsResetFilterBtn")?.click();
  }
}
window.handleContextualBack_ = handleContextualBack_;

async function evaluateRenstraOpdItem_(it, forceRefresh, triggerBtn) {
  if (!it || !it.kode) return;
  const origTxt = triggerBtn ? triggerBtn.textContent : "";
  if (triggerBtn) { triggerBtn.disabled = true; triggerBtn.textContent = "Menilai..."; }
  try {
    const parentInds = (it.indikator_rpjmd || []).map(r => ({
      kode_indikator: r.kode_indikator,
      indikator: r.indikator,
      satuan: r.satuan || "",
    }));
    const indPayload = (it.indikator_detail || []).map(d => ({
      kode_indikator: d.kode_indikator,
      indikator: d.indikator,
      polaritas: d.polaritas || "Maximize",
      satuan: d.satuan || "",
    }));
    const body = {
      action: "evaluate_item",
      level: "SASARAN_RENSTRA",
      kode: it.kode,
      kode_opd: it.kode_skpd || "",
      parent_kode: it.kode_sasaran_rpjmd || "",
      parent_narasi: it.sasaran_rpjmd || "",
      parent_indikators: parentInds,
      rumusan: it.sasaran_renstra || "",
      indikators: indPayload,
      sibling_indikator: Array.isArray(it.sibling_indikator) ? it.sibling_indikator : [],
      sumber_data: it.sumber_data || "Renstra OPD 2025-2029",
      force_refresh: Boolean(forceRefresh),
      tahun: typeof activeTahun !== "undefined" ? activeTahun : "2025",
    };
    const res = await apiPost(body);
    if (!res || !res.ok) throw new Error((res && res.message) || "Evaluasi AI gagal.");
    const d = res.data || res;
    it.skor_kesesuaian = d.skor_keselarasan ?? d.skor_kesesuaian ?? it.skor_kesesuaian;
    it.status_ai = d.status_evaluasi || d.status_ai || "SELESAI";
    it.alasan_ai = d.rekomendasi || d.alasan_ai || it.alasan_ai;
    it.saran_narasi = d.saran_narasi_sasaran || it.saran_narasi || "";
    it.saran_indikator = Array.isArray(d.saran_indikator_sasaran) ? JSON.stringify(d.saran_indikator_sasaran) : (it.saran_indikator || "");
    it.perlu_review = (typeof it.skor_kesesuaian === "number") ? (it.skor_kesesuaian < 0.8) : it.perlu_review;
    if (typeof showToast === "function") showToast(`Evaluasi AI ${it.kode} selesai (${Math.round((Number(it.skor_kesesuaian) || 0) * 100)}%).`, "ok");
    if (typeof renderRenstraOpdGrid_ === "function") renderRenstraOpdGrid_();
  } catch (err) {
    if (typeof showToast === "function") showToast(err.message || "Gagal menjalankan Evaluasi AI.", "err");
  } finally {
    if (triggerBtn) { triggerBtn.disabled = false; triggerBtn.textContent = origTxt || "Evaluasi AI"; }
  }
}

function formatRoProgramCode_(raw) {
  if (raw === null || raw === undefined) return "";
  const s = String(raw).trim();
  if (!s) return "";
  // Tangani auto-parse tanggal dari Google Sheets (mis. "2.07.05" -> "Sat Jul 02 2005 00:00:00 GMT+0800")
  if (/\bGMT[+-]\d{4}\b/i.test(s) || /^\d{4}-\d{2}-\d{2}T/.test(s)) {
    const dt = new Date(s);
    if (!isNaN(dt.getTime())) {
      const d = dt.getDate();
      const m = String(dt.getMonth() + 1).padStart(2, "0");
      const y = String(dt.getFullYear()).slice(-2);
      return `${d}.${m}.${y}`;
    }
  }
  return s;
}

function renderRenstraOpdGrid_() {
  const grid = document.getElementById("roGrid");
  if (!grid || !roDataCache) return;
  const q = (document.getElementById("roSearchInput")?.value || "").trim().toLowerCase();
  const opdF = document.getElementById("roOpdSelect")?.value || "ALL";
  const sasF = document.getElementById("roSasaranSelect")?.value || "ALL";
  const revF = document.getElementById("roReviewSelect")?.value || "ALL";

  const allItems = roDataCache.items || [];
  const filtered = allItems.filter(it => {
    if (opdF !== "ALL" && it.kode_skpd !== opdF) return false;
    if (sasF !== "ALL" && String(it.kode_sasaran_rpjmd) !== String(sasF)) return false;
    if (revF === "REVIEW" && !it.perlu_review) return false;
    if (revF === "OK" && it.perlu_review) return false;
    if (q) {
      const hay = [
        it.kode, it.nama_skpd, it.sasaran_renstra, it.sasaran_rpjmd,
        (it.indikator_detail || []).map(d => d.indikator).join(" "),
        (it.program_terkait || []).join(" "),
        it.catatan_audit
      ].join(" ").toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  // Update KPIs
  const opdSet = new Set(filtered.map(it => it.kode_skpd).filter(Boolean));
  const indCount = filtered.reduce((acc, it) => acc + ((it.indikator_detail || []).length), 0);
  const revCount = filtered.filter(it => it.perlu_review).length;
  const elCnt = document.getElementById("roKpiCount"); if (elCnt) elCnt.textContent = String(filtered.length);
  const elOpd = document.getElementById("roKpiOpd"); if (elOpd) elOpd.textContent = String(opdSet.size);
  const elInd = document.getElementById("roKpiInd"); if (elInd) elInd.textContent = String(indCount);
  const elRev = document.getElementById("roKpiReview"); if (elRev) elRev.textContent = String(revCount);

  if (!filtered.length) {
    const msg = opdF !== "ALL"
      ? `Data Renstra untuk OPD terpilih belum diunggah ke sheet <strong>Sasaran_Renstra_OPD</strong>.<br/><span style="font-size:11.5px;color:var(--text-muted);">Unggah dokumen Renstra OPD ke sheet <strong>Sasaran_Renstra_OPD</strong> agar muncul di panel ini.</span>`
      : `Tidak ada Sasaran Renstra OPD yang cocok dengan filter saat ini.`;
    grid.innerHTML = `<div class="dash-empty ro-empty-state" style="grid-column:1 / -1;">${msg}</div>`;
    return;
  }

  grid.innerHTML = filtered.map(it => {
    const indRpjmdHtml = (it.indikator_rpjmd || []).length
      ? it.indikator_rpjmd.map(r => `<span class="sasaran-parent-ind-chip" title="${escapeHtml(r.indikator)}">↳ IND #${escapeHtml(r.kode_indikator)}</span><span style="color:var(--text-secondary);font-size:11px;">${escapeHtml(r.indikator)}</span>`).join("")
      : `<span class="sasaran-parent-ind-chip is-unmapped">Belum dipetakan</span>`;

    const indRowsHtml = (it.indikator_detail || []).map(d => {
      const tVal = d.target ? `${escapeHtml(d.target)}` : `<span style="color:var(--text-muted);">—</span>`;
      const unitTxt = d.satuan ? ` (${escapeHtml(d.satuan)})` : "";
      return `<div style="display:flex;justify-content:space-between;gap:8px;font-size:11px;padding:4px 0;border-bottom:1px dashed rgba(148,163,184,0.22);">
        <span><strong>#${escapeHtml(d.kode_indikator)}</strong> ${escapeHtml(d.indikator)}${unitTxt}</span>
        <span style="white-space:nowrap;font-weight:700;color:var(--accent-primary,#4f46e5);">Target ${escapeHtml(activeTahun)}: ${tVal}</span>
      </div>`;
    }).join("") || `<div style="font-size:11px;color:var(--text-muted);">Belum ada indikator terdaftar.</div>`;

    const progChips = (it.program_terkait || []).map(p => {
      const pc = formatRoProgramCode_(p);
      return `<button type="button" class="ro-program-chip" data-ro-prog="${escapeHtml(pc)}" title="Lihat Program ${escapeHtml(pc)} di L5">Program ${escapeHtml(pc)} ↗</button>`;
    }).join("");

    const revBadge = it.perlu_review
      ? `<span class="status-badge is-warn" title="${escapeHtml(it.catatan_audit || "Perlu review manual")}">PERLU REVIEW</span>`
      : `<span class="status-badge is-ok">PILOT</span>`;

    const auditNote = it.catatan_audit
      ? `<div style="font-size:10.5px;color:${it.perlu_review ? "#b45309" : "var(--text-muted)"};background:${it.perlu_review ? "rgba(245,158,11,0.10)" : "rgba(148,163,184,0.08)"};padding:5px 8px;border-radius:8px;line-height:1.35;">${escapeHtml(it.catatan_audit)}${it.halaman_pdf ? ` <span style="opacity:0.75;">(hlm. ${escapeHtml(it.halaman_pdf)})</span>` : ""}</div>`
      : "";

    return `<article class="stage-card is-sasaran-card" style="width:100%;max-width:none;min-height:auto;position:relative;transform:none;opacity:1;">
      <div class="card-body" style="gap:9px;height:100%;justify-content:space-between;">
        <div style="display:flex;flex-direction:column;gap:8px;">
          <div class="card-head">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <h2 class="font-display" style="margin:0;font-size:15px;"># ${escapeHtml(it.kode)}</h2>
              <span class="sasaran-cursor-pill">Renstra L2</span>
            </div>
            <div class="card-head-right">${revBadge}</div>
          </div>
          <div class="misi-inline-strip" title="${escapeHtml(it.nama_skpd)}">
            <span class="misi-inline-badge">SKPD</span>
            <span class="misi-inline-text">${escapeHtml(it.nama_skpd)}</span>
          </div>
          <div class="misi-box" style="font-size:11.5px;">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:6px;">
              <div><strong>Sasaran RPJMD #${escapeHtml(it.kode_sasaran_rpjmd || "-")}:</strong> ${escapeHtml(it.sasaran_rpjmd || "-")}</div>
              <button type="button" class="nav-shortcut-pill" data-ro-upline="${escapeHtml(it.kode_sasaran_rpjmd || "")}" title="Lihat Sasaran RPJMD #${escapeHtml(it.kode_sasaran_rpjmd || "")} di L1">↖ RPJMD L1</button>
            </div>
            <div class="sasaran-parent-ind-row"><span style="font-size:10px;font-weight:700;color:var(--text-muted);text-transform:uppercase;">Indikator RPJMD:</span>${indRpjmdHtml}</div>
          </div>
          <div style="font-size:13.5px;font-weight:600;line-height:1.35;">${escapeHtml(it.sasaran_renstra || "-")}</div>
          ${(() => {
            const scNum = (it.skor_kesesuaian !== null && it.skor_kesesuaian !== undefined && it.skor_kesesuaian !== "") ? Number(it.skor_kesesuaian) : null;
            const scPct = scNum !== null && !isNaN(scNum) ? Math.max(0, Math.min(100, Math.round(scNum <= 1 ? scNum * 100 : scNum))) : null;
            return `<div class="kpi-box" style="padding:7px 9px;">
              <div class="kpi-top"><span>Skor AI (Proporsional 50/50)</span><strong class="${typeof toneByPct === "function" ? toneByPct(scPct) : ""}">${scPct !== null ? scPct + "%" : "N/A"}</strong></div>
              <div class="bar-track"><div class="bar-fill" style="width:${scPct ?? 0}%;background:${typeof barGradientByPct === "function" ? barGradientByPct(scPct) : "linear-gradient(90deg,#4f46e5,#818cf8)"};"></div></div>
            </div>`;
          })()}
          <div style="display:flex;flex-direction:column;gap:2px;">${indRowsHtml}</div>
          ${auditNote}
        </div>
        <div style="display:flex;flex-direction:column;gap:7px;margin-top:4px;">
          <div style="display:flex;flex-wrap:wrap;gap:5px;">${progChips || `<span style="font-size:11px;color:var(--text-muted);">Belum ada program tertaut</span>`}</div>
          <div class="ro-card-actions">
            <button type="button" class="btn-secondary-glass" style="min-height:28px;padding:3px 10px;font-size:10.5px;" data-ro-detail="${escapeHtml(it.kode)}">Detail AI</button>
            <button type="button" class="${it.status_ai === "SELESAI" ? "btn-secondary-glass" : "btn-primary-glass"}" style="min-height:28px;padding:3px 10px;font-size:10.5px;" data-ro-eval="${escapeHtml(it.kode)}">${it.status_ai === "SELESAI" ? "↻ Review AI" : "Evaluasi AI"}</button>
            <button type="button" class="nav-shortcut-pill" style="margin-left:auto;" data-ro-downline-opd="${escapeHtml(it.nama_skpd || "")}" title="Lihat Program (L5) milik OPD ini">↗ Program</button>
          </div>
        </div>
      </div>
    </article>`;
  }).join("");

  grid.querySelectorAll("[data-ro-prog]").forEach(btn => {
    btn.addEventListener("click", () => {
      const pCode = btn.dataset.roProg;
      pushNavSnapshot_("Renstra OPD", {
        opd: document.getElementById("roOpdSelect")?.value || "ALL",
        sasaran: document.getElementById("roSasaranSelect")?.value || "ALL",
        search: document.getElementById("roSearchInput")?.value || "",
      });
      if (typeof drillDownExtHier_ === "function") {
        drillDownExtHier_("Program", { search: pCode });
      }
    });
  });
  grid.querySelectorAll("[data-ro-downline-opd]").forEach(btn => {
    btn.addEventListener("click", () => {
      pushNavSnapshot_("Renstra OPD", {
        opd: document.getElementById("roOpdSelect")?.value || "ALL",
        sasaran: document.getElementById("roSasaranSelect")?.value || "ALL",
        search: document.getElementById("roSearchInput")?.value || "",
      });
      if (typeof drillDownExtHier_ === "function") {
        drillDownExtHier_("Program", { opd: btn.dataset.roDownlineOpd || "" });
      }
    });
  });
  grid.querySelectorAll("[data-ro-upline]").forEach(btn => {
    btn.addEventListener("click", () => {
      pushNavSnapshot_("Renstra OPD", {
        opd: document.getElementById("roOpdSelect")?.value || "ALL",
        sasaran: document.getElementById("roSasaranSelect")?.value || "ALL",
        search: document.getElementById("roSearchInput")?.value || "",
      });
      jumpToRpjmdL1_(btn.dataset.roUpline || "");
    });
  });
  grid.querySelectorAll("[data-ro-detail]").forEach(btn => {
    btn.addEventListener("click", () => {
      const it = filtered.find(x => x.kode === btn.dataset.roDetail);
      if (!it || typeof openUnifiedNodeModal_ !== "function") return;
      openUnifiedNodeModal_({
        kode: it.kode,
        uraian: it.sasaran_renstra,
        nama: it.sasaran_renstra,
        nama_opd: it.nama_skpd,
        kode_indikator: (it.kode_indikator || []).join(", "),
        nama_indikator: (it.indikator_detail || []).map(d => `#${d.kode_indikator} ${d.indikator}`).join("; "),
        skor_kesesuaian: it.skor_kesesuaian,
        status_ai: it.status_ai,
        alasan_ai: it.alasan_ai || it.catatan_audit || "Belum dievaluasi AI.",
        saran_narasi: it.saran_narasi || "",
        saran_indikator: it.saran_indikator || "",
        sumber_data: it.sumber_data || "Renstra OPD 2025-2029",
        parent_indikators: it.indikator_rpjmd || [],
      }, "Renstra OPD", "kinerja");
    });
  });
  grid.querySelectorAll("[data-ro-eval]").forEach(btn => {
    btn.addEventListener("click", () => {
      const it = filtered.find(x => x.kode === btn.dataset.roEval);
      if (!it) return;
      evaluateRenstraOpdItem_(it, it.status_ai === "SELESAI", btn);
    });
  });
}

document.getElementById("roBackBtn")?.addEventListener("click", () => handleContextualBack_("Renstra OPD"));
document.getElementById("hsBackBtn")?.addEventListener("click", () => handleContextualBack_(typeof activeHierarchyLevel !== "undefined" ? activeHierarchyLevel : "Program"));
document.getElementById("stageBackBtn")?.addEventListener("click", () => handleContextualBack_("Sasaran"));