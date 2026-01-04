'use client';
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import toast from 'react-hot-toast';

export default function ProfilePage() {
  const { user, token, logout } = useAuth();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState('profile');
  const [loading, setLoading] = useState(true);
  const [profileForm, setProfileForm] = useState({
    display_name: '',
    bio: '',
    website: '',
    location: ''
  });
  const [usernameForm, setUsernameForm] = useState({ username: '' });
  const [passwordForm, setPasswordForm] = useState({
    current_password: '',
    new_password: '',
    confirm_password: ''
  });
  const [downloads, setDownloads] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [likes, setLikes] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!user) {
      router.push('/');
      return;
    }

    // Load user data
    Promise.all([
      fetch('/api/auth/me', { headers: { 'Authorization': `Bearer ${token}` } }),
      fetch('/api/auth/downloads', { headers: { 'Authorization': `Bearer ${token}` } }),
      fetch('/api/auth/reviews', { headers: { 'Authorization': `Bearer ${token}` } }),
      fetch('/api/auth/likes', { headers: { 'Authorization': `Bearer ${token}` } })
    ])
      .then(responses => Promise.all(responses.map(r => r.json())))
      .then(([userData, downloadsData, reviewsData, likesData]) => {
        const userInfo = userData.user;
        setProfileForm({
          display_name: userInfo.display_name || '',
          bio: userInfo.bio || '',
          website: userInfo.website || '',
          location: userInfo.location || ''
        });
        setUsernameForm({ username: userInfo.username });
        setDownloads(downloadsData.downloads || []);
        setReviews(reviewsData.reviews || []);
        setLikes(likesData.likes || []);
        setLoading(false);
      })
      .catch(() => {
        setLoading(false);
        toast.error('Failed to load profile data');
      });
  }, [user, token, router]);

  const handleProfileUpdate = async (e) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const res = await fetch('/api/auth/profile', {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(profileForm)
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      toast.success('Profile updated successfully!');
    } catch (error) {
      toast.error(error.message || 'Failed to update profile');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUsernameUpdate = async (e) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const res = await fetch('/api/auth/username', {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(usernameForm)
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      toast.success('Username updated successfully!');
    } catch (error) {
      toast.error(error.message || 'Failed to update username');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePasswordUpdate = async (e) => {
    e.preventDefault();
    
    if (passwordForm.new_password !== passwordForm.confirm_password) {
      toast.error('Passwords do not match');
      return;
    }

    setSubmitting(true);

    try {
      const res = await fetch('/api/auth/password', {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          current_password: passwordForm.current_password,
          new_password: passwordForm.new_password
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setPasswordForm({ current_password: '', new_password: '', confirm_password: '' });
      toast.success('Password updated successfully!');
    } catch (error) {
      toast.error(error.message || 'Failed to update password');
    } finally {
      setSubmitting(false);
    }
  };

  const renderStars = (rating) => {
    return (
      <div style={{ display: 'flex', gap: 2 }}>
        {[1, 2, 3, 4, 5].map(star => (
          <span
            key={star}
            style={{
              fontSize: 14,
              color: star <= rating ? '#fbbf24' : 'rgba(255,255,255,0.2)'
            }}
          >
            ⭐
          </span>
        ))}
      </div>
    );
  };

  const getTypePath = (type) => {
    switch(type) {
      case 'mod': return 'mods';
      case 'texturepack': return 'texturepacks';
      default: return 'plugins';
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
        <div className="spinner"></div>
      </div>
    );
  }

  return (
    <div style={{ padding: '30px' }}>
      <div style={{ maxWidth: 1000, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 30 }}>
          <img
            src={user.avatar || '/logo.jpg'}
            alt={user.username}
            style={{ width: 80, height: 80, borderRadius: '50%', objectFit: 'cover' }}
          />
          <div>
            <h1 style={{ fontSize: 24, fontWeight: 700, marginBottom: 4 }}>
              {profileForm.display_name || user.username}
            </h1>
            <p style={{ color: 'var(--text-gray)', fontSize: 14 }}>@{user.username}</p>
            {profileForm.bio && (
              <p style={{ color: 'var(--text-gray)', fontSize: 14, marginTop: 8 }}>{profileForm.bio}</p>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 4, marginBottom: 30, background: 'rgba(255,255,255,0.03)', padding: 4, borderRadius: 12, border: '1px solid rgba(255,255,255,0.06)' }}>
          {[
            { id: 'profile', label: 'Profile', icon: '◎' },
            { id: 'downloads', label: 'Downloads', icon: '↓' },
            { id: 'reviews', label: 'Reviews', icon: '★' },
            { id: 'likes', label: 'Favorites', icon: '♥' },
            { id: 'security', label: 'Security', icon: '◈' }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              style={{
                background: activeTab === tab.id ? 'rgba(59, 130, 246, 0.1)' : 'none',
                border: activeTab === tab.id ? '1px solid rgba(59, 130, 246, 0.3)' : '1px solid transparent',
                borderRadius: 8,
                padding: '10px 16px',
                color: activeTab === tab.id ? 'var(--accent-light)' : 'var(--text-gray)',
                cursor: 'pointer',
                fontSize: 14,
                fontWeight: 500,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                transition: 'all 0.2s'
              }}
            >
              <span>{tab.icon}</span>
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        <div style={{ background: 'var(--bg-card)', borderRadius: 12, padding: 24, border: '1px solid rgba(255,255,255,0.06)' }}>
          {activeTab === 'profile' && (
            <div>
              <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 20 }}>Profile Information</h2>
              <form onSubmit={handleProfileUpdate} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div className="form-group">
                  <label className="form-label">Display Name</label>
                  <input
                    type="text"
                    className="input"
                    value={profileForm.display_name}
                    onChange={(e) => setProfileForm(prev => ({ ...prev, display_name: e.target.value }))}
                    placeholder="Your display name"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Bio</label>
                  <textarea
                    className="input"
                    value={profileForm.bio}
                    onChange={(e) => setProfileForm(prev => ({ ...prev, bio: e.target.value }))}
                    placeholder="Tell us about yourself..."
                    style={{ minHeight: 80, resize: 'vertical' }}
                  />
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Website</label>
                    <input
                      type="url"
                      className="input"
                      value={profileForm.website}
                      onChange={(e) => setProfileForm(prev => ({ ...prev, website: e.target.value }))}
                      placeholder="https://yourwebsite.com"
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Location</label>
                    <input
                      type="text"
                      className="input"
                      value={profileForm.location}
                      onChange={(e) => setProfileForm(prev => ({ ...prev, location: e.target.value }))}
                      placeholder="Your location"
                    />
                  </div>
                </div>
                <button type="submit" className="btn btn-primary" disabled={submitting} style={{ alignSelf: 'flex-start' }}>
                  {submitting ? 'Saving...' : 'Save Changes'}
                </button>
              </form>
            </div>
          )}

          {activeTab === 'downloads' && (
            <div>
              <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 20 }}>
                Download History ({downloads.length})
              </h2>
              {downloads.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {downloads.map(download => (
                    <div key={download.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: 16, background: 'rgba(255,255,255,0.02)', borderRadius: 12, border: '1px solid rgba(255,255,255,0.06)' }}>
                      <div>
                        <Link href={`/${getTypePath(download.type)}/${download.slug}`} style={{ fontWeight: 600, color: 'var(--text-white)', textDecoration: 'none' }}>
                          {download.name}
                        </Link>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 4, fontSize: 12, color: 'var(--text-gray)' }}>
                          <span>v{download.version}</span>
                          <span>•</span>
                          <span>{new Date(download.downloaded_at).toLocaleDateString()}</span>
                          <span>•</span>
                          <span className={`tag tag-${download.type === 'plugin' ? 'blue' : download.type === 'mod' ? 'purple' : 'cyan'}`} style={{ fontSize: 10 }}>
                            {download.type}
                          </span>
                        </div>
                      </div>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="var(--text-gray)">
                        <path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z"/>
                      </svg>
                    </div>
                  ))}
                </div>
              ) : (
                <p style={{ color: 'var(--text-gray)', textAlign: 'center', padding: 40 }}>
                  No downloads yet. <Link href="/plugins" style={{ color: 'var(--accent-light)' }}>Browse resources</Link>
                </p>
              )}
            </div>
          )}

          {activeTab === 'reviews' && (
            <div>
              <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 20 }}>
                Your Reviews ({reviews.length})
              </h2>
              {reviews.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  {reviews.map(review => (
                    <div key={review.id} style={{ padding: 16, background: 'rgba(255,255,255,0.02)', borderRadius: 12, border: '1px solid rgba(255,255,255,0.06)' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                        <Link href={`/${getTypePath(review.type)}/${review.slug}`} style={{ fontWeight: 600, color: 'var(--text-white)', textDecoration: 'none' }}>
                          {review.name}
                        </Link>
                        {renderStars(review.rating)}
                      </div>
                      {review.comment && (
                        <p style={{ color: 'var(--text-gray)', fontSize: 14, marginBottom: 8 }}>{review.comment}</p>
                      )}
                      <div style={{ fontSize: 12, color: 'var(--text-gray)' }}>
                        {new Date(review.created_at).toLocaleDateString()}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p style={{ color: 'var(--text-gray)', textAlign: 'center', padding: 40 }}>
                  No reviews yet. <Link href="/plugins" style={{ color: 'var(--accent-light)' }}>Browse resources</Link> and share your thoughts!
                </p>
              )}
            </div>
          )}

          {activeTab === 'likes' && (
            <div>
              <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 20 }}>
                Favorite Resources ({likes.length})
              </h2>
              {likes.length > 0 ? (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16 }}>
                  {likes.map(like => (
                    <Link key={like.id} href={`/${getTypePath(like.type)}/${like.slug}`} style={{ textDecoration: 'none', color: 'inherit' }}>
                      <div style={{ padding: 16, background: 'rgba(255,255,255,0.02)', borderRadius: 12, border: '1px solid rgba(255,255,255,0.06)', transition: 'all 0.2s', cursor: 'pointer' }}>
                        <div style={{ display: 'flex', gap: 12, marginBottom: 8 }}>
                          <img
                            src={like.images?.[0] || '/logo.jpg'}
                            alt={like.name}
                            style={{ width: 48, height: 48, borderRadius: 8, objectFit: 'cover' }}
                          />
                          <div style={{ flex: 1 }}>
                            <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 4 }}>{like.name}</h3>
                            <span className={`tag tag-${like.type === 'plugin' ? 'blue' : like.type === 'mod' ? 'purple' : 'cyan'}`} style={{ fontSize: 10 }}>
                              {like.type}
                            </span>
                          </div>
                        </div>
                        <p style={{ color: 'var(--text-gray)', fontSize: 12, lineHeight: 1.4 }}>
                          {like.short_description}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <p style={{ color: 'var(--text-gray)', textAlign: 'center', padding: 40 }}>
                  No favorites yet. <Link href="/plugins" style={{ color: 'var(--accent-light)' }}>Browse resources</Link> and like the ones you love!
                </p>
              )}
            </div>
          )}

          {activeTab === 'security' && (
            <div>
              <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 20 }}>Security Settings</h2>
              
              {/* Username Change */}
              <div style={{ marginBottom: 32, padding: 20, background: 'rgba(255,255,255,0.02)', borderRadius: 12, border: '1px solid rgba(255,255,255,0.06)' }}>
                <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 16 }}>Change Username</h3>
                <form onSubmit={handleUsernameUpdate} style={{ display: 'flex', gap: 12, alignItems: 'end' }}>
                  <div style={{ flex: 1 }}>
                    <label className="form-label">New Username</label>
                    <input
                      type="text"
                      className="input"
                      value={usernameForm.username}
                      onChange={(e) => setUsernameForm({ username: e.target.value })}
                      placeholder="Enter new username"
                      required
                    />
                  </div>
                  <button type="submit" className="btn btn-secondary" disabled={submitting}>
                    {submitting ? 'Updating...' : 'Update'}
                  </button>
                </form>
              </div>

              {/* Password Change */}
              <div style={{ marginBottom: 32, padding: 20, background: 'rgba(255,255,255,0.02)', borderRadius: 12, border: '1px solid rgba(255,255,255,0.06)' }}>
                <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 16 }}>Change Password</h3>
                <form onSubmit={handlePasswordUpdate} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <div className="form-group">
                    <label className="form-label">Current Password</label>
                    <input
                      type="password"
                      className="input"
                      value={passwordForm.current_password}
                      onChange={(e) => setPasswordForm(prev => ({ ...prev, current_password: e.target.value }))}
                      placeholder="Enter current password"
                      required={!!user.password}
                    />
                  </div>
                  <div className="form-row">
                    <div className="form-group">
                      <label className="form-label">New Password</label>
                      <input
                        type="password"
                        className="input"
                        value={passwordForm.new_password}
                        onChange={(e) => setPasswordForm(prev => ({ ...prev, new_password: e.target.value }))}
                        placeholder="Enter new password"
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Confirm Password</label>
                      <input
                        type="password"
                        className="input"
                        value={passwordForm.confirm_password}
                        onChange={(e) => setPasswordForm(prev => ({ ...prev, confirm_password: e.target.value }))}
                        placeholder="Confirm new password"
                        required
                      />
                    </div>
                  </div>
                  <button type="submit" className="btn btn-primary" disabled={submitting} style={{ alignSelf: 'flex-start' }}>
                    {submitting ? 'Updating...' : 'Update Password'}
                  </button>
                </form>
              </div>

              {/* Logout */}
              <div style={{ padding: 20, background: 'rgba(239, 68, 68, 0.1)', borderRadius: 12, border: '1px solid rgba(239, 68, 68, 0.2)' }}>
                <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 8, color: '#ef4444' }}>Danger Zone</h3>
                <p style={{ color: 'var(--text-gray)', fontSize: 14, marginBottom: 16 }}>
                  Sign out of your account on this device.
                </p>
                <button onClick={logout} className="btn btn-danger">
                  Sign Out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}