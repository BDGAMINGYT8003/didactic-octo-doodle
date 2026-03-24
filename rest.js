const https = require('https');
const config = require('./config');

const BASE_URL = 'discord.com';
const BASE_PATH = '/api/v10';

function request(method, path, body = null) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: BASE_URL,
      port: 443,
      path: BASE_PATH + path,
      method: method,
      headers: {
        'Authorization': `Bot ${config.CLIENT_TOKEN}`,
        'User-Agent': `DiscordBot (${config.CLIENT_ID}, 1.0.0)`
      }
    };

    let bodyData = null;
    if (body) {
      bodyData = JSON.stringify(body);
      options.headers['Content-Type'] = 'application/json';
      options.headers['Content-Length'] = Buffer.byteLength(bodyData);
    }

    const req = https.request(options, (res) => {
      let data = '';

      res.on('data', (chunk) => {
        data += chunk;
      });

      res.on('end', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(data ? JSON.parse(data) : null);
        } else {
          let errorInfo = data;
          try {
            errorInfo = JSON.parse(data);
          } catch (e) {
            // keep as string
          }
          reject(new Error(`Discord API Error ${res.statusCode}: ${JSON.stringify(errorInfo)}`));
        }
      });
    });

    req.on('error', (e) => {
      reject(e);
    });

    if (bodyData) {
      req.write(bodyData);
    }
    req.end();
  });
}

/**
 * Creates a DM channel with a specific user.
 * @param {string} recipientId The user ID to open a DM with.
 * @returns {Promise<Object>} The channel object.
 */
async function createDMChannel(recipientId) {
  return await request('POST', '/users/@me/channels', {
    recipient_id: recipientId
  });
}

/**
 * Sends a message to a specific channel.
 * @param {string} channelId The channel ID.
 * @param {Object} embeds The embeds to send.
 * @returns {Promise<Object>} The message object.
 */
async function sendEmbedMessage(channelId, embeds) {
  return await request('POST', `/channels/${channelId}/messages`, {
    embeds: Array.isArray(embeds) ? embeds : [embeds]
  });
}

module.exports = {
  createDMChannel,
  sendEmbedMessage,
  request
};
