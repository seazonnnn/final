const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const DB_PATH = path.join(__dirname, 'seazon.db');

let db = null;

async function getDb() {
  if (db) return db;
  
  const SQL = await initSqlJs();
  
  // Load existing database or create new one
  if (fs.existsSync(DB_PATH)) {
    const buffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(buffer);
  } else {
    db = new SQL.Database();
  }
  
  return db;
}

function saveDb() {
  if (db) {
    const data = db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(DB_PATH, buffer);
  }
}

async function initialize() {
  const database = await getDb();
  
  // Users table
  database.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      google_id TEXT,
      avatar TEXT,
      reset_token TEXT,
      reset_expires INTEGER,
      is_admin INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Add new columns if they don't exist (migration)
  try { database.run('ALTER TABLE users ADD COLUMN google_id TEXT'); } catch (e) {}
  try { database.run('ALTER TABLE users ADD COLUMN avatar TEXT'); } catch (e) {}
  try { database.run('ALTER TABLE users ADD COLUMN reset_token TEXT'); } catch (e) {}
  try { database.run('ALTER TABLE users ADD COLUMN reset_expires INTEGER'); } catch (e) {}
  try { database.run('ALTER TABLE users ADD COLUMN display_name TEXT'); } catch (e) {}
  try { database.run('ALTER TABLE users ADD COLUMN bio TEXT'); } catch (e) {}
  try { database.run('ALTER TABLE users ADD COLUMN website TEXT'); } catch (e) {}
  try { database.run('ALTER TABLE users ADD COLUMN location TEXT'); } catch (e) {}
  try { database.run('ALTER TABLE users ADD COLUMN last_login DATETIME'); } catch (e) {}

  // Plugins table (also used for mods and texture packs)
  database.run(`
    CREATE TABLE IF NOT EXISTS plugins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      description TEXT,
      short_description TEXT,
      category TEXT DEFAULT 'general',
      type TEXT DEFAULT 'plugin',
      price REAL DEFAULT 0,
      is_free INTEGER DEFAULT 1,
      current_version TEXT DEFAULT '1.0.0',
      mc_versions TEXT,
      downloads INTEGER DEFAULT 0,
      views INTEGER DEFAULT 0,
      images TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Add type column if it doesn't exist (migration)
  try {
    database.run('ALTER TABLE plugins ADD COLUMN type TEXT DEFAULT "plugin"');
  } catch (e) {}

  // Add logo column if it doesn't exist (migration)
  try {
    database.run('ALTER TABLE plugins ADD COLUMN logo TEXT');
  } catch (e) {}

  // Add new plugin information columns (migration)
  try { database.run('ALTER TABLE plugins ADD COLUMN tags TEXT'); } catch (e) {}
  try { database.run('ALTER TABLE plugins ADD COLUMN open_source INTEGER DEFAULT 0'); } catch (e) {}
  try { database.run('ALTER TABLE plugins ADD COLUMN drm_free INTEGER DEFAULT 1'); } catch (e) {}
  try { database.run('ALTER TABLE plugins ADD COLUMN unobfuscated INTEGER DEFAULT 1'); } catch (e) {}
  try { database.run('ALTER TABLE plugins ADD COLUMN plugin_type TEXT'); } catch (e) {}
  try { database.run('ALTER TABLE plugins ADD COLUMN game_modes TEXT'); } catch (e) {}
  try { database.run('ALTER TABLE plugins ADD COLUMN supported_software TEXT'); } catch (e) {}
  try { database.run('ALTER TABLE plugins ADD COLUMN supported_languages TEXT'); } catch (e) {}
  try { database.run('ALTER TABLE plugins ADD COLUMN file_size INTEGER'); } catch (e) {}
  try { database.run('ALTER TABLE plugins ADD COLUMN like_count INTEGER DEFAULT 0'); } catch (e) {}
  
  // Add Cloudinary public IDs for file management
  try { database.run('ALTER TABLE plugins ADD COLUMN logo_public_id TEXT'); } catch (e) {}
  try { database.run('ALTER TABLE plugins ADD COLUMN images_public_ids TEXT'); } catch (e) {}
  try { database.run('ALTER TABLE plugin_versions ADD COLUMN file_public_id TEXT'); } catch (e) {}

  // Plugin versions table
  database.run(`
    CREATE TABLE IF NOT EXISTS plugin_versions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      plugin_id INTEGER NOT NULL,
      version TEXT NOT NULL,
      changelog TEXT,
      update_type TEXT DEFAULT 'patch',
      download_url TEXT,
      file_path TEXT,
      file_name TEXT,
      downloads INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (plugin_id) REFERENCES plugins(id)
    )
  `);

  // Add download_url column if it doesn't exist (migration)
  try {
    database.run('ALTER TABLE plugin_versions ADD COLUMN download_url TEXT');
  } catch (e) {
    // Column already exists
  }

  // Add file upload support columns
  try { database.run('ALTER TABLE plugin_versions ADD COLUMN has_file INTEGER DEFAULT 0'); } catch (e) {}
  try { database.run('ALTER TABLE plugin_versions ADD COLUMN file_size INTEGER'); } catch (e) {}
  try { database.run('ALTER TABLE plugin_versions ADD COLUMN file_name TEXT'); } catch (e) {}

  // Downloads tracking
  database.run(`
    CREATE TABLE IF NOT EXISTS downloads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      plugin_id INTEGER NOT NULL,
      version_id INTEGER,
      user_id INTEGER NOT NULL,
      ip_address TEXT,
      downloaded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (plugin_id) REFERENCES plugins(id),
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  // Add IP address column if it doesn't exist (migration)
  try { database.run('ALTER TABLE downloads ADD COLUMN ip_address TEXT'); } catch (e) {}

  // Create IP-based download tracking table
  database.run(`
    CREATE TABLE IF NOT EXISTS plugin_downloads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      plugin_id INTEGER NOT NULL,
      ip_address TEXT NOT NULL,
      downloaded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (plugin_id) REFERENCES plugins(id),
      UNIQUE(plugin_id, ip_address)
    )
  `);

  // Settings table
  database.run(`
    CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      key TEXT UNIQUE NOT NULL,
      value TEXT
    )
  `);

  // Categories table
  database.run(`
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL,
      icon TEXT DEFAULT '◈',
      type TEXT DEFAULT 'plugin',
      sort_order INTEGER DEFAULT 0
    )
  `);

  // Reviews table
  database.run(`
    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      plugin_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
      comment TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (plugin_id) REFERENCES plugins(id),
      FOREIGN KEY (user_id) REFERENCES users(id),
      UNIQUE(plugin_id, user_id)
    )
  `);

  // Likes table
  database.run(`
    CREATE TABLE IF NOT EXISTS likes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      plugin_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (plugin_id) REFERENCES plugins(id),
      FOREIGN KEY (user_id) REFERENCES users(id),
      UNIQUE(plugin_id, user_id)
    )
  `);

  // View tracking table (to prevent duplicate views from same IP)
  database.run(`
    CREATE TABLE IF NOT EXISTS plugin_views (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      plugin_id INTEGER NOT NULL,
      ip_address TEXT NOT NULL,
      viewed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (plugin_id) REFERENCES plugins(id),
      UNIQUE(plugin_id, ip_address)
    )
  `);

  // Webhooks table (separate webhooks for each type)
  database.run(`
    CREATE TABLE IF NOT EXISTS webhooks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL,
      webhook_url TEXT NOT NULL,
      enabled INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Plugin dependencies table
  database.run(`
    CREATE TABLE IF NOT EXISTS plugin_dependencies (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      plugin_id INTEGER NOT NULL,
      dependency_name TEXT NOT NULL,
      dependency_type TEXT DEFAULT 'plugin',
      required INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (plugin_id) REFERENCES plugins(id)
    )
  `);

  // Insert default categories if none exist
  const catCheck = database.exec('SELECT id FROM categories LIMIT 1');
  if (catCheck.length === 0 || catCheck[0].values.length === 0) {
    const defaultCategories = [
      // Plugin categories
      { name: 'General', slug: 'general', icon: '⬡', type: 'plugin', sort: 0 },
      { name: 'Economy', slug: 'economy', icon: '◆', type: 'plugin', sort: 1 },
      { name: 'Minigames', slug: 'minigames', icon: '▣', type: 'plugin', sort: 2 },
      { name: 'Admin Tools', slug: 'admin', icon: '⛊', type: 'plugin', sort: 3 },
      { name: 'Chat', slug: 'chat', icon: '◉', type: 'plugin', sort: 4 },
      { name: 'World', slug: 'world', icon: '⬢', type: 'plugin', sort: 5 },
      { name: 'Mechanics', slug: 'mechanics', icon: '⚙', type: 'plugin', sort: 6 },
      { name: 'Configs', slug: 'config', icon: '⚡', type: 'plugin', sort: 7 },
      { name: 'Fun', slug: 'fun', icon: '✦', type: 'plugin', sort: 8 },
      // Mod categories
      { name: 'Adventure', slug: 'adventure', icon: '⬡', type: 'mod', sort: 0 },
      { name: 'Technology', slug: 'technology', icon: '⚙', type: 'mod', sort: 1 },
      { name: 'Magic', slug: 'magic', icon: '✦', type: 'mod', sort: 2 },
      { name: 'Utility', slug: 'utility', icon: '◆', type: 'mod', sort: 3 },
      { name: 'World Gen', slug: 'worldgen', icon: '⬢', type: 'mod', sort: 4 },
      { name: 'Optimization', slug: 'optimization', icon: '⚡', type: 'mod', sort: 5 },
      { name: 'Library', slug: 'library', icon: '◉', type: 'mod', sort: 6 },
      // Texture pack categories
      { name: 'Realistic', slug: 'realistic', icon: '⬡', type: 'texturepack', sort: 0 },
      { name: 'Cartoon', slug: 'cartoon', icon: '✦', type: 'texturepack', sort: 1 },
      { name: 'Medieval', slug: 'medieval', icon: '⛊', type: 'texturepack', sort: 2 },
      { name: 'Modern', slug: 'modern', icon: '◆', type: 'texturepack', sort: 3 },
      { name: 'PvP', slug: 'pvp', icon: '⚔', type: 'texturepack', sort: 4 },
      { name: 'Faithful', slug: 'faithful', icon: '◉', type: 'texturepack', sort: 5 },
      { name: 'Other', slug: 'other', icon: '⬢', type: 'texturepack', sort: 6 }
    ];
    for (const cat of defaultCategories) {
      database.run('INSERT INTO categories (name, slug, icon, type, sort_order) VALUES (?, ?, ?, ?, ?)',
        [cat.name, cat.slug, cat.icon, cat.type, cat.sort]);
    }
    console.log('✅ Default categories created');
  }

  // Create admin user if not exists
  const adminCheck = database.exec('SELECT id FROM users WHERE is_admin = 1');
  if (adminCheck.length === 0 || adminCheck[0].values.length === 0) {
    const hashedPassword = bcrypt.hashSync(process.env.ADMIN_PASSWORD || 'admin123', 10);
    database.run(
      'INSERT INTO users (username, email, password, is_admin) VALUES (?, ?, ?, 1)',
      [process.env.ADMIN_USERNAME || 'admin', 'admin@seazonstudio.com', hashedPassword]
    );
    console.log('✅ Admin user created');
  }

  // Add sample plugin data if no plugins exist
  const pluginCheck = database.exec('SELECT id FROM plugins LIMIT 1');
  if (pluginCheck.length === 0 || pluginCheck[0].values.length === 0) {
    const samplePlugins = [
      {
        name: 'FakePlayer Manager',
        slug: 'fakeplayer-manager',
        description: 'A comprehensive plugin for managing fake players on your server. Create realistic bots that can perform various tasks and interact with the world.',
        short_description: 'Manage fake players and bots on your server',
        category: 'admin',
        type: 'plugin',
        price: 0,
        is_free: 1,
        current_version: '2.1.0',
        mc_versions: '1.20, 1.21',
        downloads: 13,
        views: 3308,
        tags: 'bot,fake player,fake players,ghost,player count,players,spoof players',
        open_source: 0,
        drm_free: 1,
        unobfuscated: 1,
        plugin_type: 'Gameplay,Chat,Social',
        game_modes: 'Survival,Prison,Creative',
        supported_software: 'Bukkit,Spigot,Paper,Folia,Purpur',
        supported_languages: 'English',
        file_size: 183500,
        like_count: 0
      }
    ];

    for (const plugin of samplePlugins) {
      database.run(`
        INSERT INTO plugins (
          name, slug, description, short_description, category, type, price, is_free, current_version, mc_versions,
          downloads, views, tags, open_source, drm_free, unobfuscated, plugin_type, game_modes, 
          supported_software, supported_languages, file_size, like_count, images, logo
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        plugin.name, plugin.slug, plugin.description, plugin.short_description, plugin.category, plugin.type,
        plugin.price, plugin.is_free, plugin.current_version, plugin.mc_versions, plugin.downloads, plugin.views,
        plugin.tags, plugin.open_source, plugin.drm_free, plugin.unobfuscated, plugin.plugin_type, plugin.game_modes,
        plugin.supported_software, plugin.supported_languages, plugin.file_size, plugin.like_count, '[]', ''
      ]);
    }
    console.log('✅ Sample plugin data created');
  }

  saveDb();
  console.log('✅ Database initialized');

  // Migrate existing data to use IP-based counting and update file sizes
  try {
    // Reset view counts based on plugin_views table
    const plugins = database.exec('SELECT id FROM plugins');
    if (plugins.length > 0 && plugins[0].values.length > 0) {
      for (const row of plugins[0].values) {
        const pluginId = row[0];
        const viewCountResult = database.exec('SELECT COUNT(*) as count FROM plugin_views WHERE plugin_id = ?', [pluginId]);
        const viewCount = viewCountResult.length > 0 ? viewCountResult[0].values[0][0] : 0;
        database.run('UPDATE plugins SET views = ? WHERE id = ?', [viewCount, pluginId]);
        
        const downloadCountResult = database.exec('SELECT COUNT(*) as count FROM plugin_downloads WHERE plugin_id = ?', [pluginId]);
        const downloadCount = downloadCountResult.length > 0 ? downloadCountResult[0].values[0][0] : 0;
        database.run('UPDATE plugins SET downloads = ? WHERE id = ?', [downloadCount, pluginId]);
        
        // Update file size from latest version if plugin doesn't have it
        const pluginResult = database.exec('SELECT file_size FROM plugins WHERE id = ?', [pluginId]);
        const currentFileSize = pluginResult.length > 0 ? pluginResult[0].values[0][0] : null;
        if (!currentFileSize) {
          const versionResult = database.exec('SELECT file_size FROM plugin_versions WHERE plugin_id = ? AND file_size IS NOT NULL ORDER BY created_at DESC LIMIT 1', [pluginId]);
          if (versionResult.length > 0 && versionResult[0].values.length > 0) {
            const latestVersionFileSize = versionResult[0].values[0][0];
            if (latestVersionFileSize) {
              database.run('UPDATE plugins SET file_size = ? WHERE id = ?', [latestVersionFileSize, pluginId]);
            }
          }
        }
      }
      console.log('✅ Migrated to IP-based counting and updated file sizes');
    }
  } catch (e) {
    console.log('Migration note:', e.message);
  }
}

// Helper functions for queries
function get(sql, params = []) {
  if (!db) return null;
  const result = db.exec(sql, params);
  if (result.length === 0 || result[0].values.length === 0) return null;
  
  const columns = result[0].columns;
  const values = result[0].values[0];
  const row = {};
  columns.forEach((col, i) => row[col] = values[i]);
  return row;
}

function all(sql, params = []) {
  if (!db) return [];
  const result = db.exec(sql, params);
  if (result.length === 0) return [];
  
  const columns = result[0].columns;
  return result[0].values.map(values => {
    const row = {};
    columns.forEach((col, i) => row[col] = values[i]);
    return row;
  });
}

function run(sql, params = []) {
  if (!db) return { lastInsertRowid: null };
  db.run(sql, params);
  saveDb();
  return { lastInsertRowid: db.exec('SELECT last_insert_rowid()')[0].values[0][0] };
}

module.exports = { initialize, getDb, get, all, run, saveDb };
