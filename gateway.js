const WebSocket = require('ws');
const config = require('./config');
const { handlePresenceUpdate } = require('./presenceHandler');

const GATEWAY_URL = 'wss://gateway.discord.gg/?v=10&encoding=json';

let ws = null;
let heartbeatInterval = null;
let sequenceNumber = null;

function connect() {
  console.log('Connecting to Discord Gateway...');
  ws = new WebSocket(GATEWAY_URL);

  ws.on('open', () => {
    console.log('WebSocket connection opened.');
  });

  ws.on('message', async (data) => {
    const payload = JSON.parse(data);
    const { op, t, d, s } = payload;

    // Keep track of sequence number for heartbeats
    if (s !== null) {
      sequenceNumber = s;
    }

    switch (op) {
      case 10: // Hello
        console.log(`Received Hello (op: 10). Starting heartbeats every ${d.heartbeat_interval}ms.`);

        // Setup heartbeat interval
        if (heartbeatInterval) clearInterval(heartbeatInterval);

        // Start heartbeating
        heartbeatInterval = setInterval(sendHeartbeat, d.heartbeat_interval);

        // Send initial heartbeat with jitter
        const jitter = Math.random();
        setTimeout(sendHeartbeat, d.heartbeat_interval * jitter);

        // Send Identify payload
        sendIdentify();
        break;

      case 11: // Heartbeat ACK
        console.log('Received Heartbeat ACK (op: 11)');
        break;

      case 0: // Dispatch
        // console.log(`Received Dispatch event: ${t}`);
        if (t === 'READY') {
          console.log(`READY event received. Connected as ${d.user.username}#${d.user.discriminator}`);
        } else if (t === 'PRESENCE_UPDATE') {
          try {
            await handlePresenceUpdate(d);
          } catch (err) {
            console.error('Error handling PRESENCE_UPDATE:', err);
          }
        }
        break;

      case 1: // Heartbeat request from gateway
        console.log('Received Heartbeat request (op: 1). Sending heartbeat now.');
        sendHeartbeat();
        break;

      case 7: // Reconnect
        console.log('Received Reconnect (op: 7). Reconnecting...');
        reconnect();
        break;

      case 9: // Invalid Session
        console.log('Received Invalid Session (op: 9). Reconnecting...');
        // Should wait 1-5 seconds before identifying
        setTimeout(reconnect, Math.random() * 4000 + 1000);
        break;

      default:
        console.log(`Received unhandled Opcode ${op}`);
        break;
    }
  });

  ws.on('close', (code, reason) => {
    console.log(`WebSocket closed with code ${code} and reason: ${reason}`);

    // Stop heartbeating
    if (heartbeatInterval) {
      clearInterval(heartbeatInterval);
      heartbeatInterval = null;
    }

    // Determine if we should reconnect based on close code
    // Standard unrecoverable codes: 4004 (Auth failed), 4010 (Invalid shard), 4011 (Sharding required), 4012 (Invalid API version), 4013 (Invalid intents), 4014 (Disallowed intents)
    const unrecoverableCodes = [4004, 4010, 4011, 4012, 4013, 4014];

    if (unrecoverableCodes.includes(code)) {
      console.error('Unrecoverable close code. Not reconnecting.');
      process.exit(1);
    } else {
      console.log('Recoverable close code or unexpected close. Reconnecting in 5 seconds...');
      setTimeout(reconnect, 5000);
    }
  });

  ws.on('error', (error) => {
    console.error('WebSocket error:', error);
  });
}

function sendHeartbeat() {
  if (ws && ws.readyState === WebSocket.OPEN) {
    console.log('Sending Heartbeat (op: 1)');
    ws.send(JSON.stringify({
      op: 1,
      d: sequenceNumber
    }));
  }
}

function sendIdentify() {
  console.log('Sending Identify payload (op: 2)...');

  // Intents:
  // GUILDS (1 << 0) = 1
  // GUILD_PRESENCES (1 << 8) = 256
  // Total = 257
  const intents = 257;

  const identifyPayload = {
    op: 2,
    d: {
      token: config.CLIENT_TOKEN,
      intents: intents,
      properties: {
        os: process.platform,
        browser: 'discord-raw-bot',
        device: 'discord-raw-bot'
      }
    }
  };

  ws.send(JSON.stringify(identifyPayload));
}

function reconnect() {
  if (ws) {
    ws.removeAllListeners();
    if (ws.readyState === WebSocket.OPEN) {
      ws.close();
    }
    ws = null;
  }

  // We're resetting instead of resuming to keep it simple and stateless.
  sequenceNumber = null;
  connect();
}

module.exports = {
  connect,
  reconnect
};
