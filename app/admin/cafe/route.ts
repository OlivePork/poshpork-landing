import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import deck from "@/lib/cafe-deck.json";

export const dynamic = "force-dynamic";

/**
 * The Food Philosophy Café slides, for the host only.
 *
 * Open poshpork.com/admin/cafe, sign in, and run the morning from there.
 * Guests vote on their phones through the same rooms as the film
 * (/join, /api/room/*).
 */
export async function GET(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.redirect(new URL("/login?next=/admin/cafe", req.url));
  }

  const owner = process.env.ADMIN_EMAIL?.toLowerCase();
  if (!owner || user.email?.toLowerCase() !== owner) {
    return NextResponse.redirect(new URL("/", req.url));
  }

  return new NextResponse(deck.html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
