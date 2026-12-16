# Renders the game pieces for RIVAL: blender -b -P models.py -- <outdir> [names...]
import bpy, bmesh, math, sys, os
from mathutils import Vector, Euler

args = sys.argv[sys.argv.index('--') + 1:]
OUT, ONLY = args[0], set(args[1:])
os.makedirs(OUT, exist_ok=True)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = 128
    sc.cycles.use_denoising = True
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.look = 'None'
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (0.05, 0.03, 0.12, 1); bg.inputs[1].default_value = 0.8
    return sc


def mat(name, base, metal=0.0, rough=0.4, coat=0.0, emit=None, estr=0.0, trans=0.0, ior=1.45):
    m = bpy.data.materials.new(name); m.use_nodes = True
    p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (*base, 1)
    p.inputs['Metallic'].default_value = metal
    p.inputs['Roughness'].default_value = rough
    p.inputs['Coat Weight'].default_value = coat
    p.inputs['Transmission Weight'].default_value = trans
    p.inputs['IOR'].default_value = ior
    if emit:
        p.inputs['Emission Color'].default_value = (*emit, 1)
        p.inputs['Emission Strength'].default_value = estr
    return m


def wood():
    m = mat('wood', (0.35, 0.16, 0.06), rough=0.6)
    nt = m.node_tree; p = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1, 1, 14)
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 3; n.inputs['Detail'].default_value = 8
    cr = nt.nodes.new('ShaderNodeValToRGB')
    cr.color_ramp.elements[0].color = (0.07, 0.025, 0.01, 1); cr.color_ramp.elements[1].color = (0.3, 0.12, 0.04, 1)
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], n.inputs['Vector'])
    nt.links.new(n.outputs['Fac'], cr.inputs['Fac']); nt.links.new(cr.outputs['Color'], p.inputs['Base Color'])
    return m


GOLD = lambda: mat('gold', (1.0, 0.7, 0.2), metal=1, rough=0.18)


def put(obj, m):
    obj.data.materials.clear(); obj.data.materials.append(m); return obj


def smooth(o, on=True):
    for f in o.data.polygons: f.use_smooth = on


def bevel(o, w=0.04, seg=3):
    b = o.modifiers.new('b', 'BEVEL'); b.width = w; b.segments = seg; b.limit_method = 'ANGLE'


def light(kind, loc, energy, size=2, color=(1, 1, 1)):
    d = bpy.data.lights.new(kind + str(len(bpy.data.lights)), kind); d.energy = energy; d.color = color
    if kind == 'AREA': d.size = size
    o = bpy.data.objects.new(d.name, d); o.location = loc; bpy.context.collection.objects.link(o)
    o.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    return o


def rig(target=(0, 0, 0), dist=6, elev=18, azim=-90, lens=60, res=(512, 512), lit=True):
    sc = bpy.context.scene; sc.render.resolution_x, sc.render.resolution_y = res
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); cam.data.lens = lens
    bpy.context.collection.objects.link(cam); sc.camera = cam
    e, a = math.radians(elev), math.radians(azim)
    cam.location = Vector(target) + Vector((dist * math.cos(e) * math.cos(a), dist * math.cos(e) * math.sin(a), dist * math.sin(e)))
    cam.rotation_euler = (Vector(target) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    if not lit: return  # space scenes are lit by their sun alone
    light('AREA', (-4, -5, 5), 900, 4)                      # key
    light('AREA', (5, -3, 2), 350, 3, (0.75, 0.6, 1.0))      # purple fill
    light('AREA', (0, 5, 4), 700, 3, (0.7, 0.55, 1.0))       # rim from behind


def render(name):
    bpy.context.scene.render.filepath = os.path.join(OUT, name + '.png')
    bpy.ops.render.render(write_still=True)


def want(n): return not ONLY or n in ONLY


# ---------------- diamond (Mines gem) ----------------
if want('gem'):
    reset()
    bm = bmesh.new()
    A = [bm.verts.new((0.56 * math.cos(i * math.pi / 4 + math.pi / 8), 0.56 * math.sin(i * math.pi / 4 + math.pi / 8), 0.42)) for i in range(8)]
    B = [bm.verts.new((math.cos(i * math.pi / 8), math.sin(i * math.pi / 8), 0.0)) for i in range(16)]
    G = [bm.verts.new((math.cos(i * math.pi / 8), math.sin(i * math.pi / 8), -0.06)) for i in range(16)]
    tip = bm.verts.new((0, 0, -0.95))
    bm.faces.new(A)
    for i in range(8):
        a, a2 = A[i], A[(i + 1) % 8]
        b0, b1, b2 = B[2 * i], B[2 * i + 1], B[(2 * i + 2) % 16]
        bm.faces.new((a, b0, b1)); bm.faces.new((a, b1, a2)); bm.faces.new((a2, b1, b2))
    for j in range(16):
        bm.faces.new((B[j], G[j], G[(j + 1) % 16], B[(j + 1) % 16]))
        bm.faces.new((G[j], tip, G[(j + 1) % 16]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('gem'); bm.to_mesh(me)
    o = bpy.data.objects.new('gem', me); bpy.context.collection.objects.link(o)
    put(o, mat('gem', (0.5, 0.25, 1.0), rough=0.0, trans=0.7, ior=2.2, emit=(0.4, 0.15, 1.0), estr=0.9))
    o.rotation_euler = (math.radians(-16), 0, math.radians(8))
    rig((0, 0, -0.1), dist=4.6, elev=22, lens=60)
    light('POINT', (0, -1.5, 1.2), 120, color=(1, 0.9, 1))
    render('gem')

# ---------------- bomb (Mines) ----------------
if want('bomb'):
    reset()
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=1)
    s = bpy.context.object; smooth(s); put(s, mat('shell', (0.035, 0.03, 0.06), metal=0.4, rough=0.22, coat=1))
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=0.34, depth=0.36, location=(0.32, 0, 0.92), rotation=(0, math.radians(20), 0))
    c = bpy.context.object; smooth(c); bevel(c, 0.04); put(c, mat('cap', (0.55, 0.55, 0.62), metal=1, rough=0.25))
    bpy.ops.mesh.primitive_torus_add(major_radius=0.36, minor_radius=0.05, location=(0.3, 0, 0.84), rotation=(0, math.radians(20), 0))
    t = bpy.context.object; smooth(t); put(t, mat('ring', (0.55, 0.3, 1.0), emit=(0.6, 0.3, 1.0), estr=6))
    cu = bpy.data.curves.new('fuse', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 0.055; cu.bevel_resolution = 4
    sp = cu.splines.new('BEZIER'); pts = [(0.4, 0, 1.08), (0.6, 0, 1.45), (0.95, 0, 1.6)]
    sp.bezier_points.add(len(pts) - 1)
    for bp, p in zip(sp.bezier_points, pts): bp.co = p; bp.handle_left_type = bp.handle_right_type = 'AUTO'
    f = bpy.data.objects.new('fuse', cu); bpy.context.collection.objects.link(f); f.data.materials.append(mat('rope', (0.55, 0.42, 0.28), rough=0.8))
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=0.11, location=(0.97, 0, 1.61))
    put(bpy.context.object, mat('spark', (1, 0.5, 0.1), emit=(1, 0.45, 0.08), estr=12))
    light('POINT', (0.97, -0.2, 1.65), 60, color=(1, 0.6, 0.2))
    rig((0.1, 0, 0.25), dist=6.2, elev=14, lens=60)
    render('bomb')

# ---------------- rocket (Crash) ----------------
if want('rocket'):
    reset()
    def lathe(name, prof, m):
        bm = bmesh.new(); vs = [bm.verts.new((r, 0, z)) for r, z in prof]
        for i in range(len(vs) - 1): bm.edges.new((vs[i], vs[i + 1]))
        me = bpy.data.meshes.new(name); bm.to_mesh(me)
        o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
        sc = o.modifiers.new('s', 'SCREW'); sc.steps = 96; sc.render_steps = 96; sc.use_merge_vertices = True; sc.use_smooth_shade = True
        sd = o.modifiers.new('sub', 'SUBSURF'); sd.levels = 1; sd.render_levels = 2
        return put(o, m)
    white, purple = mat('white', (0.92, 0.9, 0.98), metal=0.3, rough=0.2, coat=1), mat('purple', (0.42, 0.18, 0.95), metal=0.2, rough=0.25, coat=1)
    dark = mat('dark', (0.12, 0.11, 0.16), metal=1, rough=0.3)
    lathe('nose', [(0.001, 2.35), (0.2, 2.15), (0.38, 1.85), (0.5, 1.5), (0.56, 1.2)], purple)
    lathe('body', [(0.56, 1.2), (0.6, 0.6), (0.6, -0.4), (0.56, -0.9), (0.5, -1.05)], white)
    lathe('band', [(0.605, 0.05), (0.62, 0.0), (0.62, -0.18), (0.605, -0.23)], purple)
    lathe('nozzle', [(0.36, -1.02), (0.4, -1.15), (0.5, -1.38), (0.52, -1.42), (0.001, -1.42)], dark)
    for k in range(3):
        bm = bmesh.new(); prof = [(0.5, -0.2), (1.08, -1.05), (1.12, -1.38), (0.95, -1.38), (0.5, -0.95)]
        vs = [bm.verts.new((x, 0, z)) for x, z in prof]; bm.faces.new(vs)
        me = bpy.data.meshes.new('fin'); bm.to_mesh(me); o = bpy.data.objects.new('fin', me); bpy.context.collection.objects.link(o)
        so = o.modifiers.new('so', 'SOLIDIFY'); so.thickness = 0.08; so.offset = 0; bevel(o, 0.02, 2)
        o.rotation_euler = (0, 0, math.radians(90 + 120 * k)); put(o, purple)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.2, minor_radius=0.045, location=(0, -0.585, 0.55), rotation=(math.radians(90), 0, 0))
    smooth(bpy.context.object); put(bpy.context.object, mat('rim', (0.75, 0.75, 0.85), metal=1, rough=0.15))
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.19, location=(0, -0.53, 0.55), scale=(1, 0.5, 1))
    smooth(bpy.context.object); put(bpy.context.object, mat('glass', (0.2, 0.6, 1.0), rough=0.03, coat=1, emit=(0.15, 0.5, 1.0), estr=1.5))
    # lie it down, nose to +X, and turn it a little toward the camera
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.empty_add(location=(0, 0, 0)); root = bpy.context.object
    for ob in bpy.context.scene.objects:
        if ob is not root and ob.type in ('MESH',): ob.parent = root
    root.rotation_euler = Euler((math.radians(-14), math.radians(90), 0), 'XYZ')
    rig((0.35, 0, 0), dist=10.5, elev=10, lens=55, res=(1024, 512))
    render('rocket')

