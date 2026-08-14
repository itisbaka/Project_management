import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiSignUp } from "../app/apiClient";
import { BrandLogo } from "../layouts/BrandLogo";

export function SignUpPage() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const validateForm = (): boolean => {
    if (!name || !email || !password || !passwordConfirm) {
      setError("All fields are required.");
      return false;
    }
    if (!email.includes("@")) {
      setError("Please enter a valid email address.");
      return false;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return false;
    }
    if (password !== passwordConfirm) {
      setError("Passwords do not match.");
      return false;
    }
    return true;
  };

 const handleSubmit = async (e: React.FormEvent) => {
  e.preventDefault();
  setError("");

  if (!validateForm()) {
    return;
  }

  setLoading(true);

  try {
    const result = await apiSignUp({
      name,
      email,
      password,
      password_confirm: passwordConfirm,
    });

    if (result.ok) {
      // Account created successfully.
      // Do NOT log the user in automatically.
      // Send them to the login page so they can authenticate normally.
      navigate("/login", {
        replace: true,
        state: {
          message: "Account created successfully. Please log in.",
          email,
        },
      });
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
            <h1 className="text-2xl font-bold text-ink mb-2">Create Account</h1>
            <p className="text-sm text-ink-muted mb-6">
              Set up your Construction PM account
            </p>

            {error && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded text-red-700 text-sm">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="name" className="block text-sm font-medium text-ink mb-1">
                  Full Name
                </label>
                <input
                  id="name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="John Doe"
                  className="w-full px-3 py-2 border border-line rounded bg-surface text-ink placeholder-ink-muted focus:outline-none focus:ring-2 focus:ring-ink"
                  required
                />
              </div>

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
                <p className="text-xs text-ink-muted mt-1">At least 8 characters</p>
              </div>

              <div>
                <label htmlFor="passwordConfirm" className="block text-sm font-medium text-ink mb-1">
                  Confirm Password
                </label>
                <input
                  id="passwordConfirm"
                  type={showPassword ? "text" : "password"}
                  value={passwordConfirm}
                  onChange={(e) => setPasswordConfirm(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3 py-2 border border-line rounded bg-surface text-ink placeholder-ink-muted focus:outline-none focus:ring-2 focus:ring-ink"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-6 px-4 py-2 bg-ink text-white rounded font-medium hover:bg-ink-secondary disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {loading ? "Creating account..." : "Create Account"}
              </button>
            </form>

            <p className="text-sm text-ink-muted text-center mt-6">
              Already have an account?{" "}
              <a href="/login" className="text-ink font-medium hover:underline">
                Log in
              </a>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
