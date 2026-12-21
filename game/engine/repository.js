// This is an actual Git object database. The browser's filesystem happens to be IndexedDB.
// Refs are immutable: forking from a sibling or ancestor never moves another world's branch.
import * as git from "isomorphic-git";
import { Buffer } from "buffer";

function groups(files) {
  const root = new Map();
  for (const [path, body] of Object.entries(files)) {
    const parts = path.split("/");
    if (parts.some((p) => !p || p === ".." || p === "." || p.toLowerCase() === ".git"))
      throw Error("非法文件名");
    let node = root;
    for (const p of parts.slice(0, -1)) {
      if (!node.has(p)) node.set(p, new Map());
      node = node.get(p);
    }
    node.set(parts.at(-1), body);
  }
  return root;
}

function message(meta) {
  return meta.title.replace(/\s/g, " ") + "\n\nThreeRT-World: " + JSON.stringify(meta) + "\n";
}

export class UniverseRepo {
  constructor({ fs, dir, files, path, edits, title }) {
    this.ctx = { fs, dir, cache: {} };
    this.files = files;
    this.path = path;
    this.base = { title, edits, anchor: 0, parent: null };
  }
  async tree(node) {
    const entries = [];
    for (const [path, body] of node) {
      const folder = body instanceof Map;
      const oid = folder
        ? await this.tree(body)
        : await git.writeBlob({ ...this.ctx, blob: Buffer.from(body, "utf8") });
      entries.push({ path, type: folder ? "tree" : "blob", mode: folder ? "040000" : "100644", oid });
    }
    return git.writeTree({ ...this.ctx, tree: entries });
  }
  async update(oid, segments, blob) {
    const { tree } = await git.readTree({ ...this.ctx, oid });
    const item = tree.find((e) => e.path === segments[0]);
    if (!item) throw Error("没有找到世界源码 " + this.path);
    item.oid = segments.length > 1 ? await this.update(item.oid, segments.slice(1), blob) : blob;
    return git.writeTree({ ...this.ctx, tree });
  }
  async commit(tree, parent, meta, stamp) {
    const identity = { name: "ThreeRT", email: "world@localhost", timestamp: stamp, timezoneOffset: 0 };
    return git.writeCommit({
      ...this.ctx,
      commit: {
        tree,
        parent: parent ? [parent] : [],
        message: message(meta),
        author: identity,
        committer: identity,
      },
    });
  }
  async init() {
    await git.init({ ...this.ctx, defaultBranch: "main" });
    if (!(await git.listBranches(this.ctx)).includes("main")) {
      const tree = await this.tree(groups(this.files));
      const value = await this.commit(tree, null, this.base, 0);
      await git.writeRef({ ...this.ctx, ref: "refs/heads/main", value, force: false });
      await this.ctx.fs.promises.flush?.();
    }
    return this.list();
  }
  async get(ref) {
    const oid = await git.resolveRef({ ...this.ctx, ref: "refs/heads/" + ref });
    const { commit } = await git.readCommit({ ...this.ctx, oid });
    const meta = JSON.parse(commit.message.split("\nThreeRT-World: ")[1]);
    return {
      ...meta,
      ref,
      oid,
      tree: commit.tree,
      time: commit.author.timestamp,
      parentOid: commit.parent[0],
    };
  }
  async list() {
    const all = await Promise.all((await git.listBranches(this.ctx)).map((ref) => this.get(ref)));
    return all.sort((a, b) => b.time - a.time || a.ref.localeCompare(b.ref));
  }
  async fork({ parent, title, result, anchor }) {
    const base = await this.get(parent);
    const blob = await git.writeBlob({ ...this.ctx, blob: Buffer.from(result.source, "utf8") });
    const tree = await this.update(base.tree, this.path.split("/"), blob);
    if (base.tree === tree) throw Error("改写与当前世界相同");
    const meta = {
      title: title.trim().slice(0, 80) || "未命名世界",
      parent,
      edits: result.edits,
      anchor,
    };
    const value = await this.commit(tree, base.oid, meta, Math.floor(Date.now() / 1000));
    const ref = "world/" + value.slice(0, 12);
    await git.writeRef({ ...this.ctx, ref: "refs/heads/" + ref, value, force: false });
    await this.ctx.fs.promises.flush?.();
    return this.get(ref);
  }
  // Complete v2 bundle with no prerequisites. git clone, git fsck and git switch all work offline.
  async bundle(head) {
    const refs = await this.list();
    const active = refs.find((r) => r.ref === head);
    if (!active) throw Error("世界已不存在");
    const found = new Set();
    const walk = async (oid, type) => {
      if (found.has(oid)) return;
      found.add(oid);
      if (type === "commit") {
        const { commit } = await git.readCommit({ ...this.ctx, oid });
        for (const p of commit.parent) await walk(p, "commit");
        await walk(commit.tree, "tree");
      } else if (type === "tree") {
        const { tree } = await git.readTree({ ...this.ctx, oid });
        for (const entry of tree) await walk(entry.oid, entry.type);
      }
    };
    let header = "# v2 git bundle\n";
    for (const { oid, ref } of refs) {
      await walk(oid, "commit");
      header += oid + " refs/heads/" + ref + "\n";
    }
    header += active.oid + " HEAD\n\n";
    const { packfile } = await git.packObjects({ ...this.ctx, oids: [...found], write: false });
    return Buffer.concat([Buffer.from(header, "utf8"), Buffer.from(packfile)]);
  }
}
