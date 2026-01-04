'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

const categories = {
  plugin: [],
  mod: [],
  texturepack: []
};

export default function AdminPage() {
  const { user, token, isAdmin, loading: authLoading } = useAuth();
  const router = useRouter();
  const [stats, setStats] = useState({ totalPlugins: 0, totalUsers: 0, totalDownloads: 0, totalViews: 0 });
  const [plugins, setPlugins] = useState([]);
  const [users, setUsers] = useState([]);
  const [dbCategories, setDbCategories] = useState({ plugin: [], mod: [], texturepack: [] });
  const [activeTab, setActiveTab] = useState('overview');
  const [showPluginModal, setShowPluginModal] = useState(false);
  const [showVersionModal, setShowVersionModal] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [editingPlugin, setEditingPlugin] = useState(null);
  const [editingCategory, setEditingCategory] = useState(null);
  const [selectedPlugin, setSelectedPlugin] = useState(null);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [savingWebhook, setSavingWebhook] = useState(false);
  const [cloudinaryStatus, setCloudinaryStatus] = useState({ configured: false, cloudName: null });

  useEffect(() => {
    if (!authLoading) {
      if (!user || !isAdmin) {
        router.push('/admin/login');
        return;
      }
      fetchData();
      fetchWebhook();
      fetchCategories();
    }
  }, [isAdmin, authLoading, user]);

  const fetchData = async () => {
    if (!token) return;
    const headers = { Authorization: `Bearer ${token}` };
    
    try {
      const [statsRes, pluginsRes, usersRes, cloudinaryRes] = await Promise.all([
        fetch('/api/admin/stats', { headers }),
        fetch('/api/admin/plugins', { headers }),
        fetch('/api/admin/users', { headers }),
        fetch('/api/admin/cloudinary-status', { headers })
      ]);

      if (statsRes.ok) setStats((await statsRes.json()).stats || {});
      if (pluginsRes.ok) setPlugins((await pluginsRes.json()).plugins || []);
      if (usersRes.ok) setUsers((await usersRes.json()).users || []);
      if (cloudinaryRes.ok) setCloudinaryStatus((await cloudinaryRes.json()) || { configured: false });
    } catch (error) {
      console.error('Fetch error:', error);
    }
  };

  const fetchCategories = async () => {
    try {
      const res = await fetch('/api/admin/categories', { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) {
        const data = await res.json();
        const grouped = { plugin: [], mod: [], texturepack: [] };
        (data.categories || []).forEach(cat => {
          if (grouped[cat.type]) grouped[cat.type].push(cat);
        });
        setDbCategories(grouped);
      }
    } catch (e) {}
  };

  const fetchWebhook = async () => {
    try {
      const res = await fetch('/api/admin/webhook', { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) {
        const data = await res.json();
        setWebhookUrl(data.webhook_url || '');
      }
    } catch (e) {}
  };

  const saveWebhook = async () => {
    setSavingWebhook(true);
    try {
      const res = await fetch('/api/admin/webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ webhook_url: webhookUrl })
      });
      if (res.ok) toast.success('Webhook saved!');
    } catch (e) {
      toast.error('Failed to save');
    } finally {
      setSavingWebhook(false);
    }
  };

  const handleDeletePlugin = async (id) => {
    if (!confirm('Delete this plugin?')) return;
    try {
      await fetch(`/api/admin/plugins/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Plugin deleted');
      fetchData();
    } catch (error) {
      toast.error('Failed to delete');
    }
  };

  if (authLoading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
        <div className="spinner"></div>
      </div>
    );
  }

  if (!isAdmin) return null;

  return (
    <div className="admin-container">
      {/* Sidebar */}
      <aside className="admin-sidebar">
        <div className="admin-logo">
          <div className="admin-logo-icon">
            <img src="/logo.jpg" alt="Seazon Studio" />
          </div>
          <span>Admin Panel</span>
        </div>

        <nav className="admin-nav">
          {[
            { id: 'overview', icon: '◈', label: 'Overview' },
            { id: 'plugins', icon: '◆', label: 'Plugins' },
            { id: 'categories', icon: '▣', label: 'Categories' },
            { id: 'users', icon: '◎', label: 'Users' },
            { id: 'webhooks', icon: '⚡', label: 'Webhooks' }
          ].map(tab => (
            <div 
              key={tab.id}
              className={`admin-nav-item ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              <span style={{ 
                color: activeTab === tab.id ? '#fff' : 'var(--accent-light)',
                textShadow: activeTab === tab.id ? 'none' : '0 0 10px var(--accent-blue)'
              }}>{tab.icon}</span>
              {tab.label}
            </div>
          ))}
        </nav>

        <div style={{ marginTop: 'auto', paddingTop: 20, borderTop: '1px solid rgba(255,255,255,0.06)' }}>
          <a href="/" className="admin-nav-item">← Back to Site</a>
        </div>
      </aside>

      {/* Main Content */}
      <main className="admin-main">
        {/* Overview */}
        {activeTab === 'overview' && (
          <div>
            <h1 style={{ fontSize: 24, fontWeight: 700, marginBottom: 8 }}>Dashboard Overview</h1>
            <p style={{ color: 'var(--text-gray)', marginBottom: 30 }}>Welcome back, {user?.username}</p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 20, marginBottom: 30 }}>
              <StatCard icon="◈" label="Total Plugins" value={stats.totalPlugins} color="blue" />
              <StatCard icon="◎" label="Total Users" value={stats.totalUsers} color="cyan" />
              <StatCard icon="↓" label="Downloads (Unique IPs)" value={stats.totalDownloads} color="green" />
              <StatCard icon="◉" label="Views (Unique IPs)" value={stats.totalViews} color="purple" />
            </div>

            {/* Cloudinary Status */}
            <div style={{ 
              background: 'var(--bg-card)', 
              borderRadius: 12, 
              padding: 20, 
              border: '1px solid rgba(255,255,255,0.06)',
              marginBottom: 30
            }}>
              <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 12 }}>File Storage Status</h3>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ 
                  width: 12, 
                  height: 12, 
                  borderRadius: '50%', 
                  background: cloudinaryStatus.configured ? 'var(--success)' : 'var(--danger)' 
                }}></div>
                <span style={{ fontSize: 14 }}>
                  {cloudinaryStatus.configured ? 
                    `Cloudinary connected (${cloudinaryStatus.cloudName}) - Files will be stored in the cloud` : 
                    'Cloudinary not configured - Please add credentials to .env file'
                  }
                </span>
              </div>
              {!cloudinaryStatus.configured && (
                <p style={{ 
                  color: 'var(--text-gray)', 
                  fontSize: 12, 
                  marginTop: 8,
                  padding: 12,
                  background: 'rgba(239, 68, 68, 0.1)',
                  borderRadius: 8,
                  border: '1px solid rgba(239, 68, 68, 0.2)'
                }}>
                  ⚠ File uploads will fail without Cloudinary. Sign up for free at cloudinary.com and add your credentials to the .env file.
                </p>
              )}
            </div>

            {/* IP Statistics */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 20, marginBottom: 30 }}>
              <div style={{ 
                background: 'var(--bg-card)', 
                borderRadius: 12, 
                padding: 20, 
                border: '1px solid rgba(255,255,255,0.06)' 
              }}>
                <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 12 }}>IP-Based Tracking</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-gray)' }}>Unique Download IPs:</span>
                    <span style={{ fontWeight: 600 }}>{stats.uniqueDownloadIPs || 0}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-gray)' }}>Unique View IPs:</span>
                    <span style={{ fontWeight: 600 }}>{stats.uniqueViewIPs || 0}</span>
                  </div>
                </div>
              </div>
              <div style={{ 
                background: 'var(--bg-card)', 
                borderRadius: 12, 
                padding: 20, 
                border: '1px solid rgba(255,255,255,0.06)' 
              }}>
                <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 12 }}>Download System</h3>
                <p style={{ color: 'var(--text-gray)', fontSize: 13, lineHeight: 1.5 }}>
                  All downloads are now proxied through your server for better user experience. 
                  Users stay on your website and files download automatically without redirects.
                </p>
              </div>
            </div>

            <div style={{ background: 'var(--bg-card)', borderRadius: 12, border: '1px solid rgba(255,255,255,0.06)', padding: 20 }}>
              <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 15 }}>Quick Actions</h3>
              <div style={{ display: 'flex', gap: 12 }}>
                <button onClick={() => { setEditingPlugin(null); setShowPluginModal(true); }} className="btn btn-primary">
                  + Add New Plugin
                </button>
                <button onClick={() => setActiveTab('plugins')} className="btn btn-secondary">
                  Manage Plugins
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Plugins */}
        {activeTab === 'plugins' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <div>
                <h1 style={{ fontSize: 24, fontWeight: 700, marginBottom: 4 }}>Manage Plugins</h1>
                <p style={{ color: 'var(--text-gray)', fontSize: 14 }}>{plugins.length} plugins total</p>
              </div>
              <button onClick={() => { setEditingPlugin(null); setShowPluginModal(true); }} className="btn btn-primary">
                + Add Plugin
              </button>
            </div>

            <div className="table-container">
              <div className="table-header" style={{ gridTemplateColumns: '2fr 1fr 1fr 1fr 1fr 120px' }}>
                <div>Plugin</div>
                <div>Category</div>
                <div>Version</div>
                <div>Price</div>
                <div>Stats</div>
                <div>Actions</div>
              </div>
              
              {plugins.length > 0 ? plugins.map(plugin => (
                <div key={plugin.id} className="table-row" style={{ gridTemplateColumns: '2fr 1fr 1fr 1fr 1fr 120px' }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{plugin.name}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-gray)' }}>/plugins/{plugin.slug}</div>
                  </div>
                  <div><span className="tag tag-blue">{plugin.category}</span></div>
                  <div style={{ color: 'var(--text-gray)' }}>v{plugin.current_version}</div>
                  <div>
                    <span className={`tag ${plugin.is_free ? 'tag-green' : 'tag-cyan'}`}>
                      {plugin.is_free ? 'Free' : `$${plugin.price}`}
                    </span>
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--text-gray)' }}>
                    {plugin.downloads} / {plugin.views}
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button onClick={() => { setSelectedPlugin(plugin); setShowVersionModal(true); }} className="btn-icon" title="Add Version">↑</button>
                    <button onClick={() => { setEditingPlugin(plugin); setShowPluginModal(true); }} className="btn-icon" title="Edit">✎</button>
                    <button onClick={() => handleDeletePlugin(plugin.id)} className="btn-icon" title="Delete" style={{ color: 'var(--danger)' }}>✕</button>
                  </div>
                </div>
              )) : (
                <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-gray)' }}>
                  No plugins yet. Click "Add Plugin" to create one.
                </div>
              )}
            </div>
          </div>
        )}

        {/* Users */}
        {activeTab === 'users' && (
          <div>
            <h1 style={{ fontSize: 24, fontWeight: 700, marginBottom: 4 }}>Manage Users</h1>
            <p style={{ color: 'var(--text-gray)', fontSize: 14, marginBottom: 20 }}>{users.length} users total</p>

            <div className="table-container">
              <div className="table-header" style={{ gridTemplateColumns: '1fr 1fr 100px 150px' }}>
                <div>Username</div>
                <div>Email</div>
                <div>Role</div>
                <div>Joined</div>
              </div>
              {users.map(u => (
                <div key={u.id} className="table-row" style={{ gridTemplateColumns: '1fr 1fr 100px 150px' }}>
                  <div style={{ fontWeight: 600 }}>{u.username}</div>
                  <div style={{ color: 'var(--text-gray)' }}>{u.email}</div>
                  <div><span className={`tag ${u.is_admin ? 'tag-blue' : ''}`}>{u.is_admin ? 'Admin' : 'User'}</span></div>
                  <div style={{ color: 'var(--text-gray)', fontSize: 13 }}>{new Date(u.created_at).toLocaleDateString()}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Webhooks */}
        {activeTab === 'webhooks' && (
          <WebhooksManager token={token} />
        )}

        {/* Categories */}
        {activeTab === 'categories' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <div>
                <h1 style={{ fontSize: 24, fontWeight: 700, marginBottom: 4 }}>Manage Categories</h1>
                <p style={{ color: 'var(--text-gray)', fontSize: 14 }}>Configure categories for plugins, mods, and texture packs</p>
              </div>
              <button onClick={() => { setEditingCategory(null); setShowCategoryModal(true); }} className="btn btn-primary">
                + Add Category
              </button>
            </div>

            {['plugin', 'mod', 'texturepack'].map(type => (
              <div key={type} style={{ marginBottom: 30 }}>
                <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 12, textTransform: 'capitalize' }}>
                  {type === 'texturepack' ? 'Texture Pack' : type} Categories
                </h3>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                  {(dbCategories[type] || []).map(cat => (
                    <div key={cat.id} style={{ 
                      background: 'var(--bg-card)', 
                      border: '1px solid rgba(255,255,255,0.06)', 
                      borderRadius: 10, 
                      padding: '12px 16px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10
                    }}>
                      <span style={{ color: 'var(--accent-cyan)', textShadow: '0 0 10px var(--accent-cyan)' }}>{cat.icon}</span>
                      <span>{cat.name}</span>
                      <button 
                        onClick={() => { setEditingCategory(cat); setShowCategoryModal(true); }}
                        style={{ background: 'none', border: 'none', color: 'var(--text-gray)', cursor: 'pointer', padding: 4 }}
                      >✎</button>
                      <button 
                        onClick={async () => {
                          if (!confirm('Delete this category?')) return;
                          await fetch(`/api/admin/categories/${cat.id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
                          fetchCategories();
                        }}
                        style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', padding: 4 }}
                      >✕</button>
                    </div>
                  ))}
                  {(dbCategories[type] || []).length === 0 && (
                    <p style={{ color: 'var(--text-gray)', fontSize: 14 }}>No categories yet</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {showPluginModal && (
        <PluginModal 
          plugin={editingPlugin}
          token={token}
          categories={dbCategories}
          onClose={() => setShowPluginModal(false)}
          onSave={() => { setShowPluginModal(false); fetchData(); }}
        />
      )}

      {showVersionModal && selectedPlugin && (
        <VersionModal
          plugin={selectedPlugin}
          token={token}
          onClose={() => setShowVersionModal(false)}
          onSave={() => { setShowVersionModal(false); fetchData(); }}
        />
      )}

      {showCategoryModal && (
        <CategoryModal
          category={editingCategory}
          token={token}
          onClose={() => setShowCategoryModal(false)}
          onSave={() => { setShowCategoryModal(false); fetchCategories(); }}
        />
      )}
    </div>
  );
}

function StatCard({ icon, label, value, color }) {
  const colors = {
    blue: 'linear-gradient(135deg, rgba(59,130,246,0.2), rgba(59,130,246,0.05))',
    cyan: 'linear-gradient(135deg, rgba(34,211,238,0.2), rgba(34,211,238,0.05))',
    green: 'linear-gradient(135deg, rgba(34,197,94,0.2), rgba(34,197,94,0.05))',
    purple: 'linear-gradient(135deg, rgba(168,85,247,0.2), rgba(168,85,247,0.05))'
  };
  const glowColors = {
    blue: { color: '#3b82f6', shadow: '0 0 15px #3b82f6' },
    cyan: { color: '#22d3ee', shadow: '0 0 15px #22d3ee' },
    green: { color: '#22c55e', shadow: '0 0 15px #22c55e' },
    purple: { color: '#a855f7', shadow: '0 0 15px #a855f7' }
  };

  return (
    <div style={{ background: colors[color], borderRadius: 12, padding: 20, border: '1px solid rgba(255,255,255,0.06)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 15 }}>
        <div style={{ fontSize: 28, color: glowColors[color].color, textShadow: glowColors[color].shadow }}>{icon}</div>
        <div>
          <div style={{ fontSize: 28, fontWeight: 700 }}>{value?.toLocaleString() || 0}</div>
          <div style={{ fontSize: 13, color: 'var(--text-gray)' }}>{label}</div>
        </div>
      </div>
    </div>
  );
}

function PluginModal({ plugin, token, categories, onClose, onSave }) {
  const [form, setForm] = useState({
    name: plugin?.name || '',
    short_description: plugin?.short_description || '',
    description: plugin?.description || '',
    category: plugin?.category || 'general',
    type: plugin?.type || 'plugin',
    price: plugin?.price || 0,
    mc_versions: plugin?.mc_versions || '1.20.x',
    images: plugin?.images || [],
    logo: plugin?.logo || '',
    download_url: plugin?.download_url || '',
    dependencies: plugin?.dependencies || [],
    download_method: plugin?.download_url ? 'link' : 'file',
    uploaded_file: null
  });
  const [uploading, setUploading] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [saving, setSaving] = useState(false);

  const currentCategories = categories[form.type] || [];

  const addDependency = () => {
    setForm({
      ...form,
      dependencies: [...form.dependencies, { name: '', type: 'plugin', required: true }]
    });
  };

  const updateDependency = (index, field, value) => {
    const newDeps = [...form.dependencies];
    newDeps[index] = { ...newDeps[index], [field]: value };
    setForm({ ...form, dependencies: newDeps });
  };

  const removeDependency = (index) => {
    setForm({
      ...form,
      dependencies: form.dependencies.filter((_, i) => i !== index)
    });
  };

  // Resize image to 1080x1920 ratio
  const resizeImage = (file, targetWidth = 1080, targetHeight = 1920) => {
    return new Promise((resolve) => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const img = new Image();
      
      img.onload = () => {
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        
        // Calculate scaling to maintain aspect ratio
        const scale = Math.max(targetWidth / img.width, targetHeight / img.height);
        const scaledWidth = img.width * scale;
        const scaledHeight = img.height * scale;
        
        // Center the image
        const x = (targetWidth - scaledWidth) / 2;
        const y = (targetHeight - scaledHeight) / 2;
        
        // Fill background with dark color
        ctx.fillStyle = '#1a1a1a';
        ctx.fillRect(0, 0, targetWidth, targetHeight);
        
        // Draw the image
        ctx.drawImage(img, x, y, scaledWidth, scaledHeight);
        
        canvas.toBlob(resolve, 'image/jpeg', 0.9);
      };
      
      img.src = URL.createObjectURL(file);
    });
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploading(true);
    
    try {
      // Resize image to 1080x1920
      const resizedBlob = await resizeImage(file);
      const formData = new FormData();
      formData.append('image', resizedBlob, 'preview.jpg');

      const res = await fetch('/api/admin/upload/image', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData
      });
      const data = await res.json();
      if (data.url) {
        setForm({ ...form, images: [...form.images, data.url] });
        toast.success('Preview uploaded (1080x1920)');
      }
    } catch (error) {
      toast.error('Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleLogoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploadingLogo(true);
    
    try {
      // Resize logo to square 512x512
      const resizedBlob = await resizeImage(file, 512, 512);
      const formData = new FormData();
      formData.append('image', resizedBlob, 'logo.jpg');

      const res = await fetch('/api/admin/upload/image', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData
      });
      const data = await res.json();
      if (data.url) {
        setForm({ ...form, logo: data.url });
        toast.success('Logo uploaded (512x512)');
      }
    } catch (error) {
      toast.error('Logo upload failed');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    // Check file size (limit to 10MB for Cloudinary Free plan)
    const maxSize = 10 * 1024 * 1024; // 10MB
    if (file.size > maxSize) {
      toast.error(`File size must be less than 10MB (Cloudinary Free plan limit). Your file is ${(file.size / 1024 / 1024).toFixed(1)}MB. Use external link instead.`);
      return;
    }
    
    setUploadingFile(true);
    
    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch('/api/admin/upload/file', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData
      });
      const data = await res.json();
      if (data.url) {
        setForm({ 
          ...form, 
          uploaded_file: { name: file.name, size: file.size, url: data.url },
          download_url: data.url 
        });
        toast.success('File uploaded successfully');
      } else {
        toast.error(data.error || 'Upload failed');
      }
    } catch (error) {
      toast.error('File upload failed');
    } finally {
      setUploadingFile(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    
    // Validate required fields
    if (!form.name || form.name.trim() === '') {
      toast.error('Plugin name is required');
      return;
    }
    
    // Validate download method
    if (form.download_method === 'link' && !form.download_url) {
      toast.error('Please enter a download link or upload a file');
      return;
    }
    if (form.download_method === 'file' && !form.uploaded_file && !form.download_url) {
      toast.error('Please upload a file or enter a download link');
      return;
    }
    
    setSaving(true);
    try {
      // Prepare form data with filename if uploaded file exists
      const submitData = { ...form };
      if (form.uploaded_file) {
        submitData.uploaded_file = {
          name: form.uploaded_file.name,
          size: form.uploaded_file.size,
          url: form.uploaded_file.url
        };
      }
      
      const url = plugin ? `/api/admin/plugins/${plugin.id}` : '/api/admin/plugins';
      const res = await fetch(url, {
        method: plugin ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(submitData)
      });
      
      const data = await res.json();
      
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save plugin');
      }
      
      toast.success(plugin ? 'Plugin updated successfully!' : 'Plugin created successfully!');
      onSave();
    } catch (error) {
      console.error('Save error:', error);
      toast.error(error.message || 'Failed to save plugin');
    } finally {
      setSaving(false);
    }
  };

  const handleModalClick = (e) => e.stopPropagation();
  const handleOverlayClick = (e) => { 
    // Prevent closing by clicking outside - only cross button can close
    e.stopPropagation(); 
  };

  return (
    <div className="modal-overlay" onClick={handleOverlayClick}>
      <div className="modal modal-lg" onClick={handleModalClick}>
        <div className="modal-header">
          <h2 className="modal-title">{plugin ? 'Edit' : 'Add New'}</h2>
          <button onClick={onClose} className="modal-close" type="button">&times;</button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Type</label>
              <select className="input" value={form.type} onChange={e => setForm({ ...form, type: e.target.value, category: (categories[e.target.value]?.[0]?.slug || 'general') })} onClick={e => e.stopPropagation()}>
                <option value="plugin">◈ Plugin</option>
                <option value="mod">⚙ Mod</option>
                <option value="texturepack">◆ Texture Pack</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Category</label>
              <select className="input" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} onClick={e => e.stopPropagation()}>
                {currentCategories.length > 0 ? currentCategories.map(c => <option key={c.id || c.slug} value={c.slug}>{c.name}</option>) : <option value="general">General</option>}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Name</label>
            <input className="input" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} onClick={e => e.stopPropagation()} required />
          </div>

          <div className="form-group">
            <label className="form-label">Short Description</label>
            <input className="input" value={form.short_description} onChange={e => setForm({ ...form, short_description: e.target.value })} onClick={e => e.stopPropagation()} />
          </div>

          <div className="form-group">
            <label className="form-label">Full Description</label>
            <textarea className="input" rows={3} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} onClick={e => e.stopPropagation()} />
          </div>

          <div className="form-group">
            <label className="form-label">Download Method</label>
            <div style={{ display: 'flex', gap: 12, marginBottom: 12 }}>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); setForm({ ...form, download_method: 'link' }); }}
                className={`btn ${form.download_method === 'link' ? 'btn-primary' : 'btn-secondary'} btn-small`}
              >
                External Link
              </button>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); setForm({ ...form, download_method: 'file' }); }}
                className={`btn ${form.download_method === 'file' ? 'btn-primary' : 'btn-secondary'} btn-small`}
              >
                Direct Upload
              </button>
            </div>
            
            {form.download_method === 'link' ? (
              <input 
                className="input" 
                placeholder="https://example.com/file.jar" 
                value={form.download_url} 
                onChange={e => setForm({ ...form, download_url: e.target.value })} 
                onClick={e => e.stopPropagation()} 
              />
            ) : (
              <div>
                {form.uploaded_file ? (
                  <div style={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: 12, 
                    padding: 12, 
                    background: 'rgba(34, 197, 94, 0.1)', 
                    border: '1px solid rgba(34, 197, 94, 0.2)', 
                    borderRadius: 8 
                  }}>
                    <span style={{ color: 'var(--success)' }}>✓</span>
                    <span style={{ flex: 1 }}>{form.uploaded_file.name}</span>
                    <span style={{ fontSize: 12, color: 'var(--text-gray)' }}>
                      {(form.uploaded_file.size / 1024).toFixed(1)} KB
                    </span>
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); setForm({ ...form, uploaded_file: null }); }}
                      style={{ 
                        background: 'var(--danger)', 
                        border: 'none', 
                        borderRadius: 4, 
                        color: '#fff', 
                        cursor: 'pointer', 
                        padding: '4px 8px',
                        fontSize: 12
                      }}
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <label style={{ 
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    padding: '40px 20px',
                    border: '2px dashed rgba(255,255,255,0.2)',
                    borderRadius: 8,
                    cursor: 'pointer',
                    background: 'rgba(255,255,255,0.02)',
                    transition: 'all 0.2s'
                  }} onClick={e => e.stopPropagation()}>
                    <input 
                      type="file" 
                      accept=".jar,.zip,.rar,.7z" 
                      style={{ display: 'none' }} 
                      onChange={handleFileUpload} 
                    />
                    {uploadingFile ? (
                      <>
                        <div className="spinner" style={{ width: 20, height: 20 }}></div>
                        <span>Uploading...</span>
                      </>
                    ) : (
                      <>
                        <span style={{ fontSize: 24 }}>↑</span>
                        <span>Click to upload file (.jar, .zip, .rar, .7z)</span>
                      </>
                    )}
                  </label>
                )}
                <p style={{ color: 'var(--text-gray)', fontSize: 12, marginTop: 8 }}>
                  Upload plugin files directly to the server. Supported formats: .jar, .zip, .rar, .7z<br/>
                  <strong>File size limit: 10MB</strong> (Cloudinary Free plan limit)
                </p>
              </div>
            )}
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Price (0 = free)</label>
              <input type="number" step="0.01" min="0" className="input" value={form.price} onChange={e => setForm({ ...form, price: parseFloat(e.target.value) || 0 })} onClick={e => e.stopPropagation()} />
            </div>
            <div className="form-group">
              <label className="form-label">MC Versions</label>
              <input className="input" value={form.mc_versions} onChange={e => setForm({ ...form, mc_versions: e.target.value })} onClick={e => e.stopPropagation()} />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Plugin Logo</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 15 }}>
              {form.logo ? (
                <div style={{ position: 'relative' }}>
                  <img src={form.logo} alt="Logo" style={{ width: 80, height: 80, objectFit: 'cover', borderRadius: 12, border: '2px solid rgba(255,255,255,0.1)' }} />
                  <button type="button" onClick={(e) => { e.stopPropagation(); setForm({ ...form, logo: '' }); }}
                    style={{ position: 'absolute', top: -8, right: -8, background: 'var(--danger)', borderRadius: '50%', width: 24, height: 24, border: 'none', cursor: 'pointer', color: '#fff', fontSize: 14 }}>×</button>
                </div>
              ) : (
                <div style={{ width: 80, height: 80, border: '2px dashed rgba(255,255,255,0.2)', borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-gray)' }}>
                  No Logo
                </div>
              )}
              <label style={{ 
                padding: '10px 16px', 
                background: 'var(--accent-blue)', 
                borderRadius: 8, 
                cursor: 'pointer', 
                fontSize: 14,
                border: 'none',
                color: '#fff'
              }} onClick={e => e.stopPropagation()}>
                <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handleLogoUpload} />
                {uploadingLogo ? 'Uploading...' : 'Upload Logo'}
              </label>
            </div>
            <p style={{ color: 'var(--text-gray)', fontSize: 12, marginTop: 8 }}>
              Logo will be resized to 512x512 pixels
            </p>
          </div>

          <div className="form-group">
            <label className="form-label">Preview Images (1080x1920)</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
              {form.images.map((img, i) => (
                <div key={i} style={{ position: 'relative' }}>
                  <img src={img} alt="" style={{ width: 70, height: 125, objectFit: 'cover', borderRadius: 8, border: '1px solid rgba(255,255,255,0.1)' }} />
                  <button type="button" onClick={(e) => { e.stopPropagation(); setForm({ ...form, images: form.images.filter((_, idx) => idx !== i) }); }}
                    style={{ position: 'absolute', top: -6, right: -6, background: 'var(--danger)', borderRadius: '50%', width: 20, height: 20, border: 'none', cursor: 'pointer', color: '#fff', fontSize: 12 }}>×</button>
                </div>
              ))}
              <label style={{ 
                width: 70, 
                height: 125, 
                border: '2px dashed rgba(255,255,255,0.1)', 
                borderRadius: 8, 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'center', 
                cursor: 'pointer',
                flexDirection: 'column',
                gap: 4,
                fontSize: 12,
                color: 'var(--text-gray)'
              }} onClick={e => e.stopPropagation()}>
                <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handleImageUpload} />
                {uploading ? <div className="spinner" style={{ width: 20, height: 20 }}></div> : (
                  <>
                    <span style={{ fontSize: 20 }}>+</span>
                    <span>Add</span>
                  </>
                )}
              </label>
            </div>
            <p style={{ color: 'var(--text-gray)', fontSize: 12, marginTop: 8 }}>
              Images will be resized to 1080x1920 ratio (mobile format)
            </p>
          </div>

          {/* Dependencies Section */}
          <div className="form-group">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <label className="form-label">Dependencies</label>
              <button 
                type="button" 
                onClick={(e) => { e.stopPropagation(); addDependency(); }}
                className="btn btn-secondary btn-small"
              >
                + Add Dependency
              </button>
            </div>
            {form.dependencies.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {form.dependencies.map((dep, index) => (
                  <div key={index} style={{ 
                    display: 'flex', 
                    gap: 12, 
                    alignItems: 'center',
                    padding: 12,
                    background: 'rgba(255,255,255,0.02)',
                    borderRadius: 8,
                    border: '1px solid rgba(255,255,255,0.06)'
                  }}>
                    <input
                      type="text"
                      placeholder="Dependency name (e.g., Vault, WorldEdit)"
                      value={dep.name}
                      onChange={(e) => { e.stopPropagation(); updateDependency(index, 'name', e.target.value); }}
                      className="input"
                      style={{ flex: 1 }}
                    />
                    <select
                      value={dep.type}
                      onChange={(e) => { e.stopPropagation(); updateDependency(index, 'type', e.target.value); }}
                      className="input"
                      style={{ width: 120 }}
                    >
                      <option value="plugin">Plugin</option>
                      <option value="mod">Mod</option>
                      <option value="library">Library</option>
                    </select>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={dep.required}
                        onChange={(e) => { e.stopPropagation(); updateDependency(index, 'required', e.target.checked); }}
                        style={{ cursor: 'pointer' }}
                      />
                      Required
                    </label>
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); removeDependency(index); }}
                      style={{
                        background: 'var(--danger)',
                        border: 'none',
                        borderRadius: 6,
                        width: 28,
                        height: 28,
                        color: '#fff',
                        cursor: 'pointer',
                        fontSize: 14
                      }}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ color: 'var(--text-gray)', fontSize: 14, fontStyle: 'italic' }}>
                No dependencies. Click "Add Dependency" to add required plugins or mods.
              </p>
            )}
          </div>

          <div style={{ display: 'flex', gap: 12, marginTop: 20 }}>
            <button type="button" onClick={onClose} className="btn btn-secondary" style={{ flex: 1 }}>Cancel</button>
            <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={saving}>
              {saving ? 'Saving...' : (plugin ? 'Update' : 'Create')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function VersionModal({ plugin, token, onClose, onSave }) {
  const [form, setForm] = useState({ version: '', changelog: '', update_type: 'patch', download_url: '' });
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!form.download_url) { toast.error('Enter download link'); return; }
    setSaving(true);

    try {
      const res = await fetch(`/api/admin/plugins/${plugin.id}/versions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(form)
      });
      if (!res.ok) throw new Error('Failed');
      toast.success('Version added!');
      onSave();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  const handleModalClick = (e) => e.stopPropagation();
  const handleOverlayClick = (e) => { 
    // Prevent closing by clicking outside - only cross button can close
    e.stopPropagation(); 
  };

  return (
    <div className="modal-overlay" onClick={handleOverlayClick}>
      <div className="modal" onClick={handleModalClick}>
        <div className="modal-header">
          <h2 className="modal-title">Add Version</h2>
          <button onClick={onClose} className="modal-close" type="button">&times;</button>
        </div>

        <p style={{ color: 'var(--text-gray)', marginBottom: 20 }}>
          For <span style={{ color: '#fff', fontWeight: 600 }}>{plugin.name}</span> (current: v{plugin.current_version})
        </p>

        <form onSubmit={handleSubmit}>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Version</label>
              <input className="input" placeholder="1.2.0" value={form.version} onChange={e => setForm({ ...form, version: e.target.value })} onClick={e => e.stopPropagation()} required />
            </div>
            <div className="form-group">
              <label className="form-label">Type</label>
              <select className="input" value={form.update_type} onChange={e => setForm({ ...form, update_type: e.target.value })} onClick={e => e.stopPropagation()}>
                <option value="major">▲ Major</option>
                <option value="minor">◆ Minor</option>
                <option value="patch">◇ Patch</option>
                <option value="hotfix">◈ Hotfix</option>
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Download Link</label>
            <input className="input" placeholder="https://example.com/file.jar" value={form.download_url} onChange={e => setForm({ ...form, download_url: e.target.value })} onClick={e => e.stopPropagation()} required />
          </div>

          <div className="form-group">
            <label className="form-label">Changelog</label>
            <textarea className="input" rows={3} placeholder="What's new..." value={form.changelog} onChange={e => setForm({ ...form, changelog: e.target.value })} onClick={e => e.stopPropagation()} />
          </div>

          <div style={{ display: 'flex', gap: 12, marginTop: 20 }}>
            <button type="button" onClick={onClose} className="btn btn-secondary" style={{ flex: 1 }}>Cancel</button>
            <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={saving}>
              {saving ? 'Adding...' : 'Add Version'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function CategoryModal({ category, token, onClose, onSave }) {
  const [form, setForm] = useState({
    name: category?.name || '',
    slug: category?.slug || '',
    icon: category?.icon || '◈',
    type: category?.type || 'plugin'
  });
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    setSaving(true);

    try {
      const url = category ? `/api/admin/categories/${category.id}` : '/api/admin/categories';
      const res = await fetch(url, {
        method: category ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(form)
      });
      if (!res.ok) throw new Error('Failed');
      toast.success(category ? 'Updated!' : 'Created!');
      onSave();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  const handleModalClick = (e) => e.stopPropagation();

  const icons = ['◈', '◆', '⬡', '⬢', '▣', '◉', '⚙', '⚡', '✦', '⛊', '⚔', '▲', '◇'];

  return (
    <div className="modal-overlay">
      <div className="modal" onClick={handleModalClick}>
        <div className="modal-header">
          <h2 className="modal-title">{category ? 'Edit Category' : 'Add Category'}</h2>
          <button onClick={onClose} className="modal-close" type="button">&times;</button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Type</label>
            <select className="input" value={form.type} onChange={e => setForm({ ...form, type: e.target.value })} onClick={e => e.stopPropagation()} disabled={!!category}>
              <option value="plugin">Plugin</option>
              <option value="mod">Mod</option>
              <option value="texturepack">Texture Pack</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Name</label>
            <input className="input" value={form.name} onChange={e => setForm({ ...form, name: e.target.value, slug: e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-') })} onClick={e => e.stopPropagation()} required />
          </div>

          <div className="form-group">
            <label className="form-label">Slug</label>
            <input className="input" value={form.slug} onChange={e => setForm({ ...form, slug: e.target.value })} onClick={e => e.stopPropagation()} required />
          </div>

          <div className="form-group">
            <label className="form-label">Icon</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
              {icons.map(icon => (
                <button
                  key={icon}
                  type="button"
                  onClick={(e) => { e.stopPropagation(); setForm({ ...form, icon }); }}
                  style={{
                    width: 40,
                    height: 40,
                    border: form.icon === icon ? '2px solid var(--accent-cyan)' : '1px solid rgba(255,255,255,0.1)',
                    borderRadius: 8,
                    background: form.icon === icon ? 'rgba(34, 211, 238, 0.1)' : 'rgba(255,255,255,0.03)',
                    color: 'var(--accent-cyan)',
                    fontSize: 18,
                    cursor: 'pointer',
                    textShadow: '0 0 10px var(--accent-cyan)'
                  }}
                >
                  {icon}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 12, marginTop: 20 }}>
            <button type="button" onClick={onClose} className="btn btn-secondary" style={{ flex: 1 }}>Cancel</button>
            <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={saving}>
              {saving ? 'Saving...' : (category ? 'Update' : 'Create')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function WebhooksManager({ token }) {
  const [webhooks, setWebhooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingWebhook, setEditingWebhook] = useState(null);

  useEffect(() => {
    fetchWebhooks();
  }, []);

  const fetchWebhooks = async () => {
    try {
      const res = await fetch('/api/admin/webhooks', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setWebhooks(data.webhooks || []);
      }
    } catch (error) {
      console.error('Failed to fetch webhooks:', error);
    } finally {
      setLoading(false);
    }
  };

  const deleteWebhook = async (id) => {
    if (!confirm('Delete this webhook?')) return;
    try {
      await fetch(`/api/admin/webhooks/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Webhook deleted');
      fetchWebhooks();
    } catch (error) {
      toast.error('Failed to delete webhook');
    }
  };

  const testWebhook = async (id) => {
    try {
      const res = await fetch(`/api/admin/webhooks/${id}/test`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        toast.success('Test notification sent!');
      } else {
        toast.error(data.error || 'Failed to send test');
      }
    } catch (error) {
      toast.error('Failed to test webhook');
    }
  };

  const webhookTypes = [
    { id: 'plugin', name: 'Plugins', icon: '◈', color: 'blue' },
    { id: 'mod', name: 'Mods', icon: '⚙', color: 'purple' },
    { id: 'texturepack', name: 'Texture Packs', icon: '▣', color: 'cyan' },
    { id: 'reviews', name: 'Reviews', icon: '★', color: 'yellow' }
  ];

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '200px' }}>
        <div className="spinner"></div>
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 700, marginBottom: 4 }}>Discord Webhooks</h1>
          <p style={{ color: 'var(--text-gray)', fontSize: 14 }}>
            Configure separate webhooks for different resource types and reviews
          </p>
        </div>
        <button 
          onClick={() => { setEditingWebhook(null); setShowModal(true); }}
          className="btn btn-primary"
        >
          + Add Webhook
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 20 }}>
        {webhookTypes.map(type => {
          const webhook = webhooks.find(w => w.type === type.id);
          return (
            <div key={type.id} style={{
              background: 'var(--bg-card)',
              border: '1px solid rgba(255,255,255,0.06)',
              borderRadius: 12,
              padding: 20
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                <span style={{ 
                  fontSize: 24, 
                  color: `var(--accent-${type.color})`,
                  textShadow: `0 0 10px var(--accent-${type.color})`
                }}>
                  {type.icon}
                </span>
                <div>
                  <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 2 }}>{type.name}</h3>
                  <p style={{ color: 'var(--text-gray)', fontSize: 12 }}>
                    {webhook ? 'Configured' : 'Not configured'}
                  </p>
                </div>
              </div>

              {webhook ? (
                <div>
                  <div style={{ 
                    background: 'rgba(255,255,255,0.02)', 
                    borderRadius: 8, 
                    padding: 12, 
                    marginBottom: 12,
                    fontSize: 12,
                    color: 'var(--text-gray)',
                    wordBreak: 'break-all'
                  }}>
                    {webhook.webhook_url.substring(0, 50)}...
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      onClick={() => { setEditingWebhook(webhook); setShowModal(true); }}
                      className="btn btn-secondary btn-small"
                      style={{ flex: 1 }}
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => testWebhook(webhook.id)}
                      className="btn btn-secondary btn-small"
                    >
                      Test
                    </button>
                    <button
                      onClick={() => deleteWebhook(webhook.id)}
                      className="btn btn-danger btn-small"
                    >
                      ×
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => { 
                    setEditingWebhook({ type: type.id, webhook_url: '', enabled: true }); 
                    setShowModal(true); 
                  }}
                  className="btn btn-primary btn-small"
                  style={{ width: '100%' }}
                >
                  Configure Webhook
                </button>
              )}
            </div>
          );
        })}
      </div>

      {showModal && (
        <WebhookModal
          webhook={editingWebhook}
          token={token}
          onClose={() => setShowModal(false)}
          onSave={() => { setShowModal(false); fetchWebhooks(); }}
        />
      )}
    </div>
  );
}

function WebhookModal({ webhook, token, onClose, onSave }) {
  const [form, setForm] = useState({
    type: webhook?.type || 'plugin',
    webhook_url: webhook?.webhook_url || '',
    enabled: webhook?.enabled !== false
  });
  const [saving, setSaving] = useState(false);

  const webhookTypes = [
    { id: 'plugin', name: 'Plugins' },
    { id: 'mod', name: 'Mods' },
    { id: 'texturepack', name: 'Texture Packs' },
    { id: 'reviews', name: 'Reviews' }
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);

    try {
      const res = await fetch('/api/admin/webhooks', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(form)
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to save webhook');
      }

      toast.success('Webhook saved successfully!');
      onSave();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={(e) => { e.stopPropagation(); }}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">
            {webhook?.id ? 'Edit Webhook' : 'Add Webhook'}
          </h2>
          <button onClick={onClose} className="modal-close" type="button">&times;</button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Type</label>
            <select 
              className="input" 
              value={form.type} 
              onChange={(e) => setForm({ ...form, type: e.target.value })}
              disabled={!!webhook?.id}
            >
              {webhookTypes.map(type => (
                <option key={type.id} value={type.id}>{type.name}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Discord Webhook URL</label>
            <input
              type="url"
              className="input"
              placeholder="https://discord.com/api/webhooks/..."
              value={form.webhook_url}
              onChange={(e) => setForm({ ...form, webhook_url: e.target.value })}
              required
            />
            <p style={{ color: 'var(--text-gray)', fontSize: 12, marginTop: 4 }}>
              Create a webhook in your Discord server: Server Settings → Integrations → Webhooks
            </p>
          </div>

          <div className="form-group">
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={form.enabled}
                onChange={(e) => setForm({ ...form, enabled: e.target.checked })}
              />
              <span className="form-label" style={{ margin: 0 }}>Enabled</span>
            </label>
          </div>

          <div style={{ display: 'flex', gap: 12, marginTop: 20 }}>
            <button type="button" onClick={onClose} className="btn btn-secondary" style={{ flex: 1 }}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={saving}>
              {saving ? 'Saving...' : 'Save Webhook'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}