"use client";

import { useActionState } from "react";
import { transitionListingAction } from "@/features/listings/actions";
import { initialAuthActionState } from "@/features/auth/action-state";
import { FormFeedback, SubmitButton } from "@/features/auth/form-ui";
import Link from "next/link";
import { listingPolicyVersion } from "@/features/listings/policy";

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
      {action === "submit_for_review" ? (
        <label className="consent-field" htmlFor={`listing-policy-${listingId}`}>
          <input id={`listing-policy-${listingId}`} name="policyAccepted" required type="checkbox" />
          <span>Acepto la <Link href="/politica-de-publicaciones">Política de publicaciones</Link> ({listingPolicyVersion}) y confirmo que tengo derecho a ofrecer este artículo.</span>
        </label>
      ) : null}
      {disabled ? <p className="field-hint">Para enviar a revisión necesitas correo confirmado, identidad aprobada y cuenta activa.</p> : null}
      {label === "Reactivar y enviar a revisión" ? <p className="field-hint">La ficha volverá a ser visible solo después de que moderación la apruebe.</p> : null}
      <SubmitButton disabled={disabled} pendingLabel="Actualizando…">{label}</SubmitButton>
      <FormFeedback state={state} />
    </form>
  );
}
