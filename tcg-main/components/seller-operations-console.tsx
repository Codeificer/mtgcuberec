"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  Barcode,
  CircleDollarSign,
  PackageCheck,
  RefreshCw,
  RotateCcw,
  Tags,
  Truck,
} from "lucide-react";

type Item = Record<string, any>;
function money(value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(value / 100);
}
function minor(value: FormDataEntryValue | null) {
  return Math.round(Number(value || 0) * 100);
}
async function command(body: unknown) {
  const response = await fetch("/api/marketplace/seller-tools", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-idempotency-key": crypto.randomUUID(),
    },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "Seller operation failed.");
  return data;
}
function barcodeBits(value: string) {
  return [...value].flatMap((character) =>
    Number(character.charCodeAt(0)).toString(2).padStart(8, "0").split(""),
  );
}

export function SellerOperationsConsole({ initial }: { initial: Item }) {
  const [selectedInventory, setSelectedInventory] = useState(new Set<string>());
  const [message, setMessage] = useState("");
  const inventory = Array.isArray(initial.inventory) ? initial.inventory : [];
  const orders = Array.isArray(initial.orders) ? initial.orders : [];
  const tax = initial.tax ?? {};
  const labels = useMemo(
    () => inventory.filter((item: Item) => selectedInventory.has(item.id)),
    [inventory, selectedInventory],
  );
  async function run(body: unknown, success: string, reload = true) {
    setMessage("");
    try {
      const result = await command(body);
      setMessage(success);
      if (reload) window.setTimeout(() => window.location.reload(), 350);
      return result;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Operation failed.");
      return null;
    }
  }
  function downloadTax() {
    const rows = [
      ["Metric", "USD"],
      ["Gross sales", Number(tax.grossMinor || 0) / 100],
      ["Fees", Number(tax.feesMinor || 0) / 100],
      ["Refunds", Number(tax.refundsMinor || 0) / 100],
      ["Payouts", Number(tax.payoutsMinor || 0) / 100],
      ["Net", Number(tax.netMinor || 0) / 100],
    ];
    const blob = new Blob([rows.map((row) => row.join(",")).join("\n")], {
      type: "text/csv",
    });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `tcgrec-tax-summary-${new Date().getFullYear()}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  }
  return (
    <div className="seller-operations">
      <section className="ops-card ops-card--wide">
        <header>
          <Tags />
          <div>
            <p className="eyebrow">Inventory economics & bulk editor</p>
            <h2>Cost, margin, condition, quantity, price, and state</h2>
          </div>
        </header>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (!selectedInventory.size)
              return setMessage("Select inventory rows first.");
            const d = new FormData(event.currentTarget);
            const optionalMoney = (name: string) =>
              String(d.get(name) ?? "").trim() ? minor(d.get(name)) : undefined;
            void run(
              {
                action: "inventory.bulk",
                input: {
                  inventoryItemIds: [...selectedInventory],
                  condition: d.get("condition") || undefined,
                  quantity: String(d.get("quantity") ?? "").trim()
                    ? Number(d.get("quantity"))
                    : undefined,
                  unitPriceMinor: optionalMoney("price"),
                  listingState: d.get("listingState") || undefined,
                  acquisitionCostMinor: optionalMoney("cost"),
                  inboundShippingMinor: optionalMoney("inboundShipping"),
                  costAdjustmentMinor: optionalMoney("adjustment"),
                  storageLocation:
                    String(d.get("location") ?? "").trim() || undefined,
                },
              },
              `Updated ${selectedInventory.size} inventory rows.`,
            );
          }}
        >
          <div className="ops-toolbar">
            <select className="field" name="condition" defaultValue="">
              <option value="">Keep condition</option>
              <option value="NEAR_MINT">Near mint</option>
              <option value="LIGHTLY_PLAYED">Lightly played</option>
              <option value="MODERATELY_PLAYED">Moderately played</option>
              <option value="HEAVILY_PLAYED">Heavily played</option>
              <option value="DAMAGED">Damaged</option>
            </select>
            <input
              className="field"
              name="quantity"
              type="number"
              min="0"
              max="999"
              placeholder="Quantity"
            />
            <input
              className="field"
              name="price"
              type="number"
              min=".01"
              step=".01"
              placeholder="Price USD"
            />
            <select className="field" name="listingState" defaultValue="">
              <option value="">Keep listing state</option>
              <option value="ACTIVE">Active</option>
              <option value="PAUSED">Paused</option>
              <option value="DRAFT">Draft</option>
            </select>
            <input
              className="field"
              name="cost"
              type="number"
              min="0"
              step=".01"
              placeholder="Acquisition USD"
            />
            <input
              className="field"
              name="inboundShipping"
              type="number"
              min="0"
              step=".01"
              placeholder="Inbound ship USD"
            />
            <input
              className="field"
              name="adjustment"
              type="number"
              step=".01"
              placeholder="Adjustment USD"
            />
            <input
              className="field"
              name="location"
              maxLength={80}
              placeholder="Bin / shelf"
            />
            <button className="button button--small">Update selected</button>
          </div>
          <div className="ops-inventory-table">
            <table>
              <thead>
                <tr>
                  <th></th>
                  <th>Item</th>
                  <th>Location</th>
                  <th>Cost</th>
                  <th>Price</th>
                  <th>Profit</th>
                  <th>Margin</th>
                </tr>
              </thead>
              <tbody>
                {inventory.map((item: Item) => (
                  <tr key={item.id}>
                    <td>
                      <input
                        type="checkbox"
                        checked={selectedInventory.has(item.id)}
                        onChange={(event) => {
                          const next = new Set(selectedInventory);
                          event.target.checked
                            ? next.add(item.id)
                            : next.delete(item.id);
                          setSelectedInventory(next);
                        }}
                      />
                    </td>
                    <td>
                      <strong>{item.card_name}</strong>
                      <small>
                        {item.condition?.replaceAll("_", " ")} ·{" "}
                        {item.total_quantity} units
                      </small>
                    </td>
                    <td>{item.storage_location || "—"}</td>
                    <td>
                      {money(Number(item.costMinor || 0))}
                      <small>
                        + {money(Number(item.feeMinor || 0))} estimated fee
                      </small>
                    </td>
                    <td>
                      {item.offer
                        ? money(Number(item.offer.unit_price_minor))
                        : "Unlisted"}
                    </td>
                    <td
                      className={
                        Number(item.profitMinor) < 0 ? "ops-negative" : ""
                      }
                    >
                      {money(Number(item.profitMinor || 0))}
                    </td>
                    <td>
                      {(Number(item.marginBasisPoints || 0) / 100).toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </form>
      </section>

      <section className="ops-card">
        <header>
          <RefreshCw />
          <div>
            <p className="eyebrow">Automated repricing</p>
            <h2>Rule-based prices</h2>
          </div>
        </header>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (!selectedInventory.size)
              return setMessage("Select rows with listings first.");
            const d = new FormData(event.currentTarget);
            const offerIds = inventory
              .filter(
                (item: Item) => selectedInventory.has(item.id) && item.offer,
              )
              .map((item: Item) => item.offer.id);
            void run(
              {
                action: "repricing.save",
                input: {
                  offerIds,
                  strategy: d.get("strategy"),
                  adjustmentBasisPoints: Math.round(
                    Number(d.get("adjustment")) * 100,
                  ),
                  minimumMarginBasisPoints: Math.round(
                    Number(d.get("minimumMargin")) * 100,
                  ),
                  minimumPriceMinor: minor(d.get("minimumPrice")),
                  enabled: true,
                  runNow: d.get("runNow") === "on",
                },
              },
              `Saved repricing rules for ${offerIds.length} listings.`,
            );
          }}
        >
          <label>
            Strategy
            <select className="field" name="strategy">
              <option value="INTERNAL_LOWEST">
                Internal lowest competitor
              </option>
              <option value="REFERENCE_PERCENT">Reference price</option>
              <option value="MINIMUM_MARGIN">Minimum margin</option>
            </select>
          </label>
          <label>
            Adjustment %
            <input
              className="field"
              name="adjustment"
              type="number"
              step=".01"
              defaultValue="-1"
            />
          </label>
          <label>
            Minimum margin %
            <input
              className="field"
              name="minimumMargin"
              type="number"
              min="0"
              max="95"
              step=".1"
              defaultValue="20"
            />
          </label>
          <label>
            Minimum price USD
            <input
              className="field"
              name="minimumPrice"
              type="number"
              min=".01"
              step=".01"
              defaultValue=".25"
            />
          </label>
          <label className="check-row">
            <input type="checkbox" name="runNow" defaultChecked /> Apply now
          </label>
          <button className="button button--small">Save rule</button>
        </form>
      </section>

      <section className="ops-card">
        <header>
          <Barcode />
          <div>
            <p className="eyebrow">Barcode & location labels</p>
            <h2>Print storage labels</h2>
          </div>
        </header>
        <p>
          Select inventory rows above, then print labels tied to each inventory
          ID and storage location.
        </p>
        <button
          className="button button--small"
          onClick={() => window.print()}
          disabled={!labels.length}
        >
          Print {labels.length || "selected"} labels
        </button>
        <div className="storage-label-sheet">
          {labels.map((item: Item) => (
            <article key={item.id}>
              <strong>{item.card_name}</strong>
              <span>{item.storage_location || "Unassigned"}</span>
              <svg
                viewBox="0 0 160 34"
                role="img"
                aria-label={`Barcode ${item.id}`}
              >
                {barcodeBits(item.id).map((bit, index) =>
                  bit === "1" ? (
                    <rect key={index} x={index * 2} width="1.5" height="28" />
                  ) : null,
                )}
              </svg>
              <small>{item.id}</small>
            </article>
          ))}
        </div>
      </section>

      <section className="ops-card ops-card--wide">
        <header>
          <Truck />
          <div>
            <p className="eyebrow">Shipping labels & fulfillment evidence</p>
            <h2>Buy postage while you fulfill each order</h2>
          </div>
        </header>
        <p>
          Open Seller orders to compare live rates, purchase and print a 4 × 6
          label without a personal carrier account, record tracking, and attach
          an optional packing video to the order.
        </p>
        <Link className="button button--small" href="/sell/orders">
          Open seller orders
        </Link>
      </section>

      <section className="ops-card">
        <header>
          <PackageCheck />
          <div>
            <p className="eyebrow">Vacation mode</p>
            <h2>Pause new orders</h2>
          </div>
        </header>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const d = new FormData(event.currentTarget);
            const enabled = d.get("enabled") === "on";
            void run(
              {
                action: "vacation.update",
                input: { enabled, message: d.get("message") },
              },
              enabled
                ? "Storefront preserved; new orders paused."
                : "Store reopened for new orders.",
            );
          }}
        >
          <label className="check-row">
            <input
              type="checkbox"
              name="enabled"
              defaultChecked={Boolean(initial.seller?.vacation_enabled)}
            />{" "}
            Pause new orders
          </label>
          <label>
            Storefront notice
            <textarea
              className="field"
              name="message"
              maxLength={240}
              defaultValue={
                initial.seller?.vacation_message ??
                "Away briefly. Existing orders are still being handled."
              }
            />
          </label>
          <button className="button button--small">Save vacation mode</button>
        </form>
      </section>

      <section className="ops-card">
        <header>
          <CircleDollarSign />
          <div>
            <p className="eyebrow">Seller tax center</p>
            <h2>Sales, fees, refunds, and payouts</h2>
          </div>
        </header>
        <dl className="tax-summary">
          <div>
            <dt>Gross sales</dt>
            <dd>{money(Number(tax.grossMinor || 0))}</dd>
          </div>
          <div>
            <dt>Fees</dt>
            <dd>{money(Number(tax.feesMinor || 0))}</dd>
          </div>
          <div>
            <dt>Refunds</dt>
            <dd>{money(Number(tax.refundsMinor || 0))}</dd>
          </div>
          <div>
            <dt>Payouts</dt>
            <dd>{money(Number(tax.payoutsMinor || 0))}</dd>
          </div>
          <div>
            <dt>Net</dt>
            <dd>{money(Number(tax.netMinor || 0))}</dd>
          </div>
        </dl>
        <button className="button button--small" onClick={downloadTax}>
          Download tax summary CSV
        </button>
        <p className="form-note">
          Operational summary only. Provider-issued tax forms will appear here
          when applicable.
        </p>
      </section>

      <section className="ops-card ops-card--wide">
        <header>
          <RotateCcw />
          <div>
            <p className="eyebrow">Returns management</p>
            <h2>Labels, inspection, and partial resolutions</h2>
          </div>
        </header>
        <form
          className="return-console"
          onSubmit={(event) => {
            event.preventDefault();
            const d = new FormData(event.currentTarget);
            void run(
              {
                action: "return.update",
                input: {
                  sellerOrderNumber: d.get("orderNumber"),
                  action: d.get("resolution"),
                  amountMinor: String(d.get("amount") ?? "").trim()
                    ? minor(d.get("amount"))
                    : undefined,
                  inspectionNotes: d.get("notes"),
                  restockQuantity: Number(d.get("restockQuantity") || 0),
                },
              },
              "Return record updated.",
            );
          }}
        >
          <select className="field" name="orderNumber" required>
            <option value="">Choose order</option>
            {orders.map((order: Item) => (
              <option key={order.id} value={order.order_number}>
                {order.order_number}
              </option>
            ))}
          </select>
          <select className="field" name="resolution">
            <option value="AUTHORIZE">Authorize & issue return label</option>
            <option value="RECEIVE">Mark received & inspect</option>
            <option value="PARTIAL_REFUND">Partial refund</option>
            <option value="FULL_REFUND">Full refund</option>
            <option value="DENY">Deny return</option>
          </select>
          <input
            className="field"
            name="amount"
            type="number"
            min="0"
            step=".01"
            placeholder="Resolution USD"
          />
          <input
            className="field"
            name="restockQuantity"
            type="number"
            min="0"
            placeholder="Restock quantity"
          />
          <textarea
            className="field"
            name="notes"
            maxLength={2000}
            placeholder="Inspection notes and resolution detail"
          />
          <button className="button button--small">Record resolution</button>
        </form>
      </section>
      {message && (
        <p className="ops-message" role="status">
          {message}
        </p>
      )}
    </div>
  );
}
