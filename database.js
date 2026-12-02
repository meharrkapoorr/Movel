const { Sequelize } = require('sequelize');
const { databaseUrl } = require('./runtime-config');
const psqlLogin = databaseUrl ? null : require('./psql_login.json');

module.exports = databaseUrl
    ? new Sequelize(databaseUrl, { logging: false })
    : new Sequelize(process.env.MOVEL_DATABASE || 'shovel', psqlLogin.username, psqlLogin.password, {
        dialect: 'postgres',
        host: 'localhost',
        port: 5432,
        logging: false
    });
