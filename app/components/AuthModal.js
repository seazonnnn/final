'use client';
import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

// Google Client ID - Replace with your own from Google Cloud Console
const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '';

export default function AuthModal({ mode: initialMode, onClose, onSwitch, message }) {
  const { login } = useAuth();
  const [mode, setMode] = useState(initialMode); // 'login', 'register', 'forgot', 'reset-sent'
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ username: '', email: '', password: '' });
  const [googleLoaded, setGoogleLoaded] = useState(false);

  // Load Google Sign In script
  useEffect(() => {
    if (GOOGLE_CLIENT_ID && !window.google) {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = () => setGoogleLoaded(true);
      document.body.appendChild(script);
    } else if (window.google) {
      setGoogleLoaded(true);
    }
  }, []);

  // Initialize Google Sign In button
  useEffect(() => {
    if (googleLoaded && GOOGLE_CLIENT_ID && window.google) {
      try {
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: handleGoogleResponse,
        });
      } catch (e) {
        console.log('Google init error:', e);
      }
    }
  }, [googleLoaded, mode]);

  const handleGoogleResponse = async (response) => {
    setLoading(true);
    try {
      const res = await fetch('/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential: response.credential })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Google sign in failed');

      login(data.user, data.token);
      toast.success('Welcome!');
      onClose();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleClick = () => {
    if (window.google && GOOGLE_CLIENT_ID) {
      window.google.accounts.id.prompt();
    } else {
      toast.error('Google Sign In not configured');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    setLoading(true);

    try {
      if (mode === 'forgot') {
        const res = await fetch('/api/auth/forgot-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: form.email })
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.error);

        // Show the reset token for development
        if (data.token) {
          toast.success('Reset link generated! Check console.');
          console.log('◈ Reset token:', data.token);
          console.log('◆ Reset URL:', data.resetUrl);
        }
        
        setMode('reset-sent');
        return;
      }

      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const body = mode === 'login' 
        ? { username: form.username, password: form.password }
        : form;

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Authentication failed');

      login(data.user, data.token);
      toast.success(mode === 'login' ? 'Welcome back!' : 'Account created!');
      onClose();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleModalClick = (e) => {
    e.stopPropagation();
  };

  const handleOverlayClick = (e) => {
    // Prevent closing by clicking outside - only cross button can close
    e.stopPropagation();
  };

  const switchMode = (newMode) => {
    setMode(newMode || (mode === 'login' ? 'register' : 'login'));
    setForm({ username: '', email: '', password: '' });
    if (onSwitch) onSwitch();
  };

  // Reset sent confirmation
  if (mode === 'reset-sent') {
    return (
      <div className="modal-overlay" onClick={handleOverlayClick}>
        <div className="modal auth-modal" onClick={handleModalClick}>
          <div className="modal-header">
            <h2 className="modal-title">Check Your Email</h2>
            <button onClick={onClose} className="modal-close" type="button">&times;</button>
          </div>

          <div style={{ textAlign: 'center', padding: '20px 0' }}>
            <div style={{ fontSize: 48, marginBottom: 20 }}>📧</div>
            <p style={{ color: 'var(--text-gray)', marginBottom: 20, lineHeight: 1.6 }}>
              If an account exists with that email, we've sent a password reset link.
            </p>
            <p style={{ color: 'var(--text-gray)', fontSize: 13, marginBottom: 20 }}>
              (In development mode, check the browser console for the reset link)
            </p>
            <button onClick={() => switchMode('login')} className="btn btn-primary" style={{ width: '100%' }}>
              Back to Sign In
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Forgot password form
  if (mode === 'forgot') {
    return (
      <div className="modal-overlay" onClick={handleOverlayClick}>
        <div className="modal auth-modal" onClick={handleModalClick}>
          <div className="modal-header">
            <h2 className="modal-title">Reset Password</h2>
            <button onClick={onClose} className="modal-close" type="button">&times;</button>
          </div>

          <p style={{ color: 'var(--text-gray)', marginBottom: 20, fontSize: 14 }}>
            Enter your email address and we'll send you a link to reset your password.
          </p>

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Email</label>
              <input
                type="email"
                className="input"
                placeholder="Enter your email"
                value={form.email}
                onChange={e => setForm({ ...form, email: e.target.value })}
                onClick={e => e.stopPropagation()}
                required
                autoComplete="email"
              />
            </div>

            <button type="submit" className="btn btn-primary btn-auth" disabled={loading}>
              {loading ? (
                <span className="btn-loading">
                  <span className="btn-spinner"></span>
                  Sending...
                </span>
              ) : 'Send Reset Link'}
            </button>
          </form>

          <p className="auth-switch">
            Remember your password?{' '}
            <button type="button" onClick={(e) => { e.stopPropagation(); switchMode('login'); }} className="auth-switch-btn">
              Sign in
            </button>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="modal-overlay" onClick={handleOverlayClick}>
      <div className="modal auth-modal" onClick={handleModalClick}>
        <div className="modal-header">
          <h2 className="modal-title">
            {mode === 'login' ? 'Welcome back' : 'Create account'}
          </h2>
          <button onClick={onClose} className="modal-close" type="button">&times;</button>
        </div>

        {message && (
          <div className="auth-message">
            <span className="auth-message-icon">◈</span>
            {message}
          </div>
        )}

        {/* Google Sign In Button */}
        <button 
          type="button" 
          onClick={handleGoogleClick}
          className="btn-google"
          disabled={loading}
        >
          <svg width="18" height="18" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
          </svg>
          Continue with Google
        </button>

        <div className="auth-divider">
          <span>or</span>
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
              onClick={e => e.stopPropagation()}
              required
              autoComplete="username"
            />
          </div>

          {mode === 'register' && (
            <div className="form-group form-group-animate">
              <label className="form-label">Email</label>
              <input
                type="email"
                className="input"
                placeholder="Enter email"
                value={form.email}
                onChange={e => setForm({ ...form, email: e.target.value })}
                onClick={e => e.stopPropagation()}
                required
                autoComplete="email"
              />
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Password</label>
            <input
              type="password"
              className="input"
              placeholder="Enter password"
              value={form.password}
              onChange={e => setForm({ ...form, password: e.target.value })}
              onClick={e => e.stopPropagation()}
              required
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            />
          </div>

          {mode === 'login' && (
            <div style={{ textAlign: 'right', marginBottom: 12 }}>
              <button 
                type="button" 
                onClick={(e) => { e.stopPropagation(); switchMode('forgot'); }}
                style={{ background: 'none', border: 'none', color: 'var(--accent-light)', fontSize: 13, cursor: 'pointer' }}
              >
                Forgot password?
              </button>
            </div>
          )}

          <button type="submit" className="btn btn-primary btn-auth" disabled={loading}>
            {loading ? (
              <span className="btn-loading">
                <span className="btn-spinner"></span>
                Please wait...
              </span>
            ) : (mode === 'login' ? 'Sign in' : 'Create account')}
          </button>
        </form>

        <p className="auth-switch">
          {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
          <button type="button" onClick={(e) => { e.stopPropagation(); switchMode(); }} className="auth-switch-btn">
            {mode === 'login' ? 'Sign up' : 'Sign in'}
          </button>
        </p>
      </div>
    </div>
  );
}
