import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ShieldCheck, Truck } from "lucide-react";
import { AddToCartForm } from "@/components/add-to-cart-form";
import { GearUnavailable } from "@/components/gear-catalog";
import { GearArt } from "@/components/gear-art";
import { gearPath } from "@/lib/game-routes";
import {
  getProductByHandle,
  isStoreConfigured,
  type GearProduct,
} from "@/lib/medusa-store";
import type { Game } from "@/lib/site-data";

export async function GearDetail({
  handle,
  game,
}: {
  handle: string;
  game?: Game;
}) {
  const configured = isStoreConfigured();
  let product: GearProduct | null = null;
  let failed = !configured;

  if (configured) {
    try {
      product = await getProductByHandle(handle);
    } catch {
      failed = true;
    }
    if (!failed && !product) notFound();
  }

  return (
    <section className="content-section gear-detail-section">
      <div className="shell">
        <Link className="gear-back" href={gearPath(game)}>
          <ArrowLeft size={16} aria-hidden="true" /> All gear
        </Link>

        {failed || !product ? (
          <GearUnavailable configured={configured} />
        ) : (
          <div className="gear-detail">
            <div className="gear-detail__art">
              <GearArt category={product.category?.handle} />
            </div>
            <div className="gear-detail__info">
              {product.category && (
                <p className="eyebrow">{product.category.name}</p>
              )}
              <h1>{product.title}</h1>
              {product.subtitle && (
                <p className="gear-detail__subtitle">{product.subtitle}</p>
              )}
              {product.description && <p>{product.description}</p>}

              <AddToCartForm
                variants={product.variants}
                optionLabel={product.optionLabel}
                game={game}
              />

              <ul className="gear-assurances">
                <li>
                  <Truck size={16} aria-hidden="true" /> Ships within the United
                  States
                </li>
                <li>
                  <ShieldCheck size={16} aria-hidden="true" /> Inventory is
                  tracked for the exact option you select
                </li>
              </ul>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
