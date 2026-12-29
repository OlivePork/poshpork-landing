import BookNow from "@/components/BookNow";
import Image from "next/image";

/* ---------- the facts, in one place ----------
   Dates, times, places and prices live in Supabase, and the booking form
   reads them from there. PRICE is only for search results, so keep it matching. */

const PRICE = "\u20AC15";        // introductory price
const FULL_PRICE = "\u20AC20";   // the price once the introductory offer ends
const OFFER = `Introductory offer. Full price ${FULL_PRICE}.`;   // shown in the booking form. Set to "" when the offer ends.

// What the booking form offers. The first town with open dates is already picked.
// Campos appears by itself as soon as it has a date open in Supabase.
const BOOKING_TOWNS = [
  { town: "Palma", note: "We will email you the caf\u00E9 location at least the day before." },
  { town: "Campos" },
];

const QUIZ_URL = "/food-philosophy-quiz.html";
const GAMES_URL = "/games.html";
const SUSPECT_URL = "/games.html#suspect";

// The poster in the header. The file lives in /public/posters.
const POSTER = {
  src: "/posters/food-philosophy-cafe-digital-quiz.jpg",
  alt: "The Food Philosophy Caf\u00E9. Can Colin convince you food philosophy can get him to 100, disease-free? A 90-minute tertulia with digital quiz questions to test your food philosophy. Colin leans back with a coffee, smiling, one arm along the empty chair beside him.",
};

const HAPPENS = [
  ["Small groups", "Twelve people at most, talking it through over coffee."],
  ["Quiz-style questions", "To debate and settle together. No nutrition knowledge needed."],
  ["Digital clues", "Short clues on screen that show you the evidence."],
];

export const metadata = {
  title: "The Food Philosophy Caf\u00E9 | Palma, Mallorca",
  description:
    `Is processed food controlling your willpower? A 90-minute food tertulia over coffee in Palma, Mallorca. Introductory price ${PRICE} an adult, coffee included. Children under 16 go free.`,
};

export default function ExperiencesPage() {
  return (
    <main className="xp">
      <style>{CSS}</style>

      {/* TOP: the invitation, the booking and what happens, beside the poster */}
      <header className="xp-band xp-top">
        <div className="xp-wrap xp-head">
          <div className="xp-intro">
            <h1>The Food Philosophy Caf&eacute;</h1>
            <p className="xp-lead">
              A food tertulia: the Spanish habit of meeting over coffee to talk
              big ideas. Your shopping trolley is your food philosophy.
            </p>

            {/* Two kinds of guest, side by side */}
            <div className="xp-guests">
              <div>
                <p className="xp-q">Curious about food and health?</p>
                <p>Come and explore the evidence with people who are curious too.</p>
              </div>
              <div>
                <p className="xp-q">Overwhelmed by food advice?</p>
                <p>Colin has spent nearly 20 years learning to explain it simply.</p>
              </div>
            </div>

            <BookNow
              main
              towns={BOOKING_TOWNS}
              offer={OFFER}
              aside={<a href={QUIZ_URL} className="xp-outline">Try the Food Philosophy Quiz</a>}
            />
          </div>

          {/* The poster: beside the text on a computer, under the button on a phone. Tap to enlarge. */}
          <a href={POSTER.src} target="_blank" rel="noopener noreferrer" className="xp-poster">
            <Image src={POSTER.src} alt={POSTER.alt} width={1080} height={1920} priority
              sizes="(max-width: 700px) 78vw, 370px" />
          </a>

          <div className="xp-happens">
            <h2>Is processed food controlling your willpower?</h2>
            <p>
              We talk about how processed food can affect your mood today and your health in
              the years ahead: the evidence, how to spot the tricks, and how to regain your
              nutritional wisdom. The hope is that it helps you avoid disease later on.
            </p>
            <ul>
              {HAPPENS.map(([t, d]) => (
                <li key={t}><strong>{t}.</strong> {d}</li>
              ))}
            </ul>
          </div>
        </div>
      </header>

      {/* YOUR HOST, with a second chance to book */}
      <section className="xp-band">
        <div className="xp-wrap xp-two">
          <Image
            src="/press/colin-marry-cafe.jpg"
            alt="Colin Marry at a long wooden table with a cup of coffee, a projector screen on the wall behind him"
            width={1200}
            height={905}
            sizes="(max-width: 700px) 92vw, 430px"
          />
          <div>
            <h2>Your host, Colin Marry</h2>
            <p className="xp-tag">He is a real food and nutrition storyteller.</p>
            <p>
              Colin made the animated documentary <i>Which Food Is Killing You?</i> (1 hour
              23 minutes), and he built{" "}
              <a href="https://helpthehangry.com" target="_blank" rel="noopener noreferrer">Help the Hangry</a>,
              free food lessons for schools.
            </p>
            <p>
              Before that, he launched Olive Pork in 2018, from pigs fed on olives and
              flaxseed. It sold in Ireland, England, Italy, Vietnam, Singapore and Hong Kong.
            </p>
            <p>
              It all began on his family&rsquo;s farm in Ireland, which he took over in 2008
              after his father died. He has a Master&rsquo;s in Agricultural Economics from
              the University of London.{" "}
              <a href="https://colinmarry.com" target="_blank" rel="noopener noreferrer">More about Colin</a>
            </p>
            <BookNow towns={BOOKING_TOWNS} offer={OFFER} />
          </div>
        </div>
      </section>

      {/* THE QUIZ AND GAMES */}
      <section className="xp-band xp-warm">
        <div className="xp-wrap xp-two xp-mid">
          <div>
            <h2>What&rsquo;s your food philosophy?</h2>
            <p>
              Try the quiz before you come: twenty questions, each with the reason behind
              the answer. Or play the twelve short games from the film, starting with the
              four food suspects.
            </p>
            <div className="xp-buttons">
              <a href={QUIZ_URL} className="xp-outline">Take the quiz</a>
              <a href={GAMES_URL} className="xp-outline">Play the games</a>
            </div>
          </div>
          <a href={SUSPECT_URL}>
            <Image
              src="/og-suspects.jpg"
              alt="The four food suspects in a line-up: Mr Carbohydrates, Mr Vegetable Oils, Lady Posh Pork and the Bliss Brothers"
              width={1200}
              height={630}
              sizes="(max-width: 700px) 92vw, 430px"
            />
          </a>
        </div>
      </section>

      {/* SMALL PRINT */}
      <section className="xp-band xp-small">
        <div className="xp-wrap">
          <p>
            We meet in Palma, Mallorca. Coming with a group of eight or more, or want a session
            to yourselves? Write to <a href="mailto:colin@poshpork.com">colin@poshpork.com</a>.
          </p>
          <p>
            The caf&eacute; and the film are entertainment and education. They are not medical
            advice, and nothing in them should replace a conversation with a doctor. Every claim
            the film makes is published with its source at{" "}
            <a href="/evidence">poshpork.com/evidence</a>.
          </p>
        </div>
      </section>
    </main>
  );
}

