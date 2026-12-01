"use client";

import { useActionState } from "react";
import type { Database } from "@/types/database.types";
import { updateListingAction } from "@/features/listings/actions";
import { ListingFormFields } from "@/features/listings/listing-form-fields";
import { initialAuthActionState } from "@/features/auth/action-state";
import { FormFeedback, SubmitButton } from "@/features/auth/form-ui";
import type { ApproximateCoordinates } from "@/features/search/geolocation";

type CategoryOption = Pick<Database["public"]["Tables"]["categories"]["Row"], "id" | "name">;
type Listing = Database["public"]["Tables"]["listings"]["Row"];

export function EditListingForm({ listing, categories, initialLocation }: { listing: Listing; categories: CategoryOption[]; initialLocation: ApproximateCoordinates | null }) {
  const action = updateListingAction.bind(null, listing.id);
  const [state, formAction] = useActionState(action, initialAuthActionState);

  return (
    <form action={formAction} className="auth-form listing-form">
      <ListingFormFields categories={categories} initialLocation={initialLocation} listing={listing} state={state} />
      <FormFeedback state={state} />
      <SubmitButton pendingLabel="Guardando…">Guardar cambios</SubmitButton>
    </form>
  );
}
