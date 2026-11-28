import { Permit } from "../models/index.js";
import { writeAudit } from "./audit.js";
export async function expirePermits() {
  const now = new Date();
  const expired = await Permit.find({
    status: {
      $in: ["DRAFT", "PENDING_APPROVAL", "APPROVED", "ACTIVE", "SUSPENDED"],
    },
    plannedEnd: { $lte: now },
  }).select("_id status");
  for (const p of expired) {
    const previous = p.status;
    const result = await Permit.updateOne(
      { _id: p._id, status: previous, plannedEnd: { $lte: now } },
      { $set: { status: "EXPIRED", expiredAt: now } },
    );
    if (result.modifiedCount)
      await writeAudit(
        p._id,
        null,
        "SYSTEM_EXPIRED",
        previous,
        "EXPIRED",
        "Permit validity window elapsed",
      ).catch(() => {});
  }
  return expired.length;
}
export function startExpiryWorker() {
  expirePermits().catch(console.error);
  setInterval(() => expirePermits().catch(console.error), 60_000).unref();
}
