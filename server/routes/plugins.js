const express = require('express');
const path = require('path');
const https = require('https');
const http = require('http');
const url = require('url');
const db = require('../database');
const { authenticateToken } = require('../middleware/auth');
const { sendReviewNotification } = require('../utils/discord');

const router = express.Router();

// Get all plugins
router.get('/', (req, res) => {
  try {
    const { category, search, sort, type, limit } = req.query;
    let query = `
      SELECT p.*, 
             COALESCE(AVG(r.rating), 0) as avg_rating,
             COUNT(DISTINCT r.id) as review_count,
             COUNT(DISTINCT l.id) as like_count
      FROM plugins p
      LEFT JOIN reviews r ON p.id = r.plugin_id
      LEFT JOIN likes l ON p.id = l.plugin_id
      WHERE 1=1
    `;
    const params = [];

    // Filter by type (plugin, mod, texturepack)
    if (type) {
      query += ' AND p.type = ?';
      params.push(type);
    } else {
      // Default to plugins only if no type specified
      query += ' AND (p.type = "plugin" OR p.type IS NULL)';
    }

    if (category && category !== 'all') {
      query += ' AND p.category = ?';
      params.push(category);
    }

    if (search) {
      query += ' AND (p.name LIKE ? OR p.description LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }

    query += ' GROUP BY p.id';

    if (sort === 'downloads') {
      query += ' ORDER BY p.downloads DESC';
    } else if (sort === 'views') {
      query += ' ORDER BY p.views DESC';
    } else if (sort === 'rating') {
      query += ' ORDER BY avg_rating DESC, review_count DESC';
    } else if (sort === 'likes') {
      query += ' ORDER BY like_count DESC';
    } else {
      query += ' ORDER BY p.created_at DESC';
    }

    if (limit) {
      query += ' LIMIT ?';
      params.push(parseInt(limit));
    }

    const plugins = db.all(query, params);
    
    // Parse images JSON and format ratings
    const parsedPlugins = plugins.map(p => ({
      ...p,
      images: p.images ? JSON.parse(p.images) : [],
      avg_rating: Math.round(p.avg_rating * 10) / 10,
      review_count: p.review_count || 0,
      like_count: p.like_count || 0
    }));

    res.json({ plugins: parsedPlugins });
  } catch (error) {
    console.error('Get plugins error:', error);
    res.status(500).json({ error: 'Failed to fetch plugins' });
  }
});

// Get single plugin
router.get('/:slug', (req, res) => {
  try {
    const plugin = db.get('SELECT * FROM plugins WHERE slug = ?', [req.params.slug]);
    if (!plugin) {
      return res.status(404).json({ error: 'Plugin not found' });
    }

    // Track view (1 per IP)
    const clientIp = req.ip || req.connection.remoteAddress || req.socket.remoteAddress;
    try {
      db.run('INSERT OR IGNORE INTO plugin_views (plugin_id, ip_address) VALUES (?, ?)', [plugin.id, clientIp]);
      // Update view count
      const viewCount = db.get('SELECT COUNT(*) as count FROM plugin_views WHERE plugin_id = ?', [plugin.id]);
      db.run('UPDATE plugins SET views = ? WHERE id = ?', [viewCount.count, plugin.id]);
    } catch (e) {
      console.log('View tracking error:', e.message);
    }

    // Get versions
    const versions = db.all('SELECT * FROM plugin_versions WHERE plugin_id = ? ORDER BY created_at DESC', [plugin.id]);

    // Get latest version for file size if plugin doesn't have it
    let currentFileSize = plugin.file_size;
    if (!currentFileSize && versions.length > 0) {
      const latestVersion = versions[0];
      currentFileSize = latestVersion.file_size;
      // Update plugin with latest version's file size
      if (currentFileSize) {
        db.run('UPDATE plugins SET file_size = ? WHERE id = ?', [currentFileSize, plugin.id]);
      }
    }

    // If still no file size, try to get it from download URL
    if (!currentFileSize && versions.length > 0) {
      const latestVersion = versions[0];
      if (latestVersion.download_url || latestVersion.file_path) {
        // Set a default file size or fetch it (for now, set unknown)
        currentFileSize = 'Unknown';
      }
    }

    // Get reviews with user info
    const reviews = db.all(`
      SELECT r.*, u.username, u.avatar 
      FROM reviews r 
      JOIN users u ON r.user_id = u.id 
      WHERE r.plugin_id = ? 
      ORDER BY r.created_at DESC
    `, [plugin.id]);

    // Get rating stats
    const ratingStats = db.get(`
      SELECT 
        AVG(rating) as avg_rating,
        COUNT(*) as total_reviews,
        SUM(CASE WHEN rating = 5 THEN 1 ELSE 0 END) as five_star,
        SUM(CASE WHEN rating = 4 THEN 1 ELSE 0 END) as four_star,
        SUM(CASE WHEN rating = 3 THEN 1 ELSE 0 END) as three_star,
        SUM(CASE WHEN rating = 2 THEN 1 ELSE 0 END) as two_star,
        SUM(CASE WHEN rating = 1 THEN 1 ELSE 0 END) as one_star
      FROM reviews WHERE plugin_id = ?
    `, [plugin.id]);

    // Get like count
    const likeCount = db.get('SELECT COUNT(*) as count FROM likes WHERE plugin_id = ?', [plugin.id]);

    // Get dependencies
    const dependencies = db.all('SELECT * FROM plugin_dependencies WHERE plugin_id = ?', [plugin.id]);

    res.json({
      plugin: {
        ...plugin,
        file_size: currentFileSize, // Use the updated file size
        images: plugin.images ? JSON.parse(plugin.images) : [],
        versions,
        reviews,
        rating_stats: {
          avg_rating: Math.round((ratingStats?.avg_rating || 0) * 10) / 10,
          total_reviews: ratingStats?.total_reviews || 0,
          five_star: ratingStats?.five_star || 0,
          four_star: ratingStats?.four_star || 0,
          three_star: ratingStats?.three_star || 0,
          two_star: ratingStats?.two_star || 0,
          one_star: ratingStats?.one_star || 0
        },
        like_count: likeCount?.count || 0,
        dependencies: dependencies || []
      }
    });
  } catch (error) {
    console.error('Get plugin error:', error);
    res.status(500).json({ error: 'Failed to fetch plugin' });
  }
});

// Add/Update Review
router.post('/:slug/review', authenticateToken, (req, res) => {
  try {
    const { rating, comment } = req.body;
    
    if (!rating || rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'Rating must be between 1 and 5' });
    }

    const plugin = db.get('SELECT * FROM plugins WHERE slug = ?', [req.params.slug]);
    if (!plugin) {
      return res.status(404).json({ error: 'Plugin not found' });
    }

    // Check if user already reviewed
    const existingReview = db.get('SELECT * FROM reviews WHERE plugin_id = ? AND user_id = ?', [plugin.id, req.user.id]);
    
    if (existingReview) {
      // Update existing review
      db.run('UPDATE reviews SET rating = ?, comment = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', 
        [rating, comment, existingReview.id]);
    } else {
      // Create new review
      db.run('INSERT INTO reviews (plugin_id, user_id, rating, comment) VALUES (?, ?, ?, ?)', 
        [plugin.id, req.user.id, rating, comment]);
      
      // Send webhook notification for new reviews
      const user = db.get('SELECT username, avatar FROM users WHERE id = ?', [req.user.id]);
      sendReviewNotification(plugin, { rating, comment }, user).catch(console.error);
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Review error:', error);
    res.status(500).json({ error: 'Failed to submit review' });
  }
});

