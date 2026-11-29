"use client";

import { useActionState } from "react";
import { transitionListingAction } from "@/features/listings/actions";
import { initialAuthActionState } from "@/features/auth/action-state";
import { FormFeedback, SubmitButton } from "@/features/auth/form-ui";

export function ListingTransitionForm({
  listingId,
  action,
  label,
  canPublish = true,
}: {
  listingId: string;
  action: "submit_for_review" | "pause" | "archive";
  label: string;
  canPublish?: boolean;
}) {
  const [state, formAction] = useActionState(transitionListingAction, initialAuthActionState);
  const disabled = action === "submit_for_review" && !canPublish;

  return (
    <form action={formAction} className="listing-transition-form">
      <input name="listingId" type="hidden" value={listingId} />
      <input name="action" type="hidden" value={action} />
      {disabled ? <p className="field-hint">Para enviar a revisión necesitas correo confirmado, identidad aprobada y cuenta activa.</p> : null}
      <SubmitButton disabled={disabled} pendingLabel="Actualizando…">{label}</SubmitButton>
      <FormFeedback state={state} />
    </form>
  );
}
