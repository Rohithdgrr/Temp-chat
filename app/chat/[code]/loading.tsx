export default function ChatLoading() {
  return (
    <div
      className="bg-chat-canvas flex h-app flex-col overflow-hidden text-foreground"
      aria-busy="true"
      aria-label="Loading chat"
    >
      <div className="safe-top flex h-16 shrink-0 items-center justify-between border-b border-border/75 bg-card/85 px-3 backdrop-blur-xl sm:px-4">
        <div className="flex items-center gap-2">
          <div className="motion-safe:animate-pulse hidden h-7 w-7 rounded-lg bg-muted sm:block" />
          <div className="motion-safe:animate-pulse h-9 w-28 rounded-xl bg-muted" />
          <div className="motion-safe:animate-pulse h-7 w-16 rounded-full bg-muted" />
        </div>
        <div className="flex items-center gap-2">
          <div className="motion-safe:animate-pulse hidden h-7 w-16 rounded-full bg-muted sm:block" />
          <div className="motion-safe:animate-pulse h-10 w-10 rounded-xl bg-muted sm:w-20" />
          <div className="motion-safe:animate-pulse h-10 w-10 rounded-xl bg-muted" />
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden px-3 py-5 sm:px-5">
        <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4">
          <div className="flex justify-center py-2">
            <div className="motion-safe:animate-pulse h-6 w-20 rounded-full bg-muted" />
          </div>
          <div className="flex justify-start gap-2.5">
            <div className="motion-safe:animate-pulse mt-4 h-8 w-8 shrink-0 rounded-full bg-muted" />
            <div className="space-y-1.5">
              <div className="motion-safe:animate-pulse h-3 w-14 rounded bg-muted" />
              <div className="motion-safe:animate-pulse h-12 w-52 rounded-2xl rounded-bl-md bg-card shadow-sm" />
            </div>
          </div>
          <div className="flex justify-end">
            <div className="motion-safe:animate-pulse h-10 w-56 rounded-2xl rounded-br-md bg-primary/20" />
          </div>
          <div className="flex justify-start gap-2.5">
            <div className="motion-safe:animate-pulse mt-4 h-8 w-8 shrink-0 rounded-full bg-muted" />
            <div className="space-y-1.5">
              <div className="motion-safe:animate-pulse h-3 w-16 rounded bg-muted" />
              <div className="motion-safe:animate-pulse h-20 w-64 rounded-2xl rounded-bl-md bg-card shadow-sm" />
            </div>
          </div>
          <div className="flex justify-end">
            <div className="motion-safe:animate-pulse h-12 w-44 rounded-2xl rounded-br-md bg-primary/20" />
          </div>
        </div>

        <div className="mx-auto h-14 w-full max-w-3xl shrink-0 rounded-2xl border border-border/70 bg-card/90 shadow-soft motion-safe:animate-pulse" />
      </div>
    </div>
  );
}
