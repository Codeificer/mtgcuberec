import type { MedusaContainer } from "@medusajs/framework/types";
import { MARKETPLACE_MODULE } from "../modules/marketplace";
import type MarketplaceModuleService from "../modules/marketplace/service";

export default async function expireMarketplaceReservations(container: MedusaContainer) {
  const service = container.resolve<MarketplaceModuleService>(MARKETPLACE_MODULE);
  await service.expireReservations();
}

export const config = { name: "expire-marketplace-reservations", schedule: "*/5 * * * *" };
