const DISCORD_INVITE = 'https://discord.gg/z3feKTKbdT';

async function sendDiscordNotification(plugin, version, updateType, changelog) {
  const db = require('../database');
  
  // Get webhook URL for this specific type
  let webhookUrl = null;
  try {
    const webhook = db.get('SELECT webhook_url FROM webhooks WHERE type = ? AND enabled = 1', [plugin.type || 'plugin']);
    if (webhook?.webhook_url) {
      webhookUrl = webhook.webhook_url;
    }
  } catch (e) {
    console.log('Could not get webhook from DB:', e.message);
  }
  
  // Fallback to environment variable
  if (!webhookUrl) {
    webhookUrl = process.env.DISCORD_WEBHOOK_URL;
  }
  
  if (!webhookUrl) {
    console.log(`⚠ Discord webhook not configured for ${plugin.type || 'plugin'}, skipping notification`);
    return;
  }

  console.log(`📤 Sending Discord notification for ${plugin.type || 'plugin'}...`);

  const siteUrl = process.env.SITE_URL || 'http://localhost:3000';
  
  const typePaths = {
    plugin: 'plugins',
    mod: 'mods',
    texturepack: 'texturepacks'
  };
  const urlPath = typePaths[plugin.type] || 'plugins';
  const productUrl = `${siteUrl}/${urlPath}/${plugin.slug}`;

  // Get image URL
  let imageUrl = null;
  if (plugin.images) {
    try {
      const images = typeof plugin.images === 'string' ? JSON.parse(plugin.images) : plugin.images;
      if (images && images.length > 0) {
        imageUrl = images[0].startsWith('http') ? images[0] : `${siteUrl}${images[0]}`;
      }
    } catch (e) {}
  }

  // Simple clean embed like the reference image
  const embed = {
    author: {
      name: 'Seazon Studio',
      icon_url: `${siteUrl}/logo.jpg`
    },
    title: changelog ? `${plugin.name} - v${version}` : plugin.name,
    url: productUrl,
    description: changelog || plugin.short_description || plugin.description?.substring(0, 200) || '',
    color: getTypeColor(plugin.type),
    image: imageUrl ? { url: imageUrl } : undefined,
    timestamp: new Date().toISOString(),
    footer: {
      text: `${plugin.type?.charAt(0).toUpperCase() + plugin.type?.slice(1) || 'Plugin'} • ${plugin.downloads || 0} downloads`
    }
  };

  try {
    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'Seazon Studio',
        avatar_url: `${siteUrl}/logo.jpg`,
        embeds: [embed]
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('❌ Discord webhook failed:', response.status, errorText);
    } else {
      console.log('✅ Discord notification sent!');
    }
  } catch (error) {
    console.error('❌ Discord webhook error:', error.message);
  }
}

async function sendReviewNotification(plugin, review, user) {
  const db = require('../database');
  
  // Get review webhook URL
  let webhookUrl = null;
  try {
    const webhook = db.get('SELECT webhook_url FROM webhooks WHERE type = ? AND enabled = 1', ['reviews']);
    if (webhook?.webhook_url) {
      webhookUrl = webhook.webhook_url;
    }
  } catch (e) {
    console.log('Could not get review webhook from DB:', e.message);
  }
  
  if (!webhookUrl) {
    console.log('⚠ Review webhook not configured, skipping notification');
    return;
  }

  console.log('📤 Sending review notification...');

  const siteUrl = process.env.SITE_URL || 'http://localhost:3000';
  const typePaths = {
    plugin: 'plugins',
    mod: 'mods', 
    texturepack: 'texturepacks'
  };
  const urlPath = typePaths[plugin.type] || 'plugins';
  const productUrl = `${siteUrl}/${urlPath}/${plugin.slug}`;

  // Create star rating display
  const stars = '★'.repeat(review.rating);
  
  const embed = {
    author: {
      name: user.username,
      icon_url: user.avatar || `${siteUrl}/logo.jpg`
    },
    title: `${plugin.name} - Review`,
    url: productUrl,
    description: review.comment || 'No comment provided',
    color: 0xfbbf24, // Yellow color for reviews
    fields: [
      {
        name: 'Rating',
        value: `${stars} (${review.rating}/5)`,
        inline: true
      }
    ],
    timestamp: new Date().toISOString()
  };

  try {
    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'Seazon Studio',
        avatar_url: `${siteUrl}/logo.jpg`,
        embeds: [embed]
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('❌ Review webhook failed:', response.status, errorText);
    } else {
      console.log('✅ Review notification sent!');
    }
  } catch (error) {
    console.error('❌ Review webhook error:', error.message);
  }
}

function getTypeColor(type) {
  switch(type) {
    case 'plugin': return 0x3b82f6; // Blue
    case 'mod': return 0xa855f7; // Purple  
    case 'texturepack': return 0x22d3ee; // Cyan
    default: return 0x3b82f6;
  }
}

module.exports = { sendDiscordNotification, sendReviewNotification, DISCORD_INVITE };
