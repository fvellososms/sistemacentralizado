import { installation } from "../../../config/installation.ts";
import type { UserProfile } from "./types";

const isFvelloso = installation.kind === "fvelloso";

/** Shown before the real profile loads (and when the database is down). A customer's installation has no such person. */
export const DEFAULT_PROFILE: UserProfile = {
  id: 1,
  name: installation.mainAdminName,
  email: installation.mainAdminEmail,
  role: isFvelloso ? "Encarregado Geral de Obra" : "",
  phone: null,
  birthDate: null,
  department: isFvelloso ? "Engenharia & Produção" : "",
  avatarUrl: null, // no photo: the initials of the name are shown
};
