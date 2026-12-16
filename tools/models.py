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


def rig(target=(0, 0, 0), dist=6, elev=18, azim=-90, lens=60, res=(512, 512)):
    sc = bpy.context.scene; sc.render.resolution_x, sc.render.resolution_y = res
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); cam.data.lens = lens
    bpy.context.collection.objects.link(cam); sc.camera = cam
    e, a = math.radians(elev), math.radians(azim)
    cam.location = Vector(target) + Vector((dist * math.cos(e) * math.cos(a), dist * math.cos(e) * math.sin(a), dist * math.sin(e)))
    cam.rotation_euler = (Vector(target) - cam.location).to_track_quat('-Z', 'Y').to_euler()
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
