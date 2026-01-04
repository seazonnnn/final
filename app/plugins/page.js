'use client';
import { useEffect, useState } from 'react';
import PluginCard from '../components/PluginCard';

export default function PluginsPage() {
  const [plugins, setPlugins] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [sort, setSort] = useState('downloads');

  useEffect(() => {
    // Fetch categories from API
    fetch('/api/plugins/meta/categories?type=plugin')
      .then(res => res.json())
      .then(data => {
        const cats = [{ slug: 'all', name: 'All Plugins', icon: '◈' }, ...(data.categories || [])];
        setCategories(cats);
      })
      .catch(() => {
        setCategories([
          { slug: 'all', name: 'All Plugins', icon: '◈' },
          { slug: 'general', name: 'General', icon: '⬡' },
          { slug: 'economy', name: 'Economy', icon: '◆' },
          { slug: 'minigames', name: 'Minigames', icon: '▣' },
          { slug: 'admin', name: 'Admin Tools', icon: '⛊' },
          { slug: 'chat', name: 'Chat', icon: '◉' },
          { slug: 'world', name: 'World', icon: '⬢' },
          { slug: 'mechanics', name: 'Mechanics', icon: '⚙' },
          { slug: 'config', name: 'Configs', icon: '⚡' },
          { slug: 'fun', name: 'Fun', icon: '✦' }
        ]);
      });
  }, []);

  useEffect(() => {
    fetchPlugins();
  }, [category, sort]);

  const fetchPlugins = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (category !== 'all') params.append('category', category);
      params.append('sort', sort);
      
      const res = await fetch(`/api/plugins?${params}`);
      const data = await res.json();
      setPlugins(data.plugins || []);
    } catch (error) {
      console.error('Failed to fetch:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredPlugins = plugins.filter(p => 
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.description?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="main-content">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="sidebar-card">
          <div className="sidebar-title">Categories</div>
          {categories.map(cat => (
            <a
              key={cat.slug}
              onClick={() => setCategory(cat.slug)}
              className={`category-link ${category === cat.slug ? 'active' : ''}`}
              style={{ cursor: 'pointer' }}
            >
              <span style={{ 
                marginRight: 10, 
                color: category === cat.slug ? 'var(--accent-cyan)' : 'var(--accent-light)',
                textShadow: category === cat.slug ? '0 0 10px var(--accent-cyan)' : '0 0 8px rgba(59, 130, 246, 0.4)'
              }}>{cat.icon}</span>
              {cat.name}
            </a>
          ))}
        </div>

        <div className="sidebar-card" style={{ padding: 20 }}>
          <h3 style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-gray)', textTransform: 'uppercase', marginBottom: 15 }}>About</h3>
          <p style={{ color: 'var(--text-gray)', fontSize: 13, lineHeight: 1.6 }}>
            Discover high-quality Minecraft plugins for your server.
          </p>
        </div>
      </aside>

      {/* Main */}
      <section className="products-section">
        <div style={{ display: 'flex', gap: 15, marginBottom: 20, flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 200, position: 'relative' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="var(--text-gray)" style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)' }}>
              <path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/>
            </svg>
            <input
              type="text"
              placeholder="Search plugins..."
              className="input"
              style={{ paddingLeft: 44 }}
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          
          <select className="input" style={{ width: 180 }} value={sort} onChange={e => setSort(e.target.value)}>
            <option value="downloads">Most Downloads</option>
            <option value="views">Most Views</option>
            <option value="newest">Newest</option>
          </select>
        </div>

        <p style={{ fontSize: 14, color: 'var(--text-gray)', marginBottom: 20 }}>
          {filteredPlugins.length} plugin{filteredPlugins.length !== 1 ? 's' : ''} found
        </p>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '60px 0' }}>
            <div className="spinner" style={{ margin: '0 auto' }}></div>
          </div>
        ) : filteredPlugins.length > 0 ? (
          <div className="plugins-grid">
            {filteredPlugins.map(plugin => (
              <PluginCard key={plugin.id} plugin={plugin} />
            ))}
          </div>
        ) : (
          <div style={{ textAlign: 'center', padding: '60px 0', background: 'var(--bg-card)', borderRadius: 12, border: '1px solid rgba(255,255,255,0.06)' }}>
            <p style={{ color: 'var(--text-gray)' }}>No plugins found</p>
          </div>
        )}
      </section>
    </div>
  );
}
