const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const db = require('../database');
const { generateToken, authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Register
router.post('/register', async (req, res) => {
  try {
    const { username, email, password } = req.body;

    if (!username || !email || !password) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    const existingUser = db.get('SELECT id FROM users WHERE username = ? OR email = ?', [username, email]);
    if (existingUser) {
      return res.status(400).json({ error: 'Username or email already exists' });
    }

    const hashedPassword = bcrypt.hashSync(password, 10);
    const result = db.run('INSERT INTO users (username, email, password) VALUES (?, ?, ?)', [username, email, hashedPassword]);

    const user = { id: result.lastInsertRowid, username, is_admin: 0 };
    const token = generateToken(user);

    res.json({ user: { id: user.id, username, email, is_admin: 0 }, token });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ error: 'Registration failed' });
  }
});

// Login
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    const user = db.get('SELECT * FROM users WHERE username = ? OR email = ?', [username, username]);
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const validPassword = bcrypt.compareSync(password, user.password);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = generateToken(user);
    res.json({
      user: { id: user.id, username: user.username, email: user.email, is_admin: user.is_admin },
      token
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

// Google Sign In - verify token and create/login user
router.post('/google', async (req, res) => {
  try {
    const { credential } = req.body;
    
    if (!credential) {
      return res.status(400).json({ error: 'No credential provided' });
    }

    // Decode the JWT token from Google (base64)
    const parts = credential.split('.');
    if (parts.length !== 3) {
      return res.status(400).json({ error: 'Invalid token format' });
    }

    // Decode payload
    const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString());
    
    const { email, name, sub: googleId, picture } = payload;
    
    if (!email) {
      return res.status(400).json({ error: 'Email not provided by Google' });
    }

    // Check if user exists
    let user = db.get('SELECT * FROM users WHERE email = ? OR google_id = ?', [email, googleId]);
    
    if (user) {
      // Update google_id if not set
      if (!user.google_id) {
        db.run('UPDATE users SET google_id = ?, avatar = ? WHERE id = ?', [googleId, picture, user.id]);
      }
    } else {
      // Create new user
      const username = name?.replace(/\s+/g, '_').toLowerCase() || email.split('@')[0];
      let finalUsername = username;
      let counter = 1;
      
      // Ensure unique username
      while (db.get('SELECT id FROM users WHERE username = ?', [finalUsername])) {
        finalUsername = `${username}${counter}`;
        counter++;
      }

      const result = db.run(
        'INSERT INTO users (username, email, password, google_id, avatar) VALUES (?, ?, ?, ?, ?)',
        [finalUsername, email, '', googleId, picture]
      );
      
      user = { id: result.lastInsertRowid, username: finalUsername, email, is_admin: 0, avatar: picture };
    }

    const token = generateToken(user);
    res.json({
      user: { id: user.id, username: user.username, email: user.email, is_admin: user.is_admin, avatar: user.avatar },
      token
    });
  } catch (error) {
    console.error('Google auth error:', error);
    res.status(500).json({ error: 'Google authentication failed' });
  }
});

// Forgot Password - Request reset
router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ error: 'Email is required' });
    }

    const user = db.get('SELECT * FROM users WHERE email = ?', [email]);
    
    // Always return success to prevent email enumeration
    if (!user) {
      return res.json({ success: true, message: 'If an account exists, a reset link has been sent' });
    }

    // Generate reset token
    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetExpires = Date.now() + 3600000; // 1 hour

    // Store reset token
    db.run('UPDATE users SET reset_token = ?, reset_expires = ? WHERE id = ?', 
      [resetToken, resetExpires, user.id]);

    // In production, you'd send an email here
    // For now, we'll return the token in development mode
    const resetUrl = `${process.env.SITE_URL || 'http://localhost:3000'}/reset-password?token=${resetToken}`;
    
    console.log('🔑 Password reset link:', resetUrl);

    res.json({ 
      success: true, 
      message: 'If an account exists, a reset link has been sent',
      // Only include in development - remove in production!
      ...(process.env.NODE_ENV !== 'production' && { resetUrl, token: resetToken })
    });
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({ error: 'Failed to process request' });
  }
});

// Verify reset token
router.get('/verify-reset-token', async (req, res) => {
  try {
    const { token } = req.query;

    if (!token) {
      return res.status(400).json({ error: 'Token is required', valid: false });
    }

    const user = db.get('SELECT * FROM users WHERE reset_token = ? AND reset_expires > ?', 
      [token, Date.now()]);

    if (!user) {
      return res.status(400).json({ error: 'Invalid or expired token', valid: false });
    }

    res.json({ valid: true, email: user.email });
  } catch (error) {
    res.status(500).json({ error: 'Failed to verify token', valid: false });
  }
});

