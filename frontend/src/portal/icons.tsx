const P: Record<string, string> = {
  dashboard: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  search: "M4 4h11v11H4z M15 15l5 5",
  applications: "M6 3h9l4 4v14H6z M15 3v4h4 M9 12h6 M9 16h6",
  students: "M2 9l10-5 10 5-10 5z M6 11v5c3 2 9 2 12 0v-5",
  hostel: "M3 11l9-7 9 7 M5 10v10h14V10 M10 20v-6h4v6",
  mess: "M5 3v7a2 2 0 0 0 4 0V3 M7 3v18 M17 3c-2 2-3 4-3 7h3v11 M17 3v7",
  teachers: "M3 6h18v12H3z M7 10h5 M7 14h3 M15 10h3v4h-3z",
  supportStaff: "M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7z",
  assign: "M4 8h14 M14 4l4 4-4 4 M20 16H6 M10 12l-4 4 4 4",
  attendance: "M4 5h16v16H4z M4 10h16 M8 15l2 2 5-5",
  leaves: "M4 6h16v14H4z M4 10h16 M8 3v4 M16 3v4 M9 15h6",
  dawat: "M4 11h16 M6 11a6 6 0 0 1 12 0 M12 5V3 M3 19h18 M5 19v-8 M19 19v-8",
  studentLeaves: "M4 6h16v14H4z M4 10h16 M8 3v4 M16 3v4 M8 15l2 2 4-4",
  donations: "M12 20s-7-4.5-7-10a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 5.5-7 10-7 10z",
  contacts: "M5 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5z M5 8H3 M5 12H3 M5 16H3 M12 11a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z M8 17c0-2.2 1.8-3.5 4-3.5s4 1.3 4 3.5",
  boxes: "M4 8l8-4 8 4v10l-8 4-8-4z M4 8l8 4 8-4 M12 12v10",
  reports: "M4 20V10 M10 20V4 M16 20v-8 M22 20H2",
  payroll: "M3 7h18v10H3z M8 12h8 M6 9.5v5 M18 9.5v5",
  finance: "M14 5l5 5-9 9H5v-5z M12 7l5 5",
  docs: "M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z M8 13h8 M8 16h5",
  gallery: "M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z M8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z M21 15l-5-5L5 21",
  account: "M3 10l9-6 9 6 M5 10v8 M9.5 10v8 M14.5 10v8 M19 10v8 M3 20h18",
  settings: "M4 7h10 M18 7h2 M4 17h2 M10 17h10 M14 5v4 M6 15v4",
  bell: "M6 9a6 6 0 0 1 12 0c0 6 2 7 2 8H4c0-1 2-2 2-8z M10 21h4",
  chevL: "M15 6l-6 6 6 6",
  chevR: "M9 6l6 6-6 6",
  plus: "M12 5v14 M5 12h14",
  menu: "M4 6h16 M4 12h16 M4 18h16",
  more: "M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z",
};

export function Icon({ name, className = "h-5 w-5" }: { name: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="square"
      strokeLinejoin="miter"
      aria-hidden
    >
      <path d={P[name] ?? P.dashboard} />
    </svg>
  );
}
