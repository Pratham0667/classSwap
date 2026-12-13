import { apiRequest } from "./apiClient.js";
import { withQuery } from "../utils/dataHelpers.js";

export const getSubstitutionRequests = (params = {}) =>
  apiRequest(withQuery("/substitution-requests", params));

export const acceptSubstitutionRequest = (requestId, payload = {}) =>
  apiRequest(`/substitution-requests/${requestId}/accept`, {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const declineSubstitutionRequest = (requestId, payload) =>
  apiRequest(`/substitution-requests/${requestId}/decline`, {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const approveSubstitutionRequest = (requestId, payload = {}) =>
  apiRequest(`/substitution-requests/${requestId}/approve`, {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const rejectSubstitutionRequest = (requestId, payload) =>
  apiRequest(`/substitution-requests/${requestId}/reject`, {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const selectSubstituteSuggestion = (suggestionId, payload = {}) =>
  apiRequest(`/substitutions/suggestions/${suggestionId}/select`, {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const getFreeRoomsForAbsence = (absenceId) =>
  apiRequest(withQuery("/rooms/free", { absence_id: absenceId }));