# ---------------- chest (Towers) ----------------
# Daily-chest tiers: (body, trim). '' is the Towers chest: wood with gold.
CHEST_KINDS = {
    '': (None, None),
    'bronze': (None, ((0.75, 0.38, 0.18), 1, 0.3)),
    'silver': (((0.012, 0.01, 0.022), 0, 0.35), ((0.86, 0.88, 0.92), 1, 0.15)),
    'gold': (((0.1, 0.02, 0.3), 0, 0.3), ((1.0, 0.72, 0.22), 1, 0.12)),
}
def chest(open_, kind=''):
    reset()
    body, trim = CHEST_KINDS[kind]
    w = mat('body', body[0], metal=body[1], rough=body[2], coat=0.6) if body else wood()
    g = mat('trim', trim[0], metal=trim[1], rough=trim[2]) if trim else GOLD()
    if kind:  # soft lilac world so the metal trim has something to reflect (film stays transparent)
        wd = bpy.context.scene.world or bpy.data.worlds.new('w'); bpy.context.scene.world = wd; wd.use_nodes = True
        bg = wd.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (0.55, 0.5, 0.7, 1); bg.inputs['Strength'].default_value = 0.8
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0.5)); b = bpy.context.object; b.scale = (2.0, 1.25, 1.0); bpy.ops.object.transform_apply(scale=True); bevel(b, 0.05); put(b, w)
    for x in (-0.62, 0.62):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(x, 0, 0.5)); s = bpy.context.object; s.scale = (0.2, 1.29, 1.04); bpy.ops.object.transform_apply(scale=True); bevel(s, 0.03); put(s, g)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -0.64, 0.72)); l = bpy.context.object; l.scale = (0.32, 0.06, 0.4); bpy.ops.object.transform_apply(scale=True); bevel(l, 0.03); put(l, g)
    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.07, depth=0.1, location=(0, -0.68, 0.7), rotation=(math.radians(90), 0, 0)); put(bpy.context.object, mat('hole', (0.02, 0.01, 0.01)))
    # lid: half cylinder hinged at the back edge
    bpy.ops.object.empty_add(location=(0, 0.625, 1.0)); hinge = bpy.context.object
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=0.625, depth=2.0, location=(0, 0, 1.0), rotation=(0, math.radians(90), 0))
    lid = bpy.context.object; bpy.ops.object.mode_set(mode='EDIT'); bm = bmesh.from_edit_mesh(lid.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.x > 1e-4], context='VERTS')  # local +x is world -z after the 90° turn: keep the top half
    bmesh.update_edit_mesh(lid.data); bpy.ops.object.mode_set(mode='OBJECT')
    lid.modifiers.new('so', 'SOLIDIFY').thickness = 0.06; bevel(lid, 0.02, 2); smooth(lid); put(lid, w)
    for x in (-0.62, 0.62):
        bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=0.655, depth=0.2, location=(x, 0, 1.0), rotation=(0, math.radians(90), 0))
        band = bpy.context.object; bpy.ops.object.mode_set(mode='EDIT'); bm = bmesh.from_edit_mesh(band.data)
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.x > 1e-4], context='VERTS'); bmesh.update_edit_mesh(band.data); bpy.ops.object.mode_set(mode='OBJECT')
        band.modifiers.new('so', 'SOLIDIFY').thickness = 0.05; smooth(band); put(band, g); band.parent = hinge; band.matrix_parent_inverse = hinge.matrix_world.inverted()
    lid.parent = hinge; lid.matrix_parent_inverse = hinge.matrix_world.inverted()
    if open_:
        hinge.rotation_euler = (math.radians(-105), 0, 0)
        coin = GOLD()
        import random; random.seed(4)
        for i in range(26):
            r, a = random.random() ** 0.5 * 0.8, random.random() * 6.28
            bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.17, depth=0.05, location=(r * math.cos(a) * 1.1, r * math.sin(a) * 0.55, 1.0 + random.random() * 0.25 - r * 0.15),
                                                rotation=(random.uniform(-.5, .5), random.uniform(-.5, .5), 0))
            bevel(bpy.context.object, 0.015, 2); put(bpy.context.object, coin)
        light('POINT', (0, 0, 1.6), 140, color=(1, 0.8, 0.35))
    rig((0, 0, 0.75), dist=5.6, elev=24, azim=-72, lens=55)
    render(('chest-' + kind if kind else 'chest') + ('-open' if open_ else '') if kind else ('chest-open' if open_ else 'chest'))

