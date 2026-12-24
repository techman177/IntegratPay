"use client";

import { useState, useTransition } from "react";
import { logout } from "@/app/actions/auth";

export default function LogoutButton() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  function handleLogout() {
    setError("");
    startTransition(async () => {
      const result = await logout();
      if (result.error) {
        setError(result.error);
      }
    });
  }

  return (
    <div className="logout-control">
      <button
        className="signout-button"
        type="button"
        onClick={handleLogout}
        disabled={pending}
      >
        <svg
          aria-hidden="true"
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M10 17l5-5-5-5" />
          <path d="M15 12H3" />
          <path d="M12 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5" />
        </svg>
        {pending ? "Cerrando..." : "Cerrar sesión"}
      </button>
      {error && (
        <span className="signout-error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
