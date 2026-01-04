'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function ModsPage() {
  const [mods, setMods] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [sort, setSort] = useState('downloads');

  useEffect(() => {
    fetch('/api/plugins/meta/categories?type=mod')
      .then(res => res.json())
      .then(data => {
        const cats = [{ slug: 'all', name: 'All Mods', icon: '◈' }, ...(data.categories || [])];
        setCategories(cats);
      })
      .catch(() => {
        setCategories([
          { slug: 'all', name: 'All Mods', icon: '◈' },
          { slug: 'adventure', name: 'Adventure', icon: '⬡' },
          { slug: 'technology', name: 'Technology', icon: '⚙' },
          { slug: 'magic', name: 'Magic', icon: '✦' },
          { slug: 'utility', name: 'Utility', icon: '◆' },
          { slug: 'worldgen', name: 'World Gen', icon: '⬢' },
          { slug: 'optimization', name: 'Optimization', icon: '⚡' },
          { slug: 'library', name: 'Library', icon: '◉' }
        ]);
      });
  }, []);

  useEffect(() => {
    fetchMods();
  }, [category, sort]);

  const fetchMods = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.append('type', 'mod');
      if (category !== 'all') params.append('category', category);
      params.append('sort', sort);
      
      const res = await fetch(`/api/plugins?${params}`);
      const data = await res.json();
      setMods(data.plugins || []);
    } catch (error) {
      console.error('Failed to fetch:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredMods = mods.filter(m => 
    m.name.toLowerCase().includes(search.toLowerCase()) ||
    m.description?.toLowerCase().includes(search.toLowerCase())
  );

  const formatNumber = (num) => {
    if (!num) return '0';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return num.toString();
  };

  return (
    <div className="main-content">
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
              <span style={{ marginRight: 10, color: category === cat.slug ? 'var(--accent-cyan)' : 'var(--accent-light)', textShadow: category === cat.slug ? '0 0 10px var(--accent-cyan)' : '0 0 8px rgba(59, 130, 246, 0.4)' }}>{cat.icon}</span>
              {cat.name}
            </a>
          ))}
        </div>
      </aside>

      <section className="products-section">
        <div style={{ display: 'flex', gap: 15, marginBottom: 20, flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 200, position: 'relative' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="var(--text-gray)" style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)' }}>
              <path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/>
            </svg>
            <input type="text" placeholder="Search mods..." className="input" style={{ paddingLeft: 44 }} value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <select className="input" style={{ width: 180 }} value={sort} onChange={e => setSort(e.target.value)}>
            <option value="downloads">Most Downloads</option>
            <option value="views">Most Views</option>
            <option value="newest">Newest</option>
          </select>
        </div>

        <p style={{ fontSize: 14, color: 'var(--text-gray)', marginBottom: 20 }}>{filteredMods.length} mod{filteredMods.length !== 1 ? 's' : ''} found</p>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '60px 0' }}><div className="spinner" style={{ margin: '0 auto' }}></div></div>
        ) : filteredMods.length > 0 ? (
          <div className="plugins-grid">
            {filteredMods.map(mod => (
              <Link href={`/mods/${mod.slug}`} key={mod.id}>
                <div className="plugin-card">
                  {mod.logo ? (
                    <img src={mod.logo} alt={mod.name} className="plugin-icon" />
                  ) : mod.images?.[0] ? (
                    <img src={mod.images[0]} alt={mod.name} className="plugin-icon" />
                  ) : (
                    <div className="mod-icon" style={{ width: 80, height: 80, fontSize: 32 }}>
                      ⚙
                    </div>
                  )}
                  <div className="plugin-info">
                    <div className="plugin-header">
                      <h3 className="plugin-name">{mod.name}</h3>
                      <span className={`tag ${mod.is_free ? 'tag-green' : 'tag-cyan'}`}>{mod.is_free ? 'Free' : `${mod.price}`}</span>
                    </div>
                    <p className="plugin-desc">{mod.short_description || 'No description'}</p>
                    <div className="plugin-meta">
                      <span className="tag tag-blue">{mod.category}</span>
                      <span className="tag">v{mod.current_version}</span>
                      <div className="plugin-stats">
                        <span className="plugin-stat">↓ {formatNumber(mod.downloads)}</span>
                        <span className="plugin-stat">◉ {formatNumber(mod.views)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div style={{ textAlign: 'center', padding: '60px 0', background: 'var(--bg-card)', borderRadius: 12, border: '1px solid rgba(255,255,255,0.06)' }}>
            <p style={{ color: 'var(--text-gray)' }}>No mods found</p>
          </div>
        )}
      </section>
    </div>
  );
}
