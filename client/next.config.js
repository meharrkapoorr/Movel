module.exports = {
    poweredByHeader: false,
    turbopack: { root: __dirname },
    experimental: { cpus: 2 },
    async rewrites() {
        return [
            {
                source: '/api/:path*',
                destination: 'http://127.0.0.1:5001/:path*'
            }
        ];
    },
};
