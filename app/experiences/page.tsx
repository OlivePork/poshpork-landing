import SessionPicker from "@/components/SessionPicker";
import VenueMap from "@/components/VenueMap";
import Image from "next/image";

/* ---------- the facts, in one place ----------
   Change these and the whole page follows.
   Keep them matching the poster. */

const PRICE = "\u20AC15";        // introductory price, coffee included. Must match the price on the dates in Supabase.
const FULL_PRICE = "\u20AC20";   // the price once the introductory offer ends
// The regular Palma mornings. Campos dates are set separately.
const DAYS = "Wednesday, Saturday and Sunday";
const TIMES = "10:00 to 11:30";
const PALMA_NEWS = `${DAYS}, ${TIMES}, starting Saturday 9 January. You can book now: the caf\u00E9 will be confirmed by Sunday 3 January, and we will email you the address.`;
const CAMPOS_NEWS = "Campos dates are coming soon.";

type Venue = {
  town: string;
  name: string | null;   // null until the caf\u00E9 is confirmed
  news?: string;         // what to say while there is no address, or no dates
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
    news: CAMPOS_NEWS,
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
  { town: "Palma", name: null, news: PALMA_NEWS },
];
const mapsUrl = (address: string) => "https://maps.google.com/?q=" + encodeURIComponent(address);
// The food games: a static page in /public
const GAMES_URL = "/games.html";
const QUIZ_URL = "/food-philosophy-quiz.html";
const SUSPECT_URL = "/games.html#suspect";

// The poster in the header. The file lives in /public/posters.
const POSTER = {
  src: "/posters/food-philosophy-cafe-digital-quiz.jpg",
  alt: "The Food Philosophy Caf\u00E9. Can Colin convince you food philosophy can get him to 100, disease-free? A 90-minute tertulia with digital quiz questions to test your food philosophy. Colin leans back with a coffee, smiling, one arm along the empty chair beside him.",
};

