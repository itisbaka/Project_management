import { apiFetch } from "../lib/api";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Suspense, useState } from "react";

function LoginForm() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const from = searchParams.get("from") || "/home";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault(); setError(""); setLoading(true);
    try {
      const response = await apiFetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
      const result = await response.json();
      if (result.ok) navigate(from, { replace: true }); else setError(result.error || "Unable to log in.");
    } catch { setError("The service is unavailable. Check that the Node API is running."); }
    finally { setLoading(false); }
  }

  return <div className="auth-page"><div className="auth-visual"><div className="auth-visual-content"><img src="/yula-logo.svg" alt="Yula" className="auth-logo"/><span className="auth-overline">PROJECT MANAGEMENT PLATFORM</span><h1>Plan the work.<br/><em>Build the future.</em></h1><p>One connected workspace for construction teams, schedules and field progress.</p><div className="auth-schematic"><span/><span/><span/><span/><b>YULA / 26</b></div></div></div><div className="auth-form-side"><div className="auth-form-wrap"><div className="auth-mobile-brand"><img src="/yula-logo.svg" alt="Yula"/></div><span className="auth-overline">WELCOME BACK</span><h2>Sign in to your workspace</h2><p className="auth-subtitle">Continue planning your project with Yula.</p>{error && <div className="auth-error">{error}</div>}<form onSubmit={handleSubmit} className="auth-form"><label>Email address<input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@company.com" required/></label><label>Password<div className="password-field"><input type={showPassword ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)} placeholder="Enter your password" required/><button type="button" onClick={() => setShowPassword(v => !v)}>{showPassword ? "Hide" : "Show"}</button></div></label><div className="auth-row"><label className="check-label"><input type="checkbox"/> Remember me</label><button type="button" className="text-button">Forgot password?</button></div><button className="auth-submit" disabled={loading}>{loading ? "Signing in…" : "Sign in"}<span>→</span></button></form><p className="auth-switch">New to Yula? <Link to="/signup">Create an account</Link></p><small className="auth-footnote">Protected by database-backed sessions · PostgreSQL</small></div></div></div>;
}
export default function LoginPage() { return <Suspense fallback={null}><LoginForm/></Suspense>; }
