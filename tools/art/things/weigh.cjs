// What the things cost in a pool's wide view: every mesh of theirs, a draw call each and another if it casts a shadow, its
// triangles the same (counted from the scene itself: two runs of the camera differ by more than the things do).
//   NODE_PATH=$(npm root -g) node tools/art/things/weigh.cjs club,resort,kids
const { execFileSync } = require("child_process");
const path = require("path");
const [pools = "club,resort,kids"] = process.argv.slice(2);
const LIST = `const roots=[];w.scene.traverse(o=>{if(/^(thing:|FinStation|LooseProps|lane-ropes)/.test(o.name||"")||o.userData.thing)roots.push(o)});
for(const k of ["skimmerRack","fishNetRack","flashlightRack","medkitRack"])if(w[k])roots.push(w[k]);
roots.push(...(w.ringModels||[]));
const seen=new Set();let draws=0,tris=0;
for(const r of roots)r.traverse(o=>{if(!(o.isMesh||o.isLine)||seen.has(o))return;seen.add(o);for(let v=o;v;v=v.parent)if(!v.visible)return;
if(o.material.visible===false)return;const g=o.geometry;let t=(g.index?g.index.count:g.attributes.position.count)/3*(o.count??1);
if(o.isBatchedMesh){t=0;for(const i of o._instanceInfo)if(i.active!==false&&i.visible){const x=o._geometryInfo[i.geometryIndex];t+=(x.indexCount>0?x.indexCount:x.vertexCount)/3}}
const n=o.castShadow?2:1;draws+=n;tris+=t*n});
console.log("SHADER THINGS "+draws+" "+Math.round(tris/1000))`;
for (const pool of pools.split(",")) {
  const out = execFileSync(
    "node",
    [
      path.resolve(__dirname, "../shoot.cjs"),
      "--pools",
      pool,
      "--views",
      "wide",
      "--size",
      "1280x720",
      "--out",
      path.join(require("os").tmpdir(), "weigh"),
      "--js",
      LIST,
    ],
    { encoding: "utf8" },
  );
  const [, draws, tris] = out.match(/THINGS (\d+) (\d+)/),
    [, all, allTris] = out.match(/(\d+) calls, (\d+)k/);
  console.log(
    `${pool}: things ${draws} draws ${tris}k triangles (shadows included); the whole picture ${all} draws ${allTris}k`,
  );
}
