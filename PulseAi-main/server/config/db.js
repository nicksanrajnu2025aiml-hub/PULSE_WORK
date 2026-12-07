const mongoose = require('mongoose');
const config = require('./env');

async function connectDB(uriOverride) {
  const uri = uriOverride || config.mongoUri;
  mongoose.set('strictQuery', true);
  const conn = await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
  });
  return conn;
}

module.exports = connectDB;
