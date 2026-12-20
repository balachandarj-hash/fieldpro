import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: 'standalone',
  reactStrictMode: true,
  transpilePackages: [
    '@fieldpro/shared-models',
    '@fieldpro/validation',
    '@fieldpro/business-rules',
  ],
};

export default nextConfig;
