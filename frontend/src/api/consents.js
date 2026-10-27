// Patient consent API calls used by AccessManagement (#42, #43, #44).
// "Granting access" in the Patient Portal = the patient consenting for one
// referral, which lets that referral's receiving provider be given record access.

import { apiFetch } from "./client";

// GET /api/consents: the signed-in patient's referrals and consent history.
export async function getConsentOverview() {
  const { referrals, consents } = await apiFetch("/api/consents");
  return { referrals, consents };
}

// POST /api/consents/grant (#110). If an active consent already exists for
// this referral, the backend returns that one instead of creating a duplicate.
export async function grantConsent(referralId) {
  const { consent } = await apiFetch("/api/consents/grant", {
    method: "POST",
    body: { referralId },
  });
  return consent;
}

// POST /api/consents/:consentId/revoke (#110). Also revokes any active
// record-access grants issued under this consent.
export async function revokeConsent(consentId) {
  return apiFetch(`/api/consents/${consentId}/revoke`, {
    method: "POST",
  });
}