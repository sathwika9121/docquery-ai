import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { User, Mail, Lock, Building2, Briefcase, Phone, Globe } from 'lucide-react';
import api from '../api/client';
import { useApp } from '../context/AppContext';
import BrandLogo from '../components/BrandLogo';

const NAME_REGEX = /^[A-Za-z ]+$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const COUNTRY_CODE_REGEX = /^\+?[0-9]{1,4}$/;
const PHONE_REGEX = /^[0-9]{7,15}$/;

export default function RegisterPage() {
  const navigate = useNavigate();
  const { reloadSession, showToast } = useApp();
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    countryCode: '+91',
    phoneNumber: '',
    password: '',
    department: 'Engineering',
    jobTitle: 'Software Engineer'
  });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);

  const validate = () => {
    const nextErrors = {};
    if (!form.fullName.trim() || !NAME_REGEX.test(form.fullName.trim())) {
      nextErrors.fullName = 'Full name must contain alphabets and spaces only (e.g. John Doe).';
    }
    if (!form.email.trim() || !EMAIL_REGEX.test(form.email.trim())) {
      nextErrors.email = 'Please enter a valid email address (e.g. john.doe@company.com).';
    }
    if (!form.countryCode.trim() || !COUNTRY_CODE_REGEX.test(form.countryCode.trim())) {
      nextErrors.countryCode = 'Country code must be numbers only (e.g. +1 or 91).';
    }
    if (!form.phoneNumber.trim() || !PHONE_REGEX.test(form.phoneNumber.trim())) {
      nextErrors.phoneNumber = 'Phone number must contain 7 to 15 digits only (e.g. 5550192834).';
    }
    if (!form.password || form.password.length < 8) {
      nextErrors.password = 'Password must be at least 8 characters long.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    if (!validate()) return;
    setLoading(true);
    try {
      const payload = {
        ...form,
        fullName: form.fullName.trim(),
        email: form.email.trim().toLowerCase(),
        countryCode: form.countryCode.trim(),
        phoneNumber: form.phoneNumber.trim()
      };
      const res = await api.post('/api/auth/register', payload);
      localStorage.setItem('docquery_token', res.data.token);
      await reloadSession();
      showToast('Employee account created!', 'success');
      navigate('/dashboard');
    } catch (err) {
      setServerError(err.response?.data?.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-950 via-blue-950 to-violet-950 p-4">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-8">
        <BrandLogo />
        <h1 className="mt-6 text-2xl font-extrabold text-slate-900 dark:text-white">Employee Registration</h1>
        <p className="text-sm text-slate-500 mt-1">All registered accounts operate with unified EMPLOYEE capabilities</p>

        {serverError && (
          <div className="mt-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs font-medium text-rose-600 dark:text-rose-300">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Full Name (Alphabets Only)</label>
            <div className="relative">
              <User className="h-4 w-4 absolute left-3.5 top-3 text-slate-400" />
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => {
                  const val = e.target.value.replace(/[^A-Za-z ]/g, '');
                  setForm({ ...form, fullName: val });
                  if (errors.fullName) setErrors({ ...errors, fullName: '' });
                }}
                placeholder="John Doe"
                className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            {errors.fullName && <p className="text-[11px] text-rose-600 mt-1">{errors.fullName}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Work Email</label>
            <div className="relative">
              <Mail className="h-4 w-4 absolute left-3.5 top-3 text-slate-400" />
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => {
                  setForm({ ...form, email: e.target.value });
                  if (errors.email) setErrors({ ...errors, email: '' });
                }}
                placeholder="john.doe@company.com"
                className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            {errors.email && <p className="text-[11px] text-rose-600 mt-1">{errors.email}</p>}
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Country Code</label>
              <div className="relative">
                <Globe className="h-3.5 w-3.5 absolute left-2.5 top-3 text-slate-400 pointer-events-none" />
                <select
                  value={form.countryCode}
                  onChange={(e) => {
                    setForm({ ...form, countryCode: e.target.value });
                    if (errors.countryCode) setErrors({ ...errors, countryCode: '' });
                  }}
                  className="w-full pl-8 pr-2 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  <option value="+91">+91 (India)</option>
                  <option value="+1">+1 (USA / Canada)</option>
                  <option value="+44">+44 (UK)</option>
                  <option value="+61">+61 (Australia)</option>
                  <option value="+971">+971 (UAE)</option>
                  <option value="+65">+65 (Singapore)</option>
                  <option value="+49">+49 (Germany)</option>
                  <option value="+33">+33 (France)</option>
                  <option value="+81">+81 (Japan)</option>
                </select>
              </div>
              {errors.countryCode && <p className="text-[10px] text-rose-600 mt-1">{errors.countryCode}</p>}
            </div>

            <div className="col-span-2">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Phone Number</label>
              <div className="relative">
                <Phone className="h-4 w-4 absolute left-3 top-3 text-slate-400" />
                <input
                  type="tel"
                  inputMode="numeric"
                  required
                  value={form.phoneNumber}
                  onChange={(e) => {
                    const val = e.target.value.replace(/[^0-9]/g, '');
                    setForm({ ...form, phoneNumber: val });
                    if (errors.phoneNumber) setErrors({ ...errors, phoneNumber: '' });
                  }}
                  placeholder="5550192834"
                  className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              {errors.phoneNumber && <p className="text-[11px] text-rose-600 mt-1">{errors.phoneNumber}</p>}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Department</label>
              <div className="relative">
                <Building2 className="h-4 w-4 absolute left-3 top-3 text-slate-400" />
                <input
                  type="text"
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                  className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Job Title</label>
              <div className="relative">
                <Briefcase className="h-4 w-4 absolute left-3 top-3 text-slate-400" />
                <input
                  type="text"
                  value={form.jobTitle}
                  onChange={(e) => setForm({ ...form, jobTitle: e.target.value })}
                  className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Password (min 8 chars)</label>
            <div className="relative">
              <Lock className="h-4 w-4 absolute left-3.5 top-3 text-slate-400" />
              <input
                type="password"
                minLength={8}
                required
                value={form.password}
                onChange={(e) => {
                  setForm({ ...form, password: e.target.value });
                  if (errors.password) setErrors({ ...errors, password: '' });
                }}
                placeholder="••••••••"
                className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            {errors.password && <p className="text-[11px] text-rose-600 mt-1">{errors.password}</p>}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white font-bold text-sm shadow-lg shadow-blue-600/25 hover:opacity-95 disabled:opacity-50"
          >
            {loading ? 'Creating Account...' : 'Create Employee Account'}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-slate-500">
          Already registered?{' '}
          <Link to="/login" className="font-bold text-blue-600 hover:underline">
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
