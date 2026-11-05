import type { Context } from "@medusajs/framework/types";
import {
  InjectManager,
  InjectTransactionManager,
  MedusaContext,
  MedusaService,
  generateEntityId,
} from "@medusajs/framework/utils";
import type { EntityManager } from "@mikro-orm/knex";
import {
  normalizeGiftCardCode,
  type GiftCardDeliveryMethod,
} from "@repo/gift-cards";
import {
  decryptGiftCardValue,
  encryptGiftCardValue,
  generateGiftCardAccessToken,
  generateGiftCardCode,
  hashGiftCardValue,
} from "@repo/gift-cards/server";
import GiftCard from "./models/gift-card";
import GiftCardReservation from "./models/gift-card-reservation";

type Row = Record<string, any>;

export class GiftCardRuleError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status = 400,
  ) {
    super(message);
    this.name = "GiftCardRuleError";
  }
}

function first(rows: unknown): Row | null {
  return Array.isArray(rows) && rows.length ? (rows[0] as Row) : null;
}

export function giftCardSecret(): string {
  const value =
    process.env.GIFT_CARD_ENCRYPTION_KEY ??
    (process.env.NODE_ENV === "production"
      ? ""
      : "tcgrec-local-gift-card-encryption-key-v1");
  if (value.length < 32)
    throw new Error(
      "GIFT_CARD_ENCRYPTION_KEY must contain at least 32 characters.",
    );
  return value;
}

export type IssueGiftCardInput = {
  orderId: string;
  orderLineId: string;
  sequence: number;
  amount: number;
  currency: string;
  deliveryMethod: GiftCardDeliveryMethod;
  recipientName: string;
  recipientEmail: string | null;
  senderName: string;
  message: string | null;
};

