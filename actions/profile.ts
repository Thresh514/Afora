"use server";

import * as service from "@/lib/server/services/profile";

export async function updateUserProfile(...args: Parameters<typeof service.updateUserProfile>) {
  return service.updateUserProfile(...args);
}

export async function updateUserAvatar(...args: Parameters<typeof service.updateUserAvatar>) {
  return service.updateUserAvatar(...args);
}
