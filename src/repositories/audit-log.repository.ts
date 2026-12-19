import { AuditLog } from "../models/audit-log.model.js";
import type { AuditLogDocument } from "../models/audit-log.model.js";

export async function recordAuditEvent(event: AuditLogDocument): Promise<void> {
  await AuditLog.create(event);
}
