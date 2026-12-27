"use client";

import { useEffect, useState } from "react";

type Session = {
  id: string;
  capacity?: number;
  title: string;
  venue_name: string | null;
  venue_town: string | null;
  starts_at: string;
  duration_mins?: number;
  seats_left: number;
  adult_price_cents: number;
  extra_label: string | null;
  extra_cents: number | null;
};

/**
 * Pick Campos or Palma, then a date, then pay.
 *
 * places  the towns to offer, always shown even before a date is open.
 *         news: what to say about a town that has no dates yet.
 * usual   the normal days and times, shown while a town has no dates.
 */
export default function SessionPicker({
  places,
  usual,
}: {
  places: { town: string; news?: string }[];
  usual: string;
}) {
  const [sessions, setSessions] = useState<Session[] | null>(null);
  const [chosen, setChosen] = useState<Session | null>(null);
  const [town, setTown] = useState<string>("");   // "" until they choose
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [extras, setExtras] = useState(0);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/sessions/upcoming?n=200", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => setSessions(json?.sessions ?? []))
      .catch(() => setSessions([]));
  }, []);

  const book = async () => {
    if (!chosen) return;
    if (!email.includes("@")) {
      setError("We need an email to send your tickets to.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/checkout-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          session_id: chosen.id,
          email,
          adults,
          children,
          extras,
        }),
      });
      const json = await r.json();
      if (json.url) window.location.href = json.url;
      else {
        setError(json.error ?? "Something went wrong. Try again.");
        setBusy(false);
      }
    } catch {
      setError("Something went wrong. Try again.");
      setBusy(false);
    }
  };

  if (sessions === null) {
    return <p style={muted}>Loading dates&hellip;</p>;
  }

  const place = places.find((p) => p.town === town);
  const shown = sessions.filter((s) => s.venue_town === town);

  const pickTown = (t: string) => {
    setTown(t);
    // Don't leave a Campos date selected behind a Palma list.
    if (chosen && chosen.venue_town !== t) {
      setChosen(null);
      setExtras(0);
    }
  };

  /** "10:00 to 11:30" */
  const hours = (s: Session) => {
    const at = (ms: number) => new Date(ms).toLocaleTimeString("en-GB", {
      hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid",
    });
    const start = new Date(s.starts_at).getTime();
    return `${at(start)} to ${at(start + (s.duration_mins ?? 90) * 60000)}`;
  };

  /** Grouped by month, so the dropdown has headings rather than ninety rows. */
  const months: [string, Session[]][] = (() => {
    const out = new Map<string, Session[]>();
    for (const s of shown) {
      const label = new Date(s.starts_at).toLocaleDateString("en-GB", {
        month: "long", year: "numeric", timeZone: "Europe/Madrid",
      });
      out.set(label, [...(out.get(label) ?? []), s]);
    }
    return [...out.entries()];
  })();

  const price = (chosen?.adult_price_cents ?? 1500) / 100;
  const extraPrice = (chosen?.extra_cents ?? 700) / 100;
  const total = adults * price + extras * extraPrice;

  return (
    <div>
      <div role="group" aria-label="Where would you like to come?" style={{ marginBottom: "22px" }}>
        <p style={question}>Where would you like to come?</p>
        <div style={{ display: "grid", gridTemplateColumns: `repeat(${places.length}, 1fr)`, gap: "12px" }}>
          {places.map(({ town: t }) => {
            const on = town === t;
            return (
              <button
                key={t}
                type="button"
                aria-pressed={on}
                onClick={() => pickTown(t)}
                style={{
                  padding: "16px 12px",
                  fontFamily: "Cinzel, serif",
                  fontSize: "18px",
                  cursor: "pointer",
                  borderRadius: "6px",
                  border: "1px solid rgba(212,175,55,.55)",
                  color: on ? "#0a0a0a" : "#d4af37",
                  background: on ? "#d4af37" : "transparent",
                }}
              >
                {t}
              </button>
            );
          })}
        </div>
      </div>

      {/* A town with no dates yet: say when, and let them ask for a place */}
      {place && shown.length === 0 && (
        <div role="status">
          <p style={{ ...muted, opacity: .9, marginBottom: "16px" }}>
            {place.news ? `${place.news} ` : `Dates for ${town} open here soon. `}
            Sessions will be on {usual}.
          </p>
          <a
            href={`mailto:colin@poshpork.com?subject=${encodeURIComponent(`The Food Philosophy Café in ${town}`)}&body=${encodeURIComponent(`Hello Colin,\n\nPlease tell me when I can book for ${town}.\n\nThe day that suits me best: \nHow many of us: `)}`}
            style={{
              display: "inline-block",
              padding: "14px 24px",
              borderRadius: "6px",
              textDecoration: "none",
              fontFamily: "Cinzel, serif",
              fontSize: "15px",
              fontWeight: "bold",
              color: "#0a0a0a",
              background: "#d4af37",
            }}
          >
            Email me when {town} opens
          </a>
        </div>
      )}

      {shown.length > 0 && (<>
      <p style={question}>Which date?</p>

      {/* A dropdown rather than a list. Ninety dates is a scroll, and it
          pushed the part people actually have to fill in off the screen.
          The font stays at 16px on purpose: below that, iPhones zoom the
          whole page in when the dropdown is tapped. The lines are kept
          short instead, so each date fits on one row on a phone. */}
      <select
        value={chosen?.id ?? ""}
        onChange={(e) => {
          const s = sessions.find((x) => x.id === e.target.value) ?? null;
          setChosen(s);
          setExtras(0);
        }}
        style={{
          width: "100%",
          padding: "14px 14px",
          marginBottom: "24px",
          fontSize: "16px",
          fontFamily: "inherit",
          color: "#e8e2d5",
          background: "#000",
          border: `1px solid ${chosen ? "#d4af37" : "rgba(212,175,55,.35)"}`,
          borderRadius: "6px",
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
        }}
      >
        <option value="">Choose a date&hellip;</option>

        {months.map(([monthLabel, rows]) => (
          <optgroup key={monthLabel} label={monthLabel}>
            {rows.map((s) => {
              const d = new Date(s.starts_at);
              const day = d.toLocaleDateString("en-GB", {
                weekday: "short", day: "numeric", month: "short", timeZone: "Europe/Madrid",
              });
              const time = d.toLocaleTimeString("en-GB", {
                hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid",
              });
              const gone = s.seats_left <= 0;
              // Short on purpose: "Sat 9 Jan · 10:00 · 12 left"
              return (
                <option key={s.id} value={s.id} disabled={gone}>
                  {day} · {time} · {gone ? "full" : `${s.seats_left} left`}
                </option>
              );
            })}
          </optgroup>
        ))}
      </select>
      </>)}

      {chosen && (
        <div style={{
          border: "1px solid rgba(212,175,55,.35)",
          borderRadius: "8px",
          padding: "22px 20px",
          background: "rgba(212,175,55,.05)",
        }}>
          {chosen.venue_name && (
            <p style={{ margin: "0 0 10px", fontSize: "16px", lineHeight: 1.5 }}>
              <strong style={{ color: "#d4af37" }}>
                {[chosen.venue_name, chosen.venue_town].filter(Boolean).join(", ")}
              </strong><br />
              {new Date(chosen.starts_at).toLocaleDateString("en-GB", {
                weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Madrid",
              })}, {hours(chosen)}
            </p>
          )}

          <Counter label="Adults" sub={`€${price.toFixed(0)} each, coffee included`} value={adults} min={1} max={Math.max(chosen.seats_left, 1)} onChange={setAdults} />
          <Counter label="Under 16s" sub="Free" value={children} min={0} max={Math.max(chosen.seats_left - adults, 0)} onChange={setChildren} />

          {chosen.extra_cents ? (
            <Counter
              label={chosen.extra_label ?? "Extra"}
              sub={`€${extraPrice.toFixed(0)} a head — optional`}
              value={extras}
              min={0}
              max={adults + children}
              onChange={setExtras}
            />
          ) : null}

          <p style={{ ...label, marginTop: "20px" }}>Your email</p>
          <input
            type="email"
            inputMode="email"
            placeholder="For your tickets and the film"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            style={{
              width: "100%",
              padding: "14px 16px",
              fontSize: "16px",
              fontFamily: "inherit",
              background: "#000",
              color: "#e8e2d5",
              border: "1px solid rgba(212,175,55,.35)",
              borderRadius: "6px",
            }}
          />

          <div style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "baseline",
            borderTop: "1px solid rgba(212,175,55,.25)",
            paddingTop: "18px",
            marginTop: "22px",
          }}>
            <span style={{ fontSize: "12px", letterSpacing: ".16em", textTransform: "uppercase", opacity: .5 }}>
              Total
            </span>
            <span style={{ fontFamily: "Cinzel, serif", fontSize: "32px", color: "#d4af37", lineHeight: 1 }}>
              &euro;{total.toFixed(0)}
            </span>
          </div>

          <button
            onClick={book}
            disabled={busy}
            style={{
              width: "100%",
              marginTop: "18px",
              padding: "18px",
              cursor: busy ? "default" : "pointer",
              fontFamily: "Cinzel, serif",
              fontSize: "17px",
              fontWeight: "bold",
              color: "#0a0a0a",
              background: "linear-gradient(135deg,#a67c00,#d4af37 50%,#a67c00)",
              border: "none",
              borderRadius: "8px",
              opacity: busy ? .5 : 1,
            }}
          >
            {busy ? "Opening…" : "Book these places"}
          </button>

          {error && <p style={{ margin: "14px 0 0", fontSize: "14px", color: "#e0a0a0" }}>{error}</p>}
        </div>
      )}
    </div>
  );
}

