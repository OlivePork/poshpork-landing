"use client";

import { useEffect, useId, useState } from "react";

type Session = {
  id: string;
  venue_name: string | null;
  venue_town: string | null;
  starts_at: string;
  duration_mins?: number;
  seats_left: number;
  adult_price_cents: number;
  extra_label: string | null;
  extra_cents: number | null;
};

const TZ = "Europe/Madrid";
const CONTACT = "colin@poshpork.com";

/**
 * One button. The booking form opens right underneath it.
 *
 * The first town in `towns` and its next free date are already picked, so most
 * people only type an email and press the pay button.
 *
 * towns   in order of preference. note: a short line shown under the date.
 *         A choice of town only appears once more than one has dates open.
 * offer   a few words about the price, such as an introductory offer.
 * main    the button at the top of the page. It also opens on #book (used when
 *         somebody backs out of the payment page) and shows the thank-you.
 * aside   something to sit next to the button, such as the quiz link.
 */
export default function BookNow({
  towns,
  main = false,
  offer,
  aside,
}: {
  towns: { town: string; note?: string }[];
  offer?: string;
  main?: boolean;
  aside?: React.ReactNode;
}) {
  const formId = useId();
  const [open, setOpen] = useState(false);
  const [booked, setBooked] = useState(false);
  const [sessions, setSessions] = useState<Session[] | null>(null);
  const [town, setTown] = useState("");
  const [dateId, setDateId] = useState("");
  const [adults, setAdults] = useState(1);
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

  useEffect(() => {
    if (!main) return;
    if (new URLSearchParams(window.location.search).get("booked") === "1") setBooked(true);
    if (window.location.hash === "#book") setOpen(true);
  }, [main]);

  // Coming back from the payment page with the browser's back button can
  // restore this page mid-"Opening…". Wake the button up again.
  useEffect(() => {
    const wake = () => setBusy(false);
    window.addEventListener("pageshow", wake);
    return () => window.removeEventListener("pageshow", wake);
  }, []);

  /* ---------- what is selected ---------- */

  const all = sessions ?? [];
  const openTowns = towns.filter((t) => all.some((s) => s.venue_town === t.town && s.seats_left > 0));
  const place = openTowns.find((t) => t.town === town) ?? openTowns[0];
  const dates = place ? all.filter((s) => s.venue_town === place.town) : [];
  const chosen = dates.find((s) => s.id === dateId && s.seats_left > 0) ?? dates.find((s) => s.seats_left > 0);

  // Never ask for more places than the date has left.
  const seats = chosen?.seats_left ?? 1;
  const nAdults = Math.min(adults, seats);
  const nChildren = Math.min(children, seats - nAdults);
  const nExtras = chosen?.extra_cents ? Math.min(extras, nAdults + nChildren) : 0;
  const price = (chosen?.adult_price_cents ?? 0) / 100;
  const extraPrice = (chosen?.extra_cents ?? 0) / 100;
  const total = nAdults * price + nExtras * extraPrice;

  const book = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chosen || busy) return;
    if (!email.includes("@")) {
      setError("We need an email to send your booking to.");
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
          email: email.trim(),
          adults: nAdults,
          children: nChildren,
          extras: nExtras,
        }),
      });
      const json = await r.json();
      if (json.url) {
        window.location.href = json.url;
        return;
      }
      setError(json.error ?? "Something went wrong. Try again.");
    } catch {
      setError("Something went wrong. Try again.");
    }
    setBusy(false);
  };

  return (
    <div className="bn" id={main ? "book" : undefined}>
      <style>{CSS}</style>

      {booked && (
        <p className="bn-done" role="status">
          <strong>You&rsquo;re booked. Thank you!</strong>
          <br />
          Your confirmation is on its way by email. If you can&rsquo;t see it, check your spam folder.
        </p>
      )}

      <button
        type="button"
        className="bn-open"
        aria-expanded={open}
        aria-controls={formId}
        onClick={() => setOpen(!open)}
      >
        {booked ? "Book more places" : "Book your place"}
      </button>

      {aside && <div className="bn-aside">{aside}</div>}

      <form id={formId} className="bn-form" hidden={!open} onSubmit={book} noValidate>
        {sessions === null ? (
          <p className="bn-small">Loading dates&hellip;</p>
        ) : !chosen || !place ? (
          <p className="bn-small">
            No dates are open right now. Email{" "}
            <a href={`mailto:${CONTACT}?subject=${encodeURIComponent("The Food Philosophy Café")}`}>{CONTACT}</a>{" "}
            and we will tell you when the next one opens.
          </p>
        ) : (
          <>
            {openTowns.length > 1 && (
              <div className="bn-towns" role="group" aria-label="Where">
                {openTowns.map((t) => (
                  <button
                    key={t.town}
                    type="button"
                    aria-pressed={t.town === place.town}
                    onClick={() => setTown(t.town)}
                  >
                    {t.town}
                  </button>
                ))}
              </div>
            )}

            <label className="bn-label" htmlFor={`${formId}-date`}>
              {place.town}, {hours(chosen)}
            </label>
            <select id={`${formId}-date`} value={chosen.id} onChange={(e) => setDateId(e.target.value)}>
              {dates.map((s) => (
                <option key={s.id} value={s.id} disabled={s.seats_left <= 0}>
                  {day(s, "long")}
                  {s.seats_left <= 0 ? " (full)" : s.seats_left <= 4 ? ` (${s.seats_left} left)` : ""}
                </option>
              ))}
            </select>
            {place.note && <p className="bn-small">{place.note}</p>}

            <Counter label="Adults" sub={[`€${money(price)} each.`, offer].filter(Boolean).join(" ")} value={nAdults}
              min={1} max={seats} onChange={setAdults} />
            <Counter label="Under 16s" sub="Free" value={nChildren}
              min={0} max={seats - nAdults} onChange={setChildren} />
            {chosen.extra_cents ? (
              <Counter label={chosen.extra_label ?? "Extra"} sub={`€${money(extraPrice)} each, optional`}
                value={nExtras} min={0} max={nAdults + nChildren} onChange={setExtras} />
            ) : null}

            <p className="bn-incl">
              <strong>Included:</strong> one coffee per adult, and a free copy of the documentary{" "}
              <i>Which Food Is Killing You?</i> to watch at home.
            </p>

            <label className="bn-label" htmlFor={`${formId}-email`}>Your email</label>
            <input
              id={`${formId}-email`}
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={!!error && !email.includes("@")}
            />

            {error && <p className="bn-error" role="alert">{error}</p>}

            <button type="submit" className="bn-pay" disabled={busy}>
              {busy ? "Opening payment…" : `Pay €${money(total)} for ${day(chosen, "short")}`}
            </button>

            <p className="bn-small">
              <strong>Money-back guarantee.</strong> If it doesn&rsquo;t change how you look at
              food, tell Colin on the day or email within 7 days.
            </p>
          </>
        )}
      </form>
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
    <div className="bn-count">
      <p>
        {label}
        <span>{sub}</span>
      </p>
      <div>
        <button type="button" aria-label={`Fewer ${label}`} disabled={value <= min}
          onClick={() => onChange(value - 1)}>&minus;</button>
        <output aria-label={label}>{value}</output>
        <button type="button" aria-label={`More ${label}`} disabled={value >= max}
          onClick={() => onChange(value + 1)}>+</button>
      </div>
    </div>
  );
}

