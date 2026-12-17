
import { useEffect, useState } from "react";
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
        <linearGradient id="taviroNeonPurple" x1="5" y1="4" x2="43" y2="44">
          <stop offset="0%" stopColor="#F0C8FF" />
          <stop offset="48%" stopColor="#BD58FF" />
          <stop offset="100%" stopColor="#6825E8" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="14" fill="#170823" />
      <path
        d="M9 10H39L34 18H28L23 39H15L20 18H5L9 10Z"
        fill="url(#taviroNeonPurple)"
      />
      <path
        d="M8 27C15 34 29 31 40 20C35 34 19 40 8 33C5 31 5 29 8 27Z"
        fill="#B65CFF"
        opacity=".7"
      />
      <path
        d="M37 6L39 10L43 12L39 14L37 18L35 14L31 12L35 10L37 6Z"
        fill="#F2D5FF"
      />
    </svg>
  );
}

function EyeIcon({ visible }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {visible ? (
        <>
          <path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8" />
          <path d="M9.9 5.2A10.9 10.9 0 0112 5c5.2 0 8.8 5.1 9.5 6.2a1.4 1.4 0 010 1.6 16 16 0 01-3.1 3.4M6.2 6.2a16 16 0 00-3.7 5 1.4 1.4 0 000 1.6C3.2 14 6.8 19 12 19a10 10 0 004-.8" />
        </>
      ) : (
        <>
          <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
          <circle cx="12" cy="12" r="3" />
        </>
      )}
    </svg>
  );
}

function AssistantPreview() {
  return (
    <aside className="auth-showcase" aria-label="Taviro AI preview">
      <div className="showcase-topline">
        <span className="showcase-status"><i /> TAVIRO AI ONLINE</span>
        <span className="showcase-version">YOUR AI WORKSPACE</span>
      </div>

      <div className="showcase-orb-wrap" aria-hidden="true">
        <div className="showcase-orb-halo" />
        <div className="showcase-orb">
          <span className="orb-shine" />
          <span className="orb-core">✦</span>
        </div>
        <div className="orb-ring orb-ring-one" />
        <div className="orb-ring orb-ring-two" />
      </div>

      <div className="showcase-copy">
        <span className="showcase-kicker">MEET YOUR NEW AI PARTNER</span>
        <h2>What can I help you with?</h2>
        <p>Think clearly. Create boldly. Get more done with Taviro.</p>
      </div>

      <div className="showcase-chips">
        <span>✧ Brainstorm</span>
        <span>⌘ Coding</span>
        <span>↗ Research</span>
        <span>✎ Writing</span>
      </div>

      <div className="showcase-chat">
        <div className="showcase-chat-heading">
          <span className="mini-orb">✦</span>
          <span>Taviro Assistant</span>
          <span className="chat-live">Ready</span>
        </div>
        <div className="preview-bubble">
          Hey there! What are we creating today?
        </div>
        <div className="preview-prompt">
          <span>Ask me anything...</span>
          <span className="preview-send">↑</span>
        </div>
      </div>

      <div className="showcase-footnote">
        <span>✦</span> One workspace. Endless possibilities.
      </div>
    </aside>
  );
}

function isTemporaryFailure(error) {
  if (error?.status) {
    return [502, 503, 504, 520, 521, 522, 523, 524, 525, 526].includes(error.status);
  }
  return error?.name === "AuthRetryableFetchError" ||
    /failed to fetch|networkerror|network request failed|load failed/i.test(error?.message || "");
}

function authMessage(error) {
  if (!isTemporaryFailure(error)) {
    return error?.message || "Authentication failed. Please try again.";
  }
  return navigator.onLine === false
    ? "You're offline. Reconnect and try again."
    : "Can't reach the login service. Check your connection and try again in a few minutes.";
}

