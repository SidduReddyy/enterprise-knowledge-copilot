import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { motion } from 'framer-motion';
import { 
  Sparkles, 
  Lock, 
  Mail, 
  User, 
  AlertCircle, 
  ArrowRight,
  ShieldCheck,
  Database,
  Layers,
  Zap
} from 'lucide-react';

export default function RegisterPage() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await register(email, password, fullName);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to register account');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-cyber-950 flex relative overflow-hidden text-slate-100 selection:bg-cyan-500/30 selection:text-cyan-200">
      {/* Ambient background glows */}
      <div className="ambient-glow-1" />
      <div className="ambient-glow-2" />

      {/* Split Screen Layout */}
      <div className="flex-1 flex flex-col lg:flex-row w-full min-h-screen relative z-10">
        {/* Left Visual Brand Panel */}
        <div className="hidden lg:flex lg:w-1/2 flex-col justify-between p-12 lg:p-16 border-r border-white/[0.08] bg-gradient-to-br from-cyber-900/90 via-cyber-950/90 to-cyber-900/90 backdrop-blur-2xl relative overflow-hidden">
          <div className="absolute top-1/3 left-1/4 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute bottom-10 right-10 w-80 h-80 bg-violet-500/10 rounded-full blur-3xl pointer-events-none" />

          {/* Top Brand Tag */}
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-cyan-500 via-blue-600 to-violet-600 flex items-center justify-center shadow-neon-cyan">
              <Sparkles className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-white tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white via-slate-100 to-cyan-300">
                Enterprise Copilot
              </h2>
              <p className="text-[11px] font-mono text-cyan-400">Autonomous Document Intelligence</p>
            </div>
          </div>

          {/* Center Showcase Content */}
          <div className="space-y-6 max-w-lg">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono font-semibold bg-violet-500/10 text-violet-300 border border-violet-500/25 shadow-neon-violet">
              <ShieldCheck className="w-3.5 h-3.5 text-violet-400 animate-pulse" />
              <span>Multi-Tenant Cryptographic RBAC</span>
            </div>

            <h1 className="text-4xl font-extrabold text-white tracking-tight leading-tight">
              Create Your Enterprise Account
            </h1>

            <p className="text-slate-400 text-sm font-mono leading-relaxed">
              Join your team's knowledge copilot workspace. Enjoy strict tenant isolation, zero-hallucination LangGraph conversational synthesis, and real-time document search.
            </p>

            {/* Checklist */}
            <div className="space-y-3 pt-3 text-xs font-mono text-slate-300">
              <div className="flex items-center gap-2.5">
                <span className="w-5 h-5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center text-xs">✓</span>
                <span>Immediate access to pre-seeded enterprise policy knowledge</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="w-5 h-5 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 flex items-center justify-center text-xs">✓</span>
                <span>Automatic 1536-dim pgvector indexing for PDF, DOCX, and TXT</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="w-5 h-5 rounded-lg bg-violet-500/15 border border-violet-500/30 text-violet-400 flex items-center justify-center text-xs">✓</span>
                <span>Audit-ready inline source citations with exact page numbers</span>
              </div>
            </div>
          </div>

          {/* Footer Metadata */}
          <div className="flex items-center justify-between text-xs font-mono text-slate-500 border-t border-white/[0.06] pt-6">
            <span>SOC2 & Enterprise Compliant Architecture</span>
            <span className="flex items-center gap-1.5 text-cyan-400 font-semibold">
              <Zap className="w-3.5 h-3.5 text-cyan-400" /> PostgreSQL 16 + pgvector
            </span>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="flex-1 flex items-center justify-center p-6 sm:p-12 lg:p-16">
          <motion.div 
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.25 }}
            className="w-full max-w-md bg-cyber-900/80 backdrop-blur-2xl rounded-3xl p-8 border border-white/[0.1] shadow-glass-lg relative overflow-hidden"
          >
            <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-cyan-400/40 to-transparent" />

            <div className="mb-6">
              <h2 className="text-2xl font-extrabold text-white tracking-tight">Create Account</h2>
              <p className="text-xs font-mono text-slate-400 mt-1">Get started with Enterprise Knowledge Copilot</p>
            </div>

            {error && (
              <div className="mb-5 p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2.5 font-mono">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-[11px] font-mono uppercase tracking-wider text-slate-300 mb-1.5 font-semibold">
                  Full Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Sarah Connor"
                    className="w-full pl-10 pr-3.5 py-2.5 bg-cyber-950 border border-white/10 rounded-xl text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500/60 focus:ring-1 focus:ring-cyan-500/40 font-mono transition-colors shadow-inner"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase tracking-wider text-slate-300 mb-1.5 font-semibold">
                  Work Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="s.connor@cyberdyne.com"
                    className="w-full pl-10 pr-3.5 py-2.5 bg-cyber-950 border border-white/10 rounded-xl text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500/60 focus:ring-1 focus:ring-cyan-500/40 font-mono transition-colors shadow-inner"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase tracking-wider text-slate-300 mb-1.5 font-semibold">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-3.5 py-2.5 bg-cyber-950 border border-white/10 rounded-xl text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500/60 focus:ring-1 focus:ring-cyan-500/40 font-mono transition-colors shadow-inner"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-3 py-3 px-4 bg-gradient-to-r from-cyan-500 via-blue-600 to-violet-600 hover:from-cyan-400 hover:to-violet-500 text-white font-semibold rounded-xl text-xs shadow-neon-cyan transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-50 hover:scale-[1.01] active:scale-[0.99]"
              >
                {loading ? 'Creating Account...' : 'Register Account'}
                {!loading && <ArrowRight className="w-4 h-4" />}
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-white/[0.08] text-center">
              <p className="text-[11px] font-mono text-slate-400">
                Already registered?{' '}
                <Link to="/login" className="text-cyan-300 font-semibold hover:underline">
                  Sign in here
                </Link>
              </p>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
