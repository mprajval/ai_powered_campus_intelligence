import { useEffect, useRef, useState } from "react";
import { Bell, ChevronDown, Command, LogOut, Menu, Search } from "lucide-react";
import { useAuth } from "../../auth/AuthContext";

export default function Topbar() {
  const { user, logout } = useAuth();
  const [profileOpen, setProfileOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const profileButtonRef = useRef<HTMLButtonElement>(null);

  const onMenuClick = () => {
    document.querySelector(".sidebar")?.classList.toggle("mobile-open");
  };

  useEffect(() => {
    if (!profileOpen) return;

    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!profileMenuRef.current?.contains(event.target as Node)) {
        setProfileOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setProfileOpen(false);
        profileButtonRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [profileOpen]);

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

        <div className="profile-menu-wrapper" ref={profileMenuRef}>
          <button
            ref={profileButtonRef}
            className="profile-trigger"
            type="button"
            aria-label="Open profile menu"
            aria-expanded={profileOpen}
            aria-controls="profile-dropdown"
            onClick={() => setProfileOpen((open) => !open)}
          >
            <span className="profile-avatar">{user?.name.charAt(0).toUpperCase()}</span>

            <span className="profile-details">
              <strong>{user?.name}</strong>
              <span>{user?.department} · {user?.details}</span>
            </span>

            <span className="topbar-role">{user?.role}</span>
            <ChevronDown size={16} aria-hidden="true" />
          </button>

          {profileOpen && (
            <div className="profile-dropdown" id="profile-dropdown">
              <div className="profile-dropdown-account">
                <strong>{user?.name}</strong>
                <span>{user?.email}</span>
              </div>
              <button
                className="profile-logout"
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  void logout();
                }}
              >
                <LogOut size={17} />
                <span>Log out</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
