'use client';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';
import AuthModal from '../../components/AuthModal';

export default function TexturePackPage() {
  const { slug } = useParams();
  const { user, token } = useAuth();
  const [pack, setPack] = useState(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');
  const [showAuth, setShowAuth] = useState(false);
  const [authMode, setAuthMode] = useState('register');
  const [userReview, setUserReview] = useState(null);
  const [isLiked, setIsLiked] = useState(false);
  const [reviewForm, setReviewForm] = useState({ rating: 5, comment: '' });
  const [showReviewForm, setShowReviewForm] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch(`/api/plugins/${slug}`),
      user ? fetch(`/api/auth/reviews`, { headers: { 'Authorization': `Bearer ${token}` } }) : Promise.resolve({ json: () => ({ reviews: [] }) }),
      user ? fetch(`/api/auth/likes`, { headers: { 'Authorization': `Bearer ${token}` } }) : Promise.resolve({ json: () => ({ likes: [] }) })
    ]).then(async ([packRes, reviewsRes, likesRes]) => {
      const packData = await packRes.json();
      const reviewsData = await reviewsRes.json();
      const likesData = await likesRes.json();
      
      setPack(packData.plugin);
      setUserReview(reviewsData.reviews?.find(r => r.plugin_id === packData.plugin?.id) || null);
      setIsLiked(likesData.likes?.some(l => l.plugin_id === packData.plugin?.id) || false);
      setLoading(false);
    }).catch(() => setLoading(false));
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
      
      // Refresh pack data
      const updated = await fetch(`/api/plugins/${slug}`).then(r => r.json());
      setPack(updated.plugin);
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
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (res.ok) {
        setIsLiked(!isLiked);
        const updated = await fetch(`/api/plugins/${slug}`).then(r => r.json());
        setPack(updated.plugin);
        toast.success(isLiked ? 'Removed from favorites' : 'Added to favorites');
      }
    } catch (error) {
      toast.error('Failed to update favorite');
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!user) return;

    try {
      const res = await fetch(`/api/plugins/${slug}/review`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(reviewForm)
      });

      if (res.ok) {
        const updated = await fetch(`/api/plugins/${slug}`).then(r => r.json());
        setPack(updated.plugin);
        setUserReview({ ...reviewForm, username: user.username });
        setShowReviewForm(false);
        setReviewForm({ rating: 5, comment: '' });
        toast.success('Review submitted!');
      }
    } catch (error) {
      toast.error('Failed to submit review');
    }
  };

  if (loading) return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}><div className="spinner"></div></div>;
  if (!pack) return <div style={{ textAlign: 'center', padding: '80px 20px' }}><h1 style={{ fontSize: 24, fontWeight: 700, marginBottom: 16 }}>Not found</h1><Link href="/texturepacks" style={{ color: 'var(--accent-light)' }}>← Back to texture packs</Link></div>;

  return (
    <div style={{ padding: '30px' }}>
      {downloading && (
        <div className="download-overlay">
          <div className="download-spinner"></div>
          <div className="download-text">Preparing Download...</div>
          <div className="download-subtext">{pack.name}</div>
          <div className="download-progress">
            <div className="download-progress-bar"></div>
          </div>
        </div>
      )}

      <div style={{ maxWidth: 1200, margin: '0 auto' }}>
        <Link href="/texturepacks" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: 'var(--text-gray)', marginBottom: 24, fontSize: 14 }}>
          ← Back to Texture Packs
        </Link>

        {/* Header */}
        <div style={{ background: 'var(--bg-card)', borderRadius: 12, padding: 24, border: '1px solid rgba(255,255,255,0.06)', marginBottom: 24 }}>
          <div style={{ display: 'flex', gap: 20 }}>
            <div style={{ position: 'relative' }}>
              {pack.logo ? (
                <img 
                  src={pack.logo} 
                  alt={pack.name} 
                  style={{ width: 100, height: 100, borderRadius: 12, objectFit: 'cover', border: '2px solid rgba(255,255,255,0.1)' }} 
                />
              ) : (
                <div className="texturepack-icon-small">
                  📁
                </div>
              )}
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 12 }}>
                <div>
                  <h1 style={{ fontSize: 28, fontWeight: 700, marginBottom: 8 }}>{pack.name}</h1>
                  <p style={{ color: 'var(--text-gray)', fontSize: 16, marginBottom: 16 }}>{pack.short_description}</p>
                </div>
                <button 
                  onClick={handleLike}
                  style={{ 
                    background: 'none', 
                    border: 'none', 
                    fontSize: 24, 
                    cursor: 'pointer',
                    color: isLiked ? '#ef4444' : 'var(--text-gray)',
                    transition: 'all 0.2s'
                  }}
                  title={isLiked ? 'Remove from favorites' : 'Add to favorites'}
                >
                  {isLiked ? '♥' : '♡'}
                </button>
              </div>
              
              <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
                <span className={`tag ${pack.is_free ? 'tag-green' : 'tag-cyan'}`}>
                  {pack.is_free ? 'Free' : `$${pack.price}`}
                </span>
                <span className="tag tag-purple">📁 Texture Pack</span>
                <span className="tag tag-blue">{pack.category}</span>
                <span className="tag">v{pack.current_version}</span>
              </div>

              {/* Rating */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  {[1,2,3,4,5].map(star => (
                    <span key={star} style={{ 
                      color: star <= (pack.average_rating || 0) ? '#fbbf24' : 'var(--text-gray)', 
                      fontSize: 16 
                    }}>★</span>
                  ))}
                  <span style={{ marginLeft: 8, fontSize: 14, color: 'var(--text-gray)' }}>
                    {pack.average_rating ? `${pack.average_rating.toFixed(1)} (${pack.review_count} reviews)` : 'No reviews yet'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 24 }}>
          {/* Main Content */}
          <div>
            {/* Tabs */}
            <div style={{ 
              display: 'flex', 
              borderBottom: '1px solid rgba(255,255,255,0.06)', 
              marginBottom: 24,
              background: 'var(--bg-card)',
              borderRadius: '12px 12px 0 0',
              border: '1px solid rgba(255,255,255,0.06)',
              borderBottom: 'none'
            }}>
              {[
                { id: 'overview', icon: '◈', label: 'Overview' },
                { id: 'dependencies', icon: '◆', label: 'Dependencies', count: pack.dependencies?.length },
                { id: 'updates', icon: '▣', label: 'Updates', count: pack.versions?.length },
                { id: 'history', icon: '◉', label: 'History' },
                { id: 'discord', icon: '⚡', label: 'Discord', external: true }
              ].map(tab => (
                <button
                  key={tab.id}
                  onClick={() => tab.external ? window.open('https://discord.gg/z3feKTKbdT', '_blank') : setActiveTab(tab.id)}
                  className={`tab-button ${activeTab === tab.id ? 'active' : ''}`}
                  style={{
                    padding: '16px 20px',
                    background: 'none',
                    border: 'none',
                    color: activeTab === tab.id ? '#fff' : 'var(--text-gray)',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    fontSize: 14,
                    fontWeight: 500,
                    borderBottom: activeTab === tab.id ? '2px solid var(--accent-cyan)' : '2px solid transparent',
                    transition: 'all 0.2s'
                  }}
                >
                  <span style={{ 
                    color: activeTab === tab.id ? 'var(--accent-cyan)' : 'var(--text-gray)',
                    textShadow: activeTab === tab.id ? '0 0 10px var(--accent-cyan)' : 'none'
                  }}>{tab.icon}</span>
                  {tab.label}
                  {tab.count > 0 && (
                    <span style={{
                      background: 'var(--accent-cyan)',
                      color: '#000',
                      borderRadius: '10px',
                      padding: '2px 6px',
                      fontSize: 11,
                      fontWeight: 600,
                      minWidth: 18,
                      textAlign: 'center'
                    }}>{tab.count}</span>
                  )}
                </button>
              ))}
            </div>

            {/* Tab Content */}
            <div style={{ 
              background: 'var(--bg-card)', 
              borderRadius: '0 0 12px 12px', 
              border: '1px solid rgba(255,255,255,0.06)',
              borderTop: 'none',
              minHeight: 400
            }}>
              {activeTab === 'overview' && (
                <div style={{ padding: 24 }}>
                  {/* Gallery */}
                  {pack.images && pack.images.length > 0 && (
                    <div style={{ marginBottom: 24 }}>
                      <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 12 }}>Preview</h3>
                      <div style={{ display: 'flex', gap: 12, overflowX: 'auto', paddingBottom: 8 }}>
                        {pack.images.map((img, i) => (
                          <img key={i} src={img} alt="" style={{ 
                            width: 200, 
                            height: 356, 
                            objectFit: 'cover', 
                            borderRadius: 8,
                            border: '1px solid rgba(255,255,255,0.1)',
                            flexShrink: 0
                          }} />
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Description */}
                  <div style={{ marginBottom: 24 }}>
                    <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 12 }}>Description</h3>
                    <div style={{ color: 'var(--text-gray)', whiteSpace: 'pre-wrap', lineHeight: 1.7 }}>
                      {pack.description || 'No description available.'}
                    </div>
                  </div>

                  {/* Reviews */}
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                      <h3 style={{ fontSize: 16, fontWeight: 600 }}>Reviews ({pack.reviews?.length || 0})</h3>
                      {user && !userReview && (
                        <button 
                          onClick={() => setShowReviewForm(!showReviewForm)}
                          className="btn btn-secondary btn-small"
                        >
                          Write Review
                        </button>
                      )}
                    </div>

                    {showReviewForm && (
                      <form onSubmit={handleReviewSubmit} style={{ 
                        background: 'rgba(255,255,255,0.02)', 
                        padding: 16, 
                        borderRadius: 8, 
                        marginBottom: 16,
                        border: '1px solid rgba(255,255,255,0.06)'
                      }}>
                        <div style={{ marginBottom: 12 }}>
                          <label style={{ display: 'block', marginBottom: 8, fontSize: 14, fontWeight: 500 }}>Rating</label>
                          <div style={{ display: 'flex', gap: 4 }}>
                            {[1,2,3,4,5].map(star => (
                              <button
                                key={star}
                                type="button"
                                onClick={() => setReviewForm({...reviewForm, rating: star})}
                                style={{ 
                                  background: 'none', 
                                  border: 'none', 
                                  fontSize: 20, 
                                  cursor: 'pointer',
                                  color: star <= reviewForm.rating ? '#fbbf24' : 'var(--text-gray)'
                                }}
                              >★</button>
                            ))}
                          </div>
                        </div>
                        <div style={{ marginBottom: 12 }}>
                          <label style={{ display: 'block', marginBottom: 8, fontSize: 14, fontWeight: 500 }}>Comment</label>
                          <textarea
                            value={reviewForm.comment}
                            onChange={(e) => setReviewForm({...reviewForm, comment: e.target.value})}
                            placeholder="Share your experience with this texture pack..."
                            style={{ 
                              width: '100%', 
                              minHeight: 80, 
                              padding: 12, 
                              background: 'var(--bg-secondary)', 
                              border: '1px solid rgba(255,255,255,0.1)', 
                              borderRadius: 8, 
                              color: '#fff',
                              resize: 'vertical'
                            }}
                          />
                        </div>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button type="submit" className="btn btn-primary btn-small">Submit Review</button>
                          <button type="button" onClick={() => setShowReviewForm(false)} className="btn btn-secondary btn-small">Cancel</button>
                        </div>
                      </form>
                    )}

                    {userReview && (
                      <div style={{ 
                        background: 'rgba(34, 197, 94, 0.1)', 
                        border: '1px solid rgba(34, 197, 94, 0.2)', 
                        borderRadius: 8, 
                        padding: 16, 
                        marginBottom: 16 
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                          <span style={{ fontWeight: 600 }}>Your Review</span>
                          <div style={{ display: 'flex' }}>
                            {[1,2,3,4,5].map(star => (
                              <span key={star} style={{ 
                                color: star <= userReview.rating ? '#fbbf24' : 'var(--text-gray)', 
                                fontSize: 14 
                              }}>★</span>
                            ))}
                          </div>
                        </div>
                        {userReview.comment && (
                          <p style={{ color: 'var(--text-gray)', fontSize: 14 }}>{userReview.comment}</p>
                        )}
                      </div>
                    )}

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                      {pack.reviews?.map(review => (
                        <div key={review.id} style={{ 
                          background: 'rgba(255,255,255,0.02)', 
                          borderRadius: 8, 
                          padding: 16,
                          border: '1px solid rgba(255,255,255,0.06)'
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <span style={{ fontWeight: 600 }}>{review.username}</span>
                              <div style={{ display: 'flex' }}>
                                {[1,2,3,4,5].map(star => (
                                  <span key={star} style={{ 
                                    color: star <= review.rating ? '#fbbf24' : 'var(--text-gray)', 
                                    fontSize: 14 
                                  }}>★</span>
                                ))}
                              </div>
                            </div>
                            <span style={{ fontSize: 12, color: 'var(--text-gray)' }}>
                              {new Date(review.created_at).toLocaleDateString()}
                            </span>
                          </div>
                          {review.comment && (
                            <p style={{ color: 'var(--text-gray)', fontSize: 14 }}>{review.comment}</p>
                          )}
                        </div>
                      )) || (
                        <p style={{ color: 'var(--text-gray)', textAlign: 'center', padding: 20 }}>
                          No reviews yet. Be the first to review this texture pack!
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'dependencies' && (
                <div style={{ padding: 24 }}>
                  <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 16 }}>Dependencies</h3>
                  {pack.dependencies?.length > 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                      {pack.dependencies.map((dep, i) => (
                        <div key={i} style={{ 
                          background: 'rgba(255,255,255,0.02)', 
                          borderRadius: 8, 
                          padding: 16,
                          border: '1px solid rgba(255,255,255,0.06)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between'
                        }}>
                          <div>
                            <div style={{ fontWeight: 600, marginBottom: 4 }}>{dep.dependency_name}</div>
                            <div style={{ fontSize: 12, color: 'var(--text-gray)' }}>
                              {dep.dependency_type} • {dep.required ? 'Required' : 'Optional'}
                            </div>
                          </div>
                          <span className={`tag ${dep.required ? 'tag-red' : 'tag-gray'}`}>
                            {dep.required ? 'Required' : 'Optional'}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p style={{ color: 'var(--text-gray)', textAlign: 'center', padding: 40 }}>
                      This texture pack has no dependencies.
                    </p>
                  )}
                </div>
              )}

              {activeTab === 'updates' && (
                <div style={{ padding: 24 }}>
                  <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 16 }}>Version History</h3>
                  {pack.versions?.length > 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                      {pack.versions.map(version => (
                        <div key={version.id} style={{ 
                          background: 'rgba(255,255,255,0.02)', 
                          borderRadius: 8, 
                          padding: 16,
                          border: '1px solid rgba(255,255,255,0.06)'
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                              <span style={{ fontWeight: 600, fontSize: 16 }}>v{version.version}</span>
                              <span className={`tag tag-${version.update_type === 'major' ? 'red' : version.update_type === 'minor' ? 'yellow' : 'green'}`}>
                                {version.update_type}
                              </span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                              <span style={{ fontSize: 12, color: 'var(--text-gray)' }}>
                                {new Date(version.created_at).toLocaleDateString()}
                              </span>
                              <button 
                                onClick={() => handleDownload(version.id)}
                                className="btn btn-primary btn-small"
                                disabled={downloading}
                              >
                                Download
                              </button>
                            </div>
                          </div>
                          {version.changelog && (
                            <p style={{ color: 'var(--text-gray)', fontSize: 14 }}>{version.changelog}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p style={{ color: 'var(--text-gray)', textAlign: 'center', padding: 40 }}>
                      No versions available.
                    </p>
                  )}
                </div>
              )}

              {activeTab === 'history' && (
                <div style={{ padding: 24 }}>
                  <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 16 }}>Texture Pack Timeline</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <div style={{ 
                        width: 32, 
                        height: 32, 
                        borderRadius: '50%', 
                        background: 'var(--accent-green)', 
                        display: 'flex', 
                        alignItems: 'center', 
                        justifyContent: 'center',
                        fontSize: 14
                      }}>✓</div>
                      <div>
                        <div style={{ fontWeight: 600 }}>Texture Pack Published</div>
                        <div style={{ fontSize: 12, color: 'var(--text-gray)' }}>
                          {new Date(pack.created_at).toLocaleDateString()}
                        </div>
                      </div>
                    </div>
                    {pack.versions?.map(version => (
                      <div key={version.id} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <div style={{ 
                          width: 32, 
                          height: 32, 
                          borderRadius: '50%', 
                          background: 'var(--accent-blue)', 
                          display: 'flex', 
                          alignItems: 'center', 
                          justifyContent: 'center',
                          fontSize: 14
                        }}>↑</div>
                        <div>
                          <div style={{ fontWeight: 600 }}>Version {version.version} Released</div>
                          <div style={{ fontSize: 12, color: 'var(--text-gray)' }}>
                            {new Date(version.created_at).toLocaleDateString()}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Sidebar */}
          <div>
            <div style={{ 
              background: 'var(--bg-card)', 
              borderRadius: 12, 
              padding: 24, 
              border: '1px solid rgba(255,255,255,0.06)', 
              position: 'sticky', 
              top: 100 
            }}>
              {/* Download Button */}
              {pack.is_free || pack.price === 0 ? (
                <button 
                  onClick={() => handleDownload()} 
                  disabled={downloading || !pack.versions?.length} 
                  className="btn btn-primary" 
                  style={{ width: '100%', marginBottom: 24, padding: '14px 20px' }}
                >
                  {pack.versions?.length ? 'Download Latest' : 'No Downloads'}
                </button>
              ) : (
                <>
                  <div style={{ textAlign: 'center', marginBottom: 16 }}>
                    <div style={{ fontSize: 28, fontWeight: 700, color: 'var(--accent-cyan)' }}>${pack.price}</div>
                    <div style={{ fontSize: 13, color: 'var(--text-gray)' }}>Premium Texture Pack</div>
                  </div>
                  <a 
                    href="https://discord.gg/z3feKTKbdT" 
                    target="_blank" 
                    rel="noopener noreferrer" 
                    className="btn btn-discord" 
                    style={{ 
                      width: '100%', 
                      marginBottom: 12, 
                      padding: '14px 20px', 
                      textDecoration: 'none', 
                      display: 'flex', 
                      alignItems: 'center', 
                      justifyContent: 'center', 
                      gap: 8 
                    }}
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128c.126-.094.252-.192.373-.292a.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03z"/>
                    </svg>
                    Buy on Discord
                  </a>
                  <p style={{ fontSize: 12, color: 'var(--text-gray)', textAlign: 'center', marginBottom: 20 }}>
                    Join Discord and create a ticket to purchase
                  </p>
                </>
              )}

              {/* Statistics */}
              <div style={{ 
                display: 'grid', 
                gridTemplateColumns: 'repeat(2, 1fr)', 
                gap: 16, 
                marginBottom: 20,
                padding: 16,
                background: 'rgba(255,255,255,0.02)',
                borderRadius: 8,
                border: '1px solid rgba(255,255,255,0.06)'
              }}>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--accent-cyan)' }}>{pack.views || 0}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-gray)' }}>Views</div>
                </div>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--accent-green)' }}>{pack.downloads || 0}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-gray)' }}>Downloads</div>
                </div>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--accent-red)' }}>{pack.like_count || 0}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-gray)' }}>Likes</div>
                </div>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--accent-yellow)' }}>
                    {pack.average_rating ? pack.average_rating.toFixed(1) : '0.0'}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-gray)' }}>Rating</div>
                </div>
              </div>

              {/* Information */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-gray)' }}>Published</span>
                  <span style={{ fontWeight: 600 }}>{new Date(pack.created_at).toLocaleDateString()}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-gray)' }}>Updated</span>
                  <span style={{ fontWeight: 600 }}>{new Date(pack.updated_at).toLocaleDateString()}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-gray)' }}>File Size</span>
                  <span style={{ fontWeight: 600 }}>
                    {pack.file_size ? 
                      pack.file_size > 1024 * 1024 ? 
                        `${(pack.file_size / (1024 * 1024)).toFixed(1)} MB` :
                        `${(pack.file_size / 1024).toFixed(1)} KB`
                      : 'Unknown'}
                  </span>
                </div>
              </div>

              {/* Tags */}
              {pack.tags && (
                <div style={{ marginTop: 20 }}>
                  <h4 style={{ fontSize: 14, fontWeight: 600, marginBottom: 8 }}>Tags</h4>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {pack.tags.split(',').map((tag, i) => (
                      <span key={i} className="tag tag-gray" style={{ fontSize: 12 }}>
                        {tag.trim()}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Technical Info */}
              <div style={{ marginTop: 20, padding: 16, background: 'rgba(255,255,255,0.02)', borderRadius: 8, border: '1px solid rgba(255,255,255,0.06)' }}>
                <h4 style={{ fontSize: 14, fontWeight: 600, marginBottom: 12 }}>Technical Information</h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ color: pack.open_source ? 'var(--success)' : 'var(--text-gray)' }}>
                      {pack.open_source ? '✓' : '✗'}
                    </span>
                    <span>Open Source</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ color: pack.drm_free ? 'var(--success)' : 'var(--text-gray)' }}>
                      {pack.drm_free ? '✓' : '✗'}
                    </span>
                    <span>DRM-Free</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ color: pack.unobfuscated ? 'var(--success)' : 'var(--text-gray)' }}>
                      {pack.unobfuscated ? '✓' : '✗'}
                    </span>
                    <span>Unobfuscated</span>
                  </div>
                </div>
              </div>

              {/* Pack Details */}
              <div style={{ marginTop: 20 }}>
                <h4 style={{ fontSize: 14, fontWeight: 600, marginBottom: 12 }}>Pack Details</h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12 }}>
                  {pack.plugin_type && (
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--text-gray)' }}>Type:</span>
                      <span>{pack.plugin_type}</span>
                    </div>
                  )}
                  {pack.game_modes && (
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--text-gray)' }}>Game Modes:</span>
                      <span>{pack.game_modes}</span>
                    </div>
                  )}
                  {pack.supported_software && (
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--text-gray)' }}>Software:</span>
                      <span>{pack.supported_software}</span>
                    </div>
                  )}
                  {pack.mc_versions && (
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--text-gray)' }}>MC Versions:</span>
                      <span>{pack.mc_versions}</span>
                    </div>
                  )}
                  {pack.supported_languages && (
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--text-gray)' }}>Languages:</span>
                      <span>{pack.supported_languages}</span>
                    </div>
                  )}
                </div>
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
          message="Sign up to download this texture pack" 
        />
      )}
    </div>
  );
}
