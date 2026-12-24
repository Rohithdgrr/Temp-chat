// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { UploadError, putFileWithProgress } from "@/lib/client/upload";

class FakeXHR {
  static instances: FakeXHR[] = [];
  method = "";
  url = "";
  async = false;
  timeout = 0;
  withCredentials = false;
  headers: Record<string, string> = {};
  body: unknown = null;
  status = 0;
  aborted = false;

  upload: { onprogress: ((event: ProgressEvent) => void) | null } = {
    onprogress: null,
  };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  ontimeout: (() => void) | null = null;
  onabort: (() => void) | null = null;

  constructor() {
    FakeXHR.instances.push(this);
  }

  open(method: string, url: string, async: boolean) {
    this.method = method;
    this.url = url;
    this.async = async;
  }

  setRequestHeader(key: string, value: string) {
    this.headers[key] = value;
  }

  send(body: unknown) {
    this.body = body;
  }

  abort() {
    this.aborted = true;
    this.onabort?.();
  }

  progress(loaded: number, total: number) {
    this.upload.onprogress?.({
      lengthComputable: true,
      loaded,
      total,
    } as ProgressEvent);
  }

  finish(status: number) {
    this.status = status;
    this.onload?.();
  }

  fail() {
    this.onerror?.();
  }
}

describe("putFileWithProgress", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    FakeXHR.instances = [];
  });

  function installXHR() {
    vi.stubGlobal("XMLHttpRequest", FakeXHR as unknown as typeof XMLHttpRequest);
  }

  it("PUTs the file with headers and reports progress", async () => {
    installXHR();
    const onProgress = vi.fn();
    const file = new Blob(["hello"], { type: "text/plain" });

    const handle = putFileWithProgress({
      file,
      uploadUrl: "https://r2.example/upload",
      headers: { "Content-Type": "text/plain" },
      onProgress,
    });

    const xhr = FakeXHR.instances[0];
    expect(xhr.method).toBe("PUT");
    expect(xhr.url).toBe("https://r2.example/upload");
    expect(xhr.headers["Content-Type"]).toBe("text/plain");
    expect(xhr.body).toBe(file);

    xhr.progress(5, 10);
    expect(onProgress).toHaveBeenLastCalledWith(50);
    xhr.progress(10, 10);
    expect(onProgress).toHaveBeenLastCalledWith(100);

    xhr.finish(200);
    await expect(handle.promise).resolves.toBeUndefined();
  });

  it("rejects with retryable error on 5xx and non-retryable on 4xx", async () => {
    installXHR();
    const file = new Blob(["x"]);

    const first = putFileWithProgress({
      file,
      uploadUrl: "https://r2.example/upload",
      headers: {},
    });
    FakeXHR.instances[0].finish(503);
    const serverError = await first.promise.catch((e: unknown) => e);
    expect(serverError).toBeInstanceOf(UploadError);
    expect(serverError).toMatchObject({ status: 503, retryable: true });

    const second = putFileWithProgress({
      file,
      uploadUrl: "https://r2.example/upload",
      headers: {},
    });
    FakeXHR.instances[1].finish(403);
    const forbidden = await second.promise.catch((e: unknown) => e);
    expect(forbidden).toBeInstanceOf(UploadError);
    expect(forbidden).toMatchObject({ status: 403, retryable: false });
  });

  it("marks network failures retryable and supports abort", async () => {
    installXHR();
    const file = new Blob(["x"]);

    const network = putFileWithProgress({
      file,
      uploadUrl: "https://r2.example/upload",
      headers: {},
    });
    FakeXHR.instances[0].fail();
    await expect(network.promise).rejects.toMatchObject({
      name: "UploadError",
      retryable: true,
    });

    const cancelled = putFileWithProgress({
      file,
      uploadUrl: "https://r2.example/upload",
      headers: {},
    });
    cancelled.abort();
    expect(FakeXHR.instances[1].aborted).toBe(true);
    await expect(cancelled.promise).rejects.toMatchObject({
      message: "Upload cancelled",
      retryable: false,
    });
  });
});
