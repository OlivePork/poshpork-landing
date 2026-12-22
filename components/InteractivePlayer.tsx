"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Bunny Stream's player speaks Player.js: a small script that talks to the
 * player inside the iframe. Loaded once, on demand.
 */
type BunnyPlayer = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  on(event: string, cb: (data?: any) => void): void;
  off?(event: string): void;
  play(): void;
  pause(): void;
};

const PLAYERJS_SRC = "https://assets.mediadelivery.net/playerjs/playerjs-latest.min.js";
let playerjsLoading: Promise<void> | null = null;

function loadPlayerJs(): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  if ((window as any).playerjs) return Promise.resolve();
  if (playerjsLoading) return playerjsLoading;
  playerjsLoading = new Promise<void>((resolve, reject) => {
    const el = document.createElement("script");
    el.src = PLAYERJS_SRC;
    el.async = true;
    el.onload = () => resolve();
    el.onerror = () => {
      playerjsLoading = null;
      reject(new Error("Player.js failed to load"));
    };
    document.head.appendChild(el);
  });
  return playerjsLoading;
}
import { useRoomHost, RoomSetup, RoomBanner, RoomStandings, ROOM_CSS } from "@/components/RoomHost";

export type Question = {
  id: string;
  order_number: number;
  timestamp_seconds: number;
  question_text: string;
  options: string[];
  hold_seconds: number | null;
  verdict_group: string | null;
};

type Mode = "interactive" | "group" | "off";

type VenueInfo = {
  slug: string;
  name: string;
  town: string | null;
  seats: number;
  free: boolean;
  openRoom: string | null;
};

type VerdictRow = {
  question_id: string;
  suspect: string;
  order_number: number;
  option_a: string;
  votes_a: number;
  option_b: string;
  votes_b: number;
};

type Tally = {
  everyone: VerdictRow[];
  room: { name: string | null; verdict: VerdictRow[] } | null;
};

const MODE_KEY = "poshpork.answerMode";
const SIZE_KEY = "poshpork.groupSize";
// Long enough for a table to actually talk. Ten seconds only ever
// produced the fastest person's opinion.
const DEFAULT_HOLD = 30;
// Below this many verdicts the global tally says more about the sample
// than about anything else, so it stays closed.
const GLOBAL_FLOOR = 50;
const FIRE_WINDOW = 4;

