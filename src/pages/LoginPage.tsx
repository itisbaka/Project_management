import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { apiLogIn } from "../app/apiClient";
import { BrandLogo } from "../layouts/BrandLogo";

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  // Check for success message from signup redirect
  useEffect(() => {
    const state = location.state as { message?: string; email?: string } | null;
    if (state?.message) {
      setSuccess(state.message);
      if (state.email) {
        setEmail(state.email);
      }
    }
  }, [location.state]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const result = await apiLogIn({ email, password });
      if (result.ok) {
        // Redirect to home dashboard
        navigate("/");
      } else {
        setError(result.error);
      }
    } catch (err) {
      setError("An unexpected error occurred. Please try again.");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface flex flex-col">
      <header className="border-b border-line px-6 py-4">
        <BrandLogo />
      </header>

      <div className="flex-1 flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-md">
          <div className="bg-elevated rounded-lg border border-line p-8 shadow-sm">
            <h1 className="text-2xl font-bold text-ink mb-2">Log In</h1>
            <p className="text-sm text-ink-muted mb-6">
              Sign in to your Construction PM account
            </p>

            {error && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded text-red-700 text-sm">
                {error}
              </div>
            )}

            {success && (
              <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded text-green-700 text-sm">
                {success}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="email" className="block text-sm font-medium text-ink mb-1">
                  Email
                </label>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3 py-2 border border-line rounded bg-surface text-ink placeholder-ink-muted focus:outline-none focus:ring-2 focus:ring-ink"
                  required
                />
              </div>

              <div>
                <label htmlFor="password" className="block text-sm font-medium text-ink mb-1">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3 py-2 border border-line rounded bg-surface text-ink placeholder-ink-muted focus:outline-none focus:ring-2 focus:ring-ink pr-10"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink"
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-6 px-4 py-2 bg-ink text-white rounded font-medium hover:bg-ink-secondary disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {loading ? "Logging in..." : "Log In"}
              </button>
            </form>

            <p className="text-sm text-ink-muted text-center mt-6">
              Don't have an account?{" "}
              <a href="/signup" className="text-ink font-medium hover:underline">
                Sign up
              </a>
            </p>

            <div className="mt-6 pt-6 border-t border-line">
              <p className="text-xs text-ink-muted mb-2">Development credentials:</p>
              <ul className="text-xs text-ink-muted space-y-1">
                <li><strong>Email:</strong> mehta@example.local</li>
                <li><strong>Password:</strong> dev-demo-password-123</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
