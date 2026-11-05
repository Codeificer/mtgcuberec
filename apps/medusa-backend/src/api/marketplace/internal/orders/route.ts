import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import {
  boundedPage,
  marketplaceError,
  marketplaceIdentity,
  marketplaceService,
  sellerForUser,
} from "../../../../lib/marketplace-api";

export async function GET(request: MedusaRequest, response: MedusaResponse) {
  try {
    const identity = marketplaceIdentity(request);
    const service = marketplaceService(request);
    const { limit, offset } = boundedPage(request);
    const role = request.query.role === "buyer" ? "buyer" : "seller";
    if (role === "buyer") {
      const [orders, count] = await service.listAndCountMarketplaceOrders(
        { buyer_reference: identity.userId },
        { take: limit, skip: offset, order: { created_at: "DESC" } },
      );
      const orderIds = orders.map((order) => order.id);
      const sellerOrders = orderIds.length
        ? await service.listSellerOrders({ marketplace_order_id: orderIds })
        : [];
      const sellerOrderIds = sellerOrders.map((order) => order.id);
      const sellerIds = [
        ...new Set(sellerOrders.map((order) => order.seller_id)),
      ];
      const [sellers, lines, feedback, unpackingVideos, packingVideos] =
        await Promise.all([
          sellerIds.length
            ? service.listMarketplaceSellers({ id: sellerIds })
            : [],
          sellerOrderIds.length
            ? service.listMarketplaceOrderLines({
                seller_order_id: sellerOrderIds,
              })
            : [],
          sellerOrderIds.length
            ? service.listSellerFeedbacks({ seller_order_id: sellerOrderIds })
            : [],
          sellerOrderIds.length
            ? service.listOrderVideoes({
                seller_order_id: sellerOrderIds,
              })
            : [],
          sellerOrderIds.length
            ? service.listPackingEvidences({
                seller_order_id: sellerOrderIds,
                share_with_buyer: true,
              })
            : [],
        ]);
      const sellerById = new Map<string, any>(
        sellers.map((seller): [string, any] => [seller.id, seller]),
      );
      const linesBySellerOrder = new Map<string, typeof lines>();
      for (const line of lines)
        linesBySellerOrder.set(line.seller_order_id, [
          ...(linesBySellerOrder.get(line.seller_order_id) ?? []),
          line,
        ]);
      const feedbackBySellerOrder = new Map<string, any>(
        feedback.map((item): [string, any] => [item.seller_order_id, item]),
      );
      const videoBySellerOrder = new Map<string, any>(
        unpackingVideos.map((item): [string, any] => [
          item.seller_order_id,
          {
            id: item.id,
            url: item.url,
            original_filename: item.original_filename,
            mime_type: item.mime_type,
            size_bytes: item.size_bytes,
            created_at: item.created_at,
          },
        ]),
      );
      const packingVideoBySellerOrder = new Map<string, any>(
        packingVideos.map((item): [string, any] => [
          item.seller_order_id,
          {
            id: item.id,
            url: item.url,
            original_filename: item.original_filename,
            mime_type: item.mime_type,
            size_bytes: item.size_bytes,
            created_at: item.created_at,
          },
        ]),
      );
      const childrenByOrder = new Map<string, Array<Record<string, unknown>>>();
      for (const sellerOrder of sellerOrders) {
        const {
          shipping_label: _shippingLabel,
          return_record: _returnRecord,
          ...buyerSafeOrder
        } = sellerOrder;
        const seller = sellerById.get(sellerOrder.seller_id);
        const child = {
          ...buyerSafeOrder,
          seller: seller
            ? { slug: seller.slug, displayName: seller.display_name }
            : null,
          lines: linesBySellerOrder.get(sellerOrder.id) ?? [],
          feedback: feedbackBySellerOrder.get(sellerOrder.id) ?? null,
          unpackingVideo: videoBySellerOrder.get(sellerOrder.id) ?? null,
          packingVideo: packingVideoBySellerOrder.get(sellerOrder.id) ?? null,
        };
        childrenByOrder.set(sellerOrder.marketplace_order_id, [
          ...(childrenByOrder.get(sellerOrder.marketplace_order_id) ?? []),
          child,
        ]);
      }
      return response.json({
        orders: orders.map((order) => ({
          ...order,
          sellerOrders: childrenByOrder.get(order.id) ?? [],
        })),
        count,
      });
    }
    const seller = await sellerForUser(service, identity.userId);
    if (!seller) return response.json({ orders: [], count: 0 });
    const [orders, count] = await service.listAndCountSellerOrders(
      { seller_id: seller.id },
      { take: limit, skip: offset, order: { created_at: "DESC" } },
    );
    const orderIds = orders.map((order) => order.marketplace_order_id);
    const parents = orderIds.length
      ? await service.listMarketplaceOrders({ id: orderIds })
      : [];
    const sellerOrderIds = orders.map((order) => order.id);
    const [lines, packingVideos] = await Promise.all([
      sellerOrderIds.length
        ? service.listMarketplaceOrderLines({
            seller_order_id: sellerOrderIds,
          })
        : [],
      sellerOrderIds.length
        ? service.listPackingEvidences({ seller_order_id: sellerOrderIds })
        : [],
    ]);
    const parentById = new Map(parents.map((order) => [order.id, order]));
    const linesBySellerOrder = new Map<string, typeof lines>();
    for (const line of lines)
      linesBySellerOrder.set(line.seller_order_id, [
        ...(linesBySellerOrder.get(line.seller_order_id) ?? []),
        line,
      ]);
    const packingVideoBySellerOrder = new Map(
      packingVideos.map((item): [string, (typeof packingVideos)[number]] => [
        item.seller_order_id,
        item,
      ]),
    );
    response.json({
      orders: orders.map((order) => ({
        ...order,
        marketplaceOrder: parentById.get(order.marketplace_order_id) ?? null,
        lines: linesBySellerOrder.get(order.id) ?? [],
        packingVideo: packingVideoBySellerOrder.get(order.id) ?? null,
      })),
      count,
    });
  } catch (error) {
    marketplaceError(response, error);
  }
}
