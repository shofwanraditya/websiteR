import { NextResponse, type NextRequest } from "next/server";

// Proxy hanya memeriksa KEBERADAAN cookie sesi (cepat, tanpa DB).
// Validasi sesi & peran yang sebenarnya dilakukan di server (requireRole)
// pada setiap halaman, server action, dan route handler.

const SESSION_COOKIE_NAME = "rnest_session";
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;
const PUBLIC_PATHS = new Set(["/login"]);

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;

  if (!token && !PUBLIC_PATHS.has(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }

  const response = NextResponse.next();

  // Sliding expiry di sisi cookie: perpanjang umur cookie pada GET.
  // (Masa berlaku di DB diperpanjang saat validasi sesi.)
  if (token && request.method === "GET") {
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_TTL_SECONDS,
    });
  }
  return response;
}

export const config = {
  matcher: [
    // Semua halaman kecuali aset statis & API (API memeriksa sesi sendiri).
    "/((?!api/|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|woff2?)$).*)",
  ],
};
