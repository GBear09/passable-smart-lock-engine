const CARD_VERSION = "1.6.1";

const LitElement = Object.getPrototypeOf(
  customElements.get("ha-panel-lovelace") ||
    customElements.get("hui-entities-card") ||
    customElements.get("hui-masonry-view") ||
    customElements.get("hc-main")
);
const html = LitElement.prototype.html;
const css = LitElement.prototype.css;

console.info(
  `%c PASSABLE-LOCK-MANAGER-CARD %c v${CARD_VERSION} IS LOADED `,
  "color: white; background: #0284c7; font-weight: bold; padding: 2px 6px; border-radius: 4px 0 0 4px;",
  "color: #0284c7; background: #e0f2fe; font-weight: bold; padding: 2px 6px; border-radius: 0 4px 4px 0;"
);

// --- UNIFIED MDI ICONS (<ha-icon>) ---
const _haIcon = (icon, size) =>
  html`<ha-icon
    icon=${icon}
    style="--mdc-icon-size: ${size}px; width: ${size}px; height: ${size}px; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;"
  ></ha-icon>`;

const Icons = {
  Lock: _haIcon("mdi:lock-outline", 20),
  Bell: _haIcon("mdi:bell-outline", 20),
  Unlock: _haIcon("mdi:lock-open-variant-outline", 20),
  Door: _haIcon("mdi:door", 20),
  Battery: _haIcon("mdi:battery", 14),
  AlertTriangle: _haIcon("mdi:alert-outline", 16),
  User: _haIcon("mdi:account-outline", 20),
  Clock: _haIcon("mdi:clock-outline", 12),
  ClockLg: _haIcon("mdi:clock-outline", 18),
  History: _haIcon("mdi:history", 16),
  Trash2: _haIcon("mdi:trash-can-outline", 18),
  RefreshCw: _haIcon("mdi:refresh", 14),
  Save: _haIcon("mdi:content-save-outline", 18),
  ArrowLeft: _haIcon("mdi:arrow-left", 24),
  Key: _haIcon("mdi:key-outline", 14),
  Fingerprint: _haIcon("mdi:fingerprint", 14),
  ShieldAlert: _haIcon("mdi:shield-alert-outline", 24),
  Calendar: _haIcon("mdi:calendar-outline", 18),
  ChevronDown: _haIcon("mdi:chevron-down", 18),
  ChevronUp: _haIcon("mdi:chevron-up", 18),
  Play: _haIcon("mdi:play", 16),
  Check: _haIcon("mdi:check", 16),
};

class PassableLockManagerCard extends LitElement {
  static getConfigElement() {
    return document.createElement("passable-lock-manager-card-editor");
  }

  static getStubConfig() {
    return {
      title: "Entry Door Locks & Access",
      subtitle: "Smart Lock Command Center",
      slots: 10,
      collapse_inactive_slots: true,
      show_lock_all: true,
      show_timeline: true,
      timeline_hours: 24,
      max_events: 10,
      default_expand_activity: false,
      detail_mode: "expand",
      locks: [
        {
          entity: "lock.front_door",
          name: "Front Door",
          battery: "sensor.front_door_battery_level",
          jammed: "binary_sensor.front_door_lock_jammed",
        },
        {
          entity: "lock.mudroom_door",
          name: "Mudroom Door",
          battery: "sensor.mudroom_door_battery_level",
          jammed: "binary_sensor.mudroom_door_lock_jammed",
        },
      ],
    };
  }

  static properties = {
    hass: { attribute: false },
    config: { state: true },
    _editingSlot: { state: true },
    _localName: { state: true },
    _localPin: { state: true },
    _localEnabled: { state: true },
    _localGuest: { state: true },
    _localDuration: { state: true },
    _localTimerAction: { state: true },
    _localSchedEnabled: { state: true },
    _localSchedDays: { state: true },
    _localSchedStart: { state: true },
    _localSchedEnd: { state: true },
    _localIsTimed: { state: true },
    _saveError: { state: true },
    _openSections: { state: true },
    _expandedInactive: { state: true },
    _expandedRecentActivity: { state: true },
    _historyData: { state: true },
    _logbookEvents: { state: true },
    _selectedTimelineFilter: { state: true },
    _hoveredSegment: { state: true },
    _isFetchingActivity: { state: true },
    _isNativeEngine: { state: true },
    _engineData: { state: true },
    _confirmDialog: { state: true },
    _detailSheet: { state: true },
  };

