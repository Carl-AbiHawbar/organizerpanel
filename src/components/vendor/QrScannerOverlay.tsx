import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle,
  Flashlight,
  FlashlightOff,
  Loader2,
  ScanLine,
  SwitchCamera,
  Ticket,
  Undo2,
  XCircle,
} from "lucide-react";
import jsQR from "jsqr";
import { cn } from "@/lib/utils";

/* ──────────────────────────────────────────────────────────────────────────
 * Slick camera QR scanner — optional, opens only when the door staff wants it.
 * Self-contained: owns the camera stream, the per-frame QR reader and every bit
 * of motion (enter/exit, sweeping laser, scan-lock). It portals to <body> so it
 * sits above the whole app chrome (header + bottom nav). The parent hands it an
 * async `onScan`; a valid ticket opens a details panel, anything else lets the
 * staffer tap Back to leave.
 * ────────────────────────────────────────────────────────────────────────── */

/* BarcodeDetector has no lib.dom types yet — minimal local shape, feature-detected. */
interface DetectedBarcode {
  rawValue: string;
}
interface BarcodeDetectorInstance {
  detect(source: CanvasImageSource): Promise<DetectedBarcode[]>;
}
type BarcodeDetectorCtor = new (options?: { formats?: string[] }) => BarcodeDetectorInstance;

function getBarcodeDetectorCtor(): BarcodeDetectorCtor | null {
  if (typeof window === "undefined" || !("BarcodeDetector" in window)) return null;
  return (window as unknown as { BarcodeDetector: BarcodeDetectorCtor }).BarcodeDetector;
}

/* Camera scanning only needs a camera API + a secure context (HTTPS or localhost).
 * The QR itself is read by the native BarcodeDetector when present (fast path on
 * Android/Chrome) or by the bundled jsQR fallback below — which is what makes it
 * work on iOS Safari and Firefox, where BarcodeDetector doesn't exist. */
export const cameraScanSupported =
  typeof navigator !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia);

type FrameDetector = (video: HTMLVideoElement) => Promise<string | null>;

/* Pick the best per-frame QR reader available in this browser. */
function makeFrameDetector(): FrameDetector | null {
  const Ctor = getBarcodeDetectorCtor();
  if (Ctor) {
    try {
      const detector = new Ctor({ formats: ["qr_code"] });
      return async (video) => {
        const found = await detector.detect(video);
        return found[0]?.rawValue?.trim() || null;
      };
    } catch {
      /* fall through to the canvas + jsQR reader */
    }
  }
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  return async (video) => {
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    if (!vw || !vh) return null;
    // Decode a downscaled frame (longest edge ≈ 480px): ample for QR, light on the CPU.
    const scale = Math.min(1, 480 / Math.max(vw, vh));
    const w = Math.max(1, Math.round(vw * scale));
    const h = Math.max(1, Math.round(vh * scale));
    canvas.width = w;
    canvas.height = h;
    ctx.drawImage(video, 0, 0, w, h);
    const image = ctx.getImageData(0, 0, w, h);
    const result = jsQR(image.data, w, h, { inversionAttempts: "dontInvert" });
    return result?.data?.trim() || null;
  };
}

export interface ScannedTicket {
  id: string;
  buyerName: string;
  eventTitle: string;
  ticketType: string;
  quantity: number;
  status: string;
  /** True when this ticket had already been checked in before this scan. */
  duplicate: boolean;
}

export type ScanFeedback =
  | { status: "success"; title: string; ticket: ScannedTicket }
  | { status: "duplicate"; title: string; ticket: ScannedTicket }
  | { status: "error"; title: string; detail?: string };

type Phase = "starting" | "scanning" | "verifying" | "details" | "error" | "denied";

interface QrScannerOverlayProps {
  open: boolean;
  onClose: () => void;
  /** Returns the outcome to show, or null to silently resume scanning. */
  onScan: (raw: string) => Promise<ScanFeedback | null>;
  /** When provided, a freshly checked-in ticket can be undone from the details panel. */
  onUndo?: (orderId: string) => Promise<void>;
  eventLabel?: string;
}

const VIBRATE = {
  success: [22, 40, 110],
  duplicate: [18, 60, 18],
  error: 220,
} as const;

