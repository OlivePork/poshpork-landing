import SessionPicker from "@/components/SessionPicker";
import VenueMap from "@/components/VenueMap";
import Image from "next/image";

/* ---------- the facts, in one place ----------
   Change these and the whole page follows.
   Keep them matching the poster. */

const PRICE = "\u20AC20";   // 20 euro per adult, coffee included. Must match the price on the dates in Supabase.

type Venue = {
  town: string;
  name: string | null;   // null until the caf\u00E9 is confirmed
  street?: string;
  mapAddress?: string;   // what Google Maps searches for. Spanish order: street, number, postcode, town.
  photos?: { src: string; alt: string; caption: string; w: number; h: number }[];
};

// Which place each date is at is set on the date itself, in Supabase.
// This list is only the "Where" section: name, address, map and photos.
const VENUES: Venue[] = [
  {
    town: "Campos",
    name: "El Gran Pati",
    street: "10 Carrer de Santany\u00ED",
    mapAddress: "Carrer de Santany\u00ED, 10, 07630 Campos, Illes Balears, Espa\u00F1a",
    photos: [
      { src: "/venue/gran-pati-front.jpg", w: 1600, h: 720, caption: "Number 10, with the pale green shutters",
        alt: "The front of El Gran Pati, a stone house with pale green shutters at number 10, Carrer de Santany\u00ED, Campos" },
      { src: "/venue/gran-pati-sign.jpg", w: 800, h: 800, caption: "Look for the sign",
        alt: "The oval iron sign reading El Gran Pati, Brunch Caf\u00E9" },
      { src: "/venue/gran-pati-room.jpg", w: 800, h: 800, caption: "The room inside",
        alt: "Inside: a vaulted room with armchairs and a screen" },
    ],
  },
  // When the Palma caf\u00E9 is confirmed, fill in name, street and mapAddress here.
  { town: "Palma", name: null },
];
const mapsUrl = (address: string) => "https://maps.google.com/?q=" + encodeURIComponent(address);
// The food games: a static page in /public
const GAMES_URL = "/games.html";
const SUSPECT_URL = "/games.html#suspect";

// The posters in the header, in order. Files live in /public/posters.
const POSTER_WORDS =
  "The Food Philosophy Caf\u00E9. Is processed food controlling your willpower? Let\u2019s take it back. A 90-minute tertulia.";
const POSTERS = [
  { src: "/posters/cafe-shopper.jpg", alt: `${POSTER_WORDS} A woman eyes the cartoon processed foods hiding among her fresh shopping.` },
  { src: "/posters/cafe-temptation.jpg", alt: `${POSTER_WORDS} A man eating salad is tempted by a cartoon doughnut, burger, crisps and drink.` },
  { src: "/posters/cafe-control-room.jpg", alt: `${POSTER_WORDS} Cartoon processed foods run a control room inside a woman\u2019s head.` },
];

export const metadata = {
  title: "The Food Philosophy Caf\u00E9 | Campos and Palma, Mallorca",
  description:
    `Is processed food controlling your willpower? A 90-minute food tertulia over coffee, in Campos and Palma, Mallorca. ${PRICE} an adult, coffee included. Children go free.`,
};

