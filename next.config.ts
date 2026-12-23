import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  devIndicators: false,
  // Allow Proxy to identify unsafe full-page wedding prefetch requests.
  skipProxyUrlNormalize: true,
  cacheComponents: true,
  partialPrefetching: true,
};

export default nextConfig;
