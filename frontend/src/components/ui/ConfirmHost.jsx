import { useEffect, useRef, useState } from "react";
import { CircleHelp, TriangleAlert } from "lucide-react";
import clsx from "clsx";
import Button from "./Button";
import { registerConfirm } from "../../lib/confirm";

/** The one confirmation dialog, opened with confirm() from lib/confirm. */
export default function ConfirmHost() {
  const dialog = useRef(null);
  const [ask, setAsk] = useState(null);

  useEffect(
    () =>
      registerConfirm((next) =>
        setAsk((prev) => {
          prev?.resolve(false);
          return next;
        })
      ),
    []
  );

  // showModal() traps focus, makes the page behind inert and closes on Escape.
  useEffect(() => {
    if (ask && !dialog.current.open) dialog.current.showModal();
  }, [ask]);

  if (!ask) return null;
  const answer = (ok) => {
    ask.resolve(ok);
    setAsk(null);
  };
  const danger = ask.tone !== "info";
  const Icon = danger ? TriangleAlert : CircleHelp;
  return (
    <dialog
      ref={dialog}
      role="alertdialog"
      aria-labelledby="confirm-title"
      aria-describedby={ask.text ? "confirm-text" : undefined}
      onCancel={(e) => {
        e.preventDefault();
        answer(false);
      }}
      onClick={(e) => e.target === e.currentTarget && answer(false)}
      className="confirm-dialog"
    >
      <div className="space-y-4 p-7 text-center">
        <span className={clsx("mx-auto flex size-14 items-center justify-center rounded-full", danger ? "bg-danger/15 text-danger" : "bg-accent/15 text-accent")}>
          <Icon aria-hidden className="size-7" />
        </span>
        <h2 id="confirm-title" className="text-lg font-semibold text-balance break-words">{ask.title}</h2>
        {ask.text && <p id="confirm-text" className="text-sm text-muted">{ask.text}</p>}
        <div className="grid grid-cols-2 gap-3 pt-2">
          {/* Cancel comes first, so it has focus and Enter never deletes by accident. */}
          <Button size="lg" variant="secondary" onClick={() => answer(false)}>Cancel</Button>
          <Button size="lg" variant={danger ? "dangerSolid" : "primary"} onClick={() => answer(true)}>{ask.confirmLabel ?? "Confirm"}</Button>
        </div>
      </div>
    </dialog>
  );
}
