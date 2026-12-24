export default function ChatLoading() {
  return (
    <div
      className="flex h-app flex-col overflow-hidden bg-background text-foreground"
      aria-busy="true"
      aria-label="Loading chat"
    >
      <div className="safe-top flex h-14 shrink-0 items-center justify-between border-b border-border px-3">
        <div className="motion-safe:animate-pulse h-6 w-24 rounded-md bg-muted" />
        <div className="flex items-center gap-2">
          <div className="motion-safe:animate-pulse h-6 w-12 rounded-md bg-muted" />
          <div className="motion-safe:animate-pulse h-8 w-8 rounded-full bg-muted" />
          <div className="motion-safe:animate-pulse h-8 w-8 rounded-full bg-muted" />
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden px-3 py-4 sm:px-4">
        <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4">
          <div className="flex justify-start gap-2">
            <div className="motion-safe:animate-pulse h-8 w-8 shrink-0 rounded-full bg-muted" />
            <div className="motion-safe:animate-pulse h-12 w-48 rounded-2xl rounded-bl-md bg-muted" />
          </div>
          <div className="flex justify-end">
            <div className="motion-safe:animate-pulse h-10 w-56 rounded-2xl rounded-br-md bg-muted" />
          </div>
          <div className="flex justify-start gap-2">
            <div className="motion-safe:animate-pulse h-8 w-8 shrink-0 rounded-full bg-muted" />
            <div className="motion-safe:animate-pulse h-20 w-64 rounded-2xl rounded-bl-md bg-muted" />
          </div>
          <div className="flex justify-end">
            <div className="motion-safe:animate-pulse h-12 w-40 rounded-2xl rounded-br-md bg-muted" />
          </div>
          <div className="flex justify-start gap-2">
            <div className="motion-safe:animate-pulse h-8 w-8 shrink-0 rounded-full bg-muted" />
            <div className="motion-safe:animate-pulse h-10 w-52 rounded-2xl rounded-bl-md bg-muted" />
          </div>
        </div>
        <div className="mx-auto h-12 w-full max-w-3xl shrink-0 rounded-2xl bg-muted motion-safe:animate-pulse" />
      </div>
    </div>
  );
}
