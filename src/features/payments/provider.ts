import "server-only";

import type { SimulatedPaymentScenario } from "@/features/payments/schemas";

export type SimulatedPaymentResult = {
  provider: "paradise_simulator";
  mode: "simulated";
  scenario: SimulatedPaymentScenario;
};

export interface PaymentProvider {
  executeScenario(scenario: SimulatedPaymentScenario): Promise<SimulatedPaymentResult>;
}

/** Academic-only adapter. It never contacts a payment network or handles payment credentials. */
export const simulatedPaymentProvider: PaymentProvider = {
  async executeScenario(scenario) {
    return {
      provider: "paradise_simulator",
      mode: "simulated",
      scenario,
    };
  },
};