export const metadata = {
  title: "The Food Philosophy Caf\u00E9 | Campos and Palma, Mallorca",
  description:
    `Is processed food controlling your willpower? A 90-minute food tertulia over coffee, in Campos and Palma, Mallorca. Introductory price ${PRICE} an adult, coffee included. Children under 16 go free.`,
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
        <style>{POSTER_CSS}</style>
        <div className="xp-head" style={wrap}>
          <div>
            <p style={{ ...eyebrow, margin: "0 0 6px" }}>In person &middot; Campos and Palma, Mallorca</p>
            <h1 style={{
              fontFamily: "Cinzel, serif",
              fontSize: "clamp(27px,3.6vw,38px)",
              color: "#d4af37",
              lineHeight: 1.12,
              margin: "0 0 10px",
            }}>
              The Food Philosophy Caf&eacute;
            </h1>
            <p style={{ fontSize: "18px", lineHeight: 1.5, opacity: .85, maxWidth: "54ch", margin: 0 }}>
              A food tertulia: the Spanish habit of meeting over coffee to talk
              big ideas. Your shopping trolley is your food philosophy.
            </p>
            {/* Two kinds of guest, side by side */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "14px", margin: "20px 0" }}>
              <div style={{ background: "#262421", borderRadius: "8px", padding: "18px" }}>
                <p style={{ fontSize: "19px", lineHeight: 1.35, fontWeight: 700, color: "#d4af37", margin: "0 0 8px" }}>Curious about food and health?</p>
                <p style={{ fontSize: "17px", lineHeight: 1.5, opacity: .9, margin: 0 }}>Come and explore the evidence with people who are curious too.</p>
              </div>
              <div style={{ background: "#262421", borderRadius: "8px", padding: "18px" }}>
                <p style={{ fontSize: "19px", lineHeight: 1.35, fontWeight: 700, color: "#d4af37", margin: "0 0 8px" }}>Overwhelmed by food advice?</p>
                <p style={{ fontSize: "17px", lineHeight: 1.5, opacity: .9, margin: 0 }}>Colin has spent nearly 20 years learning to explain it simply.</p>
              </div>
            </div>
            <p style={{ fontSize: "16px", lineHeight: 1.5, opacity: .8, maxWidth: "54ch", margin: 0 }}>
              Palma: {DAYS}, {TIMES}. Campos: dates coming soon. Introductory offer:{" "}
              <strong style={{ color: "#d4af37" }}>{PRICE} a person</strong>, coffee
              included. The full price is {FULL_PRICE}.
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", marginTop: "18px" }}>
              <a href="#book" style={goldButton}>Book your place</a>
              <a href={QUIZ_URL} style={outlineButton}>Try the Food Philosophy Quiz</a>
            </div>
          </div>

          {/* The poster: beside the text on a computer, under it on a phone. Tap to enlarge. */}
          <a href={POSTER.src} target="_blank" rel="noopener noreferrer" className="xp-poster">
            <Image
              src={POSTER.src}
              alt={POSTER.alt}
              width={1080}
              height={1920}
              priority
              sizes="(max-width: 700px) 78vw, 370px"
              style={{ width: "100%", height: "auto", display: "block" }}
            />
          </a>
        </div>
      </header>

      {/* WHAT IT'S LIKE */}
      <section style={section}>
        <div style={wrap}>
          <p style={eyebrow}>What happens on the morning</p>
          <h2 style={h2}>Is processed food controlling your willpower?</h2>
          <p style={{ ...para, fontSize: "18px", maxWidth: "60ch" }}>
            This is a conversation about how processed food can affect your mood today,
            and your health in the medium and long term.
          </p>
          <p style={{ ...para, fontSize: "18px", maxWidth: "60ch" }}>
            We look at evidence-based clues about how it works, how to spot the tricks,
            and how to regain your nutritional wisdom: your body&rsquo;s own sense of what
            it needs. The hope is that it helps you avoid disease later on.
          </p>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: "16px", marginTop: "30px" }}>
            {[
              ["Small groups", "Twelve people at most. You talk it through in small groups over coffee, then share it with the room."],
              ["Quiz-style questions", "Questions to debate and settle together. You don\u2019t need to know anything about nutrition."],
              ["Digital clues", "Short clues on screen guide the conversation and show you the evidence."],
            ].map(([t, d]) => (
              <div key={t} style={{ background: "#1a1a1a", borderRadius: "8px", padding: "22px 20px" }}>
                <h3 style={{ ...h3, fontSize: "18px" }}>{t}</h3>
                <p style={{ ...para, margin: 0 }}>{d}</p>
              </div>
            ))}
          </div>

          <p style={{ ...para, maxWidth: "60ch", margin: "26px 0 0" }}>
            Afterwards you get your own copy of the film{" "}
            <i>Which Food Is Killing You?</i> to watch at home.
          </p>
        </div>
      </section>

      {/* YOUR HOST */}
      <section style={{ ...section, background: "#141414" }}>
        <div style={{
          ...wrap,
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(270px, 1fr))",
          gap: "clamp(28px,4vw,48px)",
          alignItems: "center",
        }}>
          <Image
            src="/press/colin-marry-cafe.jpg"
            alt="Colin Marry at a long wooden table with a cup of coffee, a projector screen on the wall behind him"
            width={1200}
            height={905}
            sizes="(max-width: 700px) 92vw, 426px"
            style={{ width: "100%", height: "auto", display: "block", borderRadius: "8px" }}
          />
          <div>
            <p style={eyebrow}>Your host</p>
            <h2 style={h2}>Colin Marry</h2>
            <p style={{ ...para, fontSize: "19px", lineHeight: 1.45, color: "#d4af37" }}>
              He is a real food and nutrition storyteller.
            </p>
            <p style={para}>
              Colin made the animated documentary <i>Which Food Is Killing You?</i> (1 hour
              23 minutes), and he built{" "}
              <a href="https://helpthehangry.com" target="_blank" rel="noopener noreferrer" style={link}>
                Help the Hangry
              </a>
              , free food lessons for schools.
            </p>
            <p style={para}>
              Before that, he launched Olive Pork in 2018, from pigs fed on olives and
              flaxseed. It sold in Ireland, England, Italy, Vietnam, Singapore and Hong Kong.
            </p>
            <p style={para}>
              It all began on his family&rsquo;s farm in Ireland, which he took over in 2008
              after his father died. He has a Master&rsquo;s in Agricultural Economics from
              the University of London.
            </p>
            <p style={{ ...para, margin: 0 }}>
              <a href="https://colinmarry.com" target="_blank" rel="noopener noreferrer" style={link}>
                More about Colin
              </a>
            </p>
          </div>
        </div>
      </section>

      {/* BOOK */}
      <section id="book" style={section}>
        <div style={wrap}>
          <h2 style={h2}>Come along and have a chat</h2>
          <p style={{ ...para, fontSize: "19px", maxWidth: "54ch" }}>
            I&rsquo;m confident you will never see food the same way again. And if you
            don&rsquo;t feel that&rsquo;s true, you get your money back.
          </p>
          <p style={{ ...para, maxWidth: "58ch", opacity: .8 }}>
            Just tell me before you leave, or{" "}
            <a href="mailto:colin@poshpork.com" style={link}>email me</a> within 7 days.
            <br />&mdash; Colin
          </p>

          <div style={{ maxWidth: "520px", margin: "30px 0 0", padding: "20px 0", borderTop: "1px solid rgba(212,175,55,.25)" }}>
            <p style={{ margin: "0 0 4px", color: "#d4af37", fontSize: "15px", fontWeight: 700 }}>Introductory offer</p>
            <p style={{ margin: "0 0 10px", lineHeight: 1.2 }}>
              <span style={{ fontFamily: "Cinzel, serif", fontSize: "38px", color: "#d4af37" }}>{PRICE}</span>{" "}
              <span style={{ fontSize: "18px" }}>a person, coffee included</span>
            </p>
            <p style={{ ...para, margin: 0 }}>
              Full price {FULL_PRICE}. Children under 16 go free.<br />
              Palma: {DAYS}, {TIMES}.
            </p>
            <p style={{ ...para, margin: "10px 0 0" }}>
              The Palma caf&eacute; will be confirmed by Sunday 3 January, and we will
              email you the address.
            </p>
          </div>

          <div style={{ maxWidth: "520px", marginTop: "10px" }}>
            <SessionPicker
              places={VENUES.map((v) => ({ town: v.town, news: v.news }))}
            />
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
            <h2 style={h2}>What&rsquo;s your food philosophy?</h2>
            <p style={{ ...para, maxWidth: "50ch" }}>
              Take the Food Philosophy Quiz: twenty questions, each with the answer and
              the reason behind it. Play it alone, or argue it out as a family.
            </p>
            <p style={{ ...para, maxWidth: "50ch" }}>
              There are also twelve short games from the film. Start by putting the four
              food suspects on trial.
            </p>

            <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", marginTop: "22px" }}>
              <a href={QUIZ_URL} style={goldButton}>Take the quiz</a>
              <a href={GAMES_URL} style={outlineButton}>Play the twelve games</a>
            </div>
          </div>
        </div>
      </section>

      {/* WHERE */}
      <section style={section}>
        <div style={wrap}>
          <h2 style={h2}>Where</h2>

          <p style={{ ...para, maxWidth: "58ch" }}>
            We meet in two places. You choose which one when you book.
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
                  {v.news}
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

      {/* FOOT */}
      <section style={{ ...section, background: "#141414", paddingBottom: "clamp(72px,10vw,120px)" }}>
        <div style={wrap}>
          <div style={{
            borderLeft: "2px solid rgba(212,175,55,.4)",
            paddingLeft: "22px",
            maxWidth: "58ch",
          }}>
            <p style={{ ...para, fontSize: "15px", marginBottom: 0, opacity: .8 }}>
              The caf&eacute; and the film are entertainment and education. They are not
              medical advice, and nothing in them should replace a conversation with a doctor. Every claim
              the film makes is published with its source at{" "}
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
.xp-head { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 370px); gap: clamp(28px, 4vw, 52px); align-items: start; }
.xp-poster { display: block; border-radius: 8px; overflow: hidden; box-shadow: 0 18px 40px rgba(0,0,0,.55); transition: transform .2s ease; }
.xp-poster:hover { transform: translateY(-4px); }
.xp-poster:focus-visible { outline: 3px solid #d4af37; outline-offset: 3px; }
@media (max-width: 700px) {
  .xp-head { grid-template-columns: minmax(0, 1fr); }
  .xp-poster { width: 78vw; max-width: 370px; margin: 0 auto; }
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