#!/usr/bin/env node
/**
 * Sync public ecosystem env vars to Vercel (ratemy-music project).
 * Secrets (PANORAMA_API_KEY, PRIVY_APP_SECRET, etc.) must be set manually in the dashboard.
 */
import { spawnSync } from "node:child_process";

const ENVS = ["production", "preview", "development"];

const VARS = {
  NEXT_PUBLIC_COMMENT_PROTOCOL_API_URL: "https://www.commentprotocol.com",
  NEXT_PUBLIC_RMM_COMMENT_PROTOCOL_APP_ID: "ratemymusic",
  NEXT_PUBLIC_RMM_PUBLIC_ORIGIN: "https://ratemy.music",
  NEXT_PUBLIC_PANORAMA_MARKET_API: "https://panorama-market-api.vercel.app",
  NEXT_PUBLIC_PANORAMA_ASSET_ORIGIN: "https://panoramaprotocol.com",
  NEXT_PUBLIC_PANORAMA_PUBLISHER_ID: "pub_ratemymusic",
  NEXT_PUBLIC_PANORAMA_PLACEMENT_ID: "demo-video-preroll-rmv",
  PANORAMA_API_BASE_URL: "https://panorama-market-api.vercel.app",
  PANORAMA_CREATOR_ID: "pub_ratemymusic",
  PANORAMA_PLACEMENT_ID: "demo-video-preroll-rmv",
  COMMENT_PROTOCOL_API_URL: "https://www.commentprotocol.com",
  NEXT_PUBLIC_SOLANA_RPC_URL: "https://api.devnet.solana.com",
  NEXT_PUBLIC_SOLANA_NETWORK: "devnet",
  RMM_LAMPORTS_PER_CENT: "10000",
};

let failures = 0;

for (const [key, value] of Object.entries(VARS)) {
  for (const env of ENVS) {
    const r = spawnSync("vercel", ["env", "add", key, env, "--force", "--yes"], {
      input: `${value}\n`,
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
      shell: process.platform === "win32",
    });
    if (r.status === 0) {
      console.log(`ok ${key} (${env})`);
    } else {
      failures += 1;
      const err = (r.stderr || r.stdout || "").trim();
      console.error(`FAIL ${key} (${env}): ${err || "failed"}`);
    }
  }
}

if (failures > 0) {
  console.error(`\nFinished with ${failures} error(s).`);
  process.exit(1);
}
console.log("\nDone. Set server secrets manually in the Vercel dashboard.");
