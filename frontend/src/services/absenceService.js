import { apiRequest } from "./apiClient.js";
import { withQuery } from "../utils/dataHelpers.js";

export const submitAbsence = (payload) => apiRequest("/absences", {
  method: "POST",
  body: JSON.stringify(payload),
});

export const submitEmergencyAbsence = (payload) => apiRequest("/absences/emergency", {
  method: "POST",
  body: JSON.stringify(payload),
});

export const getAffectedClassesPreview = (params = {}) =>
  apiRequest(withQuery("/absences/affected-classes", params));

export const getMyAbsences = (params = {}) =>
  apiRequest(withQuery("/absences/mine", params));

export const getMyAffectedClasses = (params = {}) =>
  apiRequest(withQuery("/absences/affected-classes", params));

export const getAbsenceSuggestions = (absenceId) =>
  apiRequest(`/absences/${absenceId}/suggestions`);
