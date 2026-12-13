import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Eye, EyeOff, GraduationCap } from "lucide-react";

import { useAuth } from "../../context/AuthContext.jsx";
import { apiRequest } from "../../services/apiClient.js";

const departments = [
  { id: "D01", name: "Computer Science & Design" },
  { id: "D02", name: "Artificial Intelligence" },
];

const routeByRole = {
  super_admin: "/admin",
  dean: "/dean",
  hod: "/hod",
  faculty: "/faculty",
  student: "/timetable",
};

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { setUser } = useAuth();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [activeTab, setActiveTab] = useState("login");
  const [signUpNotice, setSignUpNotice] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  const showDepartment = ["hod", "faculty", "student"].includes(role);

  function clearFieldError(field) {
    setFieldErrors((previous) => ({ ...previous, [field]: "" }));
  }

  function handleRoleChange(event) {
    const nextRole = event.target.value.toLowerCase();
    setRole(nextRole);
    setSignUpNotice("");
    setFieldErrors((previous) => ({
      ...previous,
      role: "",
      department: "",
    }));

    if (nextRole === "dean") setDepartmentId("");
  }

  function handleSignUpSubmit() {
    setSignUpNotice(
      "ClassSwap accounts are created by the administrator. Public registration is unavailable.",
    );
  }

  async function handleSubmit(event) {
    event.preventDefault();

    const errors = {};
    const email = identifier.trim();

    if (!email) errors.identifier = "Email address is required.";
    if (!password) errors.password = "Password is required.";
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;
    try {
      const user = await apiRequest("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      setUser(user);
      navigate(routeByRole[user.role] ?? "/dashboard", { replace: true });
    } catch (error) {
      const validationDetails = (error.validationErrors ?? [])
        .map(({ loc = [], msg }) => {
          const field = loc.filter((part) => part !== "body").join(".");
          return field ? `${field}: ${msg}` : msg;
        })
        .filter(Boolean)
        .join("; ");
      setFieldErrors({ form: validationDetails || error.message || "Login failed." });
    }
  }

  return (
    <form
      onSubmit={activeTab === "login" ? handleSubmit : (event) => event.preventDefault()}
      className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-[0_12px_36px_rgba(15,23,42,0.08)] sm:p-8"
    >
      <header className="mb-6 text-center">
        <span className="mx-auto mb-3 inline-flex rounded-2xl bg-slate-100 p-3 text-slate-800">
          <GraduationCap size={26} aria-hidden="true" />
        </span>
        <p className="text-sm font-bold tracking-wide text-slate-700">ClassSwap</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
          Welcome to ClassSwap
        </h1>
        <p className="mt-1.5 text-sm text-slate-500">
          {activeTab === "login" ? "Sign in to your account" : "Request access to your account"}
        </p>
      </header>

      {location.state?.message && <p role="status" className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800">{location.state.message}</p>}

      <div
        className="mb-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1"
        role="tablist"
        aria-label="Account access"
      >
        {[
          { id: "login", label: "Login" },
          { id: "signup", label: "Sign Up" },
        ].map((tab) => (
          <button
            key={tab.id}
            id={`tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            aria-controls="login-form-panel"
            onClick={() => {
              setActiveTab(tab.id);
              setSignUpNotice("");
              setFieldErrors({});
            }}
            className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
              activeTab === tab.id
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div
        id="login-form-panel"
        role="tabpanel"
        aria-labelledby={`tab-${activeTab}`}
        className="space-y-4"
      >
        <div hidden={activeTab === "login"}>
          <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="full-name">
            Full Name
          </label>
          <input
            id="full-name"
            type="text"
            autoComplete="name"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            placeholder="Enter your full name"
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="email">
            Email Address
          </label>
          <input
            id="email"
            type="email"
            autoComplete="username"
            required
            value={identifier}
            onChange={(event) => {
              setIdentifier(event.target.value);
              clearFieldError("identifier");
            }}
            aria-invalid={Boolean(fieldErrors.identifier)}
            aria-describedby={fieldErrors.identifier ? "email-error" : undefined}
            placeholder="Enter your email address"
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
          />
          {fieldErrors.identifier && (
            <p id="email-error" role="alert" className="mt-1 text-xs font-medium text-rose-600">
              {fieldErrors.identifier}
            </p>
          )}
        </div>

        <div hidden={activeTab === "login"}>
          <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="role">
            Role
          </label>
          <select
            id="role"
            value={role}
            onChange={handleRoleChange}
            aria-invalid={Boolean(fieldErrors.role)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
          >
            <option value="">Select your role</option>
            <option value="dean">Dean</option>
            <option value="hod">HOD</option>
            <option value="faculty">Faculty</option>
            <option value="student">Student</option>
          </select>
          {fieldErrors.role && (
            <p role="alert" className="mt-1 text-xs font-medium text-rose-600">
              {fieldErrors.role}
            </p>
          )}
        </div>

        {showDepartment && (
          <div hidden={activeTab === "login"}>
            <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="department">
              Department
            </label>
            <select
              id="department"
              name="department_id"
              value={departmentId}
              onChange={(event) => {
                setDepartmentId(event.target.value);
                clearFieldError("department");
              }}
              aria-invalid={Boolean(fieldErrors.department)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
            >
              <option value="">Select your department</option>
              {departments.map((department) => (
                <option key={department.id} value={department.id}>
                  {department.id} — {department.name}
                </option>
              ))}
            </select>
            {fieldErrors.department && (
              <p role="alert" className="mt-1 text-xs font-medium text-rose-600">
                {fieldErrors.department}
              </p>
            )}
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="password">
            Password
          </label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                clearFieldError("password");
              }}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? "password-error" : undefined}
              placeholder="Enter your password"
              className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-3.5 pr-11 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
            />
            <button
              type="button"
              onClick={() => setShowPassword((previous) => !previous)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-2.5 top-2 rounded p-1 text-slate-400 hover:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
            </button>
          </div>
          {fieldErrors.password && (
            <p id="password-error" role="alert" className="mt-1 text-xs font-medium text-rose-600">
              {fieldErrors.password}
            </p>
          )}
        </div>

        {activeTab === "login" && (
          <div className="text-right">
            <Link to="/forgot-password" className="text-sm font-medium text-slate-600 hover:text-slate-900">
              Forgot password?
            </Link>
          </div>
        )}
      </div>

      {activeTab === "signup" && (
        <p className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs leading-5 text-slate-600">
          ClassSwap accounts are created by the administrator. Public registration is unavailable.
        </p>
      )}

      {fieldErrors.form && (
        <p role="alert" className="mt-4 rounded-lg bg-rose-50 px-3 py-2.5 text-sm text-rose-700">
          {fieldErrors.form}
        </p>
      )}

      <button
        className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#17191d] to-[#35383e] px-4 py-3 font-semibold text-white shadow-sm transition hover:from-[#111317] hover:to-[#292c31] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-500"
        type={activeTab === "login" ? "submit" : "button"}
        onClick={activeTab === "signup" ? handleSignUpSubmit : undefined}
      >
        {activeTab === "login" ? "Sign in" : "Sign Up"}
      </button>

      {signUpNotice && (
        <p role="status" className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
          {signUpNotice}
        </p>
      )}
    </form>
  );
}
