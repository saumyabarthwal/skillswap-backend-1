const mongoose = require('mongoose');

async function connectDB() {
  try {
    await mongoose.connect(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 45000
    });
    console.log('MongoDB Connected');
  } catch (error) {
    console.log('MongoDB connection failed:', error.message);
    process.exit(1);
  }

  mongoose.connection.on('disconnected', function() {
    console.log('MongoDB disconnected. Reconnecting...');
    setTimeout(function() {
      mongoose.connect(process.env.MONGO_URI, {
        serverSelectionTimeoutMS: 10000,
        socketTimeoutMS: 45000
      }).catch(function(err) {
        console.log('Reconnect failed:', err.message);
      });
    }, 5000);
  });
}

module.exports = connectDB;
