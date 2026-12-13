import { useState } from "react";
import { ArrowLeft, KeyRound } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { apiRequest } from "../../services/apiClient.js";

const cardClassName = "w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8";

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const token = searchParams.get("token") ?? "";

  async function handleSubmit(event) {
    event.preventDefault();
    if (!token) {
      setError("This reset link is missing its reset token.");
      return;
    }
    if (password.length < 12 || password !== confirmPassword) {
      setError("Enter matching passwords with at least 12 characters.");
      return;
    }
    setError("");
    try {
      await apiRequest("/auth/password-reset/confirm", {
        method: "POST",
        body: JSON.stringify({ token, new_password: password }),
      });
      setSuccess(true);
    } catch (requestError) {
      setError(requestError.message || "Unable to reset password.");
    }
  }

  if (success) {
    return (
      <section className={cardClassName}>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Password reset complete</h1>
        <p className="mt-3 text-sm text-slate-600">You can now sign in with your new password.</p>
        <Link to="/login" className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-slate-700">Back to Login</Link>
      </section>
    );
  }

  return (
    <section className={cardClassName}>
      <span className="mb-4 inline-flex rounded-xl bg-slate-100 p-2.5 text-slate-700">
        <KeyRound size={22} />
      </span>
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">Reset password</h1>
      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="New password" className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" autoComplete="new-password" />
        <input type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Confirm new password" className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" autoComplete="new-password" />
        {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
        <button type="submit" className="w-full rounded-lg bg-slate-800 px-4 py-2.5 text-sm font-semibold text-white">Reset Password</button>
      </form>
      <Link
        to="/forgot-password"
        className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-slate-700 hover:text-slate-950"
      >
        <ArrowLeft size={16} />
        Back to Forgot Password
      </Link>
    </section>
  );
}