  constructor() {
    super();
    this._editingSlot = null;
    this._localName = "";
    this._localPin = "";
    this._localEnabled = true;
    this._localGuest = false;
    this._localDuration = 1;
    this._localTimerAction = "Clear Code";
    this._localSchedEnabled = false;
    this._localSchedDays = [
      "Sunday",
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
    ];
    this._localSchedStart = "00:00:00";
    this._localSchedEnd = "23:59:59";
    this._localIsTimed = false;
    this._saveError = null;

    this._openSections = {};
    this._expandedInactive = false;
    this._expandedRecentActivity = false;
    this._historyData = {};
    this._rawLogbookEvents = [];
    this._recorderAccessEvents = [];
    this._accessEvents = [];
    this._logbookEvents = [];
    this._selectedTimelineFilter = "all";
    this._hoveredSegment = null;
    this._isFetchingActivity = false;
    this._lastFetchTime = 0;
    this._fetchTimer = null;
    this._users = [];
    this._isNativeEngine = false;
    this._engineData = null;
    this._lastEngineFetch = 0;
    this._confirmDialog = null;
    this._detailSheet = null;
    this._closeEditTimer = null;
    this._scrollLockedElements = null;
    this._touchStartY = undefined;
    this._touchStartX = undefined;
    this._touchCurrentY = undefined;
    this._touchTarget = null;
    this._touchInScroll = false;
    this._touchDragging = false;
    this._touchLockedHorizontal = false;
    this._swipeResetTimer = null;
    this._onKeyDown = (ev) => {
      if (ev.key === "Escape") {
        if (this.shadowRoot?.querySelector("dialog.popup-overlay[open]")) {
          return;
        }
        if (this._confirmDialog) {
          this._closeConfirmDialog();
        } else if (this._editingSlot) {
          this._closeEdit();
        } else if (this._detailSheet) {
          this._closeDetailSheet();
        }
      }
    };

    this._fullDaysList = [
      "Sunday",
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
    ];
    this._shortDaysList = ["S", "M", "T", "W", "T", "F", "S"];
  }

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener("keydown", this._onKeyDown);
    this._fetchUsers();
    this._fetchEngineData();
    this._fetchActivityData();
    this._fetchTimer = setInterval(() => {
      this._fetchEngineData();
      this._fetchActivityData();
    }, 30000);
    this._secondTicker = setInterval(() => {
      if (this._engineData?.slots) {
        const hasActiveTimer = Object.values(this._engineData.slots).some(
          (s) => s && s.timer_expires_at
        );
        if (hasActiveTimer) {
          this.requestUpdate();
        }
      }
    }, 1000);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener("keydown", this._onKeyDown);
    clearTimeout(this._closeEditTimer);
    clearTimeout(this._swipeResetTimer);
    const openDialogs = this.shadowRoot?.querySelectorAll("dialog.popup-overlay[open]");
    if (openDialogs) {
      for (const dlg of openDialogs) {
        try {
          if (typeof dlg.close === "function") dlg.close();
        } catch {
          // ignore
        }
      }
    }
    this._unlockBackgroundScroll();
    if (this._fetchTimer) {
      clearInterval(this._fetchTimer);
      this._fetchTimer = null;
    }
    if (this._secondTicker) {
      clearInterval(this._secondTicker);
      this._secondTicker = null;
    }
  }

  updated(changedProperties) {
    super.updated(changedProperties);
    if (changedProperties.has("hass") && this.hass) {
      const now = Date.now();
      if (now - this._lastEngineFetch > 5000 || !this._engineData) {
        this._fetchEngineData();
      }
      if (now - this._lastFetchTime > 30000) {
        this._fetchActivityData();
      }
    }
    if (changedProperties.has("config")) {
      if (this.config?.detail_mode === "popup") {
        this._expandedRecentActivity = false;
        this._expandedInactive = false;
      } else if (this.config?.default_expand_activity !== undefined) {
        this._expandedRecentActivity = this.config.default_expand_activity;
      }
    }
    this._syncTopLayerDialogs();
  }

  _syncTopLayerDialogs() {
    const dialogs = this.shadowRoot?.querySelectorAll("dialog.popup-overlay");
    if (!dialogs) return;
    for (const dlg of dialogs) {
      if (!dlg.open && !dlg.classList.contains("closing")) {
        try {
          if (typeof dlg.showModal === "function") {
            dlg.showModal();
          } else {
            dlg.setAttribute("open", "");
          }
        } catch {
          dlg.setAttribute("open", "");
        }
      }
    }
  }

  async _fetchUsers() {
    if (this.hass && this.hass.user && this.hass.user.is_admin) {
      try {
        const users = await this.hass.connection.sendMessagePromise({
          type: "config/auth/list",
        });
        this._users = users.map((u) => ({ label: u.name, value: u.id }));
      } catch {
        // Silent catch
      }
    }
  }

  setConfig(config) {
    if (!config) {
      throw new Error("Invalid configuration.");
    }
    const detailMode = config.detail_mode === "popup" ? "popup" : "expand";
    this.config = {
      title: "Entry Door Locks & Access",
      subtitle: "Smart Lock Command Center",
      slots: 10,
      collapse_inactive_slots: true,
      show_lock_all: true,
      show_timeline: true,
      timeline_hours: 24,
      max_events: 10,
      default_expand_activity: false,
      ...config,
      detail_mode: detailMode,
    };
    if (detailMode === "popup") {
      this._expandedRecentActivity = false;
      this._expandedInactive = false;
    }
  }

  getCardSize() {
    return 6;
  }

  getGridOptions() {
    return {
      columns: 12,
      min_columns: 6,
      rows: "auto",
      min_rows: 2,
    };
  }

  async _fetchEngineData() {
    if (!this.hass) return;
    this._lastEngineFetch = Date.now();
    try {
      const res = await this.hass.connection.sendMessagePromise({
        type: "passable_smart_lock_engine/get_data",
        reveal_pins: true,
      });
      if (res && res.slots) {
        this._engineData = res;
        this._accessEvents = this._buildMergedAccessEvents();
        if (this._rawLogbookEvents && this._rawLogbookEvents.length > 0) {
          this._logbookEvents = this._processLogbookEvents(
            this._rawLogbookEvents,
            this._getNormalizedLocks()
          );
        }
        if (!this._isNativeEngine) {
          this._isNativeEngine = true;
          console.info(
            "%c PASSABLE-LOCK-MANAGER-CARD %c Connected to Native Engine (WebSocket) ",
            "color: white; background: #2196f3; font-weight: bold;",
            "color: white; background: #10b981; font-weight: bold;"
          );
        }
        this.requestUpdate();
      }
    } catch (e) {
      this._isNativeEngine = false;
    }
  }

  _callService(domain, service, data) {
    if (this.hass) {
      this.hass.callService(domain, service, data);
    }
  }

  // --- STATE & SLOT EXTRACTORS ---
  _getEntity(entityId) {
    return this.hass?.states[entityId];
  }

  _getState(entityId, defaultVal = "") {
    const ent = this._getEntity(entityId);
    return ent ? ent.state : defaultVal;
  }

  _getSlotData(slot) {
    if (!this._engineData?.slots) return null;
    return (
      this._engineData.slots[slot] ||
      this._engineData.slots[String(slot)] ||
      null
    );
  }

  // --- TIMESTAMP & STATE NORMALIZERS ---
  _parseTimestamp(val) {
    if (!val) return 0;
    if (typeof val === "number") {
      // If UNIX timestamp is in seconds (< 1e11), convert to milliseconds
      return val < 1e11 ? val * 1000 : val;
    }
    if (typeof val === "string") {
      if (!isNaN(Number(val)) && !val.includes("-") && !val.includes("T")) {
        const num = Number(val);
        return num < 1e11 ? num * 1000 : num;
      }
      const parsed = new Date(val).getTime();
      return isNaN(parsed) ? 0 : parsed;
    }
    return 0;
  }

  _extractState(item) {
    if (!item) return "locked";
    if (typeof item === "string") return item.toLowerCase();
    const raw = item.state !== undefined ? item.state : item.s;
    return (raw || "locked").toString().toLowerCase();
  }

  _extractTimestamp(item) {
    if (!item) return 0;
    const raw =
      item.last_changed !== undefined
        ? item.last_changed
        : item.lc !== undefined
        ? item.lc
        : item.last_updated !== undefined
        ? item.last_updated
        : item.lu !== undefined
        ? item.lu
        : item.when;
    return this._parseTimestamp(raw);
  }

  _getMondayOfWeek(date = new Date(), offsetWeeks = 0) {
    const d = new Date(date);
    const day = d.getDay();
    const diff = d.getDate() + (day === 0 ? -6 : 1 - day) + (offsetWeeks * 7);
    const monday = new Date(d.getFullYear(), d.getMonth(), diff);
    const year = monday.getFullYear();
    const month = String(monday.getMonth() + 1).padStart(2, "0");
    const dt = String(monday.getDate()).padStart(2, "0");
    return `${year}-${month}-${dt}`;
  }

  _isBiweeklyActiveThisWeek(anchorDateStr) {
    if (!anchorDateStr) return true;
    try {
      const anchorMondayStr = this._getMondayOfWeek(new Date(anchorDateStr + "T12:00:00"));
      const currentMondayStr = this._getMondayOfWeek(new Date());
      const anchorTime = new Date(anchorMondayStr + "T12:00:00").getTime();
      const currentTime = new Date(currentMondayStr + "T12:00:00").getTime();
      const diffWeeks = Math.round((currentTime - anchorTime) / (7 * 86400 * 1000));
      return Math.abs(diffWeeks) % 2 === 0;
    } catch (e) {
      return true;
    }
  }

  // --- ROLE-BASED ACCESS CONTROL ---
  _canManagePins() {
    if (!this.hass) return false;
    const adminUsers = this.config?.admin_users;

    if (Array.isArray(adminUsers) && adminUsers.length > 0) {
      const currentUserId = this.hass.user?.id;
      const currentUserName = this.hass.user?.name;
      return (
        (currentUserId && adminUsers.includes(currentUserId)) ||
        (currentUserName && adminUsers.includes(currentUserName))
      );
    }

    if (this.config?.require_admin) {
      return this.hass.user?.is_admin === true;
    }

    return true;
  }

  // --- TIME & DURATION HELPERS ---
  _formatRelativeTime(isoString) {
    if (!isoString) return "";
    try {
      const now = new Date();
      const past = new Date(isoString);
      const diffSec = Math.floor((now.getTime() - past.getTime()) / 1000);

      if (isNaN(diffSec) || diffSec < 0) return "";
      if (diffSec < 60) return "just now";
      const diffMin = Math.floor(diffSec / 60);
      if (diffMin < 60) return `${diffMin}m ago`;
      const diffHours = Math.floor(diffMin / 60);
      if (diffHours < 24) return `${diffHours}h ago`;
      const diffDays = Math.floor(diffHours / 24);
      return `${diffDays}d ago`;
    } catch {
      return "";
    }
  }

  _formatDuration(ms) {
    if (ms <= 0) return "0m";
    const totalSec = Math.floor(ms / 1000);
    const totalMin = Math.floor(totalSec / 60);
    if (totalMin < 1) return "< 1m";
    if (totalMin < 60) return `${totalMin}m`;
    const hours = Math.floor(totalMin / 60);
    const remainingMin = totalMin % 60;
    if (remainingMin === 0) return `${hours}h`;
    return `${hours}h ${remainingMin}m`;
  }

  _formatRemainingShort(ms) {
    if (ms <= 0) return "Expired";
    const totalMinutes = Math.floor(ms / (60 * 1000));
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    const days = Math.floor(hours / 24);

    if (days > 0) {
      const remHours = hours % 24;
      return `${days}d ${remHours}h left`;
    }
    if (hours > 0) {
      return `${hours}h ${mins}m left`;
    }
    if (mins > 0) {
      return `${mins}m left`;
    }
    const secs = Math.floor(ms / 1000);
    return `${secs}s left`;
  }

  _formatRemainingFull(ms) {
    if (ms <= 0) return "Expired (clearing...)";
    const totalMinutes = Math.floor(ms / (60 * 1000));
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    const days = Math.floor(hours / 24);

    if (days > 0) {
      const remHours = hours % 24;
      return `${days} day${days > 1 ? "s" : ""} ${remHours} hr${remHours > 1 ? "s" : ""} remaining`;
    }
    if (hours > 0) {
      return `${hours} hr${hours > 1 ? "s" : ""} ${mins} min${mins > 1 ? "s" : ""} remaining`;
    }
    if (mins > 0) {
      return `${mins} minute${mins > 1 ? "s" : ""} remaining`;
    }
    const secs = Math.floor(ms / 1000);
    return `${secs} second${secs > 1 ? "s" : ""} remaining`;
  }

  // --- DOOR LOCK CONTROLS ---
  _getNormalizedLocks() {
    const raw = this.config?.locks;
    if (!raw || !Array.isArray(raw)) return [];
    return raw.map((item) => {
      if (typeof item === "string") {
        return { entity: item };
      }
      return item;
    });
  }

  _toggleLock(lockEntity, currentState) {
    if (!this.hass || !lockEntity) return;
    if (currentState === "locked") {
      this._callService("lock", "unlock", { entity_id: lockEntity });
    } else {
      this._callService("lock", "lock", { entity_id: lockEntity });
    }
  }

  _lockAllDoors(locks) {
    if (!this.hass || !locks || locks.length === 0) return;
    const unlockedEntities = locks
      .filter((l) => {
        const state = this._getState(l.entity);
        return state !== "locked";
      })
      .map((l) => l.entity);

    if (unlockedEntities.length > 0) {
      this._callService("lock", "lock", { entity_id: unlockedEntities });
    }
  }

  // --- ENGINE ACCESS EVENT HELPERS ---
  _findAccessEventEntityId() {
    if (!this.hass?.states) return null;
    if (this.hass.states["event.passable_smart_lock_engine_lock_access_event"]) {
      return "event.passable_smart_lock_engine_lock_access_event";
    }
    const eventMatch = Object.keys(this.hass.states).find((eid) => {
      if (!eid.startsWith("event.")) return false;
      const attrs = this.hass.states[eid]?.attributes;
      return (
        eid.includes("lock_access_event") ||
        (Array.isArray(attrs?.event_types) &&
          attrs.event_types.includes("keypad") &&
          attrs.event_types.includes("biometric"))
      );
    });
    if (eventMatch) return eventMatch;
    if (this.hass.states["sensor.passable_smart_lock_engine_last_entry_action"]) {
      return "sensor.passable_smart_lock_engine_last_entry_action";
    }
    return null;
  }

  _normalizeAccessRecord(raw, fallbackTime = null) {
    if (!raw || typeof raw !== "object") return null;
    const actor = String(raw.actor ?? "").trim();
    const door = String(raw.door ?? "").trim();
    if (!actor || actor === "None" || !door || door === "None") return null;

    const rawTime = raw.timestamp || fallbackTime;
    const timeMs = this._parseTimestamp(rawTime);
    if (!timeMs) return null;

    const rawMethod = String(
      raw.method ||
        (raw.event_type === "biometric" ? "Fingerprint" : "Keypad")
    ).trim();
    const rawSlot =
      raw.slot !== undefined && raw.slot !== null && String(raw.slot) !== "None"
        ? String(raw.slot).trim()
        : "";
    const lockEntityId =
      raw.lock_entity_id && String(raw.lock_entity_id) !== "None"
        ? String(raw.lock_entity_id).trim()
        : null;

    return {
      lockEntityId,
      door,
      doorKey: door.toLowerCase(),
      actor,
      method: rawMethod || "Keypad",
      slot: rawSlot,
      timeMs,
      isFamily: Boolean(raw.is_family),
      isGuest: Boolean(raw.is_guest),
    };
  }

  _parseRecorderAccessHistory(historyMap, entityId) {
    if (!historyMap || !entityId || !Array.isArray(historyMap[entityId])) {
      return [];
    }
    const parsed = [];
    for (const item of historyMap[entityId]) {
      const rawState = item.state !== undefined ? item.state : item.s;
      if (
        !rawState ||
        rawState === "Idle" ||
        rawState === "unknown" ||
        rawState === "unavailable"
      ) {
        continue;
      }
      const attrs = item.attributes || item.a || {};
      const rec = this._normalizeAccessRecord(attrs, rawState);
      if (rec) {
        parsed.push(rec);
      }
    }
    return parsed;
  }

  _buildMergedAccessEvents() {
    const combined = [];
    const engineHistory = this._engineData?.activity_history;
    if (Array.isArray(engineHistory)) {
      for (const item of engineHistory) {
        const rec = this._normalizeAccessRecord(item);
        if (rec) combined.push(rec);
      }
    }
    if (this._engineData?.last_activity) {
      const rec = this._normalizeAccessRecord(this._engineData.last_activity);
      if (rec) combined.push(rec);
    }
    if (Array.isArray(this._recorderAccessEvents)) {
      for (const rec of this._recorderAccessEvents) {
        if (rec) combined.push(rec);
      }
    }

    // Deduplicate across engine storage and recorder replays (e.g. HA restarts)
    const byKey = new Map();
    for (const rec of combined) {
      const bucket = Math.round(rec.timeMs / 2000);
      const key = `${rec.doorKey}_${bucket}_${rec.slot}_${rec.method.toLowerCase()}`;
      const existing = byKey.get(key);
      if (!existing || (!existing.lockEntityId && rec.lockEntityId)) {
        byKey.set(key, rec);
      }
    }
    return Array.from(byKey.values()).sort((a, b) => b.timeMs - a.timeMs);
  }

  _getDoorMatchKeys(entityId, doorName = "") {
    const keys = new Set();
    if (doorName) keys.add(doorName.toLowerCase().trim());
    const lockObj = this._getEntity(entityId);
    const friendly = lockObj?.attributes?.friendly_name;
    if (friendly) keys.add(String(friendly).toLowerCase().trim());
    if (entityId) {
      keys.add(entityId.toLowerCase().trim());
      keys.add(entityId.replace(/^lock\./i, "").replace(/_/g, " ").toLowerCase().trim());
    }
    return keys;
  }

  _matchAccessEvent(entityId, doorName, timeMs, maxDeltaMs = 10000) {
    if (!timeMs || !Array.isArray(this._accessEvents) || this._accessEvents.length === 0) {
      return null;
    }
    const doorKeys = this._getDoorMatchKeys(entityId, doorName);
    let best = null;
    let bestDelta = maxDeltaMs + 1;

    for (const ae of this._accessEvents) {
      const doorMatches = ae.lockEntityId
        ? ae.lockEntityId === entityId
        : doorKeys.has(ae.doorKey);
      if (!doorMatches) continue;

      const delta = Math.abs(ae.timeMs - timeMs);
      if (delta <= maxDeltaMs && delta < bestDelta) {
        best = ae;
        bestDelta = delta;
      }
    }
    return best;
  }

  _formatAccessEventActor(ae) {
    if (!ae) return null;
    const isBiometric =
      ae.method.toLowerCase().includes("fingerprint") ||
      ae.method.toLowerCase().includes("biometric");
    const slotNum =
      ae.slot && !isNaN(parseInt(ae.slot, 10)) ? parseInt(ae.slot, 10) : null;

    let displayName = (ae.actor || "").trim();
    if (!isBiometric && slotNum !== null) {
      const isGenericSlot =
        !displayName ||
        displayName.toLowerCase() === `slot ${slotNum}` ||
        displayName.toLowerCase() === `slot #${slotNum}`;
      if (isGenericSlot) {
        const liveSlotName = (this._getSlotData(slotNum)?.name || "").trim();
        if (liveSlotName && liveSlotName.toLowerCase() !== `slot ${slotNum}`) {
          displayName = liveSlotName;
        }
      }
    }

    if (isBiometric) {
      const actor =
        slotNum !== null
          ? `${displayName || `Biometric #${slotNum}`} · Fingerprint #${slotNum}`
          : `${displayName || "Biometric"} · Fingerprint`;
      return {
        actor,
        sourceIcon: "biometric",
        slot: slotNum,
        method: "Fingerprint",
        actorName: displayName || null,
      };
    }

    const isGeneric =
      !displayName ||
      (slotNum !== null &&
        (displayName.toLowerCase() === `slot ${slotNum}` ||
          displayName.toLowerCase() === `slot #${slotNum}`));
    const actor =
      slotNum !== null
        ? isGeneric
          ? `Keypad PIN · Slot #${slotNum}`
          : `${displayName} · Slot #${slotNum}`
        : displayName || "Keypad PIN";

    return {
      actor,
      sourceIcon: "pin",
      slot: slotNum,
      method: "Keypad",
      actorName: isGeneric ? null : displayName,
    };
  }

  _renderActorIcon(sourceIcon, size = 14) {
    const iconName =
      sourceIcon === "pin"
        ? "mdi:key-outline"
        : sourceIcon === "biometric"
        ? "mdi:fingerprint"
        : sourceIcon === "user"
        ? "mdi:account-outline"
        : sourceIcon === "automation"
        ? "mdi:clock-outline"
        : "mdi:door";
    return _haIcon(iconName, size);
  }

  _getSelectedDoorName(locks) {
    const filter = this._selectedTimelineFilter || "all";
    if (filter === "all") return null;
    const matched = locks.find((l) => l.entity === filter);
    return (
      matched?.name ||
      this._getEntity(filter)?.attributes?.friendly_name ||
      filter.replace("lock.", "").replace(/_/g, " ")
    );
  }

  _getFilteredEvents() {
    const allEvents = this._logbookEvents || [];
    const filter = this._selectedTimelineFilter || "all";
    const filtered =
      filter === "all"
        ? allEvents
        : allEvents.filter((ev) => ev.entity_id === filter);
    const maxEvents = this.config?.max_events || 10;
    return filtered.slice(0, maxEvents);
  }

  // --- WEBSOCKET ACTIVITY & LOGBOOK FETCHING ---
  async _fetchActivityData() {
    if (!this.hass || this._isFetchingActivity) return;
    const locks = this._getNormalizedLocks();
    const lockEntities = locks.map((l) => l.entity).filter(Boolean);
    if (lockEntities.length === 0) return;

    this._isFetchingActivity = true;
    this._lastFetchTime = Date.now();
    const hours = this.config?.timeline_hours || 24;
    const startTime = new Date(Date.now() - hours * 3600 * 1000).toISOString();
    const accessEntityId = this._findAccessEventEntityId();

    try {
      // 1. Fetch State History for Continuous Timeline Bar
      const historyPromise = this.hass.callWS({
        type: "history/history_during_period",
        start_time: startTime,
        entity_ids: lockEntities,
        minimal_response: true,
        significant_changes_only: true,
      });

      // 2. Fetch Logbook Events for Detailed Feed
      const logbookPromise = this.hass.callWS({
        type: "logbook/get_events",
        start_time: startTime,
        entity_ids: lockEntities,
      });

      // 3. Fetch Engine Access Event History (Keypad PIN Slots & Biometric Unlocks)
      const accessHistoryPromise = accessEntityId
        ? this.hass.callWS({
            type: "history/history_during_period",
            start_time: startTime,
            entity_ids: [accessEntityId],
            minimal_response: false,
            no_attributes: false,
            significant_changes_only: true,
          })
        : Promise.resolve(null);

      const [historyData, logbookData, accessHistoryData] = await Promise.all([
        historyPromise.catch(() => null),
        logbookPromise.catch(() => null),
        accessHistoryPromise.catch(() => null),
      ]);

      if (historyData) {
        this._historyData = historyData;
      }
      if (accessHistoryData && accessEntityId) {
        this._recorderAccessEvents = this._parseRecorderAccessHistory(
          accessHistoryData,
          accessEntityId
        );
      }
      this._accessEvents = this._buildMergedAccessEvents();

      if (logbookData) {
        this._rawLogbookEvents = logbookData;
        this._logbookEvents = this._processLogbookEvents(logbookData, locks);
      }
    } catch (err) {
      console.warn("PassableLockManager: Activity fetch error", err);
    } finally {
      this._isFetchingActivity = false;
      this.requestUpdate();
    }
  }

  _processLogbookEvents(rawEvents, locks) {
    if (!rawEvents || !Array.isArray(rawEvents)) return [];

    const doorNameMap = {};
    locks.forEach((l) => {
      const lockObj = this._getEntity(l.entity);
      doorNameMap[l.entity] =
        l.name ||
        lockObj?.attributes?.friendly_name ||
        l.entity.replace("lock.", "").replace(/_/g, " ");
    });

    const processed = rawEvents.map((ev) => {
      const entityId = ev.entity_id;
      const doorName = doorNameMap[entityId] || ev.name || entityId;
      const rawState = (ev.state || "").toLowerCase();
      const rawMsg = (ev.message || "").toLowerCase();

      const isLocked =
        rawState === "locked" ||
        (rawMsg.includes("locked") && !rawMsg.includes("unlocked"));
      const isJammed =
        rawState === "jammed" || rawMsg.includes("jammed");
      const isUnavailable =
        rawState === "unavailable" || rawState === "unknown";
      const isUnlocked = !isLocked && !isJammed && !isUnavailable;

      const rawWhen = ev.when;
      const timeMs = this._parseTimestamp(rawWhen);
      const when = new Date(timeMs);

      // Identity Resolution
      let actor = "";
      let sourceIcon = "manual";
      let slot = null;
      let method = null;

      // 0. Correlate with Passable Smart Lock Engine Access Events (Keypad PIN / Fingerprint)
      if (isUnlocked) {
        const matchedAccess = this._matchAccessEvent(entityId, doorName, timeMs, 10000);
        if (matchedAccess) {
          const formatted = this._formatAccessEventActor(matchedAccess);
          if (formatted) {
            actor = formatted.actor;
            sourceIcon = formatted.sourceIcon;
            slot = formatted.slot;
            method = formatted.method;
          }
        }
      }

      // 1. PIN Slot Match from logbook message
      if (!actor) {
        const slotMatch =
          rawMsg.match(/slot\s*(\d+)/i) ||
          rawMsg.match(/code\s*slot\s*(\d+)/i) ||
          rawMsg.match(/pin\s*(\d+)/i) ||
          rawMsg.match(/user\s*code\s*(\d+)/i);

        if (slotMatch && slotMatch[1]) {
          const slotNum = parseInt(slotMatch[1], 10);
          const slotData = this._getSlotData(slotNum);
          const slotName = slotData?.name;
          if (slotName && slotName.toLowerCase() !== `slot ${slotNum}`) {
            actor = `${slotName} · Slot #${slotNum}`;
          } else {
            actor = `Keypad PIN · Slot #${slotNum}`;
          }
          sourceIcon = "pin";
          slot = slotNum;
          method = "Keypad";
        }
      }

      // 2. Context Name
      if (!actor && ev.context_name) {
        actor = ev.context_name;
        sourceIcon = "user";
      }

      // 3. Context User ID
      if (!actor && ev.context_user_id) {
        if (this._users && this._users.length > 0) {
          const matchedUser = this._users.find(
            (u) => u.value === ev.context_user_id
          );
          if (matchedUser) {
            actor = matchedUser.label;
            sourceIcon = "user";
          }
        }
        if (!actor && this.hass?.user?.id === ev.context_user_id) {
          actor = this.hass.user.name || "App User";
          sourceIcon = "user";
        }
      }

      // 4. Context Entity ID (Automation/Script)
      if (!actor && ev.context_entity_id) {
        const trigEnt = this._getEntity(ev.context_entity_id);
        actor =
          trigEnt?.attributes?.friendly_name ||
          ev.context_entity_id.split(".").pop().replace(/_/g, " ");
        sourceIcon = "automation";
      }

      // 5. General Fallbacks
      if (!actor) {
        if (
          rawMsg.includes("keypad") ||
          rawMsg.includes("code") ||
          rawMsg.includes("pin")
        ) {
          actor = "Keypad PIN";
          sourceIcon = "pin";
        } else if (rawMsg.includes("auto") || rawMsg.includes("schedule")) {
          actor = "Automation";
          sourceIcon = "automation";
        } else if (isUnavailable) {
          actor = "Connection Event";
          sourceIcon = "automation";
        } else {
          actor = "Manual / Physical Key";
          sourceIcon = "manual";
        }
      }

      return {
        id: (ev.when || Math.random()) + "_" + entityId,
        entity_id: entityId,
        doorName,
        isLocked,
        isUnlocked,
        isJammed,
        actionLabel: isJammed
          ? "Jammed"
          : isLocked
          ? "Locked"
          : isUnavailable
          ? rawState.charAt(0).toUpperCase() + rawState.slice(1)
          : "Unlocked",
        actor,
        sourceIcon,
        slot,
        method,
        when,
        timeStr: when.toLocaleTimeString([], {
          hour: "numeric",
          minute: "2-digit",
        }),
        relativeTime: this._formatRelativeTime(when.toISOString()),
      };
    });

    processed.sort((a, b) => b.when.getTime() - a.when.getTime());
    return processed;
  }

  _findSegmentEventInfo(targetEntities, state, startTimeMs) {
    if (!startTimeMs || !Array.isArray(targetEntities) || targetEntities.length === 0) {
      return null;
    }
    const maxDeltaMs = 15000;
    let bestEv = null;
    let bestDelta = maxDeltaMs + 1;

    for (const ev of this._logbookEvents || []) {
      if (!targetEntities.includes(ev.entity_id)) continue;
      const stateMatches =
        (state === "unlocked" && ev.isUnlocked) ||
        (state === "locked" && ev.isLocked) ||
        (state === "jammed" && ev.isJammed);
      if (!stateMatches) continue;

      const delta = Math.abs(ev.when.getTime() - startTimeMs);
      if (delta <= maxDeltaMs && delta < bestDelta) {
        bestEv = ev;
        bestDelta = delta;
      }
    }

    if (bestEv) {
      return {
        actor: bestEv.actor,
        sourceIcon: bestEv.sourceIcon,
        doorName: bestEv.doorName,
      };
    }

    // Fallback directly to engine access events for unlocked segments
    if (state === "unlocked") {
      const locks = this._getNormalizedLocks();
      let bestAccess = null;
      let bestDoorName = "";
      let bestAccessDelta = maxDeltaMs + 1;

      for (const eid of targetEntities) {
        const lockDef = locks.find((l) => l.entity === eid);
        const doorName =
          lockDef?.name ||
          this._getEntity(eid)?.attributes?.friendly_name ||
          eid.replace("lock.", "").replace(/_/g, " ");
        const ae = this._matchAccessEvent(eid, doorName, startTimeMs, maxDeltaMs);
        if (ae) {
          const delta = Math.abs(ae.timeMs - startTimeMs);
          if (delta < bestAccessDelta) {
            bestAccess = ae;
            bestDoorName = doorName;
            bestAccessDelta = delta;
          }
        }
      }

      if (bestAccess) {
        const formatted = this._formatAccessEventActor(bestAccess);
        if (formatted) {
          return {
            actor: formatted.actor,
            sourceIcon: formatted.sourceIcon,
            doorName: bestDoorName,
          };
        }
      }
    }

    return null;
  }

  // --- TIMELINE SEGMENTS COMPUTATION ---
  _calculateTimelineSegments() {
    const hours = this.config?.timeline_hours || 24;
    const windowMs = hours * 3600 * 1000;
    const now = Date.now();
    const windowStart = now - windowMs;
    const windowEnd = now;

    const locks = this._getNormalizedLocks();
    const filter = this._selectedTimelineFilter || "all";

    let targetEntities = [];
    if (filter === "all") {
      targetEntities = locks.map((l) => l.entity);
    } else {
      targetEntities = [filter];
    }

    if (targetEntities.length === 0 || !this._historyData) {
      return [];
    }

    if (targetEntities.length === 1) {
      const entityId = targetEntities[0];
      const rawStates = this._historyData[entityId] || [];
      return this._buildSegmentsForEntity(
        entityId,
        rawStates,
        windowStart,
        windowEnd,
        windowMs
      );
    }

    return this._buildCombinedSegments(
      targetEntities,
      windowStart,
      windowEnd,
      windowMs
    );
  }

  _buildSegmentsForEntity(
    entityId,
    rawStates,
    windowStart,
    windowEnd,
    windowMs
  ) {
    if (!rawStates || rawStates.length === 0) {
      const current = this._getState(entityId, "locked");
      return [
        {
          state: current,
          start: windowStart,
          end: windowEnd,
          pctStart: 0,
          pctWidth: 100,
          durationStr: `${Math.round(windowMs / 3600000)}h`,
          timeRangeStr: `${new Date(windowStart).toLocaleTimeString([], {
            hour: "numeric",
            minute: "2-digit",
          })} – Now`,
          entityId,
        },
      ];
    }

    const sorted = [...rawStates].sort(
      (a, b) => this._extractTimestamp(a) - this._extractTimestamp(b)
    );

    let currentState = this._extractState(sorted[0]);
    const futureChanges = [];

    for (let i = 0; i < sorted.length; i++) {
      const t = this._extractTimestamp(sorted[i]);
      const st = this._extractState(sorted[i]);
      if (t <= windowStart) {
        currentState = st;
      } else if (t <= windowEnd) {
        futureChanges.push({ time: t, state: st });
      }
    }

    const rawSegments = [];
    let currStart = windowStart;

    for (let i = 0; i < futureChanges.length; i++) {
      const change = futureChanges[i];
      if (change.time > currStart) {
        rawSegments.push({
          state: currentState,
          start: currStart,
          end: change.time,
        });
      }
      currStart = change.time;
      currentState = change.state;
    }

    if (currStart < windowEnd) {
      rawSegments.push({
        state: currentState,
        start: currStart,
        end: windowEnd,
      });
    }

    // Merge contiguous segments with identical state
    const merged = [];
    rawSegments.forEach((seg) => {
      const last = merged[merged.length - 1];
      if (last && last.state === seg.state) {
        last.end = seg.end;
      } else {
        merged.push({ ...seg });
      }
    });

    return merged.map((seg) => {
      const durMs = seg.end - seg.start;
      const evInfo = this._findSegmentEventInfo([entityId], seg.state, seg.start);
      return {
        state: seg.state,
        start: seg.start,
        end: seg.end,
        pctStart: ((seg.start - windowStart) / windowMs) * 100,
        pctWidth: (durMs / windowMs) * 100,
        durationStr: this._formatDuration(durMs),
        timeRangeStr: `${new Date(seg.start).toLocaleTimeString([], {
          hour: "numeric",
          minute: "2-digit",
        })} – ${
          seg.end === windowEnd
            ? "Now"
            : new Date(seg.end).toLocaleTimeString([], {
                hour: "numeric",
                minute: "2-digit",
              })
        }`,
        entityId,
        actor: evInfo?.actor || null,
        sourceIcon: evInfo?.sourceIcon || null,
        doorName: evInfo?.doorName || null,
      };
    });
  }

  _buildCombinedSegments(targetEntities, windowStart, windowEnd, windowMs) {
    const timePoints = new Set([windowStart, windowEnd]);
    targetEntities.forEach((eid) => {
      const list = this._historyData[eid] || [];
      list.forEach((item) => {
        const t = this._extractTimestamp(item);
        if (t >= windowStart && t <= windowEnd) {
          timePoints.add(t);
        }
      });
    });

    const sortedTimes = Array.from(timePoints).sort((a, b) => a - b);
    const rawSegments = [];

    for (let i = 0; i < sortedTimes.length - 1; i++) {
      const tStart = sortedTimes[i];
      const tEnd = sortedTimes[i + 1];
      const midpoint = tStart + (tEnd - tStart) / 2;

      let compositeState = "locked";
      let anyUnlocked = false;
      let anyJammed = false;

      targetEntities.forEach((eid) => {
        const rawStates = this._historyData[eid] || [];
        let stateAtMid = this._getState(eid, "locked");

        if (rawStates.length > 0) {
          const sorted = [...rawStates].sort(
            (a, b) => this._extractTimestamp(a) - this._extractTimestamp(b)
          );
          stateAtMid = this._extractState(sorted[0]);
          for (let k = 0; k < sorted.length; k++) {
            const changeTime = this._extractTimestamp(sorted[k]);
            if (changeTime <= midpoint) {
              stateAtMid = this._extractState(sorted[k]);
            } else {
              break;
            }
          }
        }

        if (stateAtMid === "jammed") anyJammed = true;
        else if (stateAtMid === "unlocked") anyUnlocked = true;
      });

      if (anyJammed) compositeState = "jammed";
      else if (anyUnlocked) compositeState = "unlocked";
      else compositeState = "locked";

      const durMs = tEnd - tStart;
      if (durMs <= 0) continue;

      rawSegments.push({
        state: compositeState,
        start: tStart,
        end: tEnd,
      });
    }

    const merged = [];
    rawSegments.forEach((seg) => {
      const last = merged[merged.length - 1];
      if (last && last.state === seg.state) {
        last.end = seg.end;
      } else {
        merged.push({ ...seg });
      }
    });

    return merged.map((seg) => {
      const durMs = seg.end - seg.start;
      const evInfo = this._findSegmentEventInfo(targetEntities, seg.state, seg.start);
      return {
        state: seg.state,
        start: seg.start,
        end: seg.end,
        pctStart: ((seg.start - windowStart) / windowMs) * 100,
        pctWidth: (durMs / windowMs) * 100,
        durationStr: this._formatDuration(durMs),
        timeRangeStr: `${new Date(seg.start).toLocaleTimeString([], {
          hour: "numeric",
          minute: "2-digit",
        })} – ${
          seg.end === windowEnd
            ? "Now"
            : new Date(seg.end).toLocaleTimeString([], {
                hour: "numeric",
                minute: "2-digit",
              })
        }`,
        entityId: "all",
        actor: evInfo?.actor || null,
        sourceIcon: evInfo?.sourceIcon || null,
        doorName: evInfo?.doorName || null,
      };
    });
  }

  _getTimeAxisTicks(hours) {
    if (hours <= 12) {
      return ["12h ago", "9h ago", "6h ago", "3h ago", "Now"];
    }
    if (hours <= 24) {
      return ["24h ago", "18h ago", "12h ago", "6h ago", "Now"];
    }
    if (hours <= 48) {
      return ["48h ago", "36h ago", "24h ago", "12h ago", "Now"];
    }
    return [
      `${hours}h ago`,
      `${Math.round(hours * 0.75)}h`,
      `${Math.round(hours * 0.5)}h`,
      `${Math.round(hours * 0.25)}h`,
      "Now",
    ];
  }

  // --- MODAL SCROLL LOCK & MOBILE SWIPE HANDLERS ---
  _lockBackgroundScroll() {
    if (this._scrollLockedElements) return;
    const locked = [];
    let el = this;
    while (el) {
      if (el instanceof HTMLElement && el !== document.documentElement) {
        const oy = window.getComputedStyle(el).overflowY;
        if ((oy === "auto" || oy === "scroll" || oy === "overlay") && el.scrollHeight > el.clientHeight) {
          locked.push({ el, prevOverflowY: el.style.overflowY });
          el.style.overflowY = "hidden";
        }
      }
      if (el.parentElement) el = el.parentElement;
      else if (el.getRootNode && el.getRootNode() instanceof ShadowRoot) el = el.getRootNode().host;
      else break;
    }
    const docEl = document.documentElement;
    if (docEl) {
      locked.push({ el: docEl, prevOverflowY: docEl.style.overflowY });
      docEl.style.overflowY = "hidden";
    }
    this._scrollLockedElements = locked;
  }

  _unlockBackgroundScroll() {
    if (!this._scrollLockedElements) return;
    for (const item of this._scrollLockedElements) item.el.style.overflowY = item.prevOverflowY;
    this._scrollLockedElements = null;
  }

  _handlePopupTouchStart(ev) {
    if (!ev.touches || ev.touches.length !== 1) return;
    const scrollArea = ev.currentTarget.querySelector(".modal-scroll-area");
    this._touchInScroll = Boolean(scrollArea && scrollArea.contains(ev.target) && scrollArea.scrollTop > 2);
    if (this._touchInScroll) return;
    this._touchStartY = ev.touches[0].clientY;
    this._touchStartX = ev.touches[0].clientX;
    this._touchCurrentY = this._touchStartY;
    this._touchTarget = ev.currentTarget;
    this._touchDragging = false;
    this._touchLockedHorizontal = false;
  }

  _handlePopupTouchMove(ev) {
    if (this._touchInScroll || this._touchStartY === undefined || this._touchLockedHorizontal) return;
    const curY = ev.touches[0].clientY;
    const curX = ev.touches[0].clientX;
    const dy = curY - this._touchStartY;
    const dx = curX - this._touchStartX;
    if (!this._touchDragging) {
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
        this._touchLockedHorizontal = true;
        return;
      }
      if (dy > 10) {
        this._touchDragging = true;
        this._touchTarget.style.animation = "none";
        this._touchTarget.style.transition = "none";
      } else {
        return;
      }
    }
    this._touchCurrentY = curY;
    const offset = Math.max(0, dy);
    this._touchTarget.style.transform = `translateY(${offset}px)`;
    const overlay = this.shadowRoot?.querySelector(".edit-overlay");
    if (overlay) {
      overlay.style.opacity = String(Math.max(0.25, 1 - offset / 380));
    }
  }

  _handlePopupTouchEnd() {
    if (!this._touchDragging || !this._touchTarget) {
      this._touchStartY = undefined;
      this._touchInScroll = false;
      return;
    }
    const dy = (this._touchCurrentY ?? this._touchStartY) - this._touchStartY;
    const target = this._touchTarget;
    const overlay = this.shadowRoot?.querySelector(".edit-overlay");
    this._touchStartY = undefined;
    this._touchDragging = false;
    this._touchInScroll = false;
    if (dy > 110) {
      this._closeEdit();
    } else {
      target.style.transition = "transform var(--m3-spatial-fast)";
      target.style.transform = "";
      if (overlay) overlay.style.opacity = "";
      clearTimeout(this._swipeResetTimer);
      this._swipeResetTimer = setTimeout(() => {
        if (target) {
          target.style.transition = "";
          target.style.animation = "";
        }
      }, 360);
    }
  }

  _handlePopupTouchCancel() {
    if (this._touchTarget) {
      this._touchTarget.style.transform = "";
      this._touchTarget.style.transition = "";
      this._touchTarget.style.animation = "";
    }
    const overlay = this.shadowRoot?.querySelector(".edit-overlay");
    if (overlay) overlay.style.opacity = "";
    this._touchStartY = undefined;
    this._touchDragging = false;
    this._touchInScroll = false;
  }

  _openDetailSheet(sheet) {
    this._editingSlot = null;
    this._detailSheet = sheet;
    this._lockBackgroundScroll();
  }

  _closeDetailSheet() {
    if (!this._detailSheet) return;
    const dlg = this.shadowRoot?.querySelector("dialog.detail-overlay");
    if (dlg?.open && typeof dlg.close === "function") {
      try {
        dlg.close();
      } catch {
        // ignore
      }
    }
    this._detailSheet = null;
    if (!this._editingSlot && !this._confirmDialog) {
      this._unlockBackgroundScroll();
    }
  }

  _openConfirmDialog({ title, message, confirmLabel = "Delete", danger = true, onConfirm }) {
    this._confirmDialog = { title, message, confirmLabel, danger, onConfirm };
    this._lockBackgroundScroll();
  }

  _closeConfirmDialog() {
    const dlg = this.shadowRoot?.querySelector("dialog.confirm-overlay");
    if (dlg?.open && typeof dlg.close === "function") {
      try {
        dlg.close();
      } catch {
        // ignore
      }
    }
    this._confirmDialog = null;
    if (!this._editingSlot && !this._detailSheet) {
      this._unlockBackgroundScroll();
    }
  }

  // --- EVENT HANDLERS FOR SLOTS ---
  _openEdit(slot) {
    if (!this._canManagePins()) return;
    clearTimeout(this._closeEditTimer);
    clearTimeout(this._swipeResetTimer);
    const detailDlg = this.shadowRoot?.querySelector("dialog.detail-overlay");
    if (detailDlg?.open && typeof detailDlg.close === "function") {
      try {
        detailDlg.close();
      } catch {
        // ignore
      }
    }
    const existingEditOverlay = this.shadowRoot?.querySelector("dialog.edit-overlay");
    if (existingEditOverlay) {
      existingEditOverlay.classList.remove("closing");
      existingEditOverlay.style.opacity = "";
      const existingContent = existingEditOverlay.querySelector(".popup-content");
      if (existingContent) {
        existingContent.classList.remove("closing");
        existingContent.style.transform = "";
        existingContent.style.transition = "";
        existingContent.style.animation = "";
      }
    }
    this._detailSheet = null;
    this._editingSlot = slot;
    this._saveError = null;
    this._lockBackgroundScroll();
    const slotData = this._getSlotData(slot) || {};
    let currentName = slotData.name || "";
    if (currentName.toLowerCase() === `slot ${slot}`.toLowerCase()) {
      currentName = "";
    }
    this._localName = currentName;
    this._localPin = slotData.pin || "";
    this._localEnabled =
      slotData.enabled !== undefined ? Boolean(slotData.enabled) : true;
    this._localGuest = Boolean(slotData.guest_mode);
    this._localDuration = slotData.duration || 1;
    this._localDurationUnit = slotData.duration_unit || "hours";
    this._localTimerAction = slotData.timer_action || "Clear Code";
    this._localSchedEnabled = Boolean(slotData.schedule_enabled);
    this._localSchedDays =
      Array.isArray(slotData.schedule_days) && slotData.schedule_days.length > 0
        ? [...slotData.schedule_days]
        : [...this._fullDaysList];
    this._localSchedStart = slotData.schedule_start || "00:00:00";
    this._localSchedEnd = slotData.schedule_end || "23:59:59";
    this._localSchedRecurrence = slotData.schedule_recurrence || "weekly";
    this._localSchedAnchorDate = slotData.schedule_anchor_date || null;
    this._localIsTimed = Boolean(slotData.timer_expires_at);
    this._localNotifyOnActive = Boolean(slotData.notify_on_active);
  }

  _closeEdit() {
    if (!this._editingSlot) return;
    const overlay = this.shadowRoot?.querySelector("dialog.edit-overlay");
    if (overlay?.classList.contains("closing")) return;
    const content = overlay?.querySelector(".popup-content");
    if (overlay && content) {
      overlay.classList.add("closing");
      content.classList.add("closing");
      clearTimeout(this._closeEditTimer);
      this._closeEditTimer = setTimeout(() => {
        if (overlay.open && typeof overlay.close === "function") {
          try {
            overlay.close();
          } catch {
            // ignore
          }
        }
        this._editingSlot = null;
        this._saveError = null;
        if (!this._confirmDialog && !this._detailSheet) this._unlockBackgroundScroll();
      }, 150);
    } else {
      if (overlay?.open && typeof overlay.close === "function") {
        try {
          overlay.close();
        } catch {
          // ignore
        }
      }
      this._editingSlot = null;
      this._saveError = null;
      if (!this._confirmDialog && !this._detailSheet) this._unlockBackgroundScroll();
    }
  }

  async _handleSave(isTimed = null) {
    const slot = this._editingSlot;
    if (!slot) return;
    this._saveError = null;

    if (isTimed !== null) {
      this._localIsTimed = Boolean(isTimed);
      if (this._localIsTimed) {
        this._localEnabled = true;
      }
    }

    if (this._localIsTimed && (!this._localPin || this._localPin.length < 4)) {
      this._saveError =
        "Please enter a valid PIN (at least 4 digits) before starting the timer.";
      this.requestUpdate();
      return;
    }

    try {
      await this.hass.connection.sendMessagePromise({
        type: "passable_smart_lock_engine/save_slot",
        slot: parseInt(slot, 10),
        pin: this._localPin || "",
        name: this._localName || "",
        enabled: Boolean(this._localEnabled),
        guest_mode: Boolean(this._localGuest),
        duration: parseFloat(this._localDuration) || 1,
        duration_unit: this._localDurationUnit || "hours",
        timer_action: this._localTimerAction || "Clear Code",
        schedule_enabled: Boolean(this._localSchedEnabled),
        schedule_days: this._localSchedDays || this._fullDaysList,
        schedule_start: this._localSchedStart || "00:00:00",
        schedule_end: this._localSchedEnd || "23:59:59",
        is_timed: isTimed !== null ? Boolean(isTimed) : null,
        notify_on_active: Boolean(this._localNotifyOnActive),
        schedule_recurrence: this._localSchedRecurrence || "weekly",
        schedule_anchor_date:
          this._localSchedRecurrence === "biweekly"
            ? (this._localSchedAnchorDate || this._getMondayOfWeek(new Date(), 0))
            : null,
      });

      if (!this._engineData) {
        this._engineData = { slots: {} };
      }
      if (!this._engineData.slots) {
        this._engineData.slots = {};
      }
      this._engineData.slots[slot] = {
        ...(this._engineData.slots[slot] || {}),
        slot: parseInt(slot, 10),
        name: this._localName || "",
        pin: this._localPin || "",
        enabled: Boolean(this._localEnabled),
        guest_mode: Boolean(this._localGuest),
        duration: parseFloat(this._localDuration) || 1,
        duration_unit: this._localDurationUnit || "hours",
        timer_action: this._localTimerAction || "Clear Code",
        schedule_enabled: Boolean(this._localSchedEnabled),
        schedule_days: this._localSchedDays || this._fullDaysList,
        schedule_start: this._localSchedStart || "00:00:00",
        schedule_end: this._localSchedEnd || "23:59:59",
        notify_on_active: Boolean(this._localNotifyOnActive),
        schedule_recurrence: this._localSchedRecurrence || "weekly",
        schedule_anchor_date:
          this._localSchedRecurrence === "biweekly"
            ? (this._localSchedAnchorDate || this._getMondayOfWeek(new Date(), 0))
            : null,
      };

      this._closeEdit();
      await this._fetchEngineData();
      this.requestUpdate();
    } catch (err) {
      console.error("Passable Lock Engine: Save slot error:", err);
      this._saveError =
        err?.message || "Failed to save slot. Check Home Assistant logs.";
      this.requestUpdate();
    }
  }

  _handleGenerate() {
    let pin = "";
    for (let i = 0; i < 6; i++) {
      pin += Math.floor(Math.random() * 10);
    }
    this._localPin = pin;
  }

  async _handleClear() {
    const slot = this._editingSlot;
    if (!slot) return;

    this._openConfirmDialog({
      title: `Delete Slot ${slot}?`,
      message: `Clear the PIN code and settings for code slot ${slot}?`,
      confirmLabel: "Delete",
      danger: true,
      onConfirm: async () => {
        this._saveError = null;
        try {
          await this.hass.connection.sendMessagePromise({
            type: "passable_smart_lock_engine/clear_slot",
            slot: parseInt(slot, 10),
          });
          if (this._engineData?.slots && this._engineData.slots[slot]) {
            this._engineData.slots[slot].name = "";
            this._engineData.slots[slot].pin = "";
            this._engineData.slots[slot].enabled = false;
            this._engineData.slots[slot].guest_mode = false;
            this._engineData.slots[slot].timer_expires_at = null;
          }
          this._closeEdit();
          await this._fetchEngineData();
          this.requestUpdate();
        } catch (err) {
          console.error("Passable Lock Engine: Clear slot error:", err);
          this._saveError = err?.message || "Failed to clear slot.";
          this.requestUpdate();
        }
      },
    });
  }

  async _handleSyncLocks() {
    try {
      await this.hass.connection.sendMessagePromise({
        type: "passable_smart_lock_engine/sync_locks",
      });
      await this._fetchEngineData();
      this.requestUpdate();
    } catch (err) {
      console.error("Passable Lock Engine: Sync error:", err);
    }
  }

  _toggleSection(section) {
    this._openSections = {
      ...this._openSections,
      [section]: !this._openSections[section],
    };
  }

  _toggleDay(day) {
    if (!this._localSchedEnabled) return;
    let selectedDays = Array.isArray(this._localSchedDays)
      ? [...this._localSchedDays]
      : [...this._fullDaysList];
    if (selectedDays.includes(day)) {
      selectedDays = selectedDays.filter((d) => d !== day);
    } else {
      selectedDays.push(day);
      selectedDays.sort(
        (a, b) => this._fullDaysList.indexOf(a) - this._fullDaysList.indexOf(b)
      );
    }
    this._localSchedDays = selectedDays;
    this.requestUpdate();
  }

  // --- MAIN RENDER ---
  render() {
    if (!this.hass) return html`<div class="loading">Loading...</div>`;

    return html`
      <ha-card class="container">
        ${this._renderMainView()}
      </ha-card>
      ${this._detailSheet && !this._editingSlot ? this._renderDetailSheet() : ""}
      ${this._editingSlot ? this._renderEdit() : ""}
      ${this._renderConfirmDialog()}
    `;
  }

  _renderMainView() {
    const locks = this._getNormalizedLocks();
    const canManage = this._canManagePins();

    const title = this.config?.title || "Entry Door Locks & Access";
    const subtitle = this.config?.subtitle || "Smart Lock Command Center";

    // Overall Lock Status Computation
    let anyUnlocked = false;
    let anyJammed = false;
    let totalLocks = locks.length;

    locks.forEach((lockDef) => {
      const lockObj = this._getEntity(lockDef.entity);
      const state = lockObj ? lockObj.state : "unknown";
      const jammedObj = lockDef.jammed ? this._getEntity(lockDef.jammed) : null;
      const isJammed =
        (jammedObj && jammedObj.state === "on") || state === "jammed";

      if (isJammed) anyJammed = true;
      if (state !== "locked") anyUnlocked = true;
    });

    const totalSlots =
      this._engineData?.slots_count ||
      this.config?.slots ||
      10;
    let activeSlots = 0;
    if (this._engineData?.slots) {
      activeSlots = Object.values(this._engineData.slots).filter(
        (s) => s && s.enabled
      ).length;
    }

    const showTimeline = this.config?.show_timeline !== false;

    return html`
      <div class="view fade-in">
        <!-- Main Card Header -->
        <div class="header">
          <div class="header-left">
            <h1 class="title">
              <ha-icon icon="mdi:lock-smart" style="margin-right: 8px; color: var(--primary-color);"></ha-icon>
              ${title}
            </h1>
            <p class="subtitle">${subtitle}</p>
          </div>

          <div class="header-right">
            ${totalLocks > 0
              ? html`
                  <div class="global-status">
                    ${anyJammed
                      ? html`<span class="status-pill jammed"
                          >${Icons.AlertTriangle} Lock Jammed</span
                        >`
                      : anyUnlocked
                      ? html`<span class="status-pill unlocked"
                          >${Icons.Unlock} Door Unlocked</span
                        >`
                      : html`<span class="status-pill locked"
                          >${Icons.Check} All Locked</span
                        >`}
                    ${anyUnlocked && this.config?.show_lock_all !== false
                      ? html`
                          <button
                            class="lock-all-btn"
                            @click=${() => this._lockAllDoors(locks)}
                            title="Lock all doors"
                          >
                            <ha-ripple></ha-ripple>
                            ${Icons.Lock} Lock All
                          </button>
                        `
                      : ""}
                  </div>
                `
              : canManage
              ? html`
                  <div style="text-align: right;">
                    <div class="stats-count">
                      ${activeSlots}<span class="divider">/</span>${totalSlots}
                    </div>
                    <div class="stats-label">Active</div>
                  </div>
                `
              : ""}
          </div>
        </div>

        <!-- 1. Live Door Controls Hero Section -->
        ${totalLocks > 0 ? this._renderDoorsSection(locks) : ""}

        <!-- 2. 24-Hour Timeline Bar & Collapsible Activity Feed -->
        ${showTimeline && totalLocks > 0 ? this._renderActivitySection(locks) : ""}

        <!-- 3. PIN Code & Access Management Section (Role Restricted) -->
        ${canManage ? this._renderSlotsSection(totalSlots, activeSlots) : ""}
      </div>
    `;
  }

  // --- DOORS HERO SECTION ---
  _renderDoorsSection(locks) {
    return html`
      <div class="doors-section">
        <div class="section-label">
          <span>Door Controls & Status</span>
        </div>
        <div class="doors-grid">
          ${locks.map((lockDef) => this._renderDoorCard(lockDef))}
        </div>
      </div>
    `;
  }

  _renderDoorCard(lockDef) {
    const lockEntity = lockDef.entity;
    const lockObj = this._getEntity(lockEntity);
    const state = lockObj ? lockObj.state : "unknown";
    const name =
      lockDef.name ||
      lockObj?.attributes?.friendly_name ||
      lockEntity.replace("lock.", "").replace(/_/g, " ");

    const isLocked = state === "locked";
    const isLocking = state === "locking";
    const isUnlocking = state === "unlocking";

    // Jammed Sensor Check
    const jammedObj = lockDef.jammed ? this._getEntity(lockDef.jammed) : null;
    const isJammed =
      (jammedObj && jammedObj.state === "on") || state === "jammed";

    // Battery Sensor Check
    const batteryObj = lockDef.battery
      ? this._getEntity(lockDef.battery)
      : null;
    const batteryState = batteryObj ? batteryObj.state : null;
    const batteryNum =
      batteryState !== null && !isNaN(Number(batteryState))
        ? Number(batteryState)
        : null;

    // Relative Time
    const relativeTime = lockObj?.last_changed
      ? this._formatRelativeTime(lockObj.last_changed)
      : "";

    return html`
      <div
        class="door-card ${isJammed
          ? "jammed"
          : isLocked
          ? "locked"
          : "unlocked"}"
      >
        ${isJammed
          ? html`
              <div class="jammed-alert-banner">
                ${Icons.AlertTriangle}
                <span>DEADBOLT JAMMED — CHECK DOOR</span>
              </div>
            `
          : ""}

        <div class="door-card-header">
          <div class="door-icon-wrapper ${isLocked ? "locked" : "unlocked"}">
            ${Icons.Door}
          </div>
          <div class="door-title-wrapper">
            <h3 class="door-name">${name}</h3>
            <span class="door-time">
              ${isLocking
                ? "Locking..."
                : isUnlocking
                ? "Unlocking..."
                : relativeTime
                ? `${isLocked ? "Locked" : "Unlocked"} ${relativeTime}`
                : isLocked
                ? "Locked"
                : "Unlocked"}
            </span>
          </div>

          ${batteryNum !== null
            ? html`
                <div
                  class="battery-pill ${batteryNum <= 20
                    ? "critical"
                    : batteryNum <= 50
                    ? "warning"
                    : "good"}"
                  title="Battery: ${batteryNum}%"
                >
                  ${Icons.Battery}
                  <span>${batteryNum}%</span>
                </div>
              `
            : ""}
        </div>

        <div class="door-action-row">
          <button
            class="door-toggle-btn ${isLocked ? "btn-locked" : "btn-unlocked"}"
            @click=${() => this._toggleLock(lockEntity, state)}
            ?disabled=${isLocking || isUnlocking}
          >
            <ha-ripple></ha-ripple>
            <div class="btn-icon">${isLocked ? Icons.Lock : Icons.Unlock}</div>
            <div class="btn-text">
              <span class="btn-action-label"
                >${isLocked ? "Locked" : "Unlocked"}</span
              >
              <span class="btn-sub-label"
                >${isLocked ? "Tap to unlock" : "Tap to lock"}</span
              >
            </div>
          </button>
        </div>
      </div>
    `;
  }

  // --- ACTIVITY & TIMELINE SECTION ---
  _renderActivitySection(locks) {
    const hours = this.config?.timeline_hours || 24;
    const filter = this._selectedTimelineFilter || "all";
    const selectedDoorName = this._getSelectedDoorName(locks);
    const segments = this._calculateTimelineSegments();
    const axisTicks = this._getTimeAxisTicks(hours);
    const eventList = this._getFilteredEvents();
    const isPopupMode = this.config?.detail_mode === "popup";
    const isExpanded = !isPopupMode && this._expandedRecentActivity;

    return html`
      <div class="activity-section">
        <div class="section-label-row">
          <div class="activity-title-group">
            <span class="activity-icon-header">${Icons.History}</span>
            <span class="section-label-text">
              ${hours}-Hour Activity Timeline
            </span>
          </div>

          <div class="timeline-header-actions">
            <button
              class="feed-refresh-btn ${this._isFetchingActivity
                ? "spinning"
                : ""}"
              @click=${() => this._fetchActivityData()}
              title="Refresh activity history"
            >
              <ha-ripple></ha-ripple>
              ${Icons.RefreshCw}
            </button>

            <div class="timeline-filter-pills">
              <button
                class="filter-pill ${filter === "all" ? "active" : ""}"
                @click=${() => {
                  this._selectedTimelineFilter = "all";
                  this._hoveredSegment = null;
                }}
              >
                <ha-ripple></ha-ripple>
                All Doors
              </button>
              ${locks.map((l) => {
                const name =
                  l.name ||
                  this._getEntity(l.entity)?.attributes?.friendly_name ||
                  l.entity.replace("lock.", "").replace(/_/g, " ");
                return html`
                  <button
                    class="filter-pill ${filter === l.entity ? "active" : ""}"
                    @click=${() => {
                      this._selectedTimelineFilter = l.entity;
                      this._hoveredSegment = null;
                    }}
                  >
                    <ha-ripple></ha-ripple>
                    ${name}
                  </button>
                `;
              })}
            </div>
          </div>
        </div>

        <!-- 24h Continuous Segmented Bar -->
        <div class="timeline-bar-wrapper">
          <div class="timeline-bar">
            ${segments.map(
              (seg) => html`
                <div
                  class="timeline-segment ${seg.state}"
                  style="width: ${seg.pctWidth}%;"
                  @mouseenter=${() => (this._hoveredSegment = seg)}
                  @mouseleave=${() => (this._hoveredSegment = null)}
                  @click=${() =>
                    (this._hoveredSegment =
                      this._hoveredSegment === seg ? null : seg)}
                ></div>
              `
            )}
          </div>

          <!-- Tooltip on hover / tap -->
          ${this._hoveredSegment
            ? html`
                <div class="timeline-tooltip fade-in">
                  <span
                    class="tooltip-dot ${this._hoveredSegment.state}"
                  ></span>
                  <span class="tooltip-state"
                    >${this._hoveredSegment.state.toUpperCase()}</span
                  >
                  <span class="tooltip-time"
                    >${this._hoveredSegment.timeRangeStr}</span
                  >
                  <span class="tooltip-duration"
                    >(${this._hoveredSegment.durationStr})</span
                  >
                  ${this._hoveredSegment.actor
                    ? html`
                        <span class="tooltip-sep">·</span>
                        <span
                          class="tooltip-actor ${this._hoveredSegment
                            .sourceIcon || ""}"
                        >
                          ${this._renderActorIcon(
                            this._hoveredSegment.sourceIcon,
                            13
                          )}
                          ${filter === "all" && this._hoveredSegment.doorName
                            ? html`<span class="tooltip-door"
                                >${this._hoveredSegment.doorName}:</span
                              >`
                            : ""}
                          <span>${this._hoveredSegment.actor}</span>
                        </span>
                      `
                    : ""}
                </div>
              `
            : ""}

          <!-- Time Axis Ticks -->
          <div class="timeline-axis">
            ${axisTicks.map(
              (tick) => html`<span class="axis-tick">${tick}</span>`
            )}
          </div>
        </div>

        <!-- Collapsible Recent Activity Expander Bar (Div with role=button) -->
        <div
          class="activity-expand-bar ${isExpanded ? "open" : ""}"
          role="button"
          tabindex="0"
          @click=${() => {
            if (isPopupMode) {
              this._openDetailSheet("activity");
            } else {
              this._expandedRecentActivity = !this._expandedRecentActivity;
            }
          }}
        >
          <ha-ripple></ha-ripple>
          <div class="expand-bar-left">
            <span class="expand-chevron"
              >${isExpanded ? Icons.ChevronUp : Icons.ChevronDown}</span
            >
            <span>
              ${isExpanded
                ? selectedDoorName
                  ? `Hide ${selectedDoorName} Activity Log`
                  : "Hide Recent Activity Log"
                : selectedDoorName
                ? `Show ${selectedDoorName} Activity Log (${eventList.length} ${
                    eventList.length === 1 ? "Event" : "Events"
                  })`
                : `Show Recent Activity Log (${eventList.length} ${
                    eventList.length === 1 ? "Event" : "Events"
                  })`}
            </span>
          </div>
          <span class="expand-hint">
            ${isPopupMode ? "Open" : isExpanded ? "Collapse" : "View"}
          </span>
        </div>

        <!-- Detailed Event List (Contained directly inside the Activity Section) -->
        ${isExpanded
          ? html`
              <div class="event-feed-container fade-in">
                ${this._renderEventFeed(eventList, hours, selectedDoorName)}
              </div>
            `
          : ""}
      </div>
    `;
  }

  _renderEventFeed(eventList, hours, selectedDoorName = null) {
    if (eventList.length === 0) {
      return html`
        <div class="empty-feed">
          ${selectedDoorName
            ? `No activity recorded for ${selectedDoorName} in the last ${hours} hours.`
            : `No lock activity recorded in the last ${hours} hours.`}
        </div>
      `;
    }
    return html`
      <div class="event-list-scrollable">
        ${eventList.map(
          (ev) => html`
            <div class="event-row">
              <div class="event-icon-box ${ev.actionLabel.toLowerCase()}">
                ${ev.isLocked
                  ? Icons.Lock
                  : ev.isJammed
                  ? Icons.AlertTriangle
                  : Icons.Unlock}
              </div>

              <div class="event-details">
                <div class="event-top-line">
                  <span class="event-door-badge">${ev.doorName}</span>
                  <span class="event-action ${ev.actionLabel.toLowerCase()}"
                    >${ev.actionLabel}</span
                  >
                </div>
                <div class="event-sub-line">
                  <span class="event-actor ${ev.sourceIcon || ""}">
                    ${this._renderActorIcon(ev.sourceIcon, 14)}
                    <span>${ev.actor}</span>
                  </span>
                </div>
              </div>

              <div class="event-time-box">
                <span class="event-time-clock">${ev.timeStr}</span>
                <span class="event-time-rel">${ev.relativeTime}</span>
              </div>
            </div>
          `
        )}
      </div>
    `;
  }

  _renderDetailSheet() {
    if (!this._detailSheet) return "";
    const isActivity = this._detailSheet === "activity";
    const hours = this.config?.timeline_hours || 24;
    const locks = this._getNormalizedLocks();
    const selectedDoorName = this._getSelectedDoorName(locks);
    const eventList = this._getFilteredEvents();
    const totalSlots = this.config?.slots || 10;
    const inactiveSlotIndices = [];
    if (!isActivity) {
      for (let slot = 1; slot <= totalSlots; slot++) {
        const slotData = this._getSlotData(slot);
        const enabled = slotData ? Boolean(slotData.enabled) : false;
        const timerActive = slotData ? Boolean(slotData.timer_expires_at) : false;
        if (!enabled && !timerActive) {
          inactiveSlotIndices.push(slot);
        }
      }
    }
    const title = isActivity
      ? selectedDoorName
        ? `${selectedDoorName} Activity (${eventList.length} ${
            eventList.length === 1 ? "Event" : "Events"
          })`
        : `Recent Activity (${eventList.length} ${
            eventList.length === 1 ? "Event" : "Events"
          })`
      : `Inactive & Empty Slots (${inactiveSlotIndices.length})`;

    return html`
      <dialog
        class="popup-overlay detail-overlay"
        aria-label=${title}
        @keydown=${(ev) => {
          if (ev.key === "Escape") ev.stopPropagation();
        }}
        @cancel=${(ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          this._closeDetailSheet();
        }}
        @click=${(ev) => {
          if (ev.target === ev.currentTarget) this._closeDetailSheet();
        }}
      >
        <div
          class="popup-content"
          @click=${(ev) => ev.stopPropagation()}
        >
          <div class="drag-handle"></div>
          <div class="popup-header">
            <div class="popup-header-left">
              <button
                type="button"
                class="close-button"
                @click=${() => this._closeDetailSheet()}
                aria-label="Close"
                title="Close"
              >
                <ha-ripple></ha-ripple>
                <ha-icon icon="mdi:close"></ha-icon>
              </button>
              <div>
                <h3 class="edit-title">${title}</h3>
              </div>
            </div>
          </div>
          <div class="detail-sheet-body">
            ${isActivity
              ? this._renderEventFeed(eventList, hours, selectedDoorName)
              : inactiveSlotIndices.length === 0
              ? html`<div class="empty-feed">All slots are currently active.</div>`
              : html`
                  <div class="grid">
                    ${inactiveSlotIndices.map((slot, idx) =>
                      this._renderSlotCard(slot, idx)
                    )}
                  </div>
                `}
          </div>
        </div>
      </dialog>
    `;
  }

  // --- SLOTS MANAGEMENT SECTION ---
  _renderSlotsSection(totalSlots, activeSlots) {
    const collapse = this.config?.collapse_inactive_slots !== false;
    const isPopupMode = this.config?.detail_mode === "popup";

    const allSlotIndices = Array.from({ length: totalSlots }, (_, i) => i + 1);
    const activeSlotIndices = [];
    const inactiveSlotIndices = [];

    allSlotIndices.forEach((slot) => {
      const slotData = this._getSlotData(slot);
      const enabled = slotData ? Boolean(slotData.enabled) : false;
      const timerActive = slotData ? Boolean(slotData.timer_expires_at) : false;
      if (enabled || timerActive) {
        activeSlotIndices.push(slot);
      } else {
        inactiveSlotIndices.push(slot);
      }
    });

    const displaySlots =
      !collapse || (!isPopupMode && this._expandedInactive)
        ? allSlotIndices
        : activeSlotIndices.length > 0
        ? activeSlotIndices
        : allSlotIndices;

    const hiddenCount = totalSlots - activeSlotIndices.length;

    return html`
      <div class="slots-section">
        <div class="section-label-row">
          <span class="section-label-text">PIN Code & Guest Access</span>
          <div style="display: flex; align-items: center; gap: 8px;">
            <button
              class="sync-btn"
              @click=${this._handleSyncLocks}
              title="Sync active codes across all locks"
            >
              <ha-ripple></ha-ripple>
              ${Icons.RefreshCw} Sync Locks
            </button>
            <div class="slots-badge-counter">
              ${activeSlots}<span class="divider">/</span>${totalSlots} Active
            </div>
          </div>
        </div>

        <div class="grid">
          ${displaySlots.map((slot, idx) =>
            this._renderSlotCard(slot, idx)
          )}
        </div>

        ${collapse && hiddenCount > 0 && activeSlotIndices.length > 0
          ? html`
              <button
                class="expand-toggle-btn"
                @click=${() => {
                  if (isPopupMode) {
                    this._openDetailSheet("inactive");
                  } else {
                    this._expandedInactive = !this._expandedInactive;
                  }
                }}
              >
                <ha-ripple></ha-ripple>
                ${!isPopupMode && this._expandedInactive ? Icons.ChevronUp : Icons.ChevronDown}
                <span>
                  ${!isPopupMode && this._expandedInactive
                    ? "Hide Inactive & Empty Slots"
                    : `Show All Slots (${hiddenCount} Inactive / Empty)`}
                </span>
              </button>
            `
          : ""}
      </div>
    `;
  }

  _renderSlotCard(slot, index) {
    const slotData = this._getSlotData(slot) || {};
    const rawName = (slotData.name || "").trim();
    const pin = (slotData.pin || "").trim();
    const enabled = Boolean(slotData.enabled);
    const guest = Boolean(slotData.guest_mode);
    const notifyActive = Boolean(slotData.notify_on_active);
    const timerActive = Boolean(slotData.timer_expires_at);
    const schedEnabled = Boolean(slotData.schedule_enabled);
    const schedRecurrence = slotData.schedule_recurrence || "weekly";
    const schedAnchor = slotData.schedule_anchor_date;
    const isBiweekly = schedEnabled && schedRecurrence === "biweekly";
    const isBiweeklyActive = isBiweekly ? this._isBiweeklyActiveThisWeek(schedAnchor) : true;

    // Treat blank or default "Slot X" without pin as unconfigured
    const isDefaultOrEmptyName =
      !rawName || rawName.toLowerCase() === `slot ${slot}`.toLowerCase();
    const isConfigured = Boolean((!isDefaultOrEmptyName && rawName) || pin);
    const displayTitle = !isDefaultOrEmptyName
      ? rawName
      : pin
      ? `Slot ${slot}`
      : "Empty Slot";

    let timerCountdownText = "Timer";
    if (timerActive && slotData.timer_expires_at) {
      const remainingMs =
        new Date(slotData.timer_expires_at).getTime() - Date.now();
      if (remainingMs > 0) {
        timerCountdownText = this._formatRemainingShort(remainingMs);
      } else {
        timerCountdownText = "Expiring...";
      }
    }

    return html`
      <div
        class="slot-card ${enabled ? "enabled" : "disabled"}"
        style="animation-delay: ${index * 0.04}s"
        @click=${() => this._openEdit(slot)}
      >
        <ha-ripple></ha-ripple>
        <div class="card-header">
          <div class="icon-box ${enabled ? "active" : ""}">
            ${enabled ? Icons.User : Icons.Lock}
          </div>
          <div class="slot-number">#${slot}</div>
        </div>

        <div class="card-body">
          <h3 class="card-title ${enabled || isConfigured ? "active" : ""}">
            ${displayTitle}
          </h3>
          <p class="pin-text">${pin ? "••••" : "Not Set"}</p>
        </div>

        <div class="badge-container">
          ${!enabled
            ? html`
                <span class="badge offline"
                  >${isConfigured ? "Disabled" : "Empty"}</span
                >
                ${schedEnabled
                  ? isBiweekly
                    ? isBiweeklyActive
                      ? html`<span class="badge" style="background: rgba(171, 71, 188, 0.15); color: #ab47bc;" title="Bi-weekly schedule (Active week)">${Icons.Calendar} Bi-weekly</span>`
                      : html`<span class="badge offline" style="color: #ab47bc; border-color: rgba(171, 71, 188, 0.3);" title="Bi-weekly schedule (Off week)">${Icons.Calendar} Off Week</span>`
                    : html`<span class="badge" style="background: rgba(171, 71, 188, 0.15); color: #ab47bc;" title="Scheduled access">${Icons.Calendar} Sched</span>`
                  : ""}
              `
            : html`
                <span class="badge success">Active</span>
                ${guest
                  ? html`<span class="badge warning">${Icons.User} Guest</span>`
                  : ""}
                ${schedEnabled
                  ? isBiweekly
                    ? html`<span class="badge" style="background: rgba(171, 71, 188, 0.15); color: #ab47bc;" title="Bi-weekly schedule active this week">${Icons.Calendar} Bi-weekly</span>`
                    : html`<span class="badge" style="background: rgba(171, 71, 188, 0.15); color: #ab47bc;" title="Scheduled access active">${Icons.Calendar} Sched</span>`
                  : ""}
                ${notifyActive
                  ? html`<span class="badge" style="background: rgba(65, 189, 245, 0.15); color: #41bdf5;">${Icons.Bell} Alert</span>`
                  : ""}
                ${timerActive
                  ? html`<span class="badge info" title="Temporary access timer active"
                      >${Icons.Clock} ${timerCountdownText}</span
                    >`
                  : ""}
              `}
        </div>
      </div>
    `;
  }

  // --- EDIT MODAL VIEW ---
  _renderEdit() {
    const slot = this._editingSlot;
    if (!slot) return "";
    const slotData = this._getSlotData(slot) || {};
    const isTimerActive = Boolean(slotData?.timer_expires_at);

    return html`
      <dialog
        class="popup-overlay edit-overlay"
        aria-label="Edit Slot ${slot}"
        @keydown=${(ev) => {
          if (ev.key === "Escape") ev.stopPropagation();
        }}
        @cancel=${(ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          this._closeEdit();
        }}
        @click=${(ev) => {
          if (ev.target === ev.currentTarget) this._closeEdit();
        }}
      >
        <div
          class="popup-content"
          @click=${(ev) => ev.stopPropagation()}
          @touchstart=${this._handlePopupTouchStart}
          @touchmove=${this._handlePopupTouchMove}
          @touchend=${this._handlePopupTouchEnd}
          @touchcancel=${this._handlePopupTouchCancel}
        >
          <div class="drag-handle"></div>
          <div class="popup-header">
            <div class="popup-header-left">
              <button
                type="button"
                class="close-button"
                @click=${() => this._closeEdit()}
                aria-label="Close"
                title="Close"
              >
                <ha-ripple></ha-ripple>
                <ha-icon icon="mdi:close"></ha-icon>
              </button>
              <div class="icon-box active circle">${slot}</div>
              <div>
                <h3 class="edit-title">Slot ${slot}</h3>
                <div class="popup-header-sub">
                  <span class="edit-status ${this._localEnabled ? "success" : ""}">
                    ${this._localEnabled ? "Active" : "Disabled"}
                  </span>
                </div>
              </div>
            </div>
            <div class="popup-header-actions">
              <button
                type="button"
                class="header-save-btn"
                @click=${() => this._handleSave(null)}
              >
                <ha-ripple></ha-ripple>
                ${Icons.Save}
                <span>Save</span>
              </button>
            </div>
          </div>
          <div class="modal-scroll-area">

        ${this._saveError
          ? html`<div
              class="error-banner"
              style="background: rgba(244,67,54,0.15); color: #f44336; border: 1px solid rgba(244,67,54,0.3); padding: 8px 12px; border-radius: 8px; margin-bottom: 12px; font-size: 13px;"
            >
              ${this._saveError}
            </div>`
          : ""}

        ${isTimerActive && slotData.timer_expires_at
          ? html`
              <div
                class="timer-live-banner"
                style="background: rgba(var(--rgb-primary-color, 33, 150, 243), 0.12); border: 1px solid rgba(var(--rgb-primary-color, 33, 150, 243), 0.35); padding: 10px 14px; border-radius: 8px; margin-bottom: 12px; display: flex; align-items: center; justify-content: space-between; gap: 12px;"
              >
                <div style="display: flex; align-items: center; gap: 8px; min-width: 0;">
                  <span style="color: var(--primary-color, #2196f3); display: flex; align-items: center;">${Icons.Clock}</span>
                  <div>
                    <div style="font-weight: 600; font-size: 13px;">Timer Active</div>
                    <div style="font-size: 12px; color: var(--secondary-text-color);">
                      ${this._formatRemainingFull(
                        new Date(slotData.timer_expires_at).getTime() - Date.now()
                      )}
                    </div>
                  </div>
                </div>
                <button
                  class="button-outline timer-cancel-chip"
                  @click=${() => this._handleSave(false)}
                >
                  <ha-ripple></ha-ripple>
                  Cancel Timer
                </button>
              </div>
            `
          : ""}

        <div class="edit-body">
          <!-- Name Input -->
          <div class="input-group">
            <label class="input-label">Name</label>
            <div class="input-wrapper">
              <div class="icon-absolute">${Icons.User}</div>
              <input
                class="custom-input"
                .value=${this._localName}
                @input=${(e) => (this._localName = e.target.value)}
                placeholder="Name this code"
              />
            </div>
          </div>

          <!-- PIN Input -->
          <div class="input-group">
            <label class="input-label">PIN Code</label>
            <div style="display: flex; gap: 12px; align-items: center;">
              <div class="input-wrapper" style="flex: 1;">
                <div class="icon-absolute">${Icons.Key}</div>
                <input
                  class="custom-input pin-input"
                  .value=${this._localPin}
                  @input=${(e) => (this._localPin = e.target.value)}
                  placeholder="PIN digits"
                />
              </div>
              <button
                class="icon-button"
                @click=${this._handleGenerate}
                title="Generate random PIN"
              >
                <ha-ripple></ha-ripple>
                ${Icons.RefreshCw}
              </button>
            </div>
          </div>

          <!-- Settings Toggles -->
          <div class="settings-list">
            <div
              class="toggle-row"
              @click=${() => (this._localEnabled = !this._localEnabled)}
            >
              <ha-ripple></ha-ripple>
              <div class="toggle-info">
                <div
                  style="color: ${this._localEnabled
                    ? "var(--primary-color)"
                    : "var(--secondary-text-color)"}"
                >
                  ${this._localEnabled ? Icons.Unlock : Icons.Lock}
                </div>
                <div>
                  <div class="toggle-title">Enable Slot</div>
                  <div class="toggle-desc">Allow this code to operate lock</div>
                </div>
              </div>
              <div class="toggle-switch ${this._localEnabled ? "active" : ""}">
                <div class="toggle-knob ${this._localEnabled ? "active" : ""}"></div>
              </div>
            </div>

            <div
              class="toggle-row"
              @click=${() => (this._localGuest = !this._localGuest)}
            >
              <ha-ripple></ha-ripple>
              <div class="toggle-info">
                <div
                  style="color: ${this._localGuest
                    ? "var(--warning-color, #ff9800)"
                    : "var(--secondary-text-color)"}"
                >
                  ${Icons.ShieldAlert}
                </div>
                <div>
                  <div class="toggle-title">Guest Mode</div>
                  <div class="toggle-desc">
                    Turns on "Guest Mode" when code is used
                  </div>
                </div>
              </div>
              <div class="toggle-switch ${this._localGuest ? "active" : ""}">
                <div class="toggle-knob ${this._localGuest ? "active" : ""}"></div>
              </div>
            </div>

            <div
              class="toggle-row no-border"
              @click=${() => (this._localNotifyOnActive = !this._localNotifyOnActive)}
            >
              <ha-ripple></ha-ripple>
              <div class="toggle-info">
                <div
                  style="color: ${this._localNotifyOnActive
                    ? "#41bdf5"
                    : "var(--secondary-text-color)"}"
                >
                  ${Icons.Bell}
                </div>
                <div>
                  <div class="toggle-title">Notify When Active</div>
                  <div class="toggle-desc">
                    Send notification when this slot is enabled or disabled
                  </div>
                </div>
              </div>
              <div class="toggle-switch ${this._localNotifyOnActive ? "active" : ""}">
                <div class="toggle-knob ${this._localNotifyOnActive ? "active" : ""}"></div>
              </div>
            </div>
          </div>

          <!-- Timer Section -->
          ${this._renderSection(
            "timer",
            "Timer",
            Icons.ClockLg,
            html`
              ${isTimerActive && slotData.timer_expires_at
                ? html`
                    <div
                      class="timer-live-badge-box"
                      style="display: flex; align-items: center; justify-content: space-between; gap: 12px; background: rgba(var(--rgb-primary-color, 33, 150, 243), 0.12); border: 1px solid rgba(var(--rgb-primary-color, 33, 150, 243), 0.3); border-radius: 8px; padding: 10px 12px; margin-bottom: 12px;"
                    >
                      <div style="display: flex; align-items: center; gap: 8px; min-width: 0;">
                        <span style="color: var(--primary-color, #2196f3); display: flex; align-items: center;">${Icons.Clock}</span>
                        <div>
                          <div style="font-weight: 600; font-size: 13px;">Active Countdown</div>
                          <div style="font-size: 12px; color: var(--secondary-text-color);">
                            ${this._formatRemainingFull(
                              new Date(slotData.timer_expires_at).getTime() - Date.now()
                            )}
                          </div>
                        </div>
                      </div>
                      <button
                        class="button-outline timer-cancel-chip"
                        @click=${() => this._handleSave(false)}
                      >
                        <ha-ripple></ha-ripple>
                        Cancel
                      </button>
                    </div>
                  `
                : ""}

              <div style="margin-bottom: 12px;">
                <label class="input-label" style="margin-bottom: 6px; display: block;">Quick Presets</label>
                <div class="connected-btn-group presets-group">
                  ${[
                    { label: "15m", val: 15, unit: "minutes" },
                    { label: "30m", val: 30, unit: "minutes" },
                    { label: "1h", val: 1, unit: "hours" },
                    { label: "2h", val: 2, unit: "hours" },
                    { label: "4h", val: 4, unit: "hours" },
                    { label: "8h", val: 8, unit: "hours" },
                    { label: "24h", val: 24, unit: "hours" },
                  ].map(
                    (p) => html`
                      <button
                        type="button"
                        class="connected-btn preset-btn ${this._localDuration === p.val && this._localDurationUnit === p.unit ? "active" : ""}"
                        @click=${() => {
                          this._localDuration = p.val;
                          this._localDurationUnit = p.unit;
                          this.requestUpdate();
                        }}
                      >
                        <ha-ripple></ha-ripple>
                        ${p.label}
                      </button>
                    `
                  )}
                </div>
              </div>

              <div class="inline-grid">
                <div class="input-group">
                  <label class="input-label">Duration</label>
                  <input
                    type="number"
                    min="1"
                    class="custom-input"
                    .value=${this._localDuration}
                    @input=${(e) =>
                      (this._localDuration =
                        parseFloat(e.target.value) || 1)}
                  />
                </div>
                <div class="input-group">
                  <label class="input-label">Unit</label>
                  <select
                    class="custom-select"
                    .value=${this._localDurationUnit || "hours"}
                    @change=${(e) => {
                      this._localDurationUnit = e.target.value;
                      this.requestUpdate();
                    }}
                  >
                    <option value="minutes">Minutes</option>
                    <option value="hours">Hours</option>
                  </select>
                </div>
              </div>

              <div class="input-group" style="margin-top: 10px;">
                <label class="input-label">When Timer Expires</label>
                <select
                  class="custom-select"
                  .value=${this._localTimerAction || "Clear Code"}
                  @change=${(e) =>
                    (this._localTimerAction = e.target.value)}
                >
                  <option value="Clear Code">Clear Code (Delete from lock)</option>
                  <option value="Disable Code">Disable Code (Turn off slot)</option>
                </select>
              </div>

              <div style="display: flex; gap: 10px; margin-top: 16px;">
                <button
                  class="button-primary timer-start-btn"
                  style="flex: 1;"
                  @click=${() => {
                    if (!this._localPin || this._localPin.length < 4) {
                      this._saveError = "Please enter a valid PIN (at least 4 digits) before starting the timer.";
                      this.requestUpdate();
                      return;
                    }
                    this._localEnabled = true;
                    this._handleSave(true);
                  }}
                >
                  <ha-ripple></ha-ripple>
                  ${Icons.Play}
                  <span style="margin-left:8px"
                    >${isTimerActive ? "Restart Timer & Push to Lock" : "Start Timer & Push to Lock"}</span
                  >
                </button>
                ${isTimerActive
                  ? html`
                      <button
                        class="button-outline"
                        style="color: var(--error-color, #f44336); border-color: rgba(244,67,54,0.4);"
                        @click=${() => this._handleSave(false)}
                      >
                        <ha-ripple></ha-ripple>
                        Cancel Timer
                      </button>
                    `
                  : ""}
              </div>
            `
          )}

          <!-- Schedule Section -->
          ${this._renderSection(
            "schedule",
            "Schedule",
            Icons.Calendar,
            html`
              <div
                class="toggle-row no-border no-pad"
                @click=${() =>
                  (this._localSchedEnabled = !this._localSchedEnabled)}
              >
                <ha-ripple></ha-ripple>
                <div class="toggle-title">Enable Schedule</div>
                <div
                  class="toggle-switch ${this._localSchedEnabled ? "active" : ""}"
                >
                  <div
                    class="toggle-knob ${this._localSchedEnabled ? "active" : ""}"
                  ></div>
                </div>
              </div>

              <div class="input-group" style="margin-top: 14px; opacity: ${this._localSchedEnabled ? "1" : "0.5"}">
                <label class="input-label">Recurrence</label>
                <div class="connected-btn-group">
                  <button
                    type="button"
                    class="connected-btn ${this._localSchedRecurrence !== "biweekly" ? "active" : ""}"
                    ?disabled=${!this._localSchedEnabled}
                    @click=${() => {
                      this._localSchedRecurrence = "weekly";
                      this.requestUpdate();
                    }}
                  >
                    <ha-ripple></ha-ripple>
                    Every Week
                  </button>
                  <button
                    type="button"
                    class="connected-btn ${this._localSchedRecurrence === "biweekly" ? "active" : ""}"
                    ?disabled=${!this._localSchedEnabled}
                    @click=${() => {
                      this._localSchedRecurrence = "biweekly";
                      if (!this._localSchedAnchorDate) {
                        this._localSchedAnchorDate = this._getMondayOfWeek(new Date(), 0);
                      }
                      this.requestUpdate();
                    }}
                  >
                    <ha-ripple></ha-ripple>
                    Every 2 Weeks
                  </button>
                </div>
              </div>

              ${this._localSchedRecurrence === "biweekly"
                ? html`
                    <div class="input-group" style="margin-top: 10px; opacity: ${this._localSchedEnabled ? "1" : "0.5"}">
                      <label class="input-label">Bi-weekly Cycle</label>
                      <div class="connected-btn-group">
                        <button
                          type="button"
                          class="connected-btn ${this._isBiweeklyActiveThisWeek(this._localSchedAnchorDate) ? "active" : ""}"
                          ?disabled=${!this._localSchedEnabled}
                          @click=${() => {
                            this._localSchedAnchorDate = this._getMondayOfWeek(new Date(), 0);
                            this.requestUpdate();
                          }}
                        >
                          <ha-ripple></ha-ripple>
                          ● Active This Week
                        </button>
                        <button
                          type="button"
                          class="connected-btn ${!this._isBiweeklyActiveThisWeek(this._localSchedAnchorDate) ? "active" : ""}"
                          ?disabled=${!this._localSchedEnabled}
                          @click=${() => {
                            this._localSchedAnchorDate = this._getMondayOfWeek(new Date(), 1);
                            this.requestUpdate();
                          }}
                        >
                          <ha-ripple></ha-ripple>
                          ○ Active Next Week
                        </button>
                      </div>
                    </div>
                  `
                : ""}

              <div class="input-group">
                <label class="input-label">Active Days</label>
                <div
                  class="day-chips"
                  style="opacity: ${this._localSchedEnabled ? "1" : "0.5"}"
                >
                  ${this._fullDaysList.map((day, idx) => {
                    const isSel = (this._localSchedDays || []).includes(day);
                    return html`
                      <div
                        class="day-chip ${isSel ? "selected" : ""}"
                        @click=${() => this._toggleDay(day)}
                      >
                        <ha-ripple></ha-ripple>
                        ${this._shortDaysList[idx]}
                      </div>
                    `;
                  })}
                </div>
              </div>

              <div class="inline-grid">
                <div class="input-group">
                  <label class="input-label">Start Time</label>
                  <input
                    type="time"
                    class="custom-input time-input"
                    .value=${(this._localSchedStart || "00:00").slice(0, 5)}
                    @change=${(e) => (this._localSchedStart = e.target.value)}
                    ?disabled=${!this._localSchedEnabled}
                  />
                </div>
                <div class="input-group">
                  <label class="input-label">End Time</label>
                  <input
                    type="time"
                    class="custom-input time-input"
                    .value=${(this._localSchedEnd || "23:59").slice(0, 5)}
                    @change=${(e) => (this._localSchedEnd = e.target.value)}
                    ?disabled=${!this._localSchedEnabled}
                  />
                </div>
              </div>
            `
          )}
        </div>

            <div class="footer-actions">
              <button type="button" class="button-danger" @click=${this._handleClear}>
                <ha-ripple></ha-ripple>
                ${Icons.Trash2} Delete
              </button>
              <button
                type="button"
                class="button-primary"
                @click=${() => this._handleSave(null)}
              >
                <ha-ripple></ha-ripple>
                ${Icons.Save} Save
              </button>
            </div>
          </div>
        </div>
      </dialog>
    `;
  }

  _renderConfirmDialog() {
    const d = this._confirmDialog;
    if (!d) return "";
    return html`
      <dialog
        class="popup-overlay confirm-overlay"
        role="alertdialog"
        aria-labelledby="m3-confirm-title"
        aria-describedby="m3-confirm-body"
        @keydown=${(ev) => {
          if (ev.key === "Escape") ev.stopPropagation();
        }}
        @cancel=${(ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          this._closeConfirmDialog();
        }}
        @click=${(ev) => {
          if (ev.target === ev.currentTarget) this._closeConfirmDialog();
        }}
      >
        <div
          class="m3-confirm-dialog"
          @click=${(ev) => ev.stopPropagation()}
        >
          <h3 id="m3-confirm-title" class="m3-confirm-title">${d.title}</h3>
          <p id="m3-confirm-body" class="m3-confirm-body">${d.message}</p>
          <div class="m3-confirm-actions">
            <button
              type="button"
              class="m3-btn-text"
              @click=${() => this._closeConfirmDialog()}
            ><ha-ripple></ha-ripple>Cancel</button>
            <button
              type="button"
              class="m3-btn-filled ${d.danger !== false ? "danger" : ""}"
              @click=${() => {
                const fn = d.onConfirm;
                this._closeConfirmDialog();
                if (fn) fn();
              }}
            ><ha-ripple></ha-ripple>${d.confirmLabel || "Confirm"}</button>
          </div>
        </div>
      </dialog>
    `;
  }

  _renderSection(key, title, icon, content) {
    const isOpen = this._openSections[key] || false;
    return html`
      <div class="section">
        <div
          class="section-header ${isOpen ? "open" : ""}"
          @click=${() => this._toggleSection(key)}
        >
          <ha-ripple></ha-ripple>
          <div class="section-title">
            <span style="color: var(--primary-color)">${icon}</span>
            ${title}
          </div>
          <div
            class="section-chevron"
            style="transform: rotate(${isOpen ? "180deg" : "0deg"})"
          >
            ${Icons.ChevronDown}
          </div>
        </div>
        <div
          class="section-content-wrapper"
          style="max-height: ${isOpen ? "500px" : "0px"}; opacity: ${isOpen
            ? "1"
            : "0"}"
        >
          <div class="section-content">${content}</div>
        </div>
      </div>
    `;
  }

  // --- STYLES ---
  static get styles() {
    return css`
      :host {
        display: block;
        font-family: var(--ha-font-family-body, var(--font-family, inherit));

        /* Material 3 Expressive Surface Hierarchy (Nerwyn Material You v5 + HA fallbacks) */
        --m3-surface-low: var(--md-sys-color-surface-container-low, var(--card-background-color, #fff));
        --m3-surface: var(--md-sys-color-surface-container, rgba(128, 128, 128, 0.08));
        --m3-surface-high: var(--md-sys-color-surface-container-high, rgba(128, 128, 128, 0.12));
        --m3-surface-highest: var(--md-sys-color-surface-container-highest, rgba(128, 128, 128, 0.16));
        --m3-on-surface: var(--md-sys-color-on-surface, var(--primary-text-color));
        --m3-on-surface-variant: var(--md-sys-color-on-surface-variant, var(--secondary-text-color));
        --m3-outline: var(--md-sys-color-outline, var(--divider-color, rgba(128, 128, 128, 0.38)));
        --m3-outline-variant: var(--md-sys-color-outline-variant, var(--divider-color, rgba(128, 128, 128, 0.22)));

        /* Material 3 Accent Roles */
        --m3-primary: var(--md-sys-color-primary, var(--primary-color, #03a9f4));
        --m3-on-primary: var(--md-sys-color-on-primary, var(--text-primary-color, #fff));
        --m3-primary-container: var(--md-sys-color-primary-container, color-mix(in srgb, var(--m3-primary) 18%, transparent));
        --m3-on-primary-container: var(--md-sys-color-on-primary-container, var(--m3-primary));
        --m3-secondary-container: var(--md-sys-color-secondary-container, color-mix(in srgb, var(--m3-primary) 14%, var(--m3-surface-high)));
        --m3-on-secondary-container: var(--md-sys-color-on-secondary-container, var(--m3-on-surface));
        --m3-tertiary: var(--md-sys-color-tertiary, #9333ea);
        --m3-tertiary-container: var(--md-sys-color-tertiary-container, color-mix(in srgb, var(--m3-tertiary) 18%, transparent));
        --m3-on-tertiary-container: var(--md-sys-color-on-tertiary-container, var(--m3-tertiary));
        --m3-error: var(--md-sys-color-error, var(--error-color, #dc2626));
        --m3-error-container: var(--md-sys-color-error-container, color-mix(in srgb, var(--m3-error) 18%, transparent));
        --m3-on-error-container: var(--md-sys-color-on-error-container, var(--m3-error));

        /* Harmonized Semantic Colors */
        --m3-good: var(--success-color, #16a34a);
        --m3-warn: var(--warning-color, #d97706);
        --m3-danger: var(--error-color, #dc2626);
        --m3-info: var(--info-color, #0284c7);

        /* Material 3 Expressive Shape Scale */
        --m3-radius-card: var(--ha-card-border-radius, var(--md-sys-shape-corner-extra-large, 28px));
        --m3-radius-dialog: var(--md-sys-shape-corner-extra-large, 28px);
        --m3-radius-inner: clamp(16px, calc(var(--ha-card-border-radius, 28px) - 8px), 20px);
        --m3-radius-lg: var(--md-sys-shape-corner-large, 16px);
        --m3-radius-md: var(--md-sys-shape-corner-medium, 12px);
        --m3-radius-sm: var(--md-sys-shape-corner-small, 8px);
        --m3-radius-full: var(--md-sys-shape-corner-full, 9999px);

        /* Material 3 Expressive Spring Motion */
        --m3-spatial-fast: var(--md-sys-motion-expressive-spatial-fast, 350ms cubic-bezier(0.42, 1.67, 0.21, 0.90));
        --m3-spatial-default: var(--md-sys-motion-expressive-spatial-default, 500ms cubic-bezier(0.38, 1.21, 0.22, 1.00));
        --m3-effects-fast: var(--md-sys-motion-expressive-effects-fast, 150ms cubic-bezier(0.31, 0.94, 0.34, 1.00));
        --m3-effects-default: var(--md-sys-motion-expressive-effects-default, 200ms cubic-bezier(0.34, 0.80, 0.34, 1.00));

        /* State Layers & Focus */
        --m3-state-hover: color-mix(in srgb, var(--m3-on-surface) 8%, transparent);
        --m3-state-press: color-mix(in srgb, var(--m3-on-surface) 12%, transparent);
        --m3-focus-ring: var(--wa-focus-ring, 3px solid var(--md-sys-color-secondary, var(--m3-primary)));
      }

      button:focus-visible,
      .slot-card:focus-visible,
      .activity-expand-bar:focus-visible,
      .section-header:focus-visible,
      .toggle-row:focus-visible,
      .day-chip:focus-visible,
      input:focus-visible,
      select:focus-visible {
        outline: var(--m3-focus-ring);
        outline-offset: 2px;
      }

      .loading {
        color: var(--m3-on-surface);
        padding: 20px;
      }
      ha-card.container {
        border-radius: var(--m3-radius-card);
        background: var(--ha-card-background, var(--m3-surface-low));
        box-shadow: var(--ha-card-box-shadow, var(--md-sys-elevation-level1, 0 2px 4px rgba(0, 0, 0, 0.1)));
        overflow: hidden;
        color: var(--m3-on-surface);
        box-sizing: border-box;
        width: 100%;
        position: relative;
        min-height: 240px;
      }
      .view {
        padding: 16px;
        width: 100%;
        box-sizing: border-box;
      }
      .fade-in {
        animation: fadeIn var(--m3-effects-default) forwards;
      }

      /* Header */
      .header {
        display: flex;
        justify-content: space-between;
        align-items: flex-end;
        margin-bottom: 16px;
        border-bottom: 1px solid var(--m3-outline-variant);
        padding-bottom: 14px;
        gap: 10px;
        flex-wrap: wrap;
      }
      .header-left {
        display: flex;
        flex-direction: column;
        min-width: 0;
      }
      .title {
        font-family: var(--ha-font-family-heading, var(--font-family, inherit));
        font-size: var(--md-sys-typescale-emphasized-headline-small-size, 22px);
        font-weight: var(--md-sys-typescale-emphasized-headline-small-weight, 600);
        line-height: var(--md-sys-typescale-headline-small-line-height, 28px);
        letter-spacing: var(--md-sys-typescale-headline-small-tracking, -0.01em);
        margin: 0;
        display: flex;
        align-items: center;
        color: var(--m3-on-surface);
      }
      .subtitle {
        color: var(--m3-on-surface-variant);
        font-size: var(--md-sys-typescale-body-medium-size, 14px);
        line-height: var(--md-sys-typescale-body-medium-line-height, 20px);
        font-weight: var(--md-sys-typescale-body-medium-weight, 400);
        margin: 4px 0 0;
      }
      .header-right {
        display: flex;
        align-items: center;
        gap: 12px;
      }
      .global-status {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
        justify-content: flex-end;
      }
      .status-pill {
        font-size: 12px;
        font-weight: 700;
        padding: 5px 11px;
        border-radius: var(--m3-radius-full);
        display: inline-flex;
        align-items: center;
        gap: 6px;
        text-transform: uppercase;
        letter-spacing: 0.04em;
      }
      .status-pill.locked {
        background: color-mix(in srgb, var(--m3-good) 16%, transparent);
        color: var(--m3-good);
        border: 1px solid color-mix(in srgb, var(--m3-good) 34%, transparent);
      }
      .status-pill.unlocked {
        background: color-mix(in srgb, var(--m3-warn) 16%, transparent);
        color: var(--m3-warn);
        border: 1px solid color-mix(in srgb, var(--m3-warn) 34%, transparent);
      }
      .status-pill.jammed {
        background: color-mix(in srgb, var(--m3-danger) 18%, transparent);
        color: var(--m3-danger);
        border: 1px solid color-mix(in srgb, var(--m3-danger) 48%, transparent);
        animation: pulseWarning 1.5s infinite;
      }
      .lock-all-btn {
        position: relative;
        overflow: hidden;
        background: var(--m3-primary);
        color: var(--m3-on-primary);
        border: none;
        border-radius: var(--m3-radius-full);
        padding: 6px 14px;
        min-height: 36px;
        font-family: inherit;
        font-size: 12px;
        font-weight: 700;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        cursor: pointer;
        transition: border-radius var(--m3-spatial-fast), transform var(--m3-spatial-fast), opacity var(--m3-effects-fast);
        box-shadow: var(--md-sys-elevation-level1, 0 2px 4px rgba(0, 0, 0, 0.16));
      }
      .lock-all-btn:hover {
        opacity: 0.92;
      }
      .lock-all-btn:active {
        border-radius: var(--m3-radius-sm);
        transform: scale(0.95);
      }

      /* Doors Hero Section */
      .doors-section {
        margin-bottom: 20px;
      }
      .section-label {
        font-size: 11px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        color: var(--m3-on-surface-variant);
        margin-bottom: 10px;
      }
      .doors-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(240px, 100%), 1fr));
        gap: 12px;
      }
      .door-card {
        background: var(--m3-surface);
        border: 1px solid color-mix(in srgb, var(--m3-outline-variant) 55%, transparent);
        border-radius: var(--m3-radius-inner);
        padding: 15px;
        display: flex;
        flex-direction: column;
        gap: 12px;
        transition: background var(--m3-effects-default), border-color var(--m3-effects-fast);
        position: relative;
        overflow: hidden;
      }
      .door-card.locked {
        border-left: 4px solid var(--m3-good);
      }
      .door-card.unlocked {
        border-left: 4px solid var(--m3-warn);
        background: color-mix(in srgb, var(--m3-warn) 8%, var(--m3-surface));
      }
      .door-card.jammed {
        border-left: 4px solid var(--m3-danger);
        border-color: color-mix(in srgb, var(--m3-danger) 48%, transparent);
        background: color-mix(in srgb, var(--m3-danger) 10%, var(--m3-surface));
      }
      .jammed-alert-banner {
        background: var(--m3-danger);
        color: #ffffff;
        padding: 6px 12px;
        border-radius: var(--m3-radius-sm);
        font-size: 11px;
        font-weight: 700;
        display: flex;
        align-items: center;
        gap: 8px;
        letter-spacing: 0.05em;
        animation: pulseWarning 1.5s infinite;
      }
      .door-card-header {
        display: flex;
        align-items: center;
        gap: 12px;
      }
      .door-icon-wrapper {
        width: 40px;
        height: 40px;
        border-radius: var(--m3-radius-full);
        display: flex;
        align-items: center;
        justify-content: center;
        background: var(--m3-surface-high);
        color: var(--m3-on-surface-variant);
        flex-shrink: 0;
      }
      .door-icon-wrapper.locked {
        background: color-mix(in srgb, var(--m3-good) 16%, transparent);
        color: var(--m3-good);
      }
      .door-icon-wrapper.unlocked {
        background: color-mix(in srgb, var(--m3-warn) 16%, transparent);
        color: var(--m3-warn);
      }
      .door-title-wrapper {
        flex: 1;
        min-width: 0;
      }
      .door-name {
        margin: 0;
        font-size: 16px;
        font-weight: 600;
        color: var(--m3-on-surface);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .door-time {
        font-size: 12px;
        color: var(--m3-on-surface-variant);
        margin-top: 2px;
        display: block;
        font-variant-numeric: tabular-nums;
      }
      .battery-pill {
        display: flex;
        align-items: center;
        gap: 4px;
        font-size: 12px;
        font-weight: 700;
        font-variant-numeric: tabular-nums;
        padding: 4px 9px;
        border-radius: var(--m3-radius-full);
        background: var(--m3-surface-high);
        color: var(--m3-on-surface-variant);
      }
      .battery-pill.good {
        color: var(--m3-good);
        background: color-mix(in srgb, var(--m3-good) 15%, transparent);
      }
      .battery-pill.warning {
        color: var(--m3-warn);
        background: color-mix(in srgb, var(--m3-warn) 15%, transparent);
      }
      .battery-pill.critical {
        color: var(--m3-danger);
        background: color-mix(in srgb, var(--m3-danger) 18%, transparent);
        animation: pulseWarning 1.5s infinite;
      }

      .door-action-row {
        display: flex;
      }
      .door-toggle-btn {
        position: relative;
        overflow: hidden;
        width: 100%;
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 10px 14px;
        min-height: 48px;
        border-radius: var(--m3-radius-md);
        border: 1px solid color-mix(in srgb, var(--m3-outline-variant) 65%, transparent);
        cursor: pointer;
        transition: border-radius var(--m3-spatial-fast), transform var(--m3-spatial-fast), background var(--m3-effects-fast), box-shadow var(--m3-effects-fast);
        text-align: left;
        background: var(--m3-surface-high);
        color: var(--m3-on-surface);
        font-family: inherit;
      }
      .door-toggle-btn:hover {
        background: var(--m3-surface-highest);
      }
      .door-toggle-btn:active {
        border-radius: var(--m3-radius-lg);
        transform: scale(0.985);
      }
      .door-toggle-btn.btn-locked {
        border-color: color-mix(in srgb, var(--m3-good) 40%, transparent);
      }
      .door-toggle-btn.btn-locked .btn-icon {
        color: var(--m3-good);
        background: color-mix(in srgb, var(--m3-good) 15%, transparent);
      }
      .door-toggle-btn.btn-unlocked {
        border-color: color-mix(in srgb, var(--m3-warn) 42%, transparent);
        background: color-mix(in srgb, var(--m3-warn) 10%, var(--m3-surface-high));
      }
      .door-toggle-btn.btn-unlocked .btn-icon {
        color: var(--m3-warn);
        background: color-mix(in srgb, var(--m3-warn) 18%, transparent);
      }
      .btn-icon {
        width: 34px;
        height: 34px;
        border-radius: var(--m3-radius-sm);
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }
      .btn-text {
        display: flex;
        flex-direction: column;
      }
      .btn-action-label {
        font-size: 14px;
        font-weight: 600;
        color: var(--m3-on-surface);
      }
      .btn-sub-label {
        font-size: 11px;
        color: var(--m3-on-surface-variant);
      }

      /* 24-Hour Activity & Timeline Section */
      .activity-section {
        margin-bottom: 20px;
        background: var(--m3-surface);
        border: 1px solid color-mix(in srgb, var(--m3-outline-variant) 55%, transparent);
        border-radius: var(--m3-radius-inner);
        padding: 15px;
      }
      .activity-title-group {
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .activity-icon-header {
        display: flex;
        align-items: center;
        color: var(--m3-primary);
      }
      .timeline-header-actions {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .feed-refresh-btn {
        position: relative;
        overflow: hidden;
        background: var(--m3-surface-high);
        border: 1px solid color-mix(in srgb, var(--m3-outline-variant) 60%, transparent);
        color: var(--m3-on-surface-variant);
        cursor: pointer;
        padding: 0;
        width: 36px;
        height: 36px;
        flex-shrink: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: var(--m3-radius-full);
        transition: border-radius var(--m3-spatial-fast), transform var(--m3-spatial-fast), color var(--m3-effects-fast), border-color var(--m3-effects-fast);
      }
      .feed-refresh-btn:hover {
        color: var(--m3-primary);
        border-color: var(--m3-primary);
        background: var(--m3-primary-container);
      }
      .feed-refresh-btn:active {
        border-radius: var(--m3-radius-sm);
        transform: scale(0.92);
      }
      .feed-refresh-btn.spinning {
        animation: spin 1s linear infinite;
      }
      .timeline-filter-pills {
        display: inline-flex;
        gap: 2px;
        background: transparent;
        flex-wrap: wrap;
        max-width: 100%;
      }
      .filter-pill {
        position: relative;
        overflow: hidden;
        background: var(--m3-surface-high);
        border: 1px solid color-mix(in srgb, var(--m3-outline-variant) 65%, transparent);
        color: var(--m3-on-surface-variant);
        border-radius: 8px;
        padding: 6px 12px;
        min-height: 34px;
        font-family: inherit;
        font-size: 11.5px;
        font-weight: 600;
        cursor: pointer;
        transition: border-radius var(--m3-spatial-fast), transform var(--m3-spatial-fast), background var(--m3-effects-fast), color var(--m3-effects-fast);
      }
      .filter-pill:first-child {
        border-top-left-radius: 9999px;
        border-bottom-left-radius: 9999px;
      }
      .filter-pill:last-child {
        border-top-right-radius: 9999px;
        border-bottom-right-radius: 9999px;
      }
      .filter-pill:hover {
        background: var(--m3-state-hover);
      }
      .filter-pill:active {
        border-radius: var(--m3-radius-sm);
        transform: scale(0.95);
      }
      .filter-pill.active {
        background: var(--m3-primary);
        color: var(--m3-on-primary);
        border-color: var(--m3-primary);
        border-radius: 9999px;
      }

      .timeline-bar-wrapper {
        margin-top: 14px;
        position: relative;
      }
      .timeline-bar {
        height: 20px;
        width: 100%;
        border-radius: var(--m3-radius-sm);
        overflow: hidden;
        display: flex;
        background: var(--m3-surface-highest);
        box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.12);
      }
      .timeline-segment {
        height: 100%;
        transition: transform var(--m3-effects-fast), filter var(--m3-effects-fast);
        cursor: pointer;
        min-width: 2px;
      }
      .timeline-segment:hover {
        filter: brightness(1.15);
        transform: scaleY(1.15);
        z-index: 2;
      }
      .timeline-segment.locked { background: var(--m3-good); }
      .timeline-segment.unlocked { background: var(--m3-warn); }
      .timeline-segment.jammed { background: var(--m3-danger); }

      .timeline-tooltip {
        margin-top: 8px;
        padding: 6px 12px;
        background: var(--m3-surface-highest);
        color: var(--m3-on-surface);
        border: 1px solid var(--m3-outline-variant);
        border-radius: var(--m3-radius-md);
        font-size: 11px;
        display: inline-flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 6px 8px;
        max-width: 100%;
        box-sizing: border-box;
        box-shadow: var(--md-sys-elevation-level2, 0 4px 10px rgba(0, 0, 0, 0.18));
      }
      .tooltip-dot {
        width: 8px;
        height: 8px;
        border-radius: var(--m3-radius-full);
        flex-shrink: 0;
      }
      .tooltip-dot.locked { background: var(--m3-good); }
      .tooltip-dot.unlocked { background: var(--m3-warn); }
      .tooltip-dot.jammed { background: var(--m3-danger); }
      .tooltip-state {
        font-weight: 700;
        letter-spacing: 0.04em;
      }
      .tooltip-time {
        font-weight: 600;
        font-variant-numeric: tabular-nums;
      }
      .tooltip-duration {
        color: var(--m3-on-surface-variant);
        font-variant-numeric: tabular-nums;
      }
      .tooltip-sep {
        color: var(--m3-outline);
      }
      .tooltip-actor {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        font-weight: 600;
        color: var(--m3-on-surface);
      }
      .tooltip-actor.pin,
      .tooltip-actor.biometric {
        color: var(--m3-primary);
      }
      .tooltip-door {
        color: var(--m3-on-surface-variant);
        font-weight: 500;
      }

      .timeline-axis {
        display: flex;
        justify-content: space-between;
        font-size: 10px;
        font-variant-numeric: tabular-nums;
        color: var(--m3-on-surface-variant);
        margin-top: 6px;
      }

      /* Collapsible Recent Activity Expander Bar */
      .activity-expand-bar {
        position: relative;
        overflow: hidden;
        margin-top: 14px;
        padding: 9px 12px;
        min-height: 40px;
        box-sizing: border-box;
        border-radius: var(--m3-radius-sm);
        border: 1px solid color-mix(in srgb, var(--m3-outline-variant) 55%, transparent);
        background: var(--m3-surface-high);
        color: var(--m3-on-surface);
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: space-between;
        font-size: 12px;
        font-weight: 600;
        transition: background var(--m3-effects-fast), border-color var(--m3-effects-fast), transform var(--m3-spatial-fast);
        user-select: none;
      }
      .activity-expand-bar:hover {
        background: var(--m3-primary-container);
        border-color: var(--m3-primary);
      }
      .activity-expand-bar:active {
        transform: scale(0.99);
      }
      .activity-expand-bar.open {
        border-color: var(--m3-primary);
        background: var(--m3-primary-container);
      }
      .expand-bar-left {
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .expand-chevron {
        color: var(--m3-primary);
        display: flex;
        align-items: center;
      }
      .expand-hint {
        font-size: 11px;
        color: var(--m3-on-surface-variant);
        text-transform: uppercase;
        letter-spacing: 0.05em;
      }

      /* Detailed Event Feed Container */
      .event-feed-container {
        margin-top: 12px;
        border-top: 1px solid color-mix(in srgb, var(--m3-outline-variant) 55%, transparent);
        padding-top: 12px;
      }
      .event-list-scrollable {
        display: flex;
        flex-direction: column;
        gap: 8px;
        max-height: 380px;
        overflow-y: auto;
        padding-right: 4px;
      }
      .event-list-scrollable::-webkit-scrollbar { width: 4px; }
      .event-list-scrollable::-webkit-scrollbar-track { background: transparent; }
      .event-list-scrollable::-webkit-scrollbar-thumb {
        background: var(--m3-outline-variant);
        border-radius: 4px;
      }
      .event-row {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 8px 12px;
        border-radius: var(--m3-radius-sm);
        background: var(--m3-surface-high);
        border: 1px solid color-mix(in srgb, var(--m3-outline-variant) 50%, transparent);
        transition: background var(--m3-effects-fast), border-color var(--m3-effects-fast);
      }
      .event-row:hover {
        background: var(--m3-surface-highest);
        border-color: color-mix(in srgb, var(--m3-primary) 30%, transparent);
      }
      .event-icon-box {
        width: 34px;
        height: 34px;
        border-radius: var(--m3-radius-full);
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }
      .event-icon-box.locked {
        background: color-mix(in srgb, var(--m3-good) 16%, transparent);
        color: var(--m3-good);
      }
      .event-icon-box.unlocked {
        background: color-mix(in srgb, var(--m3-warn) 16%, transparent);
        color: var(--m3-warn);
      }
      .event-icon-box.jammed {
        background: color-mix(in srgb, var(--m3-danger) 18%, transparent);
        color: var(--m3-danger);
      }
      .event-details {
        flex: 1;
        min-width: 0;
      }
      .event-top-line {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 2px;
      }
      .event-door-badge {
        font-size: 11px;
        font-weight: 600;
        padding: 2px 7px;
        border-radius: var(--m3-radius-full);
        background: var(--m3-surface-highest);
        color: var(--m3-on-surface);
      }
      .event-action {
        font-size: 13px;
        font-weight: 600;
      }
      .event-action.locked { color: var(--m3-good); }
      .event-action.unlocked { color: var(--m3-warn); }
      .event-action.jammed { color: var(--m3-danger); }
      .event-sub-line {
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .event-actor {
        font-size: 12px;
        color: var(--m3-on-surface-variant);
        display: flex;
        align-items: center;
        gap: 5px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .event-actor.pin,
      .event-actor.biometric {
        color: var(--m3-on-surface);
        font-weight: 500;
      }
      .event-actor.pin ha-icon,
      .event-actor.biometric ha-icon {
        color: var(--m3-primary);
      }
      .event-time-box {
        text-align: right;
        flex-shrink: 0;
        font-variant-numeric: tabular-nums;
      }
      .event-time-clock {
        font-size: 12px;
        font-weight: 600;
        display: block;
        color: var(--m3-on-surface);
      }
      .event-time-rel {
        font-size: 10px;
        color: var(--m3-on-surface-variant);
        display: block;
        margin-top: 2px;
      }
      .empty-feed {
        font-size: 12px;
        color: var(--m3-on-surface-variant);
        font-style: italic;
        padding: 8px 0;
        text-align: center;
      }

      /* Slots Section */
      .slots-section {
        margin-top: 12px;
      }
      .section-label-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 12px;
      }
      .section-label-text {
        font-size: 11px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        color: var(--m3-on-surface-variant);
      }
      .slots-badge-counter {
        font-size: 12px;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        color: var(--m3-on-surface-variant);
      }
      .slots-badge-counter .divider {
        margin: 0 2px;
      }
      .expand-toggle-btn {
        position: relative;
        overflow: hidden;
        width: 100%;
        margin-top: 12px;
        padding: 10px 14px;
        min-height: 40px;
        border-radius: var(--m3-radius-md);
        border: 1px dashed var(--m3-outline-variant);
        background: transparent;
        color: var(--m3-primary);
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        font-family: inherit;
        font-size: 13px;
        font-weight: 600;
        transition: background var(--m3-effects-fast), border-color var(--m3-effects-fast), transform var(--m3-spatial-fast);
      }
      .expand-toggle-btn:hover {
        background: var(--m3-primary-container);
        border-color: var(--m3-primary);
      }
      .expand-toggle-btn:active {
        transform: scale(0.985);
      }

      /* Slot Grid */
      .grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(140px, 100%), 1fr));
        gap: 12px;
      }
      .slot-card {
        border-radius: var(--m3-radius-inner);
        padding: 15px;
        cursor: pointer;
        transition: border-color var(--m3-effects-fast), background var(--m3-effects-fast), transform var(--m3-spatial-fast), box-shadow var(--m3-effects-fast);
        opacity: 0;
        animation: slideUp var(--m3-effects-default) forwards;
        display: flex;
        flex-direction: column;
        min-height: 126px;
        position: relative;
        overflow: hidden;
      }
      .slot-card:hover {
        transform: translateY(-2px);
        box-shadow: var(--md-sys-elevation-level2, 0 4px 8px rgba(0, 0, 0, 0.1));
      }
      .slot-card:active {
        transform: scale(0.97);
      }
      .slot-card.enabled {
        background: var(--m3-surface);
        border: 1px solid color-mix(in srgb, var(--m3-outline-variant) 55%, transparent);
      }
      .slot-card.enabled:hover {
        border-color: var(--m3-primary);
      }
      .slot-card.disabled {
        background: transparent;
        border: 1px dashed var(--m3-outline-variant);
      }
      .card-header {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        margin-bottom: 12px;
      }
      .icon-box {
        padding: 8px;
        border-radius: var(--m3-radius-full);
        display: flex;
        align-items: center;
        justify-content: center;
        transition: background var(--m3-effects-fast), color var(--m3-effects-fast);
        background: var(--m3-surface-high);
        color: var(--m3-on-surface-variant);
      }
      .icon-box.active {
        background: var(--m3-primary-container);
        color: var(--m3-on-primary-container);
      }
      .icon-box.circle {
        border-radius: var(--m3-radius-full);
        width: 34px;
        height: 34px;
        padding: 0;
        font-weight: 700;
        font-variant-numeric: tabular-nums;
        flex-shrink: 0;
      }
      .slot-number {
        font-size: 12px;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        color: var(--m3-on-surface-variant);
      }
      .card-body {
        margin-bottom: 14px;
      }
      .card-title {
        font-weight: 600;
        font-size: 15px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        margin: 0 0 4px 0;
        color: var(--m3-on-surface-variant);
      }
      .card-title.active {
        color: var(--m3-on-surface);
      }
      .pin-text {
        font-size: 13.5px;
        color: var(--m3-on-surface-variant);
        font-family: monospace;
        font-variant-numeric: tabular-nums;
        margin: 0;
        letter-spacing: 1px;
      }
      .badge-container {
        display: flex;
        gap: 4px;
        margin-top: auto;
        flex-wrap: wrap;
      }
      .badge {
        font-size: 11px;
        padding: 2px 8px;
        border-radius: var(--m3-radius-full);
        font-weight: 600;
        display: flex;
        align-items: center;
        text-transform: uppercase;
        letter-spacing: 0.04em;
      }
      .badge svg {
        margin-right: 4px;
      }
      .badge.offline {
        background: var(--m3-surface-high);
        color: var(--m3-on-surface-variant);
      }
      .badge.success {
        background: color-mix(in srgb, var(--m3-good) 16%, transparent);
        color: var(--m3-good);
      }
      .badge.warning {
        background: color-mix(in srgb, var(--m3-warn) 16%, transparent);
        color: var(--m3-warn);
      }
      .badge.info {
        background: color-mix(in srgb, var(--m3-info) 16%, transparent);
        color: var(--m3-info);
      }
      .engine-badge {
        display: inline-flex;
        align-items: center;
        font-size: 0.68rem;
        font-weight: 700;
        padding: 2px 8px;
        border-radius: var(--m3-radius-full);
        margin-left: 8px;
        letter-spacing: 0.02em;
        vertical-align: middle;
      }
      .engine-badge.native {
        background: color-mix(in srgb, var(--m3-good) 16%, transparent);
        color: var(--m3-good);
        border: 1px solid color-mix(in srgb, var(--m3-good) 32%, transparent);
      }
      .engine-badge.offline {
        background: color-mix(in srgb, var(--m3-danger) 16%, transparent);
        color: var(--m3-danger);
        border: 1px solid color-mix(in srgb, var(--m3-danger) 32%, transparent);
      }
      .sync-btn {
        position: relative;
        overflow: hidden;
        background: var(--m3-surface-high);
        color: var(--m3-on-surface-variant);
        border: 1px solid color-mix(in srgb, var(--m3-outline-variant) 60%, transparent);
        border-radius: var(--m3-radius-full);
        padding: 4px 10px;
        min-height: 34px;
        font-family: inherit;
        font-size: 11.5px;
        font-weight: 600;
        display: inline-flex;
        align-items: center;
        gap: 4px;
        cursor: pointer;
        transition: border-radius var(--m3-spatial-fast), transform var(--m3-spatial-fast), color var(--m3-effects-fast), border-color var(--m3-effects-fast);
      }
      .sync-btn:hover {
        color: var(--m3-primary);
        border-color: var(--m3-primary);
      }
      .sync-btn:active {
        border-radius: var(--m3-radius-sm);
        transform: scale(0.95);
      }

      /* M3 RESPONSIVE MODAL DIALOG / BOTTOM SHEET & BASIC CONFIRM DIALOG */
      dialog.popup-overlay,
      .popup-overlay {
        position: fixed;
        inset: 0;
        width: 100%;
        height: 100%;
        max-width: none;
        max-height: none;
        margin: 0;
        border: none;
        background-color: var(--mdc-dialog-scrim-color, var(--dialog-backdrop-background, rgba(0, 0, 0, 0.32)));
        backdrop-filter: var(--ha-dialog-scrim-backdrop-filter, var(--dialog-backdrop-filter, none));
        -webkit-backdrop-filter: var(--ha-dialog-scrim-backdrop-filter, var(--dialog-backdrop-filter, none));
        color: inherit;
        display: flex;
        justify-content: center;
        align-items: center;
        padding: 16px;
        box-sizing: border-box;
        overflow: visible;
        overscroll-behavior: contain;
        z-index: 9999;
        animation: ha-popup-backdrop-fade-in var(--m3-effects-default) forwards;
        will-change: opacity;
      }
      dialog.popup-overlay:not([open]) {
        display: none;
      }
      dialog.popup-overlay::backdrop {
        background: transparent;
      }
      dialog.popup-overlay.confirm-overlay,
      .popup-overlay.confirm-overlay {
        z-index: 10002;
        align-items: center;
        justify-content: center;
        padding: 16px;
      }
      .popup-overlay.closing {
        animation: ha-popup-backdrop-fade-out var(--m3-effects-fast) forwards;
      }
      .popup-content {
        background-color: var(--ha-dialog-surface-background, var(--md-sys-color-surface-container-high, var(--card-background-color, #ffffff)));
        padding: 16px 18px 20px;
        border-radius: var(--m3-radius-dialog);
        width: 100%;
        max-width: 520px;
        max-height: 90vh;
        max-height: 90dvh;
        overflow: hidden;
        overscroll-behavior: contain;
        touch-action: pan-y;
        color: var(--m3-on-surface);
        display: flex;
        flex-direction: column;
        gap: 10px;
        box-shadow: var(--md-sys-elevation-level3, 0 16px 40px rgba(0, 0, 0, 0.35));
        border: none;
        box-sizing: border-box;
        animation: ha-popup-dialog-in var(--m3-spatial-default) forwards;
        will-change: transform, opacity;
      }
      .popup-content.closing {
        animation: ha-popup-dialog-out var(--m3-effects-fast) forwards;
      }
      .drag-handle {
        display: none;
      }
      .popup-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding-bottom: 10px;
        border-bottom: 1px solid var(--m3-outline-variant);
        flex-shrink: 0;
      }
      .popup-header-left {
        display: flex;
        align-items: center;
        gap: 10px;
        min-width: 0;
      }
      .detail-sheet-body {
        overflow-y: auto;
        flex: 1;
        min-height: 0;
        padding: 4px 2px;
      }
      .popup-header-sub {
        font-size: 12px;
        color: var(--m3-on-surface-variant);
      }
      .popup-header-actions {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-shrink: 0;
      }
      .close-button {
        position: relative;
        overflow: hidden;
        background: transparent;
        border: none;
        width: 40px;
        height: 40px;
        padding: 0;
        cursor: pointer;
        color: var(--m3-on-surface-variant);
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: var(--m3-radius-full);
        flex-shrink: 0;
        transition: border-radius var(--m3-spatial-fast), transform var(--m3-spatial-fast), background var(--m3-effects-fast), color var(--m3-effects-fast);
      }
      .close-button:hover {
        background-color: var(--m3-state-hover);
        color: var(--m3-on-surface);
      }
      .close-button:active {
        background-color: var(--m3-state-press);
        border-radius: var(--m3-radius-md);
        transform: scale(0.92);
      }
      .close-button ha-icon {
        --mdc-icon-size: 20px;
      }
      .header-save-btn {
        position: relative;
        overflow: hidden;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        min-height: 36px;
        padding: 0 14px;
        border-radius: var(--m3-radius-full);
        border: none;
        background: var(--m3-primary);
        color: var(--m3-on-primary);
        font-family: inherit;
        font-size: 13px;
        font-weight: 700;
        cursor: pointer;
        transition: border-radius var(--m3-spatial-fast), transform var(--m3-spatial-fast), opacity var(--m3-effects-fast);
      }
      .header-save-btn:hover { opacity: 0.92; }
      .header-save-btn:active {
        border-radius: var(--m3-radius-sm);
        transform: scale(0.95);
      }
      .modal-scroll-area {
        overflow-y: auto;
        overscroll-behavior: contain;
        -webkit-overflow-scrolling: touch;
        touch-action: pan-y;
        flex: 1 1 auto;
        min-height: 0;
        padding-right: 2px;
      }

      .m3-confirm-dialog {
        background-color: var(--ha-dialog-surface-background, var(--md-sys-color-surface-container-high, var(--card-background-color, #ffffff)));
        color: var(--m3-on-surface);
        border-radius: var(--m3-radius-dialog);
        width: 100%;
        max-width: 340px;
        padding: 24px;
        box-sizing: border-box;
        box-shadow: var(--md-sys-elevation-level3, 0 16px 40px rgba(0, 0, 0, 0.35));
        display: flex;
        flex-direction: column;
        gap: 12px;
        animation: ha-popup-dialog-in var(--m3-spatial-default) forwards;
      }
      .m3-confirm-title {
        margin: 0;
        font-family: var(--ha-font-family-heading, var(--font-family, inherit));
        font-size: var(--md-sys-typescale-headline-small-size, 20px);
        font-weight: var(--md-sys-typescale-headline-small-weight, 600);
        color: var(--m3-on-surface);
      }
      .m3-confirm-body {
        margin: 0;
        font-size: var(--md-sys-typescale-body-medium-size, 14px);
        line-height: 1.45;
        color: var(--m3-on-surface-variant);
      }
      .m3-confirm-actions {
        display: flex;
        justify-content: flex-end;
        align-items: center;
        gap: 8px;
        margin-top: 6px;
      }
      .m3-btn-text {
        position: relative;
        overflow: hidden;
        min-height: 40px;
        padding: 0 16px;
        border-radius: var(--m3-radius-full);
        border: none;
        background: transparent;
        color: var(--m3-primary);
        font-family: inherit;
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
        transition: border-radius var(--m3-spatial-fast), transform var(--m3-spatial-fast), background var(--m3-effects-fast);
      }
      .m3-btn-text:hover { background: var(--m3-state-hover); }
      .m3-btn-text:active { border-radius: var(--m3-radius-sm); transform: scale(0.96); }
      .m3-btn-filled {
        position: relative;
        overflow: hidden;
        min-height: 40px;
        padding: 0 20px;
        border-radius: var(--m3-radius-full);
        border: none;
        background: var(--m3-primary);
        color: var(--m3-on-primary);
        font-family: inherit;
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
        transition: border-radius var(--m3-spatial-fast), transform var(--m3-spatial-fast);
      }
      .m3-btn-filled.danger {
        background: var(--m3-error);
        color: #ffffff;
      }
      .m3-btn-filled:active { border-radius: var(--m3-radius-sm); transform: scale(0.96); }

      @media (max-width: 768px) {
        dialog.popup-overlay:not(.confirm-overlay),
        .popup-overlay:not(.confirm-overlay) {
          align-items: flex-end;
          padding: 0;
        }
        .popup-content {
          width: 100%;
          max-width: 100%;
          max-height: 92vh;
          max-height: 92dvh;
          border-top-left-radius: var(--m3-radius-dialog);
          border-top-right-radius: var(--m3-radius-dialog);
          border-bottom-left-radius: 0;
          border-bottom-right-radius: 0;
          padding-bottom: max(24px, env(safe-area-inset-bottom, 24px));
          animation: ha-popup-sheet-in var(--m3-spatial-default) forwards;
        }
        .popup-content.closing {
          animation: ha-popup-sheet-out var(--m3-effects-fast) forwards;
        }
        .drag-handle {
          display: block;
          width: 32px;
          height: 4px;
          background-color: var(--ha-bottom-sheet-handle-color, var(--m3-on-surface-variant));
          opacity: 0.4;
          border-radius: var(--m3-radius-full);
          margin: -4px auto 10px auto;
          flex-shrink: 0;
        }
      }

      /* Edit View Styles */
      .edit-title {
        margin: 0;
        font-family: var(--ha-font-family-heading, var(--font-family, inherit));
        font-size: var(--md-sys-typescale-title-large-size, 1.15rem);
        font-weight: var(--md-sys-typescale-emphasized-title-large-weight, 600);
        color: var(--ha-dialog-header-title-color, var(--m3-on-surface));
      }
      .edit-status {
        font-size: 12px;
        color: var(--m3-on-surface-variant);
      }
      .edit-status.success {
        color: var(--m3-good);
      }
      .edit-body {
        display: flex;
        flex-direction: column;
        gap: 18px;
        padding-top: 4px;
      }
      .input-group {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .input-label {
        font-size: 12px;
        font-weight: 600;
        color: var(--m3-primary);
        margin-left: 4px;
      }
      .input-wrapper {
        position: relative;
        display: flex;
        align-items: center;
      }
      .icon-absolute {
        position: absolute;
        left: 12px;
        color: var(--m3-on-surface-variant);
        display: flex;
        z-index: 1;
      }
      .custom-input {
        width: 100%;
        min-height: 44px;
        background: transparent;
        color: var(--m3-on-surface);
        border: 1px solid var(--md-sys-color-outline, var(--m3-outline));
        border-radius: 4px;
        padding: 10px 14px 10px 42px;
        font-family: inherit;
        font-size: 15px;
        outline: none;
        box-sizing: border-box;
        transition: border-color var(--m3-effects-fast), box-shadow var(--m3-effects-fast), background var(--m3-effects-fast);
      }
      .custom-input:focus {
        border-color: var(--m3-primary);
        box-shadow: inset 0 0 0 1px var(--m3-primary);
        background: transparent;
      }
      .custom-input[type="number"] {
        padding: 10px 14px;
      }
      .pin-input {
        font-family: monospace;
        font-variant-numeric: tabular-nums;
        letter-spacing: 2px;
      }
      .icon-button {
        position: relative;
        overflow: hidden;
        background: var(--m3-surface-high);
        border: 1px solid color-mix(in srgb, var(--m3-outline-variant) 65%, transparent);
        border-radius: var(--m3-radius-full);
        width: 44px;
        height: 44px;
        display: flex;
        align-items: center;
        justify-content: center;
        color: var(--m3-on-surface-variant);
        cursor: pointer;
        flex-shrink: 0;
        transition: border-radius var(--m3-spatial-fast), transform var(--m3-spatial-fast), background var(--m3-effects-fast), color var(--m3-effects-fast);
      }
      .icon-button:hover {
        background: var(--m3-surface-highest);
        color: var(--m3-primary);
      }
      .icon-button:active {
        border-radius: var(--m3-radius-md);
        transform: scale(0.92);
      }
      .custom-select {
        width: 100%;
        min-height: 44px;
        background-color: transparent;
        color: var(--m3-on-surface);
        border: 1px solid var(--md-sys-color-outline, var(--m3-outline));
        border-radius: 4px;
        padding: 10px 32px 10px 14px;
        font-family: inherit;
        font-size: 15px;
        outline: none;
        appearance: none;
        box-sizing: border-box;
        transition: border-color var(--m3-effects-fast), box-shadow var(--m3-effects-fast);
        background-image: url("data:image/svg+xml;charset=US-ASCII,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22292.4%22%20height%3D%22292.4%22%3E%3Cpath%20fill%3D%22gray%22%20d%3D%22M287%2069.4a17.6%2017.6%200%200%200-13-5.4H18.4c-5%200-9.3%201.8-12.9%205.4A17.6%2017.6%200%200%200%200%2082.2c0%205%201.8%209.3%205.4%2012.9l128%20127.9c3.6%203.6%207.8%205.4%2012.8%205.4s9.2-1.8%2012.8-5.4L287%2095c3.5-3.5%205.4-7.8%205.4-12.8%200-5-1.9-9.2-5.5-12.8z%22%2F%3E%3C%2Fsvg%3E");
        background-repeat: no-repeat;
        background-position: right 12px top 50%;
        background-size: 10px;
      }
      .custom-select:focus {
        border-color: var(--m3-primary);
        box-shadow: inset 0 0 0 1px var(--m3-primary);
      }
      .settings-list {
        border-radius: var(--m3-radius-lg);
        border: 1px solid color-mix(in srgb, var(--m3-outline-variant) 55%, transparent);
        background: var(--m3-surface);
        overflow: hidden;
      }
      .toggle-row {
        position: relative;
        overflow: hidden;
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 12px;
        min-height: 48px;
        padding: 12px 16px;
        background: transparent;
        cursor: pointer;
        border-bottom: 1px solid color-mix(in srgb, var(--m3-outline-variant) 50%, transparent);
        transition: background var(--m3-effects-fast);
      }
      .toggle-row:hover {
        background: var(--m3-state-hover);
      }
      .toggle-row.no-border {
        border-bottom: none;
      }
      .toggle-row.no-pad {
        padding-left: 0;
        padding-right: 0;
      }
      .toggle-info {
        display: flex;
        align-items: center;
        gap: 14px;
        min-width: 0;
      }
      .toggle-title {
        font-size: 15px;
        font-weight: 600;
        color: var(--m3-on-surface);
      }
      .toggle-desc {
        font-size: 12px;
        color: var(--m3-on-surface-variant);
      }

      /* M3 Expressive Switch (52x32 track, 2px outline off, 16->24->28 thumb spring morph) */
      .toggle-switch {
        width: 52px;
        height: 32px;
        background: var(--m3-surface-highest);
        border: 2px solid var(--md-sys-color-outline, var(--m3-outline));
        border-radius: var(--m3-radius-full);
        position: relative;
        transition: background var(--m3-effects-fast), border-color var(--m3-effects-fast);
        box-sizing: border-box;
        flex-shrink: 0;
      }
      .toggle-switch.active {
        background: var(--m3-primary);
        border-color: var(--m3-primary);
      }
      .toggle-knob {
        width: 16px;
        height: 16px;
        background: var(--md-sys-color-outline, var(--m3-outline));
        border-radius: var(--m3-radius-full);
        position: absolute;
        top: 50%;
        left: 6px;
        transform: translateY(-50%);
        transition: width var(--m3-spatial-fast), height var(--m3-spatial-fast), left var(--m3-spatial-fast), background var(--m3-effects-fast);
      }
      .toggle-knob.active {
        width: 24px;
        height: 24px;
        background: var(--m3-on-primary);
        left: calc(100% - 26px);
      }
      .toggle-row:active .toggle-knob,
      .toggle-switch:active .toggle-knob {
        width: 28px;
        height: 28px;
        left: 0px;
      }
      .toggle-row:active .toggle-knob.active,
      .toggle-switch:active .toggle-knob.active {
        width: 28px;
        height: 28px;
        left: calc(100% - 28px);
      }

      .section {
        background: var(--m3-surface);
        border-radius: var(--m3-radius-lg);
        border: 1px solid color-mix(in srgb, var(--m3-outline-variant) 55%, transparent);
        overflow: hidden;
      }
      .section-header {
        position: relative;
        overflow: hidden;
        padding: 14px 16px;
        min-height: 48px;
        box-sizing: border-box;
        display: flex;
        justify-content: space-between;
        align-items: center;
        cursor: pointer;
        background: var(--m3-surface-high);
        border-bottom: 1px solid transparent;
        transition: background var(--m3-effects-fast);
      }
      .section-header:hover {
        background: var(--m3-surface-highest);
      }
      .section-header.open {
        border-bottom-color: color-mix(in srgb, var(--m3-outline-variant) 55%, transparent);
      }
      .section-title {
        display: flex;
        align-items: center;
        gap: 12px;
        font-size: 14px;
        font-weight: 600;
        color: var(--m3-on-surface);
      }
      .section-chevron {
        color: var(--m3-on-surface-variant);
        transition: transform var(--m3-spatial-fast);
      }
      .section-content-wrapper {
        overflow: hidden;
        transition: all var(--m3-effects-default);
      }
      .section-content {
        padding: 14px 16px;
        display: flex;
        flex-direction: column;
        gap: 14px;
      }
      .inline-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 12px;
      }
      .time-input {
        padding-left: 14px;
      }

      .day-chips {
        display: flex;
        justify-content: space-between;
        gap: 6px;
      }
      .day-chip {
        position: relative;
        overflow: hidden;
        flex: 1;
        min-width: 0;
        aspect-ratio: 1;
        min-height: 36px;
        max-height: 44px;
        border-radius: var(--m3-radius-full);
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 13px;
        font-weight: 700;
        cursor: pointer;
        background: var(--m3-surface-high);
        color: var(--m3-on-surface-variant);
        border: 1px solid color-mix(in srgb, var(--m3-outline-variant) 65%, transparent);
        transition: border-radius var(--m3-spatial-fast), transform var(--m3-spatial-fast), background var(--m3-effects-fast), color var(--m3-effects-fast);
      }
      .day-chip:active {
        border-radius: var(--m3-radius-sm);
        transform: scale(0.92);
      }
      .day-chip.selected {
        background: var(--m3-primary);
        color: var(--m3-on-primary);
        border-color: var(--m3-primary);
      }

      /* M3E Connected Button Groups */
      .connected-btn-group {
        display: flex;
        gap: 2px;
        background: transparent;
        width: 100%;
      }
      .connected-btn-group.presets-group {
        flex-wrap: wrap;
      }
      .connected-btn {
        position: relative;
        overflow: hidden;
        flex: 1 1 0;
        min-width: 0;
        min-height: 38px;
        padding: 6px 10px;
        border-radius: 8px;
        border: 1px solid color-mix(in srgb, var(--m3-outline-variant) 70%, transparent);
        background: var(--m3-surface-high);
        color: var(--m3-on-surface-variant);
        font-family: inherit;
        font-size: 13px;
        font-weight: 600;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: border-radius var(--m3-spatial-fast), transform var(--m3-spatial-fast), background var(--m3-effects-fast), color var(--m3-effects-fast), border-color var(--m3-effects-fast);
      }
      .presets-group .connected-btn {
        flex: 1 1 auto;
        min-height: 34px;
        font-size: 12px;
        padding: 5px 10px;
      }
      .connected-btn:first-child {
        border-top-left-radius: 9999px;
        border-bottom-left-radius: 9999px;
      }
      .connected-btn:last-child {
        border-top-right-radius: 9999px;
        border-bottom-right-radius: 9999px;
      }
      .connected-btn:hover:not(:disabled) {
        background: var(--m3-state-hover);
      }
      .connected-btn:active:not(:disabled) {
        transform: scale(0.96);
      }
      .connected-btn.active {
        background: var(--m3-primary);
        color: var(--m3-on-primary);
        border-color: var(--m3-primary);
        border-radius: 9999px;
      }
      .connected-btn:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }

      .footer-actions {
        padding: 18px 0 4px;
        display: flex;
        gap: 12px;
      }
      .button-primary,
      .button-danger,
      .button-outline {
        position: relative;
        overflow: hidden;
        padding: 10px 20px;
        min-height: 40px;
        border-radius: var(--m3-radius-full);
        font-family: inherit;
        font-weight: 600;
        font-size: 14px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        cursor: pointer;
        flex: 1;
        transition: border-radius var(--m3-spatial-fast), transform var(--m3-spatial-fast), background var(--m3-effects-fast), opacity var(--m3-effects-fast);
      }
      .timer-cancel-chip {
        flex: 0 0 auto;
        width: auto;
        white-space: nowrap;
        min-height: 32px;
        height: 32px;
        border-radius: var(--m3-radius-full);
        padding: 0 12px;
        font-size: 11px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.5px;
        color: var(--m3-error);
        border-color: color-mix(in srgb, var(--m3-error) 45%, transparent);
      }
      @media (max-width: 400px) {
        .day-chips {
          gap: 4px;
        }
        .day-chip {
          font-size: 12px;
        }
        .view {
          padding: 12px;
        }
        .popup-content {
          padding: 14px 14px 18px;
        }
      }
      .button-primary:active,
      .button-danger:active,
      .button-outline:active {
        border-radius: var(--m3-radius-sm);
        transform: scale(0.96);
      }
      .button-primary {
        background: var(--m3-primary);
        color: var(--m3-on-primary);
        border: none;
        box-shadow: var(--md-sys-elevation-level1, 0 2px 4px rgba(0, 0, 0, 0.2));
      }
      .button-primary:hover {
        opacity: 0.92;
      }
      .button-danger {
        background: var(--m3-error-container);
        color: var(--m3-on-error-container);
        border: 1px solid color-mix(in srgb, var(--m3-error) 35%, transparent);
      }
      .button-danger:hover {
        background: color-mix(in srgb, var(--m3-error) 24%, transparent);
      }
      .button-outline {
        background: transparent;
        color: var(--m3-primary);
        border: 1px solid color-mix(in srgb, var(--m3-outline-variant) 75%, transparent);
      }
      .button-outline:hover {
        background: var(--m3-primary-container);
      }

      @keyframes ha-popup-backdrop-fade-in { from { opacity: 0; } to { opacity: 1; } }
      @keyframes ha-popup-backdrop-fade-out { from { opacity: 1; } to { opacity: 0; } }
      @keyframes ha-popup-dialog-in { from { opacity: 0; transform: translateY(20px) scale(0.96); } to { opacity: 1; transform: translateY(0) scale(1); } }
      @keyframes ha-popup-dialog-out { from { opacity: 1; transform: translateY(0) scale(1); } to { opacity: 0; transform: translateY(12px) scale(0.97); } }
      @keyframes ha-popup-sheet-in { from { transform: translateY(100%); opacity: 0.5; } to { transform: translateY(0); opacity: 1; } }
      @keyframes ha-popup-sheet-out { from { transform: translateY(0); opacity: 1; } to { transform: translateY(100%); opacity: 0; } }
      @keyframes slideUp {
        from { opacity: 0; transform: translateY(10px); }
        to { opacity: 1; transform: translateY(0); }
      }
      @keyframes fadeIn {
        from { opacity: 0; }
        to { opacity: 1; }
      }
      @keyframes pulseWarning {
        0%, 100% { opacity: 1; transform: scale(1); }
        50% { opacity: 0.8; transform: scale(0.98); }
      }
      @keyframes spin {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
      }

      @media (prefers-reduced-motion: reduce) {
        *,
        *::before,
        *::after {
          animation-duration: 0.01ms !important;
          animation-iteration-count: 1 !important;
          transition-duration: 0.01ms !important;
        }
      }
    `;
  }
}

