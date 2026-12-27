import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { Logo } from "../components/ui/Logo.jsx";
import { Button } from "../components/ui/Button.jsx";
import { Field, Input, PasswordInput } from "../components/ui/Field.jsx";
import { useAuth } from "../context/AuthContext.jsx";

function AuthLayout({ title, intro, children, footer }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex h-18 w-full max-w-6xl items-center px-5 sm:px-8">
        <Link to="/" aria-label="Hale home">
          <Logo />
        </Link>
      </header>
      <main className="flex flex-1 items-start justify-center px-5 pt-6 pb-16 sm:items-center sm:pt-0">
        <div className="w-full max-w-md">
          <div className="rule-head">
            <h1 className="text-[2rem] font-extrabold">{title}</h1>
            {intro && <p className="mt-1 text-muted">{intro}</p>}
          </div>
          <div className="mt-6">{children}</div>
          {footer && <p className="mt-6 text-center text-ink-2">{footer}</p>}
        </div>
      </main>
    </div>
  );
}

function FormError({ message }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
      {message}
    </p>
  );
}

export function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const user = await login(form.email, form.password);
      navigate(user.emailVerified === false ? "/verify-email" : user.onboarded ? location.state?.from || "/dashboard" : "/welcome", { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <AuthLayout title="Welcome back" intro="Log in to see today's progress." footer={<>New to Hale? <Link to="/register" className="font-bold text-pandan-text underline-offset-2 hover:underline">Create an account</Link></>}>
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <FormError message={error} />
        <Field label="Email">
          {(p) => <Input {...p} type="email" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />}
        </Field>
        <Field label="Password">
          {(p) => <PasswordInput {...p} autoComplete="current-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />}
        </Field>
        <Button type="submit" size="lg" loading={busy} className="mt-2 w-full">
          Log in
        </Button>
      </form>
    </AuthLayout>
  );
}

function passwordStrength(pw) {
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (pw.length >= 12) score += 1;
  if (/[A-Za-z]/.test(pw) && /\d/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw) || /[A-Z]/.test(pw)) score += 1;
  return score; // 0–4
}
const STRENGTH = ["Too short", "Weak", "Okay", "Good", "Strong"];

export function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const strength = passwordStrength(form.password);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    const local = {};
    if (!form.name.trim()) local.name = "Enter your name";
    if (!/^\S+@\S+\.\S+$/.test(form.email)) local.email = "Enter a valid email address";
    if (form.password.length < 8) local.password = "Use at least 8 characters";
    else if (!/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) local.password = "Include at least one letter and one number";
    setErrors(local);
    if (Object.keys(local).length) return;

    setBusy(true);
    try {
      await register(form.name.trim(), form.email, form.password);
      navigate("/verify-email", { replace: true });
    } catch (err) {
      setErrors(err.fields || {});
      setError(Object.keys(err.fields || {}).length ? "" : err.message);
      setBusy(false);
    }
  };

  return (
    <AuthLayout title="Create your account" intro="It takes a minute. You can change everything later." footer={<>Already have an account? <Link to="/login" className="font-bold text-pandan-text underline-offset-2 hover:underline">Log in</Link></>}>
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <FormError message={error} />
        <Field label="Name" error={errors.name}>
          {(p) => <Input {...p} autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />}
        </Field>
        <Field label="Email" error={errors.email}>
          {(p) => <Input {...p} type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />}
        </Field>
        <Field label="Password" error={errors.password} hint="At least 8 characters, with a letter and a number.">
          {(p) => <PasswordInput {...p} autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />}
        </Field>
        {form.password && (
          <div aria-live="polite" className="-mt-2">
            <div className="flex gap-1" aria-hidden>
              {[1, 2, 3, 4].map((i) => (
                <span key={i} className={`h-1.5 flex-1 rounded-full ${strength >= i ? (strength >= 3 ? "bg-pandan" : "bg-turmeric") : "bg-line"}`} />
              ))}
            </div>
            <p className="mt-1 text-sm text-muted">Password strength: {STRENGTH[strength]}</p>
          </div>
        )}
        <Button type="submit" size="lg" loading={busy} className="mt-2 w-full">
          Create account
        </Button>
        <p className="text-sm text-muted">Your password is stored as a secure hash. Nobody, including us, can read it.</p>
      </form>
    </AuthLayout>
  );
}

/** Seconds left until `at` (ms), ticking down once a second. */
function useCountdown(at) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!at || at <= Date.now()) return undefined;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [at]);
  return Math.max(0, Math.ceil(((at ?? 0) - now) / 1000));
}

export function VerifyEmail() {
  const { user, verification, verifyEmail, resendCode, cancelSignup, logout } = useAuth();
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);
  const wait = useCountdown(verification?.resendAt);
  const email = verification?.sentTo || user.email;

  const submit = async (e) => {
    e.preventDefault();
    setNotice("");
    if (!/^\d{6}$/.test(code)) return setError("Enter the 6-digit code from the email.");
    setError("");
    setBusy(true);
    try {
      const u = await verifyEmail(code);
      navigate(u.onboarded ? "/dashboard" : "/welcome", { replace: true });
    } catch (err) {
      setError(err.fields?.code || err.message);
      setBusy(false);
    }
  };

  const resend = async () => {
    setError("");
    setNotice("");
    setSending(true);
    try {
      await resendCode();
      setCode("");
      setNotice(`New code sent to ${email}. Older codes no longer work.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  const linkClass = "font-bold text-pandan-text underline-offset-2 hover:underline";
  return (
    <AuthLayout
      title="Check your email"
      intro={<>We sent a 6-digit code to <strong className="text-ink">{email}</strong>. Enter it to finish creating your account.</>}
      footer={
        <>
          Wrong email?{" "}
          <button type="button" className={linkClass} onClick={() => cancelSignup().catch((err) => setError(err.message))}>
            Use a different one
          </button>
          <span className="mx-2 text-muted" aria-hidden>·</span>
          <button type="button" className={linkClass} onClick={logout}>
            Log out
          </button>
        </>
      }
    >
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <FormError message={error} />
        {notice && (
          <p role="status" className="rounded-xl bg-pandan-soft px-4 py-3 text-sm text-pandan-text">
            {notice}
          </p>
        )}
        <Field label="Verification code" hint="It can take a minute to arrive. Check your spam or promotions folder too.">
          {(p) => (
            <Input
              {...p}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              autoFocus
              className="text-center text-2xl font-bold tracking-[0.4em]"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            />
          )}
        </Field>
        <Button type="submit" size="lg" loading={busy} className="w-full">
          Verify email
        </Button>
        <Button variant="secondary" loading={sending} disabled={wait > 0} onClick={resend} className="w-full">
          {wait > 0 ? `Send a new code in ${wait}s` : "Send a new code"}
        </Button>
        <p className="text-sm text-muted">The code works for 15 minutes. This makes sure the email belongs to you.</p>
      </form>
    </AuthLayout>
  );
}
