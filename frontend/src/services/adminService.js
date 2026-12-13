import { apiRequest } from "./apiClient.js";
import { withQuery } from "../utils/dataHelpers.js";

export const getActingAdmin = (department) =>
  apiRequest(withQuery("/admin/acting", { department }));

export const getAdminChain = (department) =>
  apiRequest(withQuery("/admin/chain", { department }));

export const updateAdminChain = (payload) =>
  apiRequest("/admin/chain", { method: "PUT", body: JSON.stringify(payload) });

export const setupTotp = () => apiRequest("/auth/totp/setup", { method: "POST" });

export const enableTotp = (code) => apiRequest("/auth/totp/enable", {
  method: "POST",
  body: JSON.stringify({ code }),
});

export const verifyTotp = (code) => apiRequest("/auth/totp/verify", {
  method: "POST",
  body: JSON.stringify({ code }),
});

export const importTimetable = (file) => {
  const form = new FormData();
  const csvFile = file.type === "text/csv" ? file : new File([file], file.name, { type: "text/csv" });
  form.append("file", csvFile, file.name);
  return apiRequest("/timetable/import", { method: "POST", body: form });
};

export const createLeave = (payload) => apiRequest("/leaves", {
  method: "POST",
  body: JSON.stringify(payload),
});

export const cancelLeave = (date) =>
  apiRequest(`/leaves/${encodeURIComponent(date)}`, { method: "DELETE" });

export const getLeaveRequests = (params = {}) =>
  apiRequest(withQuery("/leave-requests", params));

export const submitLeaveRequest = (payload) => apiRequest("/leave-requests", {
  method: "POST",
  body: JSON.stringify(payload),
});

export const decideLeaveRequest = (requestId, decision, reason = "") =>
  apiRequest(`/leave-requests/${encodeURIComponent(requestId)}/decision`, {
    method: "POST",
    body: JSON.stringify({ decision, reason }),
  });

export const withdrawLeaveRequest = (requestId) =>
  apiRequest(`/leave-requests/${encodeURIComponent(requestId)}`, { method: "DELETE" });

export const forceLogoutUser = (userId) =>
  apiRequest(`/admin/users/${encodeURIComponent(userId)}/force-logout`, { method: "POST" });

export const anonymizeUser = (userId) =>
  apiRequest(`/admin/users/${encodeURIComponent(userId)}/anonymize`, { method: "POST" });
