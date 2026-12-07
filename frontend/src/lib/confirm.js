let show = null;

/** Called by ConfirmHost, which renders the dialog. */
export function registerConfirm(handler) {
  show = handler;
  return () => {
    if (show === handler) show = null;
  };
}

/**
 * Asks before doing something. Resolves to true only if the user agrees.
 * @param {{ title: string, text?: string, confirmLabel?: string, tone?: "danger" | "info" }} options
 */
export function confirm(options) {
  return show ? new Promise((resolve) => show({ ...options, resolve })) : Promise.resolve(false);
}
