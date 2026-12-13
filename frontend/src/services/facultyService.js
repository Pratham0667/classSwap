import { apiRequest } from "./apiClient.js";
import { withQuery } from "../utils/dataHelpers.js";

export const getFacultyDashboard = (params = {}) =>
  apiRequest(withQuery("/faculty/dashboard", params));

export const getFacultyTimetable = (params = {}) =>
  apiRequest(withQuery("/faculty/timetable", params));

export const getFacultyMissedHours = (params = {}) =>
  apiRequest(withQuery("/faculty/missed-hours", params));

export const getFacultyCompensation = (params = {}) =>
  apiRequest(withQuery("/faculty/compensation", params));
