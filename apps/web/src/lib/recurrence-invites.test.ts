import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  recurrenceInviteRecipients,
  recurrenceInviteSendSummary,
  recurrenceInviteSimulationSummary,
  type RecurrenceInviteResult
} from "./recurrence-invites.js";

const base: RecurrenceInviteResult = {
  dryRun: true,
  scanned: 10,
  eligible: 6,
  invited: 0,
  skippedRecentInvite: 2,
  skippedIneligible: 4
};

describe("recurrenceInviteRecipients", () => {
  it("desconta quem recebeu convite nos últimos 30 dias", () => {
    assert.equal(recurrenceInviteRecipients(base), 4);
  });

  it("nunca fica negativo", () => {
    assert.equal(
      recurrenceInviteRecipients({ ...base, eligible: 1, skippedRecentInvite: 3 }),
      0
    );
  });
});

describe("recurrenceInviteSimulationSummary", () => {
  it("pluraliza a contagem de destinatários", () => {
    assert.equal(recurrenceInviteSimulationSummary(base), "4 clientes receberiam o convite.");
    assert.equal(
      recurrenceInviteSimulationSummary({ ...base, eligible: 3, skippedRecentInvite: 2 }),
      "1 cliente receberia o convite."
    );
    assert.equal(
      recurrenceInviteSimulationSummary({ ...base, eligible: 2, skippedRecentInvite: 2 }),
      "Nenhum cliente receberia o convite agora."
    );
  });
});

describe("recurrenceInviteSendSummary", () => {
  it("resume o envio real", () => {
    assert.equal(
      recurrenceInviteSendSummary({ ...base, dryRun: false, invited: 4 }),
      "Convites enviados para 4 clientes (e-mail + notificação no app)."
    );
    assert.equal(
      recurrenceInviteSendSummary({ ...base, dryRun: false, invited: 0 }),
      "Nenhum convite foi enviado."
    );
  });
});
