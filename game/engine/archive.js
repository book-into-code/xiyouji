import LightningFS from "@isomorphic-git/lightning-fs";
import { UniverseRepo } from "./repository.js";

export const WEB_SAVE_NOTE =
  "浏览器按域名区分存档。新站无法读取旧站的分支。如果旧页面还开着，请在旧页点「世界 → 下载 Git bundle」备份。";

export function archive(data, onChange) {
  let database, ready;
  const ensure = () => {
    if (!ready)
      ready = (async () => {
        const name = "threert-git-" + data.manifest.id + "-" + data.revision;
        const fs = new LightningFS(name);
        database = new UniverseRepo({
          fs,
          dir: "/worlds",
          files: data.files,
          path: data.path,
          edits: data.edits,
          title: data.edits.length ? "当前书稿" : "原著",
        });
        const list = await database.init();
        onChange(list);
        return database;
      })().catch((error) => {
        ready = null;
        throw error;
      });
    return ready;
  };
  return {
    async list() {
      const repo = await ensure();
      const list = await repo.list();
      onChange(list);
      return list;
    },
    async fork(branch) {
      const repo = await ensure();
      const entry = await repo.fork(branch);
      onChange(await repo.list());
      return entry;
    },
    async bundle(head) {
      return (await ensure()).bundle(head);
    },
  };
}
