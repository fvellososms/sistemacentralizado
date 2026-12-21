/**
 * Turns a mail-sending error into a sentence the administrator can act on. Never includes the password or the
 * address of the server: only what to check. Pure, so the mapping is tested.
 */
export function smtpFailureReason(error: unknown): string {
  const code = typeof error === "object" && error !== null && "code" in error ? String((error as { code: unknown }).code) : "";
  switch (code) {
    case "EAUTH":
      return "o Gmail recusou o usuário ou a senha (confira SMTP_USER e SMTP_PASS; a senha precisa ser a senha de app, não a senha da conta).";
    case "ESOCKET":
    case "ETLS":
      return "a conexão segura falhou (confira SMTP_PORT=465 e SMTP_SECURE=true).";
    case "ECONNECTION":
    case "ETIMEDOUT":
    case "ENOTFOUND":
    case "EDNS":
      return "não foi possível conectar ao servidor de e-mail (confira SMTP_HOST e tente de novo).";
    case "EENVELOPE":
      return "o endereço de remetente ou de destinatário foi recusado (confira SMTP_FROM e RELATORIO_SEMANAL_EMAIL).";
    default:
      return "erro inesperado ao enviar; o detalhe técnico está no registro do servidor (Vercel → Logs).";
  }
}
