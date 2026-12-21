/**
 * Resultado de POST /admin/subscriptions/recurrence-invites.
 * Em dryRun, `invited` é sempre 0 e nada é enviado: a simulação só
 * conta quem é elegível e quem seria pulado pelo anti-reenvio de 30 dias.
 */
export type RecurrenceInviteResult = {
  dryRun: boolean;
  scanned: number;
  eligible: number;
  invited: number;
  skippedRecentInvite: number;
  skippedIneligible: number;
};

/** Quantos clientes receberiam o convite num envio agora (sem force). */
export function recurrenceInviteRecipients(result: RecurrenceInviteResult): number {
  return Math.max(result.eligible - result.skippedRecentInvite, 0);
}

export function recurrenceInviteSimulationSummary(result: RecurrenceInviteResult): string {
  const recipients = recurrenceInviteRecipients(result);
  if (recipients === 0) {
    return "Nenhum cliente receberia o convite agora.";
  }
  return recipients === 1
    ? "1 cliente receberia o convite."
    : `${recipients} clientes receberiam o convite.`;
}

export function recurrenceInviteSendSummary(result: RecurrenceInviteResult): string {
  if (result.invited === 0) {
    return "Nenhum convite foi enviado.";
  }
  return result.invited === 1
    ? "Convite enviado para 1 cliente (e-mail + notificação no app)."
    : `Convites enviados para ${result.invited} clientes (e-mail + notificação no app).`;
}
