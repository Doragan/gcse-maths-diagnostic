import type { NextConfig } from "next";
import { contentSecurityPolicy } from "./lib/csp";

const nextConfig: NextConfig = {
  async redirects() {
    return []
  },
  // Baseline security headers: clickjacking, MIME-sniffing and referrer leakage,
  // plus a content security policy that only REPORTS for now. What it covers,
  // what it can't, and how to switch it on are in lib/csp.ts.
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          // Not in development, where the dev server needs more than the site does.
          ...(process.env.NODE_ENV === 'production'
            ? [
                {
                  key: 'Content-Security-Policy-Report-Only',
                  value: contentSecurityPolicy(process.env.NEXT_PUBLIC_SUPABASE_URL),
                },
              ]
            : []),
        ],
      },
    ]
  },
  trailingSlash: false,
}

export default nextConfig;