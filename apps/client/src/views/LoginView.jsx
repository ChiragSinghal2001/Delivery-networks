import React, { useState } from 'react';
import { Truck, LogIn, UserPlus } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function LoginView({ onLogin }) {
  const [isLogin, setIsLogin] = useState(true);
  const [formData, setFormData] = useState({ email: '', password: '', name: '', role: 'BUSINESS' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadDemo = (role) => {
    setIsLogin(true);
    setFormData({ email: `${role}@demo.com`, password: 'password123', name: '', role: role.toUpperCase() });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const endpoint = isLogin ? '/api/auth/login' : '/api/auth/register';
      const response = await fetch(`http://localhost:8085${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(isLogin ? { email: formData.email, password: formData.password } : formData)
      });

      const data = await response.json();

      if (!response.ok) throw new Error(data.error || 'Authentication failed');

      // Save token and pass auth info strictly up to App
      localStorage.setItem('token', data.token);
      // Support both login (data.role) and register (data.user.role)
      const role = data.role || (data.user && data.user.role);
      localStorage.setItem('role', role);

      // Decode token to get userId
      const payload = JSON.parse(atob(data.token.split('.')[1]));
      const userId = payload.id;

      onLogin({ token: data.token, role, userId }); // Always use backend role

    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-neutral-900 p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md bg-neutral-800 rounded-3xl p-8 border border-neutral-700 shadow-2xl relative overflow-hidden"
      >
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 to-emerald-400"></div>

        <div className="flex justify-center mb-6">
          <div className="p-3 bg-neutral-900 rounded-2xl shadow-inner border border-neutral-700">
            <Truck size={32} className="text-emerald-400" />
          </div>
        </div>

        <h2 className="text-2xl font-bold text-center text-white mb-6">
          {isLogin ? 'Welcome Back' : 'Create an Account'}
        </h2>

        {error && (
          <div className="mb-4 p-3 bg-red-500/20 border border-red-500/50 rounded-lg text-red-200 text-sm text-center">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {!isLogin && (
            <>
              <div>
                <label className="block text-xs font-medium text-neutral-400 mb-1">Full Name</label>
                <input
                  type="text" required
                  className="w-full bg-neutral-900 border border-neutral-700 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-400 mb-1">I am a...</label>
                <select
                  className="w-full bg-neutral-900 text-white border border-neutral-700 rounded-xl px-4 py-3 focus:ring-2 focus:ring-emerald-500 focus:outline-none appearance-none"
                  value={formData.role} onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                >
                  <option value="BUSINESS">Business (Sender)</option>
                  <option value="AGENT">Delivery Agent</option>
                  <option value="ADMIN">Super Admin</option>
                </select>
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-medium text-neutral-400 mb-1">Email</label>
            <input
              type="email" required
              className="w-full bg-neutral-900 border border-neutral-700 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-400 mb-1">Password</label>
            <input
              type="password" required
              className="w-full bg-neutral-900 border border-neutral-700 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              value={formData.password} onChange={(e) => setFormData({ ...formData, password: e.target.value })}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-emerald-500 hover:bg-emerald-600 text-white font-bold py-3 rounded-xl transition mt-6 flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {loading ? <div className="h-5 w-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div> : isLogin ? <><LogIn size={18} /> Sign In</> : <><UserPlus size={18} /> Register</>}
          </button>
        </form>

        <div className="mt-8 border-t border-neutral-700 pt-6">
          <p className="text-xs text-neutral-500 text-center mb-4 uppercase tracking-wider font-semibold">Quick Demo Login</p>
          <div className="grid grid-cols-3 gap-2">
             <button onClick={() => loadDemo('business')} className="py-2 text-xs font-medium bg-neutral-800 hover:bg-blue-500/20 text-blue-400 border border-blue-500/30 rounded-lg transition">Business</button>
             <button onClick={() => loadDemo('agent')} className="py-2 text-xs font-medium bg-neutral-800 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-lg transition">Agent</button>
             <button onClick={() => loadDemo('admin')} className="py-2 text-xs font-medium bg-neutral-800 hover:bg-purple-500/20 text-purple-400 border border-purple-500/30 rounded-lg transition">Admin</button>
          </div>
        </div>

        <p className="text-center text-sm text-neutral-400 mt-6">
          {isLogin ? "Don't have an account?" : "Already have an account?"}
          <button
            type="button"
            onClick={() => setIsLogin(!isLogin)}
            className="ml-2 text-emerald-400 hover:text-emerald-300 font-medium"
          >
            {isLogin ? 'Sign up' : 'Log in'}
          </button>
        </p>

      </motion.div>
    </div>
  );
}
