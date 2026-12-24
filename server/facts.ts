import { open, readdir } from "node:fs/promises";
import { basename, extname, join } from "node:path";
import type { Technology } from "./topics";

/** What the texts and files of a project say about it. Read here and kept on this machine. */
export interface Facts {
  name: string;
  folder: string;
  /** The first heading of the README. */
  title: string;
  /** From package files such as package.json. */
  description: string;
  keywords: string[];
  technologies: Technology[];
}

/** Enough for a heading and for the usual package file. */
const READ_BYTES = 64 * 1024;
/** Folders on a network drive can take long, and one of them must not hold up the list. */
const TIMEOUT_MS = 3000;
const MAX_FOLDERS = 12;
const SKIPPED_FOLDERS = new Set(["node_modules", "vendor", "dist", "build", "out", "target", "venv", "Pods"]);

const BY_EXTENSION: Record<string, Technology> = {
  ".py": "python",
  ".rs": "rust",
  ".go": "go",
  ".swift": "swift",
  ".java": "java",
  ".kt": "java",
  ".rb": "ruby",
  ".php": "php",
  ".c": "c",
  ".cc": "c",
  ".cpp": "c",
  ".h": "c",
  ".cs": "c",
  ".js": "javascript",
  ".mjs": "javascript",
  ".jsx": "javascript",
  ".ts": "typescript",
  ".tsx": "typescript",
  ".html": "web",
  ".css": "web",
  ".vue": "web",
  ".svelte": "web",
  ".sh": "shell",
  ".ipynb": "notebook",
  ".tex": "latex",
  ".tf": "terraform",
  ".godot": "godot",
  ".gd": "godot",
  ".doc": "documents",
  ".docx": "documents",
  ".hwp": "documents",
  ".hwpx": "documents",
  ".pdf": "documents",
  ".pptx": "documents",
  ".xlsx": "documents",
  ".jpg": "images",
  ".jpeg": "images",
  ".png": "images",
  ".heic": "images",
};

/** Files that settle the question, whatever else there is more of. */
const DECISIVE: Technology[] = ["godot", "latex", "terraform"];

async function readStart(path: string): Promise<string> {
  const file = await open(path, "r").catch(() => null);
  if (!file) return "";
  try {
    if (!(await file.stat()).isFile()) return "";
    const { bytesRead, buffer } = await file.read(Buffer.alloc(READ_BYTES), 0, READ_BYTES, 0);
    return buffer.toString("utf8", 0, bytesRead);
  } catch {
    return "";
  } finally {
    await file.close();
  }
}

/** The first heading, or else the first line of text. */
export function readmeTitle(text: string): string {
  const lines = text
    .replace(/^---\n[\s\S]*?\n---\n/, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, "")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => /[\p{L}\p{N}]/u.test(line));
  const heading = lines.find((line) => /^#{1,2}\s/.test(line)) ?? lines[0] ?? "";
  return heading.replace(/^#+\s*/, "").replace(/[*_`]/g, "").slice(0, 160);
}

/** One value of a TOML file. Enough for `description = "..."`, without a TOML parser. */
function tomlString(text: string, key: string): string {
  return new RegExp(`^${key}\\s*=\\s*"((?:[^"\\\\]|\\\\.)*)"`, "m").exec(text)?.[1] ?? "";
}

function parsePackage(text: string): { description: string; keywords: string[] } {
  try {
    const { description, keywords } = JSON.parse(text) as Record<string, unknown>;
    return {
      description: typeof description === "string" ? description : "",
      keywords: Array.isArray(keywords) ? keywords.filter((word) => typeof word === "string") : [],
    };
  } catch {
    return { description: "", keywords: [] };
  }
}

/** Counts file types in the folder and in the folders directly below it. */
async function findTechnologies(root: string, entries: Entry[]): Promise<Technology[]> {
  const folders = entries
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith(".") && !SKIPPED_FOLDERS.has(entry.name))
    .slice(0, MAX_FOLDERS);
  const below = await Promise.all(
    folders.map((folder) => readdir(join(root, folder.name), { withFileTypes: true }).catch(() => [])),
  );
  const counts = new Map<Technology, number>();
  for (const entry of [entries, ...below].flat()) {
    const technology = entry.isFile() && BY_EXTENSION[extname(entry.name).toLowerCase()];
    if (technology) counts.set(technology, (counts.get(technology) ?? 0) + 1);
  }
  const rank = (technology: Technology) =>
    DECISIVE.includes(technology) ? Number.POSITIVE_INFINITY : (counts.get(technology) ?? 0);
  return [...counts.keys()].sort((a, b) => (rank(a) === rank(b) ? a.localeCompare(b) : rank(b) - rank(a)));
}

type Entry = Awaited<ReturnType<typeof listFolder>>[number];

function listFolder(root: string) {
  return readdir(root, { withFileTypes: true });
}

export async function readFacts(project: { name: string; rootPath: string }): Promise<Facts> {
  const root = project.rootPath;
  const facts: Facts = {
    name: project.name,
    folder: basename(root),
    title: "",
    description: "",
    keywords: [],
    technologies: [],
  };
  const read = async (): Promise<Facts> => {
    const entries = await listFolder(root);
    const readme = entries.map((entry) => entry.name).find((name) => /^readme(\.(md|mdx|txt|rst))?$/i.test(name));
    const has = (name: string) => entries.some((entry) => entry.name === name);
    const text = (name: string) => (has(name) ? readStart(join(root, name)) : Promise.resolve(""));
    const [readmeText, packageText, cargo, python, technologies] = await Promise.all([
      readme ? text(readme) : "",
      text("package.json"),
      text("Cargo.toml"),
      text("pyproject.toml"),
      findTechnologies(root, entries),
    ]);
    const { description, keywords } = parsePackage(packageText);
    return {
      ...facts,
      title: readmeTitle(readmeText),
      description: (description || tomlString(cargo, "description") || tomlString(python, "description")).slice(0, 300),
      keywords: keywords.slice(0, 20),
      technologies,
    };
  };
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<Facts>((resolve) => {
    timer = setTimeout(() => resolve(facts), TIMEOUT_MS);
  });
  try {
    return await Promise.race([read(), timeout]);
  } catch {
    // The folder is gone or may not be read. The name is still known.
    return facts;
  } finally {
    clearTimeout(timer);
  }
}
