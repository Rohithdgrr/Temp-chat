// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { UploadQueue } from "@/components/chat/UploadQueue";
import type { UploadItem } from "@/hooks/use-upload-queue";

function makeItem(overrides: Partial<UploadItem> = {}): UploadItem {
  const file = new File(["x"], "photo.png", { type: "image/png" });
  return {
    clientId: "c1",
    file,
    kind: "image",
    previewUrl: null,
    progress: 42,
    status: "uploading",
    name: "photo.png",
    size: 1024,
    ...overrides,
  };
}

describe("UploadQueue", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders nothing when empty", () => {
    const { container } = render(
      <UploadQueue items={[]} onCancel={vi.fn()} onRetry={vi.fn()} onDismiss={vi.fn()} />
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("shows progress and cancels active uploads", () => {
    const onCancel = vi.fn();
    render(
      <UploadQueue
        items={[makeItem()]}
        onCancel={onCancel}
        onRetry={vi.fn()}
        onDismiss={vi.fn()}
      />
    );

    const bar = screen.getByRole("progressbar", {
      name: "Upload progress for photo.png",
    });
    expect(bar).toHaveAttribute("aria-valuenow", "42");
    expect(screen.getByText("Uploading 42%")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Cancel upload of photo.png" }));
    expect(onCancel).toHaveBeenCalledWith("c1");
    expect(screen.queryByRole("button", { name: /Retry upload/ })).not.toBeInTheDocument();
  });

  it("offers retry and dismiss for failed uploads", () => {
    const onRetry = vi.fn();
    const onDismiss = vi.fn();
    render(
      <UploadQueue
        items={[makeItem({ status: "error", error: "Upload failed (500)" })]}
        onCancel={vi.fn()}
        onRetry={onRetry}
        onDismiss={onDismiss}
      />
    );

    expect(screen.getByText("Upload failed (500)")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Retry upload of photo.png" }));
    fireEvent.click(screen.getByRole("button", { name: "Dismiss photo.png" }));
    expect(onRetry).toHaveBeenCalledWith("c1");
    expect(onDismiss).toHaveBeenCalledWith("c1");
  });

  it("shows queued and finalizing labels without a cancel button while finalizing", () => {
    render(
      <UploadQueue
        items={[
          makeItem({ clientId: "q", name: "queued.zip", kind: "file", status: "queued" }),
          makeItem({ clientId: "f", name: "done.mp4", kind: "video", status: "finalizing" }),
        ]}
        onCancel={vi.fn()}
        onRetry={vi.fn()}
        onDismiss={vi.fn()}
      />
    );

    expect(screen.getByText("Queued…")).toBeInTheDocument();
    expect(screen.getByText("Finalizing…")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancel upload of queued.zip" })).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Cancel upload of done.mp4" })
    ).not.toBeInTheDocument();
  });

  it("expands hidden items beyond the initial visible slice", () => {
    const items = Array.from({ length: 6 }, (_, i) =>
      makeItem({ clientId: `c${i}`, name: `file-${i}.png` })
    );
    render(
      <UploadQueue items={items} onCancel={vi.fn()} onRetry={vi.fn()} onDismiss={vi.fn()} />
    );
    expect(screen.queryByText("file-5.png")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show 2 more" }));
    expect(screen.getByText("file-5.png")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show fewer" }));
    expect(screen.queryByText("file-5.png")).not.toBeInTheDocument();
  });
});
