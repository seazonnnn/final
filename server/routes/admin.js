const express = require('express');
const path = require('path');
const fs = require('fs');
const db = require('../database');
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const { sendDiscordNotification } = require('../utils/discord');
const { uploadImage, uploadFile, getFileInfo, deleteFile, deleteImage } = require('../utils/cloudinary');

const router = express.Router();

// Create slug from name
function createSlug(name) {
  let baseSlug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  
  // Check if slug exists and add number suffix if needed
  let slug = baseSlug;
  let counter = 1;
  
  while (db.get('SELECT id FROM plugins WHERE slug = ?', [slug])) {
    slug = `${baseSlug}-${counter}`;
    counter++;
  }
  
  return slug;
}

// Get Cloudinary status
router.get('/cloudinary-status', authenticateToken, requireAdmin, (req, res) => {
  try {
    const isConfigured = !!(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET);
    res.json({ 
      configured: isConfigured,
      cloudName: process.env.CLOUDINARY_CLOUD_NAME || null
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to check Cloudinary status' });
  }
});

// Get admin stats
router.get('/stats', authenticateToken, requireAdmin, (req, res) => {
  try {
    const totalPlugins = db.get('SELECT COUNT(*) as count FROM plugins').count;
    const totalUsers = db.get('SELECT COUNT(*) as count FROM users').count;
    const downloadsResult = db.get('SELECT SUM(downloads) as total FROM plugins');
    const viewsResult = db.get('SELECT SUM(views) as total FROM plugins');
    const totalDownloads = downloadsResult?.total || 0;
    const totalViews = viewsResult?.total || 0;

    // Get unique IP stats for debugging
    const uniqueViewIPs = db.get('SELECT COUNT(DISTINCT ip_address) as count FROM plugin_views')?.count || 0;
    const uniqueDownloadIPs = db.get('SELECT COUNT(DISTINCT ip_address) as count FROM plugin_downloads')?.count || 0;

    res.json({ 
      stats: { 
        totalPlugins, 
        totalUsers, 
        totalDownloads, 
        totalViews,
        uniqueViewIPs,
        uniqueDownloadIPs
      } 
    });
  } catch (error) {
    console.error('Stats error:', error);
    res.status(500).json({ error: 'Failed to fetch stats' });
  }
});

// Get all plugins (admin)
router.get('/plugins', authenticateToken, requireAdmin, (req, res) => {
  try {
    const plugins = db.all('SELECT * FROM plugins ORDER BY created_at DESC');
    
    // Get download_url from latest version for each plugin
    const pluginsWithDownload = plugins.map(p => {
      const latestVersion = db.get('SELECT download_url FROM plugin_versions WHERE plugin_id = ? ORDER BY created_at DESC LIMIT 1', [p.id]);
      return { 
        ...p, 
        images: p.images ? JSON.parse(p.images) : [],
        download_url: latestVersion?.download_url || ''
      };
    });
    
    res.json({ plugins: pluginsWithDownload });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch plugins' });
  }
});

// Create plugin
router.post('/plugins', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { 
      name, description, short_description, category, type, price, mc_versions, images, logo, download_url, dependencies,
      tags, open_source, drm_free, unobfuscated, plugin_type, game_modes, supported_software, supported_languages, file_size, uploaded_file
    } = req.body;
    
    if (!name || name.trim() === '') {
      return res.status(400).json({ error: 'Plugin name is required' });
    }
    
    const slug = createSlug(name);
    const is_free = !price || price === 0 ? 1 : 0;

    // Use file size from uploaded file if available, otherwise use provided file_size
    const actualFileSize = uploaded_file?.size || file_size || null;

    console.log('Creating plugin with data:', { name, slug, category: category || 'general', type: type || 'plugin', fileSize: actualFileSize });
    
    const result = db.run(
      `INSERT INTO plugins (
        name, slug, description, short_description, category, type, price, is_free, mc_versions, images, logo,
        tags, open_source, drm_free, unobfuscated, plugin_type, game_modes, supported_software, supported_languages, file_size
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        name, slug, description, short_description, category || 'general', type || 'plugin', price || 0, is_free, mc_versions, 
        JSON.stringify(images || []), logo || '', tags || '', open_source ? 1 : 0, drm_free !== false ? 1 : 0, 
        unobfuscated !== false ? 1 : 0, plugin_type || '', game_modes || '', supported_software || '', 
        supported_languages || '', actualFileSize
      ]
    );

    console.log('Insert result - Last insert row ID:', result?.lastInsertRowid);
    
    if (!result || result.lastInsertRowid === null || result.lastInsertRowid === undefined) {
      throw new Error('Failed to insert plugin into database - no row ID returned');
    }

    // Save database to disk
    const { saveDb } = require('../database');
    saveDb();

    console.log('Attempting to retrieve plugin with ID:', result.lastInsertRowid);
    let plugin = db.get('SELECT * FROM plugins WHERE id = ?', [result.lastInsertRowid]);
    
    if (!plugin) {
      // Try to find the plugin by slug as a fallback
      plugin = db.get('SELECT * FROM plugins WHERE slug = ?', [slug]);
      
      if (!plugin) {
        throw new Error('Failed to retrieve created plugin from database');
      }
    }

    // Add dependencies
    if (dependencies && dependencies.length > 0) {
      for (const dep of dependencies) {
        if (dep.name && dep.name.trim()) {
          db.run(
            'INSERT INTO plugin_dependencies (plugin_id, dependency_name, dependency_type, required) VALUES (?, ?, ?, ?)',
            [plugin.id, dep.name.trim(), dep.type || 'plugin', dep.required ? 1 : 0]
          );
        }
      }
    }

    // Create initial version if download_url provided
    if (download_url) {
      console.log('Creating initial version with download_url:', download_url);
      
      // Extract filename and file size from request body if available (from uploaded file)
      let fileName = null;
      let versionFileSize = null;
      if (uploaded_file) {
        fileName = uploaded_file.name;
        versionFileSize = uploaded_file.size;
      }
      
      db.run(
        `INSERT INTO plugin_versions (plugin_id, version, changelog, update_type, download_url, file_name, file_size)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [plugin.id, '1.0.0', 'Initial release', 'major', download_url, fileName, versionFileSize]
      );
      
      // Save database after version creation
      saveDb();
      
      // Verify the version was created
      const createdVersion = db.get('SELECT * FROM plugin_versions WHERE plugin_id = ? ORDER BY created_at DESC LIMIT 1', [plugin.id]);
      console.log('Created version:', createdVersion);
      
      // Send Discord notification
      const { sendDiscordNotification } = require('../utils/discord');
      await sendDiscordNotification(plugin, '1.0.0', 'major', 'Initial release');
    } else {
      console.log('No download_url provided, skipping version creation');
    }

    res.json({ plugin: { ...plugin, images: plugin.images ? JSON.parse(plugin.images) : [] } });
  } catch (error) {
    console.error('Create plugin error:', error);
    
    // Handle specific database errors
    if (error.message.includes('UNIQUE constraint failed: plugins.slug')) {
      res.status(400).json({ error: 'A plugin with this name already exists. Please choose a different name.' });
    } else if (error.message.includes('UNIQUE constraint failed')) {
      res.status(400).json({ error: 'This plugin conflicts with an existing entry. Please check your input.' });
    } else {
      res.status(500).json({ error: 'Failed to create plugin: ' + error.message });
    }
  }
});

