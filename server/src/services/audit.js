import { AuditLog } from "../models/index.js";
export function writeAudit(
  permitId,
  actorId,
  action,
  fromValue,
  toValue,
  comment = "",
  metadata = {},
) {
  return AuditLog.create({
    permitId,
    actorId,
    action,
    fromValue,
    toValue,
    comment,
    metadata,
  });
}
