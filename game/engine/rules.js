// Pure WebAssembly ABI. One instance per replay so no story state can leak across branches.
export async function loadRules(base64) {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const module = await WebAssembly.compile(bytes);
  const decode = new TextDecoder(),
    encode = new TextEncoder();
  return (edits) => {
    const input = encode.encode(JSON.stringify(edits));
    if (input.length > 65536) throw Error("改写超过 64 KiB");
    const w = new WebAssembly.Instance(module).exports;
    for (const b of input) w.push(b);
    const ptr = w.run();
    const result = JSON.parse(decode.decode(new Uint8Array(w.memory.buffer, ptr, w.length())));
    if (result.error) throw Error(result.error);
    return result;
  };
}

export function mergeEdits(current, patch) {
  const edits = new Map(current.map(({ at, code }) => [at, code]));
  for (const { at, code } of patch) {
    if (code === undefined) edits.delete(at);
    else edits.set(at, code);
  }
  return [...edits].map(([at, code]) => ({ at, code }));
}

export function changesBetween(parent, child) {
  const prev = new Map(parent.map(({ at, code }) => [at, code]));
  const next = new Map(child.map(({ at, code }) => [at, code]));
  return [...new Set([...prev.keys(), ...next.keys()])]
    .filter((at) => prev.get(at) !== next.get(at))
    .map((at) => ({ at, before: prev.get(at), after: next.get(at) }));
}
