// The tracks of a model's clips that say nothing (24 December 2026, the ordinary frame): the models' clips come out of Blender with a position, a rotation and a
// scale track for every bone, 72 for a skeleton of 24, and the mixer evaluates, blends and writes every one of them for every guest in every frame. The scale of
// every bone is 1 in every clip, and the position of every bone but the hips is its rest position to a ten-thousandth of a centimetre (a skeleton's bones do not
// slide), so those 47 tracks write into the bones the very numbers they have: a third and then some of the mixer's work, for nothing. A track that does move
// anything (the hips' travel, a bucket's mount that the carrying clips carry, a rotation) is kept, and a track is dropped only when it is at rest in EVERY clip of the
// file, so nothing is left to blend with. The bones keep the rest pose the file gave them, which is where the mixer was putting them.
//
// `scene`: the model (the nodes the clips name); `clips`: its AnimationClips (changed in place). Returns how many tracks it took out.
export const REST_EPS = 1e-3; // (the file's own units, centimetres: ten micrometres)
export function pruneRestTracks(scene, clips, eps = REST_EPS) {
  const nodes = new Map();
  scene.traverse((o) => o.name && !nodes.has(o.name) && nodes.set(o.name, o));
  const rest = new Map(); // track name -> still at rest in every clip seen so far
  for (const clip of clips)
    for (const t of clip.tracks) {
      const dot = t.name.lastIndexOf("."),
        prop = t.name.slice(dot + 1);
      if (prop !== "position" && prop !== "scale") continue;
      const node = nodes.get(t.name.slice(0, dot));
      let ok = !!node && rest.get(t.name) !== false;
      if (ok) {
        const at = prop === "position" ? node.position : node.scale,
          v = t.values;
        for (let i = 0; i < v.length; i += 3)
          if (
            Math.abs(v[i] - at.x) > eps ||
            Math.abs(v[i + 1] - at.y) > eps ||
            Math.abs(v[i + 2] - at.z) > eps
          ) {
            ok = false;
            break;
          }
      }
      rest.set(t.name, ok);
    }
  let dropped = 0;
  for (const clip of clips) {
    const kept = clip.tracks.filter((t) => rest.get(t.name) !== true);
    dropped += clip.tracks.length - kept.length;
    clip.tracks = kept;
  }
  return dropped;
}
