import type { NextConfig } from "next";

/**
 * Hosts next/image may load uploaded photos from, derived from the storage settings
 * (Supabase public bucket or an S3/R2 public URL). Local storage is served from /uploads.
 */
function storageImagePatterns(): URL[] {
  const urls: URL[] = [];
  const add = (base: string | undefined, path: string) => {
    if (!base) return;
    try {
      urls.push(new URL(`${base.replace(/\/$/, "")}${path}/**`));
    } catch {
      console.warn(`Ignoring invalid storage URL in next.config: ${base}`);
    }
  };
  // Supabase: only the project address counts (the dashboard's "REST URL" ends in /rest/v1/).
  const supabase = process.env.SUPABASE_URL;
  add(
    supabase && URL.canParse(supabase) ? new URL(supabase).origin : supabase,
    "/storage/v1/object/public",
  );
  add(process.env.STORAGE_PUBLIC_URL, "");
  return urls;
}

/** Origins of the storage bucket (photos and music shown or played from it; uploads PUT to it). */
function storageOrigins(): string[] {
  const origins = new Set<string>();
  for (const value of [
    process.env.SUPABASE_URL,
    process.env.STORAGE_PUBLIC_URL,
    process.env.STORAGE_ENDPOINT,
  ]) {
    if (!value) continue;
    try {
      origins.add(new URL(value).origin);
    } catch {
      // Reported by storageImagePatterns.
    }
  }
  return [...origins];
}

const isDev = process.env.NODE_ENV !== "production";

/**
 * Content-Security-Policy (Section 12). No nonces: they would force every page to render
 * dynamically and switch off the cached invitation page (Partial Prerendering), so inline
 * scripts are allowed as the Next.js guide describes. Everything else is locked to this site,
 * the storage bucket, the Google Maps embed and the map picker tiles.
 */
function contentSecurityPolicy(frameAncestors: string): string {
  const storage = storageOrigins().join(" ");
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' blob: data: https://tile.openstreetmap.org ${storage}`,
    `media-src 'self' blob: ${storage}`,
    "font-src 'self' data:",
    `connect-src 'self' ${storage}${isDev ? " ws: wss:" : ""}`,
    "frame-src 'self' https://www.google.com https://maps.google.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    `frame-ancestors ${frameAncestors}`,
    ...(isDev ? [] : ["upgrade-insecure-requests"]),
  ]
    .map((d) => d.replace(/\s+/g, " ").trim())
    .join("; ");
}

function securityHeaders(frameAncestors: "'none'" | "'self'") {
  return [
    { key: "Content-Security-Policy", value: contentSecurityPolicy(frameAncestors) },
    { key: "X-Frame-Options", value: frameAncestors === "'self'" ? "SAMEORIGIN" : "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    // Guest links carry the guest code in the URL: never send the full URL to other sites.
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()",
    },
    ...(isDev
      ? []
      : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]),
  ];
}

const nextConfig: NextConfig = {
  cacheComponents: true,
  images: {
    // Only our own image paths may be optimised (no open image proxy).
    localPatterns: [
      { pathname: "/uploads/**", search: "" },
      { pathname: "/demo/**", search: "" },
    ],
    remotePatterns: storageImagePatterns(),
  },
  partialPrefetching: true,
  logging: {
    // Dev logs Server Function calls with their arguments by default, which would print
    // passwords from the login form in the terminal.
    serverFunctions: false,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // The link-preview image reads its fonts from node_modules at runtime.
  outputFileTracingIncludes: {
    "/i/[weddingCode]/opengraph-image": [
      "./node_modules/@fontsource/*/files/*-400-normal.woff",
      "./node_modules/@fontsource/cormorant-garamond/files/*-500-normal.woff",
    ],
  },
  async headers() {
    // Invitation pages and their calendar files must never be indexed (Section 5).
    const noindex = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];
    return [
      { source: "/:path*", headers: securityHeaders("'none'") },
      // The admin preview is shown in an iframe on our own pages (later rules win).
      { source: "/admin/preview/:path*", headers: securityHeaders("'self'") },
      { source: "/i/:path*", headers: noindex },
      { source: "/api/calendar/:path*", headers: noindex },
    ];
  },
  async redirects() {
    // There is no public home page: the root opens the admin panel.
    return [{ source: "/", destination: "/admin", permanent: false }];
  },
};

export default nextConfig;
