import type { NextConfig } from 'next';
const nextConfig: NextConfig = { output: 'standalone', transpilePackages: ['@starter/ui', '@starter/api-client', '@starter/shared', '@starter/logger'] };
export default nextConfig;
