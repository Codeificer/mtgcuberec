'use client';

/**
 * Checkout page — handles:
 *   1. Contact info (email)
 *   2. Shipping address
 *   3. Shipping method selection
 *   4. Payment (Stripe card element or other providers configured in Medusa)
 *   5. Order confirmation
 *
 * Uses the Medusa store API directly for payment session creation and order
 * completion. Stripe.js is loaded lazily only if a Stripe payment provider
 * is available on the cart.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft, CheckCircle2, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { useCart } from '@/lib/medusa-cart-context';
import { getMedusaClient, formatPrice, listRegions } from '@/lib/medusa-client';
import { useToast } from '@/hooks/use-toast';

// ── Types ─────────────────────────────────────────────────────────────────────

interface ShippingOption {
  id: string;
  name: string;
  amount: number;
  price_type: string;
}

interface PaymentProvider {
  id: string;
}

type Step = 'address' | 'shipping' | 'payment' | 'review' | 'confirmed';

// ── Page ──────────────────────────────────────────────────────────────────────

export default function CheckoutPage() {
  const router = useRouter();
  const { cart, cartId, clearCart } = useCart();
  const { toast } = useToast();

  const [step, setStep] = useState<Step>('address');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrderId, setConfirmedOrderId] = useState<string | null>(null);

  const [shippingOptions, setShippingOptions] = useState<ShippingOption[]>([]);
  const [selectedShippingId, setSelectedShippingId] = useState<string>('');
  const [paymentProviders, setPaymentProviders] = useState<PaymentProvider[]>([]);
  const [selectedProviderId, setSelectedProviderId] = useState<string>('');

  const [address, setAddress] = useState({
    email: '',
    first_name: '',
    last_name: '',
    address_1: '',
    city: '',
    country_code: 'us',
    postal_code: '',
    phone: '',
  });

  const initRan = useRef(false);

  // ── Set region on cart once ────────────────────────────────────────────────
  useEffect(() => {
    if (initRan.current || !cartId) return;
    initRan.current = true;

    const client = getMedusaClient();
    (async () => {
      try {
        const regions = await listRegions();
        if (regions[0]?.id) {
          await client.store.cart.update(cartId, { region_id: regions[0].id });
        }
      } catch {
        // Non-fatal — cart proceeds without explicit region assignment
      }
    })();
  }, [cartId]);

  // ── Address step: save customer email + shipping address on cart ───────────
  const handleAddressSubmit = async () => {
    if (!cartId) return;
    setSubmitting(true);
    try {
      const client = getMedusaClient();

      // Update cart with customer email
      await client.store.cart.update(cartId, { email: address.email });

      // Add shipping address
      await client.store.cart.update(cartId, {
        shipping_address: {
          first_name: address.first_name,
          last_name: address.last_name,
          address_1: address.address_1,
          city: address.city,
          country_code: address.country_code,
          postal_code: address.postal_code,
          phone: address.phone || undefined,
        },
      });

      // Fetch shipping options for this cart
      const { shipping_options } = await client.store.fulfillment.listCartOptions({
        cart_id: cartId,
      });
      setShippingOptions((shipping_options ?? []) as ShippingOption[]);
      if (shipping_options?.[0]?.id) setSelectedShippingId(shipping_options[0].id);

      setStep('shipping');
    } catch (err: any) {
      toast({ title: 'Error', description: err.message ?? 'Could not save address.', variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  // ── Shipping step: add shipping method to cart ─────────────────────────────
  const handleShippingSubmit = async () => {
    if (!cartId || !selectedShippingId) return;
    setSubmitting(true);
    try {
      const client = getMedusaClient();
      await client.store.cart.addShippingMethod(cartId, {
        option_id: selectedShippingId,
      });

      // Fetch payment providers for the region
      const { payment_providers } = await (client.store as any).paymentProvider?.list?.({ region_id: cart?.region_id }) ?? { payment_providers: [] };
      setPaymentProviders(payment_providers ?? []);
      if (payment_providers?.[0]?.id) setSelectedProviderId(payment_providers[0].id);

      setStep('payment');
    } catch (err: any) {
      toast({ title: 'Error', description: err.message ?? 'Could not select shipping.', variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  // ── Payment step: initialize payment session ───────────────────────────────
  const handlePaymentSubmit = async () => {
    if (!cartId || !selectedProviderId) return;
    setSubmitting(true);
    try {
      const client = getMedusaClient();
      await (client.store.payment as any).initiatePaymentSession?.(cart, {
        provider_id: selectedProviderId,
      });
      setStep('review');
    } catch (err: any) {
      toast({ title: 'Error', description: err.message ?? 'Could not initialize payment.', variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  // ── Review step: complete the cart → create order ─────────────────────────
  const handlePlaceOrder = async () => {
    if (!cartId) return;
    setSubmitting(true);
    try {
      const client = getMedusaClient();
      const { order } = await client.store.cart.complete(cartId);
      clearCart();
      setConfirmedOrderId((order as any)?.id ?? 'completed');
      setStep('confirmed');
    } catch (err: any) {
      toast({ title: 'Error', description: err.message ?? 'Could not place order.', variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  // ── Order confirmed ────────────────────────────────────────────────────────
  if (step === 'confirmed') {
    return (
      <div className="container max-w-xl py-20 text-center space-y-6">
        <CheckCircle2 className="h-16 w-16 mx-auto text-green-500" />
        <h1 className="text-3xl font-bold">Order Confirmed!</h1>
        <p className="text-muted-foreground">
          Thank you for your purchase. A confirmation email will be sent to{' '}
          <strong>{address.email}</strong>.
        </p>
        {confirmedOrderId && confirmedOrderId !== 'completed' && (
          <p className="text-sm text-muted-foreground">
            Order ID: <code className="font-mono">{confirmedOrderId}</code>
          </p>
        )}
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Button asChild variant="outline">
            <Link href="/shop/orders">View Orders</Link>
          </Button>
          <Button asChild>
            <Link href="/shop">Continue Shopping</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="container max-w-xl py-20 text-center space-y-4">
        <p className="text-muted-foreground">Your cart is empty.</p>
        <Button asChild><Link href="/shop">Go to Shop</Link></Button>
      </div>
    );
  }

  const steps: { id: Step; label: string }[] = [
    { id: 'address', label: 'Address' },
    { id: 'shipping', label: 'Shipping' },
    { id: 'payment', label: 'Payment' },
    { id: 'review', label: 'Review' },
  ];
  const stepIdx = steps.findIndex((s) => s.id === step);

  return (
    <div className="container max-w-2xl py-10 space-y-8">
      {/* Back */}
      <Link
        href="/shop/cart"
        className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ChevronLeft className="h-4 w-4" />Back to cart
      </Link>

      <h1 className="text-3xl font-bold">Checkout</h1>

      {/* Step indicators */}
      <div className="flex items-center gap-2">
        {steps.map((s, idx) => (
          <div key={s.id} className="flex items-center gap-2">
            <Badge
              variant={idx <= stepIdx ? 'default' : 'outline'}
              className="text-xs px-2 py-0.5"
            >
              {s.label}
            </Badge>
            {idx < steps.length - 1 && (
              <span className="text-muted-foreground text-xs">→</span>
            )}
          </div>
        ))}
      </div>

      <Separator />

      {/* ── Address Step ──────────────────────────────────────────────────── */}
      {step === 'address' && (
        <div className="space-y-5">
          <h2 className="text-xl font-semibold">Contact &amp; Shipping Address</h2>
          <div className="grid gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email *</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={address.email}
                onChange={(e) => setAddress((a) => ({ ...a, email: e.target.value }))}
              />
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="first_name">First Name *</Label>
                <Input
                  id="first_name"
                  value={address.first_name}
                  onChange={(e) => setAddress((a) => ({ ...a, first_name: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="last_name">Last Name *</Label>
                <Input
                  id="last_name"
                  value={address.last_name}
                  onChange={(e) => setAddress((a) => ({ ...a, last_name: e.target.value }))}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="address_1">Street Address *</Label>
              <Input
                id="address_1"
                value={address.address_1}
                onChange={(e) => setAddress((a) => ({ ...a, address_1: e.target.value }))}
              />
            </div>
            <div className="grid sm:grid-cols-3 gap-4">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="city">City *</Label>
                <Input
                  id="city"
                  value={address.city}
                  onChange={(e) => setAddress((a) => ({ ...a, city: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="postal_code">ZIP *</Label>
                <Input
                  id="postal_code"
                  value={address.postal_code}
                  onChange={(e) => setAddress((a) => ({ ...a, postal_code: e.target.value }))}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="phone">Phone (optional)</Label>
              <Input
                id="phone"
                type="tel"
                value={address.phone}
                onChange={(e) => setAddress((a) => ({ ...a, phone: e.target.value }))}
              />
            </div>
          </div>
          <Button
            size="lg"
            className="w-full sm:w-auto"
            onClick={handleAddressSubmit}
            disabled={
              submitting ||
              !address.email ||
              !address.first_name ||
              !address.last_name ||
              !address.address_1 ||
              !address.city ||
              !address.postal_code
            }
          >
            {submitting ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Saving…</> : 'Continue to Shipping'}
          </Button>
        </div>
      )}

      {/* ── Shipping Step ─────────────────────────────────────────────────── */}
      {step === 'shipping' && (
        <div className="space-y-5">
          <h2 className="text-xl font-semibold">Shipping Method</h2>
          {shippingOptions.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              No shipping options available for your address. Contact us for assistance.
            </p>
          ) : (
            <div className="space-y-3">
              {shippingOptions.map((opt) => (
                <label
                  key={opt.id}
                  className={`flex items-center gap-3 p-4 rounded-lg border cursor-pointer transition-colors ${
                    selectedShippingId === opt.id
                      ? 'border-primary bg-primary/5'
                      : 'hover:border-muted-foreground'
                  }`}
                >
                  <input
                    type="radio"
                    name="shipping"
                    value={opt.id}
                    checked={selectedShippingId === opt.id}
                    onChange={() => setSelectedShippingId(opt.id)}
                    className="sr-only"
                  />
                  <div className="flex-1">
                    <p className="font-medium">{opt.name}</p>
                  </div>
                  <p className="font-semibold">
                    {opt.amount === 0
                      ? 'Free'
                      : formatPrice(opt.amount, cart.currency_code)}
                  </p>
                </label>
              ))}
            </div>
          )}
          <div className="flex gap-3">
            <Button variant="outline" onClick={() => setStep('address')} disabled={submitting}>Back</Button>
            <Button
              size="lg"
              onClick={handleShippingSubmit}
              disabled={submitting || !selectedShippingId}
            >
              {submitting ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Saving…</> : 'Continue to Payment'}
            </Button>
          </div>
        </div>
      )}

      {/* ── Payment Step ──────────────────────────────────────────────────── */}
      {step === 'payment' && (
        <div className="space-y-5">
          <h2 className="text-xl font-semibold">Payment</h2>
          {paymentProviders.length === 0 ? (
            <div className="p-4 rounded-lg border bg-muted text-sm text-muted-foreground">
              <p className="font-medium text-foreground mb-1">No payment providers configured</p>
              <p>
                Set <code>STRIPE_API_KEY</code> in <code>apps/medusa-backend/.env</code> and restart
                the backend to enable Stripe payments. Other providers (PayPal, manual) can be added
                in <code>medusa-config.ts</code>.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {paymentProviders.map((pp) => (
                <label
                  key={pp.id}
                  className={`flex items-center gap-3 p-4 rounded-lg border cursor-pointer transition-colors ${
                    selectedProviderId === pp.id
                      ? 'border-primary bg-primary/5'
                      : 'hover:border-muted-foreground'
                  }`}
                >
                  <input
                    type="radio"
                    name="payment_provider"
                    value={pp.id}
                    checked={selectedProviderId === pp.id}
                    onChange={() => setSelectedProviderId(pp.id)}
                    className="sr-only"
                  />
                  <p className="font-medium capitalize">{pp.id.replace('pp_', '').replace('_', ' ')}</p>
                </label>
              ))}
            </div>
          )}
          <div className="flex gap-3">
            <Button variant="outline" onClick={() => setStep('shipping')} disabled={submitting}>Back</Button>
            <Button
              size="lg"
              onClick={paymentProviders.length === 0 ? () => setStep('review') : handlePaymentSubmit}
              disabled={submitting || (paymentProviders.length > 0 && !selectedProviderId)}
            >
              {submitting ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Saving…</> : 'Review Order'}
            </Button>
          </div>
        </div>
      )}

      {/* ── Review Step ───────────────────────────────────────────────────── */}
      {step === 'review' && (
        <div className="space-y-5">
          <h2 className="text-xl font-semibold">Review Your Order</h2>

          <div className="rounded-lg border divide-y">
            {cart.items.map((item) => (
              <div key={item.id} className="flex items-center gap-3 p-4">
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm line-clamp-1">{item.title}</p>
                  {item.variant?.title && (
                    <p className="text-xs text-muted-foreground">{item.variant.title}</p>
                  )}
                  <p className="text-xs text-muted-foreground">Qty: {item.quantity}</p>
                </div>
                <p className="text-sm font-medium shrink-0">
                  {formatPrice(item.unit_price * item.quantity, cart.currency_code)}
                </p>
              </div>
            ))}
          </div>

          <div className="rounded-lg border p-4 space-y-1 text-sm">
            <p><span className="text-muted-foreground">Ship to:</span> {address.first_name} {address.last_name}, {address.address_1}, {address.city} {address.postal_code}</p>
            <p><span className="text-muted-foreground">Email:</span> {address.email}</p>
          </div>

          <div className="flex justify-between font-semibold text-lg pt-2">
            <span>Total</span>
            <span>{formatPrice(cart.total, cart.currency_code)}</span>
          </div>

          <div className="flex gap-3">
            <Button variant="outline" onClick={() => setStep('payment')} disabled={submitting}>Back</Button>
            <Button
              size="lg"
              onClick={handlePlaceOrder}
              disabled={submitting}
              className="flex-1 sm:flex-none"
            >
              {submitting ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Placing Order…</> : 'Place Order'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
