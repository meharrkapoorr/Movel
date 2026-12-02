const SocketPath = {
    URL: process.env.NEXT_PUBLIC_MOVEL_HOSTED === '1' ? undefined : 'http://localhost:5001',
    Path: process.env.NEXT_PUBLIC_MOVEL_HOSTED === '1' ? '/socket' : '/socket.io'
};
export default SocketPath;
