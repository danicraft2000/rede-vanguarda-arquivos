"""Cena do logotipo cromado no estilo das vinhetas de 2004 (Blender 4.0, Eevee).
uso: blender -b --factory-startup -P logo_scene.py -- '<json>'
"""
import bpy, sys, json, math, os
from math import radians

P = json.loads(sys.argv[sys.argv.index('--') + 1]) if '--' in sys.argv else {}
ASSETS = P.get('assets') or os.environ.get('VSA_ASSETS', 'assets')   # fontes ITC Avant Garde (fora do Git)
V, A = '', ''          # V.alt02 e A.alt01 da ITC Avant Garde (caracteres especiais)


def vg(s):
    """Troca V e A pelos caracteres especiais do logotipo."""
    return s.replace('V', V).replace('A', A)


bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
font_b = bpy.data.fonts.load(f'{ASSETS}/AvantGardeBold.ttf')
font_d = bpy.data.fonts.load(f'{ASSETS}/AvantGardeDemi.ttf')


def node(nt, kind, loc=(0, 0), **kw):
    n = nt.nodes.new(kind)
    n.location = loc
    for k, v in kw.items():
        setattr(n, k, v)
    return n


def ramp_set(ramp, stops):
    cr = ramp.color_ramp
    while len(cr.elements) > len(stops):
        cr.elements.remove(cr.elements[-1])
    while len(cr.elements) < len(stops):
        cr.elements.new(0.5)
    for el, (pos, col) in zip(cr.elements, stops):
        el.position = pos
        el.color = (*col, 1) if len(col) == 3 else col


# ---------- materiais ----------
def mat_chrome(name='chrome'):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes['Principled BSDF']
    tc = node(nt, 'ShaderNodeTexCoord', (-1200, 0))
    sep = node(nt, 'ShaderNodeSeparateXYZ', (-1000, 100))
    nt.links.new(tc.outputs['Generated'], sep.inputs[0])
    sepr = node(nt, 'ShaderNodeSeparateXYZ', (-1000, -150))
    nt.links.new(tc.outputs['Reflection'], sepr.inputs[0])
    mul = node(nt, 'ShaderNodeMath', (-800, -150), operation='MULTIPLY')
    mul.inputs[1].default_value = 0.22
    nt.links.new(sepr.outputs['Z'], mul.inputs[0])
    add = node(nt, 'ShaderNodeMath', (-650, 50), operation='ADD')
    nt.links.new(sep.outputs['Y'], add.inputs[0])
    nt.links.new(mul.outputs[0], add.inputs[1])
    ramp = node(nt, 'ShaderNodeValToRGB', (-450, 50))
    ramp_set(ramp, [
        (0.00, (0.36, 0.39, 0.46)),
        (0.30, (0.82, 0.85, 0.92)),
        (0.46, (1.00, 1.00, 1.00)),
        (0.52, (0.30, 0.34, 0.45)),
        (0.64, (0.55, 0.59, 0.69)),
        (0.88, (0.93, 0.95, 0.99)),
        (1.00, (1.00, 1.00, 1.00)),
    ])
    nt.links.new(add.outputs[0], ramp.inputs[0])
    # laterais (extrusao) mais escuras: normal do objeto em Z ~ 1 na face frontal
    sepn = node(nt, 'ShaderNodeSeparateXYZ', (-1000, -350))
    nt.links.new(tc.outputs['Normal'], sepn.inputs[0])
    absn = node(nt, 'ShaderNodeMath', (-800, -350), operation='ABSOLUTE')
    nt.links.new(sepn.outputs['Z'], absn.inputs[0])
    side = node(nt, 'ShaderNodeMix', (-200, -100), data_type='RGBA')
    side.inputs['B'].default_value = (0.32, 0.34, 0.40, 1)
    nt.links.new(absn.outputs[0], side.inputs['Factor'])
    nt.links.new(ramp.outputs['Color'], side.inputs['B'])
    side.inputs['A'].default_value = (0.30, 0.32, 0.38, 1)
    nt.links.new(side.outputs['Result'], bsdf.inputs['Base Color'])
    bsdf.inputs['Metallic'].default_value = 1.0
    bsdf.inputs['Roughness'].default_value = P.get('chrome_rough', 0.12)
    return m