export default function QrScannerOverlay({ open, onClose, onScan, onUndo, eventLabel }: QrScannerOverlayProps) {
  const [present, setPresent] = useState(open);
  const [entered, setEntered] = useState(false);
  const [phase, setPhase] = useState<Phase>("starting");
  const [ticket, setTicket] = useState<ScannedTicket | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [facing, setFacing] = useState<"environment" | "user">("environment");
  const [retry, setRetry] = useState(0);
  const [torchOn, setTorchOn] = useState(false);
  const [torchAvailable, setTorchAvailable] = useState(false);
  const [undoing, setUndoing] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const trackRef = useRef<MediaStreamTrack | null>(null);
  const busyRef = useRef(false); // gates detection while verifying / showing a result
  const resumeTimerRef = useRef<number | undefined>(undefined);
  const onScanRef = useRef(onScan);
  useEffect(() => {
    onScanRef.current = onScan;
  });

  /* ── Mount + enter/exit choreography (keeps the node alive for the close animation). ── */
  useEffect(() => {
    if (open) {
      setPresent(true);
      const id = requestAnimationFrame(() => setEntered(true));
      return () => cancelAnimationFrame(id);
    }
    setEntered(false);
    const t = window.setTimeout(() => {
      setPresent(false);
      setTicket(null);
      setErrorMsg(null);
      setTorchOn(false);
    }, 280);
    return () => window.clearTimeout(t);
  }, [open]);

  /* ── Body scroll lock + Escape to close while the overlay is live. ── */
  useEffect(() => {
    if (!present) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [present, onClose]);

  /* ── Camera loop: rear/front camera + QR reader. Restarts on flip/retry; onScan is
   *    read through a ref so re-rendering the parent never re-acquires the camera. ── */
  useEffect(() => {
    if (!present || !open) return;
    let cancelled = false;
    let stream: MediaStream | null = null;
    let frameTimer: number | undefined;
    const video = videoRef.current;

    setPhase("starting");
    setTorchAvailable(false);
    setTorchOn(false);
    busyRef.current = false;

    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        if (!cancelled) setPhase("denied");
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facing } },
          audio: false,
        });
      } catch {
        if (!cancelled) setPhase("denied");
        return;
      }
      if (cancelled) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const track = stream.getVideoTracks()[0] ?? null;
      trackRef.current = track;
      const caps = (track?.getCapabilities?.() ?? {}) as { torch?: boolean };
      if (!cancelled) setTorchAvailable(Boolean(caps.torch));

      if (video) {
        video.srcObject = stream;
        await video.play().catch(() => undefined);
      }
      if (cancelled) return;
      setPhase("scanning");

      const detect = makeFrameDetector();
      if (!detect) {
        if (!cancelled) setPhase("denied");
        return;
      }

      const tick = async () => {
        if (cancelled) return;
        if (!busyRef.current && video && video.readyState >= 2) {
          try {
            const raw = await detect(video);
            if (raw && !cancelled && !busyRef.current) {
              busyRef.current = true;
              navigator.vibrate?.(40);
              setPhase("verifying");
              const result = await onScanRef.current(raw);
              if (cancelled) return;
              if (!result) {
                busyRef.current = false;
                setPhase("scanning");
              } else if (result.status === "error") {
                setErrorMsg(result.detail || result.title);
                setPhase("error");
                navigator.vibrate?.(VIBRATE.error);
                // Invalid ticket: surface it, then re-arm so staff can just re-aim.
                resumeTimerRef.current = window.setTimeout(() => {
                  if (cancelled) return;
                  setErrorMsg(null);
                  setPhase("scanning");
                  busyRef.current = false;
                }, 2400);
              } else {
                setTicket(result.ticket);
                setPhase("details");
                navigator.vibrate?.(VIBRATE[result.status]);
                // Valid ticket: hold on the details panel until the staffer acts.
              }
            }
          } catch {
            /* a single failed frame shouldn't kill the loop */
          }
        }
        if (!cancelled) frameTimer = window.setTimeout(() => void tick(), 240);
      };
      void tick();
    };
    void start();

    return () => {
      cancelled = true;
      if (frameTimer) window.clearTimeout(frameTimer);
      if (resumeTimerRef.current) window.clearTimeout(resumeTimerRef.current);
      busyRef.current = false;
      trackRef.current = null;
      stream?.getTracks().forEach((t) => t.stop());
      if (video) video.srcObject = null;
    };
  }, [present, open, facing, retry]);

  /* ── Back to the live camera for the next person (no camera restart). ── */
  const resumeScanning = useCallback(() => {
    if (resumeTimerRef.current) window.clearTimeout(resumeTimerRef.current);
    setTicket(null);
    setErrorMsg(null);
    setPhase("scanning");
    busyRef.current = false;
  }, []);

  const handleUndo = useCallback(async () => {
    if (!onUndo || !ticket || undoing) return;
    setUndoing(true);
    try {
      await onUndo(ticket.id);
      // Only return to scanning once the undo actually succeeded.
      resumeScanning();
    } catch {
      /* parent surfaces the failure; keep the panel + result so staff can retry */
    } finally {
      setUndoing(false);
    }
  }, [onUndo, ticket, undoing, resumeScanning]);

  const toggleTorch = useCallback(async () => {
    const track = trackRef.current;
    if (!track) return;
    const next = !torchOn;
    try {
      await track.applyConstraints({ advanced: [{ torch: next }] } as unknown as MediaTrackConstraints);
      setTorchOn(next);
    } catch {
      /* torch refused — leave the toggle where it was */
    }
  }, [torchOn]);

  const flipCamera = useCallback(() => {
    setTorchOn(false);
    setFacing((f) => (f === "environment" ? "user" : "environment"));
  }, []);

  if (!present || typeof document === "undefined") return null;

  const live = phase === "starting" || phase === "scanning" || phase === "verifying";

  const overlay = (
    <div
      className="fixed inset-0 z-[200] select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Camera QR scanner"
    >
      <style>{QRS_KEYFRAMES}</style>

      {/* Backdrop */}
      <div
        className={cn(
          "absolute inset-0 bg-black transition-opacity duration-300",
          entered ? "opacity-100" : "opacity-0",
        )}
      />

      {/* Camera stage — full-bleed video, gently scales in with the overlay */}
      <div
        className={cn(
          "absolute inset-0 transition-all duration-300 ease-out",
          entered ? "scale-100 opacity-100" : "scale-[1.05] opacity-0",
        )}
      >
        <video
          ref={videoRef}
          className="absolute inset-0 h-full w-full object-cover"
          playsInline
          muted
          autoPlay
        />

        {phase === "denied" ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black/85 px-6 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[#F6F6D6]/20 bg-[#F6F6D6]/5">
              <AlertTriangle className="h-7 w-7 text-[#E8E8C0]" />
            </div>
            <p className="max-w-xs text-sm text-[#C9C9A4]">
              Camera unavailable — allow camera access in your browser (and make sure the page is on
              HTTPS), then try again, or tap Back and type the code instead.
            </p>
            <button
              type="button"
              onClick={() => setRetry((n) => n + 1)}
              className="h-11 rounded-xl border border-[#F6F6D6]/20 bg-[#F6F6D6]/10 px-5 text-sm font-medium text-[#F6F6D6] transition-colors hover:bg-[#F6F6D6]/15"
            >
              Try again
            </button>
          </div>
        ) : (
          /* Reticle: dim mask + corner brackets + sweeping laser (only while live) */
          live && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div
                className={cn(
                  "relative h-[min(74vw,320px)] w-[min(74vw,320px)] rounded-[1.75rem] transition-transform duration-300",
                  phase === "verifying" && "scale-[0.96]",
                )}
              >
                <div
                  className="absolute inset-0 rounded-[1.75rem] motion-safe:[animation:qrs-breathe_3.2s_ease-in-out_infinite]"
                  style={{ boxShadow: "0 0 0 9999px rgba(0,0,0,0.62)" }}
                  aria-hidden
                />
                <div
                  className="absolute inset-0 rounded-[1.75rem] border"
                  style={{ borderColor: "#F6F6D633" }}
                  aria-hidden
                />

                {(["tl", "tr", "bl", "br"] as const).map((c) => (
                  <span
                    key={c}
                    aria-hidden
                    className={cn(
                      "absolute h-8 w-8",
                      c === "tl" && "left-0 top-0 rounded-tl-[1.5rem] border-l-[3px] border-t-[3px]",
                      c === "tr" && "right-0 top-0 rounded-tr-[1.5rem] border-r-[3px] border-t-[3px]",
                      c === "bl" && "bottom-0 left-0 rounded-bl-[1.5rem] border-b-[3px] border-l-[3px]",
                      c === "br" && "bottom-0 right-0 rounded-br-[1.5rem] border-b-[3px] border-r-[3px]",
                      phase !== "verifying" && "motion-safe:[animation:qrs-corner_2.4s_ease-in-out_infinite]",
                    )}
                    style={{ borderColor: "#F6F6D6", filter: "drop-shadow(0 0 6px #F6F6D666)" }}
                  />
                ))}

                {phase === "scanning" && (
                  <span
                    aria-hidden
                    className="absolute inset-x-3 h-[2px] rounded-full motion-safe:[animation:qrs-sweep_2.1s_ease-in-out_infinite] motion-reduce:hidden"
                    style={{
                      background: "linear-gradient(90deg, transparent, #F6F6D6 18%, #F6F6D6 82%, transparent)",
                      boxShadow: "0 0 14px 2px rgba(246,246,214,0.55)",
                    }}
                  />
                )}

                {phase === "verifying" && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <Loader2 className="h-9 w-9 animate-spin text-[#F6F6D6]" />
                  </div>
                )}
              </div>
            </div>
          )
        )}

        {/* Error flash — invalid / unknown ticket; auto re-arms */}
        {phase === "error" && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/70 px-6">
            <div className="flex max-w-sm flex-col items-center gap-3 text-center [animation:qrs-rise_0.3s_ease-out]">
              <span className="[animation:qrs-pop_0.4s_cubic-bezier(0.18,0.89,0.32,1.28)]">
                <XCircle className="h-14 w-14 text-[#AA2C1F]" strokeWidth={2.2} />
              </span>
              <p className="text-base font-semibold text-[#E5907F]">Not a valid ticket</p>
              {errorMsg && <p className="text-sm text-[#C9C9A4]">{errorMsg}</p>}
              <button
                type="button"
                onClick={resumeScanning}
                className="mt-1 h-11 rounded-xl border border-[#F6F6D6]/20 bg-[#F6F6D6]/10 px-5 text-sm font-medium text-[#F6F6D6] transition-colors hover:bg-[#F6F6D6]/15"
              >
                Scan again
              </button>
            </div>
          </div>
        )}

        {/* Ticket details — valid ticket; stays put until the staffer acts */}
        {phase === "details" && ticket && (
          <div className="absolute inset-0 flex items-end justify-center bg-black/72 p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:items-center">
            <div className="w-full max-w-md rounded-3xl border border-[#F6F6D6]/12 bg-[#0B0B07]/95 p-5 shadow-[0_24px_60px_rgba(0,0,0,0.7)] backdrop-blur-xl [animation:qrs-rise_0.34s_cubic-bezier(0.18,0.89,0.32,1.2)]">
              <div className="flex items-center gap-3">
                <span
                  className={cn(
                    "flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl [animation:qrs-pop_0.4s_cubic-bezier(0.18,0.89,0.32,1.28)]",
                    ticket.duplicate ? "bg-[#E8E8C0]/12" : "bg-[#F6F6D6]/12",
                  )}
                >
                  {ticket.duplicate ? (
                    <AlertTriangle className="h-6 w-6 text-[#E8E8C0]" />
                  ) : (
                    <CheckCircle className="h-6 w-6 text-[#F6F6D6]" />
                  )}
                </span>
                <div className="min-w-0">
                  <p className={cn("text-sm font-semibold", ticket.duplicate ? "text-[#E8E8C0]" : "text-[#F6F6D6]")}>
                    {ticket.duplicate ? "Already checked in" : "Checked in"}
                  </p>
                  <p className="truncate text-xs text-[#9C9C78]">{eventLabel || ticket.eventTitle}</p>
                </div>
              </div>

              <div className="mt-4 space-y-3">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-[#7B7B60]">Attendee</p>
                  <p className="truncate text-lg font-semibold text-[#F6F6D6]">{ticket.buyerName}</p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <DetailCell icon={Ticket} label="Ticket" value={`${ticket.ticketType} × ${ticket.quantity}`} />
                  <DetailCell label="Event" value={ticket.eventTitle} />
                </div>
                <div className="flex items-center justify-between gap-3 rounded-xl border border-[#F6F6D6]/10 bg-black/30 px-3 py-2">
                  <span className="font-mono text-xs text-[#9C9C78]">{ticket.id}</span>
                  <span className="rounded-full border border-[#F6F6D6]/15 px-2 py-0.5 text-[10px] uppercase tracking-wide text-[#C9C9A4]">
                    {ticket.status}
                  </span>
                </div>
              </div>

              <div className="mt-5 flex gap-2.5">
                <button
                  type="button"
                  onClick={resumeScanning}
                  className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[#F6F6D6] text-sm font-semibold text-[#12120A] transition-transform active:scale-[0.98]"
                >
                  <ScanLine className="h-4 w-4" /> Scan next
                </button>
                {onUndo && !ticket.duplicate && (
                  <button
                    type="button"
                    onClick={() => void handleUndo()}
                    disabled={undoing}
                    className="flex h-12 items-center justify-center gap-2 rounded-xl border border-[#F6F6D6]/15 px-4 text-sm font-medium text-[#C9C9A4] transition-colors hover:text-[#F6F6D6] disabled:opacity-50"
                  >
                    <Undo2 className="h-4 w-4" /> {undoing ? "Undoing…" : "Undo"}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Top bar — just a Back button, slides down on enter */}
      <div
        className={cn(
          "absolute inset-x-0 top-0 flex items-center p-4 pt-[max(1rem,env(safe-area-inset-top))] transition-all duration-300",
          entered ? "translate-y-0 opacity-100" : "-translate-y-2 opacity-0",
        )}
      >
        <button
          type="button"
          onClick={onClose}
          className="flex h-11 items-center gap-1.5 rounded-full border border-[#F6F6D6]/12 bg-black/45 pl-2.5 pr-4 text-sm font-medium text-[#E8E8C0] backdrop-blur transition-all hover:scale-[1.03] hover:bg-black/65 hover:text-[#F6F6D6] active:scale-95"
        >
          <ArrowLeft className="h-5 w-5" /> Back
        </button>
      </div>

      {/* Bottom bar — status line + slick round controls (live phases only) */}
      {live && (
        <div
          className={cn(
            "absolute inset-x-0 bottom-0 flex flex-col items-center gap-4 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] transition-all duration-300",
            entered ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0",
          )}
        >
          <div
            key={phase}
            className="flex min-h-[2.25rem] flex-col items-center gap-0.5 text-center [animation:qrs-rise_0.32s_ease-out]"
          >
            <p className="text-sm font-semibold text-[#F6F6D6]" aria-live="polite">
              {phase === "starting" ? "Starting camera…" : phase === "verifying" ? "Verifying ticket…" : "Point the camera at the ticket QR"}
            </p>
            {phase === "scanning" && (
              <p className="text-xs text-[#9C9C78]">A valid ticket opens its details automatically</p>
            )}
          </div>

          <div className="flex items-center gap-3">
            {torchAvailable && (
              <ControlButton
                label={torchOn ? "Turn off flashlight" : "Turn on flashlight"}
                active={torchOn}
                onClick={() => void toggleTorch()}
              >
                {torchOn ? <Flashlight className="h-5 w-5" /> : <FlashlightOff className="h-5 w-5" />}
              </ControlButton>
            )}
            <ControlButton label="Switch camera" onClick={flipCamera}>
              <SwitchCamera className="h-5 w-5" />
            </ControlButton>
          </div>
        </div>
      )}
    </div>
  );

  return createPortal(overlay, document.body);
}

function DetailCell({
  icon: Icon,
  label,
  value,
}: {
  icon?: typeof Ticket;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl border border-[#F6F6D6]/10 bg-black/25 px-3 py-2">
      <p className="flex items-center gap-1 text-[11px] uppercase tracking-wider text-[#7B7B60]">
        {Icon && <Icon className="h-3 w-3" />} {label}
      </p>
      <p className="truncate text-sm text-[#E8E8C0]">{value}</p>
    </div>
  );
}

function ControlButton({
  label,
  active,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "flex h-12 w-12 items-center justify-center rounded-full border backdrop-blur transition-all hover:scale-105 active:scale-95",
        active
          ? "border-[#F6F6D6]/70 bg-[#F6F6D6] text-[#12120A] shadow-[0_0_22px_rgba(246,246,214,0.45)]"
          : "border-[#F6F6D6]/15 bg-black/40 text-[#E8E8C0] hover:border-[#F6F6D6]/30 hover:text-[#F6F6D6]",
      )}
    >
      {children}
    </button>
  );
}

const QRS_KEYFRAMES = `
@keyframes qrs-sweep {
  0% { top: 6%; opacity: 0; }
  16% { opacity: 1; }
  84% { opacity: 1; }
  100% { top: 94%; opacity: 0; }
}
@keyframes qrs-pop {
  0% { transform: scale(0.4); opacity: 0; }
  60% { transform: scale(1.08); opacity: 1; }
  100% { transform: scale(1); opacity: 1; }
}
@keyframes qrs-shake {
  0%, 100% { transform: translateX(0); }
  20% { transform: translateX(-7px); }
  40% { transform: translateX(6px); }
  60% { transform: translateX(-4px); }
  80% { transform: translateX(3px); }
}
@keyframes qrs-corner {
  0%, 100% { opacity: 0.9; }
  50% { opacity: 0.5; }
}
@keyframes qrs-breathe {
  0%, 100% { box-shadow: 0 0 0 9999px rgba(0,0,0,0.62); }
  50% { box-shadow: 0 0 0 9999px rgba(0,0,0,0.55); }
}
@keyframes qrs-rise {
  0% { transform: translateY(10px); opacity: 0; }
  100% { transform: translateY(0); opacity: 1; }
}
`;
