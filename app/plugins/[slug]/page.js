'use client';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';
import AuthModal from '../../components/AuthModal';

export default function PluginPage() {
  const { slug } = useParams();
  const { user, token } = useAuth();
  const [plugin, setPlugin] = useState(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [showAuth, setShowAuth] = useState(false);
  const [authMode, setAuthMode] = useState('register');
  const [selectedImage, setSelectedImage] = useState(0);
  const [userStatus, setUserStatus] = useState({ liked: false, review: null });
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [reviewForm, setReviewForm] = useState({ rating: 5, comment: '' });
  const [submittingReview, setSubmittingReview] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');

  useEffect(() => {
    fetch(`/api/plugins/${slug}`)
      .then(res => res.json())
      .then(data => {
        setPlugin(data.plugin);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [slug]);

  useEffect(() => {
    if (user && token) {
      fetch(`/api/plugins/${slug}/user-status`, {
        headers: { 'Authorization': `Bearer ${token}` }
      })
        .then(res => res.json())
        .then(data => {
          setUserStatus(data);
          if (data.review) {
            setReviewForm({ rating: data.review.rating, comment: data.review.comment || '' });
          }
        })
        .catch(console.error);
    }
  }, [slug, user, token]);

  const handleDownload = async (versionId = null) => {
    if (!user) {
      setAuthMode('register');
      setShowAuth(true);
      return;
    }

    setDownloading(true);
    
    try {
      const res = await fetch(`/api/plugins/${slug}/download`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ version_id: versionId })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      // Wait for animation then start download
      setTimeout(() => {
        // Always use direct download through our server
        const link = document.createElement('a');
        link.href = data.download_url;
        link.download = data.filename || 'download';
        link.style.display = 'none';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        setDownloading(false);
        toast.success('Download started!');
      }, 2000);
      
      // Refresh plugin data
      const updated = await fetch(`/api/plugins/${slug}`).then(r => r.json());
      setPlugin(updated.plugin);
    } catch (error) {
      setDownloading(false);
      toast.error(error.message || 'Download failed');
    }
  };

  const handleLike = async () => {
    if (!user) {
      setAuthMode('register');
      setShowAuth(true);
      return;
    }

    try {
      const res = await fetch(`/api/plugins/${slug}/like`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setUserStatus(prev => ({ ...prev, liked: data.liked }));
      
      // Refresh plugin data to get updated like count
      const updated = await fetch(`/api/plugins/${slug}`).then(r => r.json());
      setPlugin(updated.plugin);
      
      toast.success(data.liked ? 'Added to favorites!' : 'Removed from favorites');
    } catch (error) {
      toast.error(error.message || 'Failed to update like');
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      setAuthMode('register');
      setShowAuth(true);
      return;
    }

    setSubmittingReview(true);
    try {
      const res = await fetch(`/api/plugins/${slug}/review`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(reviewForm)
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setUserStatus(prev => ({ ...prev, review: reviewForm }));
      setShowReviewForm(false);
      
      // Refresh plugin data to get updated reviews
      const updated = await fetch(`/api/plugins/${slug}`).then(r => r.json());
      setPlugin(updated.plugin);
      
      toast.success('Review submitted successfully!');
    } catch (error) {
      toast.error(error.message || 'Failed to submit review');
    } finally {
      setSubmittingReview(false);
    }
  };

  const formatNumber = (num) => {
    if (!num) return '0';
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return num.toString();
  };

  const renderStars = (rating, interactive = false, onRate = null) => {
    return (
      <div style={{ display: 'flex', gap: 2 }}>
        {[1, 2, 3, 4, 5].map(star => (
          <button
            key={star}
            type={interactive ? 'button' : undefined}
            onClick={interactive ? () => onRate(star) : undefined}
            style={{
              background: 'none',
              border: 'none',
              cursor: interactive ? 'pointer' : 'default',
              fontSize: 16,
              color: star <= rating ? '#fbbf24' : 'rgba(255,255,255,0.2)',
              padding: 0
            }}
          >
            ★
          </button>
        ))}
      </div>
    );
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
        <div className="spinner"></div>
      </div>
    );
  }

  if (!plugin) {
    return (
      <div style={{ textAlign: 'center', padding: '80px 20px' }}>
        <h1 style={{ fontSize: 24, fontWeight: 700, marginBottom: 16 }}>Not found</h1>
        <Link href="/plugins" style={{ color: 'var(--accent-light)' }}>← Back to plugins</Link>
      </div>
    );
  }

  const defaultIcon = `data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect fill="%2314141c" width="80" height="80" rx="12"/><text x="50%" y="55%" fill="%233b82f6" font-size="28" text-anchor="middle">◈</text></svg>`;

  return (
    <div style={{ padding: '30px' }}>
      {/* Download Animation Overlay */}
      {downloading && (
        <div className="download-overlay">
          <div className="download-spinner"></div>
          <div className="download-text">Preparing Download...</div>
          <div className="download-subtext">{plugin.name}</div>
          <div className="download-progress">
            <div className="download-progress-bar"></div>
          </div>
        </div>
      )}

      <div style={{ maxWidth: 1200, margin: '0 auto' }}>
        <Link href="/plugins" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: 'var(--text-gray)', marginBottom: 24, fontSize: 14 }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
            <path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/>
          </svg>
          Back
        </Link>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 24 }}>
          {/* Main */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {/* Header */}
            <div style={{ background: 'var(--bg-card)', borderRadius: 12, padding: 24, border: '1px solid rgba(255,255,255,0.06)' }}>
              <div style={{ display: 'flex', gap: 20 }}>
                {plugin.logo ? (
                  <img 
                    src={plugin.logo}
                    alt={plugin.name}
                    style={{ width: 100, height: 100, borderRadius: 12, objectFit: 'cover', background: 'var(--bg-sidebar)' }}
                  />
                ) : plugin.images?.[0] ? (
                  <img 
                    src={plugin.images[0]}
                    alt={plugin.name}
                    style={{ width: 100, height: 100, borderRadius: 12, objectFit: 'cover', background: 'var(--bg-sidebar)' }}
                  />
                ) : (
                  <div className="plugin-icon-default-small">
                    ⚡
                  </div>
                )}
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 8 }}>
                    <div>
                      <h1 style={{ fontSize: 24, fontWeight: 700, marginBottom: 4 }}>{plugin.name}</h1>
                      <p style={{ color: 'var(--text-gray)', fontSize: 14 }}>
                        v{plugin.current_version} {plugin.type === 'plugin' && '(BETA)'}
                      </p>
                    </div>
                    <button
                      onClick={handleLike}
                      style={{
                        background: userStatus.liked ? 'rgba(239, 68, 68, 0.1)' : 'rgba(255,255,255,0.05)',
                        border: userStatus.liked ? '1px solid rgba(239, 68, 68, 0.3)' : '1px solid rgba(255,255,255,0.1)',
                        borderRadius: 8,
                        padding: '8px 12px',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        color: userStatus.liked ? '#ef4444' : 'var(--text-gray)',
                        fontSize: 14,
                        transition: 'all 0.2s'
                      }}
                    >
                      <span style={{ fontSize: 16 }}>{userStatus.liked ? '♥' : '♡'}</span>
                      {plugin.like_count || 0}
                    </button>
                  </div>
                  
                  {/* Rating Display */}
                  {plugin.rating_stats?.total_reviews > 0 && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                      {renderStars(Math.round(plugin.rating_stats.avg_rating))}
                      <span style={{ color: 'var(--text-gray)', fontSize: 14 }}>
                        {plugin.rating_stats.avg_rating} ({plugin.rating_stats.total_reviews} reviews)
                      </span>
                    </div>
                  )}
                  
                  <p style={{ color: 'var(--text-gray)', marginBottom: 12, lineHeight: 1.5 }}>{plugin.short_description}</p>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <span className={`tag ${plugin.is_free ? 'tag-green' : 'tag-cyan'}`}>
                      {plugin.is_free ? 'Free' : `${plugin.price}`}
                    </span>
                    <span className="tag tag-blue">{plugin.category}</span>
                    <span className="tag">v{plugin.current_version}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Tab Navigation */}
            <div style={{ background: 'var(--bg-card)', borderRadius: 12, border: '1px solid rgba(255,255,255,0.06)', overflow: 'hidden' }}>
              <div style={{ display: 'flex', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                {[
                  { id: 'overview', label: 'Overview', icon: '◈' },
                  { id: 'dependencies', label: 'Dependencies', icon: '◆', count: plugin.dependencies?.length },
                  { id: 'updates', label: 'Updates', icon: '▣', count: plugin.versions?.length },
                  { id: 'history', label: 'History', icon: '◉' },
                  { id: 'discord', label: 'Discord', icon: '◎', external: true }
                ].map(tab => (
                  <button
                    key={tab.id}
                    onClick={() => {
                      if (tab.external) {
                        window.open('https://discord.gg/z3feKTKbdT', '_blank');
                      } else {
                        setActiveTab(tab.id);
                      }
                    }}
                    style={{
                      background: activeTab === tab.id ? 'rgba(59, 130, 246, 0.1)' : 'none',
                      border: 'none',
                      borderBottom: activeTab === tab.id ? '2px solid var(--accent-blue)' : '2px solid transparent',
                      padding: '16px 20px',
                      color: activeTab === tab.id ? 'var(--accent-light)' : 'var(--text-gray)',
                      cursor: 'pointer',
                      fontSize: 14,
                      fontWeight: 500,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      transition: 'all 0.2s',
                      position: 'relative'
                    }}
                    onMouseEnter={(e) => {
                      if (activeTab !== tab.id) {
                        e.target.style.background = 'rgba(255,255,255,0.02)';
                        e.target.style.color = 'var(--text-white)';
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (activeTab !== tab.id) {
                        e.target.style.background = 'none';
                        e.target.style.color = 'var(--text-gray)';
                      }
                    }}
                  >
                    <span>{tab.icon}</span>
                    {tab.label}
                    {tab.count > 0 && (
                      <span style={{
                        background: 'var(--accent-blue)',
                        color: '#fff',
                        borderRadius: '50%',
                        width: 20,
                        height: 20,
                        fontSize: 11,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 600
                      }}>
                        {tab.count}
                      </span>
                    )}
                    {tab.external && (
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" style={{ opacity: 0.7 }}>
                        <path d="M19 19H5V5h7V3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2v-7h-2v7zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7z"/>
                      </svg>
                    )}
                  </button>
                ))}
              </div>

              {/* Tab Content */}
              <div style={{ padding: 24 }}>
                {activeTab === 'overview' && (
                  <div>
                    {/* Gallery */}
                    {plugin.images?.length > 0 && (
                      <div style={{ marginBottom: 24 }}>
                        <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 16 }}>Preview</h3>
                        <div style={{ 
                          width: '100%', 
                          maxWidth: 400, 
                          aspectRatio: '9/16', 
                          margin: '0 auto 16px',
                          borderRadius: 12,
                          overflow: 'hidden',
                          background: 'var(--bg-sidebar)'
                        }}>
                          <img 
                            src={plugin.images[selectedImage]} 
                            alt={plugin.name}
                            style={{ 
                              width: '100%', 
                              height: '100%', 
                              objectFit: 'cover'
                            }}
                          />
                        </div>
                        {plugin.images.length > 1 && (
                          <div style={{ display: 'flex', gap: 10, overflowX: 'auto', justifyContent: 'center' }}>
                            {plugin.images.map((img, i) => (
                              <img
                                key={i}
                                src={img}
                                alt=""
                                style={{ 
                                  width: 64, 
                                  height: 114, 
                                  objectFit: 'cover', 
                                  borderRadius: 8, 
                                  cursor: 'pointer',
                                  opacity: selectedImage === i ? 1 : 0.5,
                                  border: selectedImage === i ? '2px solid var(--accent-blue)' : '2px solid transparent',
                                  flexShrink: 0
                                }}
                                onClick={() => setSelectedImage(i)}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Description */}
                    <div style={{ marginBottom: 24 }}>
                      <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 16 }}>Description</h3>
                      <div style={{ color: 'var(--text-gray)', whiteSpace: 'pre-wrap', lineHeight: 1.7 }}>
                        {plugin.description || 'No description available.'}
                      </div>
                    </div>

                    {/* Reviews Section */}
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
                        <h3 style={{ fontSize: 16, fontWeight: 600 }}>
                          Reviews ({plugin.rating_stats?.total_reviews || 0})
                        </h3>
                        {user && !userStatus.review && (
                          <button
                            onClick={() => setShowReviewForm(!showReviewForm)}
                            className="btn btn-secondary btn-small"
                          >
                            Write Review
                          </button>
                        )}
                      </div>

                      {/* Review Form */}
                      {showReviewForm && (
                        <form onSubmit={handleReviewSubmit} style={{ marginBottom: 24, padding: 20, background: 'rgba(255,255,255,0.02)', borderRadius: 12, border: '1px solid rgba(255,255,255,0.06)' }}>
                          <div style={{ marginBottom: 16 }}>
                            <label style={{ display: 'block', marginBottom: 8, fontSize: 14, fontWeight: 500 }}>Rating</label>
                            {renderStars(reviewForm.rating, true, (rating) => setReviewForm(prev => ({ ...prev, rating })))}
                          </div>
                          <div style={{ marginBottom: 16 }}>
                            <label style={{ display: 'block', marginBottom: 8, fontSize: 14, fontWeight: 500 }}>Comment (optional)</label>
                            <textarea
                              value={reviewForm.comment}
                              onChange={(e) => setReviewForm(prev => ({ ...prev, comment: e.target.value }))}
                              placeholder="Share your experience with this plugin..."
                              className="input"
                              style={{ minHeight: 80, resize: 'vertical' }}
                            />
                          </div>
                          <div style={{ display: 'flex', gap: 12 }}>
                            <button type="submit" className="btn btn-primary btn-small" disabled={submittingReview}>
                              {submittingReview ? 'Submitting...' : 'Submit Review'}
                            </button>
                            <button type="button" onClick={() => setShowReviewForm(false)} className="btn btn-secondary btn-small">
                              Cancel
                            </button>
                          </div>
                        </form>
                      )}

                      {/* User's existing review */}
                      {userStatus.review && (
                        <div style={{ marginBottom: 20, padding: 16, background: 'rgba(59, 130, 246, 0.1)', borderRadius: 12, border: '1px solid rgba(59, 130, 246, 0.2)' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                            <span style={{ fontWeight: 600 }}>Your Review</span>
                            {renderStars(userStatus.review.rating)}
                          </div>
                          {userStatus.review.comment && (
                            <p style={{ color: 'var(--text-gray)', fontSize: 14 }}>{userStatus.review.comment}</p>
                          )}
                          <button
                            onClick={() => {
                              setShowReviewForm(true);
                              setReviewForm({ rating: userStatus.review.rating, comment: userStatus.review.comment || '' });
                            }}
                            style={{ background: 'none', border: 'none', color: 'var(--accent-light)', fontSize: 12, cursor: 'pointer', marginTop: 8 }}
                          >
                            Edit Review
                          </button>
                        </div>
                      )}

                      {/* Reviews List */}
                      {plugin.reviews?.length > 0 ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                          {plugin.reviews.map(review => (
                            <div key={review.id} style={{ padding: 16, background: 'rgba(255,255,255,0.02)', borderRadius: 12, border: '1px solid rgba(255,255,255,0.06)' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
                                <img
                                  src={review.avatar || '/logo.jpg'}
                                  alt={review.username}
                                  style={{ width: 32, height: 32, borderRadius: '50%', objectFit: 'cover' }}
                                />
                                <div style={{ flex: 1 }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                    <span style={{ fontWeight: 600, fontSize: 14 }}>{review.username}</span>
                                    {renderStars(review.rating)}
                                  </div>
                                  <span style={{ color: 'var(--text-gray)', fontSize: 12 }}>
                                    {new Date(review.created_at).toLocaleDateString()}
                                  </span>
                                </div>
                              </div>
                              {review.comment && (
                                <p style={{ color: 'var(--text-gray)', fontSize: 14, lineHeight: 1.5 }}>{review.comment}</p>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p style={{ color: 'var(--text-gray)', textAlign: 'center', padding: 20 }}>
                          No reviews yet. Be the first to review this plugin!
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {activeTab === 'dependencies' && (
                  <div>
                    <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 16 }}>Dependencies</h3>
                    {plugin.dependencies?.length > 0 ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        {plugin.dependencies.map((dep, i) => (
                          <div key={i} style={{ 
                            display: 'flex', 
                            alignItems: 'center', 
                            gap: 12,
                            padding: 16,
                            background: 'rgba(255,255,255,0.02)',
                            borderRadius: 12,
                            border: '1px solid rgba(255,255,255,0.06)'
                          }}>
                            <div style={{ 
                              width: 40, 
                              height: 40, 
                              borderRadius: 8, 
                              background: dep.required ? 'rgba(239, 68, 68, 0.1)' : 'rgba(59, 130, 246, 0.1)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: 18
                            }}>
                              {dep.type === 'plugin' ? '◈' : dep.type === 'mod' ? '⚙' : '◉'}
                            </div>
                            <div style={{ flex: 1 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                                <span style={{ fontWeight: 600 }}>{dep.dependency_name}</span>
                                <span className={`tag ${dep.required ? 'tag-danger' : 'tag-blue'}`} style={{ fontSize: 11 }}>
                                  {dep.required ? 'Required' : 'Optional'}
                                </span>
                              </div>
                              <span style={{ color: 'var(--text-gray)', fontSize: 12, textTransform: 'capitalize' }}>
                                {dep.dependency_type}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-gray)' }}>
                        <div style={{ fontSize: 48, marginBottom: 16 }}>◆</div>
                        <h4 style={{ fontSize: 16, fontWeight: 600, marginBottom: 8 }}>No Dependencies</h4>
                        <p style={{ fontSize: 14 }}>This plugin works standalone without any dependencies.</p>
                      </div>
                    )}
                  </div>
                )}

                {activeTab === 'updates' && (
                  <div>
                    <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 16 }}>Version History</h3>
                    {plugin.versions?.length > 0 ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                        {plugin.versions.map(version => (
                          <div key={version.id} style={{ 
                            padding: 20, 
                            background: 'rgba(255,255,255,0.02)', 
                            borderRadius: 12, 
                            border: '1px solid rgba(255,255,255,0.06)' 
                          }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                                <span style={{ fontSize: 18, fontWeight: 700 }}>v{version.version}</span>
                                <span className={`tag ${
                                  version.update_type === 'major' ? 'tag-green' : 
                                  version.update_type === 'minor' ? 'tag-cyan' : 
                                  version.update_type === 'hotfix' ? 'tag-danger' : 'tag-blue'
                                }`} style={{ fontSize: 11 }}>
                                  {version.update_type}
                                </span>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 12, color: 'var(--text-gray)' }}>
                                <span>{new Date(version.created_at).toLocaleDateString()}</span>
                                <span>{version.downloads} downloads</span>
                              </div>
                            </div>
                            {version.changelog && (
                              <p style={{ color: 'var(--text-gray)', lineHeight: 1.6, marginBottom: 12 }}>
                                {version.changelog}
                              </p>
                            )}
                            <button 
                              onClick={() => handleDownload(version.id)} 
                              className="btn btn-secondary btn-small"
                              disabled={downloading}
                            >
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z"/>
                              </svg>
                              Download v{version.version}
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-gray)' }}>
                        <div style={{ fontSize: 48, marginBottom: 16 }}>▣</div>
                        <h4 style={{ fontSize: 16, fontWeight: 600, marginBottom: 8 }}>No Version History</h4>
                        <p style={{ fontSize: 14 }}>No previous versions available for download.</p>
                      </div>
                    )}
                  </div>
                )}

                {activeTab === 'history' && (
                  <div>
                    <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 16 }}>Plugin History</h3>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                      <div style={{ 
                        padding: 16, 
                        background: 'rgba(255,255,255,0.02)', 
                        borderRadius: 12, 
                        border: '1px solid rgba(255,255,255,0.06)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 12
                      }}>
                        <div style={{ 
                          width: 32, 
                          height: 32, 
                          borderRadius: '50%', 
                          background: 'rgba(34, 197, 94, 0.1)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: 'var(--success)'
                        }}>
                          ◉
                        </div>
                        <div>
                          <div style={{ fontWeight: 600, marginBottom: 2 }}>Plugin Published</div>
                          <div style={{ color: 'var(--text-gray)', fontSize: 12 }}>
                            {new Date(plugin.created_at).toLocaleDateString()} - Initial release
                          </div>
                        </div>
                      </div>
                      
                      {plugin.versions?.slice(0, 5).map(version => (
                        <div key={version.id} style={{ 
                          padding: 16, 
                          background: 'rgba(255,255,255,0.02)', 
                          borderRadius: 12, 
                          border: '1px solid rgba(255,255,255,0.06)',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 12
                        }}>
                          <div style={{ 
                            width: 32, 
                            height: 32, 
                            borderRadius: '50%', 
                            background: 'rgba(59, 130, 246, 0.1)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: 'var(--accent-blue)'
                          }}>
                            ▣
                          </div>
                          <div>
                            <div style={{ fontWeight: 600, marginBottom: 2 }}>
                              Version {version.version} Released
                            </div>
                            <div style={{ color: 'var(--text-gray)', fontSize: 12 }}>
                              {new Date(version.created_at).toLocaleDateString()} - {version.changelog || 'No changelog provided'}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {/* Download/Purchase Section */}
            <div style={{ background: 'var(--bg-card)', borderRadius: 12, padding: 24, border: '1px solid rgba(255,255,255,0.06)', position: 'sticky', top: 100 }}>
              {plugin.is_free || plugin.price === 0 ? (
                <button 
                  onClick={() => handleDownload()}
                  disabled={downloading || !plugin.versions?.length}
                  className="btn btn-primary"
                  style={{ width: '100%', marginBottom: 24, padding: '14px 20px' }}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z"/></svg>
                  {plugin.versions?.length ? 'Download Latest' : 'No Downloads'}
                </button>
              ) : (
                <>
                  <div style={{ textAlign: 'center', marginBottom: 16 }}>
                    <div style={{ fontSize: 28, fontWeight: 700, color: 'var(--accent-cyan)' }}>${plugin.price}</div>
                    <div style={{ fontSize: 13, color: 'var(--text-gray)' }}>Premium Plugin</div>
                  </div>
                  <a 
                    href="https://discord.gg/z3feKTKbdT" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="btn btn-discord"
                    style={{ width: '100%', marginBottom: 12, padding: '14px 20px', textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128c.126-.094.252-.192.373-.292a.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03z"/>
                    </svg>
                    Buy on Discord
                  </a>
                  <p style={{ fontSize: 12, color: 'var(--text-gray)', textAlign: 'center' }}>
                    Join Discord and create a ticket to purchase
                  </p>
                </>
              )}
            </div>

            {/* Statistics Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }}>
              <div style={{ background: 'var(--bg-card)', borderRadius: 12, padding: 16, border: '1px solid rgba(255,255,255,0.06)', textAlign: 'center' }}>
                <div style={{ fontSize: 20, fontWeight: 700, marginBottom: 4 }}>{formatNumber(plugin.views)}</div>
                <div style={{ fontSize: 12, color: 'var(--text-gray)' }}>Views</div>
              </div>
              <div style={{ background: 'var(--bg-card)', borderRadius: 12, padding: 16, border: '1px solid rgba(255,255,255,0.06)', textAlign: 'center' }}>
                <div style={{ fontSize: 20, fontWeight: 700, marginBottom: 4 }}>{formatNumber(plugin.downloads)}</div>
                <div style={{ fontSize: 12, color: 'var(--text-gray)' }}>Downloads</div>
              </div>
              <div style={{ background: 'var(--bg-card)', borderRadius: 12, padding: 16, border: '1px solid rgba(255,255,255,0.06)', textAlign: 'center' }}>
                <div style={{ fontSize: 20, fontWeight: 700, marginBottom: 4 }}>{formatNumber(plugin.like_count || 0)}</div>
                <div style={{ fontSize: 12, color: 'var(--text-gray)' }}>Likes</div>
              </div>
              <div style={{ background: 'var(--bg-card)', borderRadius: 12, padding: 16, border: '1px solid rgba(255,255,255,0.06)', textAlign: 'center' }}>
                <div style={{ fontSize: 20, fontWeight: 700, marginBottom: 4 }}>
                  {plugin.rating_stats?.avg_rating ? plugin.rating_stats.avg_rating.toFixed(1) : 'N/A'}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-gray)' }}>Rating</div>
              </div>
            </div>

            {/* Dates */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }}>
              <div style={{ background: 'var(--bg-card)', borderRadius: 12, padding: 16, border: '1px solid rgba(255,255,255,0.06)', textAlign: 'center' }}>
                <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 4 }}>
                  {new Date(plugin.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-gray)' }}>Published</div>
              </div>
              <div style={{ background: 'var(--bg-card)', borderRadius: 12, padding: 16, border: '1px solid rgba(255,255,255,0.06)', textAlign: 'center' }}>
                <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 4 }}>
                  {new Date(plugin.updated_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-gray)' }}>Updated</div>
              </div>
            </div>

            {/* File Size & Rating */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }}>
              <div style={{ background: 'var(--bg-card)', borderRadius: 12, padding: 16, border: '1px solid rgba(255,255,255,0.06)', textAlign: 'center' }}>
                <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 4 }}>
                  {plugin.rating_stats?.total_reviews > 0 ? `${plugin.rating_stats.avg_rating.toFixed(1)} ★` : 'Not yet rated'}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-gray)' }}>User Rating</div>
              </div>
              <div style={{ background: 'var(--bg-card)', borderRadius: 12, padding: 16, border: '1px solid rgba(255,255,255,0.06)', textAlign: 'center' }}>
                <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 4 }}>
                  {plugin.file_size ? 
                    plugin.file_size > 1024 * 1024 ? 
                      `${(plugin.file_size / (1024 * 1024)).toFixed(1)} MB` :
                      `${(plugin.file_size / 1024).toFixed(1)} KB`
                    : 'Unknown'}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-gray)' }}>File size</div>
              </div>
            </div>

            {/* Tags */}
            {(plugin.tags && plugin.tags.length > 0) || (!plugin.tags && plugin.category) ? (
              <div style={{ background: 'var(--bg-card)', borderRadius: 12, padding: 16, border: '1px solid rgba(255,255,255,0.06)' }}>
                <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12 }}>Tags</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {plugin.tags ? plugin.tags.split(',').map((tag, i) => (
                    <span key={i} style={{
                      background: 'rgba(255,255,255,0.05)',
                      border: '1px solid rgba(255,255,255,0.1)',
                      borderRadius: 6,
                      padding: '4px 8px',
                      fontSize: 11,
                      color: 'var(--text-gray)'
                    }}>
                      {tag.trim()}
                    </span>
                  )) : (
                    // Default tags based on category if no tags are set
                    <span style={{
                      background: 'rgba(255,255,255,0.05)',
                      border: '1px solid rgba(255,255,255,0.1)',
                      borderRadius: 6,
                      padding: '4px 8px',
                      fontSize: 11,
                      color: 'var(--text-gray)'
                    }}>
                      {plugin.category}
                    </span>
                  )}
                </div>
              </div>
            ) : null}

            {/* Technical Information */}
            <div style={{ background: 'var(--bg-card)', borderRadius: 12, padding: 16, border: '1px solid rgba(255,255,255,0.06)' }}>
              <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12 }}>Technical Information</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ color: 'var(--text-gray)' }}>Open source:</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <span style={{ fontWeight: 500 }}>{plugin.open_source ? 'Yes' : 'No'}</span>
                    <span style={{ fontSize: 10, opacity: 0.7 }}>ⓘ</span>
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ color: 'var(--text-gray)' }}>DRM-free:</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <span style={{ fontWeight: 500 }}>{plugin.drm_free !== 0 ? 'Yes' : 'No'}</span>
                    <span style={{ fontSize: 10, opacity: 0.7 }}>ⓘ</span>
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ color: 'var(--text-gray)' }}>Unobfuscated:</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <span style={{ fontWeight: 500 }}>{plugin.unobfuscated !== 0 ? 'Yes' : 'No'}</span>
                    <span style={{ fontSize: 10, opacity: 0.7 }}>ⓘ</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Plugin Details */}
            <div style={{ background: 'var(--bg-card)', borderRadius: 12, padding: 16, border: '1px solid rgba(255,255,255,0.06)' }}>
              <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12 }}>Plugin Details</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: 13 }}>
                {plugin.plugin_type && (
                  <div>
                    <div style={{ color: 'var(--text-gray)', marginBottom: 4 }}>Type:</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                      {plugin.plugin_type.split(',').map((type, i) => (
                        <span key={i} className="tag tag-blue" style={{ fontSize: 11 }}>
                          {type.trim()}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                
                {plugin.game_modes && (
                  <div>
                    <div style={{ color: 'var(--text-gray)', marginBottom: 4 }}>Game mode:</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                      {plugin.game_modes.split(',').map((mode, i) => (
                        <span key={i} className="tag" style={{ fontSize: 11 }}>
                          {mode.trim()}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {plugin.supported_software && (
                  <div>
                    <div style={{ color: 'var(--text-gray)', marginBottom: 4 }}>Supported software:</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                      {plugin.supported_software.split(',').map((software, i) => (
                        <span key={i} className="tag tag-cyan" style={{ fontSize: 11 }}>
                          {software.trim()}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {plugin.mc_versions && (
                  <div>
                    <div style={{ color: 'var(--text-gray)', marginBottom: 4 }}>Supported versions:</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                      {plugin.mc_versions.split(',').map((version, i) => (
                        <span key={i} className="tag tag-green" style={{ fontSize: 11 }}>
                          {version.trim()}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {plugin.supported_languages && (
                  <div>
                    <div style={{ color: 'var(--text-gray)', marginBottom: 4 }}>Supported languages:</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                      {plugin.supported_languages.split(',').map((lang, i) => (
                        <span key={i} className="tag" style={{ fontSize: 11 }}>
                          {lang.trim()}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {showAuth && (
        <AuthModal 
          mode={authMode} 
          onClose={() => setShowAuth(false)} 
          onSwitch={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}
          message="Sign up to download this plugin"
        />
      )}
    </div>
  );
}