// Update plugin
router.put('/plugins/:id', authenticateToken, requireAdmin, (req, res) => {
  try {
    const { name, description, short_description, category, type, price, mc_versions, images, logo, download_url, dependencies } = req.body;
    const is_free = !price || price === 0 ? 1 : 0;

    db.run(
      `UPDATE plugins SET name = ?, description = ?, short_description = ?, category = ?, type = ?,
       price = ?, is_free = ?, mc_versions = ?, images = ?, logo = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [name, description, short_description, category, type || 'plugin', price || 0, is_free, mc_versions, JSON.stringify(images || []), logo || '', req.params.id]
    );

    // Update dependencies
    db.run('DELETE FROM plugin_dependencies WHERE plugin_id = ?', [req.params.id]);
    if (dependencies && dependencies.length > 0) {
      for (const dep of dependencies) {
        if (dep.name && dep.name.trim()) {
          db.run(
            'INSERT INTO plugin_dependencies (plugin_id, dependency_name, dependency_type, required) VALUES (?, ?, ?, ?)',
            [req.params.id, dep.name.trim(), dep.type || 'plugin', dep.required ? 1 : 0]
          );
        }
      }
    }

    // Update or create latest version's download_url
    if (download_url) {
      const latestVersion = db.get('SELECT * FROM plugin_versions WHERE plugin_id = ? ORDER BY created_at DESC LIMIT 1', [req.params.id]);
      if (latestVersion) {
        db.run('UPDATE plugin_versions SET download_url = ? WHERE id = ?', [download_url, latestVersion.id]);
      } else {
        // Create initial version if none exists
        const plugin = db.get('SELECT current_version FROM plugins WHERE id = ?', [req.params.id]);
        db.run(
          `INSERT INTO plugin_versions (plugin_id, version, changelog, update_type, download_url)
           VALUES (?, ?, ?, ?, ?)`,
          [req.params.id, plugin?.current_version || '1.0.0', 'Initial release', 'major', download_url]
        );
      }
    }

    const plugin = db.get('SELECT * FROM plugins WHERE id = ?', [req.params.id]);
    
    // Get latest version's download_url
    const latestVersion = db.get('SELECT download_url FROM plugin_versions WHERE plugin_id = ? ORDER BY created_at DESC LIMIT 1', [req.params.id]);
    
    res.json({ 
      plugin: { 
        ...plugin, 
        images: plugin.images ? JSON.parse(plugin.images) : [],
        download_url: latestVersion?.download_url || ''
      } 
    });
  } catch (error) {
    console.error('Update plugin error:', error);
    res.status(500).json({ error: 'Failed to update plugin' });
  }
});

// Delete plugin
router.delete('/plugins/:id', authenticateToken, requireAdmin, (req, res) => {
  try {
    db.run('DELETE FROM plugin_versions WHERE plugin_id = ?', [req.params.id]);
    db.run('DELETE FROM downloads WHERE plugin_id = ?', [req.params.id]);
    db.run('DELETE FROM plugins WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete plugin' });
  }
});

// Add plugin version with download link
router.post('/plugins/:id/versions', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { version, changelog, update_type, download_url, file_name, file_size } = req.body;
    const plugin = db.get('SELECT * FROM plugins WHERE id = ?', [req.params.id]);
    
    if (!plugin) {
      return res.status(404).json({ error: 'Plugin not found' });
    }

    const result = db.run(
      `INSERT INTO plugin_versions (plugin_id, version, changelog, update_type, download_url, file_name, file_size)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [plugin.id, version, changelog, update_type || 'patch', download_url, file_name || null, file_size || null]
    );

    // Update plugin current version and file size
    db.run('UPDATE plugins SET current_version = ?, updated_at = CURRENT_TIMESTAMP, file_size = ? WHERE id = ?', 
      [version, file_size || plugin.file_size, plugin.id]);

    // Send Discord notification
    await sendDiscordNotification(plugin, version, update_type, changelog);

    const versionData = db.get('SELECT * FROM plugin_versions WHERE id = ?', [result.lastInsertRowid]);
    res.json({ version: versionData });
  } catch (error) {
    console.error('Add version error:', error);
    res.status(500).json({ error: 'Failed to add version' });
  }
});

