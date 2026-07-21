/**
 * Off-screen honeypot input for spam-bot filtering. A real user never sees, tabs to, or fills it;
 * automated form-stuffers fill every field, so the server silently drops any submission where this
 * arrives non-empty (see server honeypotGuard). Pair it with a `_hp` state that starts as "".
 *
 * Intentionally NOT `display:none` — some bots skip hidden inputs; absolute off-screen positioning
 * keeps it in the DOM (so a naive bot fills it) while staying invisible and unfocusable for humans.
 */
interface HoneypotFieldProps {
  value: string;
  onChange: (value: string) => void;
  /** Must match one of the server's honeypot field names. */
  name?: string;
}

export function HoneypotField({ value, onChange, name = "_hp" }: HoneypotFieldProps) {
  const id = `hp-${name}`;
  return (
    <div
      aria-hidden="true"
      style={{
        position: "absolute",
        left: "-9999px",
        top: "auto",
        width: 1,
        height: 1,
        overflow: "hidden",
      }}
    >
      <label htmlFor={id}>
        Leave this field empty
        <input
          id={id}
          type="text"
          name={name}
          tabIndex={-1}
          autoComplete="off"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </label>
    </div>
  );
}
