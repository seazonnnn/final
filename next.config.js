/** @type {import('next').NextConfig} */
const nextConfig = {
  async rewrites() {
    // In production, API is on same server - no rewrite needed
    if (process.env.NODE_ENV === 'production') {
      return [];
    }
    
    // In development, proxy to port 3001
    return [
      {
        source: '/api/:path*',
        destination: 'http://localhost:3001/api/:path*'
      },
      {
        source: '/uploads/:path*',
        destination: 'http://localhost:3001/uploads/:path*'
      }
    ];
  }
};

module.exports = nextConfig;
