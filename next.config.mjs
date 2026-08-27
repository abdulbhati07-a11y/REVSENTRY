/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // three / drei ship untranspiled ESM helpers; let Next transpile them.
  transpilePackages: ['three', '@react-three/fiber', '@react-three/drei'],
  compiler: {
    // Strip console.* in production except warnings/errors.
    removeConsole: process.env.NODE_ENV === 'production' ? { exclude: ['error', 'warn'] } : false,
  },
  webpack: (config) => {
    // Allow importing GLSL-like assets if ever needed; keep bundle lean otherwise.
    config.module.rules.push({
      test: /\.(glsl|vs|fs|vert|frag)$/,
      type: 'asset/source',
    });
    return config;
  },
};

export default nextConfig;
