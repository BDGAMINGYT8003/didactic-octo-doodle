const { connect } = require('./gateway');
const config = require('./config');

console.log('Starting Discord Bot for Target Monitoring...');
console.log(`Target ID: ${config.TARGET_ID}`);
console.log(`Update Channel/User ID: ${config.UPDATE_ID}`);

// Handle unhandled rejections and exceptions gracefully
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
});

// Start the gateway connection
connect();
