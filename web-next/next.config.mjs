/** @type {import('next').NextConfig} */
const CLOUDFLARE_ORIGIN = (
  process.env.CLOUDFLARE_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "https://tracker-jossjiss.nadiajossjiss.workers.dev"
).replace(/\/+$/, "");

const nextConfig = {
  async headers() {
    return [
      {
        source: "/vtuber/models/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=604800, stale-while-revalidate=86400",
          },
        ],
      },
    ];
  },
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
