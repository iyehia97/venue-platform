import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@venue/shared'],
  // Photo uploads go through server actions; Storage itself caps files at 5 MB.
  experimental: { serverActions: { bodySizeLimit: '6mb' } },
  images: { remotePatterns: [{ protocol: 'https', hostname: 'images.unsplash.com' }, { protocol: 'https', hostname: '*.supabase.co' }] },
};

export default nextConfig;
