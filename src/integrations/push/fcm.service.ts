import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getMessaging, type Messaging } from "firebase-admin/messaging";
import { z } from "zod";
import type { AppConfig } from "../../config/env.js";
import { AppError } from "../../errors/app-error.js";

const serviceAccountSchema = z.object({
  project_id: z.string().min(1),
  client_email: z.string().email(),
  private_key: z.string().min(1),
});

export function createFcmSender(config: AppConfig) {
  let messaging: Messaging | undefined;

  function getClient(): Messaging {
    if (messaging) return messaging;
    if (!config.fcmServiceAccountJson) {
      throw new AppError(503, "PUSH_UNAVAILABLE", "El servicio de notificaciones no está configurado.");
    }

    let credentials: unknown;
    try {
      credentials = JSON.parse(config.fcmServiceAccountJson);
    } catch {
      throw new AppError(500, "PUSH_CONFIGURATION_INVALID", "La configuración de notificaciones no es válida.");
    }
    const parsed = serviceAccountSchema.safeParse(credentials);
    if (!parsed.success) {
      throw new AppError(500, "PUSH_CONFIGURATION_INVALID", "La configuración de notificaciones no es válida.");
    }

    const existing = getApps().find((app) => app.name === "appgastos-fcm");
    const app = existing ?? initializeApp(
      {
        credential: cert({
          projectId: parsed.data.project_id,
          clientEmail: parsed.data.client_email,
          privateKey: parsed.data.private_key,
        }),
      },
      "appgastos-fcm",
    );
    messaging = getMessaging(app);
    return messaging;
  }

  return {
    async send(
      tokens: string[],
      message: { title: string; body: string; expenseId: string },
    ): Promise<{ delivered: number; failed: number }> {
      if (tokens.length === 0) return { delivered: 0, failed: 0 };
      const client = getClient();
      let delivered = 0;
      let failed = 0;
      for (let index = 0; index < tokens.length; index += 500) {
        const batch = tokens.slice(index, index + 500);
        const result = await client.sendEachForMulticast({
          tokens: batch,
          notification: { title: message.title, body: message.body },
          data: { expenseId: message.expenseId },
        });
        delivered += result.successCount;
        failed += result.failureCount;
      }
      return { delivered, failed };
    },
  };
}
