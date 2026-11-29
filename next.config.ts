import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

// CSP statis yang kompatibel dengan Next.js App Router.
// 'unsafe-inline' pada script-src dibutuhkan untuk skrip hidrasi inline Next
// dan skrip anti-flash tema; 'unsafe-eval' hanya di dev (React Refresh).
// Peningkatan berikutnya: CSP berbasis nonce via proxy.ts.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self'${isDev ? " ws: wss:" : ""}`,
  "media-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=()",
  },
  ...(isDev
    ? []
    : [
        {
          key: "Strict-Transport-Security",
          value: "max-age=63072000; includeSubDomains",
        },
      ]),
];

const nextConfig: NextConfig = {
  // Cache Components sengaja dimatikan: hampir semua halaman bergantung pada
  // sesi (cookies) sehingga dirender dinamis per permintaan.
  cacheComponents: false,
  reactCompiler: true,
  poweredByHeader: false,
  serverExternalPackages: ["@node-rs/argon2"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  experimental: {
    authInterrupts: true,
    serverActions: {
      // Upload PDF: materi maks 20 MB, Tugas Awal maks 100 MB (+ overhead multipart).
      // Batas per modul ditegakkan di server (file.service).
      bodySizeLimit: "101mb",
    },
    proxyClientMaxBodySize: "101mb",
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Pratinjau PDF hanya boleh di-embed oleh halaman portal sendiri.
      // (Aturan terakhir menimpa header yang sama dari aturan sebelumnya.)
      {
        source: "/api/files/:id/view",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Content-Security-Policy", value: "default-src 'none'; frame-ancestors 'self'" },
        ],
      },
    ];
  },
};

export default nextConfig;
