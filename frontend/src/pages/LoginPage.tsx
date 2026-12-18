import { useEffect, useState, type FormEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import type { Role } from "../types/auth";

export default function LoginPage() {
  const { login, register, isAuthenticated } = useAuth();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Exclude<Role, "ADMIN">>("STUDENT");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const locationState = location.state as {
    from?: string;
    logoutWarning?: string;
  } | null;

  useEffect(() => {
    if (isAuthenticated) navigate("/dashboard", { replace: true });
  }, [isAuthenticated, navigate]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (mode === "register") {
        await register(name, email, password, role);
      } else {
        await login(email, password);
      }
    const from = locationState?.from;
    navigate(from && from !== "/login" ? from : "/dashboard", { replace: true });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to sign in.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="login-page">
      <section className="login-shell">
        <div className="login-brand">
          <span>✦ CAMPUSIQ</span>
          <h1>Sign in to CampusIQ</h1>
          <p>
            Your access is verified by the CampusIQ FastAPI backend. Student and
            Faculty accounts can register; Admin accounts require secure bootstrap.
          </p>
        </div>
        <form className="login-form" onSubmit={submit}>
          <div className="login-mode-tabs">
            <button type="button" className={mode === "login" ? "active" : ""} onClick={() => setMode("login")}>Login</button>
            <button type="button" className={mode === "register" ? "active" : ""} onClick={() => setMode("register")}>Register</button>
          </div>
          {locationState?.logoutWarning && (
            <p className="login-error" role="status">{locationState.logoutWarning}</p>
          )}
          {mode === "register" && (
            <>
              <label>Name<input value={name} onChange={(event) => setName(event.target.value)} required minLength={2} /></label>
              <label>Account role
                <select value={role} onChange={(event) => setRole(event.target.value as Exclude<Role, "ADMIN">)}>
                  <option value="STUDENT">Student</option>
                  <option value="FACULTY">Faculty</option>
                </select>
              </label>
            </>
          )}
          <label>Email<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
          <label>Password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required minLength={10} /></label>
          {error && <p className="login-error" role="alert">{error}</p>}
          <button className="login-submit" type="submit" disabled={busy}>{busy ? "Please wait..." : mode === "login" ? "Sign in" : "Create account"}</button>
        </form>
      </section>
    </main>
  );
}
