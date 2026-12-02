// Email delivery adapter — NOT_CONFIGURED.
// Requires transactional email provider (e.g. Resend, Postmark, SES).

export const EmailStatus = 'NOT_CONFIGURED';

export function sendEmail(/* { to, subject, html } */) {
  throw new Error('Servicio de email no configurado. Integración pendiente.');
}

export function sendTemplate(/* templateId, to, variables */) {
  throw new Error('Servicio de email no configurado. Integración pendiente.');
}
