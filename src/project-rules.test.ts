/**
 * Executable versions of the design rules in AGENTS.md and DESIGN.md. If one of these fails,
 * fix the code or update both the docs and this test in the same change.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

import sitemap from "@/app/sitemap";
import { localePath, PUBLIC_PATHS } from "@/i18n/routing";
import { locales } from "@/i18n/translations";

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

function rootTokens() {
  const css = read("src/app/globals.css");
  const block = css.match(/:root\s*\{([\s\S]*?)\n\}/)?.[1] ?? "";
  const tokens = new Map<string, string>();
  for (const [, name = "", value = ""] of block.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6});/gi)) {
    tokens.set(name, value.toLowerCase());
  }
  return tokens;
}

function luminance(hex: string) {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string) {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

function filesUnder(dir: string, pattern: RegExp): string[] {
  return readdirSync(join(root, dir), { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile() && pattern.test(entry.name))
    .map((entry) => relative(root, join(entry.parentPath, entry.name)));
}

describe("design tokens", () => {
  const tokens = rootTokens();

  it("documents every raw colour token with its value in AGENTS.md and DESIGN.md", () => {
    expect(tokens.size).toBeGreaterThanOrEqual(8);
    for (const doc of ["AGENTS.md", "DESIGN.md"]) {
      const text = read(doc).toLowerCase();
      for (const [name, value] of tokens) {
        expect(text, `${doc} should list --${name} as ${value}`).toMatch(
          new RegExp(`\`--${name}\`\\s*\\|\\s*\`${value}\``),
        );
      }
    }
  });

  it("keeps every ratio in the DESIGN.md contrast table true and at least AA", () => {
    const rows = [
      ...read("DESIGN.md").matchAll(
        /^\|\s*([a-z0-9-]+)\s*\|\s*([a-z0-9-]+)\s*\|\s*([\d.]+):1\s*\|\s*([^|]+?)\s*\|$/gm,
      ),
    ];
    expect(rows.length).toBeGreaterThan(10);

    for (const [, fg = "", bg = "", documented = "", grade = ""] of rows) {
      const fgHex = tokens.get(fg);
      const bgHex = tokens.get(bg);
      expect(fgHex, `unknown token ${fg}`).toBeDefined();
      expect(bgHex, `unknown token ${bg}`).toBeDefined();
      const ratio = contrast(fgHex!, bgHex!);
      expect(ratio.toFixed(2), `${fg} on ${bg}: recompute DESIGN.md`).toBe(
        Number(documented).toFixed(2),
      );
      const minimum = grade.startsWith("UI") ? 3 : 4.5;
      expect(ratio, `${fg} on ${bg} is below ${minimum}:1`).toBeGreaterThanOrEqual(minimum);
    }
  });

  it("keeps hardcoded mirrors of --paper (theme colour, manifest) in sync", () => {
    const paper = tokens.get("paper");
    for (const file of [
      "src/app/manifest.ts",
      "src/app/admin/layout.tsx",
      "src/app/public-pages/[locale]/layout.tsx",
    ]) {
      const literals = read(file).match(/#[0-9a-f]{6}\b/gi) ?? [];
      expect(literals.length, `${file} should mirror --paper`).toBeGreaterThan(0);
      for (const literal of literals) expect(literal.toLowerCase(), file).toBe(paper);
    }
  });
});

describe("component colour rule", () => {
  it("uses tokens only: no literal colours in components or module CSS", () => {
    const offenders: string[] = [];
    const literal = /#[0-9a-f]{3,8}\b(?![-\w])|\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\(/i;
    for (const file of filesUnder("src/components", /\.(tsx?|css)$/)) {
      if (file.endsWith(".test.ts") || file.endsWith(".test.tsx")) continue;
      read(file)
        .split("\n")
        .forEach((line, index) => {
          if (literal.test(line)) offenders.push(`${file}:${index + 1}: ${line.trim()}`);
        });
    }
    expect(offenders, "use a token from globals.css (or color-mix of tokens)").toEqual([]);
  });
});

describe("asset budget", () => {
  const photos = filesUnder("public/photos", /\.webp$/);
  const used = new Set(
    [...filesUnder("src", /\.(tsx?|css)$/), ...filesUnder("scripts", /\.html$/)].flatMap((file) =>
      [...read(file).matchAll(/\/photos\/([a-z0-9-]+\.webp)/g)].map((match) => match[1]),
    ),
  );

  it("keeps every processed photo at 200 KB or less", () => {
    for (const file of photos) {
      expect(statSync(join(root, file)).size, file).toBeLessThanOrEqual(200 * 1024);
    }
  });

  it("references only photos that exist, and keeps only photos that are used", () => {
    const names = new Set(photos.map((file) => file.split("/").pop()));
    expect(
      [...used].filter((name) => !names.has(name)),
      "missing in public/photos",
    ).toEqual([]);
    expect(
      [...names].filter((name) => !used.has(name!)),
      "unused in public/photos",
    ).toEqual([]);
  });

  it("keeps the share image a JPEG under 300 KB", () => {
    expect(statSync(join(root, "src/app/opengraph-image.jpg")).size).toBeLessThan(300 * 1024);
  });
});

describe("public pages", () => {
  it("lists every public page in every language in the sitemap", () => {
    const urls = sitemap().map((entry) => new URL(entry.url).pathname);
    for (const path of PUBLIC_PATHS) {
      for (const locale of locales) expect(urls).toContain(localePath(locale, path));
    }
  });
});
