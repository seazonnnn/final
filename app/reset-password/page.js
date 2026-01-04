'use client';
import { useEffect, useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import toast from 'react-hot-toast';

function ResetPasswordContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get('token');
  
  const [loading, setLoading] = useState(true);
  const [valid, setValid] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }

    // Verify token
    fetch(`/api/auth/verify-reset-token?token=${token}`)
      .then(res => res.json())
      .then(data => {
        setValid(data.valid);
        setEmail(data.email || '');
        setLoading(false);
      })
      .catch(() => {
        setValid(false);
        setLoading(false);
      });
  }, [token]);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (password !== confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }

    if (password.length < 6) {
      toast.error('Password must be at least 6 characters');
      return;
    }

    setSubmitting(true);

    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setSuccess(true);
      toast.success('Password reset successfully!');
      
      // Redirect to home after 2 seconds
      setTimeout(() => router.push('/'), 2000);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
        <div className="spinner"></div>
      </div>
    );
  }

  if (!token) {
    return (
      <div style={{ maxWidth: 400, margin: '80px auto', padding: '0 20px', textAlign: 'center' }}>
        <div style={{ fontSize: 48, marginBottom: 20 }}>◆</div>
        <h1 style={{ fontSize: 24, fontWeight: 700, marginBottom: 16 }}>Invalid Link</h1>
        <p style={{ color: 'var(--text-gray)', marginBottom: 24 }}>
          No reset token provided. Please request a new password reset link.
        </p>
        <Link href="/" className="btn btn-primary">Go Home</Link>
      </div>
    );
  }

  if (!valid) {
    return (
      <div style={{ maxWidth: 400, margin: '80px auto', padding: '0 20px', textAlign: 'center' }}>
        <div style={{ fontSize: 48, marginBottom: 20 }}>⏰</div>
        <h1 style={{ fontSize: 24, fontWeight: 700, marginBottom: 16 }}>Link Expired</h1>
        <p style={{ color: 'var(--text-gray)', marginBottom: 24 }}>
          This password reset link has expired or is invalid. Please request a new one.
        </p>
        <Link href="/" className="btn btn-primary">Go Home</Link>
      </div>
    );
  }

  if (success) {
    return (
      <div style={{ maxWidth: 400, margin: '80px auto', padding: '0 20px', textAlign: 'center' }}>
        <div style={{ fontSize: 48, marginBottom: 20 }}>✅</div>
        <h1 style={{ fontSize: 24, fontWeight: 700, marginBottom: 16 }}>Password Reset!</h1>
        <p style={{ color: 'var(--text-gray)', marginBottom: 24 }}>
          Your password has been reset successfully. Redirecting...
        </p>
        <Link href="/" className="btn btn-primary">Go Home</Link>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 400, margin: '80px auto', padding: '0 20px' }}>
      <div style={{ background: 'var(--bg-card)', borderRadius: 16, padding: 30, border: '1px solid rgba(255,255,255,0.06)' }}>
        <h1 style={{ fontSize: 24, fontWeight: 700, marginBottom: 8, textAlign: 'center' }}>Reset Password</h1>
        <p style={{ color: 'var(--text-gray)', marginBottom: 24, textAlign: 'center', fontSize: 14 }}>
          Enter a new password for {email}
        </p>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">New Password</label>
            <input
              type="password"
              className="input"
              placeholder="Enter new password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              minLength={6}
              autoComplete="new-password"
            />
          </div>

          <div className="form-group">
            <label className="form-label">Confirm Password</label>
            <input
              type="password"
              className="input"
              placeholder="Confirm new password"
              value={confirmPassword}
              onChange={e => setConfirmPassword(e.target.value)}
              required
              minLength={6}
              autoComplete="new-password"
            />
          </div>

          <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: 8 }} disabled={submitting}>
            {submitting ? 'Resetting...' : 'Reset Password'}
          </button>
        </form>

        <p style={{ textAlign: 'center', marginTop: 20 }}>
          <Link href="/" style={{ color: 'var(--accent-light)', fontSize: 14 }}>← Back to Home</Link>
        </p>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
        <div className="spinner"></div>
      </div>
    }>
      <ResetPasswordContent />
    </Suspense>
  );
}
