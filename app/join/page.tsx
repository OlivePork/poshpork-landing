"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

type Table = {
  id: string;
  name: string;
  colour: string | null;
  seats_taken: number;
  seats_soft: number;
};

type RoomInfo = { id: string; code: string; name: string | null; status: string };

type Question = {
  id: string;
  order_number: number;
  question_text: string;
  options: string[];
  verdict_group: string | null;
  kind: string | null;   // 'profile' | 'quiz' for games, null for the film
  round: number | null;
};

type Profile = {
  table_id: string;
  table_name: string;
  colour: string | null;
  suspects: { key: string; name: string; line: string }[];
};

type State = {
  status: string;
  question_open: boolean;
  revealed: boolean;
  question: Question | null;
  reveal: { correct_answer: string | null; explanation: string | null; stamp: string | null } | null;
  profiles: Profile[] | null;
  table_mode: boolean;
  tally: Record<string, number>;
  answered: number;
  expected: number;
  players: number;
  mine: string | null;
  set_by: string | null;
  player_id: string | null;
  table_id: string | null;
  table_name: string | null;
};

const TOKEN_KEY = "poshpork.deviceToken";
const CODE_KEY = "poshpork.roomCode";
const NAME_KEY = "poshpork.playerName";
const POLL_MS = 1500;

function deviceToken() {
  let t = window.localStorage.getItem(TOKEN_KEY);
  if (!t) {
    t = crypto.randomUUID();
    window.localStorage.setItem(TOKEN_KEY, t);
  }
  return t;
}

/* ------------------------------------------------------------------ */