// Toggle Like
router.post('/:slug/like', authenticateToken, (req, res) => {
  try {
    const plugin = db.get('SELECT * FROM plugins WHERE slug = ?', [req.params.slug]);
    if (!plugin) {
      return res.status(404).json({ error: 'Plugin not found' });
    }

    const existingLike = db.get('SELECT * FROM likes WHERE plugin_id = ? AND user_id = ?', [plugin.id, req.user.id]);
    
    if (existingLike) {
      // Remove like
      db.run('DELETE FROM likes WHERE id = ?', [existingLike.id]);
      // Update like count
      db.run('UPDATE plugins SET like_count = (SELECT COUNT(*) FROM likes WHERE plugin_id = ?) WHERE id = ?', [plugin.id, plugin.id]);
      res.json({ liked: false });
    } else {
      // Add like
      db.run('INSERT INTO likes (plugin_id, user_id) VALUES (?, ?)', [plugin.id, req.user.id]);
      // Update like count
      db.run('UPDATE plugins SET like_count = (SELECT COUNT(*) FROM likes WHERE plugin_id = ?) WHERE id = ?', [plugin.id, plugin.id]);
      res.json({ liked: true });
    }
  } catch (error) {
    console.error('Like error:', error);
    res.status(500).json({ error: 'Failed to toggle like' });
  }
});

