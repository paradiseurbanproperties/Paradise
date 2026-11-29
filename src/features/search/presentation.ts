import { platformTimeZone } from "@/config/locale";

export const conditionLabels: Record<string, string> = {
  new: "Nuevo",
  like_new: "Como nuevo",
  good: "Buen estado",
  fair: "Estado aceptable",
  for_parts: "Para reparar o piezas",
};

export const circularityLabels: Record<string, string> = {
  reused: "Reutilizado",
  restored: "Restaurado",
  refurbished: "Reacondicionado",
  recycled_material: "Hecho con material reciclado",
  reusable_material: "Material reutilizable",
};

export function formatMxn(minorUnits: number) {
  return new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(minorUnits / 100);
}

export function formatListingDate(value: string) {
  return new Intl.DateTimeFormat("es-MX", {
    dateStyle: "long",
    timeZone: platformTimeZone,
  }).format(new Date(value));
}
