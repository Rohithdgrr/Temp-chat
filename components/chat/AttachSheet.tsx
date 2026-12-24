"use client";

import { useRef } from "react";
import { Camera, FileUp, Mic } from "lucide-react";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

interface AttachSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPickFiles: (files: File[]) => void;
  onPickCapture: (files: File[]) => void;
  onVoiceHint?: () => void;
}

function toArray(list: FileList | null): File[] {
  if (!list) return [];
  return Array.from(list);
}

export function AttachSheet({
  open,
  onOpenChange,
  onPickFiles,
  onPickCapture,
  onVoiceHint,
}: AttachSheetProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const captureInputRef = useRef<HTMLInputElement>(null);

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(event) => {
          onPickFiles(toArray(event.target.files));
          event.target.value = "";
        }}
      />
      <input
        ref={captureInputRef}
        type="file"
        accept="image/*,video/*"
        capture="environment"
        className="hidden"
        onChange={(event) => {
          onPickCapture(toArray(event.target.files));
          event.target.value = "";
        }}
      />
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="auto">
          <SheetHeader>
            <SheetTitle>Add to chat</SheetTitle>
            <SheetDescription>Share any file up to 200 MB.</SheetDescription>
          </SheetHeader>
          <SheetBody className="space-y-2.5">
            <button
              type="button"
              onClick={() => {
                onOpenChange(false);
                fileInputRef.current?.click();
              }}
              className="group flex min-h-16 w-full items-center gap-3.5 rounded-2xl border border-border/80 bg-background/70 p-3.5 text-left transition-all hover:border-primary/40 hover:bg-card hover:shadow-sm active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 transition-transform group-hover:scale-105 dark:bg-indigo-400/15 dark:text-indigo-300">
                <FileUp className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-foreground">
                  Photos &amp; files
                </span>
                <span className="block text-xs text-muted-foreground">
                  Images, video, audio, PDFs, archives, or binaries
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onOpenChange(false);
                captureInputRef.current?.click();
              }}
              className="group flex min-h-16 w-full items-center gap-3.5 rounded-2xl border border-border/80 bg-background/70 p-3.5 text-left transition-all hover:border-primary/40 hover:bg-card hover:shadow-sm active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600 transition-transform group-hover:scale-105 dark:bg-sky-400/15 dark:text-sky-300">
                <Camera className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-foreground">
                  Take photo or video
                </span>
                <span className="block text-xs text-muted-foreground">
                  Opens your camera on mobile devices
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onOpenChange(false);
                onVoiceHint?.();
              }}
              className="group flex min-h-16 w-full items-center gap-3.5 rounded-2xl border border-border/80 bg-background/70 p-3.5 text-left transition-all hover:border-primary/40 hover:bg-card hover:shadow-sm active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-500/10 text-violet-600 transition-transform group-hover:scale-105 dark:bg-violet-400/15 dark:text-violet-300">
                <Mic className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-foreground">
                  Voice note
                </span>
                <span className="block text-xs text-muted-foreground">
                  Record up to 5 minutes straight from the composer
                </span>
              </span>
            </button>
          </SheetBody>
        </SheetContent>
      </Sheet>
    </>
  );
}
