// Verifies every icon listed in the manifest exists (the #1 install bug).
import { readFileSync, existsSync } from "node:fs";
const root = new URL("../../../public/", import.meta.url);
const m = JSON.parse(readFileSync(new URL("manifest.webmanifest", root)));
const missing = m.icons.filter(i => !existsSync(new URL(i.src.replace(/^\//, ""), root)));
console.log(missing.length ? "MISSING: " + missing.map(i => i.src).join(", ") : `all ${m.icons.length} icons present`);
