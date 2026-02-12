const {
  DB
} = require('./lib');

module.exports.up = async function (next) {
  await DB.collection('menus').updateMany({}, {
    $set: {
      public: true
    }
  });
  next();
};

module.exports.down = function (next) {
  next();
};