if want('chest'): chest(False)
if want('chest-open'): chest(True)
for k in ('bronze', 'silver', 'gold'):
    if want('chest-' + k): chest(False, k)
    if want('chest-' + k + '-open'): chest(True, k)

# ---------------- skull (Towers trap) ----------------
if want('skull'):
    reset()
    parts = []
    def sph(loc, r, scale=(1, 1, 1)):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=r, location=loc, scale=scale); parts.append(bpy.context.object)
    sph((0, 0.15, 0.45), 1.0, (1, 1.12, 0.95))           # cranium
    sph((0, -0.32, -0.12), 0.74, (0.95, 0.82, 0.85))     # face
    sph((-0.52, -0.5, -0.18), 0.3); sph((0.52, -0.5, -0.18), 0.3)  # cheekbones
    sph((0, -0.5, -0.6), 0.42, (1.1, 0.8, 0.55))         # upper jaw
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts: o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]; bpy.ops.object.join(); sk = bpy.context.object
    rm = sk.modifiers.new('rm', 'REMESH'); rm.mode = 'VOXEL'; rm.voxel_size = 0.025
    bpy.ops.object.modifier_apply(modifier='rm')
    bone = mat('bone', (0.5, 0.46, 0.4), rough=0.55)
    hole = mat('socket', (0.02, 0.015, 0.03), rough=0.9)
    put(sk, bone)
    def cut(obj):
        m = sk.modifiers.new('cut', 'BOOLEAN'); m.operation = 'DIFFERENCE'; m.object = obj; m.solver = 'EXACT'; m.material_mode = 'TRANSFER'
        put(obj, hole)
        obj.hide_render = True; obj.hide_viewport = True
    for x in (-0.36, 0.36):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.27, location=(x, -0.95, 0.05), scale=(1.0, 1.0, 1.05)); cut(bpy.context.object)
    bpy.ops.mesh.primitive_cone_add(vertices=3, radius1=0.17, depth=0.7, location=(0, -1.0, -0.33), rotation=(math.radians(-90), math.radians(180), 0)); cut(bpy.context.object)
    smooth(sk)
    eye = mat('eye', (0.2, 1, 0.5), emit=(0.25, 1.0, 0.45), estr=5)
    for x in (-0.36, 0.36):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.07, location=(x, -0.74, 0.03)); smooth(bpy.context.object); put(bpy.context.object, eye)
    light('POINT', (0, -1.4, 0.0), 30, color=(0.3, 1, 0.5))
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -0.46, -1.02)); j = bpy.context.object; j.scale = (0.86, 0.66, 0.22); bpy.ops.object.transform_apply(scale=True)
    j.modifiers.new('sub', 'SUBSURF').levels = 2; smooth(j); put(j, bone)
    for row, z in ((0, -0.8), (1, -0.9)):
        for i in range(6):
            x = -0.3 + i * 0.12
            bpy.ops.mesh.primitive_cube_add(size=1, location=(x, -0.86 + abs(x) * 0.35, z)); t = bpy.context.object; t.scale = (0.1, 0.08, 0.12); bevel(t, 0.025, 2); put(t, bone)
    rig((0, -0.2, -0.2), dist=6.2, elev=10, azim=-90, lens=60)
    render('skull')


# ---------------- level badges (one per tier; the site writes the level number on top) ----------------
BADGES = {
    'bronze': ((0.78, 0.4, 0.2), 0.28, None),
    'silver': ((0.88, 0.9, 0.95), 0.2, None),
    'gold': ((1.0, 0.72, 0.22), 0.16, None),
    'platinum': ((0.5, 0.95, 0.86), 0.18, None),
    'diamond': ((0.45, 0.66, 1.0), 0.12, (0.3, 0.55, 1.0)),
    'rival': ((0.62, 0.42, 1.0), 0.14, (0.55, 0.3, 1.0)),
}
def badge(kind):
    reset()
    col, rough, glow = BADGES[kind]
    metal = mat('metal', col, metal=1, rough=rough)
    enamel = mat('enamel', tuple(c * 0.16 for c in col), rough=0.6)
    wd = bpy.context.scene.world or bpy.data.worlds.new('w'); bpy.context.scene.world = wd; wd.use_nodes = True
    bg = wd.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (0.6, 0.55, 0.75, 1); bg.inputs['Strength'].default_value = 0.9
    rot = (math.radians(90), math.radians(30), 0)  # face the camera, point up
    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=1.0, depth=0.28, location=(0, 0, 0), rotation=rot); plate = bpy.context.object; bevel(plate, 0.07, 4); put(plate, metal)
    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.62, depth=0.1, location=(0, -0.13, 0), rotation=rot); face = bpy.context.object; bevel(face, 0.03, 3); put(face, enamel)
    bpy.ops.mesh.primitive_torus_add(major_segments=6, minor_segments=12, major_radius=0.68, minor_radius=0.05, location=(0, -0.15, 0), rotation=(math.radians(90), 0, 0))  # the torus starts 30° off the cylinder
    ring = bpy.context.object; put(ring, mat('rim', col, metal=1, rough=0.1, emit=glow, estr=6 if glow else 0)); smooth(ring)
    for k in range(6):  # studs on the corners
        a = math.radians(k * 60)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.07, location=(math.cos(a) * 0.9, -0.16, math.sin(a) * 0.9)); smooth(bpy.context.object); put(bpy.context.object, metal)
    rig((0, 0, 0), dist=6, elev=4, azim=-90, lens=85, res=(256, 256))
    render('badge-' + kind)