def mat_rainbow(name='rainbow', emit=0.35, ref=None, width=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes['Principled BSDF']
    tc = node(nt, 'ShaderNodeTexCoord', (-900, 0))
    tc.object = ref
    sep = node(nt, 'ShaderNodeSeparateXYZ', (-700, 0))
    nt.links.new(tc.outputs['Object'], sep.inputs[0])
    mr = node(nt, 'ShaderNodeMapRange', (-600, 0))
    mr.inputs['From Min'].default_value = 0
    mr.inputs['From Max'].default_value = width
    nt.links.new(sep.outputs['X'], mr.inputs['Value'])
    ramp = node(nt, 'ShaderNodeValToRGB', (-450, 0))
    ramp_set(ramp, [
        (0.00, (1.00, 0.05, 0.10)),
        (0.18, (1.00, 0.45, 0.00)),
        (0.34, (1.00, 0.90, 0.00)),
        (0.50, (0.10, 0.85, 0.15)),
        (0.66, (0.00, 0.75, 1.00)),
        (0.82, (0.15, 0.20, 1.00)),
        (1.00, (0.85, 0.10, 1.00)),
    ])
    nt.links.new(mr.outputs['Result'], ramp.inputs[0])
    nt.links.new(ramp.outputs['Color'], bsdf.inputs['Base Color'])
    nt.links.new(ramp.outputs['Color'], bsdf.inputs['Emission Color'])
    bsdf.inputs['Emission Strength'].default_value = emit
    bsdf.inputs['Roughness'].default_value = 0.22
    bsdf.inputs['Coat Weight'].default_value = 1.0
    return m


def mat_emit(name, color, strength):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = node(nt, 'ShaderNodeOutputMaterial', (300, 0))
    em = node(nt, 'ShaderNodeEmission', (0, 0))
    em.inputs['Color'].default_value = (*color, 1)
    em.inputs['Strength'].default_value = strength
    nt.links.new(em.outputs[0], out.inputs['Surface'])
    return m


# ---------- textos ----------
def text_obj(name, body, font, size=1.0, extrude=0.14, bevel=0.014, mat=None, parent=None, spacing=0.96):
    cu = bpy.data.curves.new(name, 'FONT')
    cu.body = body
    cu.font = font
    cu.size = size
    cu.extrude = extrude
    cu.bevel_depth = bevel
    cu.bevel_resolution = 3
    cu.offset = -bevel * 0.6
    cu.space_character = spacing
    cu.align_x = 'LEFT'
    ob = bpy.data.objects.new(name, cu)
    sc.collection.objects.link(ob)
    if mat:
        cu.materials.append(mat)
    if parent:
        ob.parent = parent
    return ob


def empty(name, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), mode='XYZ'):
    e = bpy.data.objects.new(name, None)
    sc.collection.objects.link(e)
    e.rotation_mode = mode
    e.location = loc
    e.rotation_euler = [radians(r) for r in rot]
    if parent:
        e.parent = parent
    return e


chrome = mat_chrome()
root = empty('root', rot=P.get('root_rot', (-12, 0, 24)))
stand = empty('stand', parent=root, rot=(90, 0, P.get('tilt', 18)), mode='ZXY')


def glyph_line(name, glyphs, font, size, extrude, bevel, mat, parent):
    line = empty(name, parent=parent)
    objs = []
    for j, g in enumerate(glyphs):
        ch, x = g[0], g[1]
        gs = g[2] if len(g) > 2 else None      # glifo com tamanho proprio: x ja vem absoluto
        if ch == ' ':
            continue
        ob = text_obj(f'{name}_{j}', ch, font, size=gs or size, extrude=extrude * (gs or size) / size, bevel=bevel,
                      mat=mat, parent=line, spacing=1.0)
        ob.location = (x if gs else x * size, 0, 0)
        objs.append(ob)
    return line, objs