// --- VISUAL EDITOR ---
class PassableLockManagerCardEditor extends LitElement {
  static properties = {
    hass: { attribute: false },
    _config: { state: true },
    _expandedSections: { state: true },
    _expandedLocks: { state: true },
    _users: { state: true },
  };

  constructor() {
    super();
    this._expandedSections = {
      header: true,
      doors: true,
      timeline: true,
      security: false,
      slots: false,
    };
    this._expandedLocks = {};
    this._users = [];
  }

  connectedCallback() {
    super.connectedCallback();
    this._fetchUsers();
  }

  async _fetchUsers() {
    if (this.hass && this.hass.user && this.hass.user.is_admin) {
      try {
        const users = await this.hass.connection.sendMessagePromise({
          type: "config/auth/list",
        });
        this._users = users.map((u) => ({ label: u.name, value: u.id }));
        this.requestUpdate();
      } catch (e) {
        console.error("Failed to fetch users", e);
      }
    }
  }

  setConfig(config) {
    this._config = config;
  }

  _fireConfigChange() {
    this.dispatchEvent(
      new CustomEvent("config-changed", {
        detail: { config: this._config },
        bubbles: true,
        composed: true,
      })
    );
  }

  _toggleSection(section, ev) {
    if (ev) ev.stopPropagation();
    this._expandedSections = {
      ...this._expandedSections,
      [section]: !this._expandedSections[section],
    };
    this.requestUpdate();
  }

