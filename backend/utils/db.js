const { Sequelize } = require('sequelize');
const sequelize = new Sequelize('db_management_schema', 'root', '123', {
    host: 'localHost',
    dialect: 'mysql'
});

(async () => {
    try {
        await sequelize.authenticate();
        console.log("Connection to the Database has been created");
    }
    catch (error) {
        console.log(error);
    }
})();

module.exports = sequelize;