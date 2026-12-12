"""Blender 4.5: blender -b -t 2 --factory-startup -P tools/build-arctic.py"""
import bpy
import bmesh
from pathlib import Path
from math import sin, cos, tau
from random import Random
from mathutils import Vector

if not bpy.app.background:
    raise RuntimeError("Run in a separate background Blender process.")
bpy.ops.wm.read_factory_settings(use_empty=True)
out = Path(__file__).resolve().parents[1] / "public/models/landing/arctic-detail.glb"
rng = Random(224)
verts, faces, colors = [], [], []


def vertex(x, y, z):
    verts.append((x, -z, y))  # Y up in glTF
    return len(verts)-1


def face(ids, color):
    faces.append(ids)
    colors.append(color)


def loft(rings, color):
    n = len(rings[0])
    face(rings[0][::-1], color)
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            j = (i+1) % n
            face([a[i], a[j], b[j], b[i]], color)
    face(rings[-1], color)


def oval(x, y, z, w, h, d, color, tilt=0, yaw=0, n=10):
    rings = []
    for k in range(6):
        a = (k/5-.5)*3.02
        ring = []
        for i in range(n):
            b = tau*i/n
            dx = w*cos(a)*cos(b)
            ring.append(vertex(x+dx, y+h*sin(a)+tilt*dx, z+d*cos(a)*sin(b)+yaw*dx))
        rings.append(ring)
    loft(rings, color)


def blade(points, normal, color):
    # Two ridges keep fins angular even at small sizes.
    c = sum(map(Vector, points), Vector()) / len(points)
    edge = [vertex(*p) for p in points]
    for sign in [-1, 1]:
        tip = vertex(*(c+Vector(normal)*sign))
        for i, a in enumerate(edge):
            face([a, edge[i-1], tip], color)


def finish(name, morph=False):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    col = mesh.color_attributes.new(name="Color", type="BYTE_COLOR", domain="CORNER")
    for poly, rgb in zip(mesh.polygons, colors):
        for idx in poly.loop_indices:
            col.data[idx].color_srgb = (*[v/255 for v in bytes.fromhex(rgb)], 1)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    if morph:
        obj.shape_key_add(name="Basis")
        for sign, label in [(1,"Tail_Up"), (-1,"Tail_Down")]:
            key = obj.shape_key_add(name=label)
            for p in key.data:
                bend = max(0, (-p.co.x-.04)/1.3)
                p.co.z += sign*.23*bend**1.7
                p.co.x += .035*bend**2
    verts.clear()
    faces.clear()
    colors.clear()


# Arctic v8 proportions and +X heading. Taper the long neck into the skull
# and nose, with a separate profile for the shorter, rounder cub.
def polar_bear(cub):
    fur, cool, ink = "f0f7ff", "c5dbeb", "162638"
    body = [
        (-1.20,1.04,.20,.24),(-1.10,1.07,.41,.42),(-.84,1.10,.55,.51),
        (-.53,1.10,.56,.53),(-.12,1.08,.525,.485),(.26,1.10,.55,.475),
        (.57,1.14,.60,.495),(.80,1.21,.51,.429),(.99,1.34,.387,.35),
        (1.18,1.47,.321,.299)
    ]
    if cub:
        body = [(x*.86,y-.09,h,w) for x,y,h,w in body]
    # Coordinates relative to the centre of the head.
    profile = [(-.335,-.03,.32,.295),(-.14,.026,.391,.377),
               (.097,.016,.38,.348),(.258,-.016,.30,.281),
               (.37,-.071,.197,.212),(.563,-.091,.145,.165),(.646,-.066,.109,.126)]
    def head(x,y,z):
        if cub:
            x,y,z = x*.91,y*1.15,z*1.14
        pitch = .43 if cub else .245
        yaw = -.34 if cub else .14
        x,y = x*cos(pitch)-y*sin(pitch), y*cos(pitch)+x*sin(pitch)
        return ((1.25 if cub else 1.49)+x*cos(yaw)-z*sin(yaw),
                (1.45 if cub else 1.58)+y, z*cos(yaw)+x*sin(yaw))
    rings = []
    for x,y,h,w in body:
        rings.append([vertex(x,y+h*cos(a*tau/12),w*sin(a*tau/12)) for a in range(12)])
    for x,y,h,w in profile:
        rings.append([vertex(*head(x,y+h*cos(a*tau/12),w*sin(a*tau/12))) for a in range(12)])
    loft(rings,fur)
    for k in range(len(rings)-1):
        for i in range(12):
            if 4 <= i <= 7:
                colors[1+k*12+i] = cool if i in (5,6) else "e7eff3"
    oval(-1.154 if not cub else -.993,1.12,0,.146,.135,.143,fur,n=8)
    # Plantigrade legs, hind hocks, broad paws and a staggered stance.
    for side in (-1,1):
        for front in (False,True):
            stride = side*(.119 if front else -.133)
            x0 = (.56 if front else -.73)*(.86 if cub else 1)
            z0 = side*.31
            leg = []
            for y,dx,width,depth,t in [
                (.023,.071,.27,.19,1),(.102,.102,.281,.197,1),
                (.213,.037,.20,.165,.94),(.34,0,.157,.145,.86),
                (.55,-.065 if front else -.116,.179,.15,.57),
                (.75,-.038 if front else .03,.246,.181,.29),
                (1.01,0,.30 if front else .36,.195,.08),
                (1.32,0,.208,.139,0)
            ]:
                leg.append([vertex(x0+stride*t+dx+width*cos(a*tau/9),
                                   y*(.86 if cub else 1),z0+depth*sin(a*tau/9)) for a in range(9)])
            loft(leg,fur if side==1 else "edf2f2")
    def feature(center, size, color):
        start = len(verts)
        oval(*center,*size,color,n=8)
        for i in range(start,len(verts)):
            x,neg_z,y = verts[i]
            x,y,z = head(x,y,-neg_z)
            verts[i] = (x,-z,y)
    for side in (-1,1):
        feature((-.122,.299,side*.245),(.106,.123,.118),fur)
        feature((-.054,.313,side*.251),(.048,.074,.072),"8c8280")
        feature((.247,.079,side*.26),(.057,.064,.053),ink)
        feature((.269,.101,side*.302),(.012,.012,.011),"ffffff")
    feature((.63,-.012,0),(.092,.092,.141),ink)
    finish("PolarCub" if cub else "PolarMother")