/* ---------- dates and money ---------- */

/** "Saturday 9 January" or "Sat 9 Jan" */
const day = (s: Session, size: "long" | "short") =>
  new Date(s.starts_at)
    .toLocaleDateString("en-GB", { weekday: size, day: "numeric", month: size, timeZone: TZ })
    .replace(",", "");

/** "10:00 am to 11:30 am" */
const hours = (s: Session) => {
  const at = (ms: number) => {
    const [h, m] = new Date(ms)
      .toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: TZ })
      .split(":");
    return `${Number(h) % 12 || 12}:${m} ${Number(h) < 12 ? "am" : "pm"}`;
  };
  const start = new Date(s.starts_at).getTime();
  return `${at(start)} to ${at(start + (s.duration_mins ?? 90) * 60000)}`;
};

const money = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2));

/* ---------- styles ----------
   Inputs stay at 16px or more: below that, iPhones zoom the page when tapped. */

const CSS = `
.bn { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 18px; scroll-margin-top: 20px; }
.bn-open, .bn-pay {
  font-family: Cinzel, serif; font-weight: bold; font-size: 15px; color: #0a0a0a; cursor: pointer;
  background: linear-gradient(135deg,#a67c00,#d4af37 50%,#a67c00); border: 0; border-radius: 6px; padding: 14px 24px;
}
.bn-aside { display: flex; }
.bn-form { order: 1; flex: 0 0 100%; box-sizing: border-box; max-width: 520px; background: #0f0f0f; border: 1px solid rgba(212,175,55,.45); border-radius: 8px; padding: 20px; }
.bn-form[hidden] { display: none; }
.bn-label { display: block; font-size: 16px; font-weight: 700; margin: 0 0 8px; }
.bn-form select, .bn-form input {
  width: 100%; box-sizing: border-box; font: inherit; font-size: 17px; color: #e8e2d5; background: #000;
  border: 1px solid rgba(212,175,55,.55); border-radius: 6px; padding: 13px 14px;
}
.bn-form input::placeholder { color: #8f897c; }
.bn-small { font-size: 14px; line-height: 1.5; color: #c4bdaf; margin: 10px 0 0; }
.bn-small a { color: #d4af37; }
.bn-count { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 14px 0 0; }
.bn-incl { margin: 18px 0; padding: 12px 14px; font-size: 15px; line-height: 1.5; border-radius: 6px; background: rgba(212,175,55,.12); }
.bn-count p { margin: 0; font-size: 16px; font-weight: 700; line-height: 1.4; }
.bn-count p span { display: block; font-size: 14px; font-weight: 400; color: #c4bdaf; }
.bn-count div { display: flex; align-items: center; gap: 10px; }
.bn-count output { min-width: 24px; text-align: center; font-size: 20px; font-variant-numeric: tabular-nums; }
.bn-count button { width: 44px; height: 44px; border-radius: 50%; border: 1px solid rgba(212,175,55,.55); background: transparent; color: #d4af37; font-size: 20px; line-height: 1; cursor: pointer; }
.bn-count button:disabled { opacity: .3; cursor: default; }
.bn-pay { width: 100%; margin-top: 16px; padding: 17px 16px; font-size: 17px; }
.bn-pay:disabled { opacity: .6; cursor: default; }
.bn-error { margin: 12px 0 0; font-size: 15px; color: #f0a8a0; }
.bn-towns { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 10px; margin-bottom: 16px; }
.bn-towns button { font: inherit; font-weight: 700; padding: 13px 10px; cursor: pointer; border-radius: 6px; border: 1px solid rgba(212,175,55,.55); color: #d4af37; background: transparent; }
.bn-towns button[aria-pressed="true"] { color: #0a0a0a; background: #d4af37; }
.bn-done { flex: 0 0 100%; box-sizing: border-box; margin: 0; padding: 16px 18px; font-size: 16px; line-height: 1.5; border-radius: 8px; border: 1px solid #6fbf8b; background: rgba(111,191,139,.12); }
.bn button:focus-visible, .bn select:focus-visible, .bn input:focus-visible { outline: 3px solid #d4af37; outline-offset: 2px; }
@media (max-width: 700px) {
  .bn-open { flex: 0 0 100%; padding: 16px; font-size: 17px; }
  .bn-aside { order: 2; }
}
`;
