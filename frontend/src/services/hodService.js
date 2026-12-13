import { apiRequest } from "./apiClient.js";
import { withQuery } from "../utils/dataHelpers.js";

export const getHodDashboard = (params = {}) =>
  apiRequest(withQuery("/hod/dashboard", params));

export const getHodAbsences = (params = {}) =>
  apiRequest(withQuery("/hod/absences", params));

export const getHodAlerts = (params = {}) =>
  apiRequest(withQuery("/hod/alerts", params));

export const getHodWorkload = (params = {}) =>
  apiRequest(withQuery("/hod/workload", params));
