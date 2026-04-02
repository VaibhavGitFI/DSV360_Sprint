import { useTheme } from "@mui/material/styles";
import { useMemo } from "react";

/**
 * Central theme hook for all sprint module components.
 * Consolidates the repeated getUI() pattern.
 */
export const useSprintTheme = () => {
  const theme = useTheme();

  return useMemo(() => {
    const isDark = theme?.palette?.mode === "dark";
    const tw = (light, dark) => (isDark ? dark : light);

    const C = {
      // Backgrounds
      bg: theme?.palette?.background?.default || tw("#fafafa", "#121212"),
      surface: theme?.palette?.background?.paper || tw("#ffffff", "#1d1d1d"),
      surface2: tw("#F1F5F9", "#262637"),
      surface3: tw("#E2E8F0", "#2A2A3C"),

      // Borders
      border: theme?.palette?.divider || tw("rgba(0,0,0,0.12)", "rgba(255,255,255,0.14)"),
      borderSoft: tw("rgba(0,0,0,0.08)", "rgba(255,255,255,0.10)"),
      borderHard: tw("rgba(0,0,0,0.18)", "rgba(255,255,255,0.20)"),

      // Text
      text: tw("#0F172A", "#E2E8F0"),
      textSoft: tw("#64748B", "#94A3B8"),
      textMuted: tw("#94A3B8", "#64748B"),

      // Accents
      accent: tw("#2563EB", "#60A5FA"),
      accentSoft: tw("rgba(37,99,235,0.08)", "rgba(96,165,250,0.12)"),

      // Semantic
      success: tw("#16A34A", "#4ADE80"),
      successSoft: tw("rgba(22,163,74,0.08)", "rgba(74,222,128,0.12)"),
      danger: tw("#DC2626", "#F87171"),
      dangerSoft: tw("rgba(220,38,38,0.06)", "rgba(248,113,113,0.10)"),
      warning: tw("#D97706", "#FBBF24"),
      warningSoft: tw("rgba(217,119,6,0.08)", "rgba(251,191,36,0.12)"),
      orange: tw("#EA580C", "#FB923C"),
      orangeSoft: tw("rgba(234,88,12,0.08)", "rgba(251,146,60,0.12)"),
      purple: tw("#7C3AED", "#A78BFA"),
      purpleSoft: tw("rgba(124,58,237,0.08)", "rgba(167,139,250,0.12)"),

      // Overlay
      overlay: tw("rgba(0,0,0,0.4)", "rgba(0,0,0,0.6)"),

      // Status column colors
      statusTodo: "#4E56C0",
      statusWip: "#9B5DE0",
      statusReview: "#D78FEE",
      statusQa: "#FDCFFA",
      statusBlocked: tw("#FD7979", "#750E21"),
      statusDone: tw("#9CAB84", "#4ADE80"),

      // Board accent
      boardAccent: tw("#9CAB84", "#E3651D"),
    };

    return {
      theme,
      isDark,
      tw,
      C,
      fontFamily: theme?.typography?.fontFamily,
    };
  }, [theme]);
};
