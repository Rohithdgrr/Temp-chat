"use client";

import { useRef } from "react";
import { Camera, FileUp, Mic } from "lucide-react";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetHeader,
  SheetDescription,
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
          <SheetBody className="space-y-2">
            <button
              type="button"
              onClick={() => {
                onOpenChange(false);
                fileInputRef.current?.click();
              }}
              className="flex min-h-14 w-full items-center gap-3 rounded-xl border border-border bg-background p-3 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                <FileUp className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-medium">Photos & files</span>
                <span className="block text-xs text-muted-foreground">
                  Any type — images, video, audio, PDFs, archives, binaries
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                onOpenChange(false);
                captureInputRef.current?.click();
              }}
              className="flex min-h-14 w-full items-center gap-3 rounded-xl border border-border bg-background p-3 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Camera className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-medium">Take photo or video</span>
                <span className="block text-xs text-muted-foreground">
                  Opens your camera on mobile
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                onOpenChange(false);
                onVoiceHint?.();
              }}
              className="flex min-h-14 w-full items-center gap-3 rounded-xl border border-border bg-background p-3 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Mic className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-medium">Voice note</span>
                <span className="block text-xs text-muted-foreground">
                  Tap the microphone button in the composer when the text box is empty
                </span>
              </span>
            </button>
          </SheetBody>
        </SheetContent>
      </Sheet>
    </>
  );
}
