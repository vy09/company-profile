export const PRODUCT_CATALOG_CHANNEL = "dwi-teknik-product-catalog";

export function notifyProductCatalogUpdated() {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel(PRODUCT_CATALOG_CHANNEL);
  channel.postMessage({ type: "updated" });
  channel.close();
}
