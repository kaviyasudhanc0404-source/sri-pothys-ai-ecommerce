import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, Check } from "lucide-react";
import { toast } from "sonner";
import { AuthFrame, Field, PasswordField } from "@/components/layout/AuthFrame";
import { Spinner } from "@/components/ui/primitives";
import { useAuth } from "@/context/AuthContext";
import { cn, getErrorMessage } from "@/lib/utils";

type FormState = { firstName: string; lastName: string; email: string; phone: string; password: string; confirm: string };
type Errors = Partial<Record<keyof FormState, string>>;

const validate = (form: FormState): Errors => {
  const errors: Errors = {};
  if (!form.firstName.trim()) errors.firstName = "Required";
  if (!form.lastName.trim()) errors.lastName = "Required";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) errors.email = "Enter a valid email address";
  if (form.phone && form.phone.replace(/\D/g, "").length < 10) errors.phone = "Enter a valid 10-digit number";
  if (form.password.length < 6) errors.password = "Use at least 6 characters";
  if (form.confirm !== form.password) errors.confirm = "Passwords don't match";
  return errors;
};

const strength = (password: string) => {
  let score = 0;
  if (password.length >= 8) score++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;
  return score;
};

const Signup = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { register, isAuthenticated } = useAuth();
  const from = (location.state as { from?: string } | null)?.from;
  const [form, setForm] = useState<FormState>({ firstName: "", lastName: "", email: "", phone: "", password: "", confirm: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState("");
  const [busy, setBusy] = useState(false);

  if (isAuthenticated && !busy) return <Navigate to={from || "/"} replace />;

  const set = (key: keyof FormState) => (event: { target: { value: string } }) => {
    setForm((current) => ({ ...current, [key]: event.target.value }));
    if (errors[key]) setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    setServerError("");
    try {
      const user = await register({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || undefined,
        password: form.password,
      });
      toast.success(`Welcome to Sri Pothys, ${user.firstName}!`);
      navigate(from || "/", { replace: true });
    } catch (err) {
      setServerError(getErrorMessage(err, "Couldn't create your account. Please try again."));
      setBusy(false);
    }
  };

  const score = strength(form.password);

  return (
    <AuthFrame
      kicker="Join Sri Pothys"
      title={
        <>
          Create <span className="italic text-sheen">account</span>
        </>
      }
      subtitle="Save favourites, check out faster and get AI-styled picks."
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" state={location.state} className="font-semibold text-foreground underline-offset-4 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div className="grid grid-cols-2 gap-3">
          <Field id="firstName" label="First name" autoComplete="given-name" value={form.firstName} onChange={set("firstName")} error={errors.firstName} maxLength={50} />
          <Field id="lastName" label="Last name" autoComplete="family-name" value={form.lastName} onChange={set("lastName")} error={errors.lastName} maxLength={50} />
        </div>
        <Field id="email" label="Email" type="email" autoComplete="email" value={form.email} onChange={set("email")} error={errors.email} placeholder="you@example.com" />
        <Field id="phone" label="Phone (optional)" type="tel" inputMode="tel" autoComplete="tel" value={form.phone} onChange={set("phone")} error={errors.phone} placeholder="10-digit mobile number" maxLength={20} />
        <div>
          <PasswordField id="password" label="Password" autoComplete="new-password" value={form.password} onChange={set("password")} error={errors.password} placeholder="At least 6 characters" />
          {form.password && (
            <div className="mt-2 flex gap-1" aria-hidden>
              {[0, 1, 2, 3].map((index) => (
                <span key={index} className={cn("h-1 flex-1 rounded-full transition-colors", index < score ? (score >= 3 ? "bg-success" : "bg-gold") : "bg-muted")} />
              ))}
            </div>
          )}
        </div>
        <PasswordField id="confirm" label="Confirm password" autoComplete="new-password" value={form.confirm} onChange={set("confirm")} error={errors.confirm} placeholder="Type it again" />
        {serverError && (
          <p className="rounded-2xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm" role="alert">
            {serverError}
          </p>
        )}
        <button type="submit" disabled={busy} className="btn-sheen w-full !min-h-14 text-base">
          {busy ? <Spinner className="h-5 w-5" /> : <Check className="h-4 w-4" />} {busy ? "Creating account…" : "Create account"} {!busy && <ArrowRight className="h-4 w-4" />}
        </button>
      </form>
    </AuthFrame>
  );
};

export default Signup;
