export class UploadError extends Error {
  status?: number;
  retryable: boolean;

  constructor(message: string, opts: { status?: number; retryable?: boolean } = {}) {
    super(message);
    this.name = "UploadError";
    this.status = opts.status;
    this.retryable = opts.retryable ?? false;
  }
}

export interface UploadHandle {
  promise: Promise<void>;
  abort: () => void;
}

export function putFileWithProgress(args: {
  file: Blob;
  uploadUrl: string;
  headers: Record<string, string>;
  onProgress?: (percent: number) => void;
}): UploadHandle {
  let xhr: XMLHttpRequest | null = null;

  const promise = new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    xhr = request;
    request.open("PUT", args.uploadUrl, true);
    request.timeout = 30 * 60 * 1000;
    request.withCredentials = false;

    for (const [key, value] of Object.entries(args.headers)) {
      request.setRequestHeader(key, value);
    }

    request.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        args.onProgress?.(Math.min(100, Math.round((event.loaded / event.total) * 100)));
      }
    };

    request.onload = () => {
      if (request.status >= 200 && request.status < 300) {
        args.onProgress?.(100);
        resolve();
        return;
      }
      const retryable = request.status >= 500;
      reject(
        new UploadError(`Upload failed (${request.status})`, {
          status: request.status,
          retryable,
        })
      );
    };

    request.onerror = () => {
      reject(new UploadError("Network error during upload", { retryable: true }));
    };
    request.ontimeout = () => {
      reject(new UploadError("Upload timed out", { retryable: true }));
    };
    request.onabort = () => {
      reject(new UploadError("Upload cancelled", { retryable: false }));
    };

    try {
      request.send(args.file);
    } catch {
      reject(new UploadError("Could not start upload", { retryable: false }));
    }
  });

  return {
    promise,
    abort: () => {
      try {
        xhr?.abort();
      } catch {
        // ignore
      }
    },
  };
}
