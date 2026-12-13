import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { AuthFrame, Field, PasswordField } from "@/components/layout/AuthFrame";
import { Spinner } from "@/components/ui/primitives";
import { useAuth } from "@/context/AuthContext";
import { getErrorMessage } from "@/lib/utils";

const Login = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, isAuthenticated, isAdmin } = useAuth();
  const from = (location.state as { from?: string } | null)?.from;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (isAuthenticated && !busy) return <Navigate to={from || (isAdmin ? "/admin" : "/")} replace />;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!email.trim() || !password) return setError("Please enter your email and password.");
    setBusy(true);
    setError("");
    try {
      const user = await login(email, password);
      toast.success(`Welcome back, ${user.firstName}!`);
      navigate(from || (user.role === "admin" ? "/admin" : "/"), { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, "Couldn't sign you in. Please try again."));
      setBusy(false);
    }
  };

  return (
    <AuthFrame
      kicker="Welcome back"
      title={
        <>
          Sign <span className="italic text-sheen">in</span>
        </>
      }
      subtitle="Pick up where you left off — your bag, wishlist and orders are waiting."
      footer={
        <>
          New to Sri Pothys?{" "}
          <Link to="/signup" state={location.state} className="font-semibold text-foreground underline-offset-4 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field id="email" label="Email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" required />
        <PasswordField id="password" label="Password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Your password" required />
        {error && (
          <p className="rounded-2xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm" role="alert">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy} className="btn-sheen w-full !min-h-14 text-base">
          {busy ? <Spinner className="h-5 w-5" /> : null} {busy ? "Signing in…" : "Sign in"} {!busy && <ArrowRight className="h-4 w-4" />}
        </button>
      </form>
    </AuthFrame>
  );
};

export default Login;