export default function JoinPage() {
  const [step, setStep] = useState<"code" | "waiting" | "seat" | "playing">("code");
  const [venueSlug, setVenueSlug] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [room, setRoom] = useState<RoomInfo | null>(null);
  const [tables, setTables] = useState<Table[]>([]);
  const [tableId, setTableId] = useState<string | null>(null);
  const [state, setState] = useState<State | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [pendingAnswer, setPendingAnswer] = useState<string | null>(null);
  const [forceTable, setForceTable] = useState<Table | null>(null);
  const [moving, setMoving] = useState(false);
  const [answerError, setAnswerError] = useState("");

  const tokenRef = useRef<string>("");
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastQuestionRef = useRef<string | null>(null);

  useEffect(() => {
    tokenRef.current = deviceToken();
    const savedName = window.localStorage.getItem(NAME_KEY);
    if (savedName) setName(savedName);

    // Arriving from a venue (?v=son-mir) after paying: find the room the
    // venue currently has open and skip the code step entirely.
    const params = new URLSearchParams(window.location.search);
    const venue = params.get("v");

    if (venue) {
      // Guests scan the moment the lobby screen goes up, which is almost
      // always before staff have opened the room. So wait for it rather
      // than sending them to a code box they cannot fill.
      setVenueSlug(venue);
      setStep("waiting");
      return;
    }

    // Arriving from a QR code that carries the room (?c=ABC123).
    const scanned = params.get("c");
    if (scanned) {
      lookUp(scanned);
      return;
    }

    const saved = window.localStorage.getItem(CODE_KEY);
    if (saved) {
      setCode(saved);
      lookUp(saved, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------------- lookup ---------------- */

  const lookUp = useCallback(async (raw: string, silent = false) => {
    const c = raw.trim().toUpperCase();
    if (c.length < 4) {
      if (!silent) setError("Enter the room code.");
      return;
    }

    setBusy(true);
    setError("");

    try {
      const r = await fetch("/api/room/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: c }),
      });
      const json = await r.json();

      if (!r.ok) {
        if (!silent) setError(json.error ?? "Could not find that room.");
        window.localStorage.removeItem(CODE_KEY);
        setBusy(false);
        return;
      }

      setRoom(json.room);
      setTables(json.tables ?? []);
      setCode(c);
      setStep("seat");
    } catch {
      if (!silent) setError("Something went wrong. Try again.");
    }

    setBusy(false);
  }, []);

  /* ---------------- take a seat ---------------- */

  const takeSeat = useCallback(
    async (wantTable: string | null, force = false, newTable = false, move = false) => {
      if (!name.trim()) {
        setError("Enter your name.");
        return;
      }

      setBusy(true);
      setError("");

      try {
        const r = await fetch("/api/room/join", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            code,
            name,
            device_token: tokenRef.current,
            table_id: wantTable,
            force,
            new_table: newTable,
            move,
          }),
        });
        const json = await r.json();

        if (!r.ok) {
          if (json.needsForce && wantTable) {
            // Offer to join anyway rather than blocking a group of five.
            setForceTable(tables.find((t) => t.id === wantTable) ?? null);
            setBusy(false);
            return;
          }
          setError(json.error ?? "Could not join.");
          setBusy(false);
          return;
        }

        window.localStorage.setItem(CODE_KEY, code);
        window.localStorage.setItem(NAME_KEY, name.trim());
        setTableId(json.player?.table_id ?? null);
        setTables(json.tables ?? []);
        setForceTable(null);
        setMoving(false);
        setStep("playing");
      } catch {
        setError("Something went wrong. Try again.");
      }

      setBusy(false);
    },
    [code, name, tables],
  );

  /* ---------------- waiting for the room to open ---------------- */

  useEffect(() => {
    if (step !== "waiting" || !venueSlug) return;

    let stopped = false;

    const look = async () => {
      try {
        const r = await fetch(`/api/room/for-venue?slug=${encodeURIComponent(venueSlug)}`, {
          cache: "no-store",
        });
        if (!r.ok) return;
        const json = await r.json();
        if (json?.code && !stopped) {
          stopped = true;
          lookUp(json.code, true);
        }
      } catch {
        /* try again on the next tick */
      }
    };

    look();
    const id = setInterval(look, 4000);
    return () => {
      stopped = true;
      clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, venueSlug]);

  /* ---------------- polling ---------------- */

  useEffect(() => {
    if (step !== "playing") return;

    const tick = async () => {
      try {
        const r = await fetch(
          `/api/room/state?code=${encodeURIComponent(code)}&token=${encodeURIComponent(tokenRef.current)}`,
          { cache: "no-store" },
        );
        if (!r.ok) return;
        const json = (await r.json()) as State;

        // A new question clears any optimistic local state.
        const qid = json.question?.id ?? null;
        if (qid !== lastQuestionRef.current) {
          lastQuestionRef.current = qid;
          setPendingAnswer(null);
        }

        setState(json);
      } catch {
        /* a missed poll simply succeeds on the next one */
      }
    };

    tick();
    pollRef.current = setInterval(tick, POLL_MS);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [step, code]);

  /* ---------------- answer ---------------- */

  const answer = useCallback(
    async (option: string) => {
      setPendingAnswer(option);
      setAnswerError("");
      try {
        const r = await fetch("/api/room/answer", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            code,
            device_token: tokenRef.current,
            answer: option,
          }),
        });
        if (!r.ok) {
          const j = await r.json().catch(() => ({}));
          setPendingAnswer(null);
          setAnswerError(
            r.status === 409
              ? "That question has just closed."
              : `Your answer didn\u2019t save. Tap it again.${j.detail ? ` (${j.detail})` : ""}`,
          );
        }
      } catch {
        setPendingAnswer(null);
        setAnswerError("No connection. Tap your answer again.");
      }
    },
    [code],
  );

  const leave = () => {
    window.localStorage.removeItem(CODE_KEY);
    setStep("code");
    setRoom(null);
    setState(null);
    setTableId(null);
  };

  /* ---------------- render ---------------- */

  // What is currently in: the confirmed answer, or the one just tapped.
  const current = state?.mine ?? pendingAnswer;
  const setBy = state?.set_by ?? null;
  const myName = name.trim();
  const someoneElseSetIt =
    !!state?.table_mode && !!setBy && !!myName && setBy.toLowerCase() !== myName.toLowerCase();

  const eyebrow = (q: Question) =>
    q.kind === "cafe"
      ? q.verdict_group ? "Your own vote" : "The Food Philosophy Caf\u00e9"
      : q.kind === "profile"
      ? "Which suspect are you?"
      : q.round
        ? `Round ${q.round}`
        : q.verdict_group
          ? "Your verdict"
          : `Evidence ${String(q.order_number).padStart(2, "0")}`;

  return (
    <main className="pj">
      <style>{CSS}</style>

      <div className="pj-inner">
        {/* -------- code -------- */}
        {step === "code" && (
          <div className="pj-card">
            <p className="pj-eyebrow">Which Food Is Killing You?</p>
            <h1 className="pj-title">Join the jury</h1>
            <p className="pj-lede">Enter the code on the screen.</p>

            <input
              className="pj-code"
              inputMode="text"
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              maxLength={8}
              placeholder="ABC123"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              onKeyDown={(e) => e.key === "Enter" && lookUp(code)}
            />

            {error && <p className="pj-error">{error}</p>}

            <button className="pj-btn" disabled={busy} onClick={() => lookUp(code)}>
              {busy ? "Looking\u2026" : "Continue"}
            </button>
          </div>
        )}

        {/* -------- waiting for the room to open -------- */}
        {step === "waiting" && (
          <div className="pj-card pj-waiting">
            <div className="pj-pulse" />
            <p className="pj-eyebrow">You&apos;re in the right place</p>
            <h1 className="pj-title">Nearly ready</h1>
            <p className="pj-lede">
              The screening is about to start. Put your phone down &mdash; this page will
              let you in by itself the moment it opens.
            </p>
            <p className="pj-meta">Nothing to pay. Nothing to do.</p>

            <button className="pj-quiet" onClick={() => { setStep("code"); setVenueSlug(null); }}>
              I have a code instead
            </button>
          </div>
        )}

        {/* -------- seat -------- */}
        {step === "seat" && (
          <div className="pj-card">
            <p className="pj-eyebrow">{room?.name ?? `Room ${room?.code}`}</p>
            <h1 className="pj-title">Take your seat</h1>

            <label className="pj-label">Your name</label>
            <input
              className="pj-input"
              placeholder="First name"
              maxLength={40}
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && takeSeat(null)}
            />

            {/* Most people just sit down. This is the whole flow for them. */}
            <button
              className="pj-btn"
              disabled={busy || !name.trim()}
              onClick={() => takeSeat(null)}
            >
              {busy ? "Finding you a seat\u2026" : "Sit me anywhere"}
            </button>

            {tables.length > 0 && (
              <>
                <button
                  className="pj-secondary"
                  disabled={busy || !name.trim()}
                  onClick={() => takeSeat(null, false, true)}
                >
                  Start our own table
                </button>

                <p className="pj-or">or join people you know</p>
                <div className="pj-tables">
                  {tables.map((t) => {
                    const full = t.seats_taken >= 12;
                    const atSize = t.seats_taken >= t.seats_soft;
                    return (
                      <button
                        key={t.id}
                        className="pj-table"
                        disabled={busy || full || !name.trim()}
                        onClick={() => takeSeat(t.id)}
                      >
                        <span className="pj-table-dot" style={{ background: t.colour ?? "#d4af37" }} />
                        <span>{t.name}</span>
                        <span className="pj-table-seats">
                          {full
                            ? "full"
                            : atSize
                              ? `${t.seats_taken} \u00b7 join anyway`
                              : `${t.seats_taken} of ${t.seats_soft}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            <p className="pj-hint">
              Your table answers together. Talk it through, then anyone can put it in.
            </p>

            {error && <p className="pj-error">{error}</p>}

            <button className="pj-quiet" onClick={() => setStep("code")}>
              Different room
            </button>
          </div>
        )}

        {/* -------- move to another table -------- */}
        {moving && (
          <div className="pj-modal">
            <div className="pj-card">
              <p className="pj-eyebrow">Change table</p>
              <h1 className="pj-title">Where are you sitting?</h1>

              <div className="pj-tables">
                {tables.map((t) => {
                  const here = t.id === tableId;
                  const full = t.seats_taken >= 12;
                  const atSize = t.seats_taken >= t.seats_soft;
                  return (
                    <button
                      key={t.id}
                      className={`pj-table ${here ? "is-on" : ""}`}
                      disabled={busy || here || full}
                      onClick={() => takeSeat(t.id, false, false, true)}
                    >
                      <span className="pj-table-dot" style={{ background: t.colour ?? "#d4af37" }} />
                      <span>{t.name}</span>
                      <span className="pj-table-seats">
                        {here ? "you are here" : full ? "full" : atSize ? `${t.seats_taken} \u00b7 join anyway` : `${t.seats_taken} of ${t.seats_soft}`}
                      </span>
                    </button>
                  );
                })}
              </div>

              <button
                className="pj-secondary"
                disabled={busy}
                onClick={() => takeSeat(null, false, true, true)}
              >
                Start a new table
              </button>

              {error && <p className="pj-error">{error}</p>}

              <button className="pj-quiet" onClick={() => { setMoving(false); setError(""); }}>
                Never mind
              </button>
            </div>
          </div>
        )}

        {/* -------- join a table that is already at its usual size -------- */}
        {forceTable && (
          <div className="pj-modal">
            <div className="pj-card">
              <p className="pj-eyebrow">{forceTable.name}</p>
              <h1 className="pj-title">
                {forceTable.seats_taken} already here
              </h1>
              <p className="pj-lede">
                That is a full table by the usual count. Join it anyway if you are
                sitting together &mdash; a table can hold up to twelve.
              </p>

              <button
                className="pj-btn"
                disabled={busy}
                onClick={() => takeSeat(forceTable.id, true, false, moving)}
              >
                {busy ? "Joining\u2026" : "Join them anyway"}
              </button>

              <button className="pj-quiet" onClick={() => setForceTable(null)}>
                Pick a different table
              </button>
            </div>
          </div>
        )}

        {/* -------- playing -------- */}
        {step === "playing" && (
          <div className="pj-play">
            {state?.question && state.question_open ? (
              <div className="pj-card">
                <p className="pj-eyebrow">{eyebrow(state.question)}</p>

                {state.table_mode && state.table_name && (
                  <p className="pj-table-tag">{state.table_name} &mdash; answer together</p>
                )}

                <h1 className="pj-question">{state.question.question_text}</h1>

                <div className={`pj-options${current ? " has-choice" : ""}`}>
                  {state.question.options.map((opt) => (
                    <button
                      key={opt}
                      className={`pj-option ${current === opt ? "is-chosen" : ""}`}
                      onClick={() => answer(opt)}
                    >
                      {opt}
                      {current === opt && <span className="pj-tick">&#10003;</span>}
                      {current === opt && <span className="pj-locked">Your answer</span>}
                    </button>
                  ))}
                </div>

                {answerError && <p className="pj-error">{answerError}</p>}

                {current && (
                  <div className={`pj-status ${someoneElseSetIt ? "is-other" : ""}`}>
                    {state.table_mode && someoneElseSetIt ? (
                      <>
                        <strong>{setBy}</strong> put in <strong>{current}</strong> for your table.
                      </>
                    ) : (
                      <>
                        <strong>&#10003; {state.table_mode ? "Your table\u2019s answer is in." : "Your answer is in."}</strong>
                      </>
                    )}
                    <span className="pj-status-sub">
                      Waiting for the reveal &middot; {state.answered} of {state.expected || state.players}{" "}
                      {state.table_mode ? "tables" : "people"} answered
                    </span>
                    <span className="pj-status-sub">Changed your mind? Tap another answer before the host reveals it.</span>
                  </div>
                )}
              </div>
            ) : state?.question && state.revealed ? (
              <RevealCard state={state} />
            ) : (
              <div className="pj-card pj-waiting">
                <div className="pj-pulse" />
                <p className="pj-eyebrow">
                  {state?.table_name ? state.table_name : "You're in"}
                </p>
                <h1 className="pj-title">Watch the screen</h1>
                <p className="pj-lede">
                  The next question will appear here. Keep this open.
                </p>
                {state && (
                  <p className="pj-meta">
                    {state.players} {state.players === 1 ? "person" : "people"} in the room
                  </p>
                )}

                <button
                  className="pj-quiet"
                  onClick={async () => {
                    // Refresh the table list before showing the picker.
                    try {
                      const r = await fetch("/api/room/join", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ code, device_token: tokenRef.current }),
                      });
                      const json = await r.json();
                      if (json.tables) setTables(json.tables);
                    } catch {
                      /* work with what we have */
                    }
                    setMoving(true);
                  }}
                >
                  Sitting somewhere else?
                </button>
              </div>
            )}

            <button className="pj-quiet" onClick={leave}>
              Leave the room
            </button>
          </div>
        )}
      </div>
    </main>
  );
}

/* ------------------------------------------------------------------ */
/* What the phone shows when the host reveals a game question          */
/* ------------------------------------------------------------------ */

function RevealCard({ state }: { state: State }) {
  const q = state.question!;

  if (q.kind === "profile") {
    const mineProfile = state.profiles?.find((p) => p.table_id === state.table_id) ?? null;
    const sus = mineProfile?.suspects ?? [];
    return (
      <div className="pj-card pj-reveal">
        <p className="pj-eyebrow">The court has decided</p>
        <p className="pj-lede" style={{ margin: "0 0 8px" }}>
          {state.table_name ? `${state.table_name} is most like` : "Your table is most like"}
        </p>
        <h1 className="pj-title pj-suspect">
          {sus.length === 0
            ? "\u2026nobody yet"
            : sus.length === 1
              ? sus[0].name
              : `Half ${sus.map((s) => s.name).join(", half ")}`}
        </h1>
        {sus.length === 1 && <p className="pj-lede">{sus[0].line}</p>}
        {sus.length > 1 && <p className="pj-lede">The court cannot decide.</p>}
      </div>
    );
  }

  const right = state.reveal?.correct_answer ?? null;
  const ok = !!state.mine && state.mine === right;

  return (
    <div className="pj-card pj-reveal">
      <p className="pj-eyebrow">{q.round ? `Round ${q.round}` : "The answer"}</p>
      <h1 className={`pj-title ${ok ? "pj-ok" : "pj-no"}`}>
        {!state.mine ? "No answer went in" : ok ? "Correct!" : "Not quite"}
      </h1>
      {state.mine && !ok && (
        <p className="pj-lede" style={{ margin: "0 0 6px" }}>
          {state.table_mode ? "Your table said" : "You said"} <strong>{state.mine}</strong>.
        </p>
      )}
      {right && (
        <p className="pj-answer">The answer: <strong>{right}</strong></p>
      )}
      {state.reveal?.explanation && <p className="pj-explain">{state.reveal.explanation}</p>}
      {state.reveal?.stamp && <span className="pj-stamp">{state.reveal.stamp.toUpperCase()}</span>}
    </div>
  );
}

/* ------------------------------------------------------------------ */

const CSS = `
.pj { min-height: 100dvh; background: #0a0a0a; color: #f2ece1;
  font-family: Georgia, serif; display: grid; place-items: center;
  padding: 20px; }
.pj-inner { width: min(460px, 100%); }
.pj-card { border: 1px solid rgba(212,175,55,.4); border-radius: 10px;
  background: linear-gradient(180deg, rgba(24,24,24,.97), rgba(14,14,14,.97));
  padding: clamp(24px, 6vw, 36px); text-align: center; }
.pj-eyebrow { font-size: 11px; letter-spacing: .28em; text-transform: uppercase;
  color: #d4af37; opacity: .8; margin: 0 0 14px; }
.pj-title { font-family: Cinzel, serif; font-size: clamp(24px, 6vw, 32px);
  color: #d4af37; margin: 0 0 12px; line-height: 1.15; }
.pj-question { font-family: Cinzel, serif; font-size: clamp(21px, 5.5vw, 28px);
  color: #f2ece1; margin: 0 0 26px; line-height: 1.25; }
.pj-lede { font-size: 15px; line-height: 1.6; opacity: .7; margin: 0 0 24px; }
.pj-meta { font-size: 13px; opacity: .45; margin: 20px 0 0; }
.pj-hint { font-size: 13px; line-height: 1.5; opacity: .55; margin: 14px 0 0;
  text-align: left; }

.pj-table-tag { display: inline-block; font-size: 11px; letter-spacing: .16em;
  text-transform: uppercase; color: #d4af37; opacity: .65;
  border: 1px solid rgba(212,175,55,.35); border-radius: 3px;
  padding: 4px 10px; margin: 0 0 18px; }

.pj-code { width: 100%; padding: 18px 12px; margin: 0 0 16px;
  font-family: Cinzel, serif; font-size: clamp(28px, 9vw, 40px);
  letter-spacing: .3em; text-align: center; text-transform: uppercase;
  background: #000; color: #d4af37;
  border: 1px solid rgba(212,175,55,.45); border-radius: 8px; }
.pj-code:focus { outline: none; border-color: #d4af37; }

.pj-label { display: block; text-align: left; font-size: 11px;
  letter-spacing: .2em; text-transform: uppercase; opacity: .5;
  margin: 18px 0 8px; }
.pj-input { width: 100%; padding: 14px; font: inherit; font-size: 17px;
  background: #000; color: #f2ece1;
  border: 1px solid rgba(212,175,55,.4); border-radius: 6px; }
.pj-input:focus { outline: none; border-color: #d4af37; }

.pj-secondary { width: 100%; margin-top: 12px; padding: 15px;
  font-family: Cinzel, serif; font-size: 15px; cursor: pointer;
  color: #d4af37; background: transparent;
  border: 1px solid rgba(212,175,55,.45); border-radius: 8px; }
.pj-secondary:disabled { opacity: .35; cursor: default; }
.pj-or { margin: 22px 0 12px; font-size: 12px; letter-spacing: .18em;
  text-transform: uppercase; opacity: .4; }
.pj-modal { position: fixed; inset: 0; z-index: 40; display: grid;
  place-items: center; padding: 20px; background: rgba(10,10,10,.92); }
.pj-modal .pj-card { width: min(400px, 100%); }
.pj-tables { display: grid; gap: 8px; }
.pj-table { display: flex; align-items: center; gap: 12px; width: 100%;
  padding: 14px 16px; font: inherit; font-size: 16px; text-align: left;
  cursor: pointer; color: #f2ece1; background: rgba(255,255,255,.03);
  border: 1px solid rgba(255,255,255,.14); border-radius: 6px; }
.pj-table.is-on { border-color: #d4af37; }
.pj-table:disabled { opacity: .3; cursor: not-allowed; }
.pj-table-dot { width: 12px; height: 12px; border-radius: 50%; flex: none; }
.pj-table-seats { margin-left: auto; font-size: 12px; opacity: .5;
  letter-spacing: .1em; text-transform: uppercase; }

.pj-options { display: grid; gap: 12px; }
.pj-option { position: relative; width: 100%; padding: 22px 16px;
  font-family: Cinzel, serif; font-size: clamp(17px, 4.5vw, 21px);
  cursor: pointer; color: #f2ece1; background: rgba(255,255,255,.04);
  border: 1px solid rgba(212,175,55,.4); border-radius: 8px;
  transition: background .15s ease, border-color .15s ease; }
.pj-option:active { background: rgba(212,175,55,.2); }
.pj-option.is-chosen { background: rgba(212,175,55,.26);
  border-color: #d4af37; color: #fff; }
.pj-options.has-choice .pj-option:not(.is-chosen) { opacity: .45; }
.pj-locked { display: block; margin-top: 6px; font-family: Georgia, serif; font-size: 11px;
  letter-spacing: .18em; text-transform: uppercase; color: #d4af37; }
.pj-tick { position: absolute; right: 16px; top: 50%;
  transform: translateY(-50%); font-size: 18px; color: #d4af37; }

.pj-status { margin: 20px 0 0; padding: 14px 16px; font-size: 14px;
  line-height: 1.55; border-radius: 6px;
  background: rgba(212,175,55,.08); border: 1px solid rgba(212,175,55,.2); }
.pj-status.is-other { background: rgba(201,139,94,.12);
  border-color: rgba(201,139,94,.35); }
.pj-status strong { color: #d4af37; }
.pj-status-sub { display: block; margin-top: 6px; font-size: 12.5px; opacity: .6; }

.pj-reveal { animation: pjIn .5s ease both; }
@keyframes pjIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
.pj-ok { color: #8fd19e; }
.pj-no { color: #e0a0a0; }
.pj-suspect { font-size: clamp(28px, 7vw, 38px); }
.pj-answer { font-size: 17px; margin: 0 0 14px; }
.pj-answer strong { color: #d4af37; }
.pj-explain { font-size: 15px; line-height: 1.6; opacity: .85; margin: 0 0 14px; text-align: left; }
.pj-stamp { display: inline-block; font-family: Cinzel, serif; font-size: 11px;
  letter-spacing: .12em; color: #8fd19e; border: 2px solid #8fd19e; border-radius: 4px; padding: 2px 8px; }

.pj-btn { width: 100%; margin-top: 22px; padding: 17px;
  font-family: Cinzel, serif; font-size: 17px; font-weight: bold;
  cursor: pointer; color: #0a0a0a; border: none; border-radius: 8px;
  background: linear-gradient(135deg,#a67c00,#d4af37 50%,#a67c00); }
.pj-btn:disabled { opacity: .45; cursor: default; }

.pj-quiet { display: block; width: 100%; margin: 18px auto 0;
  background: none; border: none; color: #d4af37; opacity: .55;
  font: inherit; font-size: 13px; cursor: pointer;
  text-decoration: underline; text-underline-offset: 3px; }

.pj-error { margin: 12px 0 0; font-size: 14px; color: #e0a0a0; }

.pj-waiting { position: relative; }
.pj-pulse { width: 12px; height: 12px; border-radius: 50%; background: #d4af37;
  margin: 0 auto 20px; animation: pjPulse 2s ease-in-out infinite; }
@keyframes pjPulse {
  0%, 100% { opacity: .3; transform: scale(1); }
  50% { opacity: 1; transform: scale(1.3); }
}
@media (prefers-reduced-motion: reduce) {
  .pj-pulse { animation: none; opacity: .7; }
  .pj-reveal { animation: none; }
}
`;