const { existsSync } = require('node:fs');
const { join } = require('node:path');
const { randomBytes } = require('node:crypto');

function readLocalConfig(name) {
    const filename = join(__dirname, name);
    return existsSync(filename) ? require(filename) : {};
}

const localConfig = readLocalConfig('config.json');
const local = process.env.MOVEL_HOSTED !== '1' && localConfig.local !== false;
const origin = process.env.MOVEL_ORIGIN;
const databaseUrl = process.env.MOVEL_DATABASE_URL;
const redisUrl = process.env.MOVEL_REDIS_URL;
const configuredSecret = process.env.MOVEL_SESSION_SECRET;

if (!local && (!origin || !/^https:\/\/[^/]+$/.test(origin) || !databaseUrl || !redisUrl ||
    !configuredSecret || Buffer.byteLength(configuredSecret) < 32)) {
    throw new Error('Hosted Movel needs an HTTPS MOVEL_ORIGIN, database and Redis URLs, and a session secret of at least 32 bytes.');
}

const googleAuth = readLocalConfig('google_auth.json');

module.exports = {
    local,
    origin,
    databaseUrl,
    redisUrl,
    redisPassword: readLocalConfig('redis_login.json').password,
    googleAuth: {
        client_id: process.env.MOVEL_GOOGLE_CLIENT_ID || googleAuth.client_id,
        client_secret: process.env.MOVEL_GOOGLE_CLIENT_SECRET || googleAuth.client_secret,
        refresh_token: process.env.MOVEL_GOOGLE_REFRESH_TOKEN || googleAuth.refresh_token
    },
    sessionSecret: configuredSecret || randomBytes(32).toString('hex')
};
