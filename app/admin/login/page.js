'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';

export default function AdminLoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [form, setForm] = useState({ username: '', password: '' });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form)
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Login failed');

      if (!data.user.is_admin) {
        throw new Error('Access denied. Admin only.');
      }

      login(data.user, data.token);
      toast.success('Welcome back, Admin!');
      router.push('/admin');
    } catch (error) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ 
      minHeight: '100vh', 
      display: 'flex', 
      alignItems: 'center', 
      justifyContent: 'center',
      padding: 20
    }}>
      <div style={{ 
        background: 'var(--bg-card)', 
        borderRadius: 16, 
        padding: 40,
        width: '100%',
        maxWidth: 400,
        border: '1px solid rgba(255,255,255,0.06)',
        boxShadow: '0 0 60px rgba(59, 130, 246, 0.1)'
      }}>
        <div style={{ textAlign: 'center', marginBottom: 30 }}>
          <div style={{ 
            width: 60, 
            height: 60, 
            margin: '0 auto 16px',
            borderRadius: 12,
            overflow: 'hidden',
            boxShadow: '0 0 30px rgba(59, 130, 246, 0.5)'
          }}>
            <img src="/logo.jpg" alt="Logo" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          </div>
          <h1 style={{ fontSize: 24, fontWeight: 700, marginBottom: 8 }}>Admin Login</h1>
          <p style={{ color: 'var(--text-gray)', fontSize: 14 }}>Sign in to access the admin panel</p>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Username</label>
            <input
              type="text"
              className="input"
              placeholder="Enter username"
              value={form.username}
              onChange={e => setForm({ ...form, username: e.target.value })}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Password</label>
            <input
              type="password"
              className="input"
              placeholder="Enter password"
              value={form.password}
              onChange={e => setForm({ ...form, password: e.target.value })}
              required
            />
          </div>

          <button 
            type="submit" 
            className="btn btn-primary" 
            style={{ width: '100%', marginTop: 8, padding: '14px 20px' }} 
            disabled={loading}
          >
            {loading ? 'Signing in...' : 'Sign in to Admin'}
          </button>
        </form>

        <p style={{ textAlign: 'center', color: 'var(--text-gray)', marginTop: 24, fontSize: 13 }}>
          <a href="/" style={{ color: 'var(--accent-light)' }}>← Back to home</a>
        </p>
      </div>
    </div>
  );
}
