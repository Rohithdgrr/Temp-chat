// End-to-end check for chat + share file transfer against a running dev server.
// Usage: node scripts/e2e-file-transfer.mjs http://localhost:3001
import crypto from "node:crypto";

const BASE = process.argv[2] || "http://localhost:3001";
let failures = 0;

function check(name, ok, detail = "") {
  if (ok) {
    console.log(`PASS  ${name}`);
  } else {
    failures += 1;
    console.log(`FAIL  ${name}${detail ? ` -> ${detail}` : ""}`);
  }
}

async function json(method, path, body) {
  const res = await fetch(BASE + path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { res, data };
}

function randomBytes(size) {
  return crypto.randomBytes(size);
}

const sha = (buf) => crypto.createHash("sha256").update(buf).digest("hex");

async function uploadToUrl(uploadUrl, body, headers) {
  const url = uploadUrl.startsWith("http") ? uploadUrl : BASE + uploadUrl;
  return fetch(url, { method: "PUT", headers, body });
}

async function main() {
  // 1. Create room as Alice.
  const created = await json("POST", "/api/rooms/create", { nickname: "Alice" });
  check("create room", created.res.status === 201 && created.data.code, JSON.stringify(created.data));
  const code = created.data.code;
  const alice = created.data.userId;

  // 2. Join as Bob.
  const joined = await json("POST", "/api/rooms/join", { code, nickname: "Bob" });
  check("join room", joined.res.status === 201 || joined.res.status === 200, JSON.stringify(joined.data));
  const bob = joined.data.userId;

  // 3. Alice uploads a file through the chat flow.
  const payload = randomBytes(1024 * 1024 + 123);
  const digest = sha(payload);
  const presign = await json("POST", `/api/rooms/${code}/files`, {
    userId: alice,
    name: "report final.txt",
    mime: "text/plain",
    size: payload.length,
  });
  check(
    "chat presign",
    presign.res.status === 201 && presign.data.fileId && presign.data.uploadUrl,
    JSON.stringify(presign.data)
  );

  const putRes = await uploadToUrl(presign.data.uploadUrl, payload, presign.data.headers);
  check("chat upload PUT", putRes.status === 200, `status ${putRes.status}`);

  const sent = await json("POST", `/api/rooms/${code}/messages`, {
    userId: alice,
    clientId: crypto.randomUUID(),
    type: "file",
    content: "",
    fileId: presign.data.fileId,
  });
  check(
    "send file message",
    sent.res.status === 201 && sent.data.attachment?.fileId === presign.data.fileId,
    JSON.stringify(sent.data)
  );

  // 4. Bob (other side) sees the attachment through sync.
  const sync = await json(
    "GET",
    `/api/rooms/${code}/sync?userId=${bob}&after=${encodeURIComponent(
      new Date(Date.now() - 60_000).toISOString()
    )}`
  );
  const seen = Array.isArray(sync.data.messages)
    ? sync.data.messages.find((m) => m.id === sent.data.id)
    : null;
  check(
    "receiver sees attachment",
    sync.res.ok && seen?.attachment?.fileId === presign.data.fileId,
    JSON.stringify(sync.data).slice(0, 300)
  );

  // 5. Bob downloads it through /api/files/[id] (redirect -> local object).
  const download = await fetch(
    `${BASE}/api/files/${presign.data.fileId}?disposition=attachment`,
    { redirect: "follow" }
  );
  const downloaded = Buffer.from(await download.arrayBuffer());
  check(
    "receiver download bytes",
    download.status === 200 && sha(downloaded) === digest,
    `status ${download.status}, size ${downloaded.length} vs ${payload.length}`
  );
  const disposition = download.headers.get("content-disposition") || "";
  check(
    "download content-disposition",
    disposition.startsWith("attachment") && disposition.includes("report final.txt"),
    disposition
  );

  // 6. Range request (video/audio seeking).
  const ranged = await fetch(
    `${BASE}/api/files/${presign.data.fileId}?disposition=inline`,
    { headers: { range: "bytes=10-99" }, redirect: "follow" }
  );
  const rangeBody = Buffer.from(await ranged.arrayBuffer());
  check(
    "range request",
    ranged.status === 206 &&
      rangeBody.length === 90 &&
      sha(rangeBody) === sha(payload.subarray(10, 100)),
    `status ${ranged.status}, size ${rangeBody.length}`
  );
  check(
    "inline content-type",
    (ranged.headers.get("content-type") || "") === "text/plain",
    ranged.headers.get("content-type") || "(none)"
  );

  // 7. Share-link flow (uploader side).
  const sharePayload = randomBytes(300 * 1024 + 7);
  const shareDigest = sha(sharePayload);
  const sharePresign = await json("POST", "/api/share/files", {
    name: "picture.png",
    mime: "image/png",
    size: sharePayload.length,
  });
  check(
    "share presign",
    sharePresign.res.status === 201 && sharePresign.data.id,
    JSON.stringify(sharePresign.data)
  );
  const sharePut = await uploadToUrl(
    sharePresign.data.uploadUrl,
    sharePayload,
    sharePresign.data.headers
  );
  check("share upload PUT", sharePut.status === 200, `status ${sharePut.status}`);

  const complete = await json("POST", `/api/share/files/${sharePresign.data.id}/complete`);
  check(
    "share complete",
    complete.res.status === 200 && complete.data.downloadUrl === `/s/${sharePresign.data.id}`,
    JSON.stringify(complete.data)
  );

  // 8. Receiver side: open the share link and download.
  const shareDownload = await fetch(`${BASE}/s/${sharePresign.data.id}`, {
    redirect: "follow",
  });
  const shareBytes = Buffer.from(await shareDownload.arrayBuffer());
  check(
    "share link download bytes",
    shareDownload.status === 200 && sha(shareBytes) === shareDigest,
    `status ${shareDownload.status}, size ${shareBytes.length} vs ${sharePayload.length}`
  );

  // 9. Receiver preview: inline redirect should send image content type.
  const preview = await fetch(
    `${BASE}/api/share/files/${sharePresign.data.id}?disposition=inline`,
    { redirect: "follow" }
  );
  check(
    "share inline preview",
    preview.status === 200 && (preview.headers.get("content-type") || "") === "image/png",
    `status ${preview.status}, type ${preview.headers.get("content-type")}`
  );

  // 10. Pending/incomplete upload must not be downloadable.
  const pending = await json("POST", "/api/share/files", {
    name: "never-uploaded.bin",
    mime: "application/octet-stream",
    size: 10,
  });
  const pendingDownload = await fetch(`${BASE}/s/${pending.data.id}`, { redirect: "manual" });
  check(
    "pending share is not downloadable",
    pendingDownload.status >= 400,
    `status ${pendingDownload.status}`
  );

  // 11. Big file (50 MB) streams in both directions.
  const big = randomBytes(50 * 1024 * 1024);
  const bigDigest = sha(big);
  const bigPresign = await json("POST", `/api/rooms/${code}/files`, {
    userId: alice,
    name: "big video.mp4",
    mime: "video/mp4",
    size: big.length,
  });
  const bigPut = await uploadToUrl(bigPresign.data.uploadUrl, big, bigPresign.data.headers);
  check("big upload PUT", bigPut.status === 200, `status ${bigPut.status}`);
  const bigMsg = await json("POST", `/api/rooms/${code}/messages`, {
    userId: alice,
    clientId: crypto.randomUUID(),
    type: "video",
    content: "",
    fileId: bigPresign.data.fileId,
  });
  check("big message", bigMsg.res.status === 201, JSON.stringify(bigMsg.data).slice(0, 200));
  const bigDownload = await fetch(
    `${BASE}/api/files/${bigPresign.data.fileId}?disposition=inline`,
    { redirect: "follow" }
  );
  const bigBytes = Buffer.from(await bigDownload.arrayBuffer());
  check(
    "big download bytes + video type",
    bigDownload.status === 200 &&
      sha(bigBytes) === bigDigest &&
      bigDownload.headers.get("content-type") === "video/mp4",
    `status ${bigDownload.status}, size ${bigBytes.length}, type ${bigDownload.headers.get("content-type")}`
  );

  // 12. Unicode / tricky file name round trip.
  const trickyName = 'r\u00e9sum\u00e9 "final" (1).txt';
  const tricky = Buffer.from("hello unicode");
  const trickyPresign = await json("POST", `/api/rooms/${code}/files`, {
    userId: alice,
    name: trickyName,
    mime: "text/plain",
    size: tricky.length,
  });
  await uploadToUrl(trickyPresign.data.uploadUrl, tricky, trickyPresign.data.headers);
  const trickyMsg = await json("POST", `/api/rooms/${code}/messages`, {
    userId: alice,
    clientId: crypto.randomUUID(),
    type: "file",
    content: "",
    fileId: trickyPresign.data.fileId,
  });
  check(
    "unicode name stored",
    trickyMsg.data.attachment?.name === trickyName,
    JSON.stringify(trickyMsg.data.attachment)
  );
  const trickyDownload = await fetch(
    `${BASE}/api/files/${trickyPresign.data.fileId}?disposition=attachment`,
    { redirect: "follow" }
  );
  const trickyBytes = Buffer.from(await trickyDownload.arrayBuffer());
  check(
    "unicode download",
    trickyDownload.status === 200 &&
      trickyBytes.equals(tricky) &&
      (trickyDownload.headers.get("content-disposition") || "").includes(
        "filename*=UTF-8''r%C3%A9sum%C3%A9"
      ),
    `status ${trickyDownload.status}, cd ${trickyDownload.headers.get("content-disposition")}`
  );

  // 13. Declared size mismatch must fail on both flows.
  const mismatch = await json("POST", `/api/rooms/${code}/files`, {
    userId: alice,
    name: "wrong-size.bin",
    mime: "application/octet-stream",
    size: 999,
  });
  await uploadToUrl(
    mismatch.data.uploadUrl,
    Buffer.from("only a few bytes"),
    mismatch.data.headers
  );
  const mismatchMsg = await json("POST", `/api/rooms/${code}/messages`, {
    userId: alice,
    clientId: crypto.randomUUID(),
    type: "file",
    content: "",
    fileId: mismatch.data.fileId,
  });
  check(
    "size mismatch rejected (chat)",
    mismatchMsg.res.status === 422,
    `status ${mismatchMsg.res.status}`
  );

  const mismatchShare = await json("POST", "/api/share/files", {
    name: "wrong-size-share.bin",
    mime: "application/octet-stream",
    size: 999,
  });
  await uploadToUrl(
    mismatchShare.data.uploadUrl,
    Buffer.from("only a few bytes"),
    mismatchShare.data.headers
  );
  const mismatchComplete = await json(
    "POST",
    `/api/share/files/${mismatchShare.data.id}/complete`
  );
  check(
    "size mismatch rejected (share)",
    mismatchComplete.res.status === 422,
    `status ${mismatchComplete.res.status}`
  );

  // 14. Tampered upload token and missing upload must fail.
  const tampered = await fetch(
    BASE + bigPresign.data.uploadUrl.replace(/token=[0-9a-f]+/, "token=" + "0".repeat(64)),
    { method: "PUT", headers: bigPresign.data.headers, body: "x" }
  );
  check("tampered upload token rejected", tampered.status === 403, `status ${tampered.status}`);

  const missing = await fetch(
    BASE + bigPresign.data.uploadUrl.replace(/token=[0-9a-f]+/, "token=" + "0".repeat(64)),
    { method: "PUT", headers: bigPresign.data.headers, body: "x" }
  );
  check("invalid upload rejected again", missing.status === 403, `status ${missing.status}`);

  // 15. Cleanup removes local objects for expired shares.
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const cleanup = await fetch(`${BASE}/api/cron/cleanup`, {
      headers: { authorization: `Bearer ${cronSecret}` },
    });
    const cleanupBody = await cleanup.json().catch(() => null);
    check(
      "cleanup cron runs",
      cleanup.status === 200 && cleanupBody && typeof cleanupBody.deletedRows === "number",
      `status ${cleanup.status} ${JSON.stringify(cleanupBody)}`
    );
    const afterCleanup = await fetch(`${BASE}/s/${sharePresign.data.id}`, {
      redirect: "follow",
    });
    const afterBytes = Buffer.from(await afterCleanup.arrayBuffer());
    check(
      "unexpired share survives cleanup",
      afterCleanup.status === 200 && sha(afterBytes) === shareDigest,
      `status ${afterCleanup.status}`
    );
  } else {
    console.log("SKIP  cleanup cron (CRON_SECRET not set)");
  }

  console.log(failures === 0 ? "\nALL CHECKS PASSED" : `\n${failures} CHECK(S) FAILED`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error("E2E script crashed:", error);
  process.exit(1);
});
