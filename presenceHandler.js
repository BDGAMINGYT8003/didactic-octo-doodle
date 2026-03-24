const config = require('./config');
const rest = require('./rest');

let previousStatus = null;
let previousActivities = null;

// Cache the DM channel ID so we don't recreate it every time
let dmChannelId = null;

/**
 * Ensures we have a DM channel open with the UPDATE_ID user.
 * @returns {Promise<string>} The channel ID.
 */
async function getDmChannelId() {
  if (dmChannelId) {
    return dmChannelId;
  }

  try {
    const channel = await rest.createDMChannel(config.UPDATE_ID);
    dmChannelId = channel.id;
    console.log(`Successfully opened DM channel with ID: ${dmChannelId}`);
    return dmChannelId;
  } catch (err) {
    console.error(`Failed to create DM channel:`, err);
    throw err;
  }
}

/**
 * Formats an activity into a human-readable string.
 * @param {Object} activity The activity object.
 * @returns {string} Formatted string.
 */
function formatActivity(activity) {
  let result = `**${activity.name}**`;

  if (activity.state) {
    result += `\nState: ${activity.state}`;
  }

  if (activity.details) {
    result += `\nDetails: ${activity.details}`;
  }

  // Type 0: Playing, 1: Streaming, 2: Listening, 3: Watching, 4: Custom, 5: Competing
  const typeMap = {
    0: 'Playing',
    1: 'Streaming',
    2: 'Listening to',
    3: 'Watching',
    4: 'Custom Status',
    5: 'Competing in'
  };

  const typeStr = typeMap[activity.type] || 'Doing';

  return `*${typeStr}* ${result}`;
}

/**
 * Handles incoming PRESENCE_UPDATE events.
 * @param {Object} data The PRESENCE_UPDATE data payload.
 */
async function handlePresenceUpdate(data) {
  const userId = data.user.id;

  // We only care about our specific target
  if (userId !== config.TARGET_ID) {
    return;
  }

  const currentStatus = data.status;

  // Create a deep-ish clone to keep simple track of current activities
  const currentActivities = data.activities ? data.activities.map(a => ({
    name: a.name,
    type: a.type,
    state: a.state,
    details: a.details
  })) : [];

  // Determine what changed
  let statusChanged = previousStatus !== null && currentStatus !== previousStatus;

  let activitiesChanged = false;

  if (previousActivities === null) {
    // Initial load, we can choose to not notify or notify. We'll skip initial to prevent spam on connect
    previousStatus = currentStatus;
    previousActivities = currentActivities;
    console.log(`Initial presence for target cached. Status: ${currentStatus}`);
    return;
  }

  // Check if activities changed
  if (previousActivities.length !== currentActivities.length) {
    activitiesChanged = true;
  } else {
    for (let i = 0; i < currentActivities.length; i++) {
      const prev = previousActivities[i];
      const curr = currentActivities[i];
      if (
        prev.name !== curr.name ||
        prev.type !== curr.type ||
        prev.state !== curr.state ||
        prev.details !== curr.details
      ) {
        activitiesChanged = true;
        break;
      }
    }
  }

  // If nothing changed, we're done
  if (!statusChanged && !activitiesChanged) {
    return;
  }

  console.log(`Detected change for target ${config.TARGET_ID}. Status changed: ${statusChanged}, Activities changed: ${activitiesChanged}`);

  // We have a change, generate embed
  const embed = {
    title: `Presence Update for Target User`,
    color: 0x00FF00, // Green
    timestamp: new Date().toISOString(),
    fields: []
  };

  if (statusChanged) {
    embed.fields.push({
      name: 'Status Change',
      value: `~~${previousStatus}~~ ➔ **${currentStatus}**`,
      inline: false
    });
  } else {
    embed.fields.push({
      name: 'Current Status',
      value: `**${currentStatus}**`,
      inline: false
    });
  }

  if (activitiesChanged) {
    const prevActStr = previousActivities.length > 0
      ? previousActivities.map(formatActivity).join('\n\n')
      : 'None';

    const currActStr = currentActivities.length > 0
      ? currentActivities.map(formatActivity).join('\n\n')
      : 'None';

    embed.fields.push({
      name: 'Previous Activities',
      value: prevActStr,
      inline: true
    });

    embed.fields.push({
      name: 'New Activities',
      value: currActStr,
      inline: true
    });
  } else {
    const currActStr = currentActivities.length > 0
      ? currentActivities.map(formatActivity).join('\n\n')
      : 'None';

    embed.fields.push({
      name: 'Current Activities',
      value: currActStr,
      inline: false
    });
  }

  // Set the color based on status if we have a status
  const colorMap = {
    'online': 0x43b581, // Green
    'idle': 0xfaa61a, // Yellow
    'dnd': 0xf04747, // Red
    'offline': 0x747f8d // Gray
  };

  if (colorMap[currentStatus]) {
    embed.color = colorMap[currentStatus];
  }

  // Update previous states
  previousStatus = currentStatus;
  previousActivities = currentActivities;

  // Send the DM
  try {
    const channelId = await getDmChannelId();
    await rest.sendEmbedMessage(channelId, embed);
    console.log(`Successfully sent presence update DM.`);
  } catch (err) {
    console.error(`Failed to send presence update DM:`, err);
  }
}

module.exports = {
  handlePresenceUpdate
};
