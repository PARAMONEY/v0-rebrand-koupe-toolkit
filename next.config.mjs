/** @type {import('next').NextConfig} */
const nextConfig = {
  allowedDevOrigins: ['v0rebrand9679.builtwithrocket.new'],
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
}

export default nextConfig