  _toggleLockItem(index, ev) {
    if (ev) ev.stopPropagation();
    this._expandedLocks = {
      ...this._expandedLocks,
      [index]: !this._expandedLocks[index],
    };
    this.requestUpdate();
  }

  _updateConfigValue(key, value) {
    if (!this._config) return;
    const newConfig = { ...this._config };
    if (value === undefined || value === "" || value === null) {
      delete newConfig[key];
    } else {
      newConfig[key] = value;
    }
    this._config = newConfig;
    this._fireConfigChange();
  }

  _addLock(ev) {
    if (ev) {
      ev.stopPropagation();
      ev.preventDefault();
    }
    const currentLocks = this._config?.locks ? [...this._config.locks] : [];
    const newLock = { entity: "", name: "", battery: "", jammed: "" };
    currentLocks.push(newLock);
    this._config = { ...this._config, locks: currentLocks };
    this._expandedLocks = {
      ...this._expandedLocks,
      [currentLocks.length - 1]: true,
    };
    this.requestUpdate();
    this._fireConfigChange();
  }

  _removeLock(index, ev) {
    if (ev) {
      ev.stopPropagation();
      ev.preventDefault();
    }
    const currentLocks = this._config?.locks ? [...this._config.locks] : [];
    currentLocks.splice(index, 1);
    this._config = { ...this._config, locks: currentLocks };
    this.requestUpdate();
    this._fireConfigChange();
  }

