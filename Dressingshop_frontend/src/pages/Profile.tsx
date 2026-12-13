import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Bell, Heart, LayoutDashboard, LogOut, MapPin, Package, Pencil, Plus, Star, Trash2, User as UserIcon, X } from "lucide-react";
import { toast } from "sonner";
import { PageHero, Spinner } from "@/components/ui/primitives";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { useWishlist } from "@/context/WishlistContext";
import { apiRequest } from "@/services/api";
import { ADDRESS_FIELDS, EMPTY_ADDRESS, toAddressForm, validateAddress, type AddressErrors, type AddressForm } from "@/lib/address";
import { cn, formatDate, getErrorMessage } from "@/lib/utils";
import type { Address, User, UserPreferences } from "@/types";

type Tab = "details" | "addresses" | "preferences";

const TABS: Array<{ value: Tab; label: string; icon: typeof UserIcon }> = [
  { value: "details", label: "Details", icon: UserIcon },
  { value: "addresses", label: "Addresses", icon: MapPin },
  { value: "preferences", label: "Notifications", icon: Bell },
];

const PREFERENCE_LABELS: Array<{ key: keyof UserPreferences; label: string; hint: string }> = [
  { key: "emailNotifications", label: "Email updates", hint: "Order confirmations and shipping updates by email" },
  { key: "smsNotifications", label: "SMS updates", hint: "Delivery alerts on your phone" },
  { key: "pushNotifications", label: "New arrivals", hint: "Hear about new collections and festive drops" },
];

