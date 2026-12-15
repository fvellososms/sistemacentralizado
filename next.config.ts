import type { NextConfig } from "next";

/** Security headers sent with every response. */
const securityHeaders = [
  // The system must not be embedded in other sites (clickjacking).
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Camera/location are not used through browser APIs (photos come from file inputs).
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The "Novidades" API reads CHANGELOG.md at runtime, so the file must be deployed with the route.
  outputFileTracingIncludes: {
    "/api/novidades": ["./CHANGELOG.md"],
    // The weekly report reads the logo from disk to draw it in the PDF.
    "/api/cron/avisos-gestores": ["./src/assets/images/logofvelloso-documento.png"],
    "/api/cron/relatorio-semanal": ["./src/assets/images/logofvelloso-documento.png"],
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