for k in BADGES:
    if want('badge-' + k): badge(k)


# ======================= v2: sprites and scenery for the Originals =======================
import random

def ortho(scale, res, target=(0, 0, 0), elev=90, azim=-90, dist=10):
    """Orthographic camera (no perspective), for flat game pieces that sit in a grid."""
    sc = bpy.context.scene; sc.render.resolution_x, sc.render.resolution_y = res
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); cam.data.type = 'ORTHO'; cam.data.ortho_scale = scale
    bpy.context.collection.objects.link(cam); sc.camera = cam
    e, a = math.radians(elev), math.radians(azim)
    cam.location = Vector(target) + Vector((dist * math.cos(e) * math.cos(a), dist * math.cos(e) * math.sin(a), dist * math.sin(e)))
    cam.rotation_euler = (Vector(target) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    light('AREA', (-4, -5, 6), 260, 4); light('AREA', (5, -3, 3), 90, 3, (0.75, 0.6, 1.0)); light('AREA', (0, 5, 4), 220, 3, (0.7, 0.55, 1.0))

def lilac_world(strength=0.8):
    bg = bpy.context.scene.world.node_tree.nodes['Background']; bg.inputs[0].default_value = (0.55, 0.5, 0.7, 1); bg.inputs[1].default_value = strength

def samples(n): bpy.context.scene.cycles.samples = n

def noise_bump(m, scale=6, strength=0.25, detail=6):
    nt = m.node_tree; p = nt.nodes['Principled BSDF']
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail
    b = nt.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = strength
    nt.links.new(n.outputs['Fac'], b.inputs['Height']); nt.links.new(b.outputs['Normal'], p.inputs['Normal'])
    return m

def rounded_box(size, loc=(0, 0, 0), w=0.08, seg=4):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc); o = bpy.context.object; o.scale = size
    bpy.ops.object.transform_apply(scale=True); bevel(o, w, seg); return o

# ---------------- Mines tile: closed slab and the empty socket it leaves ----------------
def mines_tile(open_):
    reset(); samples(128); lilac_world(0.12)
    slab = noise_bump(mat('slab', (0.075, 0.055, 0.17), rough=0.32, coat=0.7), scale=9, strength=0.06)
    t = rounded_box((1.0, 1.0, 0.26), (0, 0, 0.13), 0.09, 5); put(t, slab)
    if not open_:
        put(rounded_box((0.82, 0.82, 0.03), (0, 0, 0.265), 0.02, 3), noise_bump(mat('face', (0.11, 0.08, 0.25), rough=0.28, coat=0.9), 14, 0.04))
    else:  # carve a pit into the same slab
        cut = rounded_box((0.8, 0.8, 0.4), (0, 0, 0.3), 0.06, 4)
        b = t.modifiers.new('b', 'BOOLEAN'); b.object = cut; b.operation = 'DIFFERENCE'; cut.hide_render = True
        t.data.materials.clear(); put(t, slab)
        put(rounded_box((0.8, 0.8, 0.02), (0, 0, 0.1), 0.02, 2), mat('pit', (0.02, 0.015, 0.04), rough=0.7))
    ortho(1.25, (256, 256), (0, 0, 0.1), elev=62)
    render('tile-open' if open_ else 'tile')

if want('tile'): mines_tile(False)
if want('tile-open'): mines_tile(True)