LS = P.get('line_spacing', 0.80)
L = P['lines']                      # [{glyphs, width}] VAN, GUAR, DA
w = [l['width'] for l in L]
xs = [P.get('van_x', 0.06), 0.0, w[1] - w[2] + P.get('da_dx', 0.02)]
minx = min(xs)
maxx = max(x + wi for x, wi in zip(xs, w))
cx, cy = (minx + maxx) / 2, LS * 0.15
line_objs = []
for i, l in enumerate(L):
    e, objs = glyph_line(f'L{i}', l['glyphs'], font_b, 1.0, P.get('extrude', 0.14), 0.014, chrome, stand)
    e.location = (xs[i] - cx, LS * (1 - i) - cy, 0)
    line_objs.append((e, objs))

word = P.get('word')
if word:
    ws = P.get('word_size', 0.62)
    went = empty('word', parent=stand)
    ww = word['width'] if word.get('absolute') else word['width'] * ws
    rb = mat_rainbow(emit=P.get('word_emit', 0.8), ref=went, width=ww)
    _, wobjs = glyph_line('W', word['glyphs'], font_b, ws, 0.10, 0.010, rb, went)
    wx, wy = P.get('word_pos', (0.12, -0.02))
    ang = radians(P.get('word_rot', 22))
    went.location = (wx - math.cos(ang) * ww / 2, wy - math.sin(ang) * ww / 2, P.get('word_z', 0.34))
    went.rotation_euler = (0, 0, ang)

# ---------- mundo: reflexos com horizonte, fundo preto para a camera ----------
world = bpy.data.worlds.new('world')
sc.world = world
world.use_nodes = True
nt = world.node_tree
for n in list(nt.nodes):
    nt.nodes.remove(n)
out = node(nt, 'ShaderNodeOutputWorld', (600, 0))
tc = node(nt, 'ShaderNodeTexCoord', (-900, 0))
sep = node(nt, 'ShaderNodeSeparateXYZ', (-700, 0))
nt.links.new(tc.outputs['Generated'], sep.inputs[0])
mr = node(nt, 'ShaderNodeMapRange', (-500, 0))
mr.inputs['From Min'].default_value = -1
mr.inputs['From Max'].default_value = 1
nt.links.new(sep.outputs['Z'], mr.inputs['Value'])
ramp = node(nt, 'ShaderNodeValToRGB', (-300, 0))
ramp_set(ramp, [
    (0.00, (0.03, 0.03, 0.04)),
    (0.46, (0.22, 0.24, 0.30)),
    (0.50, (0.01, 0.01, 0.02)),
    (0.53, (0.55, 0.62, 0.80)),
    (0.75, (1.40, 1.50, 1.75)),
    (1.00, (2.20, 2.25, 2.50)),
])
nt.links.new(mr.outputs['Result'], ramp.inputs[0])
env = node(nt, 'ShaderNodeBackground', (0, 80))
nt.links.new(ramp.outputs['Color'], env.inputs['Color'])
env.inputs['Strength'].default_value = P.get('env_strength', 1.0)
black = node(nt, 'ShaderNodeBackground', (0, -80))
black.inputs['Color'].default_value = (0, 0, 0, 1)
lp = node(nt, 'ShaderNodeLightPath', (0, 300))
mix = node(nt, 'ShaderNodeMixShader', (300, 0))
nt.links.new(lp.outputs['Is Camera Ray'], mix.inputs['Fac'])
nt.links.new(env.outputs[0], mix.inputs[1])
nt.links.new(black.outputs[0], mix.inputs[2])
nt.links.new(mix.outputs[0], out.inputs['Surface'])

