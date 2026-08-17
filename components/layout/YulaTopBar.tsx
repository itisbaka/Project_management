"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type CurrentUser = {
  id: string;
  name: string;
  email: string;
  role: string;
};

function initialsFor(name: string) {
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? "";
  const second = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + second).toUpperCase() || "?";
}

export default function YulaTopBar() {
  const router = useRouter();
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [profileOpen, setProfileOpen] = useState(false);
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    const current =
      document.documentElement.dataset.theme === "light"
        ? "light"
        : "dark";

    setTheme(current);
  }, []);

  useEffect(() => {
    let cancelled = false;

    fetch("/api/auth/me")
      .then((response) => response.json())
      .then((result) => {
        if (!cancelled && result.ok) {
          setUser(result.data);
        }
      })
      .catch(() => {
        // Not authenticated / request failed - topbar just falls back
        // to the generic avatar below.
      });

    return () => {
      cancelled = true;
    };
  }, []);

  function toggleTheme() {
    const nextTheme =
      theme === "dark"
        ? "light"
        : "dark";

    document.documentElement.dataset.theme =
      nextTheme;

    localStorage.setItem(
      "yula-theme",
      nextTheme
    );

    setTheme(nextTheme);
  }

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }

  const displayName = user?.name ?? "Guest";
  const displayRole = user?.role === "ADMIN" ? "Administrator" : "Project User";
  const avatarInitials = user ? initialsFor(user.name) : "?";

  return (
    <header className="yula-topbar">
      <div className="yula-topbar-left">
        <Link
          href="/projects"
          className="yula-brand"
          aria-label="Yula Projects"
        >
          <Image
            src="/yula-logo.svg"
            alt="Yula"
            width={112}
            height={38}
            priority
            className="yula-logo-image"
          />
        </Link>
      </div>

      <div className="yula-topbar-project">
        <div className="project-icon">
          🏢
        </div>

        <div className="project-topbar-info">
          <strong>
            895399 · Yula Globus - Neo
          </strong>

          <span>
            Construction Project
          </span>
        </div>

        <span className="project-topbar-chevron">
          ▾
        </span>
      </div>

      <div className="yula-topbar-right">

        <button
          className="topbar-icon-button"
          title="Help"
          aria-label="Help"
        >
          ?
        </button>

        <button
          className="topbar-icon-button"
          title={
            theme === "dark"
              ? "Switch to light theme"
              : "Switch to dark theme"
          }
          aria-label="Toggle theme"
          onClick={toggleTheme}
        >
          {theme === "dark" ? "☀" : "☾"}
        </button>

        <div className="profile-wrapper">
          <button
            className="topbar-profile"
            onClick={() =>
              setProfileOpen(
                (value) => !value
              )
            }
            aria-label="Open profile menu"
          >
            <span className="profile-avatar">
              {avatarInitials}
            </span>

            <span className="profile-chevron">
              ▾
            </span>
          </button>

          {profileOpen && (
            <div className="profile-menu">

              <div className="profile-menu-user">
                <div className="profile-menu-avatar">
                  {avatarInitials}
                </div>

                <div>
                  <strong>
                    {displayName}
                  </strong>

                  <span>
                    {displayRole}
                  </span>
                </div>
              </div>

              <div className="profile-menu-divider" />

              <button>
                <span>👤</span>
                Profile
              </button>

              <button
                onClick={toggleTheme}
              >
                <span>
                  {theme === "dark"
                    ? "☀"
                    : "☾"}
                </span>

                {theme === "dark"
                  ? "Light theme"
                  : "Dark theme"}
              </button>

              <button>
                <span>⚙</span>
                Settings
              </button>

              <div className="profile-menu-divider" />

              <button
                onClick={handleSignOut}
                disabled={signingOut}
              >
                <span>🚪</span>
                {signingOut ? "Signing out..." : "Sign out"}
              </button>

            </div>
          )}
        </div>
      </div>
    </header>
  );
}