// Reset Password
router.post('/reset-password', async (req, res) => {
  try {
    const { token, password } = req.body;

    if (!token || !password) {
      return res.status(400).json({ error: 'Token and password are required' });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    const user = db.get('SELECT * FROM users WHERE reset_token = ? AND reset_expires > ?', 
      [token, Date.now()]);

    if (!user) {
      return res.status(400).json({ error: 'Invalid or expired reset token' });
    }

    // Update password and clear reset token
    const hashedPassword = bcrypt.hashSync(password, 10);
    db.run('UPDATE users SET password = ?, reset_token = NULL, reset_expires = NULL WHERE id = ?', 
      [hashedPassword, user.id]);

    res.json({ success: true, message: 'Password has been reset successfully' });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ error: 'Failed to reset password' });
  }
});

// Get current user
router.get('/me', authenticateToken, (req, res) => {
  const user = db.get('SELECT id, username, email, is_admin, avatar, display_name, bio, website, location, created_at FROM users WHERE id = ?', [req.user.id]);
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }
  res.json({ user });
});

// Update user profile
router.put('/profile', authenticateToken, (req, res) => {
  try {
    const { display_name, bio, website, location } = req.body;
    
    db.run('UPDATE users SET display_name = ?, bio = ?, website = ?, location = ? WHERE id = ?', 
      [display_name, bio, website, location, req.user.id]);
    
    const updatedUser = db.get('SELECT id, username, email, is_admin, avatar, display_name, bio, website, location, created_at FROM users WHERE id = ?', [req.user.id]);
    res.json({ user: updatedUser });
  } catch (error) {
    console.error('Profile update error:', error);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

// Change username
router.put('/username', authenticateToken, (req, res) => {
  try {
    const { username } = req.body;
    
    if (!username || username.length < 3) {
      return res.status(400).json({ error: 'Username must be at least 3 characters' });
    }
    
    // Check if username is taken
    const existingUser = db.get('SELECT id FROM users WHERE username = ? AND id != ?', [username, req.user.id]);
    if (existingUser) {
      return res.status(400).json({ error: 'Username already taken' });
    }
    
    db.run('UPDATE users SET username = ? WHERE id = ?', [username, req.user.id]);
    
    const updatedUser = db.get('SELECT id, username, email, is_admin, avatar, display_name, bio, website, location, created_at FROM users WHERE id = ?', [req.user.id]);
    res.json({ user: updatedUser });
  } catch (error) {
    console.error('Username update error:', error);
    res.status(500).json({ error: 'Failed to update username' });
  }
});

// Change password
router.put('/password', authenticateToken, (req, res) => {
  try {
    const { current_password, new_password } = req.body;
    
    if (!current_password || !new_password) {
      return res.status(400).json({ error: 'Current and new password are required' });
    }
    
    if (new_password.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters' });
    }
    
    const user = db.get('SELECT password FROM users WHERE id = ?', [req.user.id]);
    
    // Check current password (skip if user has no password - Google users)
    if (user.password && !bcrypt.compareSync(current_password, user.password)) {
      return res.status(400).json({ error: 'Current password is incorrect' });
    }
    
    const hashedPassword = bcrypt.hashSync(new_password, 10);
    db.run('UPDATE users SET password = ? WHERE id = ?', [hashedPassword, req.user.id]);
    
    res.json({ success: true, message: 'Password updated successfully' });
  } catch (error) {
    console.error('Password update error:', error);
    res.status(500).json({ error: 'Failed to update password' });
  }
});

// Get user's downloads
router.get('/downloads', authenticateToken, (req, res) => {
  try {
    const downloads = db.all(`
      SELECT d.*, p.name, p.slug, p.type, pv.version, pv.file_name
      FROM downloads d
      JOIN plugins p ON d.plugin_id = p.id
      LEFT JOIN plugin_versions pv ON d.version_id = pv.id
      WHERE d.user_id = ?
      ORDER BY d.downloaded_at DESC
    `, [req.user.id]);
    
    res.json({ downloads });
  } catch (error) {
    console.error('Downloads fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch downloads' });
  }
});

// Get user's reviews
router.get('/reviews', authenticateToken, (req, res) => {
  try {
    const reviews = db.all(`
      SELECT r.*, p.name, p.slug, p.type
      FROM reviews r
      JOIN plugins p ON r.plugin_id = p.id
      WHERE r.user_id = ?
      ORDER BY r.created_at DESC
    `, [req.user.id]);
    
    res.json({ reviews });
  } catch (error) {
    console.error('Reviews fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch reviews' });
  }
});

// Get user's likes
router.get('/likes', authenticateToken, (req, res) => {
  try {
    const likes = db.all(`
      SELECT l.*, p.name, p.slug, p.type, p.short_description, p.images
      FROM likes l
      JOIN plugins p ON l.plugin_id = p.id
      WHERE l.user_id = ?
      ORDER BY l.created_at DESC
    `, [req.user.id]);
    
    // Parse images
    const parsedLikes = likes.map(like => ({
      ...like,
      images: like.images ? JSON.parse(like.images) : []
    }));
    
    res.json({ likes: parsedLikes });
  } catch (error) {
    console.error('Likes fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch likes' });
  }
});

module.exports = router;
