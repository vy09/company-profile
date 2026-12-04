"use client";

import { useCallback, type ReactNode } from "react";
import { X } from "lucide-react";
import styles from "../admin.module.css";

type AdminDialogProps = {
  children: ReactNode;
  title: string;
  className?: string;
  variant?: "modal" | "drawer";
  onClose: () => void;
};

export function AdminDialog({
  children,
  title,
  className,
  variant = "modal",
  onClose,
}: AdminDialogProps) {
  const attachDialog = useCallback((dialog: HTMLDialogElement | null) => {
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={attachDialog}
      className={`${styles.adminDialog} ${className ?? ""} ${
        variant === "drawer" ? styles.drawerDialog : ""
      }`}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className={styles.dialogHeader}>
        <h2>{title}</h2>
        <button
          className={styles.iconButton}
          type="button"
          aria-label="Tutup dialog"
          onClick={onClose}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <div className={styles.dialogBody}>{children}</div>
    </dialog>
  );
}
