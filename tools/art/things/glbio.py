"""Read and write GLBs for the things' scripts (tools/art/things/): accessors as numpy arrays, images added as WebP."""
import io
import json
import struct

import numpy as np
from PIL import Image

TYPES = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
WIDTH = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}


def read(path):
    data = open(path, "rb").read()
    offset, doc, binary = 12, None, b""
    while offset < len(data):
        n, kind = struct.unpack_from("<I4s", data, offset)
        chunk = data[offset + 8 : offset + 8 + n]
        if kind == b"JSON":
            doc = json.loads(chunk)
        else:
            binary = chunk
        offset += 8 + n
    return doc, binary


def array(doc, binary, i):
    """Accessor i as an (n, k) array, normalised integers already turned to floats."""
    a = doc["accessors"][i]
    v = doc["bufferViews"][a["bufferView"]]
    t, k = TYPES[a["componentType"]], WIDTH[a["type"]]
    item = np.dtype(t).itemsize * k
    stride = v.get("byteStride", item)
    start = v.get("byteOffset", 0) + a.get("byteOffset", 0)
    raw = np.frombuffer(binary, np.uint8, stride * (a["count"] - 1) + item, start)
    rows = np.lib.stride_tricks.sliding_window_view(raw, item)[::stride]
    out = np.frombuffer(rows.tobytes(), t).reshape(a["count"], k)
    if a.get("normalized"):
        top = {5120: 127.0, 5121: 255.0, 5122: 32767.0, 5123: 65535.0}[a["componentType"]]
        out = np.maximum(out.astype(np.float32) / top, -1.0)
    return out


def write(path, doc, binary):
    text = json.dumps(doc, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    binary += b"\0" * (-len(binary) % 4)
    with open(path, "wb") as f:
        f.write(struct.pack("<4sII", b"glTF", 2, 28 + len(text) + len(binary)))
        f.write(struct.pack("<I4s", len(text), b"JSON") + text)
        f.write(struct.pack("<I4s", len(binary), b"BIN\0") + binary)


def rebuild(doc, binary, views):
    """A new binary chunk from `views` (bytes per bufferView, in the document's order)."""
    out = bytearray()
    for view, blob in zip(doc["bufferViews"], views):
        out += b"\0" * (-len(out) % 4)
        view["byteOffset"], view["byteLength"], view["buffer"] = len(out), len(blob), 0
        out += blob
    doc["buffers"] = [{"byteLength": len(out)}]
    return bytes(out)


def views_of(doc, binary):
    return [binary[v.get("byteOffset", 0) :][: v["byteLength"]] for v in doc["bufferViews"]]


def webp(image, quality):
    out = io.BytesIO()
    image.save(out, "WEBP", quality=quality, method=6)
    return out.getvalue()


def open_image(blob):
    return Image.open(io.BytesIO(blob))


def soften(doc, views, crease=62.0):
    """Meshy's cut meshes are shaded facet by facet: the normals are made again, smooth wherever two faces meet at less than
    `crease` degrees. Writes into the normal accessors' own bytes (their type and stride kept)."""
    binary = b"".join(views)
    offsets = np.cumsum([0] + [len(v) for v in views])
    plain = dict(doc, bufferViews=[dict(v, byteOffset=int(offsets[i])) for i, v in enumerate(doc["bufferViews"])])
    for mesh in doc["meshes"]:
        for p in mesh["primitives"]:
            if "NORMAL" not in p["attributes"] or "indices" not in p:
                continue
            at = array(plain, binary, p["attributes"]["POSITION"]).astype(np.float64)
            tri = array(plain, binary, p["indices"]).astype(np.int64).reshape(-1, 3)
            face = np.cross(at[tri[:, 1]] - at[tri[:, 0]], at[tri[:, 2]] - at[tri[:, 0]])  # (length: twice the area)
            own = np.zeros_like(at)
            for k in range(3):
                np.add.at(own, tri[:, k], face)
            unit = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-20)
            own = unit(own)
            _, place = np.unique(at, axis=0, return_inverse=True)
            groups = {}
            for i, g in enumerate(place.ravel()):
                groups.setdefault(g, []).append(i)
            sums = np.zeros_like(at)
            for k in range(3):
                np.add.at(sums, tri[:, k], face)
            out = own.copy()
            for members in groups.values():
                if len(members) < 2:
                    continue
                near = own[members] @ own[members].T >= np.cos(np.radians(crease))
                out[members] = unit(near.astype(np.float64) @ sums[members])
            acc = doc["accessors"][p["attributes"]["NORMAL"]]
            view = doc["bufferViews"][acc["bufferView"]]
            t = TYPES[acc["componentType"]]
            stride = view.get("byteStride", np.dtype(t).itemsize * 3)
            blob = bytearray(views[acc["bufferView"]])
            top = {5120: 127, 5122: 32767}.get(acc["componentType"])
            values = np.round(out * top).astype(t) if top else out.astype(t)
            start = acc.get("byteOffset", 0)
            for i, row in enumerate(values):
                o = start + i * stride
                blob[o : o + row.nbytes] = row.tobytes()
            views[acc["bufferView"]] = bytes(blob)
