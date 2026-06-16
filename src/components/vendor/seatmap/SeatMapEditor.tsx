/**
 * SeatMapEditor — the full studio editor for a single map.
 *
 * Owns the live map, undo/redo history (commit-based, with light coalescing for
 * rapid field edits + a single entry per drag), selection, view, tool, and a
 * debounced autosave to localStorage. Renders the toolbar, the SVG canvas, and the
 * inspector (persistent aside on desktop, bottom sheet on phones). Keyboard shortcuts
 * mirror common design tools (V/H/R/T/Z/O/L/E, space-to-pan, ⌘Z, ⌘D, arrows, delete).
 */
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { ResponsiveConfirm } from "@/components/vendor/ResponsiveModal";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/useMediaQuery";
import { useOrganizer } from "@/contexts/OrganizerContext";
import { useVenues } from "@/contexts/VenuesContext";
import { cn } from "@/lib/utils";
import {
  createElement,
  defaultCategory,
  exportSeatMapJson,
  saveSeatMap,
  uid,
  worldAABB,
  type PriceCategory,
  type SeatMap,
  type SeatMapElement,
  type ToolId,
  type View,
} from "@/lib/seatMap";
import { SeatMapCanvas, type SeatMapCanvasHandle } from "./SeatMapCanvas";
import { SeatMapInspector } from "./SeatMapInspector";
import { SeatMapChat } from "./SeatMapChat";
import {
  Armchair,
  Boxes,
  ChevronLeft,
  CircleDot,
  Copy,
  Download,
  Eraser,
  Frame,
  Grid3x3,
  Hand,
  Magnet,
  Maximize2,
  Minimize2,
  Minus,
  MousePointer2,
  PanelRight,
  PanelRightClose,
  Pencil,
  Plus,
  Redo2,
  RotateCw,
  Save,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
  Type,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

// Cursor tools — always available, shown as small icon buttons.
const MOVE_TOOLS: { id: ToolId; icon: typeof Armchair; label: string }[] = [
  { id: "select", icon: MousePointer2, label: "Select (V) — click things to move & edit" },
  { id: "pan", icon: Hand, label: "Pan (H · or hold Space) — drag to slide the floor" },
];

// The things you place on the floor — shown as big labelled buttons so it's obvious what each does.
const ADD_TOOLS: { id: ToolId; icon: typeof Armchair; label: string; hint: string }[] = [
  { id: "seatRows", icon: Armchair, label: "Seats", hint: "rows of numbered seats" },
  { id: "table", icon: CircleDot, label: "Table", hint: "a round or banquet table" },
  { id: "zone", icon: Boxes, label: "Standing", hint: "a general-admission area" },
  { id: "object", icon: Square, label: "Stage", hint: "a stage, bar, door or object" },
  { id: "label", icon: Type, label: "Text", hint: "a text label" },
];

const ADD_TOOL_IDS = new Set<ToolId>(ADD_TOOLS.map((t) => t.id));
const ADD_LABEL: Record<string, string> = Object.fromEntries(ADD_TOOLS.map((t) => [t.id, t.label]));

const KEY_TO_TOOL: Record<string, ToolId> = {
  v: "select",
  h: "pan",
  r: "seatRows",
  t: "table",
  z: "zone",
  o: "object",
  l: "label",
  e: "aisle",
};

function clone<T>(value: T): T {
  if (typeof structuredClone === "function") return structuredClone(value);
  return JSON.parse(JSON.stringify(value));
}

async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error("Could not read file"));
    r.readAsDataURL(file);
  });
}

