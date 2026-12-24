"use client";

import { useState } from "react";
import * as DropdownMenuPrimitive from "@radix-ui/react-dropdown-menu";
import {
  Download,
  FolderOpen,
  LogOut,
  MoreHorizontal,
  Settings,
  UserPlus,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ChatMenuProps {
  attachmentCount: number;
  onInvite: () => void;
  onOpenFiles: () => void;
  onExport: () => void;
  onSettings: () => void;
  onLeave: () => Promise<void> | void;
}

function MenuRow({
  children,
  icon,
  onSelect,
  destructive,
}: {
  children: React.ReactNode;
  icon: React.ReactNode;
  onSelect: () => void;
  destructive?: boolean;
}) {
  return (
    <DropdownMenuPrimitive.Item
      onSelect={onSelect}
      className={cn(
        "flex min-h-11 cursor-pointer select-none items-center gap-2.5 rounded-lg px-3 text-sm outline-none transition-colors focus:bg-accent focus:text-accent-foreground",
        destructive && "text-destructive focus:bg-destructive/10 focus:text-destructive"
      )}
    >
      {icon}
      <span className="flex-1">{children}</span>
    </DropdownMenuPrimitive.Item>
  );
}

export function ChatMenu({
  attachmentCount,
  onInvite,
  onOpenFiles,
  onExport,
  onSettings,
  onLeave,
}: ChatMenuProps) {
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const confirmLeave = async () => {
    setLeaving(true);
    try {
      await onLeave();
    } finally {
      setLeaving(false);
      setLeaveOpen(false);
    }
  };

  return (
    <>
      <DropdownMenuPrimitive.Root>
        <DropdownMenuPrimitive.Trigger asChild>
          <button
            type="button"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Room menu"
          >
            <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
          </button>
        </DropdownMenuPrimitive.Trigger>
        <DropdownMenuPrimitive.Portal>
          <DropdownMenuPrimitive.Content
            align="end"
            sideOffset={6}
            className="z-50 min-w-56 rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-xl focus:outline-none"
          >
            <MenuRow
              icon={<UserPlus className="h-4 w-4" aria-hidden="true" />}
              onSelect={onInvite}
            >
              Invite people
            </MenuRow>
            <MenuRow
              icon={<FolderOpen className="h-4 w-4" aria-hidden="true" />}
              onSelect={onOpenFiles}
            >
              <span className="flex items-center justify-between gap-3">
                Shared files
                {attachmentCount > 0 && (
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] tabular-nums text-muted-foreground">
                    {attachmentCount}
                  </span>
                )}
              </span>
            </MenuRow>
            <MenuRow
              icon={<Download className="h-4 w-4" aria-hidden="true" />}
              onSelect={onExport}
            >
              Export chat
            </MenuRow>
            <MenuRow
              icon={<Settings className="h-4 w-4" aria-hidden="true" />}
              onSelect={onSettings}
            >
              Settings
            </MenuRow>
            <DropdownMenuPrimitive.Separator className="my-1 h-px bg-border" />
            <MenuRow
              icon={<LogOut className="h-4 w-4" aria-hidden="true" />}
              onSelect={() => setLeaveOpen(true)}
              destructive
            >
              Leave room
            </MenuRow>
          </DropdownMenuPrimitive.Content>
        </DropdownMenuPrimitive.Portal>
      </DropdownMenuPrimitive.Root>

      <Dialog open={leaveOpen} onOpenChange={setLeaveOpen}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle>Leave this room?</DialogTitle>
            <DialogDescription>
              You will stop receiving new messages. Messages already sent stay in the room
              until it expires.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setLeaveOpen(false)}
              disabled={leaving}
              className="h-11"
            >
              Stay
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={confirmLeave}
              disabled={leaving}
              className="h-11"
            >
              {leaving ? "Leaving…" : "Leave room"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
