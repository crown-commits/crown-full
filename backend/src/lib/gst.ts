/** GST charged on top of every paid ticket. Keep in sync with GST_PERCENT in the public site (src/lib/pricing.ts). */
export const GST_PERCENT = 18;

/** Rupees (possibly with paise) to whole paise, safe against floating-point drift. */
export const toPaise = (rupees: number) => Math.round(rupees * 100);

/** Splits a pre-tax ticket subtotal into the GST and the amount the guest pays, all in rupees. */
export function withGst(subtotal: number) {
  const subtotalPaise = toPaise(subtotal);
  const gstPaise = Math.round((subtotalPaise * GST_PERCENT) / 100);
  return { subtotal: subtotalPaise / 100, gst: gstPaise / 100, total: (subtotalPaise + gstPaise) / 100 };
}
