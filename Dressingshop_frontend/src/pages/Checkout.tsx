import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { Banknote, Check, CreditCard, Lock, MapPin, Plus, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { PageHero, SmartImage, Spinner } from "@/components/ui/primitives";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { apiRequest } from "@/services/api";
import { cn, formatPrice, getErrorMessage, shippingFor } from "@/lib/utils";
import { ADDRESS_FIELDS, EMPTY_ADDRESS, toAddressForm, validateAddress, type AddressErrors, type AddressForm } from "@/lib/address";
import type { Address, CartItem, Order } from "@/types";

const PAYMENTS = [
  { value: "cod", label: "Cash on delivery", hint: "Pay in cash when your order arrives", icon: Banknote },
  { value: "upi", label: "UPI on delivery", hint: "Scan and pay with any UPI app at your door", icon: Smartphone },
  { value: "card", label: "Card on delivery", hint: "Debit or credit card on the delivery device", icon: CreditCard },
] as const;

type PaymentMethod = (typeof PAYMENTS)[number]["value"];

const Checkout = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { token, user } = useAuth();
  const { items: cartItems, isLoading: cartLoading, clearCart } = useCart();
  const buyNow = (location.state as { buyNow?: CartItem } | null)?.buyNow;
  const lines = useMemo(() => (buyNow ? [buyNow] : cartItems), [buyNow, cartItems]);

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loadingAddresses, setLoadingAddresses] = useState(true);
  const [selectedId, setSelectedId] = useState<string>("new");
  const [form, setForm] = useState<AddressForm>({ ...EMPTY_ADDRESS, name: user ? `${user.firstName} ${user.lastName}`.trim() : "", phone: user?.phone || "" });
  const [errors, setErrors] = useState<AddressErrors>({});
  const [saveAddress, setSaveAddress] = useState(true);
  const [payment, setPayment] = useState<PaymentMethod>("cod");
  const [notes, setNotes] = useState("");
  const [placing, setPlacing] = useState(false);

  useEffect(() => {
    apiRequest<{ addresses: Address[] }>("/users/addresses", { token })
      .then((data) => {
        const list = data.addresses ?? [];
        setAddresses(list);
        const preferred = list.find((entry) => entry.isDefault) || list[0];
        if (preferred) setSelectedId(preferred._id);
      })
      .catch(() => undefined)
      .finally(() => setLoadingAddresses(false));
  }, [token]);

  const subtotal = lines.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const shipping = shippingFor(subtotal);
  const total = subtotal + shipping;

  if (!buyNow && !cartLoading && cartItems.length === 0 && !placing) return <Navigate to="/cart" replace />;

  const placeOrder = async (event: FormEvent) => {
    event.preventDefault();
    const usingSaved = selectedId !== "new";
    const saved = addresses.find((entry) => entry._id === selectedId);
    const address: AddressForm = usingSaved && saved
      ? toAddressForm(saved)
      : { ...form, pincode: form.pincode.trim(), phone: form.phone.trim() };

    if (!usingSaved) {
      const found = validateAddress(address);
      setErrors(found);
      if (Object.keys(found).length) {
        toast.error("Please check your delivery address");
        return;
      }
    }

    setPlacing(true);
    try {
      if (!usingSaved && saveAddress && addresses.length < 10) {
        await apiRequest("/users/addresses", { method: "POST", token, body: address }).catch(() => undefined);
      }
      const data = await apiRequest<{ order: Order }>("/orders", {
        method: "POST",
        token,
        body: {
          items: lines.map((item) => ({ productKey: item.productKey, quantity: item.quantity, selectedSize: item.selectedSize })),
          address,
          paymentMethod: payment,
          notes: notes.trim() || undefined,
          clearCartAfterOrder: !buyNow,
        },
      });
      if (!buyNow) await clearCart().catch(() => undefined);
      navigate("/order-success", { replace: true, state: { order: data.order } });
    } catch (error) {
      toast.error("Couldn't place your order", { description: getErrorMessage(error) });
      setPlacing(false);
    }
  };

  return (
    <>
      <PageHero kicker="Checkout" title={<>Almost <span className="italic text-sheen">yours</span></>} description="Confirm where it's going and how you'd like to pay on delivery." />

      <form onSubmit={placeOrder} className="container grid gap-8 py-10 lg:grid-cols-[1fr_400px]" noValidate>
        <div className="space-y-6">
          {/* Address */}
          <section className="surface p-5 sm:p-7">
            <div className="mb-5 flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-foreground font-mono text-xs text-background">1</span>
              <h2 className="text-3xl">Delivery address</h2>
            </div>

            {loadingAddresses ? (
              <div className="skeleton h-24 rounded-2xl" />
            ) : (
              addresses.length > 0 && (
                <div className="mb-5 grid gap-3 sm:grid-cols-2">
                  {addresses.map((entry) => (
                    <button
                      type="button"
                      key={entry._id}
                      onClick={() => setSelectedId(entry._id)}
                      className={cn("relative rounded-2xl border p-4 text-left text-sm transition", selectedId === entry._id ? "border-foreground bg-muted/50" : "border-border hover:border-foreground/40")}
                      aria-pressed={selectedId === entry._id}
                    >
                      {selectedId === entry._id && (
                        <span className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-foreground text-background">
                          <Check className="h-3 w-3" />
                        </span>
                      )}
                      <p className="flex items-center gap-2 pr-6 font-semibold">
                        <MapPin className="h-3.5 w-3.5" /> {entry.name}
                        {entry.isDefault && <span className="chip !min-h-5 !px-2 text-[10px]">Default</span>}
                      </p>
                      <p className="mt-1.5 text-muted-foreground">
                        {entry.address}, {entry.city}, {entry.state} – {entry.pincode}
                      </p>
                      <p className="mt-1 text-muted-foreground">{entry.phone}</p>
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setSelectedId("new")}
                    className={cn("flex min-h-24 items-center justify-center gap-2 rounded-2xl border border-dashed p-4 text-sm font-semibold transition", selectedId === "new" ? "border-foreground bg-muted/50" : "border-border hover:border-foreground/40")}
                  >
                    <Plus className="h-4 w-4" /> New address
                  </button>
                </div>
              )
            )}

            {selectedId === "new" && (
              <div className="grid gap-4 sm:grid-cols-2">
                {ADDRESS_FIELDS.map((field) => (
                  <div key={field.key} className={cn(field.wide && "sm:col-span-2")}>
                    <label htmlFor={`addr-${field.key}`} className="label">
                      {field.label}
                    </label>
                    <input
                      id={`addr-${field.key}`}
                      value={form[field.key]}
                      onChange={(event) => {
                        setForm((current) => ({ ...current, [field.key]: event.target.value }));
                        if (errors[field.key]) setErrors((current) => ({ ...current, [field.key]: undefined }));
                      }}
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
                {addresses.length < 10 && (
                  <label className="flex cursor-pointer items-center gap-2 text-sm sm:col-span-2">
                    <input type="checkbox" checked={saveAddress} onChange={(event) => setSaveAddress(event.target.checked)} className="h-4 w-4 accent-[hsl(var(--rose))]" />
                    Save this address for next time
                  </label>
                )}
              </div>
            )}
          </section>

          {/* Payment */}
          <section className="surface p-5 sm:p-7">
            <div className="mb-5 flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-foreground font-mono text-xs text-background">2</span>
              <h2 className="text-3xl">Payment</h2>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {PAYMENTS.map(({ value, label, hint, icon: Icon }) => (
                <button
                  type="button"
                  key={value}
                  onClick={() => setPayment(value)}
                  className={cn("rounded-2xl border p-4 text-left transition", payment === value ? "border-foreground bg-muted/50" : "border-border hover:border-foreground/40")}
                  aria-pressed={payment === value}
                >
                  <Icon className="h-5 w-5" />
                  <p className="mt-3 text-sm font-semibold">{label}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
                </button>
              ))}
            </div>
            <p className="mt-4 flex items-start gap-2 text-xs text-muted-foreground">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Nothing is charged now. You pay when the order is delivered.
            </p>
            <label htmlFor="order-notes" className="label mt-6">
              Delivery note <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            <textarea id="order-notes" value={notes} onChange={(event) => setNotes(event.target.value)} rows={2} maxLength={500} placeholder="Gate code, preferred delivery time…" className="input" />
          </section>
        </div>

        {/* Summary */}
        <aside className="lg:sticky lg:top-28 lg:self-start">
          <div className="surface-strong p-6">
            <h2 className="text-3xl">Order summary</h2>
            <ul className="mt-5 max-h-72 space-y-4 overflow-y-auto pr-1">
              {lines.map((item) => (
                <li key={item.id} className="flex gap-3">
                  <div className="relative h-20 w-16 shrink-0 overflow-hidden rounded-xl">
                    <SmartImage src={item.image} alt={item.name} className="absolute inset-0 h-full w-full object-cover" />
                    <span className="absolute right-1 top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-foreground px-1 text-[10px] font-semibold text-background">{item.quantity}</span>
                  </div>
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="line-clamp-2 font-medium">{item.name}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">Size {item.selectedSize}</p>
                  </div>
                  <p className="text-sm font-semibold">{formatPrice(item.price * item.quantity)}</p>
                </li>
              ))}
            </ul>
            <dl className="mt-5 space-y-2.5 border-t border-border pt-5 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Subtotal</dt>
                <dd>{formatPrice(subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Shipping</dt>
                <dd>{shipping ? formatPrice(shipping) : "Free"}</dd>
              </div>
              <div className="flex items-end justify-between pt-2">
                <dt className="font-semibold">Total</dt>
                <dd className="font-display text-4xl leading-none">{formatPrice(total)}</dd>
              </div>
            </dl>
            <button type="submit" disabled={placing || lines.length === 0} className="btn-sheen mt-6 w-full !min-h-14 text-base">
              {placing ? <Spinner className="h-5 w-5" /> : <Lock className="h-4 w-4" />} {placing ? "Placing order…" : `Place order · ${formatPrice(total)}`}
            </button>
            <p className="mt-3 text-center text-xs text-muted-foreground">
              By placing the order you agree to our 7-day return policy.{" "}
              <Link to={buyNow ? "/products" : "/cart"} className="underline">
                {buyNow ? "Keep shopping" : "Edit bag"}
              </Link>
            </p>
          </div>
        </aside>
      </form>
    </>
  );
};

export default Checkout;
