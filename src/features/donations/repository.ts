import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";

export const donationMaterialLabels: Record<string, string> = {
  school_supplies: "Útiles escolares",
  electronics: "Electrónicos",
  furniture: "Mobiliario",
  books: "Libros",
  recyclables: "Materiales reciclables",
  organic_waste: "Residuos orgánicos aprovechables",
  other: "Otro recurso",
};

export const organizationTypeLabels: Record<string, string> = {
  school: "Escuela",
  nonprofit: "Organización sin fines de lucro",
  public_institution: "Institución pública",
  community: "Comunidad",
};

export async function getPublicDonationRequests() {
  const supabase = await createSupabaseServerClient();
  const { data: requests, error } = await supabase.from("donation_requests")
    .select("id, organization_id, title, description, material_type, quantity, unit, status, created_at")
    .eq("status", "open")
    .order("created_at", { ascending: false })
    .limit(60);
  if (error || !requests) throw new Error("No fue posible cargar las solicitudes de donación.");
  const organizationIds = [...new Set(requests.map((request) => request.organization_id))];
  const { data: organizations, error: orgError } = organizationIds.length
    ? await supabase.from("organizations").select("id, name, organization_type, municipality, state").in("id", organizationIds).eq("verification_status", "approved")
    : { data: [], error: null };
  if (orgError || !organizations) throw new Error("No fue posible cargar las instituciones.");
  const organizationById = new Map(organizations.map((organization) => [organization.id, organization]));
  return requests.flatMap((request) => {
    const organization = organizationById.get(request.organization_id);
    return organization ? [{ ...request, organization }] : [];
  });
}

export async function getDonationWorkspace() {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return null;
  const { data: organizations, error: organizationError } = await supabase.rpc("get_my_organization");
  if (organizationError) throw new Error("No fue posible cargar el perfil institucional.");
  const organization = organizations?.[0] ?? null;
  const { data: sentOffers, error: sentError } = await supabase.from("donation_offers")
    .select("id, request_id, offered_quantity, note, status, created_at")
    .eq("donor_id", user.id)
    .order("created_at", { ascending: false }).limit(50);
  if (sentError || !sentOffers) throw new Error("No fue posible cargar tus donaciones ofrecidas.");

  if (!organization) return { user, organization: null, requests: [], receivedOffers: [], sentOffers, requestTitles: new Map<string, string>() };

  const { data: requests, error: requestError } = await supabase.from("donation_requests")
    .select("id, organization_id, title, description, material_type, quantity, unit, status, created_at")
    .eq("organization_id", organization.id)
    .order("created_at", { ascending: false }).limit(50);
  if (requestError || !requests) throw new Error("No fue posible cargar tus solicitudes.");
  const requestIds = requests.map((request) => request.id);
  const { data: receivedOffers, error: receivedError } = requestIds.length
    ? await supabase.from("donation_offers").select("id, request_id, offered_quantity, note, status, created_at").in("request_id", requestIds).order("created_at", { ascending: false })
    : { data: [], error: null };
  if (receivedError || !receivedOffers) throw new Error("No fue posible cargar las ofertas recibidas.");
  return {
    user,
    organization,
    requests,
    receivedOffers,
    sentOffers,
    requestTitles: new Map(requests.map((request) => [request.id, request.title])),
  };
}

export async function getPendingOrganizations() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("organizations").select("id, name, organization_type, website, municipality, state, created_at")
    .eq("verification_status", "pending").order("created_at", { ascending: true }).limit(100);
  if (error || !data) throw new Error("No fue posible cargar la revisión institucional.");
  return data;
}
