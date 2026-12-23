import assert from "node:assert/strict";
import { unlink } from "node:fs/promises";
import test from "node:test";
import {
  MAX_POSTER_BYTES,
  saveEventPoster,
} from "../src/services/poster-storage.service.js";

const PNG_BYTES = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);

test("poster storage accepts real image signatures and returns a relative URL", async (t) => {
  const saved = [];
  t.after(async () => {
    await Promise.all(saved.map((item) => unlink(item.filePath).catch(() => {})));
  });

  const jpg = await saveEventPoster(
    Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x01, 0x02]),
    "image/jpeg",
  );
  saved.push(jpg);
  assert.match(jpg.url, /^\/uploads\/events\/[0-9a-f-]+\.jpg$/);

  const png = await saveEventPoster(PNG_BYTES, "image/png");
  saved.push(png);
  assert.match(png.url, /^\/uploads\/events\/[0-9a-f-]+\.png$/);

  const webp = await saveEventPoster(
    Buffer.concat([
      Buffer.from("RIFF"),
      Buffer.from([0x24, 0, 0, 0]),
      Buffer.from("WEBP"),
      Buffer.from([0x56, 0x50, 0x38, 0x20]),
    ]),
    "image/webp",
  );
  saved.push(webp);
  assert.match(webp.url, /^\/uploads\/events\/[0-9a-f-]+\.webp$/);
});

test("poster storage rejects missing, oversized, and non-image uploads", async () => {
  await assert.rejects(() => saveEventPoster(Buffer.alloc(0), "image/png"), {
    statusCode: 400,
  });
  await assert.rejects(
    () =>
      saveEventPoster(
        Buffer.concat([PNG_BYTES, Buffer.alloc(MAX_POSTER_BYTES)]),
        "image/png",
      ),
    { statusCode: 413 },
  );
  await assert.rejects(
    () => saveEventPoster(Buffer.from("<svg></svg>"), "image/svg+xml"),
    { statusCode: 415 },
  );
  await assert.rejects(
    () => saveEventPoster(Buffer.from("not an image"), "image/png"),
    { statusCode: 415 },
  );
});
