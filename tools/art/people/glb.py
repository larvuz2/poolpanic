# Plain reading and writing of a character's GLB for the people pass (no Blender): accessors as numpy arrays, pictures as PIL images. Writing keeps
# every node, skin, clip and every other primitive (a coach's face) as they are; only the body's primitive and its material and pictures are new.
import io, json, struct
import numpy as np

TYPES = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
CODES = {v: k for k, v in TYPES.items()}
SIZES = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}


class GLB:
    def __init__(self, data):
        if isinstance(data, str):
            data = open(data, "rb").read()
        n = struct.unpack("<I", data[12:16])[0]
        self.json = json.loads(data[20 : 20 + n])
        rest = data[20 + n :]
        self.bin = bytes(rest[8 : 8 + struct.unpack("<I", rest[:4])[0]])

    def view(self, i):
        v = self.json["bufferViews"][i]
        o = v.get("byteOffset", 0)
        return self.bin[o : o + v["byteLength"]]

    def array(self, i):
        a = self.json["accessors"][i]
        v = self.json["bufferViews"][a["bufferView"]]
        t, c = TYPES[a["componentType"]], SIZES[a["type"]]
        item = np.dtype(t).itemsize * c
        stride = v.get("byteStride") or item
        start = v.get("byteOffset", 0) + a.get("byteOffset", 0)
        raw = np.frombuffer(self.bin[start : start + stride * (a["count"] - 1) + item], np.uint8)
        rows = np.lib.stride_tricks.as_strided(raw, (a["count"], item), (stride, 1))
        out = np.frombuffer(rows.tobytes(), t).reshape(a["count"], c).copy()
        if a.get("normalized"):
            out = out.astype(np.float32) / np.iinfo(t).max
        return out

    def image(self, i):
        from PIL import Image

        return Image.open(io.BytesIO(self.view(self.json["images"][i]["bufferView"]))).convert("RGB")

    def joints(self):
        """Names and bind positions (in the mesh's own space) of the skin's joints, in the order JOINTS_0 counts."""
        skin = self.json["skins"][0]
        ibm = self.array(skin["inverseBindMatrices"]).reshape(-1, 4, 4).transpose(0, 2, 1)
        return [self.json["nodes"][i]["name"] for i in skin["joints"]], np.array([np.linalg.inv(m)[:3, 3] for m in ibm])

    def body(self):
        """The body: the first primitive of the skinned mesh. The others (a coach's face) are left alone."""
        return self.json["meshes"][0]["primitives"][0]

    def face_colour(self):
        """A coach's face parts' vertex colours (linear), or None."""
        prims = self.json["meshes"][0]["primitives"]
        return self.array(prims[1]["attributes"]["COLOR_0"]).astype(np.float32) if len(prims) > 1 else None

    def write(self, path, mesh, images, face_colour=None):
        """mesh: {POSITION, NORMAL, TEXCOORD_0, JOINTS_0, WEIGHTS_0, indices}; images: {color, normal, orm} as webp bytes."""
        j = json.loads(json.dumps(self.json))
        prim = j["meshes"][0]["primitives"][0]
        views, chunks, size = [], [], 0

        def add_view(data, target=None, stride=None):
            nonlocal size
            v = {"buffer": 0, "byteOffset": size, "byteLength": len(data)}
            if target:
                v["target"] = target
            if stride:
                v["byteStride"] = stride
            views.append(v)
            data = data + b"\0" * (-len(data) % 4)
            chunks.append(data)
            size += len(data)
            return len(views) - 1

        def add_accessor(arr, type_, target=34962, bounds=False):
            a = {"bufferView": add_view(arr.tobytes(), target), "componentType": CODES[arr.dtype.type], "count": len(arr), "type": type_}
            if bounds:
                a["min"], a["max"] = arr.min(0).tolist(), arr.max(0).tolist()
            j["accessors"].append(a)
            return len(j["accessors"]) - 1

        old_accessors = j["accessors"]
        j["accessors"] = list(old_accessors)
        prim["attributes"] = {
            "POSITION": add_accessor(mesh["POSITION"].astype(np.float32), "VEC3", bounds=True),
            "NORMAL": add_accessor(mesh["NORMAL"].astype(np.float32), "VEC3"),
            "TEXCOORD_0": add_accessor(mesh["TEXCOORD_0"].astype(np.float32), "VEC2"),
            "JOINTS_0": add_accessor(mesh["JOINTS_0"].astype(np.uint8), "VEC4"),
            "WEIGHTS_0": add_accessor(mesh["WEIGHTS_0"].astype(np.float32), "VEC4"),
        }
        idx = mesh["indices"].reshape(-1, 1)
        prim["indices"] = add_accessor(idx.astype(np.uint16 if len(mesh["POSITION"]) < 65535 else np.uint32), "SCALAR", 34963)
        if face_colour is not None:
            face = j["meshes"][0]["primitives"][1]["attributes"]
            face["COLOR_0"] = add_accessor(face_colour.astype(np.float32), "VEC4" if face_colour.shape[1] == 4 else "VEC3")
        # keep only the accessors still used, and copy their views
        used = []

        def keep(i):
            if i not in used:
                used.append(i)
            return used.index(i)

        for m in j["meshes"]:
            for p in m["primitives"]:
                p["attributes"] = {k: keep(v) for k, v in p["attributes"].items()}
                p["indices"] = keep(p["indices"])
        for s in j["skins"]:
            s["inverseBindMatrices"] = keep(s["inverseBindMatrices"])
        for an in j.get("animations", []):
            for s in an["samplers"]:
                s["input"], s["output"] = keep(s["input"]), keep(s["output"])
        accessors = [dict(j["accessors"][i]) for i in used]
        moved = {}
        for k, i in enumerate(used):
            if i >= len(old_accessors):
                continue  # (new: its view is in already)
            a = accessors[k]
            v = a["bufferView"]
            if v not in moved:
                ov = self.json["bufferViews"][v]
                moved[v] = add_view(self.view(v), ov.get("target"), ov.get("byteStride"))
            a["bufferView"] = moved[v]
        j["accessors"] = accessors
        if list(images) == ["color"]:
            # (a model with one picture, the dog's: its material stays as it was, only the picture is new)
            j["images"] = [{"mimeType": "image/webp", "bufferView": add_view(images["color"]), "name": "color"}]
            j["samplers"] = [{"magFilter": 9729, "minFilter": 9987, "wrapS": 33071, "wrapT": 33071}]
            j["textures"] = [{"sampler": 0, "extensions": {"EXT_texture_webp": {"source": 0}}}]
            for key in ("extensionsUsed", "extensionsRequired"):
                j[key] = sorted(set(j.get(key, []) + ["EXT_texture_webp"]))
            self.pack(path, j, views, chunks, size)
            return
        # pictures: the body's material only
        j["images"] = [{"mimeType": "image/webp", "bufferView": add_view(images[k]), "name": k} for k in ("color", "normal", "orm")]
        # (another material's own pictures, the fish kid's bucket, stay as they were)
        others = []
        for i, mat_ in enumerate(j["materials"]):
            if i == prim["material"]:
                continue
            for holder in (mat_.get("pbrMetallicRoughness", {}), mat_):
                for key, ref in holder.items():
                    if key.endswith("Texture") and isinstance(ref, dict):
                        t = self.json["textures"][ref["index"]]
                        source = t.get("source", t.get("extensions", {}).get("EXT_texture_webp", {}).get("source"))
                        image = self.json["images"][source]
                        j["images"].append({"mimeType": image["mimeType"], "bufferView": add_view(self.view(image["bufferView"]))})
                        others.append(len(j["images"]) - 1)
                        ref["index"] = 3 + len(others) - 1
        j["samplers"] = [{"magFilter": 9729, "minFilter": 9987, "wrapS": 33071, "wrapT": 33071}]
        j["textures"] = [{"sampler": 0, "extensions": {"EXT_texture_webp": {"source": i}}} for i in range(3)]
        for i in others:
            webp = j["images"][i]["mimeType"] == "image/webp"
            j["textures"].append({"sampler": 0, **({"extensions": {"EXT_texture_webp": {"source": i}}} if webp else {"source": i})})
        mat = j["materials"][prim["material"]]
        keep_keys = {"name"}
        for key in list(mat):
            if key not in keep_keys:
                del mat[key]
        mat.update(
            doubleSided=True,
            pbrMetallicRoughness={"baseColorTexture": {"index": 0}, "metallicRoughnessTexture": {"index": 2}, "metallicFactor": 0, "roughnessFactor": 1},
            normalTexture={"index": 1},
            occlusionTexture={"index": 2, "strength": 0.85},
            extras={"skin": 1},  # (scene/skin.mjs: the blue channel of the third picture says what each part is made of)
        )
        for key in ("extensionsUsed", "extensionsRequired"):
            kept = [e for e in j.get(key, []) if not e.startswith("KHR_materials") and not e.startswith("KHR_texture")]
            j[key] = sorted(set(kept + ["EXT_texture_webp"]))
        self.pack(path, j, views, chunks, size)

    def pack(self, path, j, views, chunks, size):
        j["bufferViews"] = views
        j["buffers"] = [{"byteLength": size}]
        text = json.dumps(j, separators=(",", ":")).encode()
        text += b" " * (-len(text) % 4)
        data = b"".join(chunks)
        with open(path, "wb") as f:
            f.write(struct.pack("<III", 0x46546C67, 2, 28 + len(text) + len(data)))
            f.write(struct.pack("<II", len(text), 0x4E4F534A) + text)
            f.write(struct.pack("<II", len(data), 0x004E4942) + data)
