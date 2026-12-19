/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "*.googleusercontent.com" },
    ],
    domains: ["img.clerk.com", "images.pexels.com", "pexels.com", "static.vecteezy.com"],
  },
};
// next.config.js

export default nextConfig;
