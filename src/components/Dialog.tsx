import { X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

type DialogProps = {
  open: boolean;
  title: string;
  closeLabel: string;
  variant: "side" | "center";
  onClose: () => void;
  children: ReactNode;
};

const EXIT_MS = 320;

/** Native modal dialog: focus trap, Escape and inert background come from the browser. */
export const Dialog = ({ open, title, closeLabel, variant, onClose, children }: DialogProps): JSX.Element => {
  const ref = useRef<HTMLDialogElement>(null);
  const [isMounted, setIsMounted] = useState(open);

  if (open && !isMounted) {
    setIsMounted(true);
  }

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) {
      return;
    }

    if (open) {
      if (!dialog.open) {
        dialog.showModal();
      }
      return;
    }

    dialog.close();
    // Keep the content in place until the panel has left the screen.
    const timeoutId = window.setTimeout(() => setIsMounted(false), EXIT_MS);
    return () => window.clearTimeout(timeoutId);
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={`panel panel-${variant}`}
      aria-label={title}
      onClose={onClose}
      onMouseDown={(event) => {
        if (event.target === ref.current) {
          onClose();
        }
      }}
    >
      {isMounted ? (
        <div className="px-6 pb-10 pt-6 sm:px-9">
          <header className="mb-8 flex items-center justify-between gap-4">
            <h2 className="display text-3xl">{title}</h2>
            <button type="button" className="icon-button -me-2" onClick={onClose} aria-label={closeLabel}>
              <X size={20} />
            </button>
          </header>
          {children}
        </div>
      ) : null}
    </dialog>
  );
};
