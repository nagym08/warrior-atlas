"""
verify_great_helm.py — re-imports great_helm.glb into an EMPTY Blender scene (proving the baked
textures, orientation and normals survived glTF export), runs automated checks, renders the
5 verification views and writes metadata.json.

Run (from repo root):
    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
        --python assets/great-helm/verify_great_helm.py

Env:
    HELM_VERIFY_SAMPLES   Cycles samples (default 128)
    HELM_VERIFY_RES       square resolution (default 1400)
    HELM_DEBUG_DIR        if set, also renders extra close-ups there (slits, breaths, crown, interior)
"""

import bpy
import os
import json
import math
import struct
import time
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
GLB = os.path.join(HERE, "great_helm.glb")
RENDERS = os.path.join(HERE, "renders")
SAMPLES = int(os.environ.get("HELM_VERIFY_SAMPLES", "128"))
RES = int(os.environ.get("HELM_VERIFY_RES", "1400"))
DEBUG_DIR = os.environ.get("HELM_DEBUG_DIR")
T0 = time.time()


def log(*a):
    print("[verify %6.1fs]" % (time.time() - T0), *a, flush=True)


# ------------------------------------------------------------------------------------------
# 1. Inspect the raw glTF container
# ------------------------------------------------------------------------------------------
def read_glb(path):
    with open(path, "rb") as f:
        data = f.read()
    magic, version, length = struct.unpack_from("<4sII", data, 0)
    assert magic == b"glTF" and version == 2 and length == len(data), "not a valid glTF 2.0 GLB"
    off, chunks = 12, {}
    while off < len(data):
        clen, ctype = struct.unpack_from("<I4s", data, off)
        chunks[ctype] = data[off + 8: off + 8 + clen]
        off += 8 + clen
    return json.loads(chunks[b"JSON"].decode("utf8")), chunks.get(b"BIN\x00", b""), len(data)


gltf, binchunk, glb_size = read_glb(GLB)
BUILD = {}
_bi = os.path.join(HERE, ".cache", "build_info.json")
if os.path.exists(_bi):
    BUILD = json.load(open(_bi))
checks = []


def check(name, ok, detail=""):
    checks.append({"check": name, "pass": bool(ok), "detail": detail})
    log(("PASS " if ok else "FAIL ") + name, detail)


nodes = gltf["nodes"]
scene_roots = gltf["scenes"][gltf.get("scene", 0)]["nodes"]
node_names = [n.get("name") for n in nodes]
check("single root node named eq_great_helm",
      len(scene_roots) == 1 and nodes[scene_roots[0]].get("name") == "eq_great_helm", str(node_names))
root = nodes[scene_roots[0]]
check("clean transform (no T/R/S on node)",
      not any(k in root for k in ("translation", "rotation", "scale", "matrix")), str({k: root[k] for k in root if k != "name"}))

mesh = gltf["meshes"][root["mesh"]]
tri_count, bmin, bmax, vert_count = 0, np.full(3, 1e9), np.full(3, -1e9), 0
prim_info = []
for p in mesh["primitives"]:
    acc = gltf["accessors"][p["attributes"]["POSITION"]]
    bmin = np.minimum(bmin, acc["min"]); bmax = np.maximum(bmax, acc["max"])
    vert_count += acc["count"]
    tris = gltf["accessors"][p["indices"]]["count"] // 3
    tri_count += tris
    prim_info.append({"material": gltf["materials"][p["material"]]["name"], "triangles": tris,
                      "attributes": sorted(p["attributes"].keys())})
size = bmax - bmin
center = (bmax + bmin) / 2
check("triangle budget 8k-25k", 8000 <= tri_count <= 25000, str(tri_count))
check("height 0.29-0.32 m (Y)", 0.29 <= size[1] <= 0.32, "%.4f" % size[1])
check("width 0.21-0.23 m (X)", 0.21 <= size[0] <= 0.23, "%.4f" % size[0])
check("depth 0.24-0.26 m (Z)", 0.24 <= size[2] <= 0.26, "%.4f" % size[2])
check("GLB under 5 MB", glb_size < 5 * 1024 * 1024, "%d bytes" % glb_size)
for pi in prim_info:
    need = {"POSITION", "NORMAL", "TEXCOORD_0", "TANGENT"}
    check("primitive %s has %s" % (pi["material"], "/".join(sorted(need))), need <= set(pi["attributes"]), str(pi["attributes"]))

