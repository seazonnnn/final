const express = require('express');
const db = require('../database');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// Get all webhooks (admin only)
router.get('/', authenticateToken, requireAdmin, (req, res) => {
  try {
    const webhooks = db.all('SELECT * FROM webhooks ORDER BY type');
    res.json({ webhooks });
  } catch (error) {
    console.error('Get webhooks error:', error);
    res.status(500).json({ error: 'Failed to fetch webhooks' });
  }
});

// Create or update webhook (admin only)
router.post('/', authenticateToken, requireAdmin, (req, res) => {
  try {
    const { type, webhook_url, enabled = true } = req.body;
    
    if (!type || !webhook_url) {
      return res.status(400).json({ error: 'Type and webhook URL are required' });
    }
    
    // Valid webhook types
    const validTypes = ['plugin', 'mod', 'texturepack', 'reviews'];
    if (!validTypes.includes(type)) {
      return res.status(400).json({ error: 'Invalid webhook type' });
    }
    
    // Check if webhook exists for this type
    const existing = db.get('SELECT id FROM webhooks WHERE type = ?', [type]);
    
    if (existing) {
      // Update existing
      db.run('UPDATE webhooks SET webhook_url = ?, enabled = ? WHERE type = ?', 
        [webhook_url, enabled ? 1 : 0, type]);
    } else {
      // Create new
      db.run('INSERT INTO webhooks (type, webhook_url, enabled) VALUES (?, ?, ?)', 
        [type, webhook_url, enabled ? 1 : 0]);
    }
    
    res.json({ success: true });
  } catch (error) {
    console.error('Webhook save error:', error);
    res.status(500).json({ error: 'Failed to save webhook' });
  }
});

// Delete webhook (admin only)
router.delete('/:id', authenticateToken, requireAdmin, (req, res) => {
  try {
    db.run('DELETE FROM webhooks WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (error) {
    console.error('Webhook delete error:', error);
    res.status(500).json({ error: 'Failed to delete webhook' });
  }
});

// Test webhook (admin only)
router.post('/:id/test', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const webhook = db.get('SELECT * FROM webhooks WHERE id = ?', [req.params.id]);
    if (!webhook) {
      return res.status(404).json({ error: 'Webhook not found' });
    }
    
    const siteUrl = process.env.SITE_URL || 'http://localhost:3000';
    
    const testEmbed = {
      author: {
        name: 'Seazon Studio',
        icon_url: `${siteUrl}/logo.jpg`
      },
      title: 'Webhook Test',
      description: `This is a test message for the ${webhook.type} webhook.`,
      color: 0x00ff00,
      timestamp: new Date().toISOString(),
      footer: {
        text: 'Test Message'
      }
    };
    
    const response = await fetch(webhook.webhook_url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'Seazon Studio',
        avatar_url: `${siteUrl}/logo.jpg`,
        embeds: [testEmbed]
      })
    });
    
    if (!response.ok) {
      const errorText = await response.text();
      return res.status(400).json({ error: `Webhook test failed: ${response.status} ${errorText}` });
    }
    
    res.json({ success: true, message: 'Webhook test sent successfully' });
  } catch (error) {
    console.error('Webhook test error:', error);
    res.status(500).json({ error: 'Failed to test webhook' });
  }
});

module.exports = router;