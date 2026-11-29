import { describe, expect, it } from "vitest";
import { parseRefundFormData, parseSimulatedPaymentFormData } from "@/features/payments/schemas";

const transactionId = "97100000-0000-4000-8000-000000000001";
const requestId = "97100000-0000-4000-8000-000000000002";

describe("acciones del simulador de pagos", () => {
  it.each(["success", "declined", "pending", "cancelled", "provider_error"] as const)(
    "acepta solo el escenario de demostración %s",
    (scenario) => {
      const form = new FormData();
      form.set("transactionId", transactionId);
      form.set("clientRequestId", requestId);
      form.set("scenario", scenario);

      expect(parseSimulatedPaymentFormData(form)).toMatchObject({
        success: true,
        data: { transactionId, clientRequestId: requestId, scenario },
      });
    },
  );

  it("ignora la identidad enviada por el navegador y deja que el servidor determine al actor", () => {
    const form = new FormData();
    form.set("transactionId", transactionId);
    form.set("clientRequestId", requestId);
    form.set("scenario", "success");
    form.set("actorUserId", "97100000-0000-4000-8000-000000000003");

    const parsed = parseSimulatedPaymentFormData(form);
    expect(parsed.success).toBe(true);
    if (parsed.success) expect("actorUserId" in parsed.data).toBe(false);
  });

  it("rechaza escenarios fuera de las opciones académicas", () => {
    const form = new FormData();
    form.set("transactionId", transactionId);
    form.set("clientRequestId", requestId);
    form.set("scenario", "captured_real_payment");
    expect(parseSimulatedPaymentFormData(form).success).toBe(false);
  });

  it("valida UUID e idempotencia en una solicitud de reembolso", () => {
    const form = new FormData();
    form.set("transactionId", transactionId);
    form.set("clientRequestId", requestId);
    expect(parseRefundFormData(form)).toEqual({
      success: true,
      data: { transactionId, clientRequestId: requestId },
    });

    form.set("clientRequestId", "not-a-uuid");
    expect(parseRefundFormData(form).success).toBe(false);
  });
});