mat_info = []
for m in gltf["materials"]:
    pbr = m.get("pbrMetallicRoughness", {})
    info = {"name": m["name"],
            "baseColorTexture": "baseColorTexture" in pbr,
            "metallicRoughnessTexture": "metallicRoughnessTexture" in pbr,
            "normalTexture": "normalTexture" in m,
            "occlusionTexture": "occlusionTexture" in m}
    mat_info.append(info)
    check("material %s fully textured (base/MR/normal/AO)" % m["name"],
          all(info[k] for k in ("baseColorTexture", "metallicRoughnessTexture", "normalTexture", "occlusionTexture")), str(info))


# ------------------------------------------------------------------------------------------
# 2. Re-import into an empty scene
# ------------------------------------------------------------------------------------------
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=GLB)
objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
check("re-import yields exactly one mesh object eq_great_helm",
      len(objs) == 1 and objs[0].name == "eq_great_helm", str([o.name for o in objs]))
helm = objs[0]
me = helm.data

images = []
for img in bpy.data.images:
    if img.size[0] == 0:
        continue
    images.append({"name": img.name, "width": img.size[0], "height": img.size[1],
                   "colorspace": img.colorspace_settings.name})
tex_meta = []
for i, im in enumerate(gltf.get("images", [])):
    bv = gltf["bufferViews"][im["bufferView"]]
    tex_meta.append({"name": im.get("name"), "mimeType": im.get("mimeType"), "bytes": bv["byteLength"]})
for t in tex_meta:
    match = next((x for x in images if x["name"].split(".")[0] == (t["name"] or "").split(".")[0]), None)
    if match:
        t.update(width=match["width"], height=match["height"])
check("textures decoded after import", len(images) >= 3 and all(x["width"] >= 512 for x in images),
      str([(x["name"], x["width"], x["height"]) for x in images]))

# geometry checks on the re-imported mesh (Blender space: Z up, front should be -Y)
co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3)
mw = np.array(helm.matrix_world)
co = co @ mw[:3, :3].T + mw[:3, 3]
lowest = co[np.argmin(co[:, 2])]
check("orientation: chin dip (lowest point) is at the front (glTF +Z)", lowest[1] < -0.05,
      "lowest vertex blender=(%.3f, %.3f, %.3f)" % tuple(lowest))
# the eye slits must be visible from the front: cast rays from the front through slit height
dg = bpy.context.evaluated_depsgraph_get()
slit_y = 0.192 - BUILD.get("com_offset_blender_m", [0, 0, 0.176])[2]  # build-space slit centre minus COM
hits = 0
for x in np.linspace(0.03, 0.07, 5):
    for sgn in (-1, 1):
        res = bpy.context.scene.ray_cast(dg, Vector((sgn * x, -1.0, slit_y)), Vector((0, 1, 0)))
        if res[0]:
            # a ray through an open slit first hits the BACK interior wall (y > 0)
            hits += res[1].y > 0.0
check("eye slits are open through-holes facing front", hits >= 8, "%d/10 rays passed through the front plate" % hits)

# normals: every corner normal should agree with its face normal (no inverted faces)
me.calc_loop_triangles() if hasattr(me, "calc_loop_triangles") else None
fn = np.empty(len(me.polygons) * 3); me.polygons.foreach_get("normal", fn); fn = fn.reshape(-1, 3)
cn = np.array([tuple(v.vector) for v in me.corner_normals])
loop_poly = np.empty(len(me.loops), dtype=np.int64)
for p in me.polygons:
    loop_poly[p.loop_start:p.loop_start + p.loop_total] = p.index
