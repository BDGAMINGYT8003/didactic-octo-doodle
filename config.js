require('dotenv').config();

const config = {
  CLIENT_TOKEN: process.env.CLIENT_TOKEN,
  CLIENT_ID: process.env.CLIENT_ID,
  TARGET_ID: process.env.TARGET_ID,
  UPDATE_ID: process.env.UPDATE_ID,
};

// Ensure all environment variables are present
for (const [key, value] of Object.entries(config)) {
  if (!value) {
    console.warn(`Warning: Missing environment variable ${key}`);
  }
}

module.exports = config;