# ---------------- explosion: 10 frames, fireball to smoke (Mines bomb, Crash) ----------------
if want('boom'):
    # Procedural fireball: one volume cube; density = a growing sphere frayed by noise, emission only in its hot core, burning out to smoke.
    reset(); samples(64); bpy.context.scene.world.node_tree.nodes['Background'].inputs[1].default_value = 0
    sc = bpy.context.scene; sc.cycles.volume_bounces = 2; sc.cycles.volume_step_rate = 0.4
    m = bpy.data.materials.new('fire'); m.use_nodes = True; nt = m.node_tree; nt.nodes.remove(nt.nodes['Principled BSDF'])
    N = nt.nodes.new; L = nt.links.new
    pv = N('ShaderNodeVolumePrincipled'); L(pv.outputs[0], nt.nodes['Material Output'].inputs['Volume'])
    tc = N('ShaderNodeTexCoord')
    sph_map = N('ShaderNodeMapping'); L(tc.outputs['Object'], sph_map.inputs['Vector'])
    sph = N('ShaderNodeTexGradient'); sph.gradient_type = 'SPHERICAL'; L(sph_map.outputs['Vector'], sph.inputs['Vector'])
    nz_map = N('ShaderNodeMapping'); L(tc.outputs['Object'], nz_map.inputs['Vector'])
    nz = N('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1.7; nz.inputs['Detail'].default_value = 12; nz.inputs['Roughness'].default_value = 0.62; L(nz_map.outputs['Vector'], nz.inputs['Vector'])
    sub = N('ShaderNodeMath'); sub.operation = 'SUBTRACT'; sub.inputs[1].default_value = 0.5; L(nz.outputs['Fac'], sub.inputs[0])
    amp = N('ShaderNodeMath'); amp.operation = 'MULTIPLY'; amp.inputs[1].default_value = 1.1; L(sub.outputs[0], amp.inputs[0])
    # the noise only frays the ball near its surface: weight it by a sphere 1.5× as wide
    sph2_map = N('ShaderNodeMapping'); L(tc.outputs['Object'], sph2_map.inputs['Vector'])
    sph2 = N('ShaderNodeTexGradient'); sph2.gradient_type = 'SPHERICAL'; L(sph2_map.outputs['Vector'], sph2.inputs['Vector'])
    w = N('ShaderNodeMath'); w.operation = 'MULTIPLY'; L(amp.outputs[0], w.inputs[0]); L(sph2.outputs['Fac'], w.inputs[1])
    w2 = N('ShaderNodeMath'); w2.operation = 'MULTIPLY'; w2.inputs[1].default_value = 2.2; L(w.outputs[0], w2.inputs[0])
    F = N('ShaderNodeMath'); F.operation = 'ADD'; L(sph.outputs['Fac'], F.inputs[0]); L(w2.outputs[0], F.inputs[1])
    dr = N('ShaderNodeMapRange'); dr.inputs['From Min'].default_value = 0.02; dr.inputs['From Max'].default_value = 0.3; L(F.outputs[0], dr.inputs['Value'])
    dk = N('ShaderNodeMath'); dk.operation = 'MULTIPLY'; L(dr.outputs[0], dk.inputs[0]); L(dk.outputs[0], pv.inputs['Density'])
    er = N('ShaderNodeMapRange'); er.inputs['From Min'].default_value = 0.25; er.inputs['From Max'].default_value = 0.8; L(F.outputs[0], er.inputs['Value'])
    ek = N('ShaderNodeMath'); ek.operation = 'MULTIPLY'; L(er.outputs[0], ek.inputs[0]); L(ek.outputs[0], pv.inputs['Emission Strength'])
    ramp = N('ShaderNodeValToRGB'); el = ramp.color_ramp.elements
    el[0].position = 0.0; el[0].color = (0.55, 0.06, 0.01, 1); el[1].position = 1.0; el[1].color = (1, 0.92, 0.6, 1)
    mid = el.new(0.45); mid.color = (1, 0.42, 0.06, 1)
    L(er.outputs[0], ramp.inputs['Fac']); L(ramp.outputs['Color'], pv.inputs['Emission Color'])
    pv.inputs['Color'].default_value = (0.05, 0.045, 0.06, 1); pv.inputs['Anisotropy'].default_value = 0.3
    bpy.ops.mesh.primitive_cube_add(size=4, location=(0, 0, 0.3)); put(bpy.context.object, m)
    light('POINT', (2, -3, 3), 300)
    ortho(3.8, (256, 256), (0, 0, 0.3), elev=0)
    for k in range(10):
        t = k / 9; ease = 1 - (1 - t) ** 2.3
        R = 0.35 + 1.25 * ease
        sph_map.inputs['Scale'].default_value = (1 / R, 1 / R, 1 / R)
        sph_map.inputs['Location'].default_value = (0, 0, -0.45 * t / R)  # the ball rises as it burns
        R2 = R * 1.5; sph2_map.inputs['Scale'].default_value = (1 / R2, 1 / R2, 1 / R2); sph2_map.inputs['Location'].default_value = (0, 0, -0.45 * t / R2)
        nz_map.inputs['Location'].default_value = (0, 0, -0.5 * t)      # and billows
        heat = max(0.0, 1 - t * 1.25)
        ek.inputs[1].default_value = 140 * heat ** 1.4
        dk.inputs[1].default_value = (7 if t < 0.5 else 7 * (1 - (t - 0.5) / 0.5) ** 1.5) + 0.05
        render(f'boom-{k}')

# ---------------- gem shimmer: 8 frames over 45° (the cut repeats every 45°, so it loops) ----------------
if want('gemspin'):
    for k in range(8):
        reset(); samples(64)
        bm = bmesh.new()
        A = [bm.verts.new((0.56 * math.cos(i * math.pi / 4 + math.pi / 8), 0.56 * math.sin(i * math.pi / 4 + math.pi / 8), 0.42)) for i in range(8)]
        B = [bm.verts.new((math.cos(i * math.pi / 8), math.sin(i * math.pi / 8), 0.0)) for i in range(16)]
        G = [bm.verts.new((math.cos(i * math.pi / 8), math.sin(i * math.pi / 8), -0.06)) for i in range(16)]
        tip = bm.verts.new((0, 0, -0.95)); bm.faces.new(A)
        for i in range(8):
            a, a2 = A[i], A[(i + 1) % 8]; b0, b1, b2 = B[2 * i], B[2 * i + 1], B[(2 * i + 2) % 16]
            bm.faces.new((a, b0, b1)); bm.faces.new((a, b1, a2)); bm.faces.new((a2, b1, b2))
        for j in range(16): bm.faces.new((B[j], G[j], G[(j + 1) % 16], B[(j + 1) % 16])); bm.faces.new((G[j], tip, G[(j + 1) % 16]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        me = bpy.data.meshes.new('gem'); bm.to_mesh(me); o = bpy.data.objects.new('gem', me); bpy.context.collection.objects.link(o)
        put(o, mat('gem', (0.5, 0.25, 1.0), rough=0.0, trans=0.7, ior=2.2, emit=(0.4, 0.15, 1.0), estr=0.9))
        o.rotation_euler = Euler((math.radians(-16), 0, math.radians(8 + k * 45 / 8)), 'XYZ')
        rig((0, 0, -0.1), dist=4.6, elev=22, lens=60, res=(256, 256)); light('POINT', (0, -1.5, 1.2), 120, color=(1, 0.9, 1))
        render(f'gemspin-{k}')

# ---------------- Towers: stone wall, shutters (3 frames), roof ----------------
def stone_mat(scale=4.0):
    m = mat('stone', (0.2, 0.17, 0.3), rough=0.8); nt = m.node_tree; p = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord'); br = nt.nodes.new('ShaderNodeTexBrick')
    br.inputs['Scale'].default_value = scale; br.inputs['Mortar Size'].default_value = 0.025; br.inputs['Row Height'].default_value = 0.3; br.inputs['Brick Width'].default_value = 0.62
    br.inputs['Color1'].default_value = (0.19, 0.15, 0.3, 1); br.inputs['Color2'].default_value = (0.13, 0.1, 0.22, 1); br.inputs['Mortar'].default_value = (0.04, 0.03, 0.07, 1)
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 18; n.inputs['Detail'].default_value = 8
    mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; mix.inputs['Factor'].default_value = 0.45
    nt.links.new(tc.outputs['Object'], br.inputs['Vector']); nt.links.new(br.outputs['Color'], mix.inputs[6]); nt.links.new(n.outputs['Color'], mix.inputs[7])
    nt.links.new(mix.outputs[2], p.inputs['Base Color'])
    b = nt.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = 0.6; b.invert = True
    nt.links.new(br.outputs['Fac'], b.inputs['Height']); nt.links.new(b.outputs['Normal'], p.inputs['Normal'])
    return m

if want('wall'):
    reset(); samples(64)
    bpy.ops.mesh.primitive_plane_add(size=1, rotation=(math.radians(90), 0, 0)); w = bpy.context.object; w.scale = (3.2, 4.4, 1); put(w, stone_mat(3.2))
    ortho(4.4, (640, 880), (0, 0, 0), elev=0)
    bpy.data.objects['cam'].data.ortho_scale = 4.4
    render('wall')

def shutter(frame):
    reset(); samples(96); lilac_world(0.45)
    sm = stone_mat(5)
    # stone frame around a dark recess, 2.2 : 1
    for (sx, sz, x, z) in [(2.3, 0.16, 0, 0.47), (2.3, 0.16, 0, -0.47), (0.16, 0.78, 1.07, 0), (0.16, 0.78, -1.07, 0)]:
        put(rounded_box((sx, 0.3, sz), (x, 0, z), 0.03, 3), sm)
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0.14, 0), rotation=(math.radians(90), 0, 0)); bk = bpy.context.object; bk.scale = (2.0, 0.8, 1)
    put(bk, mat('dark', (0.015, 0.01, 0.03), rough=1))
    w = wood(); iron = mat('iron', (0.2, 0.2, 0.24), metal=1, rough=0.35)
    ang = [0, 50, 100][frame]
    for side in (-1, 1):
        bpy.ops.object.empty_add(location=(side * 0.99, -0.06, 0)); h = bpy.context.object
        parts = []
        for k in range(4):  # planks
            x = side * (0.99 - 0.125 - k * 0.24)
            p = rounded_box((0.225, 0.07, 0.76), (x, -0.06, 0), 0.015, 2); put(p, w); parts.append(p)
        for z in (0.22, -0.22):  # iron bands with rivets
            b = rounded_box((0.96, 0.08, 0.07), (side * 0.51, -0.1, z), 0.01, 2); put(b, iron); parts.append(b)
            for k in range(4):
                bpy.ops.mesh.primitive_uv_sphere_add(radius=0.022, location=(side * (0.12 + k * 0.25), -0.145, z)); smooth(bpy.context.object); put(bpy.context.object, iron); parts.append(bpy.context.object)
        bpy.ops.mesh.primitive_torus_add(major_radius=0.06, minor_radius=0.014, location=(side * 0.09, -0.15, 0), rotation=(math.radians(90), 0, 0)); put(bpy.context.object, iron); parts.append(bpy.context.object)
        for p in parts: p.parent = h; p.matrix_parent_inverse = h.matrix_world.inverted()
        h.rotation_euler = (0, 0, math.radians(-side * ang))
    ortho(2.42, (440, 200), (0, 0, 0), elev=6)
    render(f'shutter-{frame}')

for f in range(3):
    if want(f'shutter-{f}'): shutter(f)

if want('roof'):
    reset(); samples(96); lilac_world(0.5)
    tiles = mat('tiles', (0.2, 0.08, 0.45), rough=0.6, coat=0.15); tn = tiles.node_tree; tp = tn.nodes['Principled BSDF']
    # shingles: a brick pattern wrapped around the cone (cylindrical coordinates), each shingle a slightly different shade
    gm = tn.nodes.new('ShaderNodeTexCoord'); sep = tn.nodes.new('ShaderNodeSeparateXYZ'); tn.links.new(gm.outputs['Object'], sep.inputs[0])
    at = tn.nodes.new('ShaderNodeMath'); at.operation = 'ARCTAN2'; tn.links.new(sep.outputs['Y'], at.inputs[0]); tn.links.new(sep.outputs['X'], at.inputs[1])
    cmb = tn.nodes.new('ShaderNodeCombineXYZ'); tn.links.new(at.outputs[0], cmb.inputs['X']); tn.links.new(sep.outputs['Z'], cmb.inputs['Y'])
    br = tn.nodes.new('ShaderNodeTexBrick'); br.inputs['Scale'].default_value = 4.5; br.inputs['Mortar Size'].default_value = 0.03; br.inputs['Row Height'].default_value = 0.16; br.inputs['Brick Width'].default_value = 0.22
    br.inputs['Color1'].default_value = (0.24, 0.1, 0.5, 1); br.inputs['Color2'].default_value = (0.16, 0.06, 0.36, 1); br.inputs['Mortar'].default_value = (0.05, 0.02, 0.1, 1)
    tn.links.new(cmb.outputs[0], br.inputs['Vector']); tn.links.new(br.outputs['Color'], tp.inputs['Base Color'])
    bb = tn.nodes.new('ShaderNodeBump'); bb.inputs['Strength'].default_value = 0.5; bb.invert = True; tn.links.new(br.outputs['Fac'], bb.inputs['Height']); tn.links.new(bb.outputs['Normal'], tp.inputs['Normal'])
    bpy.ops.mesh.primitive_cone_add(vertices=64, radius1=1.6, depth=0.62, location=(0, 0, 0.31)); c = bpy.context.object; smooth(c); put(c, tiles)
    bpy.ops.mesh.primitive_torus_add(major_radius=1.6, minor_radius=0.08, location=(0, 0, 0.02)); smooth(bpy.context.object); put(bpy.context.object, GOLD())
    for k in range(16):  # crenellations
        a = k * math.tau / 16
        put(rounded_box((0.28, 0.28, 0.3), (math.cos(a) * 1.72, math.sin(a) * 1.72, -0.12), 0.03, 2), stone_mat(6))
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.03, depth=0.5, location=(0, 0, 0.85)); put(bpy.context.object, GOLD())
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.06, location=(0, 0, 1.1)); smooth(bpy.context.object); put(bpy.context.object, GOLD())
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0.2, 0, 0.98), rotation=(math.radians(90), 0, 0)); fl = bpy.context.object; fl.scale = (0.36, 0.2, 1)
    sw = fl.modifiers.new('w', 'WAVE'); sw.height = 0.06; sw.width = 0.4; sw.narrowness = 1.2; sw.use_normal = False
    bpy.ops.object.modifier_add(type='SOLIDIFY'); fl.modifiers['Solidify'].thickness = 0.01
    put(fl, mat('flag', (0.35, 0.12, 0.85), rough=0.6))
    rig((0, 0, 0.3), dist=9, elev=10, lens=70, res=(512, 240))
    render('roof')

