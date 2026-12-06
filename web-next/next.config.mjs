/** @type {import('next').NextConfig} */
const CLOUDFLARE_ORIGIN = (
  process.env.CLOUDFLARE_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "https://tracker-jossjiss.nadiajossjiss.workers.dev"
).replace(/\/+$/, "");

const nextConfig = {
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${CLOUDFLARE_ORIGIN}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
