import { useContext } from "react";
import { AbsenceRequestsContext } from "./absenceRequestsContext.js";

export function useAbsenceRequests() {
  const context = useContext(AbsenceRequestsContext);
  if (!context) {
    throw new Error("useAbsenceRequests must be used inside AbsenceRequestsProvider");
  }
  return context;
}
