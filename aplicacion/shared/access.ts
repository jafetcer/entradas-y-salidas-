export const profiles = ["admin", "operator", "viewer"] as const;
export type Profile = (typeof profiles)[number];

export const profileLabels: Record<Profile, string> = {
  admin: "Administrador",
  operator: "Operador",
  viewer: "Consulta",
};
