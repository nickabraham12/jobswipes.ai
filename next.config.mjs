/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  reactStrictMode: true,
  // The worker bundles pg / pg-boss separately; keep them external to the
  // Next server build so native deps are not traced into the client.
  serverExternalPackages: ["pg", "pg-boss"],
};

export default nextConfig;