export default function InteractivePlayer({
  videoId,
  embedUrl,
  questions,
  lang = "en",
}: {
  videoId: string;
  /** Signed Bunny embed link, made on the server. */
  embedUrl: string;
  questions: Question[];
  lang?: string;
}) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<BunnyPlayer | null>(null);

  const playVideo = useCallback(() => {
    try { playerRef.current?.play(); } catch { /* not ready yet */ }
  }, []);
  const pauseVideo = useCallback(() => {
    try { playerRef.current?.pause(); } catch { /* not ready yet */ }
  }, []);
  const firedRef = useRef<Set<string>>(new Set());
  const askedAtRef = useRef<number>(0);
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const sessionIdRef = useRef<string | null>(null);

  const [mode, setMode] = useState<Mode>("interactive");
  const [groupSize, setGroupSize] = useState(1);
  const [showSetup, setShowSetup] = useState(true);
  const [agreed, setAgreed] = useState(false);
  const [isFull, setIsFull] = useState(false);

  const [screen, setScreen] = useState<Question[] | null>(null);
  const [remaining, setRemaining] = useState(0);
  const [held, setHeld] = useState(false);
  const [picks, setPicks] = useState<Record<string, string>>({});
  const [sent, setSent] = useState(false);
  const [showStandings, setShowStandings] = useState(false);
  const [tally, setTally] = useState<Tally | null>(null);
  const [tallyLoading, setTallyLoading] = useState(false);
  const [venues, setVenues] = useState<VenueInfo[]>([]);
  const [venue, setVenue] = useState<VenueInfo | null>(null);

  const modeRef = useRef(mode);
  const screenRef = useRef(screen);
  const picksRef = useRef(picks);
  const groupSizeRef = useRef(groupSize);
  const langRef = useRef(lang);
  useEffect(() => void (modeRef.current = mode), [mode]);
  useEffect(() => void (screenRef.current = screen), [screen]);
  useEffect(() => void (picksRef.current = picks), [picks]);
  useEffect(() => void (groupSizeRef.current = groupSize), [groupSize]);
  useEffect(() => void (langRef.current = lang), [lang]);

  // Live room: everyone answers on their own phone.
  const room = useRoomHost(lang);
  const roomRef = useRef(room);
  useEffect(() => void (roomRef.current = room), [room]);

  /**
   * Venue staff should not have to know that starting the film and opening
   * a room are two different things.
   *
   * One venue: the room is opened for them, or the one already open is
   * adopted. More than one — somebody running a winery themselves and a
   * hotel for a client — and they are asked which, once.
   */
  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const r = await fetch("/api/room/my-venue", { cache: "no-store" });
        if (!r.ok) return;
        const json = await r.json();
        if (cancelled) return;

        const list = (json.venues ?? []) as VenueInfo[];
        setVenues(list);

        if (list.length === 1) setVenue(list[0]);
      } catch {
        /* the host can still open one by hand */
      }
    })();

    return () => { cancelled = true; };
  }, []);

  /** Open a room for the chosen venue, or adopt the one already running. */
  useEffect(() => {
    if (!venue) return;

    let cancelled = false;

    (async () => {
      if (venue.openRoom) {
        roomRef.current.adopt(venue.openRoom);
        return;
      }
      await roomRef.current.create(venue.name, 6, "table", venue.slug);
      if (cancelled) return;
    })();

    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [venue]);

  useEffect(() => {
    const saved = window.localStorage.getItem(MODE_KEY) as Mode | null;
    if (saved === "interactive" || saved === "group" || saved === "off") setMode(saved);
    const size = Number(window.localStorage.getItem(SIZE_KEY));
    if (size > 0) setGroupSize(size);
  }, []);

  const persist = (m: Mode, size: number) => {
    window.localStorage.setItem(MODE_KEY, m);
    window.localStorage.setItem(SIZE_KEY, String(size));
  };

  const stopTick = useCallback(() => {
    if (tickRef.current) clearInterval(tickRef.current);
    tickRef.current = null;
  }, []);

  const submit = useCallback(
    (questionId: string, answer: string | null, voteCount = 1) => {
      const sid = sessionIdRef.current;
      if (!sid) return;
      fetch("/api/answers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          session_id: sid,
          question_id: questionId,
          answer,
          vote_count: voteCount,
          answer_mode: modeRef.current,
          lang: langRef.current,
          group_size: groupSizeRef.current,
          seconds_to_answer: Number(((Date.now() - askedAtRef.current) / 1000).toFixed(1)),
        }),
        keepalive: true,
      }).catch(() => {});
    },
    [],
  );

  const closeScreen = useCallback(
    (record: boolean) => {
      const qs = screenRef.current;
      stopTick();

      if (qs && record) {
        // A group answers once. The room agreed, so the answer is recorded
        // on behalf of everyone in it.
        const votes = modeRef.current === "group" ? Math.max(groupSizeRef.current, 1) : 1;
        const current = picksRef.current;
        qs.forEach((q) => submit(q.id, current[q.id] ?? null, votes));
      }

      if (roomRef.current.code) roomRef.current.closeQuestion();

      setScreen(null);
      setPicks({});
      setHeld(false);
      setSent(false);
      playVideo();
    },
    [stopTick, submit, playVideo],
  );

  const pick = useCallback((questionId: string, option: string) => {
    setPicks((prev) => ({ ...prev, [questionId]: option }));
  }, []);

  /**
   * The verdict tally, fetched only once the room has delivered.
   *
   * Not a reveal and not a correction — there is no right answer to a
   * verdict. It is simply what the room decided, and what everyone else
   * decided before them, which is the thing worth arguing about
   * afterwards.
   */
  const loadTally = useCallback(async () => {
    setTallyLoading(true);
    try {
      const code = roomRef.current.code;
      const r = await fetch(`/api/verdict${code ? `?code=${encodeURIComponent(code)}` : ""}`, {
        cache: "no-store",
      });
      if (r.ok) setTally(await r.json());
    } catch {
      /* the verdict still stands without it */
    }
    setTallyLoading(false);
  }, []);

  const ask = useCallback(
    (group: Question[]) => {
      group.forEach((q) => firedRef.current.add(q.id));
      askedAtRef.current = Date.now();
      setScreen(group);
      setPicks({});
      setHeld(false);
      setSent(false);
      pauseVideo();

      // Push it to the phones, if a room is running.
      const inRoom = !!roomRef.current.code;
      if (inRoom) {
        roomRef.current.openQuestion(group[0].id);
      }

      // The clock runs in a room as well as in group mode. In a hotel the
      // person who started the film is usually at the bar by now, and a
      // film that waits for a button nobody is standing next to simply
      // stops.
      if (modeRef.current !== "group" && !inRoom) return;

      const hold = group[0].hold_seconds ?? DEFAULT_HOLD;
      setRemaining(hold);
      stopTick();
      tickRef.current = setInterval(() => {
        setRemaining((r) => {
          if (r <= 0.1) {
            stopTick();
            closeScreen(true);
            return 0;
          }
          return Math.round((r - 0.1) * 10) / 10;
        });
      }, 100);
    },
    [stopTick, closeScreen, pauseVideo],
  );

  /**
   * When every table has answered, move on.
   *
   * Waiting for a button once the room is already in is just dead air
   * while sixteen people look at a frozen screen. The clock stays as a
   * backstop for the table that never answers; this handles the ordinary
   * case, which is that everybody does.
   *
   * A short grace period first, so the last person sees their own answer
   * land rather than having the screen snatched away as they tap.
   */
  useEffect(() => {
    if (!screen || sent) return;
    if (!room.code) return;

    const { answered, expected } = room.state;
    if (expected <= 0 || answered < expected) return;

    const t = window.setTimeout(() => {
      if (screenRef.current) closeScreen(true);
    }, 2500);

    return () => window.clearTimeout(t);
  }, [screen, sent, room.code, room.state, closeScreen]);

  const questionsRef = useRef(questions);
  const askRef = useRef(ask);
  useEffect(() => void (questionsRef.current = questions), [questions]);
  useEffect(() => void (askRef.current = ask), [ask]);

  // Switching language swaps the video, so previously fired questions
  // must be allowed to fire again on the new one.
  useEffect(() => {
    firedRef.current = new Set();
  }, [videoId]);

  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;

    let cancelled = false;

    // Bunny's own fullscreen button would put only the iframe fullscreen,
    // and the question overlays live outside it. The iframe is rendered
    // without allowfullscreen, so that button does nothing and people use
    // ours, which fullscreens the frame and brings the overlays with it.

    const onTime = (data?: { seconds?: number }) => {
      const seconds = Number(data?.seconds ?? 0);
      if (modeRef.current === "off" || screenRef.current) return;
      for (const q of questionsRef.current) {
        if (firedRef.current.has(q.id)) continue;

        // The verdict gets a wide window because it is the payoff and people scrub.
        const win = q.verdict_group ? 30 : FIRE_WINDOW;

        if (seconds >= q.timestamp_seconds && seconds < q.timestamp_seconds + win) {
          const group = q.verdict_group
            ? questionsRef.current.filter((x) => x.verdict_group === q.verdict_group)
            : [q];
          askRef.current(group);
          break;
        }

        // Ordinary questions retire once you are past them. The verdict never does.
        if (seconds >= q.timestamp_seconds + win && !q.verdict_group) {
          firedRef.current.add(q.id);
        }
      }
    };

    const onEnded = () => {
      const unvoted = questionsRef.current.filter(
        (q) => q.verdict_group && !firedRef.current.has(q.id),
      );
      if (unvoted.length && modeRef.current !== "off") {
        askRef.current(unvoted);
        return;
      }

      const sid = sessionIdRef.current;
      if (!sid) return;
      fetch("/api/answers/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: sid }),
        keepalive: true,
      }).catch(() => {});
    };

    loadPlayerJs()
      .then(() => {
        if (cancelled) return;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const player: BunnyPlayer = new (window as any).playerjs.Player(iframe);
        player.on("ready", () => {
          if (cancelled) return;
          playerRef.current = player;
          player.on("timeupdate", onTime);
          player.on("ended", onEnded);
        });
      })
      .catch(() => {
        /* the film still plays; questions just won't appear */
      });

    return () => {
      cancelled = true;
      if (tickRef.current) clearInterval(tickRef.current);
      try {
        playerRef.current?.off?.("timeupdate");
        playerRef.current?.off?.("ended");
      } catch { /* gone already */ }
      playerRef.current = null;
    };
  }, [videoId, embedUrl]);

  /* ------------------------------------------------------------------ */
  /* Fullscreen                                                          */
  /*                                                                     */
  /* We put the *frame* fullscreen, not the iframe, so the question       */
  /* overlays come with it. This has to happen inside a real click —      */
  /* browsers reject a fullscreen request that isn't tied to a user       */
  /* gesture, which is why intercepting the player's own button failed.        */
  /* ------------------------------------------------------------------ */

  const toggleFullscreen = useCallback(() => {
    const el = frameRef.current;
    if (!el) return;

    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      el.requestFullscreen().catch(() => {
        /* browser refused; nothing to do but stay windowed */
      });
    }
  }, []);

  useEffect(() => {
    const onChange = () => setIsFull(document.fullscreenElement === frameRef.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const qs = screenRef.current;

      // F toggles fullscreen whether or not a question is open.
      if (e.key.toLowerCase() === "f" && !qs) {
        e.preventDefault();
        toggleFullscreen();
        return;
      }

      if (!qs) return;

      if (e.key === "Enter") {
        e.preventDefault();
        if (qs.length > 1) {
          setSent(true);
          loadTally();
          window.setTimeout(() => closeScreen(true), 700);
        } else {
          closeScreen(true);
        }
        return;
      }

      const n = Number(e.key);
      if (n >= 1) {
        if (qs.length === 1) {
          if (n <= qs[0].options.length) {
            e.preventDefault();
            pick(qs[0].id, qs[0].options[n - 1]);
            window.setTimeout(() => closeScreen(true), 700);
          }
        } else {
          const idx = Math.floor((n - 1) / 2);
          const optIdx = (n - 1) % 2;
          if (idx < qs.length) {
            e.preventDefault();
            pick(qs[idx].id, qs[idx].options[optIdx]);
          }
        }
        return;
      }

      if (e.key.toLowerCase() === "t") {
        e.preventDefault();
        stopTick();
        setHeld(true);
      } else if (e.key.toLowerCase() === "s") {
        e.preventDefault();
        closeScreen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pick, closeScreen, stopTick, toggleFullscreen, loadTally]);

  const begin = async (chosen: Mode, size: number) => {
    if (!agreed) return;

    setMode(chosen);
    modeRef.current = chosen;
    setGroupSize(size);
    groupSizeRef.current = size;
    persist(chosen, size);
    setShowSetup(false);

    try {
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          video_id: videoId,
          lang,
          mode: chosen,
          group_size: size,
          disclaimer_accepted: true,
        }),
      });
      const json = await res.json();
      sessionIdRef.current = json.session_id ?? null;
    } catch {
      sessionIdRef.current = null;
    }

    playVideo();
  };

  const isVerdict = !!screen && screen.length > 1;
  const hold = screen?.[0]?.hold_seconds ?? DEFAULT_HOLD;
  const answeredCount = screen ? screen.filter((q) => picks[q.id]).length : 0;

  const shareText = encodeURIComponent(
    "I have just delivered my verdict on Which Food Is Killing You? See if you agree at poshpork.com",
  );

  return (
    <div style={{ maxWidth: "1100px", margin: "0 auto", padding: "24px 16px 64px" }}>
      <style>{CSS}</style>

      <div className="pp-frame" ref={frameRef}>
        <div className="pp-video">
          <iframe
            ref={iframeRef}
            src={embedUrl}
            title="Which Food Is Killing You?"
            loading="eager"
            allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture"
          />
        </div>

        {/* On the player, where people look for it. Sits clear of Bunny's
            own controls, which run along the bottom. */}
        {!showSetup && !screen && !showStandings && (
          <button
            className="pp-fs-corner"
            onClick={toggleFullscreen}
            title={isFull ? "Leave full screen" : "Full screen"}
            aria-label={isFull ? "Leave full screen" : "Full screen"}
          >
            {isFull ? "\u2715" : "\u26F6"}
          </button>
        )}

        {showSetup && (
          <div className="pp-veil">
            {venues.length > 1 && !venue ? (
              /* Somebody who runs more than one place. Asked once, then
                 never again for this sitting. */
              <div className="pp-card">
                <p className="pp-eyebrow">Which are you running tonight?</p>
                <h2 className="pp-title">Pick the venue</h2>

                <div className="pp-choices">
                  {venues.map((v) => (
                    <button key={v.slug} className="pp-choice" onClick={() => setVenue(v)}>
                      <span className="pp-choice-name">{v.name}</span>
                      <span className="pp-choice-note">
                        {v.town ? `${v.town} · ` : ""}
                        {v.free ? "guests join free" : "guests pay individually"}
                        {v.openRoom ? ` · room ${v.openRoom} already open` : ""}
                      </span>
                    </button>
                  ))}
                </div>

                <button
                  className="pp-quiet-link"
                  onClick={() => setVenues([])}
                >
                  Neither &mdash; I am just watching
                </button>
              </div>
            ) : venue ? (
              /* Venue staff want one thing: the code, and a way to start.
                 Every choice below is one they would make the same way
                 every time, so it is made for them. */
              <div className="pp-card">
                <p className="pp-eyebrow">{venue.name}</p>

                {room.code ? (
                  /* With one laptop and one projector, this card IS the lobby
                     screen — so the QR belongs here, big enough to scan from
                     the back of the room. */
                  <div className="pp-venue-join">
                    <div className="pp-venue-qr">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`/api/qr?data=${encodeURIComponent(`https://www.poshpork.com/v/${venue.slug}`)}`}
                        alt=""
                      />
                    </div>

                    <div className="pp-venue-text">
                      <p className="pp-venue-label">Scan to take your seat</p>
                      <p className="pp-venue-or">or go to</p>
                      <p className="pp-venue-url">poshpork.com/join</p>
                      <p className="pp-venue-or">and enter</p>
                      <p className="pp-venue-code">{room.code}</p>
                    </div>
                  </div>
                ) : (
                  <p className="pp-venue-opening">Opening your room&hellip;</p>
                )}

                <label className="pp-agree">
                  <input
                    type="checkbox"
                    checked={agreed}
                    onChange={(e) => setAgreed(e.target.checked)}
                  />
                  <span>
                    I understand this film is{" "}
                    <strong>food education, not medical advice</strong>, and I will say so
                    if anybody asks.
                  </span>
                </label>

                <button
                  className="pp-deliver"
                  disabled={!agreed || !room.code}
                  onClick={() => begin("group", 24)}
                >
                  Start the film
                </button>

                <p className="pp-venue-hint">
                  When a question appears, the film pauses and it goes to every phone in
                  the room. Press continue when everyone is in. That is the only button
                  you need.
                </p>
              </div>
            ) : (
              <div className="pp-card">
                <p className="pp-eyebrow">Before the film begins</p>
                <h2 className="pp-title">How is the jury sitting tonight?</h2>
                <p className="pp-lede">
                  Questions appear during the film. There are no right answers &mdash;
                  only what you make of the evidence.
                </p>

                <label className="pp-agree">
                  <input
                    type="checkbox"
                    checked={agreed}
                    onChange={(e) => setAgreed(e.target.checked)}
                  />
                  <span>
                    I understand this film is{" "}
                    <strong>food education, not medical advice</strong>. It is not a
                    substitute for professional care, and I will not change any prescribed
                    treatment without speaking to my doctor.
                  </span>
                </label>

                <div className="pp-choices">
                  <button className="pp-choice" disabled={!agreed} onClick={() => begin("interactive", 1)}>
                    <span className="pp-choice-name">On my own</span>
                    <span className="pp-choice-note">
                      The film waits for your answer. Take as long as you like.
                    </span>
                  </button>

                  <button className="pp-choice" disabled={!agreed} onClick={() => begin("group", Math.max(groupSize, 2))}>
                    <span className="pp-choice-name">Watching as a group</span>
                    <span className="pp-choice-note">
                      Talk it over, agree an answer, and the film moves on. One screen,
                      one answer for the room.
                    </span>
                  </button>

                  <button className="pp-choice pp-choice-quiet" disabled={!agreed} onClick={() => begin("off", 1)}>
                    <span className="pp-choice-name">Just play the film</span>
                    <span className="pp-choice-note">No questions, no interruptions.</span>
                  </button>
                </div>

                {!agreed && <p className="pp-agree-hint">Tick the box above to begin.</p>}

                <label className="pp-size">
                  How many watching?
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={groupSize}
                    onChange={(e) => setGroupSize(Math.max(1, Number(e.target.value) || 1))}
                  />
                </label>

                <RoomSetup
                  onCreate={room.create}
                  creating={room.creating}
                  code={room.code}
                />
              </div>
            )}
          </div>
        )}

        {screen && !isVerdict && (
          <div className="pp-veil">
            <div className="pp-card">
              <p className="pp-eyebrow">
                Evidence {String(screen[0].order_number).padStart(2, "0")}
              </p>
              <h2 className="pp-title pp-title-lg">{screen[0].question_text}</h2>

              <div className="pp-options">
                {screen[0].options.map((opt, i) => (
                  <button
                    key={opt}
                    className={`pp-option ${picks[screen[0].id] === opt ? "is-picked" : ""}`}
                    onClick={() => {
                      pick(screen[0].id, opt);
                      window.setTimeout(() => closeScreen(true), 700);
                    }}
                    disabled={!!picks[screen[0].id]}
                  >
                    <span className="pp-key">{i + 1}</span>
                    <span>{opt}</span>
                  </button>
                ))}
              </div>

              {mode === "group" && !room.code && (
                <div className="pp-timer">
                  <div className="pp-timer-track">
                    <div className="pp-timer-fill" style={{ width: `${held ? 100 : (remaining / hold) * 100}%` }} />
                  </div>
                  <div className="pp-timer-row">
                    <span>{held ? "Paused, continue when ready" : `${Math.ceil(remaining)}s`}</span>
                    <span className="pp-timer-actions">
                      {!held && <button onClick={() => { stopTick(); setHeld(true); }}>More time</button>}
                      <button onClick={() => closeScreen(true)}>
                        {picks[screen[0].id] ? "Continue" : "Skip"}
                      </button>
                    </span>
                  </div>
                </div>
              )}

              {mode === "interactive" && !picks[screen[0].id] && !room.code && (
                <div className="pp-timer-row" style={{ marginTop: "26px" }}>
                  <span>The film is paused.</span>
                  <button onClick={() => closeScreen(true)}>Skip this one</button>
                </div>
              )}

              {room.code && (
                <>
                  <RoomBanner code={room.code} state={room.state} options={screen[0].options} />

                  <div className="pp-timer">
                    <div className="pp-timer-track">
                      <div className="pp-timer-fill" style={{ width: `${held ? 100 : (remaining / hold) * 100}%` }} />
                    </div>
                    <div className="pp-timer-row">
                      <span>{held ? "Paused, continue when ready" : `${Math.ceil(remaining)}s`}</span>
                      <span className="pp-timer-actions">
                        {!held && <button onClick={() => { stopTick(); setHeld(true); }}>More time</button>}
                      </span>
                    </div>
                  </div>

                  <button
                    className="pp-deliver"
                    style={{ marginTop: "18px" }}
                    onClick={() => closeScreen(true)}
                  >
                    {room.state.expected > 0 && room.state.answered >= room.state.expected
                      ? "Everyone in \u2014 carrying on"
                      : "Continue without the rest"}
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {screen && isVerdict && (
          <div className="pp-veil">
            <div className="pp-card pp-card-wide">
              <p className="pp-eyebrow">The verdict</p>
              <h2 className="pp-title pp-title-lg">How do you find each of them?</h2>

              <div className="pp-grid">
                {screen.map((q, idx) => (
                  <div key={q.id} className={`pp-suspect ${picks[q.id] ? "is-done" : ""}`}>
                    <p className="pp-suspect-name">{q.question_text}</p>
                    <div className="pp-verdict-row">
                      {q.options.map((opt, oi) => (
                        <button
                          key={opt}
                          className={`pp-verdict ${picks[q.id] === opt ? `is-${opt.toLowerCase()}` : ""}`}
                          onClick={() => pick(q.id, opt)}
                          disabled={sent}
                        >
                          <span className="pp-key-sm">{idx * 2 + oi + 1}</span>
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {sent ? (
                <div className="pp-passiton">
                  <p className="pp-logged">Verdict delivered.</p>

                  {tallyLoading && <p className="pp-tally-wait">Counting&hellip;</p>}

                  {tally && (
                    <div className="pp-tally">
                      {tally.room && tally.room.verdict.some((v) => v.votes_a + v.votes_b > 0) && (
                        <>
                          <p className="pp-tally-head">This room</p>
                          {tally.room.verdict.map((v) => (
                            <Verdict key={`r-${v.question_id}`} row={v} mine={picks[v.question_id]} />
                          ))}
                        </>
                      )}

                      {/* A tally of eleven people is not a jury, it is a
                          rounding error. Hold it back until there are
                          enough votes for the number to mean something. */}
                      {tally.everyone.reduce((n, v) => Math.max(n, v.votes_a + v.votes_b), 0) >= GLOBAL_FLOOR ? (
                        <>
                          <p className="pp-tally-head">Everyone who has watched it</p>
                          {tally.everyone.map((v) => (
                            <Verdict key={`g-${v.question_id}`} row={v} mine={picks[v.question_id]} />
                          ))}
                        </>
                      ) : (
                        <p className="pp-tally-soon">
                          The wider tally opens once enough people have delivered a verdict.
                          You are among the first.
                        </p>
                      )}
                    </div>
                  )}

                  <p className="pp-passiton-line">
                    Humans rose to the top by passing what they knew to the people around
                    them. Older, younger, and everyone in between.
                  </p>
                  <div className="pp-passiton-actions">
                    <a className="pp-passiton-primary" href="/movie?gift=1" target="_blank" rel="noopener noreferrer">Pass it on</a>
                    <a className="pp-passiton-wa" href={`https://wa.me/?text=${shareText}`} target="_blank" rel="noopener noreferrer">Tell someone</a>
                  </div>

                  {/* Curiosity peaks the moment somebody commits to a verdict.
                      This is the only place they will reliably look for it. */}
                  <a className="pp-evidence" href="/evidence" target="_blank" rel="noopener noreferrer">
                    See the evidence &mdash; every claim, with its source
                  </a>
                </div>
              ) : (
                <>
                  {room.code && <RoomBanner code={room.code} state={room.state} />}

                  <button
                    className="pp-deliver"
                    disabled={answeredCount === 0 && !room.code}
                    onClick={() => {
                      setSent(true);
                      loadTally();
                      window.setTimeout(() => closeScreen(true), 700);
                    }}
                  >
                    {room.code
                      ? "Deliver the verdict"
                      : `Deliver the verdict (${answeredCount}/${screen.length})`}
                  </button>

                  {(mode === "group" || room.code) && (
                    <div className="pp-timer">
                      <div className="pp-timer-track">
                        <div className="pp-timer-fill" style={{ width: `${held ? 100 : (remaining / hold) * 100}%` }} />
                      </div>
                      <div className="pp-timer-row">
                        <span>{held ? "Paused, decide when ready" : `${Math.ceil(remaining)}s`}</span>
                        <span className="pp-timer-actions">
                          {!held && <button onClick={() => { stopTick(); setHeld(true); }}>More time</button>}
                        </span>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {showStandings && room.standings && (
          <div className="pp-veil">
            <div className="pp-card pp-card-wide">
              <RoomStandings
                standings={room.standings}
                onDone={() => {
                  setShowStandings(false);
                  playVideo();
                }}
              />
            </div>
          </div>
        )}
      </div>

      {!showSetup && (
        <div className="pp-bar">
          <button className="pp-full" onClick={toggleFullscreen}>
            {isFull ? "Exit full screen" : "Full screen"}
          </button>

          {/* For latecomers. Sits outside the video frame, so it is never on
              the projected screen in full-screen mode — the host reads it
              off the laptop and passes it on. */}
          {room.code && (
            <span className="pp-bar-code" title="Room code for anyone arriving late">
              <span className="pp-bar-code-label">Room</span>
              {room.code}
            </span>
          )}

          <span className="pp-bar-label">Questions</span>
          <div className="pp-bar-modes">
            {(["interactive", "group", "off"] as Mode[]).map((m) => (
              <button
                key={m}
                className={mode === m ? "is-on" : ""}
                onClick={() => {
                  setMode(m);
                  modeRef.current = m;
                  persist(m, groupSize);
                  if (m === "off" && screenRef.current) closeScreen(false);
                }}
              >
                {m === "interactive" ? "Wait for me" : m === "group" ? "Timer" : "Off"}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * One suspect's tally. The viewer's own choice is marked, but nothing
 * says whether it was right — because on a verdict, nothing is.
 */
function Verdict({ row, mine }: { row: VerdictRow; mine?: string }) {
  const total = row.votes_a + row.votes_b;
  const pctA = total > 0 ? Math.round((row.votes_a / total) * 100) : 50;

  if (total === 0) return null;

  const guiltyIsA = row.option_a.toLowerCase().includes("guilt");

  return (
    <div className="pp-v-row">
      <p className="pp-v-name">{row.suspect}</p>

      <div className="pp-v-bar">
        <div
          className={`pp-v-fill ${guiltyIsA ? "is-guilty" : "is-innocent"}`}
          style={{ width: `${pctA}%` }}
        />
      </div>

      <div className="pp-v-legend">
        <span className={mine === row.option_a ? "is-mine" : ""}>
          {row.option_a} {pctA}%
        </span>
        <span className={mine === row.option_b ? "is-mine" : ""}>
          {row.option_b} {100 - pctA}%
        </span>
      </div>
    </div>
  );
}

const CSS = ROOM_CSS + `
.pp-video { position: relative; width: 100%; aspect-ratio: 16 / 9; }
.pp-video iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; display: block; }
.pp-frame { position: relative; border: 1px solid #d4af37; border-radius: 10px; overflow: hidden; background: #000; }
.pp-fs-corner { position: absolute; top: 12px; right: 12px; z-index: 15;
  width: 38px; height: 38px; display: grid; place-items: center;
  font-size: 17px; line-height: 1; cursor: pointer;
  color: #f2ece1; background: rgba(10,10,10,.55);
  border: 1px solid rgba(212,175,55,.4); border-radius: 6px;
  opacity: .55; transition: opacity .15s ease, background .15s ease; }
.pp-fs-corner:hover { opacity: 1; background: rgba(10,10,10,.8); }
.pp-veil { position: absolute; inset: 0; display: grid; place-items: center; background: rgba(10,10,10,.9); padding: 20px; z-index: 20; overflow-y: auto; }
.pp-card { width: min(760px, 100%); text-align: center; color: #f2ece1; border: 1px solid rgba(212,175,55,.45); border-radius: 8px; background: linear-gradient(180deg, rgba(24,24,24,.97), rgba(14,14,14,.97)); padding: clamp(20px, 4vw, 40px); }
.pp-card-wide { width: min(880px, 100%); }
.pp-eyebrow { font-size: 12px; letter-spacing: .28em; text-transform: uppercase; color: #d4af37; opacity: .75; margin: 0 0 14px; }
.pp-title { font-family: Cinzel, serif; font-size: clamp(22px, 3vw, 30px); margin: 0 0 12px; color: #d4af37; }
.pp-title-lg { font-size: clamp(24px, 3.6vw, 38px); line-height: 1.15; margin-bottom: 28px; color: #f2ece1; }
.pp-lede { margin: 0 0 24px; opacity: .75; font-size: 15px; }
.pp-agree { display: flex; gap: 12px; align-items: flex-start; text-align: left; margin: 0 0 22px; padding: 14px 16px; font-size: 13px; line-height: 1.5; border: 1px solid rgba(212,175,55,.25); border-radius: 6px; background: rgba(255,255,255,.02); cursor: pointer; }
.pp-agree input { flex: none; width: 18px; height: 18px; margin-top: 1px; accent-color: #d4af37; cursor: pointer; }
.pp-agree strong { color: #d4af37; font-weight: 600; }
.pp-agree-hint { margin: 14px 0 0; font-size: 12px; letter-spacing: .12em; text-transform: uppercase; opacity: .5; }
.pp-choices { display: grid; gap: 10px; text-align: left; }
.pp-choice { display: grid; gap: 4px; padding: 16px 18px; cursor: pointer; border: 1px solid rgba(212,175,55,.35); border-radius: 6px; background: rgba(212,175,55,.06); color: inherit; }
.pp-choice:hover:not(:disabled) { border-color: #d4af37; background: rgba(212,175,55,.13); }
.pp-choice:disabled { opacity: .35; cursor: not-allowed; }
.pp-choice-quiet { background: transparent; border-color: rgba(255,255,255,.14); }
.pp-choice-name { font-family: Cinzel, serif; font-size: 17px; color: #d4af37; }
.pp-choice-note { font-size: 13px; opacity: .65; }
.pp-size { display: flex; gap: 10px; align-items: center; justify-content: center; margin-top: 22px; font-size: 13px; opacity: .7; }
.pp-size input { width: 72px; padding: 6px 8px; background: #000; color: inherit; border: 1px solid rgba(212,175,55,.4); border-radius: 4px; text-align: center; font: inherit; }
.pp-options { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; }
.pp-option { display: flex; align-items: center; gap: 14px; text-align: left; cursor: pointer; padding: 18px 20px; font-size: clamp(16px, 2vw, 21px); border: 1px solid rgba(212,175,55,.4); border-radius: 6px; background: rgba(255,255,255,.03); color: #f2ece1; }
.pp-option:hover:not(:disabled) { border-color: #d4af37; background: rgba(212,175,55,.14); }
.pp-option:disabled { cursor: default; opacity: .45; }
.pp-option.is-picked { opacity: 1; border-color: #d4af37; background: rgba(212,175,55,.24); }
.pp-key { flex: none; width: 34px; height: 34px; display: grid; place-items: center; font-family: Cinzel, serif; font-size: 15px; border: 1px solid rgba(212,175,55,.5); border-radius: 50%; color: #d4af37; }
.pp-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px; margin-bottom: 28px; }
.pp-suspect { border: 1px solid rgba(212,175,55,.3); border-radius: 8px; padding: 18px 16px; background: rgba(255,255,255,.02); }
.pp-suspect.is-done { border-color: rgba(212,175,55,.7); }
.pp-suspect-name { font-family: Cinzel, serif; font-size: clamp(15px, 1.8vw, 19px); color: #d4af37; margin: 0 0 14px; }
.pp-verdict-row { display: flex; gap: 8px; }
.pp-verdict { flex: 1; display: flex; align-items: center; justify-content: center; gap: 8px; padding: 13px 8px; cursor: pointer; font-size: 15px; font-family: Cinzel, serif; border: 1px solid rgba(212,175,55,.35); border-radius: 5px; background: rgba(255,255,255,.03); color: #f2ece1; }
.pp-verdict:hover:not(:disabled) { border-color: #d4af37; }
.pp-verdict.is-guilty { background: rgba(160,40,40,.45); border-color: #c05050; color: #fff; }
.pp-verdict.is-innocent { background: rgba(212,175,55,.28); border-color: #d4af37; color: #fff; }
.pp-key-sm { font-size: 11px; opacity: .5; border: 1px solid currentColor; border-radius: 50%; width: 18px; height: 18px; display: grid; place-items: center; }
.pp-deliver { width: 100%; padding: 18px; cursor: pointer; font-family: Cinzel, serif; font-size: 18px; font-weight: bold; color: #0a0a0a; background: linear-gradient(135deg,#a67c00,#d4af37 50%,#a67c00); border: none; border-radius: 6px; }
.pp-deliver:disabled { opacity: .35; cursor: default; }
.pp-timer { margin-top: 22px; }
.pp-timer-track { height: 2px; background: rgba(255,255,255,.12); overflow: hidden; }
.pp-timer-fill { height: 100%; background: #d4af37; transition: width .1s linear; }
.pp-timer-row { display: flex; justify-content: space-between; align-items: center; margin-top: 10px; font-size: 13px; opacity: .7; }
.pp-timer-actions { display: flex; gap: 16px; }
.pp-timer-row button { background: none; border: none; color: #d4af37; cursor: pointer; font: inherit; text-decoration: underline; text-underline-offset: 3px; }
.pp-logged { margin: 24px 0 0; font-size: 13px; letter-spacing: .2em; text-transform: uppercase; color: #d4af37; }
.pp-bar { display: flex; align-items: center; gap: 14px; justify-content: flex-end; padding: 12px 2px 0; font-size: 12px; color: #f2ece1; }
.pp-bar-label { letter-spacing: .22em; text-transform: uppercase; opacity: .5; }
.pp-bar-code { display: inline-flex; align-items: baseline; gap: 8px; margin-right: auto; font-family: Cinzel, serif; font-size: 15px; letter-spacing: .16em; color: #d4af37; }
.pp-bar-code-label { font-family: Georgia, serif; font-size: 11px; letter-spacing: .18em; text-transform: uppercase; color: #f2ece1; opacity: .45; }
.pp-full { margin-right: 14px; padding: 7px 14px; font: inherit; font-size: 12px; letter-spacing: .12em; text-transform: uppercase; background: none; color: #d4af37; border: 1px solid rgba(212,175,55,.35); border-radius: 4px; cursor: pointer; }
.pp-full:hover { background: rgba(212,175,55,.12); }
.pp-bar-modes { display: flex; border: 1px solid rgba(212,175,55,.3); border-radius: 4px; overflow: hidden; }
.pp-bar-modes button { padding: 7px 14px; background: none; border: none; border-right: 1px solid rgba(212,175,55,.2); color: inherit; opacity: .6; cursor: pointer; font: inherit; }
.pp-bar-modes button:last-child { border-right: none; }
.pp-bar-modes button.is-on { background: rgba(212,175,55,.18); color: #d4af37; opacity: 1; }
.pp-tally-wait { margin: 20px 0 0; font-size: 13px; letter-spacing: .18em; text-transform: uppercase; opacity: .45; }
.pp-tally { margin: 26px 0 6px; text-align: left; }
.pp-tally-head { font-family: Cinzel, serif; font-size: 12px; letter-spacing: .22em; text-transform: uppercase; color: #d4af37; opacity: .7; margin: 26px 0 14px; }
.pp-tally-head:first-child { margin-top: 0; }
.pp-v-row { margin-bottom: 18px; }
.pp-v-name { font-family: Cinzel, serif; font-size: 15px; color: #f2ece1; margin: 0 0 8px; }
.pp-v-bar { height: 10px; border-radius: 5px; overflow: hidden; background: rgba(212,175,55,.22); }
.pp-v-fill { height: 100%; transition: width .8s cubic-bezier(.2,.8,.2,1); }
.pp-v-fill.is-guilty { background: rgba(160,40,40,.75); }
.pp-v-fill.is-innocent { background: #d4af37; }
.pp-v-legend { display: flex; justify-content: space-between; margin-top: 7px; font-size: 12.5px; opacity: .55; }
.pp-v-legend .is-mine { opacity: 1; color: #d4af37; }
.pp-v-legend .is-mine::after { content: " · you"; font-size: 11px; letter-spacing: .1em; }
.pp-tally-soon { font-size: 14px; line-height: 1.6; opacity: .5; margin: 22px 0 0; }
.pp-quiet-link { display: block; width: 100%; margin: 20px auto 0; background: none; border: none; color: #d4af37; opacity: .55; font: inherit; font-size: 13px; cursor: pointer; text-decoration: underline; text-underline-offset: 3px; }
.pp-venue-join { display: flex; align-items: center; justify-content: center; gap: clamp(20px, 4vw, 44px); flex-wrap: wrap; margin: 6px 0 30px; }
.pp-venue-qr { background: #f2ece1; padding: 14px; border-radius: 10px; line-height: 0; flex-shrink: 0; }
.pp-venue-qr img { display: block; width: clamp(170px, 26vw, 250px); height: clamp(170px, 26vw, 250px); }
.pp-venue-text { text-align: left; }
.pp-venue-label { font-family: Cinzel, serif; font-size: clamp(18px, 2.4vw, 24px); color: #d4af37; margin: 0 0 14px; line-height: 1.2; }
.pp-venue-or { font-size: 12px; letter-spacing: .18em; text-transform: uppercase; opacity: .45; margin: 0 0 4px; }
.pp-venue-url { font-family: Cinzel, serif; font-size: clamp(16px, 2vw, 20px); color: #f2ece1; margin: 0 0 12px; }
.pp-venue-code { font-family: Cinzel, serif; font-size: clamp(40px, 7vw, 64px); letter-spacing: .18em; color: #d4af37; margin: 0; line-height: 1; }
.pp-venue-note { font-size: 14px; line-height: 1.6; opacity: .6; margin: 0 0 30px; }
.pp-venue-note strong { color: #d4af37; font-weight: normal; }
.pp-venue-opening { font-family: Cinzel, serif; font-size: 20px; color: #d4af37; opacity: .6; margin: 20px 0 30px; }
.pp-venue-hint { font-size: 13.5px; line-height: 1.6; opacity: .55; margin: 22px 0 0; }
.pp-passiton { padding-top: 6px; }
.pp-passiton-line { margin: 18px auto 24px; max-width: 460px; font-size: 15px; line-height: 1.6; opacity: .7; }
.pp-passiton-actions { display: flex; flex-wrap: wrap; gap: 12px; justify-content: center; }
.pp-passiton-primary { padding: 14px 30px; font-family: Cinzel, serif; font-size: 16px; font-weight: bold; color: #0a0a0a; background: linear-gradient(135deg,#a67c00,#d4af37 50%,#a67c00); border-radius: 6px; text-decoration: none; }
.pp-evidence { display: block; margin: 22px auto 0; font-size: 14px; color: #d4af37; opacity: .75; text-decoration: underline; text-underline-offset: 4px; }
.pp-evidence:hover { opacity: 1; }
.pp-passiton-wa { padding: 14px 30px; font-family: Cinzel, serif; font-size: 16px; color: #f2ece1; border: 1px solid rgba(255,255,255,.25); border-radius: 6px; text-decoration: none; }

/* Fullscreen: the frame goes fullscreen, not the iframe, so the overlays
   stay on top of the film. */
.pp-frame:fullscreen { border: none; border-radius: 0; background: #000; display: grid; place-items: center; }
.pp-frame:fullscreen > .pp-video { width: min(100vw, 177.78vh); max-height: 100vh; }
.pp-frame:fullscreen .pp-veil { position: fixed; inset: 0; z-index: 2147483647; }
.pp-frame:fullscreen .pp-fs-corner { top: 20px; right: 20px; }
.pp-frame:-webkit-full-screen { border: none; border-radius: 0; background: #000; display: grid; place-items: center; }
.pp-frame:-webkit-full-screen > .pp-video { width: min(100vw, 177.78vh); max-height: 100vh; }
.pp-frame:-webkit-full-screen .pp-veil { position: fixed; inset: 0; z-index: 2147483647; }
`;