function Counter({
  label, sub, value, min, max, onChange,
}: {
  label: string; sub: string; value: number; min: number; max: number;
  onChange: (n: number) => void;
}) {
  return (
    <div style={{
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      gap: "16px",
      padding: "12px 0",
    }}>
      <div>
        <p style={{ fontFamily: "Cinzel, serif", fontSize: "16px", margin: "0 0 3px" }}>{label}</p>
        <p style={{ fontSize: "13px", opacity: .5, margin: 0 }}>{sub}</p>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
        <button onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min}
          aria-label={`Fewer ${label}`} style={step(value <= min)}>&minus;</button>
        <span style={{
          fontFamily: "Cinzel, serif",
          fontSize: "22px",
          minWidth: "26px",
          textAlign: "center",
          fontVariantNumeric: "tabular-nums",
        }}>{value}</span>
        <button onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max}
          aria-label={`More ${label}`} style={step(value >= max)}>+</button>
      </div>
    </div>
  );
}

const step = (disabled: boolean): React.CSSProperties => ({
  width: "42px",
  height: "42px",
  borderRadius: "50%",
  border: "1px solid rgba(212,175,55,.45)",
  background: "transparent",
  color: "#d4af37",
  fontSize: "20px",
  lineHeight: 1,
  cursor: disabled ? "default" : "pointer",
  opacity: disabled ? .25 : 1,
});

const label: React.CSSProperties = {
  fontSize: "11px",
  letterSpacing: ".2em",
  textTransform: "uppercase",
  opacity: .5,
  margin: "0 0 10px",
};

const muted: React.CSSProperties = {
  fontSize: "15px",
  lineHeight: 1.7,
  opacity: .7,
  margin: 0,
};

const question: React.CSSProperties = {
  fontSize: "17px",
  margin: "0 0 12px",
};
