"use client";

import { useEffect } from "react";

export default function ThemeInitializer() {
  useEffect(() => {
    const savedTheme =
      localStorage.getItem("yula-theme");

    document.documentElement.dataset.theme =
      savedTheme === "light"
        ? "light"
        : "dark";
  }, []);

  return null;
}