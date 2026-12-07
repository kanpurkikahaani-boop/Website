/** Where each kind of item lives on the site (used by ♡ Save, reviews and the chatbot items). */
export const placeHref = (city: string, slug: string) => (city === "kanpur" ? `/tourism#${slug}` : `/cities/${city}#${slug}`);
export const foodHref = (city: string, kind: string, slug: string) =>
  city !== "kanpur" ? `/cities/${city}#${slug}` : kind === "street" ? `/food-nightlife#${slug}` : `/food-nightlife?tab=${kind}#${slug}`;
export const stayHref = (city: string, id: string) => `/discover-stay/accommodation?city=${city}#${id}`;