/* ---------- styles ---------- */

const CSS = `
.xp { background: #0f0f0f; color: #e8e2d5; min-height: 100vh; font-size: 16px; line-height: 1.6; }
:where(.xp) p { margin: 0 0 12px; }
.xp h1, .xp h2 { font-family: Cinzel, serif; color: #d4af37; line-height: 1.18; margin: 0 0 10px; }
.xp h1 { font-size: clamp(27px, 3.6vw, 38px); }
.xp h2 { font-size: clamp(21px, 2.4vw, 26px); }
.xp-wrap p a { color: #d4af37; text-decoration: underline; }
.xp-wrap { max-width: 900px; margin: 0 auto; }
.xp-band { padding: clamp(32px, 4.5vw, 52px) 20px; }
.xp-top { background: #1a1a1a; padding-top: clamp(20px, 3vw, 36px); border-bottom: 1px solid rgba(212,175,55,.25); }
.xp-warm { background: #17120c; border-top: 1px solid rgba(212,175,55,.2); }
.xp a:focus-visible { outline: 3px solid #d4af37; outline-offset: 3px; }

.xp-head { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 370px); grid-template-rows: auto 1fr; column-gap: clamp(28px, 4vw, 52px); align-items: start; }
.xp-poster { grid-column: 2; grid-row: 1 / span 2; display: block; border-radius: 8px; overflow: hidden; box-shadow: 0 18px 40px rgba(0,0,0,.55); }
.xp-poster img, .xp-two img { width: 100%; height: auto; display: block; }
.xp .xp-lead { font-size: 18px; line-height: 1.5; margin: 0; }
.xp-guests { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; margin-top: 16px; }
.xp-guests > div { background: #262421; border-radius: 8px; padding: 14px 16px; }
.xp-guests p { margin: 0; line-height: 1.45; }
.xp .xp-q { font-size: 18px; font-weight: 700; line-height: 1.3; color: #d4af37; margin-bottom: 6px; }

.xp-happens { margin-top: 26px; padding-top: 22px; border-top: 1px solid rgba(212,175,55,.25); }
.xp-happens ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
.xp-happens li { line-height: 1.5; }
.xp-happens strong { color: #d4af37; }

.xp-two { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: clamp(22px, 4vw, 44px); align-items: start; }
.xp-mid { align-items: center; }
.xp-two img { border-radius: 8px; }
.xp .xp-tag { font-size: 18px; line-height: 1.4; color: #d4af37; }

.xp-buttons { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 16px; }
.xp-outline { display: inline-block; line-height: 1.2; padding: 13px 20px; border-radius: 6px; text-decoration: none; font-family: Cinzel, serif; font-size: 15px; color: #d4af37; border: 1px solid rgba(212,175,55,.6); }
.xp-small { border-top: 1px solid rgba(212,175,55,.2); padding-top: 24px; padding-bottom: 28px; }
.xp-small p { font-size: 14px; line-height: 1.55; color: #b9b2a4; max-width: 78ch; margin: 0 0 8px; }

@media (max-width: 700px) {
  .xp-head, .xp-two { grid-template-columns: minmax(0, 1fr); }
  .xp-poster { grid-column: 1; grid-row: auto; width: 78vw; max-width: 370px; margin: 24px auto 0; }
}
`;
