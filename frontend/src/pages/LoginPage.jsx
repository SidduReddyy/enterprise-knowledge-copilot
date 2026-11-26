import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { motion } from 'framer-motion';
import { 
  Sparkles, 
  Lock, 
  Mail, 
  AlertCircle, 
  ArrowRight, 
  ShieldCheck, 
  Layers, 
  Database, 
  CheckCircle2,
  Zap,
  UserCheck
} from 'lucide-react';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.detail || 'Invalid email or password');
    } finally {
      setLoading(false);
    }
  };

  const handleFillDemo = () => {
    setEmail('siddureddy@gmail.com');
    setPassword('siddu@143');
  };

  return (
    <div className="min-h-screen bg-cyber-950 flex relative overflow-hidden text-slate-100 selection:bg-cyan-500/30 selection:text-cyan-200">
      {/* Ambient background glows */}
      <div className="ambient-glow-1" />
      <div className="ambient-glow-2" />

      {/* Split Screen Layout */}
      <div className="flex-1 flex flex-col lg:flex-row w-full min-h-screen relative z-10">
        {/* Left Visual Brand Panel (Desktop) */}
        <div className="hidden lg:flex lg:w-1/2 flex-col justify-between p-12 lg:p-16 border-r border-white/[0.08] bg-gradient-to-br from-cyber-900/90 via-cyber-950/90 to-cyber-900/90 backdrop-blur-2xl relative overflow-hidden">
          {/* Subtle neon ring decoration */}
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
              <p className="text-[11px] font-mono text-cyan-400">Autonomous Document Intelligence Platform</p>
            </div>
          </div>

          {/* Center Showcase Content */}
          <div className="space-y-6 max-w-lg">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono font-semibold bg-cyan-500/10 text-cyan-300 border border-cyan-500/25 shadow-neon-cyan">
              <Zap className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
              <span>LangGraph Cyclical RAG Architecture</span>
            </div>

            <h1 className="text-4xl font-extrabold text-white tracking-tight leading-tight">
              Grounded Enterprise Knowledge at Scale
            </h1>

            <p className="text-slate-400 text-sm font-mono leading-relaxed">
              Designed and built by <strong className="text-white">Siddu Reddy</strong>. Query corporate documentation with cryptographic workspace isolation, dense-sparse reciprocal rank fusion, and verified inline citations.
            </p>

            {/* Feature Pills */}
            <div className="grid grid-cols-2 gap-3.5 pt-4">
              <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.07] backdrop-blur-md">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-200 font-mono">
                  <Database className="w-4 h-4 text-cyan-400" />
                  <span>pgvector 1536-d</span>
                </div>
                <p className="text-[11px] text-slate-400 font-mono mt-1">PostgreSQL 16 native vector cosine similarity search.</p>
              </div>

              <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.07] backdrop-blur-md">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-200 font-mono">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <span>93.0% Faithfulness</span>
                </div>
                <p className="text-[11px] text-slate-400 font-mono mt-1">Automated RAGAS benchmark validated accuracy.</p>
              </div>

              <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.07] backdrop-blur-md">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-200 font-mono">
                  <Layers className="w-4 h-4 text-violet-400" />
                  <span>Tenant Isolation</span>
                </div>
                <p className="text-[11px] text-slate-400 font-mono mt-1">Strict foreign key partitioned workspace security.</p>
              </div>

              <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.07] backdrop-blur-md">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-200 font-mono">
                  <Sparkles className="w-4 h-4 text-blue-400" />
                  <span>Zero Hallucinations</span>
                </div>
                <p className="text-[11px] text-slate-400 font-mono mt-1">Dynamic relevance grading and strict refusal gates.</p>
              </div>
            </div>
          </div>

          {/* Footer Author & Engineering Tag */}
          <div className="flex items-center justify-between text-xs font-mono text-slate-500 border-t border-white/[0.06] pt-6">
            <div>
              <span className="text-slate-200 font-semibold block">Engineered by Siddu Reddy</span>
              <span className="text-[11px] text-cyan-400">Lead AI & LLM Systems Architect</span>
            </div>
            <span className="flex items-center gap-1.5 text-emerald-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> All Systems Operational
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
            {/* Top highlight line */}
            <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-cyan-400/40 to-transparent" />

            <div className="mb-6">
              <h2 className="text-2xl font-extrabold text-white tracking-tight">Enterprise Sign In</h2>
              <p className="text-xs font-mono text-slate-400 mt-1">Authenticate to access your secure document workspaces</p>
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
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="siddureddy@gmail.com"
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
                {loading ? 'Authenticating Session...' : 'Authenticate & Enter'}
                {!loading && <ArrowRight className="w-4 h-4" />}
              </button>
            </form>

            {/* Quick Demo Credentials Autofill Pill */}
            <div className="mt-6 pt-5 border-t border-white/[0.08] text-center space-y-3">
              <button
                type="button"
                onClick={handleFillDemo}
                className="w-full py-2.5 px-3 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 text-cyan-300 text-xs font-mono font-semibold transition-all flex items-center justify-center gap-2 shadow-[0_0_12px_rgba(6,182,212,0.15)] group"
              >
                <UserCheck className="w-4 h-4 text-cyan-400 group-hover:scale-110 transition-transform" />
                <span>Fill Siddu Reddy's Admin Credentials</span>
              </button>

              <div className="text-[10px] font-mono text-slate-400 bg-white/[0.02] p-2 rounded-lg border border-white/[0.06]">
                Default Account: <span className="text-cyan-300 font-semibold">siddureddy@gmail.com</span> &bull; Password: <span className="text-cyan-300 font-semibold">siddu@143</span>
              </div>

              <p className="text-[11px] font-mono text-slate-400">
                Don't have an account yet?{' '}
                <Link to="/register" className="text-cyan-300 font-semibold hover:underline">
                  Register here
                </Link>
              </p>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