// Check if user liked/reviewed
router.get('/:slug/user-status', authenticateToken, (req, res) => {
  try {
    const plugin = db.get('SELECT * FROM plugins WHERE slug = ?', [req.params.slug]);
    if (!plugin) {
      return res.status(404).json({ error: 'Plugin not found' });
    }

    const liked = db.get('SELECT id FROM likes WHERE plugin_id = ? AND user_id = ?', [plugin.id, req.user.id]);
    const review = db.get('SELECT rating, comment FROM reviews WHERE plugin_id = ? AND user_id = ?', [plugin.id, req.user.id]);

    res.json({
      liked: !!liked,
      review: review || null
    });
  } catch (error) {
    console.error('User status error:', error);
    res.status(500).json({ error: 'Failed to get user status' });
  }
});

// Download plugin (requires auth) - redirects to external link
router.post('/:slug/download', authenticateToken, (req, res) => {
  try {
    const { version_id } = req.body;
    const plugin = db.get('SELECT * FROM plugins WHERE slug = ?', [req.params.slug]);
    
    if (!plugin) {
      return res.status(404).json({ error: 'Plugin not found' });
    }

    let version;
    if (version_id) {
      version = db.get('SELECT * FROM plugin_versions WHERE id = ? AND plugin_id = ?', [version_id, plugin.id]);
    } else {
      version = db.get('SELECT * FROM plugin_versions WHERE plugin_id = ? ORDER BY created_at DESC LIMIT 1', [plugin.id]);
    }

    if (!version || (!version.download_url && !version.file_path)) {
      console.log('No download available - version:', version);
      console.log('Version download_url:', version?.download_url);
      console.log('Version file_path:', version?.file_path);
      return res.status(404).json({ error: 'No download available' });
    }

    // Get client IP
    const clientIp = req.ip || req.connection.remoteAddress || req.socket.remoteAddress;

    // Check if this IP has already downloaded this plugin
    const existingDownload = db.get('SELECT * FROM plugin_downloads WHERE plugin_id = ? AND ip_address = ?', [plugin.id, clientIp]);
    
    if (!existingDownload) {
      // Record download (1 per IP per plugin)
      try {
        db.run('INSERT INTO plugin_downloads (plugin_id, ip_address) VALUES (?, ?)', [plugin.id, clientIp]);
        // Update download count based on unique IPs
        const downloadCount = db.get('SELECT COUNT(*) as count FROM plugin_downloads WHERE plugin_id = ?', [plugin.id]);
        db.run('UPDATE plugins SET downloads = ? WHERE id = ?', [downloadCount.count, plugin.id]);
      } catch (e) {
        console.log('Download tracking error:', e.message);
      }
    }

    // Always record in downloads table for user tracking (but don't count towards total)
    db.run('INSERT INTO downloads (plugin_id, version_id, user_id, ip_address) VALUES (?, ?, ?, ?)', [plugin.id, version.id, req.user.id, clientIp]);
    
    // Update version downloads (still count all downloads for version stats)
    db.run('UPDATE plugin_versions SET downloads = downloads + 1 WHERE id = ?', [version.id]);

    // Always provide direct download through our server
    res.json({
      download_url: `${process.env.SITE_URL || 'http://localhost:3001'}/api/plugins/${req.params.slug}/download-file/${version.id}`,
      version: version.version,
      redirect: false,
      filename: version.file_name || `${plugin.name}-v${version.version}.jar`
    });
  } catch (error) {
    console.error('Download error:', error);
    res.status(500).json({ error: 'Download failed' });
  }
});