  _updateLockField(index, field, value) {
    const currentLocks = this._config?.locks ? [...this._config.locks] : [];
    let lockObj = currentLocks[index];
    if (typeof lockObj === "string") {
      lockObj = { entity: lockObj };
    }
    lockObj = { ...lockObj };
    if (value === undefined || value === "" || value === null) {
      delete lockObj[field];
    } else {
      lockObj[field] = value;
    }
    currentLocks[index] = lockObj;
    this._config = { ...this._config, locks: currentLocks };
    this.requestUpdate();
    this._fireConfigChange();
  }

  static get styles() {
    return css`
      :host {
        display: block;
        box-sizing: border-box;
        width: 100%;
        font-family: var(--ha-font-family-body, var(--font-family, inherit));
      }
      .editor-container {
        padding: 8px 0;
        color: var(--md-sys-color-on-surface, var(--primary-text-color));
        display: flex;
        flex-direction: column;
        gap: 14px;
        box-sizing: border-box;
        width: 100%;
        overflow: hidden;
      }
      .editor-section {
        border: 1px solid var(--md-sys-color-outline-variant, var(--divider-color, rgba(128, 128, 128, 0.18)));
        border-radius: var(--md-sys-shape-corner-large, 16px);
        overflow: hidden;
        background: var(--md-sys-color-surface-container, rgba(128, 128, 128, 0.08));
        box-sizing: border-box;
        width: 100%;
      }
      .editor-section-header {
        padding: 12px 16px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        cursor: pointer;
        user-select: none;
        background: var(--md-sys-color-surface-container-high, rgba(128, 128, 128, 0.12));
        border-bottom: 1px solid transparent;
        box-sizing: border-box;
      }
      .editor-section-header.open {
        border-bottom-color: var(--md-sys-color-outline-variant, var(--divider-color, rgba(128, 128, 128, 0.18)));
      }
      .section-title {
        display: flex;
        align-items: center;
        gap: 8px;
        font-family: var(--ha-font-family-heading, var(--font-family, inherit));
        font-size: 0.95rem;
        font-weight: 600;
        color: var(--md-sys-color-on-surface, var(--primary-text-color));
      }
      .section-body {
        padding: 14px;
        display: flex;
        flex-direction: column;
        gap: 14px;
        box-sizing: border-box;
        width: 100%;
      }
      .lock-item-card {
        border: 1px solid var(--md-sys-color-outline-variant, var(--divider-color, rgba(128, 128, 128, 0.18)));
        border-radius: var(--md-sys-shape-corner-medium, 12px);
        padding: 12px;
        margin-bottom: 8px;
        background: var(--md-sys-color-surface-container-high, rgba(128, 128, 128, 0.08));
        box-sizing: border-box;
        width: 100%;
        overflow: hidden;
      }
      .lock-item-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        cursor: pointer;
      }
      .lock-item-title {
        font-weight: 600;
        font-size: 13px;
        color: var(--md-sys-color-on-surface, var(--primary-text-color));
      }
      .lock-item-actions {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .delete-btn {
        cursor: pointer;
        color: var(--md-sys-color-error, var(--error-color, #dc2626));
        padding: 6px;
      }
      .add-button {
        display: flex;
        align-items: center;
        gap: 6px;
        background: transparent;
        color: var(--md-sys-color-primary, var(--primary-color));
        border: 1px dashed var(--md-sys-color-primary, var(--primary-color));
        border-radius: var(--m3-radius-full, 9999px);
        padding: 10px;
        min-height: 40px;
        width: 100%;
        cursor: pointer;
        justify-content: center;
        font-family: inherit;
        font-weight: 600;
        font-size: 13px;
        transition: background var(--md-sys-motion-expressive-effects-fast, 150ms ease);
        box-sizing: border-box;
      }
      .add-button:hover {
        background: var(--md-sys-color-primary-container, color-mix(in srgb, var(--primary-color, #03a9f4) 14%, transparent));
      }
      .add-button:focus-visible {
        outline: var(--wa-focus-ring, 3px solid var(--md-sys-color-secondary, var(--primary-color)));
        outline-offset: 2px;
      }
      .help-text {
        font-size: 12px;
        color: var(--md-sys-color-on-surface-variant, var(--secondary-text-color));
        margin: 0;
      }
      ha-selector {
        width: 100%;
        box-sizing: border-box;
      }
      .field-col {
        display: flex;
        flex-direction: column;
        gap: 6px;
        width: 100%;
      }
      .field-label {
        font-size: 12px;
        font-weight: 600;
        color: var(--md-sys-color-on-surface-variant, var(--secondary-text-color));
      }
      .input-select {
        width: 100%;
        padding: 10px 12px;
        border-radius: 10px;
        border: 1px solid var(--md-sys-color-outline-variant, var(--divider-color, rgba(128, 128, 128, 0.25)));
        background: var(--md-sys-color-surface-container-highest, var(--card-background-color, #fff));
        color: var(--md-sys-color-on-surface, var(--primary-text-color));
        font-family: inherit;
        font-size: 14px;
        box-sizing: border-box;
      }
    `;
  }

