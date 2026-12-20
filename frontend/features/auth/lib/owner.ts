import { getSessionIdentity } from "@/features/auth/lib/session";

export type OwnerProfile = {
  name: string;
  email: string;
  role: string;
  business: string;
  initials: string;
};

export const DEFAULT_OWNER_PROFILE: OwnerProfile = {
  name: "Cutie Manurung",
  email: "cutie@chiessewby.com",
  role: "Pemilik Usaha",
  business: "chiessewby",
  initials: "CM",
};

function titleCase(value: string): string {
  return value
    .split(/[\s._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function getOwnerProfile(identity?: string): OwnerProfile {
  const raw = (identity ?? (typeof window !== "undefined" ? getSessionIdentity() : DEFAULT_OWNER_PROFILE.email))
    .trim()
    .toLowerCase();

  if (!raw || raw === DEFAULT_OWNER_PROFILE.email || raw === "chiessewby") {
    return DEFAULT_OWNER_PROFILE;
  }

  const email = raw.includes("@") ? raw : `${raw}@chiessewby.com`;
  const local = (email.split("@")[0] || raw).trim();
  const name = titleCase(local) || DEFAULT_OWNER_PROFILE.name;
  const initials = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "U";

  return {
    name,
    email,
    role: "Pemilik Usaha",
    business: "chiessewby",
    initials,
  };
}

// Kompatibilitas lama (fallback statis).
export const OWNER_PROFILE: OwnerProfile = DEFAULT_OWNER_PROFILE;
