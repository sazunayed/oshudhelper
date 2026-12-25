"use client";

import { useState } from "react";

// Full-page sign in / create account. Calls onSignedIn(user) on success.
export default function AuthPage({ mode, notice, onSwitch, onSignedIn, onBack }) {
  const signup = mode === "signup";
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch(signup ? "/api/auth/signup" : "/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          signup ? { name, phone, email, password } : { email, password }
        ),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not sign in.");
      setPassword("");
      onSignedIn(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-bar">
        <button type="button" className="auth-brand" onClick={onBack}>
          <img src="/icon.svg" alt="" aria-hidden="true" />
          Oshudh<small>ওষুধ</small>
        </button>
      </div>

      <div className="auth-stage">
        <div className="auth-card">
          <p className="auth-kicker">{signup ? "Get started free" : "Welcome back"}</p>
          <h1>{signup ? "Create your account" : "Sign in to Oshudh"}</h1>
          <p className="auth-sub">
            {signup
              ? "Save prescriptions securely and keep your dose alarms in one place."
              : "Access your saved prescriptions and dose alarms."}
          </p>

          {notice && <p className="auth-notice">{notice}</p>}

          <div className="auth-social">
            <button
              type="button"
              className="auth-google"
              onClick={() => (window.location.href = "/api/auth/oauth/google")}
            >
              <span className="auth-g">G</span> Continue with Google
            </button>
            <button
              type="button"
              className="auth-apple"
              onClick={() => (window.location.href = "/api/auth/oauth/apple")}
            >
              <span className="auth-apple-mark" aria-hidden="true"></span> Continue with Apple
            </button>
          </div>
          <p className="auth-divider"><span>or</span></p>

          <form className="auth-form" onSubmit={submit}>
            {signup && (
              <label>
                Full name
                <input
                  type="text"
                  autoComplete="name"
                  placeholder="Your name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
            )}
            <label>
              Email address
              <input
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            {signup && (
              <label>
                Phone number
                <input
                  type="tel"
                  autoComplete="tel"
                  placeholder="+880 17XX-XXXXXX"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </label>
            )}
            <label>
              Password
              <input
                type="password"
                autoComplete={signup ? "new-password" : "current-password"}
                placeholder={signup ? "At least 8 characters" : ""}
                minLength={signup ? 8 : undefined}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>

            {error && <p className="auth-error">{error}</p>}

            <button type="submit" className="auth-submit" disabled={busy}>
              {busy ? "Please wait…" : signup ? "Create account" : "Sign in"}
            </button>
          </form>

          {signup && (
            <p className="auth-legal">
              By signing up, you agree to our{" "}
              <a href="/privacy">Privacy Policy</a> and <a href="/terms">Terms</a>.
            </p>
          )}

          <p className="auth-switch">
            {signup ? "Already have an account? " : "Don't have an account? "}
            <button type="button" onClick={() => onSwitch(signup ? "signin" : "signup")}>
              {signup ? "Sign in" : "Sign up"}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