  render() {
    if (!this.hass || !this._config) return html``;

    const locks = this._config.locks || [];

    const renderHeader = (id, title, extraBtn) => html`
      <div
        class="editor-section-header ${this._expandedSections[id] ? "open" : ""}"
        @click=${(ev) => this._toggleSection(id, ev)}
      >
        <div class="section-title">
          <ha-icon
            icon="${this._expandedSections[id]
              ? "mdi:chevron-down"
              : "mdi:chevron-right"}"
          ></ha-icon>
          <span>${title}</span>
        </div>
        ${extraBtn || ""}
      </div>
    `;

    return html`
      <div class="editor-container">
        <!-- 1. CARD HEADER SETTINGS -->
        <div class="editor-section">
          ${renderHeader("header", "Card Header & Info")}
          <div
            class="section-body"
            style="display: ${this._expandedSections.header
              ? "flex"
              : "none"};"
          >
            <ha-selector
              .hass=${this.hass}
              .selector=${{ text: {} }}
              .value=${this._config.title || "Entry Door Locks & Access"}
              .label=${"Card Title"}
              @value-changed=${(e) =>
                this._updateConfigValue("title", e.detail.value)}
            ></ha-selector>

            <ha-selector
              .hass=${this.hass}
              .selector=${{ text: {} }}
              .value=${this._config.subtitle || "Smart Lock Command Center"}
              .label=${"Card Subtitle"}
              @value-changed=${(e) =>
                this._updateConfigValue("subtitle", e.detail.value)}
            ></ha-selector>

            <div class="field-col">
              <label class="field-label">Item Click Behavior</label>
              <select
                class="input-select"
                .value=${this._config.detail_mode === "popup" ? "popup" : "expand"}
                @change=${(e) =>
                  this._updateConfigValue("detail_mode", e.target.value)}
              >
                <option value="expand">Expand Inline (Best for Phones)</option>
                <option value="popup">Open Popup (Best for Wall Dashboards)</option>
              </select>
            </div>
          </div>
        </div>

        <!-- 2. DOOR LOCKS & DIAGNOSTICS -->
        <div class="editor-section">
          ${renderHeader(
            "doors",
            `Door Locks & Controls (${locks.length})`
          )}
          <div
            class="section-body"
            style="display: ${this._expandedSections.doors ? "flex" : "none"};"
          >
            <ha-selector
              .hass=${this.hass}
              .selector=${{ boolean: {} }}
              .value=${this._config.show_lock_all !== false}
              .label=${"Show 'Lock All' Quick Action Button"}
              @value-changed=${(e) =>
                this._updateConfigValue("show_lock_all", e.detail.value)}
            ></ha-selector>

            <p class="help-text">
              Configure smart lock entities and optional battery/jammed diagnostics sensors.
            </p>

            ${locks.map((lockItem, index) => {
              const lockObj =
                typeof lockItem === "string" ? { entity: lockItem } : lockItem;
              const isExp = this._expandedLocks[index] !== false;
              const lockTitle =
                lockObj.name ||
                lockObj.entity ||
                `Door Lock ${index + 1}`;

              return html`
                <div class="lock-item-card">
                  <div
                    class="lock-item-header"
                    @click=${(ev) => this._toggleLockItem(index, ev)}
                  >
                    <div style="display: flex; align-items: center; gap: 6px;">
                      <ha-icon
                        icon="${isExp
                          ? "mdi:chevron-down"
                          : "mdi:chevron-right"}"
                      ></ha-icon>
                      <span class="lock-item-title">${lockTitle}</span>
                    </div>
                    <div
                      class="lock-item-actions"
                      @click=${(e) => e.stopPropagation()}
                    >
                      <ha-icon
                        class="delete-btn"
                        icon="mdi:delete"
                        @click=${(ev) => this._removeLock(index, ev)}
                        title="Remove door lock"
                      ></ha-icon>
                    </div>
                  </div>