polar_bear(False)
polar_bear(True)

# Harbour seal. +X points towards the muzzle, +Y towards the surface.
coat, chin, slate, ink = "a0b7ca", "fff5df", "6c899f", "142739"
rings = []
for x, y, h, w in [
    (-1.03,-.09,.074,.09),(-.89,-.09,.12,.14),(-.65,-.056,.205,.20),
    (-.35,-.022,.29,.28),(-.04,0,.334,.327),(.24,.024,.304,.298),
    (.41,.075,.267,.27),(.56,.134,.288,.29),(.71,.147,.267,.26),
    (.83,.13,.202,.222),(.91,.11,.126,.15),(.94,.1,.06,.09)
]:
    rings.append([vertex(x,1.13*(y+h*cos(i*tau/20)),w*sin(i*tau/20)) for i in range(20)])
loft(rings, coat)
for k in range(len(rings)-1):
    for i in range(20):
        if 7 <= i <= 12:
            colors[1+k*20+i] = chin
        elif i in (0,1,18,19):
            colors[1+k*20+i] = "89a5ba"
for side in [-1,1]:
    # Paired hind flippers and swept pectoral flippers.
    oval(-1.064,-.105,side*.119,.25,.057,.095,slate,.06,-side*.42)
    oval(.075,-.135,side*.341,.254,.086,.073,slate,.5,-side*.38,12)
    oval(.734,.204,side*.233,.069,.082,.045,ink,0,-side*.51,14)
    oval(.763,.229,side*.261,.02,.022,.014,"ffffff")
    oval(.703,.084,side*.261,.061,.026,.014,"efa497",0,-side*.33)
    oval(.901,.101,side*.071,.094,.089,.098,chin,0,0,14)
    for i in range(3):
        blade([(.936,.114-i*.032,side*.139),(.936,.125-i*.032,side*.139),
               (.931+.042*i,.16-i*.073,side*.319)],(.006,0,0),"485c70")
    for x,y,z,r in [(-.42,.06,.248,.045),(-.32,.136,.243,.052),
                    (-.21,.076,.288,.034),(-.11,.18,.268,.047),(.017,.135,.297,.03)]:
        oval(x,y,side*z,r*1.18,r,.016,slate,.14,side*.19)
oval(.973,.166,0,.051,.046,.071,ink,0,0,12)
finish("SwimmingSeal",True)

