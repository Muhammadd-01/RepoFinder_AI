import { toast } from "sonner";
import { ApiError } from "./apiClient";

export const GENERIC_ERROR = "Something went wrong. Please try again.";

/**
 * The text a visitor may see for an error. ApiError messages are written for
 * people; anything else (a TypeError, a failed import) is a code problem and
 * must never reach the screen.
 */
export function friendlyError(error) {
  return error instanceof ApiError && error.message ? error.message : GENERIC_ERROR;
}

export const toastError = (error) => toast.error(friendlyError(error));
