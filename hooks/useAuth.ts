"use client";

import { useEffect } from "react";

export default function useAuth() {
  useEffect(() => {
    let isAuthenticated = localStorage.getItem("authenticated");

    while (!isAuthenticated) {
      const name = prompt("Who are you?");

      if (name === process.env.NEXT_PUBLIC_AUTH_USERNAME) {
        localStorage.setItem("authenticated", "true");
        isAuthenticated = "true";
      } else {
        alert("You are not authorized to access this app.");
      }
    }
  }, []);
}
