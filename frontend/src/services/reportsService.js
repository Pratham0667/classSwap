import { apiRequest } from "./apiClient.js";
import { withQuery } from "../utils/dataHelpers.js";

export const getReports = (params = {}) =>
  apiRequest(withQuery("/reports", params));

export const getWorkloadReport = (params = {}) =>
  apiRequest(withQuery("/reports/workload", params));

export const getAdjustmentHistoryReport = (params = {}) =>
  apiRequest(withQuery("/reports/adjustments", params));

export const getRoomUtilizationReport = (params = {}) =>
  apiRequest(withQuery("/reports/rooms", params));
