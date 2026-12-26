// What is in a GLB, one line a file: triangles, joints, clips, materials with their maps and picture sizes, the file's weight.
//   node tools/art/glb-info.mjs dist/assets/*.glb dist/assets/props/*.glb
import { readFileSync, statSync } from "node:fs";
const size = (b, mime) => {
  try {
    if (/webp/.test(mime)) {
      const k = b.toString("latin1", 12, 16);
      if (k === "VP8X") return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
      if (k === "VP8L") {
        const v = b.readUInt32LE(21);
        return [(v & 0x3fff) + 1, ((v >> 14) & 0x3fff) + 1];
      }
      return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
    }
    if (/png/.test(mime)) return [b.readUInt32BE(16), b.readUInt32BE(20)];
    for (let i = 2; i < b.length;) {
      const len = b.readUInt16BE(i + 2),
        m = b[i + 1];
      if (m >= 0xc0 && m <= 0xc3) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
      i += 2 + len;
    }
  } catch {}
  return ["?", "?"];
};
for (const f of process.argv.slice(2)) {
  const b = readFileSync(f),
    n = b.readUInt32LE(12),
    g = JSON.parse(b.toString("utf8", 20, 20 + n)),
    bin = b.subarray(20 + n + 8);
  let tris = 0,
    verts = 0;
  for (const m of g.meshes || [])
    for (const p of m.primitives) {
      const c = g.accessors[p.indices ?? p.attributes.POSITION].count;
      tris += c / 3;
      verts += g.accessors[p.attributes.POSITION].count;
    }
  const pic = (t) => {
    if (!t) return null;
    const tx = g.textures[t.index],
      src = tx.extensions?.EXT_texture_webp?.source ?? tx.extensions?.KHR_texture_basisu?.source ?? tx.source,
      im = g.images[src],
      v = g.bufferViews[im.bufferView];
    return size(bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength), im.mimeType).join("x");
  };
  const mats = (g.materials || []).map((m) => {
    const p = m.pbrMetallicRoughness || {};
    return [
      p.baseColorTexture && "color " + pic(p.baseColorTexture),
      m.normalTexture && "normal " + pic(m.normalTexture),
      p.metallicRoughnessTexture && "rough " + pic(p.metallicRoughnessTexture),
      m.occlusionTexture && "ao " + pic(m.occlusionTexture),
      m.emissiveTexture && "glow " + pic(m.emissiveTexture),
    ]
      .filter(Boolean)
      .join(", ");
  });
  console.log(
    `${f.replace(/^.*dist\/assets\//, "")}  ${Math.round(tris)} tris  ${verts} verts  ${(g.skins || []).map((s) => s.joints.length + " joints").join("+") || "-"}  ${(g.animations || []).length} clips  [${[...new Set(mats)].join(" | ")}]  ${Math.round(statSync(f).size / 1024)} KB`,
  );
}
