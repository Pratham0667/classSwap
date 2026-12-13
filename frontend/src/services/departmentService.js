import { apiRequest } from "./apiClient.js";

export const getAuthorizedDepartments = () => apiRequest("/departments");

export const selectDepartment = (departmentId) =>
  apiRequest("/departments/select", {
    method: "POST",
    body: JSON.stringify({ department_id: departmentId }),
  });
