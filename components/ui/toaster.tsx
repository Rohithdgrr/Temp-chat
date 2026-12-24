"use client";

import { useSyncExternalStore } from "react";
import {
  Toast,
  ToastClose,
  ToastDescription,
  ToastProvider,
  ToastTitle,
  ToastViewport,
} from "@/components/ui/toast";

export type ToastVariant = "default" | "destructive" | "success";

export interface ToastItem {
  id: string;
  title?: string;
  description?: string;
  variant?: ToastVariant;
}

const EMPTY: ToastItem[] = [];
let items: ToastItem[] = EMPTY;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function removeToast(id: string) {
  items = items.filter((item) => item.id !== id);
  emit();
}

export function toast(input: Omit<ToastItem, "id">) {
  const id = Math.random().toString(36).slice(2, 10);
  const item: ToastItem = { id, variant: "default", ...input };
  items = [...items, item];
  emit();
  if (typeof window !== "undefined") {
    window.setTimeout(() => removeToast(id), 4500);
  }
  return id;
}

export function useToast() {
  return { toast };
}

export function Toaster() {
  const visible = useSyncExternalStore(
    subscribe,
    () => items,
    () => EMPTY
  );

  return (
    <ToastProvider>
      {visible.map(({ id, title, description, variant }) => (
        <Toast key={id} variant={variant} onOpenChange={(open) => !open && removeToast(id)}>
          <div className="grid gap-1">
            {title && <ToastTitle>{title}</ToastTitle>}
            {description && <ToastDescription>{description}</ToastDescription>}
          </div>
          <ToastClose />
        </Toast>
      ))}
      <ToastViewport />
    </ToastProvider>
  );
}