async function signIn(credentials, onRetry) {
  // Only retry password sign-in. Signup and reset can send emails.
  const attempt = async () => {
    const { error } = await supabase.auth.signInWithPassword(credentials);
    if (error) throw error;
  };

  try {
    await attempt();
  } catch (error) {
    if (!isTemporaryFailure(error) || navigator.onLine === false) throw error;
    onRetry();
    await new Promise(resolve => setTimeout(resolve, 2000));
    if (navigator.onLine === false) throw error;
    await attempt();
  }
}

const socialProviders = { google: "Google", github: "GitHub" };

function SocialIcon({ provider }) {
  return provider === "google" ? (
    <svg width="23" height="23" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.57c2.09-1.92 3.27-4.74 3.27-8.09Z"/>
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.76c-.98.66-2.23 1.05-3.71 1.05-2.86 0-5.29-1.93-6.16-4.53H2.15v2.84A11 11 0 0 0 12 23Z"/>
      <path fill="#FBBC05" d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.15a11 11 0 0 0 0 9.88Z"/>
      <path fill="#EA4335" d="M12 5.37c1.62 0 3.07.56 4.21 1.65l3.15-3.15A10.56 10.56 0 0 0 12 1a11 11 0 0 0-9.85 6.06L5.84 9.9C6.71 7.3 9.14 5.37 12 5.37Z"/>
    </svg>
  ) : (
    <svg width="25" height="25" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38l-.01-1.49c-2.23.48-2.7-1.08-2.7-1.08-.36-.92-.89-1.17-.89-1.17-.73-.49.05-.48.05-.48.8.06 1.23.83 1.23.83.71 1.22 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.22 2.2.82A7.65 7.65 0 0 1 8 3.74c.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.28.82 2.15 0 3.07-1.87 3.74-3.65 3.94.29.25.54.74.54 1.49l-.01 2.32c0 .21.15.46.55.38A8 8 0 0 0 8 0Z"/>
    </svg>
  );
}

async function readProviders(signal) {
  const url = new URL("/auth/v1/settings", import.meta.env.VITE_SUPABASE_URL);
  const response = await fetch(url, {
    headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
    cache: "no-store", signal,
  });
  if (!response.ok) throw new Error("Unable to check sign-in options.");
  const { external } = await response.json();
  if (!external) throw new Error("Missing sign-in settings.");
  return external;
}