# Framing rock gardens, two mesh draws with independently tinted facets.
for side, name in [(-1,"GardenLeft"), (1,"GardenRight")]:
    for j in range(13):
        x = side*(.24*j + rng.uniform(-.12,.12))
        h = rng.uniform(.19,.55)+j*.024
        oval(x,0,rng.uniform(-.25,.22),rng.uniform(.32,.58),h,.4,
             rng.choice(["24577a","244464","39788c","245e74"]),.12,n=6)
    for j in range(6):
        base = .26+j*.42
        for i in range(4):
            h = rng.uniform(.33,.85) + .035*j
            w = rng.uniform(.045,.085)
            lean = (i-1.5)*.19
            x = side*base
            blade([(x+lean*t+sin(5*t)*.05+dx*w, .21+t*h, .27+.02*i)
                   for t,dx in [(0,0),(.33,-1),(.78,-.8),(1,0),(.66,1),(.25,.8)]],
                  (0,0,.04),rng.choice(["23a494","177c86","48c7a6","29889b"]))
    for x,y in [(.28,.24),(1.15,.43),(2.1,.48)]:
        blade([(side*x+cos(i*tau/10)*(.18 if i%2 else .073),
                y+sin(i*tau/10)*(.18 if i%2 else .073),.45) for i in range(10)],
              (0,0,.055),"ff9466")
    finish(name)
# Bake one CraftPix peak into the detail model. The stage instances its silhouette
# at several scales. Vertex alpha fades the base into the distant sky.
peak_file = out.parents[1] / "source/arctic/winter-mountains-craftpix/Fbx/Mountain_winter_005.fbx"
bpy.ops.import_scene.fbx(filepath=str(peak_file))
peak = next(o for o in bpy.context.selected_objects if o.type == "MESH")
simplify = peak.modifiers.new("Distant skyline", "DECIMATE")
simplify.ratio = .16
bpy.context.view_layer.objects.active = peak
bpy.ops.object.modifier_apply(modifier=simplify.name)
points = [peak.matrix_world @ v.co for v in peak.data.vertices]
height = max(v.z for v in points)
for v in points:
    vertex(v.x/height, v.z/height, -v.y/height)
for poly in peak.data.polygons:
    normal = peak.matrix_world.to_3x3() @ poly.normal
    light = normal.normalized().dot(Vector((-.75, -.25, .6)))
    face(list(poly.vertices), "f6fdff" if light > .52 else "d9f2ff" if light > .12 else "92bddd")
bpy.data.objects.remove(peak, do_unlink=True)
finish("SnowPeak")
mountain = bpy.data.objects["SnowPeak"].data
paint_peak = mountain.color_attributes["Color"]
for loop in mountain.loops:
    altitude = mountain.vertices[loop.vertex_index].co.z
    paint_peak.data[loop.index].color[3] = min(1, max(0, (altitude-.24)*2.4))

bpy.ops.export_scene.gltf(filepath=str(out), export_format="GLB", export_vertex_color="ACTIVE",
                          export_materials="NONE", export_morph_normal=False, export_animations=False)

# Arrange a separate editable studio scene after exporting the origin-aligned game meshes.
studio = bpy.context.scene
studio.name = "LumiKids Arctic"
paint = bpy.data.materials.new("Arctic facets")
paint.use_nodes = True
nodes = paint.node_tree.nodes
attribute = nodes.new("ShaderNodeVertexColor")
attribute.layer_name = "Color"
attribute.location = (-480, 320)
paint.node_tree.links.new(attribute.outputs["Color"], nodes.get("Principled BSDF").inputs["Base Color"])
for obj in studio.objects:
    obj.data.materials.append(paint)
    if obj.name == "PolarMother":
        obj.location = (-.45, .54, 0)
    if obj.name == "PolarCub":
        obj.location = (.53, -.50, 0)
        obj.scale = (.63,)*3
    if obj.name in {"SnowPeak", "SwimmingSeal", "GardenLeft", "GardenRight"}:
        obj.hide_set(True)
    if obj.name == "SnowPeak":
        obj.location = (-1.3, 1.5, .55)
    if obj.name.startswith("Garden"):
        obj.location = (-.55 if obj.name == "GardenLeft" else .55, .4, -1.95)
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == "VIEW_3D":
            space = area.spaces.active
            space.shading.color_type = "VERTEX"
            space.overlay.show_floor = False
            space.overlay.show_axis_x = False
            space.overlay.show_axis_y = False
            space.region_3d.view_distance = 7
            space.region_3d.view_rotation = Vector((-.52,1,-.35)).to_track_quat("-Z", "Y")
bpy.ops.wm.save_as_mainfile(filepath="/tmp/lumikids-polar-studio.blend", compress=True)
