// Run: node --test src/lib/utils/session-failure.test.ts
// Cross-clinic requests (super admin managing another clinic): a 403 there is a
// permission error for that clinic and must never end the caller's session.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { classifySessionFailure, toSessionFailureInput } from "./session-failure.ts";

const SESSION_CLINIC = "6fd5490c-f2b2-4bde-aafa-d58f2ada5d71";
const OTHER_CLINIC = "11111111-2222-4333-8444-555555555555";
const USER = "373418a0-368b-458d-8bb9-bf155ca56e82";

describe("classifySessionFailure - explicit cross-clinic requests", () => {
  it("keeps the session for 'Clinic authentication mismatch' on another clinic", () => {
    assert.equal(
      classifySessionFailure({
        status: 403,
        message: "Clinic authentication mismatch. Please re-login.",
        sessionClinicId: SESSION_CLINIC,
        requestClinicId: OTHER_CLINIC,
      }),
      "other",
    );
  });

  it("keeps the session for any session-shaped 403 on another clinic", () => {
    for (const message of [
      "User ID missing from token",
      "Session has been revoked",
      `Clinic access denied: User ${USER} does not have access to clinic ${SESSION_CLINIC}`,
    ]) {
      assert.equal(
        classifySessionFailure({
          status: 403,
          message,
          sessionClinicId: SESSION_CLINIC,
          requestClinicId: OTHER_CLINIC,
        }),
        "other",
        message,
      );
    }
  });

  it("still ends the session when the request targets the session's own clinic", () => {
    assert.equal(
      classifySessionFailure({
        status: 403,
        message: "Clinic authentication mismatch",
        sessionClinicId: SESSION_CLINIC,
        requestClinicId: SESSION_CLINIC.toUpperCase(),
      }),
      "session-ended",
    );
  });

  it("still ends the session when there is no explicit request clinic", () => {
    assert.equal(
      classifySessionFailure({
        status: 403,
        message: "Clinic authentication mismatch",
        sessionClinicId: SESSION_CLINIC,
      }),
      "session-ended",
    );
  });

  it("still ends the session when the session clinic is unknown", () => {
    assert.equal(
      classifySessionFailure({
        status: 403,
        message: "Clinic authentication mismatch",
        requestClinicId: OTHER_CLINIC,
      }),
      "session-ended",
    );
  });

  it("does not soften dead-token codes or 401s on cross-clinic requests", () => {
    assert.equal(
      classifySessionFailure({
        status: 403,
        code: "AUTH_TOKEN_INVALID",
        sessionClinicId: SESSION_CLINIC,
        requestClinicId: OTHER_CLINIC,
      }),
      "session-ended",
    );
    assert.equal(
      classifySessionFailure({
        status: 401,
        message: "Unauthorized",
        sessionClinicId: SESSION_CLINIC,
        requestClinicId: OTHER_CLINIC,
      }),
      "session-ended",
    );
  });

  it("toSessionFailureInput carries requestClinicId through", () => {
    const input = toSessionFailureInput(
      { statusCode: 403, message: "Clinic authentication mismatch" },
      { sessionClinicId: SESSION_CLINIC, requestClinicId: OTHER_CLINIC },
    );
    assert.equal(input.requestClinicId, OTHER_CLINIC);
    assert.equal(classifySessionFailure(input), "other");
  });
});
