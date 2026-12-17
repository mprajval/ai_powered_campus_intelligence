import { Outlet } from "react-router-dom";
import Sidebar from "../components/common/Sidebar";
import Topbar from "../components/common/Topbar";
import { useEffect } from "react";
import { useLocation } from "react-router-dom";

export default function DashboardLayout() {
  const location = useLocation();

  useEffect(() => {
    document.querySelector(".sidebar")?.classList.remove("mobile-open");
  }, [location.pathname]);

  return (
    <div className="app-shell">
      <Sidebar />

      <div className="main-area">
        <Topbar />

        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