export function SeatMapEditor({ initialMap, onBack, autoChat }: { initialMap: SeatMap; onBack: () => void; autoChat?: boolean }) {
  const { toast } = useToast();
  const isMobile = useIsMobile();
  const { can } = useOrganizer();
  const canEdit = can("events", "edit");
  const { venues } = useVenues();

  const [map, setMap] = useState<SeatMap>(initialMap);
  const mapRef = useRef(map);
  mapRef.current = map;
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const selRef = useRef(selectedIds);
  selRef.current = selectedIds;
  const [tool, setTool] = useState<ToolId>("select");
  const toolRef = useRef(tool);
  toolRef.current = tool;
  const [view, setView] = useState<View>({ scale: 1, tx: 40, ty: 40 });
  const [snap, setSnap] = useState(true);
  const [showGrid, setShowGrid] = useState(true);
  const [spaceHeld, setSpaceHeld] = useState(false);
  const [mobilePanel, setMobilePanel] = useState(false);
  const [chatOpen, setChatOpen] = useState(!!autoChat && canEdit);
  const [confirmClear, setConfirmClear] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const fsRef = useRef(fullscreen);
  fsRef.current = fullscreen;
  // Desktop contextual panel: shown when something is selected, or when map settings are pinned open.
  const [mapSettingsOpen, setMapSettingsOpen] = useState(false);
  // On-canvas quick-edit pen (desktop hover).
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [quickEditId, setQuickEditId] = useState<string | null>(null);
  const hoverClear = useRef<number | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<SeatMapCanvasHandle>(null);

  const isAddTool = ADD_TOOL_IDS.has(tool);
  const panelOpen = selectedIds.length > 0 || mapSettingsOpen;
  const quickRef = useRef(quickEditId);
  quickRef.current = quickEditId;

  // history
  const past = useRef<SeatMap[]>([]);
  const future = useRef<SeatMap[]>([]);
  const liveUndo = useRef<SeatMap | null>(null);
  const coalesce = useRef<{ key: string; t: number } | null>(null);
  const [, force] = useReducer((x: number) => x + 1, 0);

  // save status
  const lastSavedJson = useRef<string>(JSON.stringify(initialMap));
  const saveErrorShown = useRef(false); // so a persistent quota failure toasts once, not on every autosave tick
  const mapJson = JSON.stringify(map);
  const dirty = mapJson !== lastSavedJson.current;

  const selected = map.elements.filter((e) => selectedIds.includes(e.id));

  // Bottom-left status chip: a live readout for a single selection, else a contextual hint.
  const selOne = selected.length === 1 ? selected[0] : null;
  const selectionHint = (() => {
    if (selOne) {
      const d: string[] = [];
      if (selOne.type === "seatRows") d.push(`${selOne.rows}×${selOne.cols} seats`);
      else if (selOne.type === "table") d.push(selOne.shape === "round" ? `⌀${Math.round(selOne.width)} · ${selOne.seats} seats` : `${Math.round(selOne.width)}×${Math.round(selOne.height)} · ${selOne.seats} seats`);
      else if (selOne.type === "zone" || selOne.type === "object") d.push(`${Math.round(selOne.width)}×${Math.round(selOne.height)}`);
      else if (selOne.type === "label") d.push(`${selOne.fontSize}px`);
      if (selOne.rotation) d.push(`${Math.round(selOne.rotation)}°`);
      const name = selOne.type === "seatRows" ? "Seats" : selOne.type === "label" ? "Text" : selOne.type === "object" ? "Object" : selOne.type === "zone" ? "Zone" : "Table";
      return `${name} · ${d.join(" · ")}${selOne.locked ? " · locked" : " · drag handles to resize"}`;
    }
    if (selectedIds.length > 1) return `${selectedIds.length} selected · drag to move · ⌫ to delete`;
    if (tool === "select") return "Click to select · drag to move · drag the corners to resize · scroll / pinch to zoom";
    if (tool === "pan") return "Drag to pan the floor";
    if (tool === "aisle") return "Tap seats to block or restore them (broken seats / custom gaps)";
    return "Tap the floor to drop it in";
  })();

  /* ── history primitives ── */
  const pushUndo = useCallback((snapshot: SeatMap) => {
    past.current.push(snapshot);
    if (past.current.length > 120) past.current.shift();
    future.current = [];
  }, []);

  const commit = useCallback(
    (updater: (m: SeatMap) => SeatMap, coalesceKey?: string) => {
      if (!canEdit) return;
      const now = Date.now();
      const coalesced = !!coalesceKey && coalesce.current?.key === coalesceKey && now - coalesce.current.t < 1000;
      if (!coalesced) pushUndo(clone(mapRef.current));
      coalesce.current = coalesceKey ? { key: coalesceKey, t: now } : null;
      setMap((prev) => updater(prev));
      force();
    },
    [canEdit, pushUndo]
  );

  const undo = useCallback(() => {
    if (!past.current.length) return;
    future.current.push(clone(mapRef.current));
    const prev = past.current.pop() as SeatMap;
    coalesce.current = null;
    setMap(prev);
    setSelectedIds([]);
    force();
  }, []);

  const redo = useCallback(() => {
    if (!future.current.length) return;
    past.current.push(clone(mapRef.current));
    const next = future.current.pop() as SeatMap;
    coalesce.current = null;
    setMap(next);
    setSelectedIds([]);
    force();
  }, []);

  /* ── canvas callbacks ── */
  const onElementsChange = useCallback((els: SeatMapElement[]) => {
    if (!canEdit) return; // defense-in-depth: handles are gated, but never apply edits in view-only
    if (!liveUndo.current) liveUndo.current = clone(mapRef.current);
    setMap((prev) => ({ ...prev, elements: els }));
  }, [canEdit]);

  const onCommit = useCallback(() => {
    if (liveUndo.current) {
      pushUndo(liveUndo.current);
      liveUndo.current = null;
      force();
    }
  }, [pushUndo]);

  // A drag ended without actually moving anything. Drop the pre-drag snapshot (so it can't be
  // pushed onto the undo stack by a later edit) and revert any stray sub-threshold change.
  const onCancelDrag = useCallback(() => {
    if (liveUndo.current) {
      const snapshot = liveUndo.current;
      liveUndo.current = null;
      setMap(snapshot);
      force();
    }
  }, []);

  const onCreate = useCallback(
    (type: Exclude<ToolId, "select" | "pan" | "aisle">, x: number, y: number) => {
      const el = createElement(type, x, y);
      commit((m) => ({ ...m, elements: [...m.elements, el] }));
      setSelectedIds([el.id]);
      setTool("select");
      if (isMobile) setMobilePanel(true); // surface its properties on touch
    },
    [commit, isMobile]
  );

  /** One-click drop: place the active add-tool's element at the centre of the view (no need to aim). */
  const placeCenter = useCallback(() => {
    const t = toolRef.current;
    if (!canEdit || !ADD_TOOL_IDS.has(t)) return;
    const c = canvasRef.current?.centerWorld();
    if (!c) return;
    const g = mapRef.current.gridSize;
    const sn = (v: number) => (snap && g > 0 ? Math.round(v / g) * g : v);
    onCreate(t as Exclude<ToolId, "select" | "pan" | "aisle">, sn(c.x), sn(c.y));
  }, [canEdit, onCreate, snap]);

  const toggleFullscreen = useCallback(() => setFullscreen((f) => !f), []);

  /* ── contextual panel ── */
  // Wraps the canvas's selection callback so the panel auto-opens on select and collapses on empty-floor clicks.
  const handleSelectionChange = useCallback((ids: string[]) => {
    // Start a fresh undo group when the selection changes, so a burst-coalesced edit (nudge/rotate)
    // on one element can't swallow the next element's first edit into the same undo step.
    coalesce.current = null;
    setSelectedIds(ids);
    setQuickEditId(null);
    if (ids.length === 0) setMapSettingsOpen(false);
  }, []);

  const closePanel = useCallback(() => {
    setSelectedIds([]);
    setMapSettingsOpen(false);
  }, []);

  // Top-bar toggle: show map & pricing settings (no element selected), or hide the panel for a bigger map.
  const toggleMapSettings = useCallback(() => {
    if (selRef.current.length === 0 && mapSettingsOpen) {
      setMapSettingsOpen(false);
    } else {
      setSelectedIds([]);
      setMapSettingsOpen(true);
    }
  }, [mapSettingsOpen]);

  /* ── on-canvas quick-edit pen ── */
  const cancelHoverClear = useCallback(() => {
    if (hoverClear.current) {
      window.clearTimeout(hoverClear.current);
      hoverClear.current = null;
    }
  }, []);

  // Debounced so the pointer can travel from the element onto the floating pen without it vanishing.
  const onHoverElement = useCallback(
    (id: string | null) => {
      if (!canEdit) return;
      cancelHoverClear();
      if (id) setHoveredId(id);
      else hoverClear.current = window.setTimeout(() => setHoveredId(null), 140);
    },
    [canEdit, cancelHoverClear]
  );

  const openQuickEdit = useCallback(
    (id: string) => {
      cancelHoverClear();
      const el = mapRef.current.elements.find((e) => e.id === id);
      if (!el) return;
      // Seats / table / zone get an inline number popover; everything else just opens the full panel.
      if (el.type === "seatRows" || el.type === "table" || el.type === "zone") setQuickEditId(id);
      else handleSelectionChange([id]);
    },
    [cancelHoverClear, handleSelectionChange]
  );

  /** Replace the live map's layout with an AI/offline-generated one (single undoable step).
   *  Custom tiers the generated spec didn't redefine are preserved (merged by name) so a
   *  describe/edit pass never silently wipes manually-tuned tier names/prices/colors. */
  const applyGenerated = useCallback(
    (gen: SeatMap) => {
      commit((m) => {
        const genNames = new Set(gen.categories.map((c) => c.name.trim().toLowerCase()));
        const preservedTiers = m.categories.filter((c) => !genNames.has(c.name.trim().toLowerCase()));
        return {
          ...m,
          name: gen.name || m.name,
          venueName: gen.venueName ?? m.venueName,
          width: gen.width,
          height: gen.height,
          categories: [...gen.categories, ...preservedTiers],
          elements: gen.elements,
        };
      });
      setSelectedIds([]);
      window.setTimeout(() => canvasRef.current?.zoomToFit(), 60);
    },
    [commit]
  );

  const onToggleSeat = useCallback(
    (id: string, key: string) => {
      commit((m) => ({
        ...m,
        elements: m.elements.map((e) =>
          e.id === id && e.type === "seatRows"
            ? { ...e, skip: e.skip.includes(key) ? e.skip.filter((k) => k !== key) : [...e.skip, key] }
            : e
        ),
      }));
    },
    [commit]
  );

  /* ── element / map mutations ── */
  const patchElement = useCallback(
    (id: string, patch: Partial<SeatMapElement>, coalesceKey?: string) => {
      commit(
        (m) => ({ ...m, elements: m.elements.map((e) => (e.id === id ? ({ ...e, ...patch } as SeatMapElement) : e)) }),
        coalesceKey
      );
    },
    [commit]
  );

  const updateMap = useCallback(
    (patch: Partial<SeatMap>, coalesceKey?: string) => {
      commit((m) => ({ ...m, ...patch }), coalesceKey);
    },
    [commit]
  );

  const deleteSelected = useCallback(() => {
    const ids = new Set(selRef.current);
    if (ids.size === 0) return;
    const lockedKept = mapRef.current.elements.filter((e) => ids.has(e.id) && e.locked).length;
    commit((m) => ({ ...m, elements: m.elements.filter((e) => !ids.has(e.id) || e.locked) }));
    setSelectedIds([]);
    if (lockedKept > 0) {
      toast({ title: `${lockedKept} locked item${lockedKept > 1 ? "s" : ""} kept`, description: "Unlock first to delete." });
    }
  }, [commit, toast]);

  const duplicateSelected = useCallback(() => {
    const ids = new Set(selRef.current);
    if (ids.size === 0) return;
    const offset = mapRef.current.gridSize * 2 || 40;
    const copies: SeatMapElement[] = [];
    for (const el of mapRef.current.elements) {
      if (!ids.has(el.id)) continue;
      copies.push({ ...clone(el), id: uid(el.type), x: el.x + offset, y: el.y + offset } as SeatMapElement);
    }
    if (copies.length === 0) return;
    commit((m) => ({ ...m, elements: [...m.elements, ...copies] }));
    setSelectedIds(copies.map((c) => c.id));
  }, [commit]);

  const rotateSelected = useCallback(
    (delta: number) => {
      const ids = new Set(selRef.current);
      commit(
        (m) => ({ ...m, elements: m.elements.map((e) => (ids.has(e.id) ? { ...e, rotation: Math.round((((e.rotation || 0) + delta) % 360 + 360) % 360) } : e)) }),
        `rotate:${[...ids].sort().join(",")}`
      );
    },
    [commit]
  );

  const toggleLock = useCallback(() => {
    const ids = new Set(selRef.current);
    commit((m) => ({ ...m, elements: m.elements.map((e) => (ids.has(e.id) ? { ...e, locked: !e.locked } : e)) }));
  }, [commit]);

  const assignCategory = useCallback(
    (categoryId: string | null) => {
      const ids = new Set(selRef.current);
      commit((m) => ({ ...m, elements: m.elements.map((e) => (ids.has(e.id) ? { ...e, categoryId } : e)) }));
    },
    [commit]
  );

  const clearAisles = useCallback(
    (id: string) => {
      commit((m) => ({ ...m, elements: m.elements.map((e) => (e.id === id && e.type === "seatRows" ? { ...e, skip: [] } : e)) }));
    },
    [commit]
  );

  const addCategory = useCallback(() => {
    commit((m) => ({ ...m, categories: [...m.categories, defaultCategory(m.categories.length)] }));
  }, [commit]);

  const updateCategory = useCallback(
    (id: string, patch: Partial<PriceCategory>, coalesceKey?: string) => {
      commit((m) => ({ ...m, categories: m.categories.map((c) => (c.id === id ? { ...c, ...patch } : c)) }), coalesceKey);
    },
    [commit]
  );

  const removeCategory = useCallback(
    (id: string) => {
      commit((m) => ({
        ...m,
        categories: m.categories.filter((c) => c.id !== id),
        elements: m.elements.map((e) => (e.categoryId === id ? { ...e, categoryId: null } : e)),
      }));
    },
    [commit]
  );

  const clearAll = useCallback(() => {
    commit((m) => ({ ...m, elements: [] }));
    setSelectedIds([]);
    setConfirmClear(false);
  }, [commit]);

  const uploadBackground = useCallback(
    async (file: File) => {
      if (file.size > 2 * 1024 * 1024) {
        toast({ title: "Image too large", description: "Use a reference image under 2 MB.", variant: "destructive" });
        return;
      }
      try {
        const url = await fileToDataUrl(file);
        commit((m) => ({ ...m, backgroundUrl: url, backgroundOpacity: m.backgroundOpacity ?? 0.5 }));
      } catch {
        toast({ title: "Could not load image", variant: "destructive" });
      }
    },
    [commit, toast]
  );

  const clearBackground = useCallback(() => {
    commit((m) => ({ ...m, backgroundUrl: undefined }));
  }, [commit]);

  /* ── save ── */
  const doSave = useCallback(() => {
    if (!canEdit) return;
    try {
      const saved = saveSeatMap(mapRef.current); // throws on quota / private-mode failure
      lastSavedJson.current = JSON.stringify(saved);
      setMap(saved); // adopt the persisted updatedAt so the live map matches storage
      saveErrorShown.current = false;
    } catch (e) {
      // Stay dirty (autosave will retry) and tell the user instead of pretending it saved.
      if (!saveErrorShown.current) {
        toast({
          title: "Couldn't save",
          description: e instanceof Error ? e.message : "Browser storage is full.",
          variant: "destructive",
        });
        saveErrorShown.current = true;
      }
    }
    force();
  }, [canEdit, toast]);

  // Promote the current draft into the saved library (clears the draft flag). Drafts
  // already autosave on every edit, so this is purely "graduate it out of Drafts".
  const finalizeDraft = useCallback(() => {
    if (!canEdit) return;
    try {
      const saved = saveSeatMap({ ...mapRef.current, draft: false });
      lastSavedJson.current = JSON.stringify(saved);
      setMap(saved);
      saveErrorShown.current = false;
      toast({ title: "Saved to your maps", description: saved.name || "Seat map" });
    } catch (e) {
      if (!saveErrorShown.current) {
        toast({
          title: "Couldn't save",
          description: e instanceof Error ? e.message : "Browser storage is full.",
          variant: "destructive",
        });
        saveErrorShown.current = true;
      }
    }
    force();
  }, [canEdit, toast]);

  // Debounced autosave.
  useEffect(() => {
    if (!canEdit || !dirty) return;
    const t = window.setTimeout(doSave, 800);
    return () => window.clearTimeout(t);
  }, [canEdit, dirty, mapJson, doSave]);

  const handleBack = useCallback(() => {
    if (canEdit && dirty) doSave();
    onBack();
  }, [canEdit, dirty, doSave, onBack]);

  const exportJson = useCallback(() => {
    const blob = new Blob([exportSeatMapJson(mapRef.current)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${mapRef.current.name.replace(/[^\w-]+/g, "-").toLowerCase() || "seat-map"}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, []);

  // Fit content on first mount.
  useEffect(() => {
    const t = window.setTimeout(() => canvasRef.current?.zoomToFit(), 60);
    return () => window.clearTimeout(t);
  }, []);

  // Entering/leaving full screen resizes the canvas — refit; lock body scroll while expanded.
  useEffect(() => {
    const t = window.setTimeout(() => canvasRef.current?.zoomToFit(), 90);
    if (!fullscreen) return () => window.clearTimeout(t);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
      window.clearTimeout(t);
    };
  }, [fullscreen]);

  // The quick-edit pen only makes sense with the Select tool active.
  useEffect(() => {
    if (tool !== "select") {
      setHoveredId(null);
      setQuickEditId(null);
    }
  }, [tool]);

  /* ── keyboard ── */
  useEffect(() => {
    const isTyping = (el: EventTarget | null) => {
      const node = el as HTMLElement | null;
      if (!node) return false;
      const tag = node.tagName;
      return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || node.isContentEditable;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === " " && !isTyping(e.target)) {
        e.preventDefault();
        setSpaceHeld(true);
        return;
      }
      if (isTyping(e.target)) return;
      const meta = e.metaKey || e.ctrlKey;
      if (meta && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (meta && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo();
        return;
      }
      if (meta && e.key.toLowerCase() === "d") {
        e.preventDefault();
        duplicateSelected();
        return;
      }
      if (meta && e.key.toLowerCase() === "a") {
        e.preventDefault();
        // Skip locked elements — they can't be moved/deleted, so selecting them would make
        // a follow-up Delete/nudge silently no-op on part of the selection.
        setSelectedIds(mapRef.current.elements.filter((el) => !el.locked).map((el) => el.id));
        return;
      }
      if (meta) return;
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        deleteSelected();
        return;
      }
      if (e.key === "Escape") {
        // Step out gently: close the quick-edit popover, then the selection, then the tool, then full screen.
        if (quickRef.current) {
          setQuickEditId(null);
          return;
        }
        if (selRef.current.length > 0) {
          setSelectedIds([]);
          return;
        }
        if (toolRef.current !== "select") {
          setTool("select");
          return;
        }
        if (fsRef.current) setFullscreen(false);
        return;
      }
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
        if (selRef.current.length === 0) return;
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        const ids = new Set(selRef.current);
        commit((m) => ({ ...m, elements: m.elements.map((el) => (ids.has(el.id) && !el.locked ? { ...el, x: el.x + dx, y: el.y + dy } : el)) }), `nudge:${[...ids].sort().join(",")}`);
        return;
      }
      const t = KEY_TO_TOOL[e.key.toLowerCase()];
      if (t) setTool(t);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === " ") setSpaceHeld(false);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [commit, deleteSelected, duplicateSelected, redo, undo]);

  const venueOptions = venues.map((v) => ({ id: v.id, name: v.name }));

  /* ── quick-edit pen geometry (desktop) ── */
  // The hovered (pen) or actively-edited (popover) element, projected to screen pixels inside the canvas body.
  const overlayId = quickEditId ?? hoveredId;
  const overlayEl =
    overlayId && !isMobile && canEdit && tool === "select" ? map.elements.find((e) => e.id === overlayId) ?? null : null;
  let penPos: { left: number; top: number } | null = null;
  let popPos: { left: number; top: number } | null = null;
  if (overlayEl) {
    const a = worldAABB(overlayEl);
    const rx = a.x * view.scale + view.tx;
    const ry = a.y * view.scale + view.ty;
    const rw = a.w * view.scale;
    const rh = a.h * view.scale;
    const bw = bodyRef.current?.clientWidth ?? 0;
    const bh = bodyRef.current?.clientHeight ?? 0;
    const clamp = (v: number, lo: number, hi: number) => (hi < lo ? lo : Math.min(Math.max(v, lo), hi));
    penPos = { left: clamp(rx + rw - 12, 6, (bw || 4000) - 34), top: clamp(ry - 12, 6, (bh || 4000) - 34) };
    popPos = { left: clamp(rx, 6, (bw || 4000) - 234), top: clamp(ry + rh + 10, 6, (bh || 4000) - 200) };
  }
  const quickEl = quickEditId && overlayEl?.id === quickEditId ? overlayEl : null;

  const inspector = (
    <SeatMapInspector
      map={map}
      selected={selected}
      venues={venueOptions}
      canEdit={canEdit}
      onUpdateMap={updateMap}
      onAddCategory={addCategory}
      onUpdateCategory={updateCategory}
      onRemoveCategory={removeCategory}
      onPatchElement={patchElement}
      onAssignCategory={assignCategory}
      onRotateSelected={rotateSelected}
      onDuplicate={duplicateSelected}
      onDelete={deleteSelected}
      onToggleLock={toggleLock}
      onClearAisles={clearAisles}
      onUploadBackground={uploadBackground}
      onClearBackground={clearBackground}
      onClearAll={() => setConfirmClear(true)}
    />
  );

  const ui = (
    <div
      className={cn(
        "flex flex-col overflow-hidden",
        fullscreen ? "h-[100dvh]" : "h-[calc(100dvh-8.25rem)] md:h-[calc(100dvh-3.75rem)]"
      )}
    >
      {/* Top bar */}
      <div className="flex items-center gap-2 px-3 sm:px-4 h-12 shrink-0 border-b border-[#E8E8C4]/10 bg-[#050503]/80">
        <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0" onClick={handleBack} aria-label="Back to seat maps">
          <ChevronLeft className="h-5 w-5" />
        </Button>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-[#F6F6D6] truncate">{map.name || "Untitled map"}</p>
        </div>
        <span className={cn("text-xs whitespace-nowrap", dirty ? "text-[#C9C9A4]" : "text-[#6E6E54]")}>
          {!canEdit
            ? "View only"
            : map.draft
              ? dirty
                ? "Saving draft…"
                : "Draft · autosaved"
              : dirty
                ? "Unsaved…"
                : "Saved"}
        </span>
        {canEdit && (
          <Button
            variant={chatOpen ? "default" : "outline"}
            size="sm"
            className={cn("h-9 px-2.5", chatOpen && "bg-gradient-to-r from-[#F6F6D6] to-[#DCDCB0] text-[#13130D] border-0 hover:opacity-90")}
            onClick={() => setChatOpen((v) => !v)}
            aria-pressed={chatOpen}
            title="Describe the layout with AI"
          >
            <Sparkles className="h-4 w-4 sm:mr-1.5" />
            <span className="hidden sm:inline">Describe</span>
          </Button>
        )}
        <Button variant="outline" size="icon" className="h-9 w-9" onClick={exportJson} aria-label="Export JSON" title="Export JSON">
          <Download className="h-4 w-4" />
        </Button>
        <Button
          variant="outline"
          size="sm"
          className={cn("h-9 px-2.5 hidden md:flex", fullscreen && "bg-[#3A0D0A]/60 text-[#E5D4CC] border-[#AA2C1F]/40")}
          onClick={toggleFullscreen}
          aria-pressed={fullscreen}
          title={fullscreen ? "Exit full screen (Esc)" : "Full screen — more room to draw"}
        >
          {fullscreen ? <Minimize2 className="h-4 w-4 lg:mr-1.5" /> : <Maximize2 className="h-4 w-4 lg:mr-1.5" />}
          <span className="hidden lg:inline">{fullscreen ? "Exit" : "Full screen"}</span>
        </Button>
        {canEdit && (
          <Button
            size="sm"
            className="h-9 bg-primary hover:bg-primary/90"
            onClick={map.draft ? finalizeDraft : doSave}
            disabled={!map.draft && !dirty}
            title={map.draft ? "Save to your maps (move it out of Drafts)" : "Save"}
          >
            <Save className="h-4 w-4 sm:mr-1.5" />
            <span className="hidden sm:inline">{map.draft ? "Save to my maps" : "Save"}</span>
          </Button>
        )}
        <Button
          variant="outline"
          size="icon"
          className={cn("h-9 w-9 hidden md:flex", mapSettingsOpen && selectedIds.length === 0 && "bg-[#F6F6D6]/8 text-[#E8E8C4]")}
          onClick={toggleMapSettings}
          aria-pressed={mapSettingsOpen && selectedIds.length === 0}
          aria-label="Map & pricing settings"
          title="Map & pricing settings"
        >
          <PanelRight className="h-4 w-4" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="h-9 w-9 md:hidden"
          onClick={() => setMobilePanel(true)}
          aria-label="Open properties"
        >
          <PanelRight className="h-4 w-4" />
        </Button>
      </div>

      {/* Toolbar — grouped so it reads left→right: move · ADD things · block · (utilities) */}
      <div className="flex items-center gap-1 px-2 sm:px-3 h-12 shrink-0 border-b border-[#E8E8C4]/10 bg-[#050503]/60 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {MOVE_TOOLS.map((tdef) => (
          <ToolButton key={tdef.id} active={tool === tdef.id} icon={tdef.icon} label={tdef.label} onClick={() => setTool(tdef.id)} />
        ))}
        <Divider />
        <span className="hidden lg:inline shrink-0 pr-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#6E6E54]">Add</span>
        {ADD_TOOLS.map((tdef) => (
          <ToolPill
            key={tdef.id}
            active={tool === tdef.id}
            disabled={!canEdit}
            icon={tdef.icon}
            label={tdef.label}
            title={`${tdef.label} — ${tdef.hint}`}
            onClick={() => setTool(tdef.id)}
          />
        ))}
        <ToolPill
          active={tool === "aisle"}
          disabled={!canEdit}
          icon={Eraser}
          label="Block"
          muted
          title="Block seats — click seats to remove broken ones or carve gaps"
          onClick={() => setTool("aisle")}
        />
        <span className="hidden md:block md:flex-1" aria-hidden />
        <Divider />
        <IconBtn icon={Undo2} label="Undo (⌘Z)" onClick={undo} disabled={past.current.length === 0} />
        <IconBtn icon={Redo2} label="Redo (⌘⇧Z)" onClick={redo} disabled={future.current.length === 0} />
        <Divider />
        <IconBtn icon={ZoomOut} label="Zoom out" onClick={() => canvasRef.current?.zoomOut()} />
        <span className="text-xs text-[#9C9C78] tabular-nums w-10 text-center shrink-0">{Math.round(view.scale * 100)}%</span>
        <IconBtn icon={ZoomIn} label="Zoom in" onClick={() => canvasRef.current?.zoomIn()} />
        <IconBtn icon={Frame} label="Fit to screen" onClick={() => canvasRef.current?.zoomToFit()} />
        <Divider />
        <IconBtn icon={Grid3x3} label="Toggle grid" active={showGrid} onClick={() => setShowGrid((s) => !s)} />
        <IconBtn icon={Magnet} label="Snap to grid" active={snap} onClick={() => setSnap((s) => !s)} />
      </div>

      {/* Body */}
      <div className="flex-1 flex min-h-0">
        <div ref={bodyRef} className="relative flex-1 min-w-0">
          <SeatMapCanvas
            ref={canvasRef}
            map={map}
            view={view}
            tool={tool}
            selectedIds={selectedIds}
            snap={snap}
            showGrid={showGrid}
            spaceHeld={spaceHeld}
            canEdit={canEdit}
            onViewChange={setView}
            onSelectionChange={handleSelectionChange}
            onElementsChange={onElementsChange}
            onCommit={onCommit}
            onCancelDrag={onCancelDrag}
            onCreate={onCreate}
            onToggleSeat={onToggleSeat}
            onHoverElement={onHoverElement}
          />

          {/* First-run nudge: empty floor + nothing happening → tell people exactly what to do. */}
          {canEdit && tool === "select" && map.elements.length === 0 && !chatOpen && (
            <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center px-6">
              <div className="max-w-xs text-center">
                <p className="text-sm font-medium text-[#C9C9A4]">Pick a tool above, then click the floor</p>
                <p className="mt-1 text-xs text-[#6E6E54]">
                  Start with <span className="text-[#E8E8C4]">Seats</span> or <span className="text-[#E8E8C4]">Table</span> — or hit{" "}
                  <span className="text-[#E8E8C4]">Describe</span> to draw it with AI.
                </p>
              </div>
            </div>
          )}

          {/* Loud "now place it" banner while an add-tool is active — the click-the-floor step made obvious. */}
          {canEdit && isAddTool && (
            <div className="absolute top-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full border border-[#F6F6D6]/20 bg-[#0B0B07]/95 py-1.5 pl-3 pr-1.5 text-xs text-[#F6F6D6] shadow-[0_10px_30px_rgba(0,0,0,0.55)] backdrop-blur">
              <span className="whitespace-nowrap">
                Click the floor to drop your <span className="font-semibold">{ADD_LABEL[tool]}</span>
              </span>
              <button
                type="button"
                onClick={placeCenter}
                className="whitespace-nowrap rounded-full bg-gradient-to-r from-[#F6F6D6] to-[#DCDCB0] px-2.5 py-1 text-[11px] font-semibold text-[#13130D] transition-opacity hover:opacity-90"
              >
                Place in centre
              </button>
              <button
                type="button"
                onClick={() => setTool("select")}
                aria-label="Cancel"
                title="Cancel (Esc)"
                className="grid h-6 w-6 place-items-center rounded-full text-[#9C9C78] transition-colors hover:bg-[#F6F6D6]/10 hover:text-[#F6F6D6]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Status / hint chip (hidden on phones while a selection bar is showing, or when the AI panel is open) */}
          {!chatOpen && (
            <div
              className={cn(
                "pointer-events-none absolute bottom-3 left-3 rounded-lg bg-black/70 border border-[#E8E8C4]/10 px-3 py-1.5 text-[11px] text-[#9C9C78] backdrop-blur-sm max-w-[80%]",
                selectedIds.length > 0 && "hidden md:block"
              )}
            >
              {selectionHint}
            </div>
          )}

          {/* Mobile contextual action bar — quick reach for the selection without opening the sheet */}
          {isMobile && canEdit && selectedIds.length > 0 && (
            <div className="absolute inset-x-0 bottom-3 z-20 flex justify-center px-3 pointer-events-none">
              <div className="pointer-events-auto flex items-center gap-1 rounded-2xl border border-[#E8E8C4]/15 bg-[#0B0B07]/95 px-1.5 py-1 shadow-[0_8px_24px_rgba(0,0,0,0.6)] backdrop-blur">
                <button type="button" onClick={() => setMobilePanel(true)} className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-[#F6F6D6] active:bg-[#F6F6D6]/10">
                  <SlidersHorizontal className="h-4 w-4" /> Edit
                </button>
                <span className="h-5 w-px bg-[#E8E8C4]/10" />
                <button type="button" onClick={duplicateSelected} aria-label="Duplicate" className="grid h-9 w-9 place-items-center rounded-xl text-[#C9C9A4] active:bg-[#F6F6D6]/10">
                  <Copy className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => rotateSelected(90)} aria-label="Rotate 90°" className="grid h-9 w-9 place-items-center rounded-xl text-[#C9C9A4] active:bg-[#F6F6D6]/10">
                  <RotateCw className="h-4 w-4" />
                </button>
                <button type="button" onClick={deleteSelected} aria-label="Delete" className="grid h-9 w-9 place-items-center rounded-xl text-[#E7857B] active:bg-[#3A0D0A]/50">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* Desktop "Describe with AI" floating panel */}
          {chatOpen && (
            <div className="hidden md:flex absolute bottom-3 left-3 z-30 h-[min(72%,480px)] w-[360px] flex-col overflow-hidden rounded-2xl border border-[#E8E8C4]/12 bg-[#0B0B07]/95 shadow-[0_18px_50px_rgba(0,0,0,0.65)] backdrop-blur">
              <SeatMapChat map={map} onApply={applyGenerated} onClose={() => setChatOpen(false)} />
            </div>
          )}

          {/* Hover pen — a safe "edit numbers" entry that won't drag the element. */}
          {overlayEl && !quickEditId && penPos && (
            <button
              type="button"
              style={{ left: penPos.left, top: penPos.top }}
              className="absolute z-30 grid h-7 w-7 place-items-center rounded-full border border-[#F6F6D6]/30 bg-[#0B0B07]/95 text-[#F6F6D6] shadow-[0_4px_14px_rgba(0,0,0,0.5)] backdrop-blur transition-transform hover:scale-110"
              onMouseEnter={cancelHoverClear}
              onMouseLeave={() => onHoverElement(null)}
              onClick={() => openQuickEdit(overlayEl.id)}
              title="Quick edit"
              aria-label="Quick edit"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
          )}

          {/* Inline quick-edit popover — the key numbers, right where you're looking. */}
          {quickEl && popPos && (
            <div
              style={{ left: popPos.left, top: popPos.top }}
              className="absolute z-30 w-56 rounded-xl border border-[#E8E8C4]/15 bg-[#0B0B07]/[0.97] p-3 shadow-[0_16px_44px_rgba(0,0,0,0.6)] backdrop-blur animate-in fade-in zoom-in-95 duration-100"
              onMouseEnter={cancelHoverClear}
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-[#F6F6D6]">
                  {quickEl.type === "seatRows" ? "Seats" : quickEl.type === "table" ? "Table" : "Standing"}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleSelectionChange([quickEl.id])}
                    className="rounded-md px-1.5 py-0.5 text-[11px] text-[#9C9C78] transition-colors hover:bg-[#F6F6D6]/5 hover:text-[#E8E8C4]"
                    title="Open the full editor"
                  >
                    More
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickEditId(null)}
                    aria-label="Done"
                    className="grid h-6 w-6 place-items-center rounded-md text-[#9C9C78] transition-colors hover:bg-[#F6F6D6]/5 hover:text-[#E8E8C4]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              {quickEl.type === "seatRows" && (
                <div className="space-y-2">
                  <QuickStepper label="Rows" value={quickEl.rows} min={1} max={100} onChange={(v) => patchElement(quickEl.id, { rows: v }, `${quickEl.id}:rows`)} />
                  <QuickStepper label="Seats per row" value={quickEl.cols} min={1} max={120} onChange={(v) => patchElement(quickEl.id, { cols: v }, `${quickEl.id}:cols`)} />
                </div>
              )}
              {quickEl.type === "table" && (
                <QuickStepper label="Seats" value={quickEl.seats} min={1} max={40} onChange={(v) => patchElement(quickEl.id, { seats: v }, `${quickEl.id}:seats`)} />
              )}
              {quickEl.type === "zone" && (
                <QuickStepper label="Capacity" value={quickEl.capacity} min={0} max={100000} step={10} onChange={(v) => patchElement(quickEl.id, { capacity: v }, `${quickEl.id}:cap`)} />
              )}
            </div>
          )}
        </div>

        {/* Desktop inspector — opens on selection / map-settings, collapses on empty-floor clicks for a bigger map */}
        {panelOpen && (
          <aside className="hidden md:flex w-80 shrink-0 flex-col border-l border-[#E8E8C4]/10 bg-[#050503]/70 animate-in slide-in-from-right-4 duration-200">
            <div className="flex h-11 shrink-0 items-center justify-between border-b border-[#E8E8C4]/10 px-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9C9C78]">
                {selected.length === 1 ? "Properties" : selected.length > 1 ? `${selected.length} selected` : "Map & pricing"}
              </p>
              <button
                type="button"
                onClick={closePanel}
                aria-label="Close panel"
                title="Close panel (bigger map)"
                className="grid h-7 w-7 place-items-center rounded-lg text-[#9C9C78] transition-colors hover:bg-[#F6F6D6]/5 hover:text-[#E8E8C4]"
              >
                <PanelRightClose className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">{inspector}</div>
          </aside>
        )}
      </div>

      {/* Mobile inspector sheet */}
      {isMobile && (
        <Drawer open={mobilePanel} onOpenChange={setMobilePanel} direction="bottom">
          <DrawerContent side="bottom">
            <DrawerHeader>
              <DrawerTitle>{selected.length === 1 ? "Properties" : selected.length > 1 ? `${selected.length} selected` : "Map & pricing"}</DrawerTitle>
            </DrawerHeader>
            <div className="flex-1 overflow-y-auto px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">{inspector}</div>
          </DrawerContent>
        </Drawer>
      )}

      {/* Mobile "Describe with AI" sheet */}
      {isMobile && (
        <Drawer open={chatOpen} onOpenChange={setChatOpen} direction="bottom">
          <DrawerContent side="bottom" className="h-[84vh]">
            <div className="min-h-0 flex-1">
              <SeatMapChat map={map} onApply={applyGenerated} onClose={() => setChatOpen(false)} />
            </div>
          </DrawerContent>
        </Drawer>
      )}

      {/* Clear-all confirm. The responsive modal portals to <body> (below the full-screen overlay),
          so while full screen we render a self-contained card inside the overlay instead. */}
      {fullscreen ? (
        confirmClear && (
          <div
            role="button"
            tabIndex={-1}
            aria-label="Dismiss"
            className="fixed inset-0 z-[70] grid place-items-center bg-black/70 p-6"
            onClick={(e) => {
              if (e.target === e.currentTarget) setConfirmClear(false);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape" || e.key === "Enter") setConfirmClear(false);
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Clear all elements"
              className="w-full max-w-sm rounded-2xl border border-[#E8E8C4]/15 bg-[#0B0B07] p-5 shadow-2xl"
            >
              <p className="text-base font-semibold text-[#F6F6D6]">Clear all elements?</p>
              <p className="mt-1.5 text-sm text-[#9C9C78]">
                This removes every seat, table, zone and object on this map. You can undo right after.
              </p>
              <div className="mt-4 flex justify-end gap-2">
                <Button variant="outline" className="h-10" onClick={() => setConfirmClear(false)}>
                  Cancel
                </Button>
                <Button
                  className="h-10 border border-[#AA2C1F]/40 bg-[#3A0D0A] text-[#E5D4CC] hover:bg-[#4A120E]"
                  onClick={clearAll}
                >
                  Clear everything
                </Button>
              </div>
            </div>
          </div>
        )
      ) : (
        <ResponsiveConfirm
          open={confirmClear}
          onOpenChange={setConfirmClear}
          title="Clear all elements?"
          description="This removes every seat, table, zone and object on this map. You can undo right after."
          confirmLabel="Clear everything"
          destructive
          onConfirm={clearAll}
        />
      )}
    </div>
  );

  // Full screen lifts the whole editor out of the panel chrome via a portal so it can cover the
  // sidebar/header (which sit in their own stacking context). Toasts (z-100) still float above.
  return fullscreen
    ? createPortal(<div className="fixed inset-0 z-[60] bg-[#050503]">{ui}</div>, document.body)
    : ui;
}

/* ─────────────────────────── toolbar bits ─────────────────────────── */

function ToolButton({
  active,
  disabled,
  icon: Icon,
  label,
  onClick,
}: {
  active: boolean;
  disabled?: boolean;
  icon: typeof Armchair;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={cn(
        "grid h-9 w-9 shrink-0 place-items-center rounded-lg transition-colors disabled:opacity-40",
        active
          ? "bg-[#3A0D0A]/60 text-[#E5D4CC] border border-[#AA2C1F]/40"
          : "text-[#9C9C78] hover:text-[#E8E8C4] hover:bg-[#F6F6D6]/5 border border-transparent"
      )}
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}

/** A labelled "add this" button — icon + word so it's obvious what gets placed. Active = filled cream. */
function ToolPill({
  active,
  disabled,
  icon: Icon,
  label,
  title,
  muted,
  onClick,
}: {
  active: boolean;
  disabled?: boolean;
  icon: typeof Armchair;
  label: string;
  title: string;
  muted?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-label={title}
      aria-pressed={active}
      className={cn(
        "flex h-9 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors disabled:opacity-40",
        active
          ? "border-transparent bg-gradient-to-r from-[#F6F6D6] to-[#DCDCB0] text-[#13130D] shadow-[0_2px_10px_rgba(246,246,214,0.18)]"
          : muted
            ? "border-transparent text-[#9C9C78] hover:bg-[#F6F6D6]/5 hover:text-[#E8E8C4]"
            : "border-[#E8E8C4]/12 text-[#C9C9A4] hover:bg-[#F6F6D6]/5 hover:text-[#F6F6D6]"
      )}
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span className="hidden lg:inline">{label}</span>
    </button>
  );
}

/** Big −/＋ number control for the on-canvas quick-edit popover — tap-friendly, no tiny inputs. */
function QuickStepper({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
}) {
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v)));
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-xs text-[#C9C9A4]">{label}</span>
      <div className="flex items-center rounded-lg border border-[#E8E8C4]/15 bg-black/30">
        <button
          type="button"
          aria-label={`Decrease ${label}`}
          disabled={value <= min}
          onClick={() => onChange(clamp(value - step))}
          className="grid h-8 w-8 place-items-center text-[#C9C9A4] transition-colors hover:text-[#F6F6D6] disabled:opacity-30"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <input
          type="number"
          value={Number.isFinite(value) ? value : 0}
          min={min}
          max={max}
          onChange={(e) => onChange(clamp(e.target.value === "" ? min : Number(e.target.value)))}
          className="h-8 w-12 border-x border-[#E8E8C4]/15 bg-transparent text-center text-sm tabular-nums text-[#F6F6D6] outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
        <button
          type="button"
          aria-label={`Increase ${label}`}
          disabled={value >= max}
          onClick={() => onChange(clamp(value + step))}
          className="grid h-8 w-8 place-items-center text-[#C9C9A4] transition-colors hover:text-[#F6F6D6] disabled:opacity-30"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

function IconBtn({
  icon: Icon,
  label,
  onClick,
  disabled,
  active,
}: {
  icon: typeof Armchair;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      className={cn(
        "grid h-9 w-9 shrink-0 place-items-center rounded-lg transition-colors disabled:opacity-30",
        active ? "text-[#E5D4CC] bg-[#F6F6D6]/5" : "text-[#9C9C78] hover:text-[#E8E8C4] hover:bg-[#F6F6D6]/5"
      )}
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}

function Divider() {
  return <span className="mx-1 h-6 w-px shrink-0 bg-[#E8E8C4]/10" aria-hidden />;
}
