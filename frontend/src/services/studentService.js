import { apiRequest } from "./apiClient.js";
import { withQuery } from "../utils/dataHelpers.js";

export const getStudentDashboard = (params = {}) =>
  apiRequest(withQuery("/student/dashboard", params));

export const getStudentTimetable = (params = {}) =>
  apiRequest(withQuery("/student/timetable", params));

export const getStudentTimetableChanges = (params = {}) =>
  apiRequest(withQuery("/student/timetable/changes", params));
