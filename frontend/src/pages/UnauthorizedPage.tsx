import { ShieldAlert } from "lucide-react";
import { Link } from "react-router-dom";

export default function UnauthorizedPage() {
  return (
    <main className="unauthorized-page">
      <div className="unauthorized-card">
        <span><ShieldAlert size={28} /></span>
        <small>ACCESS CONTROL</small>
        <h1>You cannot access this page</h1>
        <p>Your authenticated role does not have permission for this CampusIQ module.</p>
        <Link to="/dashboard">Return to dashboard</Link>
      </div>
    </main>
  );
}
