'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';

const DISCORD_LINK = 'https://discord.gg/z3feKTKbdT';
const PORTFOLIO_LINK = 'https://seazon.netlify.app/';

export default function Home() {
  const [plugins, setPlugins] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Fetch all resource types for total counts
    Promise.all([
      fetch('/api/plugins?type=plugin&limit=4'),
      fetch('/api/plugins?type=mod&limit=4'), 
      fetch('/api/plugins?type=texturepack&limit=4')
    ])
      .then(responses => Promise.all(responses.map(r => r.json())))
      .then(([pluginData, modData, textureData]) => {
        // Combine all resources for display
        const allResources = [
          ...(pluginData.plugins || []),
          ...(modData.plugins || []),
          ...(textureData.plugins || [])
        ];
        
        // Sort by downloads and take top 12
        const sortedResources = allResources
          .sort((a, b) => (b.downloads || 0) - (a.downloads || 0))
          .slice(0, 12);
        
        setPlugins(sortedResources);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    if (search.trim()) {
      window.location.href = `/plugins?search=${encodeURIComponent(search)}`;
    }
  };

  const totalDownloads = plugins.reduce((a, p) => a + (p.downloads || 0), 0);
  const totalResources = plugins.length; // This will be updated to show actual total from API

  const getTypeIcon = (type) => {
    switch(type) {
      case 'mod': return '◆';
      case 'texturepack': return '◈';
      default: return '⚡';
    }
  };

  const getTypePath = (type) => {
    switch(type) {
      case 'mod': return 'mods';
      case 'texturepack': return 'texturepacks';
      default: return 'plugins';
    }
  };

  return (
    <div className="home-page">
      {/* Animated Background */}
      <div className="bg-grid"></div>
      <div className="bg-gradient-orb bg-orb-1"></div>
      <div className="bg-gradient-orb bg-orb-2"></div>
      <div className="bg-gradient-orb bg-orb-3"></div>

      {/* Hero */}
      <section className="hero-section">
        <div className="hero-content animate-fade-up">
          <div className="hero-badge animate-fade-up delay-1">
            <span className="pulse-dot"></span>
            <span>MINECRAFT MARKETPLACE</span>
          </div>

          <h1 className="hero-title animate-fade-up delay-2">
            <span className="text-gradient">Seazon</span> Studio
          </h1>
          
          <p className="hero-subtitle animate-fade-up delay-3">
            Premium plugins, mods & texture packs for your Minecraft server
          </p>

          <div className="hero-search-wrapper animate-fade-up delay-4">
            <form onSubmit={handleSearch} className="hero-search-form">
              <div className="search-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/>
                </svg>
              </div>
              <input
                type="text"
                placeholder="Search resources..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
              <button type="submit" className="search-btn">Search</button>
            </form>
          </div>
          
          <div className="hero-buttons animate-fade-up delay-5">
            <Link href="/plugins" className="btn-hero btn-hero-primary">
              <span>Browse Resources</span>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z"/>
              </svg>
            </Link>
            <a href={DISCORD_LINK} target="_blank" rel="noopener noreferrer" className="btn-hero btn-hero-discord">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128c.126-.094.252-.192.373-.292a.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03z"/>
              </svg>
              <span>Join Discord</span>
            </a>
          </div>
        </div>

        {/* Floating Stats */}
        <div className="floating-stats animate-fade-up delay-6">
          <div className="stat-card">
            <div className="stat-icon">⚡</div>
            <div className="stat-info">
              <span className="stat-number">{totalResources}</span>
              <span className="stat-label">Resources</span>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon">↓</div>
            <div className="stat-info">
              <span className="stat-number">{totalDownloads.toLocaleString()}</span>
              <span className="stat-label">Downloads</span>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Resources */}
      <section className="resources-section">
        <div className="section-container">
          <div className="section-header animate-fade-up">
            <div>
              <h2 className="section-title">Featured Resources</h2>
              <p className="section-subtitle">Discover our latest plugins, mods and texture packs</p>
            </div>
            <Link href="/plugins" className="view-all-btn">
              View All
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z"/>
              </svg>
            </Link>
          </div>

          {loading ? (
            <div className="loading-container">
              <div className="loader"></div>
            </div>
          ) : plugins.length > 0 ? (
            <div className="resources-grid">
              {plugins.slice(0, 6).map((plugin, index) => (
                <Link
                  href={`/${getTypePath(plugin.type)}/${plugin.slug}`}
                  key={plugin.id}
                  className="resource-card"
                >
                  <div className="resource-card-glow"></div>
                  <div className="resource-image">
                    <img 
                      src={plugin.logo || plugin.images?.[0] || `data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect fill="%2314141c" width="80" height="80"/><text x="50%" y="55%" fill="%233b82f6" font-size="24" text-anchor="middle">${getTypeIcon(plugin.type)}</text></svg>`}
                      alt={plugin.name}
                    />
                    <div className="resource-type-badge">{plugin.type || 'plugin'}</div>
                  </div>
                  <div className="resource-content">
                    <h3 className="resource-name">{plugin.name}</h3>
                    <p className="resource-desc">{plugin.short_description || 'No description'}</p>
                    <div className="resource-footer">
                      <span className={`resource-price ${plugin.is_free ? 'free' : 'premium'}`}>
                        {plugin.is_free ? 'Free' : `$${plugin.price}`}
                      </span>
                      <span className="resource-downloads">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z"/>
                        </svg>
                        {plugin.downloads || 0}
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <div className="empty-icon">▣</div>
              <h3>No resources yet</h3>
              <p>Check back soon for amazing plugins!</p>
            </div>
          )}
        </div>
      </section>

      {/* Categories */}
      <section className="categories-section">
        <div className="section-container">
          <h2 className="section-title animate-fade-up">Browse by Category</h2>
          <div className="categories-grid">
            <Link href="/plugins" className="category-card animate-scale-in" style={{ animationDelay: '0.1s' }}>
              <div className="category-icon category-icon-blue">⚡</div>
              <h3>Plugins</h3>
              <p>Server-side enhancements</p>
            </Link>
            <Link href="/mods" className="category-card animate-scale-in" style={{ animationDelay: '0.2s' }}>
              <div className="category-icon category-icon-purple">◆</div>
              <h3>Mods</h3>
              <p>Game modifications</p>
            </Link>
            <Link href="/texturepacks" className="category-card animate-scale-in" style={{ animationDelay: '0.3s' }}>
              <div className="category-icon category-icon-cyan">◈</div>
              <h3>Texture Packs</h3>
              <p>Visual enhancements</p>
            </Link>
          </div>
        </div>
      </section>

      {/* Premium CTA */}
      <section className="premium-section">
        <div className="section-container">
          <div className="premium-card animate-fade-up">
            <div className="premium-bg"></div>
            <div className="premium-content">
              <div className="premium-badge">◆ Premium</div>
              <h2>Want Premium Resources?</h2>
              <p>Join our Discord server and create a ticket to purchase premium plugins, mods, and texture packs!</p>
              <a href={DISCORD_LINK} target="_blank" rel="noopener noreferrer" className="btn-hero btn-hero-discord">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128c.126-.094.252-.192.373-.292a.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03z"/>
                </svg>
                <span>Join Discord & Create Ticket</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* About */}
      <section className="about-section">
        <div className="section-container">
          <div className="about-card animate-fade-up">
            <div className="about-content">
              <h2>About Seazon Studio</h2>
              <p>This marketplace is made by <a href={PORTFOLIO_LINK} target="_blank" rel="noopener noreferrer">Seazon</a> for helping upcoming Minecraft servers get the resources they need to succeed.</p>
              <a href={PORTFOLIO_LINK} target="_blank" rel="noopener noreferrer" className="portfolio-link">
                Visit Portfolio
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M19 19H5V5h7V3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2v-7h-2v7zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7z"/>
                </svg>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="site-footer">
        <div className="footer-content">
          <div className="footer-brand">
            <img src="/logo.jpg" alt="Seazon Studio" className="footer-logo" />
            <span>Seazon Studio</span>
          </div>
          <div className="footer-links">
            <a href={DISCORD_LINK} target="_blank" rel="noopener noreferrer">Discord</a>
            <a href={PORTFOLIO_LINK} target="_blank" rel="noopener noreferrer">Portfolio</a>
            <Link href="/plugins">Plugins</Link>
            <Link href="/mods">Mods</Link>
          </div>
          <p className="footer-copy">© 2024 Seazon Studio. Not affiliated with Mojang or Microsoft.</p>
        </div>
      </footer>
    </div>
  );
}
