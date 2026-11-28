import test from "node:test";
import assert from "node:assert/strict";
import {
  isValidTransition,
  isSelfApproval,
  areaOwnerCanApprove,
  canActivateWithinWindow,
} from "../services/rules.js";
test("valid permit lifecycle transitions are allowed", () => {
  for (const [from, to] of [
    ["DRAFT", "PENDING_APPROVAL"],
    ["PENDING_APPROVAL", "APPROVED"],
    ["PENDING_APPROVAL", "REJECTED"],
    ["APPROVED", "ACTIVE"],
    ["ACTIVE", "SUSPENDED"],
    ["SUSPENDED", "ACTIVE"],
    ["ACTIVE", "CLOSED"],
    ["CLOSED", "CLOSED_VERIFIED"],
    ["ACTIVE", "EXPIRED"],
    ["DRAFT", "CANCELLED"],
  ])
    assert.equal(isValidTransition(from, to), true, `${from} -> ${to}`);
});
test("illegal and terminal-state transitions are rejected", () => {
  for (const [from, to] of [
    ["DRAFT", "ACTIVE"],
    ["PENDING_APPROVAL", "ACTIVE"],
    ["APPROVED", "CLOSED"],
    ["EXPIRED", "ACTIVE"],
    ["REJECTED", "APPROVED"],
    ["CANCELLED", "ACTIVE"],
    ["CLOSED_VERIFIED", "CANCELLED"],
  ])
    assert.equal(isValidTransition(from, to), false, `${from} -> ${to}`);
});
test("same-state operations do not count as lifecycle changes", () =>
  assert.equal(
    isValidTransition("PENDING_APPROVAL", "PENDING_APPROVAL"),
    true,
  ));
test("a requester cannot approve their own permit", () => {
  assert.equal(isSelfApproval("user-1", "user-1"), true);
  assert.equal(isSelfApproval("user-1", "user-2"), false);
});
test("Area Owner is limited to assigned areas", () => {
  assert.equal(areaOwnerCanApprove(["area-1", "area-2"], "area-2"), true);
  assert.equal(areaOwnerCanApprove(["area-1"], "area-3"), false);
});
test("activation is restricted to the planned time window", () => {
  const start = new Date("2026-11-27T10:00:00Z"),
    end = new Date("2026-11-27T12:00:00Z");
  assert.equal(
    canActivateWithinWindow(start, end, new Date("2026-11-27T09:59:59Z")),
    false,
  );
  assert.equal(
    canActivateWithinWindow(start, end, new Date("2026-11-27T11:00:00Z")),
    true,
  );
  assert.equal(
    canActivateWithinWindow(start, end, new Date("2026-11-27T12:00:01Z")),
    false,
  );
});