# brilho azul suave atras do logotipo
if P.get('glow_bg', True):
    bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 9, 0), rotation=(radians(90), 0, 0))
    pl = bpy.context.active_object
    m = bpy.data.materials.new('bgglow')
    m.use_nodes = True
    mnt = m.node_tree
    for n in list(mnt.nodes):
        mnt.nodes.remove(n)
    o2 = node(mnt, 'ShaderNodeOutputMaterial', (600, 0))
    em = node(mnt, 'ShaderNodeEmission', (400, 0))
    tcp = node(mnt, 'ShaderNodeTexCoord', (-600, 0))
    grad = node(mnt, 'ShaderNodeTexGradient', (-200, 0), gradient_type='SPHERICAL')
    mp = node(mnt, 'ShaderNodeMapping', (-400, 0))
    mp.inputs['Scale'].default_value = (3.2, 3.2, 3.2)
    mnt.links.new(tcp.outputs['Object'], mp.inputs['Vector'])
    mnt.links.new(mp.outputs['Vector'], grad.inputs['Vector'])
    rp = node(mnt, 'ShaderNodeValToRGB', (100, 0))
    ramp_set(rp, [(0.0, (0, 0, 0)), (0.55, (0.010, 0.020, 0.060)), (1.0, (0.06, 0.12, 0.32))])
    mnt.links.new(grad.outputs['Fac'], rp.inputs[0])
    mnt.links.new(rp.outputs['Color'], em.inputs['Color'])
    em.inputs['Strength'].default_value = P.get('glow_strength', 1.0)
    mnt.links.new(em.outputs[0], o2.inputs['Surface'])
    pl.data.materials.append(m)

# ---------- luzes ----------
def area(name, loc, rot, energy, size, color=(1, 1, 1)):
    L = bpy.data.lights.new(name, 'AREA')
    L.energy = energy
    L.size = size
    L.color = color
    ob = bpy.data.objects.new(name, L)
    sc.collection.objects.link(ob)
    ob.location = loc
    ob.rotation_euler = [radians(r) for r in rot]
    return ob

area('key', (-5, -6, 6), (55, 0, -40), P.get('key', 900), 5)
area('rim', (6, 2, 3), (70, 0, 110), P.get('rim', 700), 3, (0.75, 0.85, 1.0))
area('fill', (2, -7, -3), (110, 0, 15), P.get('fill', 250), 6, (0.8, 0.85, 1.0))

# ---------- camera ----------
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
sc.collection.objects.link(cam)
sc.camera = cam
cam.location = P.get('cam_loc', (0, -10.5, 0.2))
cam.rotation_euler = [radians(r) for r in P.get('cam_rot', (90, 0, 0))]
cam.data.lens = P.get('lens', 40)

# ---------- render ----------
r = sc.render
r.engine = 'BLENDER_EEVEE'
r.resolution_x, r.resolution_y = P.get('res', (1920, 1080))
r.resolution_percentage = P.get('pct', 100)
ee = sc.eevee
ee.taa_render_samples = P.get('samples', 64)
ee.use_ssr = True
ee.use_gtao = True
ee.use_bloom = True
ee.bloom_threshold = P.get('bloom_threshold', 0.85)
ee.bloom_intensity = P.get('bloom_intensity', 0.06)
ee.bloom_radius = 6.0
ee.use_soft_shadows = True
try:
    sc.view_settings.view_transform = P.get('view', 'Standard')
    sc.view_settings.look = P.get('look', 'None')
    sc.view_settings.exposure = P.get('exposure', 0.0)
except Exception as e:
    print('look', e)
r.filepath = P.get('out', os.path.abspath('build/quadro.png'))
if P.get('save_blend'):
    bpy.ops.wm.save_as_mainfile(filepath=P['save_blend'])
bpy.ops.render.render(write_still=True)
print('OK', r.filepath)
