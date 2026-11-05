type Fetcher = typeof fetch;

export type ShippingAddress = {
  name: string;
  company?: string;
  street1: string;
  street2?: string;
  city: string;
  state: string;
  zip: string;
  country: string;
  phone?: string;
  email?: string;
};

export type ShippingParcel = {
  length: number;
  width: number;
  height: number;
  weight: number;
};

export class ShippingProviderError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status = 502,
  ) {
    super(message);
    this.name = "ShippingProviderError";
  }
}

function minorAmount(value: unknown): number {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0)
    throw new ShippingProviderError(
      "invalid_rate",
      "The shipping provider returned an invalid rate.",
    );
  return Math.round(amount * 100);
}

function providerMessage(payload: any): string {
  const errors = payload?.error?.errors;
  if (Array.isArray(errors) && errors.length) {
    return errors
      .map((item) => item?.message ?? item?.field)
      .filter(Boolean)
      .join("; ");
  }
  return String(
    payload?.error?.message ??
      payload?.error ??
      "The shipping provider could not complete the request.",
  );
}

export function createEasyPostShipping(
  apiKey = process.env.EASYPOST_API_KEY,
  fetcher: Fetcher = fetch,
) {
  function purchasedLabel(shipment: any, fallbackRateId: string) {
    const rate = shipment.selected_rate ?? {};
    const labelUrl =
      shipment.postage_label?.label_pdf_url ??
      shipment.postage_label?.label_url;
    if (!shipment.tracking_code || !labelUrl) return null;
    return {
      provider: "EASYPOST",
      shipmentId: String(shipment.id),
      rateId: String(rate.id ?? fallbackRateId),
      carrier: String(rate.carrier ?? shipment.tracker?.carrier ?? "Carrier"),
      service: String(rate.service ?? "Shipping"),
      amountMinor: minorAmount(rate.rate ?? 0),
      currency: String(rate.currency ?? "USD").toUpperCase(),
      trackingNumber: String(shipment.tracking_code),
      labelUrl: String(labelUrl),
      purchasedAt: String(shipment.updated_at ?? new Date().toISOString()),
    };
  }

  async function request(path: string, init: RequestInit = {}) {
    if (!apiKey) {
      throw new ShippingProviderError(
        "shipping_unavailable",
        "Integrated label purchasing is not configured yet. Add tracking manually or contact support.",
        503,
      );
    }
    const response = await fetcher(`https://api.easypost.com/v2${path}`, {
      ...init,
      headers: {
        authorization: `Basic ${Buffer.from(`${apiKey}:`).toString("base64")}`,
        "content-type": "application/json",
        ...init.headers,
      },
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new ShippingProviderError(
        "shipping_provider_error",
        providerMessage(payload),
        response.status >= 400 && response.status < 500 ? 400 : 502,
      );
    }
    return payload as any;
  }

  return {
    async rates(input: {
      reference: string;
      toAddress: ShippingAddress;
      fromAddress: ShippingAddress;
      parcel: ShippingParcel;
    }) {
      const shipment = await request("/shipments", {
        method: "POST",
        body: JSON.stringify({
          shipment: {
            reference: input.reference,
            to_address: input.toAddress,
            from_address: input.fromAddress,
            parcel: input.parcel,
            options: { label_format: "PDF", label_size: "4x6" },
          },
        }),
      });
      const rates = Array.isArray(shipment.rates)
        ? shipment.rates
            .filter((rate: any) => rate?.id && rate?.carrier && rate?.service)
            .map((rate: any) => ({
              id: String(rate.id),
              carrier: String(rate.carrier),
              service: String(rate.service),
              amountMinor: minorAmount(rate.rate),
              currency: String(rate.currency ?? "USD").toUpperCase(),
              etaDays:
                typeof rate.delivery_days === "number"
                  ? rate.delivery_days
                  : null,
              deliveryDate: rate.delivery_date ?? null,
            }))
            .sort((left: any, right: any) =>
              left.currency === right.currency
                ? left.amountMinor - right.amountMinor
                : left.currency.localeCompare(right.currency),
            )
        : [];
      if (!shipment.id || !rates.length) {
        throw new ShippingProviderError(
          "rates_unavailable",
          "No carrier rates are available for this address and parcel.",
          409,
        );
      }
      return { shipmentId: String(shipment.id), rates };
    },

    async purchase(input: {
      shipmentId: string;
      rateId: string;
      reference: string;
    }) {
      const quoted = await request(
        `/shipments/${encodeURIComponent(input.shipmentId)}`,
      );
      if (String(quoted.reference ?? "") !== input.reference) {
        throw new ShippingProviderError(
          "shipment_mismatch",
          "This rate quote does not belong to the selected order.",
          409,
        );
      }
      const recovered = purchasedLabel(quoted, input.rateId);
      if (recovered) return recovered;
      const purchased = await request(
        `/shipments/${encodeURIComponent(input.shipmentId)}/buy`,
        {
          method: "POST",
          body: JSON.stringify({ rate: { id: input.rateId } }),
        },
      );
      const label = purchasedLabel(purchased, input.rateId);
      if (!label) {
        throw new ShippingProviderError(
          "label_unavailable",
          "Postage was purchased, but the printable label was not returned. Contact support before buying again.",
          502,
        );
      }
      return label;
    },
  };
}