                  <div
                    style="display: ${isExp
                      ? "flex"
                      : "none"}; flex-direction: column; gap: 12px; margin-top: 12px;"
                  >
                    <ha-selector
                      .hass=${this.hass}
                      .selector=${{ entity: { domain: "lock" } }}
                      .value=${lockObj.entity || ""}
                      .label=${"Lock Entity (Required)"}
                      @value-changed=${(e) =>
                        this._updateLockField(index, "entity", e.detail.value)}
                    ></ha-selector>

                    <ha-selector
                      .hass=${this.hass}
                      .selector=${{ text: {} }}
                      .value=${lockObj.name || ""}
                      .label=${"Custom Name (Optional)"}
                      @value-changed=${(e) =>
                        this._updateLockField(index, "name", e.detail.value)}
                    ></ha-selector>

                    <ha-selector
                      .hass=${this.hass}
                      .selector=${{ entity: { domain: "sensor" } }}
                      .value=${lockObj.battery || ""}
                      .label=${"Battery Sensor (Optional)"}
                      @value-changed=${(e) =>
                        this._updateLockField(
                          index,
                          "battery",
                          e.detail.value
                        )}
                    ></ha-selector>

                    <ha-selector
                      .hass=${this.hass}
                      .selector=${{ entity: { domain: "binary_sensor" } }}
                      .value=${lockObj.jammed || ""}
                      .label=${"Jammed Sensor (Optional)"}
                      @value-changed=${(e) =>
                        this._updateLockField(index, "jammed", e.detail.value)}
                    ></ha-selector>
                  </div>
                </div>
              `;
            })}

            <button class="add-button" @click=${(ev) => this._addLock(ev)}>
              <ha-icon icon="mdi:plus"></ha-icon>
              <span>Add Door Lock</span>
            </button>
          </div>
        </div>

        <!-- 3. ACTIVITY TIMELINE & HISTORY -->
        <div class="editor-section">
          ${renderHeader("timeline", "Activity Timeline & History Feed")}
          <div
            class="section-body"
            style="display: ${this._expandedSections.timeline
              ? "flex"
              : "none"};"
          >
            <ha-selector
              .hass=${this.hass}
              .selector=${{ boolean: {} }}
              .value=${this._config.show_timeline !== false}
              .label=${"Show 24-Hour Activity Timeline Bar"}
              @value-changed=${(e) =>
                this._updateConfigValue("show_timeline", e.detail.value)}
            ></ha-selector>

            <ha-selector
              .hass=${this.hass}
              .selector=${{ boolean: {} }}
              .value=${this._config.default_expand_activity || false}
              .label=${"Expand Activity Log Details by Default"}
              @value-changed=${(e) =>
                this._updateConfigValue("default_expand_activity", e.detail.value)}
            ></ha-selector>

            <ha-selector
              .hass=${this.hass}
              .selector=${{ number: { min: 6, max: 72, step: 6, mode: "box" } }}
              .value=${this._config.timeline_hours !== undefined
                ? this._config.timeline_hours
                : 24}
              .label=${"Timeline Timeframe Window (Hours)"}
              @value-changed=${(e) =>
                this._updateConfigValue("timeline_hours", e.detail.value)}
            ></ha-selector>

            <ha-selector
              .hass=${this.hass}
              .selector=${{ number: { min: 3, max: 30, step: 1, mode: "box" } }}
              .value=${this._config.max_events !== undefined
                ? this._config.max_events
                : 10}
              .label=${"Maximum Recent Events in Feed"}
              @value-changed=${(e) =>
                this._updateConfigValue("max_events", e.detail.value)}
            ></ha-selector>
          </div>
        </div>

        <!-- 4. ACCESS CONTROL & ROLE PERMISSIONS -->
        <div class="editor-section">
          ${renderHeader("security", "Security & Access Permissions (RBAC)")}
          <div
            class="section-body"
            style="display: ${this._expandedSections.security
              ? "flex"
              : "none"};"
          >
            <p class="help-text">
              Restrict PIN Code & Schedule management to specific users. Non-admin users will only see the Door Controls and Timeline sections.
            </p>

            <ha-selector
              .hass=${this.hass}
              .selector=${{
                select: {
                  multiple: true,
                  custom_value: true,
                  options: this._users || [],
                },
              }}
              .value=${this._config.admin_users || []}
              .label=${"Admin User IDs with PIN Management Access"}
              @value-changed=${(e) =>
                this._updateConfigValue("admin_users", e.detail.value)}
            ></ha-selector>

            <ha-selector
              .hass=${this.hass}
              .selector=${{ boolean: {} }}
              .value=${this._config.require_admin || false}
              .label=${"Require Administrator Role (Alternative to specific users)"}
              @value-changed=${(e) =>
                this._updateConfigValue("require_admin", e.detail.value)}
            ></ha-selector>
          </div>
        </div>

        <!-- 5. PIN CODE & SLOT MANAGEMENT -->
        <div class="editor-section">
          ${renderHeader("slots", "PIN Code Slots & Automation")}
          <div
            class="section-body"
            style="display: ${this._expandedSections.slots
              ? "flex"
              : "none"};"
          >
            <ha-selector
              .hass=${this.hass}
              .selector=${{ boolean: {} }}
              .value=${this._config.collapse_inactive_slots !== false}
              .label=${"Collapse Inactive & Empty Slots (Show 1-Tap Expander)"}
              @value-changed=${(e) =>
                this._updateConfigValue(
                  "collapse_inactive_slots",
                  e.detail.value
                )}
            ></ha-selector>

            <ha-selector
              .hass=${this.hass}
              .selector=${{ number: { min: 1, max: 30, mode: "box" } }}
              .value=${this._config.slots !== undefined
                ? this._config.slots
                : 10}
              .label=${"Total Code Slots"}
              @value-changed=${(e) =>
                this._updateConfigValue("slots", e.detail.value)}
            ></ha-selector>
          </div>
        </div>
      </div>
    `;
  }
}

