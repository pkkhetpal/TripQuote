(() => {
  const DATA_KEYS = [
    "tripquoteDataBank",
    "tripquoteItineraryPlans",
    "tripquoteQuoteVersions",
    "tripquoteQuotes",
    "tripquoteClients",
    "tripquoteVouchers",
    "tripquoteSettings",
  ];
  const ARRAY_KEYS = new Set([
    "tripquoteDataBank",
    "tripquoteItineraryPlans",
    "tripquoteQuotes",
    "tripquoteClients",
    "tripquoteVouchers",
  ]);
  const META_KEY = "tripquoteSyncMeta";
  const VERSION_KEY = "tripquoteCloudVersion";
  const originalSet = Storage.prototype.setItem;
  const originalRemove = Storage.prototype.removeItem;
  let applyingRemote = false;
  let initialized = false;
  let dirty = false;
  let sending = false;
  let timer = 0;
  let pollTimer = 0;
  let retryDelay = 1500;
  let cloudVersion = Number(localStorage.getItem(VERSION_KEY) || 0);

  function parse(raw, fallback) {
    try { return raw == null ? fallback : JSON.parse(raw); } catch { return fallback; }
  }

  function readMeta() {
    const meta = parse(localStorage.getItem(META_KEY), {});
    return {
      updatedAt: meta?.updatedAt && typeof meta.updatedAt === "object" ? meta.updatedAt : {},
      tombstones: meta?.tombstones && typeof meta.tombstones === "object" ? meta.tombstones : {},
    };
  }

  function writeMeta(meta) {
    originalSet.call(localStorage, META_KEY, JSON.stringify(meta));
  }

  function recordId(item) {
    return String(item?.id || "");
  }

  function touchRecord(meta, key, id, time) {
    if (!meta.updatedAt[key]) meta.updatedAt[key] = {};
    meta.updatedAt[key][id] = time;
    if (meta.tombstones[key]) delete meta.tombstones[key][id];
  }

  function trackChange(key, beforeRaw, afterRaw) {
    if (applyingRemote || !DATA_KEYS.includes(key)) return;
    const before = parse(beforeRaw, null);
    const after = parse(afterRaw, null);
    const now = Date.now();
    const meta = readMeta();
    if (ARRAY_KEYS.has(key)) {
      const oldRows = Array.isArray(before) ? before : [];
      const newRows = Array.isArray(after) ? after : [];
      const oldById = new Map(oldRows.map((row) => [recordId(row), row]).filter(([id]) => id));
      const newById = new Map(newRows.map((row) => [recordId(row), row]).filter(([id]) => id));
      if (!meta.tombstones[key]) meta.tombstones[key] = {};
      for (const [id] of oldById) {
        if (!newById.has(id)) meta.tombstones[key][id] = now;
      }
      for (const [id, row] of newById) {
        if (!oldById.has(id) || JSON.stringify(oldById.get(id)) !== JSON.stringify(row)) touchRecord(meta, key, id, now);
      }
    } else if (key === "tripquoteSettings") {
      const oldSettings = before && typeof before === "object" ? before : {};
      const newSettings = after && typeof after === "object" ? after : {};
      if (!meta.updatedAt[key]) meta.updatedAt[key] = {};
      for (const field of new Set([...Object.keys(oldSettings), ...Object.keys(newSettings)])) {
        if (JSON.stringify(oldSettings[field]) !== JSON.stringify(newSettings[field])) meta.updatedAt[key][field] = now;
      }
    }
    writeMeta(meta);
    dirty = true;
    scheduleSync();
  }

  Storage.prototype.setItem = function (key, value) {
    const before = this.getItem(key);
    originalSet.call(this, key, value);
    if (this === localStorage) trackChange(String(key), before, String(value));
  };

  Storage.prototype.removeItem = function (key) {
    const before = this.getItem(key);
    originalRemove.call(this, key);
    if (this === localStorage && before !== null) trackChange(String(key), before, null);
  };

  function snapshot() {
    const state = typeof readBackupStore === "function" ? readBackupStore() : {};
    for (const key of DATA_KEYS) {
      if (!Object.prototype.hasOwnProperty.call(state, key)) {
        state[key] = ARRAY_KEYS.has(key) ? [] : {};
      }
    }
    state[META_KEY] = readMeta();
    return state;
  }

  function hasLocalData(state) {
    return DATA_KEYS.some((key) => {
      const value = state[key];
      return Array.isArray(value) ? value.length > 0 : value && Object.keys(value).length > 0;
    });
  }

  function dateValue(item) {
    const raw = item?.savedAt || item?.versionSavedAt || item?.createdAt || item?.updatedAt || "";
    const value = Date.parse(raw);
    return Number.isFinite(value) ? value : 0;
  }

  function stamp(meta, key, item) {
    return Number(meta.updatedAt?.[key]?.[recordId(item)] || dateValue(item));
  }

  function mergeMeta(left, right) {
    const out = { updatedAt: {}, tombstones: {} };
    for (const name of ["updatedAt", "tombstones"]) {
      const a = left?.[name] || {};
      const b = right?.[name] || {};
      for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
        out[name][key] = {};
        for (const id of new Set([...Object.keys(a[key] || {}), ...Object.keys(b[key] || {})])) {
          out[name][key][id] = Math.max(Number(a[key]?.[id] || 0), Number(b[key]?.[id] || 0));
        }
      }
    }
    return out;
  }

  function stable(value) {
    if (Array.isArray(value)) return value.map(stable);
    if (!value || typeof value !== "object") return value;
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, stable(value[key])]));
  }

  function equal(a, b) {
    return JSON.stringify(stable(a)) === JSON.stringify(stable(b));
  }

  function bankKey(row) {
    return [row?.type, row?.country, row?.city, row?.name]
      .map((value) => String(value || "").trim().toLocaleLowerCase())
      .join("|");
  }

  function quoteContent(row) {
    return typeof window.quoteContent === "function" ? window.quoteContent(row) : JSON.stringify(row);
  }

  function mergeState(local, remote) {
    const localMeta = local?.[META_KEY] || {};
    const remoteMeta = remote?.[META_KEY] || {};
    const meta = mergeMeta(localMeta, remoteMeta);
    const out = {};
    const revisions = {};

    for (const key of ["tripquoteQuoteVersions"]) {
      const a = local?.[key] && typeof local[key] === "object" ? local[key] : {};
      const b = remote?.[key] && typeof remote[key] === "object" ? remote[key] : {};
      const merged = {};
      for (const id of new Set([...Object.keys(a), ...Object.keys(b)])) {
        const seen = new Set();
        merged[id] = [...(Array.isArray(a[id]) ? a[id] : []), ...(Array.isArray(b[id]) ? b[id] : [])]
          .filter((row) => {
            const signature = String(row?.id || "") + "|" + String(row?.versionSavedAt || row?.savedAt || "") + "|" + quoteContent(row);
            if (seen.has(signature)) return false;
            seen.add(signature);
            return true;
          })
          .sort((x, y) => dateValue(y) - dateValue(x))
          .slice(0, 50);
      }
      out[key] = merged;
    }

    for (const key of ["tripquoteItineraryPlans", "tripquoteQuotes", "tripquoteClients", "tripquoteVouchers", "tripquoteDataBank"]) {
      const left = Array.isArray(local?.[key]) ? local[key] : [];
      const right = Array.isArray(remote?.[key]) ? remote[key] : [];
      const candidates = new Map();
      for (const [side, rows] of [["local", left], ["remote", right]]) {
        for (const row of rows) {
          const id = recordId(row);
          if (!id) continue;
          const time = stamp(side === "local" ? localMeta : remoteMeta, key, row);
          const current = candidates.get(id);
          if (!current || time > current.time) {
            if (current && key === "tripquoteQuotes" && !equal(current.row, row)) {
              (revisions[id] ||= []).push({ ...current.row, versionSavedAt: current.row.savedAt || new Date(current.time || Date.now()).toISOString() });
            }
            candidates.set(id, { row, time, side });
          } else if (key === "tripquoteQuotes" && !equal(current.row, row)) {
            (revisions[id] ||= []).push({ ...row, versionSavedAt: row.savedAt || new Date(time || Date.now()).toISOString() });
          }
        }
      }
      const rows = [];
      for (const [id, candidate] of candidates) {
        const deletedAt = Number(meta.tombstones?.[key]?.[id] || 0);
        if (deletedAt >= candidate.time && deletedAt > 0) continue;
        rows.push(candidate.row);
      }
      if (key === "tripquoteDataBank") {
        const unique = new Map();
        for (const row of rows) {
          const composite = bankKey(row);
          const prior = unique.get(composite);
          if (!prior) unique.set(composite, row);
          else {
            const rowTime = Math.max(stamp(localMeta, key, row), stamp(remoteMeta, key, row));
            const priorTime = Math.max(stamp(localMeta, key, prior), stamp(remoteMeta, key, prior));
            const preferred = rowTime > priorTime ? row : prior;
            unique.set(composite, { ...preferred, photo: preferred.photo || prior.photo || row.photo || "" });
          }
        }
        out[key] = [...unique.values()];
      } else {
        out[key] = rows.sort((a, b) => dateValue(b) - dateValue(a));
      }
    }

    const localSettings = local?.tripquoteSettings && typeof local.tripquoteSettings === "object" ? local.tripquoteSettings : {};
    const remoteSettings = remote?.tripquoteSettings && typeof remote.tripquoteSettings === "object" ? remote.tripquoteSettings : {};
    const settings = {};
    for (const field of new Set([...Object.keys(localSettings), ...Object.keys(remoteSettings)])) {
      const localTime = Number(localMeta.updatedAt?.tripquoteSettings?.[field] || 0);
      const remoteTime = Number(remoteMeta.updatedAt?.tripquoteSettings?.[field] || 0);
      settings[field] = field in localSettings && localTime >= remoteTime ? localSettings[field] : remoteSettings[field];
    }
    out.tripquoteSettings = settings;
    out[META_KEY] = meta;

    const existingVersions = out.tripquoteQuoteVersions || {};
    for (const [id, conflicts] of Object.entries(revisions)) {
      const seen = new Set((existingVersions[id] || []).map((row) => quoteContent(row) + "|" + String(row?.versionSavedAt || row?.savedAt || "")));
      existingVersions[id] ||= [];
      for (const row of conflicts) {
        const signature = quoteContent(row) + "|" + String(row?.versionSavedAt || row?.savedAt || "");
        if (!seen.has(signature)) {
          existingVersions[id].push(row);
          seen.add(signature);
        }
      }
      existingVersions[id].sort((a, b) => dateValue(b) - dateValue(a));
      existingVersions[id] = existingVersions[id].slice(0, 50);
    }
    const quoteIds = new Set((out.tripquoteQuotes || []).map(recordId));
    for (const id of Object.keys(existingVersions)) {
      if (!quoteIds.has(id)) delete existingVersions[id];
    }
    return out;
  }

  function setStatus(message) {
    const el = document.getElementById("cloudSyncStatus");
    if (el) el.textContent = message;
    const badge = document.getElementById("cloudSyncBadge");
    if (badge) badge.textContent = message;
  }

  function applyState(state, version) {
    applyingRemote = true;
    try {
      for (const key of DATA_KEYS) {
        const fallback = key === "tripquoteQuoteVersions" || key === "tripquoteSettings" ? {} : [];
        originalSet.call(localStorage, key, JSON.stringify(state?.[key] ?? fallback));
      }
      originalSet.call(localStorage, META_KEY, JSON.stringify(state?.[META_KEY] || { updatedAt: {}, tombstones: {} }));
      originalSet.call(localStorage, VERSION_KEY, String(version));
      cloudVersion = Number(version || 0);
      dirty = false;
    } finally {
      applyingRemote = false;
    }
    if (typeof bankRecords !== "undefined") bankRecords = parse(localStorage.getItem("tripquoteDataBank"), []);
    if (typeof window.renderBank === "function") window.renderBank();
    if (typeof window.renderClients === "function") window.renderClients();
    if (typeof window.renderQuotes === "function") window.renderQuotes();
    if (typeof window.renderDataBank === "function") window.renderDataBank();
    if (typeof window.renderItineraryPlans === "function") window.renderItineraryPlans();
    if (typeof window.renderVoucherList === "function") window.renderVoucherList();
    if (typeof window.refresh === "function") window.refresh();
  }

  async function sendSnapshot() {
    if (!initialized || sending || !dirty) return;
    sending = true;
    try {
      let local = snapshot();
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const remote = await window.requestCloudState();
        if (remote.version !== cloudVersion) {
          local = mergeState(snapshot(), remote.state || {});
          applyState(local, remote.version);
          local = snapshot();
        }
        if (equal(local, remote.state || {})) {
          cloudVersion = Number(remote.version || 0);
          originalSet.call(localStorage, VERSION_KEY, String(cloudVersion));
          dirty = !equal(snapshot(), local);
          retryDelay = 1500;
          setStatus("Synced · version " + cloudVersion);
          return;
        }
        try {
          const result = await window.requestCloudState("PUT", { state: local, expectedVersion: Number(remote.version || 0) });
          cloudVersion = Number(result.version || 0);
          originalSet.call(localStorage, VERSION_KEY, String(cloudVersion));
          dirty = !equal(snapshot(), local);
          retryDelay = 1500;
          setStatus("Synced · version " + cloudVersion);
          return;
        } catch (error) {
          if (error.status !== 409) throw error;
          const latest = await window.requestCloudState();
          local = mergeState(snapshot(), latest.state || {});
          applyState(local, latest.version);
          dirty = true;
        }
      }
      setStatus("Changes are safe on this device; cloud changed repeatedly. Retrying shortly.");
    } catch (error) {
      setStatus((error.message || "Cloud sync failed.") + " Local records are kept.");
      retryDelay = Math.min(retryDelay * 2, 30000);
    } finally {
      sending = false;
      if (dirty) scheduleSync(retryDelay);
    }
  }

  function scheduleSync(delay = 650) {
    if (!initialized) return;
    clearTimeout(timer);
    timer = setTimeout(sendSnapshot, delay);
  }

  async function checkRemote() {
    if (!initialized || document.visibilityState === "hidden" || sending) return;
    try {
      const remote = await window.requestCloudState();
      if (Number(remote.version || 0) === cloudVersion) return;
      const local = snapshot();
      const merged = mergeState(local, remote.state || {});
      const differsFromRemote = !equal(merged, remote.state || {});
      if (dirty || differsFromRemote) {
        applyState(merged, remote.version);
        dirty = true;
        setStatus("Merging changes from another device…");
        scheduleSync(150);
      } else {
        applyState(remote.state || {}, remote.version);
        setStatus("Synced · version " + Number(remote.version || 0));
      }
    } catch (error) {
      setStatus((error.message || "Cloud sync unavailable.") + " Local records are kept.");
    }
  }

  async function initializeSync() {
    setStatus("Connecting to TripQuote cloud…");
    try {
      const remote = await window.requestCloudState();
      const local = snapshot();
      if (!Number(remote.version || 0)) {
        cloudVersion = 0;
        initialized = true;
        if (hasLocalData(local)) {
          dirty = true;
          setStatus("Syncing this device’s saved records to the empty cloud workspace…");
          scheduleSync(0);
        } else {
          setStatus("Connected · no saved records yet");
        }
      } else if (!hasLocalData(local)) {
        applyState(remote.state || {}, remote.version);
        initialized = true;
        setStatus("Synced · version " + Number(remote.version));
      } else {
        const merged = mergeState(local, remote.state || {});
        applyState(merged, remote.version);
        initialized = true;
        if (!equal(merged, remote.state || {})) {
          dirty = true;
          setStatus("Merging this device’s saved records with the cloud workspace…");
          scheduleSync(0);
        } else {
          setStatus("Synced · version " + Number(remote.version));
        }
      }
      clearInterval(pollTimer);
      pollTimer = setInterval(checkRemote, 5000);
    } catch (error) {
      initialized = true;
      setStatus((error.message || "Cloud sync unavailable.") + " Local records are kept.");
      if (hasLocalData(snapshot())) {
        dirty = true;
        scheduleSync(retryDelay);
      }
      clearInterval(pollTimer);
      pollTimer = setInterval(checkRemote, 5000);
    }
  }

  window.addEventListener("storage", (event) => {
    if (DATA_KEYS.includes(event.key)) {
      dirty = true;
      scheduleSync();
    }
  });
  window.addEventListener("online", checkRemote);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") checkRemote();
  });
  window.addEventListener("focus", checkRemote);
  window.setTimeout(initializeSync, 0);
})();
