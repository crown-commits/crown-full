/** GST added to every paid ticket. Keep in sync with GST_PERCENT in backend/src/lib/gst.ts, which sets the charge. */
export const GST_PERCENT = 18;

/** Mirrors the backend calculation so the page shows exactly what Razorpay will charge. */
export function withGst(subtotal: number) {
  const subtotalPaise = Math.round(subtotal * 100);
  const gstPaise = Math.round((subtotalPaise * GST_PERCENT) / 100);
  return { subtotal: subtotalPaise / 100, gst: gstPaise / 100, total: (subtotalPaise + gstPaise) / 100 };
}
