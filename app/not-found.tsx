import Link from "next/link";
import { MessageSquare } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-background p-4 text-foreground">
      <div className="space-y-5 text-center">
        <div className="mx-auto inline-flex h-20 w-20 items-center justify-center rounded-full bg-muted">
          <MessageSquare className="h-10 w-10 text-muted-foreground" aria-hidden="true" />
        </div>
        <h1 className="text-4xl font-bold">404</h1>
        <p className="text-xl text-muted-foreground">Page not found</p>
        <p className="mx-auto max-w-md text-muted-foreground">
          The page you&apos;re looking for doesn&apos;t exist or has expired.
        </p>
        <Link href="/" className={buttonVariants({ className: "h-11 px-5" })}>
          Go to Home
        </Link>
      </div>
    </div>
  );
}
