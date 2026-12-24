import Link from "next/link";
import { Home, MessageSquare } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="relative flex min-h-dvh items-center justify-center bg-background p-4 text-foreground">
      <div
        className="bg-hero-glow pointer-events-none fixed inset-0"
        aria-hidden="true"
      />
      <div
        className="bg-dot-pattern pointer-events-none fixed inset-0 opacity-50 [mask-image:radial-gradient(ellipse_70%_60%_at_50%_40%,#000_25%,transparent_100%)]"
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-sm rounded-3xl border border-border/80 bg-card/95 p-8 text-center shadow-elevated backdrop-blur">
        <div className="mx-auto mb-4 flex justify-center">
          <BrandMark size="lg" className="shadow-glow" />
        </div>
        <p className="font-mono text-5xl font-extrabold tracking-tight text-gradient">
          404
        </p>
        <h1 className="mt-3 text-xl font-bold tracking-tight">Page not found</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          The page you&apos;re looking for doesn&apos;t exist or has expired.
        </p>
        <div className="mt-6 flex flex-col gap-2.5">
          <Link
            href="/"
            className={buttonVariants({
              className:
                "primary-gradient h-11 w-full border-0 text-white shadow-glow hover:opacity-95",
            })}
          >
            <Home className="mr-2 h-4 w-4" aria-hidden="true" />
            Go to Home
          </Link>
          <Link
            href="/create"
            className={buttonVariants({
              variant: "outline",
              className: "h-11 w-full",
            })}
          >
            <MessageSquare className="mr-2 h-4 w-4" aria-hidden="true" />
            Start New Chat
          </Link>
        </div>
      </div>
    </div>
  );
}