export default function ExperiencesPage() {
  return (
    <main style={{ background: "#0f0f0f", color: "#e8e2d5", minHeight: "100vh" }}>

      {/* HEADER */}
      <header style={{
        background: "#1a1a1a",
        padding: "clamp(20px,3vw,36px) 20px clamp(28px,4vw,44px)",
        borderBottom: "1px solid rgba(212,175,55,.25)",
      }}>
        <div style={{
          ...wrap,
          display: "grid",
          gap: "clamp(24px,3.5vw,36px)",
        }}>
          <div>
            <p style={{ ...eyebrow, margin: "0 0 10px" }}>In person &middot; Campos and Palma, Mallorca</p>
            <h1 style={{
              fontFamily: "Cinzel, serif",
              fontSize: "clamp(28px,4.2vw,42px)",
              color: "#d4af37",
              lineHeight: 1.12,
              margin: "0 0 14px",
            }}>
              The Food Philosophy Caf&eacute;
            </h1>
            <p style={{ fontSize: "19px", lineHeight: 1.6, opacity: .85, maxWidth: "54ch", margin: "0 0 14px" }}>
              A food tertulia: the Spanish habit of meeting over coffee to talk
              big ideas. Your shopping trolley is your food philosophy.
            </p>
            <p style={{ fontSize: "17px", lineHeight: 1.6, opacity: .75, maxWidth: "54ch", margin: 0 }}>
              Is processed food controlling your willpower? Spend 90 minutes
              around the table finding out how it tempts you, and the simple
              clues to take back control. Hosted by Colin, former farmer and
              maker of the documentary <i>Which Food Is Killing You?</i>
            </p>
          </div>

          {/* The three posters: side by side on a computer, swipe across on a phone. Tap to enlarge. */}
          <style>{POSTER_CSS}</style>
          <div className="xp-posters">
            {POSTERS.map((p) => (
              <a key={p.src} href={p.src} target="_blank" rel="noopener noreferrer" className="xp-poster">
                <Image
                  src={p.src}
                  alt={p.alt}
                  width={1080}
                  height={1920}
                  priority
                  sizes="(max-width: 700px) 62vw, 285px"
                  style={{ width: "100%", height: "auto", display: "block" }}
                />
              </a>
            ))}
          </div>
        </div>
      </header>

      {/* BOOK */}
      <section id="book" style={{ ...section, background: "#141414" }}>
        <div style={wrap}>
          <p style={eyebrow}>Book a place</p>
          <h2 style={h2}>Pick a place and a date</h2>

          <p style={{ ...para, maxWidth: "58ch" }}>
            <strong style={{ color: "#d4af37" }}>
              {PRICE} an adult, coffee included. Children under 16 go free.
            </strong>{" "}
            Some dates are in Campos and some are in Palma. Book in advance: a
            maximum of twelve people each time.
          </p>

          <div style={{ border: "1px solid rgba(212,175,55,.45)", borderRadius: "8px", padding: "18px 20px", maxWidth: "520px", background: "rgba(212,175,55,.07)" }}>
            <p style={{ ...para, margin: "0 0 6px", fontSize: "17px" }}>
              <strong style={{ color: "#d4af37" }}>
                This will change how you look at food for the rest of your life, or your money back.
              </strong>
            </p>
            <p style={{ ...para, margin: 0, opacity: .85 }}>
              If it doesn&rsquo;t, tell Colin before you leave or{" "}
              <a href="mailto:colin@poshpork.com" style={link}>email him</a> within
              7 days, and you get your full payment back.
            </p>
          </div>

          <div style={{ maxWidth: "520px", marginTop: "34px" }}>
            <SessionPicker />
          </div>
        </div>
      </section>

      {/* GAMES */}
      <section style={{ ...section, background: "#17120c", borderTop: "1px solid rgba(212,175,55,.2)" }}>
        <div style={{
          ...wrap,
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
          gap: "clamp(28px,4vw,48px)",
          alignItems: "center",
        }}>
          <a href={SUSPECT_URL} style={{ display: "block" }}>
            <Image
              src="/og-suspects.jpg"
              alt="The four food suspects in a line-up: Mr Carbohydrates, Mr Vegetable Oils, Lady Posh Pork and the Bliss Brothers"
              width={1200}
              height={630}
              sizes="(max-width: 700px) 92vw, 430px"
              style={{
                width: "100%",
                height: "auto",
                display: "block",
                borderRadius: "8px",
                border: "1px solid rgba(212,175,55,.4)",
              }}
            />
          </a>

          <div>
            <p style={eyebrow}>Try it before you come</p>
            <h2 style={h2}>Play the food games</h2>
            <p style={{ ...para, maxWidth: "50ch" }}>
              Twelve short games from the film, on your phone. How much protein do
              you really need? Is it keto or not? Which part of your body is richest
              in omega-3?
            </p>
            <p style={{ ...para, maxWidth: "50ch" }}>
              Start with the one everyone argues about: put the four suspects on
              trial and set their sentences.
            </p>

            <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", marginTop: "22px" }}>
              <a href={SUSPECT_URL} style={goldButton}>Who do you suspect?</a>
              <a href={GAMES_URL} style={outlineButton}>All twelve games</a>
            </div>
          </div>
        </div>
      </section>

      {/* WHERE */}
      <section style={section}>
        <div style={wrap}>
          <h2 style={h2}>Where</h2>

          <p style={{ ...para, maxWidth: "58ch" }}>
            We meet in two places. Each date tells you which one before you book.
          </p>

          {VENUES.map((v) => (
            <div key={v.town} style={{ maxWidth: "720px", marginTop: "34px", paddingTop: "28px", borderTop: "1px solid rgba(212,175,55,.25)" }}>
              <h3 style={h3}>{v.town}</h3>

              {v.name ? (
                <p style={{ ...para, fontSize: "18px" }}>
                  <strong>{v.name}</strong><br />
                  {v.street}<br />
                  {v.town}, Mallorca
                </p>
              ) : (
                <p style={{ ...para, fontSize: "18px", marginBottom: 0 }}>
                  The caf&eacute; will be announced here when the first {v.town} date opens.
                </p>
              )}

              {/* Photos, so people recognise it when they arrive: one wide, then two side by side */}
              {v.photos && (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", margin: "24px 0 0" }}>
                  {v.photos.map((p, n) => (
                    <figure key={p.src} style={{ ...fig, gridColumn: n === 0 ? "1 / -1" : undefined }}>
                      <Image
                        src={p.src} alt={p.alt} width={p.w} height={p.h}
                        sizes={n === 0 ? "(max-width: 760px) 92vw, 720px" : "(max-width: 760px) 46vw, 354px"}
                        style={photo}
                      />
                      <figcaption style={cap}>{p.caption}</figcaption>
                    </figure>
                  ))}
                </div>
              )}

              {v.mapAddress && (
                <>
                  <div style={{ margin: "24px 0 16px" }}>
                    <VenueMap query={v.mapAddress} label={`Map showing ${v.name} in ${v.town}`} />
                  </div>
                  <p style={para}>
                    <a href={mapsUrl(v.mapAddress)} target="_blank" rel="noopener noreferrer" style={link}>
                      Open in maps
                    </a>
                  </p>
                </>
              )}
            </div>
          ))}

          <p style={{ ...para, maxWidth: "58ch", opacity: .75, marginTop: "34px" }}>
            Coming with a group of eight or more, or want a session to yourselves?
            Write to <a href="mailto:colin@poshpork.com" style={link}>colin@poshpork.com</a>{" "}
            and we will arrange one.
          </p>
        </div>
      </section>

      {/* HOSTING */}
      <section style={{ ...section, background: "#141414" }}>
        <div style={wrap}>
          <h2 style={h2}>Running one yourself</h2>
          <p style={{ ...para, maxWidth: "58ch" }}>
            If you have a room, a screen and people who eat in &mdash; a finca, a
            hotel, a restaurant with a quiet Tuesday &mdash; you can run these
            yourself, as often as you like.
          </p>
          <p style={{ ...para, maxWidth: "58ch" }}>
            You keep the food and drink. There is nothing to invoice between us, and
            nothing to set up on the night beyond putting a code on the screen.
          </p>
          <p style={{ ...para, maxWidth: "58ch" }}>
            <a href="/contact" style={link}>How it works for venues</a>
          </p>
        </div>
      </section>

      {/* FOOT */}
      <section style={{ ...section, paddingBottom: "clamp(72px,10vw,120px)" }}>
        <div style={wrap}>
          <div style={{
            borderLeft: "2px solid rgba(212,175,55,.4)",
            paddingLeft: "22px",
            maxWidth: "58ch",
          }}>
            <p style={{ ...para, fontSize: "15px", marginBottom: 0, opacity: .8 }}>
              The film is entertainment and education. It is not medical advice, and
              nothing in it should replace a conversation with a doctor. Every claim
              it makes is published with its source at{" "}
              <a href="/evidence" style={link}>poshpork.com/evidence</a>.
            </p>
          </div>
        </div>
      </section>

    </main>
  );
}