class GiftCardModuleService extends MedusaService({
  GiftCard,
  GiftCardReservation,
}) {
  @InjectTransactionManager()
  protected async issueGiftCard_(
    input: IssueGiftCardInput,
    @MedusaContext() sharedContext?: Context<EntityManager>,
  ) {
    const manager = sharedContext?.transactionManager;
    if (!manager) throw new Error("Gift-card transaction manager unavailable.");
    const existing = first(
      await manager.execute(
        "select * from tcgrec_gift_card where order_line_id = ? and sequence = ? limit 1",
        [input.orderLineId, input.sequence],
      ),
    );
    if (existing) return existing;

    const code = generateGiftCardCode();
    const accessToken = generateGiftCardAccessToken();
    const secret = giftCardSecret();
    const id = generateEntityId(undefined, "gcard");
    await manager.execute(
      `insert into tcgrec_gift_card
       (id, order_id, order_line_id, sequence, code_hash, code_last_four, encrypted_code,
        access_token_hash, encrypted_access_token, initial_balance, balance, reserved_balance,
        currency, status, delivery_method, recipient_name, recipient_email, sender_name, message,
        activated_at, created_at, updated_at)
       values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 'ACTIVE', ?, ?, ?, ?, ?, now(), now(), now())`,
      [
        id,
        input.orderId,
        input.orderLineId,
        input.sequence,
        hashGiftCardValue(code),
        code.slice(-4),
        encryptGiftCardValue(code, secret),
        hashGiftCardValue(accessToken),
        encryptGiftCardValue(accessToken, secret),
        input.amount,
        input.amount,
        input.currency.toLowerCase(),
        input.deliveryMethod,
        input.recipientName,
        input.recipientEmail,
        input.senderName,
        input.message,
      ],
    );
    return first(
      await manager.execute("select * from tcgrec_gift_card where id = ?", [
        id,
      ]),
    );
  }

  @InjectManager()
  async issueGiftCard(
    input: IssueGiftCardInput,
    @MedusaContext() sharedContext?: Context<EntityManager>,
  ) {
    return this.issueGiftCard_(input, sharedContext);
  }

  @InjectTransactionManager()
  protected async reserveGiftCard_(
    input: {
      code: string;
      cartId: string;
      amount: number;
      currency: string;
      expiresAt: Date;
    },
    @MedusaContext() sharedContext?: Context<EntityManager>,
  ) {
    const manager = sharedContext?.transactionManager;
    if (!manager) throw new Error("Gift-card transaction manager unavailable.");
    const normalized = normalizeGiftCardCode(input.code);
    if (!normalized)
      throw new GiftCardRuleError(
        "invalid_code",
        "Enter a valid gift card code.",
      );
    const card = first(
      await manager.execute(
        "select * from tcgrec_gift_card where code_hash = ? for update",
        [hashGiftCardValue(normalized)],
      ),
    );
    if (!card || card.status !== "ACTIVE") {
      throw new GiftCardRuleError(
        "unavailable",
        "That gift card is not active or has no remaining balance.",
        409,
      );
    }
    if (String(card.currency).toLowerCase() !== input.currency.toLowerCase()) {
      throw new GiftCardRuleError(
        "currency_mismatch",
        "That gift card uses a different currency.",
        409,
      );
    }

    const expired = (await manager.execute(
      "select * from tcgrec_gift_card_reservation where gift_card_id = ? and status = 'ACTIVE' and expires_at <= now() for update",
      [card.id],
    )) as Row[];
    if (expired.length) {
      const released = expired.reduce(
        (sum, item) => sum + Number(item.amount),
        0,
      );
      await manager.execute(
        "update tcgrec_gift_card_reservation set status = 'EXPIRED', updated_at = now() where id = any(?)",
        [expired.map((item) => item.id)],
      );
      await manager.execute(
        "update tcgrec_gift_card set reserved_balance = greatest(0, reserved_balance - ?), updated_at = now() where id = ?",
        [released, card.id],
      );
      card.reserved_balance = Math.max(
        0,
        Number(card.reserved_balance) - released,
      );
    }

    const existing = first(
      await manager.execute(
        "select * from tcgrec_gift_card_reservation where gift_card_id = ? and cart_id = ? and status in ('ACTIVE', 'ORDERED') limit 1",
        [card.id, input.cartId],
      ),
    );
    if (existing) return { ...existing, code_last_four: card.code_last_four };

    const available = Number(card.balance) - Number(card.reserved_balance);
    const amount = Math.min(available, input.amount);
    if (!(amount > 0))
      throw new GiftCardRuleError(
        "empty",
        "That gift card has no available balance.",
        409,
      );
    const id = generateEntityId(undefined, "gcres");
    await manager.execute(
      `insert into tcgrec_gift_card_reservation
       (id, gift_card_id, cart_id, amount, currency, status, expires_at, created_at, updated_at)
       values (?, ?, ?, ?, ?, 'ACTIVE', ?, now(), now())`,
      [
        id,
        card.id,
        input.cartId,
        amount,
        input.currency.toLowerCase(),
        input.expiresAt,
      ],
    );
    await manager.execute(
      "update tcgrec_gift_card set reserved_balance = reserved_balance + ?, updated_at = now() where id = ?",
      [amount, card.id],
    );
    return {
      id,
      gift_card_id: card.id,
      cart_id: input.cartId,
      amount,
      currency: input.currency.toLowerCase(),
      code_last_four: card.code_last_four,
    };
  }

  @InjectManager()
  async reserveGiftCard(
    input: {
      code: string;
      cartId: string;
      amount: number;
      currency: string;
      expiresAt: Date;
    },
    @MedusaContext() sharedContext?: Context<EntityManager>,
  ) {
    return this.reserveGiftCard_(input, sharedContext);
  }

  @InjectTransactionManager()
  protected async releaseReservation_(
    reservationId: string,
    @MedusaContext() sharedContext?: Context<EntityManager>,
  ) {
    const manager = sharedContext?.transactionManager;
    if (!manager) throw new Error("Gift-card transaction manager unavailable.");
    const reservation = first(
      await manager.execute(
        "select * from tcgrec_gift_card_reservation where id = ? for update",
        [reservationId],
      ),
    );
    if (!reservation || reservation.status !== "ACTIVE") return reservation;
    await manager.execute(
      "update tcgrec_gift_card_reservation set status = 'RELEASED', updated_at = now() where id = ?",
      [reservation.id],
    );
    await manager.execute(
      "update tcgrec_gift_card set reserved_balance = greatest(0, reserved_balance - ?), updated_at = now() where id = ?",
      [reservation.amount, reservation.gift_card_id],
    );
    return reservation;
  }

  @InjectManager()
  async releaseReservation(
    reservationId: string,
    @MedusaContext() sharedContext?: Context<EntityManager>,
  ) {
    return this.releaseReservation_(reservationId, sharedContext);
  }

  async attachCreditLine(reservationId: string, creditLineId: string) {
    return this.updateGiftCardReservations({
      id: reservationId,
      credit_line_id: creditLineId,
    } as any);
  }

  @InjectTransactionManager()
  protected async markCartOrdered_(
    input: { cartId: string; orderId: string; consume: boolean },
    @MedusaContext() sharedContext?: Context<EntityManager>,
  ) {
    const manager = sharedContext?.transactionManager;
    if (!manager) throw new Error("Gift-card transaction manager unavailable.");
    const reservations = (await manager.execute(
      "select * from tcgrec_gift_card_reservation where cart_id = ? and status in ('ACTIVE', 'ORDERED') for update",
      [input.cartId],
    )) as Row[];
    for (const reservation of reservations) {
      if (input.consume) {
        const card = first(
          await manager.execute(
            "select * from tcgrec_gift_card where id = ? for update",
            [reservation.gift_card_id],
          ),
        );
        if (!card) continue;
        const balance = Math.max(
          0,
          Number(card.balance) - Number(reservation.amount),
        );
        await manager.execute(
          "update tcgrec_gift_card set balance = ?, reserved_balance = greatest(0, reserved_balance - ?), status = ?, updated_at = now() where id = ?",
          [
            balance,
            reservation.amount,
            balance === 0 ? "REDEEMED" : "ACTIVE",
            card.id,
          ],
        );
        await manager.execute(
          "update tcgrec_gift_card_reservation set status = 'CONSUMED', order_id = ?, consumed_at = now(), updated_at = now() where id = ?",
          [input.orderId, reservation.id],
        );
      } else {
        await manager.execute(
          "update tcgrec_gift_card_reservation set status = 'ORDERED', order_id = ?, updated_at = now() where id = ?",
          [input.orderId, reservation.id],
        );
      }
    }
    return reservations.length;
  }

  @InjectManager()
  async markCartOrdered(
    input: { cartId: string; orderId: string; consume: boolean },
    @MedusaContext() sharedContext?: Context<EntityManager>,
  ) {
    return this.markCartOrdered_(input, sharedContext);
  }

  @InjectTransactionManager()
  protected async consumeOrder_(
    orderId: string,
    @MedusaContext() sharedContext?: Context<EntityManager>,
  ) {
    const manager = sharedContext?.transactionManager;
    if (!manager) throw new Error("Gift-card transaction manager unavailable.");
    const reservations = (await manager.execute(
      "select * from tcgrec_gift_card_reservation where order_id = ? and status = 'ORDERED' for update",
      [orderId],
    )) as Row[];
    for (const reservation of reservations) {
      const card = first(
        await manager.execute(
          "select * from tcgrec_gift_card where id = ? for update",
          [reservation.gift_card_id],
        ),
      );
      if (!card) continue;
      const balance = Math.max(
        0,
        Number(card.balance) - Number(reservation.amount),
      );
      await manager.execute(
        "update tcgrec_gift_card set balance = ?, reserved_balance = greatest(0, reserved_balance - ?), status = ?, updated_at = now() where id = ?",
        [
          balance,
          reservation.amount,
          balance === 0 ? "REDEEMED" : "ACTIVE",
          card.id,
        ],
      );
      await manager.execute(
        "update tcgrec_gift_card_reservation set status = 'CONSUMED', consumed_at = now(), updated_at = now() where id = ?",
        [reservation.id],
      );
    }
    return reservations.length;
  }

  @InjectManager()
  async consumeOrder(
    orderId: string,
    @MedusaContext() sharedContext?: Context<EntityManager>,
  ) {
    return this.consumeOrder_(orderId, sharedContext);
  }

  async cardByAccessToken(accessToken: string) {
    const cards = await this.listGiftCards(
      { access_token_hash: hashGiftCardValue(accessToken) } as any,
      { take: 1 },
    );
    return cards[0] ?? null;
  }

  reveal(card: Row) {
    const secret = giftCardSecret();
    return {
      ...card,
      code: decryptGiftCardValue(String(card.encrypted_code), secret),
      accessToken: decryptGiftCardValue(
        String(card.encrypted_access_token),
        secret,
      ),
    };
  }
}

export default GiftCardModuleService;
