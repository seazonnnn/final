'use client';
import Link from 'next/link';

export default function PluginCard({ plugin }) {
  const defaultIcon = `data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect fill="%2314141c" width="80" height="80" rx="12"/><text x="50%" y="55%" fill="%233b82f6" font-size="28" text-anchor="middle">⚡</text></svg>`;
  
  const formatNumber = (num) => {
    if (!num) return '0';
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return num.toString();
  };

  return (
    <Link href={`/plugins/${plugin.slug}`}>
      <div className="plugin-card">
        {plugin.logo ? (
          <img 
            src={plugin.logo}
            alt={plugin.name}
            className="plugin-icon"
          />
        ) : plugin.images?.[0] ? (
          <img 
            src={plugin.images[0]}
            alt={plugin.name}
            className="plugin-icon"
          />
        ) : (
          <div className="plugin-icon-default" style={{ width: 80, height: 80, fontSize: 32 }}>
            ⚡
          </div>
        )}
        
        <div className="plugin-info">
          <div className="plugin-header">
            <h3 className="plugin-name">{plugin.name}</h3>
            <span className={`tag ${plugin.is_free ? 'tag-green' : 'tag-cyan'}`}>
              {plugin.is_free ? 'Free' : `$${plugin.price}`}
            </span>
          </div>
          
          <p className="plugin-desc">
            {plugin.short_description || plugin.description?.substring(0, 120) || 'No description available'}
          </p>
          
          <div className="plugin-meta">
            <span className="tag tag-blue">{plugin.category}</span>
            <span className="tag">v{plugin.current_version}</span>
            
            <div className="plugin-stats">
              <span className="plugin-stat">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z"/>
                </svg>
                {formatNumber(plugin.downloads)}
              </span>
              <span className="plugin-stat">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z"/>
                </svg>
                {formatNumber(plugin.views)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
}