const DetailsTab = () => {
  const { user, token, updateUser } = useAuth();
  const [form, setForm] = useState({
    firstName: user?.firstName || "",
    lastName: user?.lastName || "",
    phone: user?.phone || "",
    gender: user?.gender || "",
    dateOfBirth: user?.dateOfBirth ? user.dateOfBirth.slice(0, 10) : "",
  });
  const [saving, setSaving] = useState(false);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.firstName.trim() || !form.lastName.trim()) return toast.error("Please enter your first and last name");
    setSaving(true);
    try {
      const data = await apiRequest<{ user: User }>("/auth/profile", { method: "PUT", token, body: form });
      updateUser(data.user);
      toast.success("Profile saved");
    } catch (error) {
      toast.error("Couldn't save your profile", { description: getErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  };

  const set = (key: keyof typeof form) => (event: { target: { value: string } }) => setForm((current) => ({ ...current, [key]: event.target.value }));

  return (
    <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
      <div>
        <label htmlFor="first-name" className="label">First name</label>
        <input id="first-name" value={form.firstName} onChange={set("firstName")} autoComplete="given-name" maxLength={50} className="input" />
      </div>
      <div>
        <label htmlFor="last-name" className="label">Last name</label>
        <input id="last-name" value={form.lastName} onChange={set("lastName")} autoComplete="family-name" maxLength={50} className="input" />
      </div>
      <div>
        <label htmlFor="email" className="label">Email</label>
        <input id="email" value={user?.email || ""} disabled className="input opacity-60" />
      </div>
      <div>
        <label htmlFor="phone" className="label">Phone</label>
        <input id="phone" value={form.phone} onChange={set("phone")} autoComplete="tel" inputMode="tel" maxLength={20} placeholder="10-digit mobile number" className="input" />
      </div>
      <div>
        <label htmlFor="gender" className="label">Gender</label>
        <select id="gender" value={form.gender} onChange={set("gender")} className="input">
          <option value="">Prefer not to say</option>
          <option value="Female">Female</option>
          <option value="Male">Male</option>
          <option value="Other">Other</option>
        </select>
      </div>
      <div>
        <label htmlFor="dob" className="label">Date of birth</label>
        <input id="dob" type="date" value={form.dateOfBirth} onChange={set("dateOfBirth")} max={new Date().toISOString().slice(0, 10)} className="input" />
      </div>
      <div className="sm:col-span-2">
        <button type="submit" disabled={saving} className="btn-primary">
          {saving && <Spinner className="h-4 w-4" />} Save changes
        </button>
      </div>
    </form>
  );
};

const AddressesTab = () => {
  const { token } = useAuth();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [form, setForm] = useState<AddressForm>(EMPTY_ADDRESS);
  const [errors, setErrors] = useState<AddressErrors>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    apiRequest<{ addresses: Address[] }>("/users/addresses", { token })
      .then((data) => setAddresses(data.addresses ?? []))
      .catch((error) => toast.error("Couldn't load addresses", { description: getErrorMessage(error) }))
      .finally(() => setLoading(false));
  }, [token]);

  const open = (address?: Address) => {
    setErrors({});
    setForm(address ? toAddressForm(address) : EMPTY_ADDRESS);
    setEditing(address ? address._id : "new");
  };

  const request = async (action: () => Promise<{ addresses: Address[] }>, success: string) => {
    setBusy(true);
    try {
      const data = await action();
      setAddresses(data.addresses ?? []);
      toast.success(success);
      return true;
    } catch (error) {
      toast.error(getErrorMessage(error));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const found = validateAddress(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    const ok =
      editing === "new"
        ? await request(() => apiRequest("/users/addresses", { method: "POST", token, body: form }), "Address added")
        : await request(() => apiRequest(`/users/addresses/${editing}`, { method: "PUT", token, body: form }), "Address updated");
    if (ok) setEditing(null);
  };

  if (loading) return <div className="skeleton h-32 rounded-2xl" />;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {addresses.map((entry) => (
          <div key={entry._id} className={cn("rounded-2xl border p-4 text-sm", entry.isDefault ? "border-foreground/50" : "border-border")}>
            <div className="flex items-start justify-between gap-2">
              <p className="flex items-center gap-2 font-semibold">
                {entry.name}
                {entry.isDefault && <span className="chip !min-h-5 !px-2 text-[10px]">Default</span>}
              </p>
              <div className="-mr-2 -mt-2 flex">
                <button onClick={() => open(entry)} className="btn-icon !h-9 !w-9 border-0" aria-label="Edit address">
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => window.confirm("Delete this address?") && void request(() => apiRequest(`/users/addresses/${entry._id}`, { method: "DELETE", token }), "Address deleted")}
                  className="btn-icon !h-9 !w-9 border-0"
                  aria-label="Delete address"
                  disabled={busy}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            <p className="mt-1.5 text-muted-foreground">
              {entry.address}, {entry.city}, {entry.state} – {entry.pincode}
            </p>
            <p className="mt-1 text-muted-foreground">{entry.phone}</p>
            {!entry.isDefault && (
              <button
                onClick={() => void request(() => apiRequest(`/users/addresses/${entry._id}`, { method: "PUT", token, body: { isDefault: true } }), "Default address updated")}
                disabled={busy}
                className="mt-3 inline-flex items-center gap-1 text-xs font-semibold hover:underline"
              >
                <Star className="h-3 w-3" /> Make default
              </button>
            )}
          </div>
        ))}
        {addresses.length < 10 && editing === null && (
          <button onClick={() => open()} className="flex min-h-28 items-center justify-center gap-2 rounded-2xl border border-dashed border-border text-sm font-semibold transition hover:border-foreground/40">
            <Plus className="h-4 w-4" /> Add address
          </button>
        )}
      </div>

      <AnimatePresence>
        {editing !== null && (
          <motion.form initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} onSubmit={submit} className="rounded-2xl border border-border p-5" noValidate>
            <div className="mb-4 flex items-center justify-between">
              <p className="font-semibold">{editing === "new" ? "New address" : "Edit address"}</p>
              <button type="button" onClick={() => setEditing(null)} className="btn-icon !h-9 !w-9 border-0" aria-label="Cancel">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {ADDRESS_FIELDS.map((field) => (
                <div key={field.key} className={cn(field.wide && "sm:col-span-2")}>
                  <label htmlFor={`profile-${field.key}`} className="label">{field.label}</label>
                  <input
                    id={`profile-${field.key}`}
                    value={form[field.key]}
                    onChange={(event) => setForm((current) => ({ ...current, [field.key]: event.target.value }))}
                    placeholder={field.placeholder}
                    autoComplete={field.autoComplete}
                    inputMode={field.inputMode}
                    maxLength={field.maxLength}
                    className={cn("input", errors[field.key] && "border-destructive")}
                    aria-invalid={Boolean(errors[field.key])}
                  />
                  {errors[field.key] && <p className="mt-1 text-xs text-destructive">{errors[field.key]}</p>}
                </div>
              ))}
            </div>
            <button type="submit" disabled={busy} className="btn-primary mt-5">
              {busy && <Spinner className="h-4 w-4" />} Save address
            </button>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
};

const PreferencesTab = () => {
  const { user, token, updateUser } = useAuth();
  const [prefs, setPrefs] = useState<UserPreferences>({ emailNotifications: true, smsNotifications: true, pushNotifications: true, ...user?.preferences });

  const toggle = async (key: keyof UserPreferences) => {
    const previous = prefs;
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    try {
      const data = await apiRequest<{ preferences: UserPreferences }>("/users/preferences", { method: "PUT", token, body: { [key]: next[key] } });
      if (user) updateUser({ ...user, preferences: data.preferences });
    } catch (error) {
      setPrefs(previous);
      toast.error("Couldn't save preference", { description: getErrorMessage(error) });
    }
  };

  return (
    <ul className="divide-y divide-border">
      {PREFERENCE_LABELS.map(({ key, label, hint }) => (
        <li key={key} className="flex items-center justify-between gap-4 py-4 first:pt-0">
          <div>
            <p className="text-sm font-semibold">{label}</p>
            <p className="text-xs text-muted-foreground">{hint}</p>
          </div>
          <button
            role="switch"
            aria-checked={Boolean(prefs[key])}
            aria-label={label}
            onClick={() => void toggle(key)}
            className={cn("relative h-7 w-12 shrink-0 rounded-full transition-colors", prefs[key] ? "bg-sheen" : "bg-muted")}
          >
            <span className={cn("absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all", prefs[key] ? "left-6" : "left-1")} />
          </button>
        </li>
      ))}
    </ul>
  );
};

const Profile = () => {
  const navigate = useNavigate();
  const { user, isAdmin, logout } = useAuth();
  const { totalItems } = useCart();
  const { items: saved } = useWishlist();
  const [tab, setTab] = useState<Tab>("details");

  if (!user) return null;
  const initials = `${user.firstName.charAt(0)}${user.lastName.charAt(0)}`.toUpperCase();

  const signOut = () => {
    logout();
    toast.success("Signed out");
    navigate("/");
  };

  return (
    <>
      <PageHero kicker="Account" title={<>Hello, <span className="italic text-sheen">{user.firstName}</span></>} />
      <section className="container grid gap-6 py-10 lg:grid-cols-[320px_1fr]">
        <aside className="space-y-4 lg:sticky lg:top-28 lg:self-start">
          <div className="surface-strong p-6">
            <div className="flex items-center gap-4">
              <span className="ring-sheen flex h-16 w-16 items-center justify-center rounded-full bg-card font-display text-2xl">{initials}</span>
              <div className="min-w-0">
                <p className="truncate font-semibold">
                  {user.firstName} {user.lastName}
                </p>
                <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                {user.createdAt && <p className="mt-1 text-[11px] text-muted-foreground">Member since {formatDate(user.createdAt)}</p>}
              </div>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-2">
              <Link to="/wishlist" className="rounded-2xl bg-muted/60 p-3 text-center transition hover:bg-muted">
                <Heart className="mx-auto h-4 w-4" />
                <p className="mt-1 text-lg font-semibold">{saved.length}</p>
                <p className="text-[11px] text-muted-foreground">Saved</p>
              </Link>
              <Link to="/cart" className="rounded-2xl bg-muted/60 p-3 text-center transition hover:bg-muted">
                <Package className="mx-auto h-4 w-4" />
                <p className="mt-1 text-lg font-semibold">{totalItems}</p>
                <p className="text-[11px] text-muted-foreground">In bag</p>
              </Link>
            </div>
          </div>
          <nav className="surface p-2">
            <Link to="/orders" className="btn-ghost w-full !justify-start">
              <Package className="h-4 w-4" /> My orders
            </Link>
            {isAdmin && (
              <Link to="/admin" className="btn-ghost w-full !justify-start">
                <LayoutDashboard className="h-4 w-4" /> Admin dashboard
              </Link>
            )}
            <button onClick={signOut} className="btn-ghost w-full !justify-start text-destructive">
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </nav>
        </aside>

        <div className="surface p-5 sm:p-7">
          <div className="mb-6 flex gap-1 overflow-x-auto rounded-full bg-muted/60 p-1 scrollbar-hide">
            {TABS.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                onClick={() => setTab(value)}
                className={cn("flex h-10 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 text-sm font-semibold transition", tab === value ? "bg-card shadow-sm" : "text-muted-foreground hover:text-foreground")}
              >
                <Icon className="h-4 w-4" /> {label}
              </button>
            ))}
          </div>
          {tab === "details" && <DetailsTab />}
          {tab === "addresses" && <AddressesTab />}
          {tab === "preferences" && <PreferencesTab />}
        </div>
      </section>
    </>
  );
};

export default Profile;
