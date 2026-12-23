import { useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  User as UserIcon,
  Building,
  Phone,
} from 'lucide-react';
import { apiRequest, ApiError } from '../lib/api.ts';
import type { AppConfig, User } from '../types.ts';

interface AuthPageProps {
  initialMode: 'login' | 'register';
  appConfig: AppConfig;
  onAuthenticated: (token: string, user: User) => void;
  onConfigUpdated: (config: AppConfig) => void;
  onBackHome: () => void;
}

const LOGIN_BOOKS_IMAGE = '/src/assets/images/login_knowledge_books_1798022050886.jpg';

export function AuthPage({
  initialMode,
  appConfig,
  onAuthenticated,
  onConfigUpdated,
  onBackHome,
}: AuthPageProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'setup-admin'>(initialMode);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Login fields
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  // Register fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [department, setDepartment] = useState('Computer Science');
  const [phone, setPhone] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const needsAdminSetup = !appConfig.adminClaimed && !appConfig.adminPasscodeConfigured;

  const resetMessages = () => {
    setError('');
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    resetMessages();
    setLoading(true);
    try {
      const data = await apiRequest<{ token: string; user: User }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier, password }),
      });
      onAuthenticated(data.token, data.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Sign in failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    resetMessages();
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const data = await apiRequest<{ token: string; user: User }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ fullName, email, username, department, phone, password }),
      });
      onAuthenticated(data.token, data.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleAdminSetup = async (e: FormEvent) => {
    e.preventDefault();
    resetMessages();
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const data = await apiRequest<{ token: string; user: User }>('/api/auth/claim-admin', {
        method: 'POST',
        body: JSON.stringify({
          fullName: fullName || 'Library Administrator',
          email: email || 'admin@library.edu',
          username: username || 'admin',
          password,
        }),
      });
      onConfigUpdated({ ...appConfig, adminClaimed: true });
      onAuthenticated(data.token, data.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Administrator setup failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f3f6fa]">
      {/* Subtle top return bar */}
      <div className="bg-[#0b2241] text-white px-4 sm:px-6 h-14 flex items-center justify-between">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-2 text-sm font-medium text-white/85 hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Home</span>
        </button>
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-sky-300" />
          <span className="font-display font-semibold text-sm">Library Management System</span>
        </div>
      </div>

      {/* Main Split Card — mirrors Screen 2 of reference screenshot */}
      <div className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-10">
        <div className="w-full max-w-5xl bg-white rounded-xl shadow-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 border border-slate-200">
          {/* Left Photographic Panel */}
          <div className="relative lg:col-span-6 min-h-[260px] lg:min-h-[560px] bg-[#0b2241] overflow-hidden flex flex-col justify-between p-8">
            <img
              src={LOGIN_BOOKS_IMAGE}
              alt="Stack of academic hardcover books on a library desk"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#081931]/90 via-[#081931]/45 to-[#081931]/65" />

            <div className="relative z-10 mt-auto mb-auto pt-6 lg:pt-0">
              <p className="font-display text-3xl sm:text-4xl font-bold text-white leading-tight drop-shadow-sm text-balance">
                Knowledge is Power
              </p>
              <p className="mt-3 text-sm sm:text-base text-sky-100/90 max-w-sm leading-relaxed">
                Sign in to explore the academic catalog, submit borrowing requests, track return dates, or manage library records.
              </p>
            </div>

            <div className="relative z-10 pt-6 border-t border-white/20 text-xs text-white/80 flex flex-wrap gap-x-4 gap-y-1">
              <span>Students</span>
              <span aria-hidden="true">·</span>
              <span>Librarians</span>
              <span aria-hidden="true">·</span>
              <span>Administrators</span>
            </div>
          </div>

          {/* Right Form Panel */}
          <div className="lg:col-span-6 p-7 sm:p-10 flex flex-col justify-center bg-white">
            <div className="text-center mb-6">
              <div className="w-12 h-12 rounded-lg bg-[#ebf2fa] text-[#0b2241] flex items-center justify-center mx-auto mb-3">
                {mode === 'setup-admin' ? (
                  <ShieldCheck className="w-7 h-7 text-[#1565d8]" />
                ) : (
                  <BookOpen className="w-7 h-7 text-[#0b2241]" />
                )}
              </div>
              <p className="text-xs font-semibold text-[#1565d8]">Library Management System</p>
              <h1 className="font-display text-2xl font-bold text-[#0b2241] mt-1">
                {mode === 'login' && 'Login to Your Account'}
                {mode === 'register' && 'Student Registration'}
                {mode === 'setup-admin' && 'Set Up Admin Account'}
              </h1>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-4 px-3.5 py-2.5 text-sm text-red-800 bg-red-50 border border-red-200 rounded-md"
              >
                {error}
              </div>
            )}

            {/* First-run Admin Claim Banner (only shown when no admin password exists yet) */}
            {needsAdminSetup && mode === 'login' && (
              <div className="mb-5 p-3.5 rounded-lg bg-[#ebf2fa] border border-[#c8dcf3] text-sm text-[#0b2241]">
                <p className="font-semibold">First-time setup</p>
                <p className="text-xs text-slate-600 mt-0.5">
                  No administrator password has been configured yet. Create the admin password to manage books, librarians, and loans.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    resetMessages();
                    setFullName('Library Administrator');
                    setEmail('admin@library.edu');
                    setUsername('admin');
                    setPassword('');
                    setConfirmPassword('');
                    setMode('setup-admin');
                  }}
                  className="mt-2 text-xs font-semibold text-[#1565d8] hover:underline cursor-pointer"
                >
                  Set up administrator account →
                </button>
              </div>
            )}

            {/* LOGIN FORM */}
            {mode === 'login' && (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label htmlFor="login-identifier" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Email or Username
                  </label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="login-identifier"
                      type="text"
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="Email or username"
                      className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-md outline-none focus:ring-2 focus:ring-[#1565d8]/30 focus:border-[#1565d8]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="login-password" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full pl-9 pr-10 py-2.5 text-sm border border-slate-300 rounded-md outline-none focus:ring-2 focus:ring-[#1565d8]/30 focus:border-[#1565d8]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 text-sm font-semibold text-white bg-[#1565d8] hover:bg-[#0f52b3] disabled:opacity-60 rounded-md transition-colors cursor-pointer"
                >
                  {loading ? 'Signing in...' : 'Login'}
                </button>

                <p className="text-center text-sm text-slate-600 pt-2">
                  Don&apos;t have an account?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      resetMessages();
                      setPassword('');
                      setConfirmPassword('');
                      setMode('register');
                    }}
                    className="font-semibold text-[#1565d8] hover:underline cursor-pointer"
                  >
                    Register here
                  </button>
                </p>
              </form>
            )}

            {/* STUDENT REGISTRATION FORM */}
            {mode === 'register' && (
              <form onSubmit={handleRegister} className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label htmlFor="reg-name" className="block text-xs font-semibold text-slate-700 mb-1">
                      Full Name
                    </label>
                    <div className="relative">
                      <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        id="reg-name"
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="e.g. Magembe Maduhu"
                        className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:ring-2 focus:ring-[#1565d8]/30 focus:border-[#1565d8]"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="reg-username" className="block text-xs font-semibold text-slate-700 mb-1">
                      Username
                    </label>
                    <input
                      id="reg-username"
                      type="text"
                      required
                      minLength={3}
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="e.g. magembe.m"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:ring-2 focus:ring-[#1565d8]/30 focus:border-[#1565d8]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="reg-email" className="block text-xs font-semibold text-slate-700 mb-1">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="reg-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="student@university.edu"
                      className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:ring-2 focus:ring-[#1565d8]/30 focus:border-[#1565d8]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label htmlFor="reg-dept" className="block text-xs font-semibold text-slate-700 mb-1">
                      Department
                    </label>
                    <div className="relative">
                      <Building className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        id="reg-dept"
                        type="text"
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        placeholder="Computer Science"
                        className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:ring-2 focus:ring-[#1565d8]/30 focus:border-[#1565d8]"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="reg-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                      Phone Number
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        id="reg-phone"
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+255 7XX XXX XXX"
                        className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:ring-2 focus:ring-[#1565d8]/30 focus:border-[#1565d8]"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label htmlFor="reg-password" className="block text-xs font-semibold text-slate-700 mb-1">
                      Password
                    </label>
                    <input
                      id="reg-password"
                      type="password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min. 8 characters"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:ring-2 focus:ring-[#1565d8]/30 focus:border-[#1565d8]"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-confirm" className="block text-xs font-semibold text-slate-700 mb-1">
                      Confirm Password
                    </label>
                    <input
                      id="reg-confirm"
                      type="password"
                      required
                      minLength={8}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repeat password"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:ring-2 focus:ring-[#1565d8]/30 focus:border-[#1565d8]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 text-sm font-semibold text-white bg-[#1565d8] hover:bg-[#0f52b3] disabled:opacity-60 rounded-md transition-colors cursor-pointer"
                >
                  {loading ? 'Creating account...' : 'Create Student Account'}
                </button>

                <p className="text-center text-sm text-slate-600 pt-1">
                  Already registered?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      resetMessages();
                      setMode('login');
                    }}
                    className="font-semibold text-[#1565d8] hover:underline cursor-pointer"
                  >
                    Sign in
                  </button>
                </p>
              </form>
            )}

            {/* FIRST-RUN ADMIN SETUP FORM */}
            {mode === 'setup-admin' && (
              <form onSubmit={handleAdminSetup} className="space-y-3.5">
                <div>
                  <label htmlFor="admin-name" className="block text-xs font-semibold text-slate-700 mb-1">
                    Administrator Name
                  </label>
                  <input
                    id="admin-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:ring-2 focus:ring-[#1565d8]/30 focus:border-[#1565d8]"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label htmlFor="admin-email" className="block text-xs font-semibold text-slate-700 mb-1">
                      Admin Email
                    </label>
                    <input
                      id="admin-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:ring-2 focus:ring-[#1565d8]/30 focus:border-[#1565d8]"
                    />
                  </div>
                  <div>
                    <label htmlFor="admin-user" className="block text-xs font-semibold text-slate-700 mb-1">
                      Username
                    </label>
                    <input
                      id="admin-user"
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:ring-2 focus:ring-[#1565d8]/30 focus:border-[#1565d8]"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label htmlFor="admin-pass" className="block text-xs font-semibold text-slate-700 mb-1">
                      Choose Password
                    </label>
                    <input
                      id="admin-pass"
                      type="password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min. 8 characters"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:ring-2 focus:ring-[#1565d8]/30 focus:border-[#1565d8]"
                    />
                  </div>
                  <div>
                    <label htmlFor="admin-confirm" className="block text-xs font-semibold text-slate-700 mb-1">
                      Confirm Password
                    </label>
                    <input
                      id="admin-confirm"
                      type="password"
                      required
                      minLength={8}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repeat password"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:ring-2 focus:ring-[#1565d8]/30 focus:border-[#1565d8]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 text-sm font-semibold text-white bg-[#1565d8] hover:bg-[#0f52b3] disabled:opacity-60 rounded-md transition-colors cursor-pointer"
                >
                  {loading ? 'Saving administrator account...' : 'Complete Setup & Enter Dashboard'}
                </button>

                <p className="text-center text-sm text-slate-600 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      resetMessages();
                      setMode('login');
                    }}
                    className="font-semibold text-slate-600 hover:text-[#0b2241] cursor-pointer"
                  >
                    Back to Login
                  </button>
                </p>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