# ---------------- the Rival bot: climber in Towers and the Blackjack dealer (3 moods) ----------------
def bot(mood):
    reset(); samples(96); lilac_world(0.55)
    shell = mat('shell', (0.06, 0.045, 0.12), metal=0.5, rough=0.25, coat=1)
    screen = mat('screen', (0.01, 0.01, 0.02), rough=0.05, coat=1)
    glow = mat('eyes', (0.6, 0.4, 1), emit=(0.65, 0.4, 1.0), estr=9)
    put(rounded_box((1.5, 1.2, 1.15), (0, 0, 1.35), 0.32, 6), shell)
    put(rounded_box((1.22, 0.1, 0.82), (0, -0.58, 1.35), 0.2, 6), screen)
    put(rounded_box((1.0, 0.9, 0.8), (0, 0, 0.45), 0.22, 5), shell)
    for x in (-0.62, 0.62):  # arms and feet
        put(rounded_box((0.22, 0.26, 0.55), (x, 0, 0.45), 0.1, 4), shell)
        put(rounded_box((0.34, 0.42, 0.18), (x * 0.45, -0.06, 0.02), 0.07, 3), shell)
    for x in (-0.28, 0.28):
        if mood in ('happy', 'sad'):  # happy: ∩ ∩, sad: ∪ ∪ (closed eyes, crying)
            bpy.ops.mesh.primitive_torus_add(major_radius=0.15, minor_radius=0.045, location=(x, -0.64, 1.3), rotation=(math.radians(90), 0, 0))
            e = bpy.context.object; bpy.ops.object.mode_set(mode='EDIT'); bm = bmesh.from_edit_mesh(e.data)
            bmesh.ops.delete(bm, geom=[v for v in bm.verts if (v.co.y < -0.01 if mood == 'happy' else v.co.y > 0.01)], context='VERTS'); bmesh.update_edit_mesh(e.data); bpy.ops.object.mode_set(mode='OBJECT')
        else:
            e = rounded_box((0.17, 0.04, 0.3), (x, -0.64, 1.36), 0.07, 4)
        smooth(e); put(e, glow)
    if mood == 'sad':
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.06, location=(0.36, -0.66, 1.1), scale=(1, 1, 1.4)); smooth(bpy.context.object)
        put(bpy.context.object, mat('tear', (0.4, 0.7, 1), emit=(0.3, 0.6, 1), estr=4))
    # crown
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=0.42, depth=0.18, location=(0, 0, 2.02)); smooth(bpy.context.object); put(bpy.context.object, GOLD())
    for k in range(5):
        a = k * math.tau / 5 + math.pi / 2
        bpy.ops.mesh.primitive_cone_add(vertices=16, radius1=0.12, depth=0.3, location=(math.cos(a) * 0.36, math.sin(a) * 0.36, 2.25)); put(bpy.context.object, GOLD())
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.05, location=(math.cos(a) * 0.36, math.sin(a) * 0.36, 2.42)); smooth(bpy.context.object); put(bpy.context.object, GOLD())
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.07, location=(0, -0.42, 2.03)); smooth(bpy.context.object); put(bpy.context.object, mat('ruby', (0.6, 0.2, 1), rough=0.05, emit=(0.5, 0.2, 1), estr=2))
    rig((0, 0, 1.15), dist=8.5, elev=10, azim=-100, lens=60, res=(384, 448))
    render('bot' + ('' if mood == 'idle' else '-' + mood))

