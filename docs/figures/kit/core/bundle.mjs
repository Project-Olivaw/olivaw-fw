// Olivaw makerkit file. Do not edit it in a project: change it in olivaw-makerkit and run `kit apply`.
/**
 * A small bundler for the live pages. A standalone page opened from disk (file://) cannot import
 * modules, so the figure module, its parts, the kit core and the vendored anatomy kit are joined
 * into one classic script: each module becomes a function scope in dependency order, its imports
 * become reads from the modules before it, its exports the object it returns.
 *
 * It understands the forms this kit uses: `import * as N`, `import { a, b as c }`, `import D`,
 * `export function|const|let|class`, `export default`, `export { a, b as c }`. Bare and `node:`
 * imports are refused: a module that runs in the page must not need Node.
 */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

const IMPORT = /^import\s+([\s\S]*?)\s+from\s+["']([^"']+)["'];?[ \t]*$/gm;
const BARE_IMPORT = /^import\s+["']([^"']+)["'];?[ \t]*$/gm;

function bindingsOf(clause, ref) {
  const out = [];
  let rest = clause.trim();
  const ns = /^\*\s+as\s+(\w+)$/.exec(rest);
  if (ns) return [`const ${ns[1]} = ${ref};`];
  const named = /\{([\s\S]*)\}/.exec(rest);
  if (named) {
    const list = named[1].split(",").map((s) => s.trim()).filter(Boolean).map((s) => s.replace(/^(\w+)\s+as\s+(\w+)$/, "$1: $2"));
    out.push(`const { ${list.join(", ")} } = ${ref};`);
    rest = rest.replace(named[0], "").replace(/,\s*$/, "").trim().replace(/,$/, "").trim();
  }
  const def = /^(\w+)/.exec(rest);
  if (def) out.push(`const ${def[1]} = ${ref}.default;`);
  return out;
}

function transform(source, file, idOf) {
  const names = [];
  let code = source.replace(BARE_IMPORT, (_, spec) => {
    idOf(spec, file);
    return "";
  });
  code = code.replace(IMPORT, (_, clause, spec) => bindingsOf(clause, `__M[${JSON.stringify(idOf(spec, file))}]`).join("\n"));
  code = code.replace(/^export\s+(async\s+function\*?|function\*?|const|let|var|class)\s+([A-Za-z_$][\w$]*)/gm, (_, kind, name) => {
    names.push([name, name]);
    return `${kind} ${name}`;
  });
  code = code.replace(/^export\s+default\s+/m, () => {
    names.push(["default", "__default"]);
    return "const __default = ";
  });
  code = code.replace(/^export\s*\{([^}]*)\};?/gm, (_, list) => {
    for (const entry of list.split(",").map((s) => s.trim()).filter(Boolean)) {
      const m = /^(\w+)(?:\s+as\s+(\w+))?$/.exec(entry);
      names.push([m[2] ?? m[1], m[1]]);
    }
    return "";
  });
  if (/^\s*export\s/m.test(code)) throw new Error(`bundle: an export form this bundler does not know, in ${file}`);
  const ret = names.map(([as, local]) => `${JSON.stringify(as)}: ${local}`).join(", ");
  return `${code}\nreturn { ${ret} };`;
}

/** One classic script defining `__M[id]` for every module reachable from `entries` (absolute paths). */
export function bundle(entries) {
  const order = [];
  const ids = new Map();
  const visiting = new Set();
  const visit = (file) => {
    if (ids.has(file)) return ids.get(file);
    if (visiting.has(file)) throw new Error(`bundle: circular import through ${file}`);
    visiting.add(file);
    const source = readFileSync(file, "utf8");
    const idOf = (spec, from) => {
      if (!spec.startsWith(".") && !spec.startsWith("/")) throw new Error(`bundle: ${from} imports "${spec}", which a page cannot load`);
      return visit(resolve(dirname(from), spec));
    };
    const body = transform(source, file, idOf);
    const id = `m${order.length}`;
    ids.set(file, id);
    order.push([id, file, body]);
    visiting.delete(file);
    return id;
  };
  const roots = entries.map((file) => visit(resolve(file)));
  const script = order.map(([id, file, body]) => `// ${file.split("/").slice(-3).join("/")}\n__M[${JSON.stringify(id)}] = (() => {\n${body}\n})();`).join("\n");
  return { script: `const __M = {};\n${script}`, roots };
}
