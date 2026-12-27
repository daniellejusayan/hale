import { Link } from "react-router";
import { Logo } from "../components/ui/Logo.jsx";
import { ButtonLink } from "../components/ui/Button.jsx";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center px-5">
      <Link to="/" aria-label="Hale home" className="mb-10">
        <Logo />
      </Link>
      <div className="rule-head">
        <h1 className="text-[2rem] font-extrabold">This page doesn't exist</h1>
      </div>
      <p className="mt-2 text-ink-2">The link may be old or mistyped. Head back to your day.</p>
      <ButtonLink to="/dashboard" className="mt-6 self-start">
        Go to today
      </ButtonLink>
    </div>
  );
}
