import { apiRequest } from "./apiClient.js";
import { withQuery } from "../utils/dataHelpers.js";
import { extractList } from "../utils/dataHelpers.js";
import { getSubstitutionRequests } from "./requestService.js";

export const getNotifications = (params = {}) =>
  apiRequest(withQuery("/notifications", params));

export const markNotificationRead = (notificationId) =>
  apiRequest(`/notifications/${notificationId}/read`, {
    method: "PATCH",
  });

export const markAllNotificationsRead = () =>
  apiRequest("/notifications/read-all", {
    method: "PATCH",
  });

export async function getNotificationFeed(role) {
  const data = await getNotifications();
  const notifications = extractList(data, ["notifications", "items", "data"]);
  if (role !== "faculty") return notifications;

  const requestsData = await getSubstitutionRequests({ status: "pending" });
  const incoming = extractList(requestsData, ["requests", "items", "data"]).map((request) => ({
    id: `substitution-${request.id ?? request.request_id}`,
    title: "Substitution request received",
    message: `${request.original_faculty ?? "A faculty member"} requested you for ${request.subject_name ?? "a class"}.`,
    type: "substitution_request",
    link: "/inbox?status=pending",
    date: request.scheduled_date ?? request.date,
    is_read: false,
    _transient: true,
  }));
  return [...incoming, ...notifications];
}
