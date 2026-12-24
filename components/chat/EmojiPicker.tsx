"use client";

import dynamic from "next/dynamic";
import { Theme } from "emoji-picker-react";

const Picker = dynamic(() => import("emoji-picker-react"), {
  ssr: false,
  loading: () => (
    <div className="flex h-64 w-full items-center justify-center text-sm text-muted-foreground">
      Loading emoji…
    </div>
  ),
});

export interface EmojiPickerProps {
  onPick: (emoji: string) => void;
  dark?: boolean;
  height?: number;
  width?: number | string;
}

export function EmojiPicker({ onPick, dark = false, height = 320, width = "100%" }: EmojiPickerProps) {
  return (
    <Picker
      onEmojiClick={(data) => onPick(data.emoji)}
      theme={dark ? Theme.DARK : Theme.LIGHT}
      height={height}
      width={width}
      lazyLoadEmojis
      searchPlaceHolder="Search emoji"
      previewConfig={{ showPreview: false }}
    />
  );
}
