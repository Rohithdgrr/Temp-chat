import { MessageSquare, UploadCloud } from "lucide-react";
import { cn } from "@/lib/utils";

interface BrandMarkProps {
  variant?: "chat" | "share";
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function BrandMark({
  variant = "chat",
  size = "md",
  className,
}: BrandMarkProps) {
  const Icon = variant === "share" ? UploadCloud : MessageSquare;
  const boxSize =
    size === "sm"
      ? "h-7 w-7 rounded-lg"
      : size === "lg"
        ? "h-12 w-12 rounded-2xl"
        : "h-9 w-9 rounded-xl";
  const iconSize =
    size === "sm" ? "h-4 w-4" : size === "lg" ? "h-6 w-6" : "h-[18px] w-[18px]";

  return (
    <span
      className={cn(
        "primary-gradient inline-flex shrink-0 items-center justify-center text-white shadow-sm",
        boxSize,
        className
      )}
      aria-hidden="true"
    >
      <Icon className={iconSize} />
    </span>
  );
}
