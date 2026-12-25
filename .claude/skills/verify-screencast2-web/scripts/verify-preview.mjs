#!/usr/bin/env node
const previewUrl = (process.env.PREVIEW_URL || "").replace(/\/+$/, "");
const prodUrl = (process.env.PROD_URL || "https://screencast2.com").replace(/\/+$/, "");
const uploadSecret = process.env.SC2_UPLOAD_SECRET || "";
const withUpload = process.argv.includes("--with-upload");
const samplePngId = process.env.SC2_SAMPLE_PNG_ID || "";
const sampleVideoId = process.env.SC2_SAMPLE_VIDEO_ID || "";

if (!previewUrl) {
  console.error("Missing PREVIEW_URL environment variable.");
  process.exit(1);
}

const failures = [];

function check(condition, message) {
  if (condition) {
    console.log(`PASS: ${message}`);
  } else {
    console.error(`FAIL: ${message}`);
    failures.push(message);
  }
}

async function fetchRoute(base, path, init = {}) {
  const response = await fetch(`${base}${path}`, { redirect: "manual", ...init });
  const text = await response.text();
  return { response, text };
}

async function run() {
  const health = await fetchRoute(previewUrl, "/api/health");
  check(health.response.status === 200, `GET /api/health -> ${health.response.status}`);

  const landing = await fetchRoute(previewUrl, "/");
  check(landing.response.status === 200, `GET / -> ${landing.response.status}`);
  check(!/cdn\.plyr\.io|cdn\.vercel\.com|esm\.sh|unpkg\.com/i.test(landing.text), "GET / has zero forbidden external CDN tags");

  const shortcuts = await fetchRoute(previewUrl, "/shortcuts");
  check(shortcuts.response.status === 200, `GET /shortcuts -> ${shortcuts.response.status}`);
  check(shortcuts.text.includes("sc2-theme"), "GET /shortcuts includes sc2-theme pre-paint bootstrap");

  const hubs = await fetchRoute(previewUrl, "/hubs");
  check(hubs.response.status === 200, `GET /hubs -> ${hubs.response.status}`);
  check(hubs.text.includes("sc2-theme"), "GET /hubs includes sc2-theme pre-paint bootstrap");

  for (const adminPath of ["/api/admin/delete", "/api/admin/save-screenshot", "/api/admin/save-video", "/api/admin/revert-video"]) {
    const res = await fetchRoute(previewUrl, adminPath, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: "probe" }),
    });
    check(res.response.status === 401, `Unauthenticated POST ${adminPath} -> ${res.response.status}`);
  }

  for (const uploadPath of ["/api/upload", "/api/upload-screenshot"]) {
    const res = await fetchRoute(previewUrl, uploadPath, { method: "POST" });
    check(res.response.status === 401, `Unauthenticated POST ${uploadPath} -> ${res.response.status}`);
    check(res.response.headers.get("access-control-allow-origin") === "*", `POST ${uploadPath} sets CORS header`);
  }

  if (samplePngId) {
    const rawRes = await fetchRoute(previewUrl, `/${samplePngId}?raw`);
    check(rawRes.response.status === 200 && (rawRes.response.headers.get("content-type") || "").includes("image/png"), `GET /${samplePngId}?raw serves PNG`);
    const docRes = await fetchRoute(previewUrl, `/${samplePngId}`, {
      headers: {
        "Sec-Fetch-Dest": "document",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36",
      },
    });
    check(docRes.response.status === 200 && (docRes.response.headers.get("content-type") || "").includes("text/html"), `GET /${samplePngId} browser nav serves HTML viewer`);
    const editRes = await fetchRoute(previewUrl, `/${samplePngId}?edit`);
    check(editRes.response.status === 302 && (editRes.response.headers.get("location") || "").includes(`/admin/edit/${samplePngId}`), `Unauthenticated GET /${samplePngId}?edit redirects to /admin/edit`);
  }

  if (sampleVideoId) {
    const rangeRes = await fetchRoute(previewUrl, `/video/${sampleVideoId}`, {
      headers: { Range: "bytes=0-1023" },
    });
    check(rangeRes.response.status === 206, `GET /video/${sampleVideoId} Range -> ${rangeRes.response.status}`);
    check(Boolean(rangeRes.response.headers.get("content-range")), `GET /video/${sampleVideoId} sets Content-Range`);
  }

  if (withUpload) {
    if (!uploadSecret) {
      check(false, "--with-upload requires SC2_UPLOAD_SECRET");
    } else {
      const tinyPng = Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
        "base64"
      );
      const form = new FormData();
      form.append("screenshot", new Blob([tinyPng], { type: "image/png" }), "probe.png");
      const up = await fetch(`${previewUrl}/api/upload-screenshot`, {
        method: "POST",
        headers: { Authorization: `Bearer ${uploadSecret}` },
        body: form,
      });
      const upJson = await up.json();
      check(up.status === 200 && upJson.success === true && typeof upJson.id === "string", `Authenticated screenshot upload succeeded (id=${upJson.id || "none"})`);
      if (upJson.id) {
        const fetched = await fetch(`${previewUrl}/${upJson.id}.png?raw`);
        const bytes = Buffer.from(await fetched.arrayBuffer());
        check(fetched.status === 200 && bytes.equals(tinyPng), "Uploaded screenshot round-trip bytes match");

        const browserView = await fetch(`${previewUrl}/${upJson.id}.png`, {
          headers: {
            "Sec-Fetch-Dest": "document",
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36",
          },
        });
        const viewerHtml = await browserView.text();
        check(browserView.status === 200 && viewerHtml.includes("noindex"), "Uploaded screenshot browser viewer renders with noindex");

        const del = await fetch(`${previewUrl}/api/delete`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${uploadSecret}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ id: upJson.id }),
        });
        check(del.status === 200, `Cleanup POST /api/delete -> ${del.status}`);
      }
    }
  }

  const prodLanding = await fetchRoute(prodUrl, "/");
  check(prodLanding.response.status === 200, `Reference prod ${prodUrl}/ still healthy (${prodLanding.response.status})`);

  if (failures.length > 0) {
    console.error(`VERIFY_PREVIEW_FAILED count=${failures.length}`);
    process.exit(1);
  }
  console.log(`VERIFY_PREVIEW_OK preview=${previewUrl} prod=${prodUrl}`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
