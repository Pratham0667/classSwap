import { apiRequest } from "./apiClient.js";

function withQuery(path, params) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") search.set(key, value);
  });
  const query = search.toString();
  return query ? `${path}?${query}` : path;
}

export const getDeanDashboard = (params = {}) =>
  apiRequest(withQuery("/dean/dashboard", params));

export const getDepartments = () =>
  apiRequest("/departments");

export const getDeanSubstitutionActivity = (params = {}) =>
  apiRequest(withQuery("/dean/substitution-activity", params));

export const getDeanAlerts = (params = {}) =>
  apiRequest(withQuery("/dean/alerts", params));

export const getDeanReports = (params = {}) =>
  apiRequest(withQuery("/dean/reports", params));

