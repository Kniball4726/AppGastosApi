import nodemailer from "nodemailer";
import type { AppConfig } from "../../config/env.js";
import { AppError } from "../../errors/app-error.js";

export function createInvitationEmailSender(config: AppConfig) {
  const smtp = config.smtp;
  const transporter = smtp
    ? nodemailer.createTransport({
        host: smtp.host,
        port: smtp.port,
        secure: smtp.secure,
        auth: smtp.user && smtp.password
          ? { user: smtp.user, pass: smtp.password }
          : undefined,
      })
    : undefined;

  return {
    get ready(): boolean {
      return Boolean(transporter && config.clientBaseUrl);
    },

    async sendInvitation(email: string, token: string): Promise<void> {
      if (!transporter || !smtp || !config.clientBaseUrl) {
        throw new AppError(503, "EMAIL_UNAVAILABLE", "El envío de invitaciones no está configurado.");
      }

      const link = new URL("/invitations/accept", config.clientBaseUrl);
      link.searchParams.set("token", token);
      await transporter.sendMail({
        from: smtp.from,
        to: email,
        subject: "Invitación a un hogar en AppGastos",
        text: `Acepta la invitación antes de 24 horas: ${link.toString()}`,
      });
    },
  };
}
