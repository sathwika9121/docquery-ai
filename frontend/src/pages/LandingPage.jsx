import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ShieldCheck, Sparkles, Globe, Mic, Share2, FileSearch } from 'lucide-react';
import BrandLogo from '../components/BrandLogo';

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-navy-900 to-slate-950 text-white">
      <header className="max-w-7xl mx-auto px-6 py-6 flex items-center justify-between">
        <BrandLogo />
        <div className="flex items-center gap-3">
          <Link to="/login" className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-300 hover:text-white">
            Sign In
          </Link>
          <Link
            to="/register"
            className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-blue-600 to-violet-600 hover:opacity-95 shadow-lg shadow-blue-600/30"
          >
            Employee Sign Up
          </Link>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 pt-16 pb-24 text-center">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-blue-500/10 border border-blue-400/20 text-blue-300 text-xs font-semibold mb-8">
          <Sparkles className="h-3.5 w-3.5" />
          Real-Time Semantic RAG · Multilingual · Voice-Enabled SaaS
        </div>

        <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight leading-tight max-w-4xl mx-auto">
          Your Company’s Knowledge,{' '}
          <span className="bg-gradient-to-r from-blue-400 via-indigo-400 to-violet-400 bg-clip-text text-transparent">
            Answered Instantly & Securely
          </span>
        </h1>

        <p className="mt-6 text-lg text-slate-300 max-w-2xl mx-auto leading-relaxed">
          Upload PDF, DOCX, and TXT files, share knowledge across employees with granular permissions, and ask questions in 13 languages using text or voice.
        </p>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
          <Link
            to="/register"
            className="inline-flex items-center gap-2 px-7 py-3.5 rounded-2xl bg-gradient-to-r from-blue-600 to-violet-600 font-bold text-sm shadow-xl shadow-blue-600/30 hover:scale-[1.02] transition"
          >
            Launch Employee Workspace <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            to="/login"
            className="px-7 py-3.5 rounded-2xl bg-white/5 border border-white/15 font-semibold text-sm hover:bg-white/10 transition"
          >
            Employee Login
          </Link>
        </div>

        <div className="mt-20 grid grid-cols-1 md:grid-cols-3 gap-6 text-left">
          {[
            {
              icon: FileSearch,
              title: 'Genuine Semantic RAG Pipeline',
              desc: 'Apache Tika extraction, intelligent chunking, dense vector embeddings, and cosine similarity search with exact source excerpts.'
            },
            {
              icon: Share2,
              title: 'Employee-to-Employee Sharing',
              desc: 'Granular VIEW, DOWNLOAD, and EDIT document permissions with instant revocation and real-time SSE notifications.'
            },
            {
              icon: Globe,
              title: '13 Languages + Voice Assistant',
              desc: 'Ask and listen in English, Telugu, Hindi, Tamil, Kannada, Malayalam, Marathi, Bengali, Gujarati, Urdu, Spanish, French, and German.'
            }
          ].map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="p-6 rounded-2xl bg-white/[0.04] border border-white/10 backdrop-blur-sm">
                <div className="h-11 w-11 rounded-xl bg-gradient-to-br from-blue-600/30 to-violet-600/30 border border-blue-400/20 flex items-center justify-center text-blue-300 mb-4">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-lg font-bold mb-2">{f.title}</h3>
                <p className="text-sm text-slate-400 leading-relaxed">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}
