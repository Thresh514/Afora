"use server";

import * as service from "@/lib/server/services/files";

export async function prepareTaskFileUpload(
  ...args: Parameters<typeof service.prepareTaskFileUpload>
) {
  return service.prepareTaskFileUpload(...args);
}

export async function finishTaskFileUpload(
  ...args: Parameters<typeof service.finishTaskFileUpload>
) {
  return service.finishTaskFileUpload(...args);
}

export async function prepareGroupImageUpload(
  ...args: Parameters<typeof service.prepareGroupImageUpload>
) {
  return service.prepareGroupImageUpload(...args);
}

export async function finishGroupImageUpload(
  ...args: Parameters<typeof service.finishGroupImageUpload>
) {
  return service.finishGroupImageUpload(...args);
}
