import type { MedusaContainer } from "@medusajs/framework/types";
import { deleteCartCreditLinesWorkflow } from "@medusajs/medusa/core-flows";
import { GIFT_CARD_MODULE } from "../modules/gift-card";
import type GiftCardModuleService from "../modules/gift-card/service";

export default async function expireGiftCardReservations(
  container: MedusaContainer,
) {
  const service = container.resolve<GiftCardModuleService>(GIFT_CARD_MODULE);
  const reservations = await service.listGiftCardReservations(
    { status: "ACTIVE", expires_at: { $lte: new Date() } } as any,
    { take: 100 },
  );
  for (const reservation of reservations as any[]) {
    await service.releaseReservation(reservation.id);
    if (reservation.credit_line_id) {
      await deleteCartCreditLinesWorkflow(container).run({
        input: { id: [reservation.credit_line_id] },
      });
    }
  }
}

export const config = {
  name: "expire-gift-card-reservations",
  schedule: "*/5 * * * *",
};
