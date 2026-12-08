import { apiGet } from "./http";
import type { Me } from "./types";

export function getMe() {
  return apiGet<Me>("/me");
}
