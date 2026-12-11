import { useState } from "react";

/**
 * State for a confirm dialog about a value. The value is taken when the dialog opens, so it can't
 * change under the user's eyes, and kept after closing so the dialog doesn't go blank during its
 * exit animation.
 */
export function useConfirmSnapshot<T>() {
  const [confirming, setConfirming] = useState<T | null>(null);
  const [open, setOpen] = useState(false);
  const openWith = (value: T) => {
    setConfirming(value);
    setOpen(true);
  };
  return { confirming, open, setOpen, openWith };
}