dots = np.einsum("ij,ij->i", cn, fn[loop_poly])
check("no inverted faces (corner normals agree with winding)", (dots > 0.0).mean() > 0.999,
      "min dot %.3f, %.4f%% corners flipped" % (dots.min(), 100 * (dots <= 0).mean()))

# outward check: exterior plate faces point away from centre axis
mats = [m.name for m in me.materials]
mi = np.empty(len(me.polygons), dtype=np.int64); me.polygons.foreach_get("material_index", mi)
pc = np.empty(len(me.polygons) * 3); me.polygons.foreach_get("center", pc); pc = pc.reshape(-1, 3)
radial = pc[:, :2] / (np.linalg.norm(pc[:, :2], axis=1, keepdims=True) + 1e-9)
side = (np.abs(pc[:, 2]) < 0.08)
steel = np.array([mats[i].startswith("mat_forged_steel") for i in mi])
interior = np.array([mats[i].startswith("mat_interior") for i in mi])
pa = np.empty(len(me.polygons)); me.polygons.foreach_get("area", pa)
rdot = np.einsum("ij,ij->i", fn[:, :2], radial)
plates = side & (pa > 1e-5) & (np.abs(rdot) > 0.5)   # broad plate faces only (not rims / hole walls)
out_ok = (rdot[steel & plates] > 0).mean()
in_ok = (rdot[interior & plates] < 0).mean()
check("exterior faces point outward / interior faces point inward",
      out_ok > 0.99 and in_ok > 0.99, "outward %.3f, inward %.3f" % (out_ok, in_ok))

# ------------------------------------------------------------------------------------------
# 3. Studio lighting + renders
# ------------------------------------------------------------------------------------------
scene = bpy.context.scene
scene.render.engine = "CYCLES"
try:
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"; prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == "METAL"
    scene.cycles.device = "GPU"
except Exception as e:
    log("GPU unavailable:", e)
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = True
scene.render.resolution_x = scene.render.resolution_y = RES
scene.render.film_transparent = False
try:
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
except Exception:
    pass

world = bpy.data.worlds.new("studio"); scene.world = world
wt = world.node_tree; wt.nodes.clear()
env = wt.nodes.new("ShaderNodeTexEnvironment")
hdri = os.path.join(bpy.utils.system_resource("DATAFILES"), "studiolights", "world", "studio.exr")
env.image = bpy.data.images.load(hdri)
bg_env = wt.nodes.new("ShaderNodeBackground"); bg_env.inputs["Strength"].default_value = 0.9
bg_col = wt.nodes.new("ShaderNodeBackground"); bg_col.inputs["Color"].default_value = (0.11, 0.115, 0.12, 1)
lp = wt.nodes.new("ShaderNodeLightPath")
mix = wt.nodes.new("ShaderNodeMixShader")
wout = wt.nodes.new("ShaderNodeOutputWorld")
wt.links.new(env.outputs["Color"], bg_env.inputs["Color"])
wt.links.new(lp.outputs["Is Camera Ray"], mix.inputs[0])
wt.links.new(bg_env.outputs[0], mix.inputs[1])
wt.links.new(bg_col.outputs[0], mix.inputs[2])
wt.links.new(mix.outputs[0], wout.inputs["Surface"])


def area_light(name, loc, power, size, color=(1, 1, 1)):
    ld = bpy.data.lights.new(name, "AREA"); ld.energy = power; ld.size = size; ld.color = color
    ob = bpy.data.objects.new(name, ld); scene.collection.objects.link(ob)
    ob.location = loc
    ob.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return ob


key = area_light("key", (-0.9, -1.1, 0.9), 90, 0.8, (1.0, 0.97, 0.92))
rim = area_light("rim", (1.0, 0.9, 0.6), 70, 0.6, (0.9, 0.95, 1.0))
fill = area_light("fill", (1.1, -0.7, 0.0), 25, 1.0)
under = area_light("under_fill", (0.0, -0.35, -0.9), 30, 0.8)
under.hide_render = True

