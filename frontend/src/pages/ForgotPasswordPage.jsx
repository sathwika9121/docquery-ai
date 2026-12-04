import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import BrandLogo from '../components/BrandLogo';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [step, setStep] = useState(1);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const requestReset = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const res = await api.post('/api/auth/forgot-password', { email });
      setMessage(res.data.message);
      if (res.data.resetToken) setToken(res.data.resetToken);
      setStep(2);
    } catch (err) {
      setError(err.response?.data?.message || 'Request failed');
    }
  };

  const completeReset = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const res = await api.post('/api/auth/reset-password', { token, newPassword });
      setMessage(res.data.message);
      setStep(3);
    } catch (err) {
      setError(err.response?.data?.message || 'Reset failed');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-950 via-blue-950 to-violet-950 p-4">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-8">
        <BrandLogo />
        <h1 className="mt-6 text-2xl font-extrabold">Password Recovery</h1>
        {message && <div className="mt-3 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-xs">{message}</div>}
        {error && <div className="mt-3 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 text-xs">{error}</div>}

        {step === 1 && (
          <form onSubmit={requestReset} className="mt-4 space-y-4">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your registered work email"
              className="w-full px-4 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
            <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm">
              Generate Reset Token
            </button>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={completeReset} className="mt-4 space-y-4">
            <input
              type="text"
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Reset Token"
              className="w-full px-4 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
            <input
              type="password"
              minLength={8}
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New Password (min 8 chars)"
              className="w-full px-4 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
            <button type="submit" className="w-full py-2.5 rounded-xl bg-violet-600 text-white font-bold text-sm">
              Reset Password
            </button>
          </form>
        )}

        <div className="mt-5 text-center">
          <Link to="/login" className="text-xs font-bold text-blue-600 hover:underline">
            Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
