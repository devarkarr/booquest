export const investigators = [
  { id: "tracker", name: "Elias Ward", role: "The Tracker", coat: "#49392f" },
  {
    id: "archivist",
    name: "Mara Voss",
    role: "The Archivist",
    coat: "#384751",
  },
  { id: "warden", name: "Silas Crow", role: "The Warden", coat: "#454641" },
] as const;
export type InvestigatorId = (typeof investigators)[number]["id"];
export function chosen(): InvestigatorId {
  const saved =
    typeof window === "undefined"
      ? null
      : localStorage.getItem("boo-investigator");
  return investigators.find((i) => i.id === saved)?.id ?? "tracker";
}