// --- ELEMENT REGISTRATION ---
if (!customElements.get("passable-lock-manager-card-editor")) {
  customElements.define(
    "passable-lock-manager-card-editor",
    PassableLockManagerCardEditor
  );
}
if (!customElements.get("lock-manager-card-editor")) {
  class LegacyLockManagerCardEditor extends PassableLockManagerCardEditor {}
  customElements.define(
    "lock-manager-card-editor",
    LegacyLockManagerCardEditor
  );
}

PassableLockManagerCard.getConfigElement = () =>
  document.createElement("passable-lock-manager-card-editor");

if (!customElements.get("passable-lock-manager-card")) {
  customElements.define(
    "passable-lock-manager-card",
    PassableLockManagerCard
  );
}
if (!customElements.get("lock-manager-card")) {
  class LegacyLockManagerCard extends PassableLockManagerCard {}
  customElements.define("lock-manager-card", LegacyLockManagerCard);
}

window.customCards = window.customCards || [];
window.customCards.push({
  type: "passable-lock-manager-card",
  name: "Passable Lock Manager Card",
  preview: true,
  description:
    "Unified smart lock command center with live door toggles, 24h activity timeline, battery & jammed diagnostics, and slot PIN management.",
  documentationURL: "https://github.com/GBear09/passable-lock-manager-card",
});