for mood in ('idle', 'happy', 'sad'):
    if want('bot' + ('' if mood == 'idle' else '-' + mood)): bot(mood)

# ---------------- Dice: a die tumbling, 12 frames ----------------
if want('dieroll'):
    random.seed(3)
    rots = [(random.uniform(0, 6.28), random.uniform(0, 6.28), random.uniform(0, 6.28)) for _ in range(12)]
    PIPS = {1: [(0, 0)], 2: [(-1, -1), (1, 1)], 3: [(-1, -1), (0, 0), (1, 1)], 4: [(-1, -1), (1, -1), (-1, 1), (1, 1)],
            5: [(-1, -1), (1, -1), (0, 0), (-1, 1), (1, 1)], 6: [(-1, -1), (1, -1), (-1, 0), (1, 0), (-1, 1), (1, 1)]}
    FACES = [((0, 0, 1), 1), ((0, 0, -1), 6), ((1, 0, 0), 3), ((-1, 0, 0), 4), ((0, 1, 0), 5), ((0, -1, 0), 2)]
    for k, r in enumerate(rots):
        reset(); samples(48); lilac_world(0.5)
        bpy.ops.object.empty_add(); root = bpy.context.object
        d = rounded_box((1, 1, 1), (0, 0, 0), 0.16, 6); put(d, mat('die', (0.92, 0.9, 0.98), rough=0.15, coat=1)); d.parent = root
        pip = mat('pip', (0.35, 0.12, 0.85), rough=0.3)
        for n, f in FACES:
            nv = Vector(n); u = Vector((1, 0, 0)) if abs(nv.x) < 0.5 else Vector((0, 1, 0)); v = nv.cross(u)
            for a, b in PIPS[f]:
                p = nv * 0.5 + u * a * 0.25 + v * b * 0.25
                bpy.ops.mesh.primitive_uv_sphere_add(radius=0.085, location=p, scale=(1, 1, 1)); s = bpy.context.object
                s.scale = Vector((1, 1, 1)) - Vector([abs(c) for c in nv]) * 0.65; smooth(s); put(s, pip); s.parent = root
        root.rotation_euler = r
        rig((0, 0, 0), dist=5.2, elev=20, lens=60, res=(192, 192))
        render(f'dieroll-{k}')

# ---------------- Crash / Limbo scenery: ringed planet and moon ----------------
if want('planet'):
    reset(); samples(96); bpy.context.scene.world.node_tree.nodes['Background'].inputs[1].default_value = 0.1
    m = mat('gas', (0.5, 0.25, 0.9), rough=0.6); nt = m.node_tree; p = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (0.3, 0.3, 7)
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 2.5; n.inputs['Detail'].default_value = 6; n.inputs['Distortion'].default_value = 1.5
    cr = nt.nodes.new('ShaderNodeValToRGB'); el = cr.color_ramp.elements
    el[0].color = (0.18, 0.06, 0.4, 1); el[1].color = (0.95, 0.55, 0.85, 1); e2 = el.new(0.5); e2.color = (0.55, 0.25, 0.9, 1)
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], n.inputs['Vector']); nt.links.new(n.outputs['Fac'], cr.inputs['Fac']); nt.links.new(cr.outputs['Color'], p.inputs['Base Color'])
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=48, radius=1); smooth(bpy.context.object); put(bpy.context.object, m)
    bpy.ops.mesh.primitive_circle_add(vertices=128, radius=1.9, fill_type='NGON'); ring = bpy.context.object
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.inset(thickness=0.55); bpy.ops.mesh.delete(type='FACE'); bpy.ops.object.mode_set(mode='OBJECT')
    rm = mat('ring', (0.45, 0.32, 0.7), rough=0.6); rn = rm.node_tree; rp = rn.nodes['Principled BSDF']
    gw = rn.nodes.new('ShaderNodeTexWave'); gw.wave_type = 'RINGS'; gw.inputs['Scale'].default_value = 3.5; gw.inputs['Distortion'].default_value = 0; gw.inputs['Detail'].default_value = 0
    gr = rn.nodes.new('ShaderNodeMapRange'); gr.inputs['To Min'].default_value = 0.35; gr.inputs['To Max'].default_value = 0.9
    rn.links.new(gw.outputs['Fac'], gr.inputs['Value']); rn.links.new(gr.outputs['Result'], rp.inputs['Alpha']); put(ring, rm)
    bpy.ops.object.select_all(action='DESELECT')
    ring.rotation_euler = (math.radians(15), math.radians(-16), 0)
    light('SUN', (5, -5, 5), 2.6, color=(1, 0.92, 0.95)); bpy.data.objects[-1].rotation_euler = (math.radians(60), 0, math.radians(-35))
    rig((0, 0, 0), dist=9, elev=8, lens=70, res=(512, 340), lit=False)
    render('planet')

if want('moon'):
    reset(); samples(96); bpy.context.scene.world.node_tree.nodes['Background'].inputs[1].default_value = 0.08
    m = noise_bump(mat('moon', (0.42, 0.38, 0.5), rough=0.95), 5, 0.4, 10); nt = m.node_tree
    vo = nt.nodes.new('ShaderNodeTexVoronoi'); vo.feature = 'DISTANCE_TO_EDGE'; vo.inputs['Scale'].default_value = 6
    cb = nt.nodes.new('ShaderNodeBump'); cb.inputs['Strength'].default_value = 1.4; cb.invert = True
    nt.links.new(vo.outputs['Distance'], cb.inputs['Height']); nt.links.new(nt.nodes['Bump'].outputs['Normal'], cb.inputs['Normal'])
    nt.links.new(cb.outputs['Normal'], nt.nodes['Principled BSDF'].inputs['Normal'])
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=48, radius=1); smooth(bpy.context.object); put(bpy.context.object, m)
    light('SUN', (5, -5, 5), 3.2); bpy.data.objects[-1].rotation_euler = (math.radians(60), 0, math.radians(-35))
    rig((0, 0, 0), dist=7, elev=0, lens=70, res=(256, 256), lit=False)
    render('moon')

