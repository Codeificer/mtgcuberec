import Link from "next/link";
import {
  SellerShipFromAddressForm,
  SellNav,
} from "@/components/seller-workspace";
import { requireSellerPage, sellerShipFromAddress } from "@/lib/seller-data";

export const metadata = { title: "Seller settings" };
export const dynamic = "force-dynamic";

export default async function SellerSettingsPage() {
  const { identity, state } = await requireSellerPage("/sell/settings");
  if (!state.seller)
    return (
      <main className="shell content-section">
        <Link href="/sell">Create a seller profile</Link>
      </main>
    );
  return (
    <>
      <section className="page-hero">
        <div className="shell">
          <p className="eyebrow eyebrow--mint">Seller settings</p>
          <h1>{state.seller.display_name}</h1>
          <p>
            Public profile, fulfillment defaults, returns, and payout readiness.
          </p>
        </div>
      </section>
      <section className="content-section content-section--tint">
        <div className="shell">
          <SellNav />
          <div className="seller-settings-grid">
            <section className="info-card">
              <h2>Public profile</h2>
              <dl>
                <div>
                  <dt>Storefront</dt>
                  <dd>
                    <Link href={`/shop/sellers/${state.seller.slug}`}>
                      /shop/sellers/{state.seller.slug}
                    </Link>
                  </dd>
                </div>
                <div>
                  <dt>Status</dt>
                  <dd>{state.seller.status}</dd>
                </div>
                <div>
                  <dt>Country</dt>
                  <dd>{state.seller.country_code}</dd>
                </div>
                <div>
                  <dt>Customer service</dt>
                  <dd>{state.seller.customer_service_email}</dd>
                </div>
              </dl>
              <h3>Returns</h3>
              <p>{state.seller.return_policy}</p>
            </section>
            <SellerShipFromAddressForm
              address={sellerShipFromAddress(state.seller)}
            />
            <section className="info-card">
              <h2>Payout readiness</h2>
              <p>
                <strong>{state.seller.payout_onboarding_status}</strong>
              </p>
              <p>
                {identity.phoneVerified
                  ? "Phone verified."
                  : "Verify a phone number before production payouts can be enabled."}
              </p>
              <p className="form-note">
                The development system provider creates held sandbox payouts
                only. Real-money checkout remains disabled until a configured
                marketplace payout provider, verified webhooks, tax, disputes,
                and legal review are complete.
              </p>
              <Link
                className="text-button"
                href="/sell/guide#account-and-payouts"
              >
                Review account and payout requirements
              </Link>
            </section>
            {state.shippingProfiles.map((profile: any) => (
              <section className="info-card" key={profile.id}>
                <h2>{profile.name}</h2>
                <p>
                  Ships from {profile.origin_region}, {profile.origin_country}{" "}
                  in {profile.handling_days} day
                  {profile.handling_days === 1 ? "" : "s"}.
                </p>
                <pre>{JSON.stringify(profile.services, null, 2)}</pre>
                <Link
                  className="text-button"
                  href="/sell/guide#pricing-and-shipping"
                >
                  Review shipping-cost guidance
                </Link>
              </section>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
