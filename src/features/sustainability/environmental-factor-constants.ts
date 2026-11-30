export const environmentalIndicatorDefinitions = {
  avoided_waste_kg: {
    label: "Residuos evitados",
    unit: "kg/item",
  },
  avoided_co2e_kg: {
    label: "CO₂e estimado evitado",
    unit: "kgCO2e/item",
  },
  water_saved_l: {
    label: "Agua estimada ahorrada",
    unit: "L/item",
  },
  recovered_material_kg: {
    label: "Material recuperado",
    unit: "kg/item",
  },
} as const;

export type EnvironmentalIndicatorCode = keyof typeof environmentalIndicatorDefinitions;

export const environmentalFactorStatusLabels = {
  pending_review: "Pendiente de revisión",
  active: "Aprobado; no se usa en cálculos aún",
  rejected: "Rechazado",
  retired: "Retirado",
  superseded: "Sustituido por una versión posterior",
} as const;

export const environmentalFactorReasonLabels = {
  methodology_reviewed: "Metodología revisada",
  source_unverified: "Fuente no verificable",
  methodology_incomplete: "Metodología incompleta",
  scope_not_applicable: "Alcance no aplicable",
  source_superseded: "Fuente sustituida",
  methodology_outdated: "Metodología desactualizada",
  administrative_correction: "Corrección administrativa",
  superseded_by_approved_version: "Sustituido por una versión aprobada",
} as const;

export const environmentalFactorRejectionReasons = [
  "source_unverified",
  "methodology_incomplete",
  "scope_not_applicable",
] as const;

export const environmentalFactorRetirementReasons = [
  "source_superseded",
  "methodology_outdated",
  "administrative_correction",
] as const;