# ---------------- Blackjack: the shoe and the court-card emblems ----------------
if want('shoe'):
    reset(); samples(128); lilac_world(0.6)
    acrylic = mat('acrylic', (0.05, 0.035, 0.1), metal=0.2, rough=0.1, coat=1)
    put(rounded_box((1.3, 2.2, 0.9), (0, 0, 0.45), 0.08, 5), acrylic)
    put(rounded_box((1.34, 0.12, 0.06), (0, -1.05, 0.88), 0.02, 2), mat('trim', (0.55, 0.3, 1.0), metal=0.6, rough=0.2, emit=(0.45, 0.2, 1), estr=1.2))
    card = mat('card', (0.95, 0.94, 0.98), rough=0.5)
    for k in range(9):  # the stack inside, leaning on the front plate
        c = rounded_box((1.08, 0.012, 0.74), (0, -0.98 + k * 0.016, 0.66), 0.01, 1); c.rotation_euler = (math.radians(-28), 0, 0); put(c, card)
    put(rounded_box((1.16, 0.06, 0.8), (0, -1.12, 0.62), 0.03, 3), mat('front', (0.25, 0.12, 0.55), rough=0.08, trans=0.6, coat=1))
    rig((0, -0.2, 0.5), dist=7, elev=30, azim=-58, lens=60, res=(320, 320))
    render('shoe')

def emblem(kind):
    reset(); samples(96); lilac_world(0.9); g = GOLD(); gem = mat('gem', (0.5, 0.2, 1), rough=0.05, emit=(0.45, 0.15, 1), estr=2)
    if kind == 'crown':
        bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=0.9, depth=0.35, location=(0, 0, 0)); smooth(bpy.context.object); put(bpy.context.object, g)
        for k in range(5):
            a = math.pi / 2 + (k - 2) * 0.55
            bpy.ops.mesh.primitive_cone_add(vertices=24, radius1=0.26, depth=0.8, location=(math.cos(a) * 0.82, -math.sin(a) * 0.82 * 0.2 - 0.3, 0.55)); put(bpy.context.object, g)
            bpy.ops.mesh.primitive_uv_sphere_add(radius=0.11, location=(math.cos(a) * 0.82, -math.sin(a) * 0.82 * 0.2 - 0.3, 1.0)); smooth(bpy.context.object); put(bpy.context.object, g)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.16, location=(0, -0.92, 0.02)); smooth(bpy.context.object); put(bpy.context.object, gem)
    elif kind == 'tiara':
        bpy.ops.mesh.primitive_torus_add(major_radius=0.9, minor_radius=0.07, location=(0, 0, 0), rotation=(math.radians(90), 0, 0))
        t = bpy.context.object; bpy.ops.object.mode_set(mode='EDIT'); bm = bmesh.from_edit_mesh(t.data)
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.y < -0.05], context='VERTS'); bmesh.update_edit_mesh(t.data); bpy.ops.object.mode_set(mode='OBJECT'); smooth(t); put(t, g)
        for k in range(7):
            a = math.pi * (k + 1) / 8; h = 0.25 + 0.35 * math.sin(a) ** 4
            bpy.ops.mesh.primitive_cone_add(vertices=16, radius1=0.08, depth=h, location=(math.cos(a) * 0.9, 0, math.sin(a) * 0.9 + h / 2)); put(bpy.context.object, g)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.2, location=(0, -0.05, 1.05), scale=(1, 0.6, 1.3)); smooth(bpy.context.object); put(bpy.context.object, gem)
    else:  # jack: two crossed swords, as in the RIVAL mark
        steel = mat('steel', (0.85, 0.85, 0.92), metal=1, rough=0.12)
        for s in (-1, 1):
            bpy.ops.object.empty_add(); root = bpy.context.object
            parts = [rounded_box((0.11, 0.04, 1.8), (0, 0, 0.6), 0.02, 2), rounded_box((0.6, 0.12, 0.09), (0, 0, -0.32), 0.03, 2), rounded_box((0.09, 0.09, 0.45), (0, 0, -0.6), 0.03, 2)]
            put(parts[0], steel); put(parts[1], g); put(parts[2], mat('grip', (0.3, 0.12, 0.6), rough=0.5))
            bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=0.08, depth=0.25, location=(0, 0, 1.62)); tip = bpy.context.object; tip.scale = (1, 0.35, 1); put(tip, steel); parts.append(tip)
            bpy.ops.mesh.primitive_uv_sphere_add(radius=0.1, location=(0, 0, -0.87)); smooth(bpy.context.object); put(bpy.context.object, g); parts.append(bpy.context.object)
            for p in parts: p.parent = root
            root.rotation_euler = (0, math.radians(s * 38), 0)
    rig((0, 0, 0.35), dist=7, elev=4, lens=60, res=(256, 256))
    render('emblem-' + kind)

for k in ('crown', 'tiara', 'swords'):
    if want('emblem-' + k): emblem(k)

# ---------------- Duel: wall torch (the flame is drawn live in CSS) ----------------
if want('torch'):
    reset(); samples(96); lilac_world(0.5)
    w = wood(); iron = mat('iron', (0.16, 0.15, 0.2), metal=1, rough=0.35)
    bpy.ops.mesh.primitive_cone_add(vertices=32, radius1=0.08, radius2=0.14, depth=1.4, location=(0, 0, -0.2)); smooth(bpy.context.object); put(bpy.context.object, w)
    bpy.ops.mesh.primitive_cone_add(vertices=32, radius1=0.17, radius2=0.3, depth=0.32, location=(0, 0, 0.6)); smooth(bpy.context.object); bevel(bpy.context.object, 0.02); put(bpy.context.object, iron)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.17, minor_radius=0.03, location=(0, 0, 0.0)); put(bpy.context.object, iron)
    put(rounded_box((0.1, 0.5, 0.1), (0, 0.25, 0.0), 0.02, 2), iron)
    put(rounded_box((0.5, 0.06, 0.7), (0, 0.5, 0.0), 0.03, 3), iron)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.22, location=(0, 0, 0.78), scale=(1, 1, 0.6)); smooth(bpy.context.object); put(bpy.context.object, mat('ember', (0.2, 0.05, 0), emit=(1, 0.4, 0.08), estr=6))
    rig((0, 0, 0.15), dist=6, elev=8, azim=-80, lens=60, res=(160, 320))
    render('torch')