// Upload image to Cloudinary
router.post('/upload/image', authenticateToken, requireAdmin, (req, res) => {
  // Use multer middleware
  uploadImage.single('image')(req, res, (err) => {
    if (err) {
      console.error('Image upload error:', err.message);
      return res.status(400).json({ 
        error: 'Image upload error', 
        details: err.message
      });
    }
    
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No image uploaded' });
      }
      
      const fileInfo = getFileInfo(req.file);
      
      res.json({ 
        url: fileInfo.url,
        publicId: fileInfo.publicId,
        size: fileInfo.size
      });
    } catch (error) {
      console.error('Image processing error:', error);
      res.status(500).json({ 
        error: 'Failed to process uploaded image',
        details: error.message
      });
    }
  });
});

// Upload file to Cloudinary
router.post('/upload/file', authenticateToken, requireAdmin, (req, res) => {
  // Use multer middleware
  uploadFile.single('file')(req, res, (err) => {
    if (err) {
      console.error('File upload error:', err.message);
      return res.status(400).json({ 
        error: 'File upload error', 
        details: err.message
      });
    }
    
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
      }
      
      const fileInfo = getFileInfo(req.file);
      
      res.json({ 
        url: fileInfo.url,
        publicId: fileInfo.publicId,
        filename: req.file.originalname, // Use original filename
        originalName: req.file.originalname,
        size: fileInfo.size,
        format: fileInfo.format
      });
    } catch (error) {
      console.error('File processing error:', error);
      res.status(500).json({ 
        error: 'Failed to process uploaded file',
        details: error.message
      });
    }
  });
});

// Delete file from Cloudinary
router.delete('/upload/file/:publicId', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { publicId } = req.params;
    const decodedPublicId = decodeURIComponent(publicId);
    
    await deleteFile(decodedPublicId);
    res.json({ success: true, message: 'File deleted successfully' });
  } catch (error) {
    console.error('File delete error:', error);
    res.status(500).json({ error: 'Failed to delete file' });
  }
});

// Delete image from Cloudinary
router.delete('/upload/image/:publicId', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { publicId } = req.params;
    const decodedPublicId = decodeURIComponent(publicId);
    
    await deleteImage(decodedPublicId);
    res.json({ success: true, message: 'Image deleted successfully' });
  } catch (error) {
    console.error('Image delete error:', error);
    res.status(500).json({ error: 'Failed to delete image' });
  }
});

