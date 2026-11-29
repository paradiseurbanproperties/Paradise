"use client";

import { useActionState } from "react";
import type { Database } from "@/types/database.types";
import { createListingAction } from "@/features/listings/actions";
import { ListingFormFields } from "@/features/listings/listing-form-fields";
import { initialAuthActionState } from "@/features/auth/action-state";
import { FormFeedback, SubmitButton } from "@/features/auth/form-ui";

type CategoryOption = Pick<Database["public"]["Tables"]["categories"]["Row"], "id" | "name">;

export function CreateListingForm({ categories }: { categories: CategoryOption[] }) {
  const [state, formAction] = useActionState(createListingAction, initialAuthActionState);

  return (
    <form action={formAction} className="auth-form listing-form">
      <ListingFormFields categories={categories} state={state} />
      <FormFeedback state={state} />
      <SubmitButton pendingLabel="Guardando…">Guardar borrador</SubmitButton>
    </form>
  );
}
