import {
  Search,
  Bell,
  Command,
  Menu,
} from "lucide-react";
import { useAuth } from "../../auth/AuthContext";

export default function Topbar() {
  const { user } = useAuth();

  const onMenuClick = () => {
    document.querySelector(".sidebar")?.classList.toggle("mobile-open");
  };

  return (
    <header className="topbar">
      <button className="mobile-menu" aria-label="Open menu" onClick={onMenuClick}>
        <Menu size={22} />
      </button>

      <div className="global-search">
        <Search size={18} />

        <input
          type="text"
          placeholder="Search for subjects, faculty, events, resources..."
        />

        <kbd>
          <Command size={11} /> K
        </kbd>
      </div>

      <div className="topbar-profile">
        <button className="notification-button" aria-label="Notifications">
          <Bell size={20} />
          <span className="notification-indicator" />
        </button>

        <div className="profile-separator" />

        <div className="profile-avatar">{user?.name.charAt(0).toUpperCase()}</div>

        <div className="profile-details">
          <strong>{user?.name}</strong>
          <span>{user?.department} · {user?.details}</span>
        </div>

        <span className="topbar-role">{user?.role}</span>
      </div>
    </header>
  );
}