// Get webhook URL
router.get('/webhook', authenticateToken, requireAdmin, (req, res) => {
  try {
    const setting = db.get('SELECT value FROM settings WHERE key = ?', ['discord_webhook']);
    res.json({ webhook_url: setting?.value || '' });
  } catch (error) {
    res.json({ webhook_url: '' });
  }
});

// Save webhook URL
router.post('/webhook', authenticateToken, requireAdmin, (req, res) => {
  try {
    const { webhook_url } = req.body;
    const existing = db.get('SELECT id FROM settings WHERE key = ?', ['discord_webhook']);
    if (existing) {
      db.run('UPDATE settings SET value = ? WHERE key = ?', [webhook_url, 'discord_webhook']);
    } else {
      db.run('INSERT INTO settings (key, value) VALUES (?, ?)', ['discord_webhook', webhook_url]);
    }
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to save webhook' });
  }
});

// Test webhook
router.post('/webhook/test', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { sendDiscordNotification } = require('../utils/discord');
    
    // Create a test plugin object
    const testPlugin = {
      name: 'Test Plugin',
      slug: 'test-plugin',
      type: 'plugin',
      short_description: 'This is a test notification from Seazon Studio!',
      category: 'general',
      price: 0,
      is_free: 1,
      mc_versions: '1.20.x',
      downloads: 0,
      images: '[]'
    };
    
    await sendDiscordNotification(testPlugin, '1.0.0', 'major', 'Testing webhook connection');
    
    res.json({ success: true, message: 'Test notification sent! Check your Discord channel.' });
  } catch (error) {
    console.error('Test webhook error:', error);
    res.status(500).json({ error: 'Failed to send test notification: ' + error.message });
  }
});

// Get all users
router.get('/users', authenticateToken, requireAdmin, (req, res) => {
  try {
    const users = db.all('SELECT id, username, email, is_admin, created_at FROM users ORDER BY created_at DESC');
    res.json({ users });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

// Get categories
router.get('/categories', authenticateToken, requireAdmin, (req, res) => {
  try {
    const categories = db.all('SELECT * FROM categories ORDER BY type, sort_order');
    res.json({ categories });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch categories' });
  }
});

// Add category
router.post('/categories', authenticateToken, requireAdmin, (req, res) => {
  try {
    const { name, slug, icon, type } = req.body;
    const maxOrder = db.get('SELECT MAX(sort_order) as max FROM categories WHERE type = ?', [type]);
    const sortOrder = (maxOrder?.max || 0) + 1;
    
    const result = db.run(
      'INSERT INTO categories (name, slug, icon, type, sort_order) VALUES (?, ?, ?, ?, ?)',
      [name, slug || name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), icon || '◈', type || 'plugin', sortOrder]
    );
    
    const category = db.get('SELECT * FROM categories WHERE id = ?', [result.lastInsertRowid]);
    res.json({ category });
  } catch (error) {
    res.status(500).json({ error: 'Failed to add category' });
  }
});

// Update category
router.put('/categories/:id', authenticateToken, requireAdmin, (req, res) => {
  try {
    const { name, slug, icon } = req.body;
    db.run('UPDATE categories SET name = ?, slug = ?, icon = ? WHERE id = ?', [name, slug, icon, req.params.id]);
    const category = db.get('SELECT * FROM categories WHERE id = ?', [req.params.id]);
    res.json({ category });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update category' });
  }
});

// Delete category
router.delete('/categories/:id', authenticateToken, requireAdmin, (req, res) => {
  try {
    db.run('DELETE FROM categories WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete category' });
  }
});

// Webhook management
router.get('/webhooks', authenticateToken, requireAdmin, (req, res) => {
  try {
    const webhooks = db.all('SELECT * FROM webhooks ORDER BY type');
    res.json({ webhooks });
  } catch (error) {
    console.error('Get webhooks error:', error);
    res.status(500).json({ error: 'Failed to fetch webhooks' });
  }
});

router.post('/webhooks', authenticateToken, requireAdmin, (req, res) => {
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

router.delete('/webhooks/:id', authenticateToken, requireAdmin, (req, res) => {
  try {
    db.run('DELETE FROM webhooks WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (error) {
    console.error('Webhook delete error:', error);
    res.status(500).json({ error: 'Failed to delete webhook' });
  }
});

// Test specific webhook
router.post('/webhooks/:id/test', authenticateToken, requireAdmin, async (req, res) => {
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

// Get plugin dependencies
router.get('/plugins/:id/dependencies', authenticateToken, requireAdmin, (req, res) => {
  try {
    const dependencies = db.all('SELECT * FROM plugin_dependencies WHERE plugin_id = ?', [req.params.id]);
    res.json({ dependencies });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch dependencies' });
  }
});

module.exports = router;
