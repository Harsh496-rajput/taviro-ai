
import { useState } from "react";
import { supabase } from "../supabaseClient";
import "./AuthPage.css";

function TaviroLogo({ className = "" }) {
  return (
    <svg
      className={`taviro-custom-logo ${className}`}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Taviro AI logo"
    >
      <defs>
        <linearGradient
          id="taviroNeonPurple"
          x1="5"
          y1="4"
          x2="43"
          y2="44"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#E7B5FF" />
          <stop offset="45%" stopColor="#A855F7" />
          <stop offset="100%" stopColor="#5425F5" />
        </linearGradient>

        <filter
          id="taviroGlow"
          x="-30%"
          y="-30%"
          width="160%"
          height="160%"
        >
          <feGaussianBlur stdDeviation="1.2" />
        </filter>
      </defs>

      <rect width="48" height="48" rx="13" fill="#000000" />

      <path
        d="M9 10H39L34 18H28L23 39H15L20 18H5L9 10Z"
        fill="url(#taviroNeonPurple)"
      />

      <path
        d="M8 27C15 34 29 31 40 20C35 34 19 40 8 33C5 31 5 29 8 27Z"
        fill="#A855F7"
        opacity="0.35"
        filter="url(#taviroGlow)"
      />

      <path
        d="M8 27C15 34 29 31 40 20C35 34 19 40 8 33C5 31 5 29 8 27Z"
        fill="url(#taviroNeonPurple)"
      />

      <path
        d="M37 6L39 10L43 12L39 14L37 18L35 14L31 12L35 10L37 6Z"
        fill="#E9C7FF"
      />
    </svg>
  );
}

export default function AuthPage() {
  const [mode, setMode] = useState("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [dark, setDark] = useState(
    () => localStorage.getItem("Taviro AI-theme") === "dark"
  );

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setNotice("");

    if (!email.trim() || !password) {
      setError("Email aur password dono enter karo.");
      return;
    }

    if (password.length < 6) {
      setError("Password kam se kam 6 characters ka hona chahiye.");
      return;
    }

    setLoading(true);

    try {
      if (mode === "signup") {
        const { data, error: authError } =
          await supabase.auth.signUp({
            email: email.trim(),
            password,
          });

        if (authError) throw authError;

        if (!data.session) {
          setNotice(
            "Account request submit ho gayi. Agar email confirmation enabled hai, inbox mein confirmation link check karo."
          );
        }
      } else {
        const { error: authError } =
          await supabase.auth.signInWithPassword({
            email: email.trim(),
            password,
          });

        if (authError) throw authError;
      }
    } catch (err) {
      setError(
        err.message || "Authentication failed. Dobara try karo."
      );
    } finally {
      setLoading(false);
    }
  }

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    localStorage.setItem(
      "Taviro AI-theme",
      next ? "dark" : "light"
    );
  }

  return (
    <main className={`auth-page ${dark ? "auth-dark" : "auth-light"}`}>
      <button
        className="auth-theme"
        onClick={toggleTheme}
        type="button"
      >
        {dark ? "☀ Light mode" : "☾ Dark mode"}
      </button>

      <section className="auth-card">
        <div className="auth-brand">
          <TaviroLogo className="auth-logo-icon" />
          <span>
            Taviro <strong>AI</strong>
          </span>
        </div>

        <div className="auth-eyebrow">✦ YOUR SPACE TO THINK</div>

        <h1>
          {mode === "signup"
            ? "Create your account."
            : "Welcome back."}
        </h1>

        <p className="auth-subtitle">
          {mode === "signup"
            ? "Create an account and start exploring with Taviro AI."
            : "Sign in to continue your conversations with Taviro AI."}
        </p>

        <form className="auth-form" onSubmit={handleSubmit}>
          <label htmlFor="auth-email">Email address</label>
          <input
            id="auth-email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />

          <label htmlFor="auth-password">Password</label>
          <input
            id="auth-password"
            type="password"
            autoComplete={
              mode === "signup"
                ? "new-password"
                : "current-password"
            }
            placeholder="At least 6 characters"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            minLength={6}
            required
          />

          {error && <div className="auth-error">{error}</div>}
          {notice && <div className="auth-notice">{notice}</div>}

          <button
            className="auth-submit"
            type="submit"
            disabled={loading}
          >
            {loading
              ? "Please wait..."
              : mode === "signup"
                ? "Create account →"
                : "Sign in →"}
          </button>
        </form>

        <div className="auth-switch">
          {mode === "signup"
            ? "Already have an account?"
            : "Don't have an account?"}

          <button
            type="button"
            onClick={() => {
              setMode(mode === "signup" ? "signin" : "signup");
              setError("");
              setNotice("");
            }}
          >
            {mode === "signup" ? "Sign in" : "Create account"}
          </button>
        </div>

        <div className="auth-footer">
          <p>Your space to think, create and explore.</p>
          <p className="auth-made-by">
            Made by <span>Harsh Raj</span> ✦
          </p>
        </div>
      </section>
    </main>
  );
}