export default function AuthPage() {
  const [mode, setMode] = useState("signin");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [dark, setDark] = useState(
    () => localStorage.getItem("Taviro AI-theme") !== "light"
  );

  const [providers, setProviders] = useState(null);
  useEffect(() => {
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 10000);
    readProviders(abort.signal).then(setProviders).catch(() => setProviders(false))
      .finally(() => clearTimeout(timer));
    return () => { clearTimeout(timer); abort.abort(); };
  }, []);

  const pending = Object.keys(socialProviders)
    .filter(key => providers && !providers[key])
    .map(key => socialProviders[key]);

  async function continueWith(provider) {
    if (loading || !providers?.[provider]) return;
    setLoading(true);
    setError("");
    setNotice("");
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: window.location.origin + "/" },
      });
      if (error) throw error;
    } catch (err) {
      setError(authMessage(err));
    } finally {
      setLoading(false);
    }
  }

  function changeMode(nextMode) {
    if (loading) return;
    setMode(nextMode);
    setError("");
    setNotice("");
    setPassword("");
    setConfirmPassword("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (loading) return;
    setError("");
    setNotice("");

    const cleanEmail = email.trim();

    if (!cleanEmail || !password) {
      setError("Please enter your email address and password.");
      return;
    }

    if (mode === "signup") {
      if (!fullName.trim()) {
        setError("Please enter your full name.");
        return;
      }

      if (password.length < 6) {
        setError("Your password must be at least 6 characters.");
        return;
      }

      if (password !== confirmPassword) {
        setError("Passwords do not match. Please check and try again.");
        return;
      }
    }

    setLoading(true);

    try {
      if (mode === "signup") {
        const { data, error: authError } =
          await supabase.auth.signUp({
            email: cleanEmail,
            password,
            options: {
              data: {
                display_name: fullName.trim(),
                full_name: fullName.trim(),
              },
            },
          });

        if (authError) throw authError;

        if (!data.session) {
          setNotice(
            "Your account request is ready. Check your inbox for the email confirmation link if confirmation is enabled."
          );
        } else {
          setNotice("Account created successfully. Welcome to Taviro AI!");
        }
      } else {
        await signIn(
          { email: cleanEmail, password },
          () => setNotice("Connection interrupted. Retrying sign-in once…")
        );
        setNotice("");

        if (rememberMe) {
          localStorage.setItem("taviro-remember-email", cleanEmail);
        } else {
          localStorage.removeItem("taviro-remember-email");
        }
      }
    } catch (err) {
      setNotice("");
      setError(authMessage(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotPassword() {
    setError("");
    setNotice("");

    const cleanEmail = email.trim();

    if (!cleanEmail) {
      setError(
        "Enter your email address first, then choose Forgot password."
      );
      return;
    }

    setLoading(true);

    try {
      const { error: resetError } =
        await supabase.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo: window.location.origin,
        });

      if (resetError) throw resetError;

      setNotice(
        "If an account exists for this email, a password reset link will be sent."
      );
    } catch (err) {
      setNotice("");
      setError(authMessage(err));
    } finally {
      setLoading(false);
    }
  }

  function toggleTheme() {
    const nextDark = !dark;
    setDark(nextDark);

    localStorage.setItem(
      "Taviro AI-theme",
      nextDark ? "dark" : "light"
    );
  }

  return (
    <main
      className={`auth-page auth-premium ${
        dark ? "auth-dark" : "auth-light"
      }`}
    >
      <div className="auth-ambient auth-ambient-one" />
      <div className="auth-ambient auth-ambient-two" />

      <header className="auth-header">
        <a className="auth-brand" href="/" aria-label="Taviro AI home">
          <TaviroLogo className="auth-logo-icon" />
          <span>
            Taviro <strong>AI</strong>
          </span>
        </a>

        <button
          className="auth-theme"
          onClick={toggleTheme}
          type="button"
        >
          {dark ? "☼ Light mode" : "☾ Dark mode"}
        </button>
      </header>

      <section className="auth-layout">
        <div className="auth-form-panel">
          <div className="auth-form-inner">
            <div className="auth-eyebrow">
              <span>✦</span> YOUR SPACE TO THINK
            </div>

            <h1>
              {mode === "signup"
                ? "Create your account"
                : "Welcome back"}
            </h1>

            <p className="auth-subtitle">
              {mode === "signup"
                ? "Start exploring new ideas with your personal AI workspace."
                : "Sign in to continue your conversations with Taviro AI."}
            </p>

            <div
              className="auth-mode-tabs"
              role="tablist"
              aria-label="Account access"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === "signin"}
                className={mode === "signin" ? "active" : ""}
                onClick={() => changeMode("signin")}
              >
                Sign in
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={mode === "signup"}
                className={mode === "signup" ? "active" : ""}
                onClick={() => changeMode("signup")}
              >
                Create account
              </button>
            </div>

            <form className="auth-form" onSubmit={handleSubmit}>
              {mode === "signup" && (
                <>
                  <label htmlFor="auth-full-name">Full name</label>
                  <input
                    id="auth-full-name"
                    type="text"
                    autoComplete="name"
                    placeholder="Enter your full name"
                    value={fullName}
                    onChange={(event) =>
                      setFullName(event.target.value)
                    }
                    maxLength={100}
                    required
                  />
                </>
              )}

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

              <div className="auth-label-row">
                <label htmlFor="auth-password">Password</label>

                {mode === "signin" && (
                  <button
                    className="auth-inline-link"
                    type="button"
                    onClick={handleForgotPassword}
                    disabled={loading}
                  >
                    Forgot password?
                  </button>
                )}
              </div>

              <div className="auth-password-wrap">
                <input
                  id="auth-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={
                    mode === "signup"
                      ? "new-password"
                      : "current-password"
                  }
                  placeholder={
                    mode === "signup"
                      ? "At least 6 characters"
                      : "Enter your password"
                  }
                  value={password}
                  onChange={(event) =>
                    setPassword(event.target.value)
                  }
                  minLength={6}
                  required
                />

                <button
                  type="button"
                  className="auth-password-toggle"
                  onClick={() =>
                    setShowPassword((value) => !value)
                  }
                  aria-label={
                    showPassword ? "Hide password" : "Show password"
                  }
                >
                  <EyeIcon visible={showPassword} />
                </button>
              </div>

              {mode === "signup" && (
                <>
                  <label htmlFor="auth-confirm-password">
                    Confirm password
                  </label>

                  <div className="auth-password-wrap">
                    <input
                      id="auth-confirm-password"
                      type={
                        showConfirmPassword ? "text" : "password"
                      }
                      autoComplete="new-password"
                      placeholder="Re-enter your password"
                      value={confirmPassword}
                      onChange={(event) =>
                        setConfirmPassword(event.target.value)
                      }
                      minLength={6}
                      required
                    />

                    <button
                      type="button"
                      className="auth-password-toggle"
                      onClick={() =>
                        setShowConfirmPassword((value) => !value)
                      }
                      aria-label={
                        showConfirmPassword
                          ? "Hide confirm password"
                          : "Show confirm password"
                      }
                    >
                      <EyeIcon visible={showConfirmPassword} />
                    </button>
                  </div>

                  <p className="auth-password-hint">
                    Use at least 6 characters for a stronger start.
                  </p>
                </>
              )}

              {mode === "signin" && (
                <label className="auth-remember">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(event) =>
                      setRememberMe(event.target.checked)
                    }
                  />
                  <span>Remember my email on this device</span>
                </label>
              )}

              {error && (
                <div className="auth-error" role="alert">
                  {error}
                </div>
              )}

              {notice && (
                <div className="auth-notice" role="status">
                  {notice}
                </div>
              )}

              <button
                className="auth-submit"
                type="submit"
                disabled={loading}
              >
                {loading ? (
                  <>
                    <span className="auth-spinner" />
                    Please wait...
                  </>
                ) : mode === "signup" ? (
                  <>
                    Create my account <span>↗</span>
                  </>
                ) : (
                  <>
                    Sign in securely <span>→</span>
                  </>
                )}
              </button>
            </form>

            <div className="auth-social">
              <div className="auth-social-label">or continue with</div>
              <div className="auth-social-row">
                {Object.entries(socialProviders).map(([key, label]) => (
                  <button type="button" key={key} className={key}
                    aria-label={"Continue with " + label}
                    title={"Continue with " + label}
                    disabled={loading || !providers?.[key]}
                    onClick={() => continueWith(key)}>
                    <SocialIcon provider={key} />
                  </button>
                ))}
              </div>
              <small role="status">
                {providers === null ? "Checking sign-in options…" :
                  providers === false ? "Could not check sign-in options. Refresh to retry." :
                  pending.length ? pending.join(" & ") + " · Setup pending" : ""}
              </small>
            </div>

            <div className="auth-switch">
              {mode === "signup"
                ? "Already have an account?"
                : "New to Taviro AI?"}

              <button
                type="button"
                onClick={() =>
                  changeMode(
                    mode === "signup" ? "signin" : "signup"
                  )
                }
              >
                {mode === "signup"
                  ? "Sign in"
                  : "Create an account"}
              </button>
            </div>

            <div className="auth-trust">
              <span>⌑</span>
              Your account is protected by secure authentication.
            </div>

            <footer className="auth-footer">
              <p>Your space to think, create and explore.</p>
              <p className="auth-made-by">
                Made by <span>Harsh Raj</span> ✦
              </p>
            </footer>
          </div>
        </div>

        <AssistantPreview />
      </section>
    </main>
  );
}
