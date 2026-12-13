
import { createElement } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import {
  AlertTriangle,
  Bell,
  Building2,
  CalendarClock,
  CalendarDays,
  CheckSquare,
  FileChartColumn,
  FileWarning,
  GraduationCap,
  Inbox,
  LayoutDashboard,
  LogOut,
  Settings,
  UserRound,
  Users,
  Clock,
  ClipboardList,
} from "lucide-react";

import NotificationBell from "../components/navigation/NotificationBell.jsx";
import { useAuth } from "../context/AuthContext.jsx";

const commonLinks = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/timetable", label: "Timetable", icon: CalendarDays },
  { to: "/inbox", label: "Requests", icon: Inbox },
  { to: "/requests/status", label: "Request Status", icon: CheckSquare },
  { to: "/notifications", label: "Notifications", icon: Bell },
  { to: "/profile", label: "Profile", icon: UserRound },
];

const deanLinks = [
  { to: "/dean", label: "Dashboard", icon: LayoutDashboard },
  { to: "/department/select", label: "Departments", icon: Building2 },
  { to: "/timetable", label: "College Timetable", icon: CalendarDays },
  { to: "/reports", label: "Reports & Analytics", icon: FileChartColumn },
  { to: "/notifications", label: "Operational Alerts", icon: Bell },
  { to: "/leave", label: "Leave Requests", icon: CalendarClock },
  { to: "/profile", label: "Settings", icon: Settings },
];

const hodLinks = [
  { to: "/hod", label: "Dashboard", icon: LayoutDashboard },
  { to: "/hod/timetable", label: "Department Timetable", icon: CalendarDays },
  { to: "/hod/absence", label: "Faculty Absence", icon: Clock },
  { to: "/hod/substitutions", label: "Substitution Management", icon: ClipboardList },
  { to: "/hod/conflicts", label: "Timetable Conflicts", icon: AlertTriangle },
  { to: "/hod/faculty", label: "Faculty & Workload", icon: Users },
  { to: "/hod/absence", label: "Absence Review", icon: CalendarClock },
  { to: "/admin/tools", label: "Admin & MFA", icon: Settings },
  { to: "/leave", label: "Leave Requests", icon: CalendarClock },
  { to: "/inbox", label: "Request Inbox", icon: Inbox },
  { to: "/reports", label: "Reports & Analytics", icon: FileChartColumn },
  { to: "/notifications", label: "Notifications", icon: Bell },
  { to: "/profile", label: "Profile", icon: UserRound },
];

const facultyLinks = [
  { to: "/faculty", label: "Dashboard", icon: LayoutDashboard },
  { to: "/timetable", label: "My Timetable", icon: CalendarDays },
  { to: "/absence", label: "Submit Absence", icon: FileWarning },
  { to: "/absence/emergency", label: "Emergency Absence", icon: AlertTriangle },
  { to: "/faculty/affected-classes", label: "Affected Classes", icon: CalendarClock },
  { to: "/suggestions", label: "Substitute Suggestions", icon: Users },
  { to: "/inbox", label: "Substitution Requests", icon: Inbox },
  { to: "/requests/status", label: "Request Status", icon: CheckSquare },
  { to: "/faculty/compensation", label: "Compensation", icon: GraduationCap },
  { to: "/leave", label: "Leave Requests", icon: CalendarClock },
  { to: "/reports", label: "My Reports", icon: FileChartColumn },
  { to: "/notifications", label: "Notifications", icon: Bell },
  { to: "/profile", label: "Profile", icon: UserRound },
];

const studentLinks = [
  { to: "/timetable", label: "My Timetable", icon: CalendarDays },
];

const superAdminLinks = [
  { to: "/admin", label: "System Overview", icon: LayoutDashboard },
  { to: "/admin/tools", label: "Administrator Tools", icon: Settings },
  { to: "/leave", label: "Leave Requests", icon: CalendarClock },
  { to: "/department/select", label: "Departments", icon: Building2 },
  { to: "/timetable", label: "College Timetable", icon: CalendarDays },
  { to: "/inbox", label: "Requests", icon: Inbox },
  { to: "/reports", label: "Reports & Analytics", icon: FileChartColumn },
  { to: "/notifications", label: "Notifications", icon: Bell },
  { to: "/profile", label: "Profile", icon: UserRound },
];

function getLinksForRole(role) {
  if (role === "dean") return deanLinks;
  if (role === "hod") return hodLinks;
  if (role === "faculty") return facultyLinks;
  if (role === "student") return studentLinks;
  if (role === "super_admin") return superAdminLinks;

  return commonLinks;
}

export default function AppLayout() {
  const { user, selectedDepartment, logout } = useAuth();

  const links = getLinksForRole(user?.role);

  const activeDepartmentName =
    selectedDepartment?.name ??
    selectedDepartment?.department_name ??
    user?.department_name ??
    user?.department;

  return (
    <div className="min-h-screen bg-slate-50 md:flex">
      <aside className="w-full border-b border-slate-200 bg-white p-4 md:min-h-screen md:w-64 md:shrink-0 md:border-b-0 md:border-r">
        <div className="mb-6 text-xl font-bold text-indigo-700">
          ClassSwap
        </div>

        <nav
          className="flex gap-2 overflow-x-auto pb-1 md:flex-col md:pb-0"
          aria-label="Sidebar navigation"
        >
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={`${to}-${label}`}
              to={to}
              end
              className={({ isActive }) =>
                `flex shrink-0 items-center gap-3 whitespace-nowrap rounded-lg px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                  isActive
                    ? "bg-indigo-50 font-semibold text-indigo-700"
                    : "text-slate-600 hover:bg-slate-100"
                }`
              }
            >
              {createElement(Icon, { size: 18, "aria-hidden": true })}
              {label}
            </NavLink>
          ))}
        </nav>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-medium text-slate-700">
              ClassSwap Portal
            </span>

            {activeDepartmentName && (user?.role === "student" ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700">
                <Building2 size={12} className="text-indigo-600" aria-hidden="true" />
                {activeDepartmentName}
              </span>
            ) : (
              <Link
                to="/department/select"
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                title="Active department context"
              >
                <Building2
                  size={12}
                  className="text-indigo-600"
                  aria-hidden="true"
                />
                {activeDepartmentName}
              </Link>
            ))}
          </div>

          <div className="flex items-center gap-2 text-sm text-slate-600 sm:gap-3">
            {user?.role !== "student" && <NotificationBell />}

            <span className="hidden sm:inline">
              {user?.name ?? "Signed-in user"}
            </span>

            {user?.role && (
              <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold capitalize text-indigo-700">
                {user.role}
              </span>
            )}

            <button
              onClick={logout}
              className="inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              type="button"
            >
              <LogOut size={16} aria-hidden="true" />
              Logout
            </button>
          </div>
        </header>

        <main>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
