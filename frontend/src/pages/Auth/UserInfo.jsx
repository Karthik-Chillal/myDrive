import ThemeToggle from '../../components/ThemeToggle';
import Brand from '../../components/Brand';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../../../zustand/store';
import { useEffect, useState } from 'react';
import api from '../../services/api';
import { useNavigate, useLocation } from 'react-router-dom';
import LoginError from '@/components/LoginError';
import Loader from '@/components/Loader';

const UserInfo = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const token = useAuthStore((state) => state.token);
  const setToken = useAuthStore((state) => state.setToken);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const isRegister = location.pathname === '/register';

  useEffect(() => {
    if (token) {
      navigate('/home');
    }
  }, [token, navigate]);

  const handleSubmit = async (e) => {
    setErr(null);
    e.preventDefault();
    setLoading(true);
    try {
      if (isRegister) {
        await api.post('/auth/register', { username, password });
        navigate('/login');
      } else {
        const response = await api.post('auth/login', { username, password });
        setToken(response.data.accessToken);
        navigate('/home');
      }
    } catch (error) {
      console.log(error.response?.data);
      setErr(
        error.response?.data?.message ||
          error.response?.data.error ||
          error.message,
        'Something went wong'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {loading && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <Loader />
        </div>
      )}
      <main className="grid min-h-dvh grid-cols-1 text-slate-900 lg:grid-cols-2">
        <section className="flex min-w-0 flex-col px-6 py-8 sm:px-12 lg:p-14">
          <div className="flex items-center justify-between">
            <Brand />
            <ThemeToggle />
          </div>
          <form
            className="mx-auto my-auto w-full max-w-sm py-12"
            onSubmit={handleSubmit}
          >
            <h1 className="text-4xl font-bold tracking-tight">
              {isRegister ? 'Create an account' : 'Welcome back'}
            </h1>
            <p className="mt-3 mb-8 text-slate-500">
              {isRegister
                ? 'Sign up to start organizing your files.'
                : 'Log in to access your files and folders.'}
            </p>
            <label htmlFor="username" className="text-sm font-semibold">
              Username
            </label>
            <input
              id="username"
              autoComplete="username"
              required
              className={fieldStyle + ' mb-5'}
              placeholder="Enter your username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
            <label htmlFor="password" className="text-sm font-semibold">
              Password
            </label>
            <div className="relative mb-6">
              <input
                id="password"
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                required
                className={fieldStyle + ' pr-18'}
                placeholder="Enter your password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="absolute inset-y-0 right-4 text-sm font-semibold text-blue-700"
                onClick={() => setShowPassword((v) => !v)}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
            {err && <LoginError err={err} setErr={setErr} />}
            <button
              disabled={loading}
              className="w-full rounded-xl bg-blue-600 py-3 font-semibold text-white shadow-sm hover:bg-blue-700"
              type="submit"
            >
              {isRegister ? 'Sign up' : 'Log in'}
            </button>
            <p className="mt-6 text-center text-sm text-slate-600">
              {isRegister ? 'Already have an account?' : 'New to myDrive?'}{' '}
              <Link
                className="font-semibold text-blue-700 hover:underline"
                to={isRegister ? '/login' : '/register'}
              >
                {isRegister ? 'Log in' : 'Sign up'}
              </Link>
            </p>
          </form>
        </section>
        <div
          aria-hidden="true"
          className="m-5 ml-0 hidden place-items-center rounded-3xl bg-linear-to-br from-sky-100 via-blue-100 to-indigo-200 dark:from-slate-950 dark:to-indigo-950 lg:grid"
        >
          <svg viewBox="0 0 500 460" className="w-4/5 max-w-xl">
            <defs>
              <linearGradient id="cover" x2=".3" y2="1">
                <stop stopColor="#70baff" />
                <stop offset="1" stopColor="#2655ed" />
              </linearGradient>
            </defs>
            <circle cx="250" cy="230" r="212" fill="none" stroke="white" />
            <circle cx="250" cy="230" r="175" fill="#ffffff55" />
            <g transform="rotate(-8 250 230)" className="drop-shadow-2xl">
              <path
                fill="#244ad7"
                d="M96 162q0-21 21-21h79l30 30h154q21 0 21 21v140q0 22-22 22H118q-22 0-22-22Z"
              />
              <g transform="rotate(19 280 200)">
                <rect
                  x="202"
                  y="83"
                  width="158"
                  height="198"
                  rx="14"
                  fill="white"
                />
                <path
                  stroke="#bfd3ff"
                  strokeWidth="10"
                  strokeLinecap="round"
                  d="M230 119h58m-58 25h101m-101 25h83"
                />
              </g>
              <rect
                x="126"
                y="165"
                width="134"
                height="110"
                rx="12"
                fill="#a9e6ff"
                stroke="white"
                strokeWidth="8"
              />
              <circle cx="164" cy="195" r="12" fill="#ffbf49" />
              <path
                fill="#16b49b"
                d="m130 246 43-31 18 13 33-38 32 39v36H130Z"
              />
              <path
                fill="url(#cover)"
                d="M96 239q-3-22 19-22h103l29-22h148q20 0 18 22l-12 119q-2 19-22 19H118q-20 0-21-20Z"
              />
              <path
                fill="white"
                d="M230 304a16 16 0 0 1-2-32 24 24 0 0 1 46-2 17 17 0 0 1 0 34Z"
              />
            </g>
            <path
              fill="#2456ed"
              d="M87 74q0 24 24 24-24 0-24 24 0-24-24-24 24 0 24-24"
            />
            <circle cx="433" cy="304" r="9" fill="#ffaf34" />
          </svg>
        </div>
      </main>
    </>
  );
};
const fieldStyle =
  'mt-2 block w-full rounded-xl border border-slate-300 px-4 py-3 text-base placeholder:text-slate-400 focus:outline-2 focus:outline-blue-600';
export default UserInfo;