/* ---------- styles ---------- */

const POSTER_CSS = `
.xp-posters { display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px; min-width: 0; }
.xp-poster { display: block; border-radius: 8px; overflow: hidden; box-shadow: 0 18px 40px rgba(0,0,0,.55); transition: transform .2s ease; }
.xp-poster:hover { transform: translateY(-4px); }
.xp-poster:focus-visible { outline: 3px solid #d4af37; outline-offset: 3px; }
@media (max-width: 700px) {
  .xp-posters { display: flex; gap: 14px; overflow-x: auto; scroll-snap-type: x mandatory; margin: 0 -20px; padding: 4px 20px 16px; scroll-padding-left: 20px; }
  .xp-poster { flex: 0 0 62vw; scroll-snap-align: start; }
}
@media (prefers-reduced-motion: reduce) { .xp-poster, .xp-poster:hover { transition: none; transform: none; } }
`;

const wrap: React.CSSProperties = { maxWidth: "900px", margin: "0 auto" };
const section: React.CSSProperties = { padding: "clamp(56px,7vw,88px) 20px" };

const eyebrow: React.CSSProperties = {
  fontFamily: "Cinzel, serif",
  fontSize: "12px",
  letterSpacing: ".28em",
  textTransform: "uppercase",
  color: "#d4af37",
  opacity: .8,
  margin: "0 0 16px",
};

const h2: React.CSSProperties = {
  fontFamily: "Cinzel, serif",
  fontSize: "clamp(24px,3.4vw,36px)",
  color: "#d4af37",
  lineHeight: 1.2,
  margin: "0 0 22px",
};

const h3: React.CSSProperties = {
  fontFamily: "Cinzel, serif",
  fontSize: "22px",
  color: "#d4af37",
  lineHeight: 1.2,
  margin: "0 0 12px",
};

const para: React.CSSProperties = {
  fontSize: "16px",
  lineHeight: 1.7,
  margin: "0 0 16px",
};

const fig: React.CSSProperties = { margin: 0 };

const photo: React.CSSProperties = {
  width: "100%",
  height: "auto",
  display: "block",
  border: "1px solid rgba(212,175,55,.3)",
};

const cap: React.CSSProperties = {
  fontSize: "13px",
  color: "#a8a29a",
  marginTop: "6px",
};

const link: React.CSSProperties = {
  color: "#d4af37",
  textDecoration: "underline",
};

const goldButton: React.CSSProperties = {
  display: "inline-block",
  padding: "14px 24px",
  borderRadius: "6px",
  textDecoration: "none",
  fontFamily: "Cinzel, serif",
  fontSize: "15px",
  fontWeight: "bold",
  color: "#0f0f0f",
  background: "linear-gradient(135deg,#a67c00,#d4af37 50%,#a67c00)",
};

const outlineButton: React.CSSProperties = {
  display: "inline-block",
  padding: "13px 22px",
  borderRadius: "6px",
  textDecoration: "none",
  fontFamily: "Cinzel, serif",
  fontSize: "15px",
  color: "#d4af37",
  border: "1px solid rgba(212,175,55,.6)",
};