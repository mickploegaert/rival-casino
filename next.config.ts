import type { NextConfig } from 'next';

const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'" + (process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : ''),
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: https:", // slot thumbnails come from the provider's CDN
  "frame-src 'self' https://slotslaunch.com https://*.slotslaunch.com", // demo slots load through /api/casino/hop
  "connect-src 'self'",
  "frame-ancestors 'none'",
].join('; ');

const config: NextConfig = {
  poweredByHeader: false,
  async headers() {
    const security = [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
    ];
    return [
      // The slot proxy must not inherit frame-ancestors 'none' or script-src 'self', or the demo cannot run inside the iframe.
      { source: '/((?!api/casino/hop|api/casino/frame).*)', headers: [{ key: 'Content-Security-Policy', value: csp }, ...security] },
      { source: '/api/casino/hop/:path*', headers: [{ key: 'X-Content-Type-Options', value: 'nosniff' }] },
      { source: '/api/casino/frame/:path*', headers: [{ key: 'X-Content-Type-Options', value: 'nosniff' }] },
    ];
  },
};
export default config;