cam_data = bpy.data.cameras.new("cam"); cam_data.lens = 70; cam_data.sensor_width = 36
cam_data.clip_start = 0.01
cam = bpy.data.objects.new("cam", cam_data); scene.collection.objects.link(cam); scene.camera = cam


def shoot(path, pos, target=(0, 0, 0), lens=70, under_light=False):
    cam_data.lens = lens
    cam.location = pos
    cam.rotation_euler = (Vector(target) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()
    under.hide_render = not under_light
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    log("rendered", path)


os.makedirs(RENDERS, exist_ok=True)
# aim at the bounding-box centre (glTF -> Blender: (x, y, z) -> (x, -z, y))
C = Vector((float(center[0]), -float(center[2]), float(center[1])))
D = 0.88
views = [
    ("01_front.png", C + Vector((0, -D, 0.0)), C, 70, False),
    ("02_three_quarter.png", C + Vector((D * math.sin(math.radians(38)), -D * math.cos(math.radians(38)), 0.27)), C, 70, False),
    ("03_side.png", C + Vector((D, 0, 0.0)), C, 70, False),
    ("04_back.png", C + Vector((0, D, 0.06)), C, 70, False),
    ("05_underside_interior.png", C + Vector((0.09, -0.24, -0.70)), C + Vector((0, 0.01, 0.06)), 42, True),
]
for name, pos, tgt, lens, ul in views:
    shoot(os.path.join(RENDERS, name), pos, tgt, lens, ul)

if DEBUG_DIR:
    os.makedirs(DEBUG_DIR, exist_ok=True)
    extra = [
        ("dbg_slits.png", (0.12, -0.42, 0.06), (0.0, -0.11, 0.015), 85, False),
        ("dbg_breaths.png", (-0.16, -0.40, -0.06), (-0.04, -0.11, -0.06), 85, False),
        ("dbg_crown.png", (0.30, -0.38, 0.42), (0.0, -0.03, 0.12), 70, False),
        ("dbg_interior_up.png", (0.0, 0.0, -0.75), (0, 0, 0.1), 45, True),
        ("dbg_rim_side.png", (0.45, -0.25, -0.20), (0.05, -0.05, -0.13), 85, False),
    ]
    for name, pos, tgt, lens, ul in extra:
        shoot(os.path.join(DEBUG_DIR, name), pos, tgt, lens, ul)

# ------------------------------------------------------------------------------------------
# 4. metadata.json
# ------------------------------------------------------------------------------------------
build_info = BUILD
meta = {
    "asset": "c. 1250 Great Helm",
    "id": "eq_great_helm",
    "file": "great_helm.glb",
    "file_size_bytes": glb_size,
    "generator": gltf.get("asset", {}).get("generator"),
    "blender_version": bpy.app.version_string,
    "units": "meters (1 unit = 1 m)",
    "orientation": {"up": "+Y", "front": "+Z", "convention": "glTF 2.0"},
    "pivot": "origin (0,0,0) = centre of mass of the metal shell (uniform plate thickness)",
    "bbox_m": {"min": [round(float(v), 5) for v in bmin], "max": [round(float(v), 5) for v in bmax],
               "size": [round(float(v), 5) for v in size],
               "center_offset_from_origin": [round(float(v), 5) for v in center]},
    "dimensions_m": {"width_x": round(float(size[0]), 4), "height_y": round(float(size[1]), 4),
                     "depth_z": round(float(size[2]), 4)},
    "triangles": tri_count,
    "vertices_gltf": vert_count,
    "nodes": node_names,
    "mesh": mesh.get("name"),
    "primitives": prim_info,
    "materials": mat_info,
    "textures": tex_meta,
    "build": build_info,
    "verification": {"checks": checks, "all_pass": all(c["pass"] for c in checks),
                     "renders": ["renders/" + v[0] for v in views]},
}
with open(os.path.join(HERE, "metadata.json"), "w") as f:
    json.dump(meta, f, indent=2)
log("metadata.json written; all checks pass:", meta["verification"]["all_pass"])