// Download file directly (handles both Cloudinary files and external URLs)
router.get('/:slug/download-file/:versionId', async (req, res) => {
  try {
    console.log('Download attempt for slug:', req.params.slug, 'version:', req.params.versionId);
    
    const version = db.get('SELECT * FROM plugin_versions WHERE id = ?', [req.params.versionId]);
    const plugin = db.get('SELECT * FROM plugins WHERE slug = ?', [req.params.slug]);
    
    console.log('Found version:', version);
    console.log('Found plugin:', plugin?.name);
    
    if (!version) {
      console.log('Version not found');
      return res.status(404).json({ error: 'Version not found' });
    }

    const filename = version.file_name || `${plugin.name}-v${version.version}.jar`;
    console.log('Download filename:', filename);
    console.log('Version download_url:', version.download_url);
    console.log('Version file_path:', version.file_path);

    // If it's a Cloudinary file (has file_path or is a Cloudinary URL)
    if (version.file_path || (version.download_url && version.download_url.includes('cloudinary.com'))) {
      const fileUrl = version.download_url || version.file_path;
      
      // Proxy download from Cloudinary
      const parsedUrl = url.parse(fileUrl);
      const protocol = parsedUrl.protocol === 'https:' ? https : http;
      
      const request = protocol.get(fileUrl, (response) => {
        if (response.statusCode === 200) {
          // Set headers for file download
          res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
          res.setHeader('Content-Type', response.headers['content-type'] || 'application/octet-stream');
          res.setHeader('Cache-Control', 'no-cache');
          
          if (response.headers['content-length']) {
            res.setHeader('Content-Length', response.headers['content-length']);
          }
          
          // Pipe the file data through our server
          response.pipe(res);
        } else {
          res.status(404).json({ error: 'File not found' });
        }
      });
      
      request.on('error', (error) => {
        console.error('Download proxy error:', error);
        res.status(500).json({ error: 'Download failed' });
      });
      
    } else if (version.download_url) {
      // For external URLs, proxy the download
      const parsedUrl = url.parse(version.download_url);
      const protocol = parsedUrl.protocol === 'https:' ? https : http;
      
      const request = protocol.get(version.download_url, (response) => {
        // Handle redirects
        if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
          const redirectUrl = response.headers.location;
          const redirectParsed = url.parse(redirectUrl);
          const redirectProtocol = redirectParsed.protocol === 'https:' ? https : http;
          
          const redirectRequest = redirectProtocol.get(redirectUrl, (redirectResponse) => {
            if (redirectResponse.statusCode === 200) {
              res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
              res.setHeader('Content-Type', redirectResponse.headers['content-type'] || 'application/octet-stream');
              res.setHeader('Cache-Control', 'no-cache');
              
              if (redirectResponse.headers['content-length']) {
                res.setHeader('Content-Length', redirectResponse.headers['content-length']);
              }
              
              redirectResponse.pipe(res);
            } else {
              res.status(404).json({ error: 'File not found' });
            }
          });
          
          redirectRequest.on('error', (error) => {
            console.error('Redirect download error:', error);
            res.status(500).json({ error: 'Download failed' });
          });
          
        } else if (response.statusCode === 200) {
          res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
          res.setHeader('Content-Type', response.headers['content-type'] || 'application/octet-stream');
          res.setHeader('Cache-Control', 'no-cache');
          
          if (response.headers['content-length']) {
            res.setHeader('Content-Length', response.headers['content-length']);
          }
          
          response.pipe(res);
        } else {
          res.status(404).json({ error: 'File not found' });
        }
      });
      
      request.on('error', (error) => {
        console.error('Download proxy error:', error);
        res.status(500).json({ error: 'Download failed' });
      });
      
    } else {
      console.log('No download URL available for version');
      res.status(404).json({ error: 'No download available' });
    }
    
  } catch (error) {
    console.error('File download error:', error);
    res.status(500).json({ error: 'Download failed' });
  }
});

// Get categories (from database)
router.get('/meta/categories', (req, res) => {
  try {
    const { type } = req.query;
    let query = 'SELECT * FROM categories';
    const params = [];
    
    if (type) {
      query += ' WHERE type = ?';
      params.push(type);
    }
    query += ' ORDER BY type, sort_order';
    
    const categories = db.all(query, params);
    res.json({ categories });
  } catch (error) {
    // Fallback to default categories if table doesn't exist
    const defaultCategories = [
      { id: 'general', name: 'General', slug: 'general', icon: '⬡', type: 'plugin' },
      { id: 'economy', name: 'Economy', slug: 'economy', icon: '◆', type: 'plugin' },
      { id: 'minigames', name: 'Minigames', slug: 'minigames', icon: '▣', type: 'plugin' },
      { id: 'admin', name: 'Admin Tools', slug: 'admin', icon: '⛊', type: 'plugin' },
      { id: 'chat', name: 'Chat', slug: 'chat', icon: '◉', type: 'plugin' },
      { id: 'world', name: 'World', slug: 'world', icon: '⬢', type: 'plugin' },
      { id: 'mechanics', name: 'Mechanics', slug: 'mechanics', icon: '⚙', type: 'plugin' },
      { id: 'config', name: 'Configs', slug: 'config', icon: '⚡', type: 'plugin' },
      { id: 'fun', name: 'Fun', slug: 'fun', icon: '✦', type: 'plugin' }
    ];
    res.json({ categories: defaultCategories });
  }
});

module.exports = router;
