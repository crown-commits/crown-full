export const site = {
  legalName: "The Crown Palace",
  address: {
    line1: "Makronia Road, near Hawk Canteen",
    city: "Sagar",
    state: "Madhya Pradesh",
    pin: null as string | null,
  },
} as const;

export function fullAddress() {
  const { line1, city, state, pin } = site.address;
  return [line1, city, pin ? `${state} ${pin}` : state].join(", ");
}
