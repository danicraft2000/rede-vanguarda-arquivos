"""Biblioteca de cena no estilo das vinhetas de 2004 (Blender 4.0 / Eevee).

Materiais cromados, textos com os caracteres especiais posicionados glifo a glifo,
mundo de estúdio para reflexos, luzes, câmera, animação por quadros-chave e render.
"""
import math
import os
import time
from math import radians

import bpy
from mathutils import Vector

V, A = '', ''    # V.alt02 e A.alt01 da ITC Avant Garde


# ---------------------------------------------------------------- utilidades
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    return bpy.context.scene


def node(nt, kind, loc=(0, 0), **kw):
    n = nt.nodes.new(kind)
    n.location = loc
    for k, v in kw.items():
        setattr(n, k, v)
    return n


def sock(coll, ident):
    """Soquete pelo identificador (o nó Mix tem vários soquetes chamados 'A'/'B'/'Result')."""
    for s in coll:
        if s.identifier == ident:
            return s
    raise KeyError(ident)


def ramp_set(ramp, stops):
    cr = ramp.color_ramp
    while len(cr.elements) > len(stops):
        cr.elements.remove(cr.elements[-1])
    while len(cr.elements) < len(stops):
        cr.elements.new(0.5)
    for el, (pos, col) in zip(cr.elements, stops):
        el.position = pos
        el.color = (*col, 1) if len(col) == 3 else col


def empty(sc, name, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), mode='XYZ'):
    e = bpy.data.objects.new(name, None)
    sc.collection.objects.link(e)
    e.rotation_mode = mode
    e.location = loc
    e.rotation_euler = [radians(r) for r in rot]
    if parent:
        e.parent = parent
    return e


def anim(obj, path, keys, index=-1):
    """keys: [(quadro, valor, interpolacao, easing)]; a interpolação vale do quadro até o próximo."""
    for k in keys:
        f, val = k[0], k[1]
        if index >= 0:
            getattr(obj, path)[index] = val
        else:
            setattr(obj, path, val)
        obj.keyframe_insert(data_path=path, frame=f, index=index)
    ad = obj.animation_data
    if not ad or not ad.action:
        return
    for fc in ad.action.fcurves:
        if fc.data_path != path or (index >= 0 and fc.array_index != index):
            continue
        for kp in fc.keyframe_points:
            for k in keys:
                if abs(kp.co.x - k[0]) < 1e-3:
                    kp.interpolation = k[2] if len(k) > 2 else 'BEZIER'
                    if len(k) > 3:
                        kp.easing = k[3]


def anim_socket(nt_owner, socket, keys):
    """Anima o valor de um soquete de material (ex.: limiar de revelação)."""
    for k in keys:
        socket.default_value = k[1]
        socket.keyframe_insert('default_value', frame=k[0])
    ad = nt_owner.animation_data
    if ad and ad.action:
        for fc in ad.action.fcurves:
            for kp in fc.keyframe_points:
                for k in keys:
                    if abs(kp.co.x - k[0]) < 1e-3:
                        kp.interpolation = k[2] if len(k) > 2 else 'BEZIER'
                        if len(k) > 3:
                            kp.easing = k[3]


# ---------------------------------------------------------------- materiais
def mat_chrome(P, name='chrome'):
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
    ramp_set(ramp, P.get('chrome_ramp', [
        (0.00, (0.36, 0.39, 0.46)),
        (0.30, (0.82, 0.85, 0.92)),
        (0.46, (1.00, 1.00, 1.00)),
        (0.52, (0.30, 0.34, 0.45)),
        (0.64, (0.55, 0.59, 0.69)),
        (0.88, (0.93, 0.95, 0.99)),
        (1.00, (1.00, 1.00, 1.00)),
    ]))
    nt.links.new(add.outputs[0], ramp.inputs[0])
    sepn = node(nt, 'ShaderNodeSeparateXYZ', (-1000, -350))
    nt.links.new(tc.outputs['Normal'], sepn.inputs[0])
    absn = node(nt, 'ShaderNodeMath', (-800, -350), operation='ABSOLUTE')
    nt.links.new(sepn.outputs['Z'], absn.inputs[0])
    mix = node(nt, 'ShaderNodeMix', (-200, -100), data_type='RGBA')
    sock(mix.inputs, 'A_Color').default_value = (*P.get('chrome_side', (0.30, 0.32, 0.38)), 1)
    nt.links.new(absn.outputs[0], sock(mix.inputs, 'Factor_Float'))
    nt.links.new(ramp.outputs['Color'], sock(mix.inputs, 'B_Color'))
    if P.get('chrome_banded', True):
        nt.links.new(sock(mix.outputs, 'Result_Color'), bsdf.inputs['Base Color'])
    else:
        bsdf.inputs['Base Color'].default_value = (0.8, 0.8, 0.8, 1)
    bsdf.inputs['Metallic'].default_value = 1.0
    bsdf.inputs['Roughness'].default_value = P.get('chrome_rough', 0.12)
    return m


def mat_plastic(name, color=None, emit=0.25, rough=0.22, ref=None, width=1.0, rainbow=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes['Principled BSDF']
    if rainbow:
        tc = node(nt, 'ShaderNodeTexCoord', (-900, 0))
        tc.object = ref
        sep = node(nt, 'ShaderNodeSeparateXYZ', (-700, 0))
        nt.links.new(tc.outputs['Object'], sep.inputs[0])
        mr = node(nt, 'ShaderNodeMapRange', (-600, 0))
        mr.inputs['From Min'].default_value = 0
        mr.inputs['From Max'].default_value = width
        nt.links.new(sep.outputs['X'], mr.inputs['Value'])
        ramp = node(nt, 'ShaderNodeValToRGB', (-450, 0))
        ramp_set(ramp, RAINBOW)
        nt.links.new(mr.outputs['Result'], ramp.inputs[0])
        nt.links.new(ramp.outputs['Color'], bsdf.inputs['Base Color'])
        nt.links.new(ramp.outputs['Color'], bsdf.inputs['Emission Color'])
    else:
        bsdf.inputs['Base Color'].default_value = (*color, 1)
        bsdf.inputs['Emission Color'].default_value = (*color, 1)
    bsdf.inputs['Emission Strength'].default_value = emit
    bsdf.inputs['Roughness'].default_value = rough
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


RAINBOW = [
    (0.00, (1.00, 0.05, 0.10)),
    (0.18, (1.00, 0.45, 0.00)),
    (0.34, (1.00, 0.90, 0.00)),
    (0.50, (0.10, 0.85, 0.15)),
    (0.66, (0.00, 0.75, 1.00)),
    (0.82, (0.15, 0.20, 1.00)),
    (1.00, (0.85, 0.10, 1.00)),
]


# ---------------------------------------------------------------- texto
def text_obj(sc, name, body, font, size=1.0, extrude=0.14, bevel=0.014, mat=None, parent=None, offset=None):
    cu = bpy.data.curves.new(name, 'FONT')
    cu.body = body
    cu.font = font
    cu.size = size
    cu.extrude = extrude
    cu.bevel_depth = bevel
    cu.bevel_resolution = 3
    cu.offset = offset if offset is not None else -bevel * 0.6
    cu.align_x = 'LEFT'
    ob = bpy.data.objects.new(name, cu)
    sc.collection.objects.link(ob)
    if mat:
        cu.materials.append(mat)
    if parent:
        ob.parent = parent
    return ob


def glyph_line(sc, name, glyphs, font, size, extrude, bevel, mat, parent, mats=None, offset=None):
    """glyphs: [[ch, x(, tamanho_proprio)]]; com tamanho próprio, x já vem absoluto."""
    line = empty(sc, name, parent=parent)
    objs = []
    for j, g in enumerate(glyphs):
        ch, x = g[0], g[1]
        gs = g[2] if len(g) > 2 else None
        if ch == ' ':
            continue
        s = gs or size
        ob = text_obj(sc, f'{name}_{j}', ch, font, size=s, extrude=extrude * s / size, bevel=bevel,
                      mat=(mats[j] if mats else mat), parent=line, offset=offset)
        ob.location = (x if gs else x * size, 0, 0)
        objs.append(ob)
    return line, objs


def build_logo(sc, P, font):
    """VAN / GUAR / DA cromado. Retorna (root, stand, [(empty_linha, objs)], chrome)."""
    chrome = mat_chrome(P)
    root = empty(sc, 'root', rot=P.get('root_rot', (-12, 0, 24)))
    stand = empty(sc, 'stand', parent=root, rot=(90, 0, P.get('tilt', 18)), mode='ZXY')
    LS = P.get('line_spacing', 0.80)
    L = P['lines']
    w = [l['width'] for l in L]
    xs = [P.get('van_x', 0.06), 0.0, w[1] - w[2] + P.get('da_dx', 0.02)]
    minx = min(xs)
    maxx = max(x + wi for x, wi in zip(xs, w))
    cx, cy = (minx + maxx) / 2, LS * 0.15
    lines = []
    for i, l in enumerate(L):
        e, objs = glyph_line(sc, f'L{i}', l['glyphs'], font, 1.0, P.get('extrude', 0.14), 0.014, chrome, stand)
        e.location = (xs[i] - cx, LS * (1 - i) - cy, 0)
        lines.append((e, objs))
    return root, stand, lines, chrome


def build_word(sc, P, font, stand):
    """Palavra colorida atravessada (como ESPORTE/VERÃO em 2004), com halo de brilho opcional."""
    word = P['word']
    went = empty(sc, 'word', parent=stand)
    ww = word['width']
    cor = P.get('word_color')
    if cor == 'rainbow' or cor is None:
        mat = mat_plastic('word', emit=P.get('word_emit', 0.25), ref=went, width=ww, rainbow=True)
        mats = None
    elif isinstance(cor[0], (list, tuple)):          # uma cor por letra (como AGENDA)
        mat = None
        mats = [mat_plastic(f'wl{i}', tuple(c), emit=P.get('word_emit', 0.25)) for i, c in enumerate(cor)]
    else:
        mat = mat_plastic('word', tuple(cor), emit=P.get('word_emit', 0.25))
        mats = None
    _, objs = glyph_line(sc, 'W', word['glyphs'], font, 1.0, P.get('word_extrude', 0.10), 0.010, mat, went, mats=mats)
    glow = []
    if P.get('glow_color'):
        gmat = mat_emit('halo', tuple(P['glow_color']), P.get('glow_power', 6.0))
        _, glow = glyph_line(sc, 'H', word['glyphs'], font, 1.0, 0.02, 0.0, gmat, went,
                             offset=P.get('glow_offset', 0.028))
        for g in glow:
            g.location.z -= P.get('word_extrude', 0.10) + 0.03
    wx, wy = P.get('word_pos', (0.55, -0.06))
    ang = radians(P.get('word_rot', 5))
    went.location = (wx - math.cos(ang) * ww / 2, wy - math.sin(ang) * ww / 2, P.get('word_z', 0.42))
    went.rotation_euler = (0, 0, ang)
    return went, objs, glow


# ---------------------------------------------------------------- mundo, luzes, câmera
def world_studio(sc, P):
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
    ramp_set(ramp, P.get('env_ramp', [
        (0.00, (0.03, 0.03, 0.04)),
        (0.46, (0.22, 0.24, 0.30)),
        (0.50, (0.01, 0.01, 0.02)),
        (0.53, (0.55, 0.62, 0.80)),
        (0.75, (1.40, 1.50, 1.75)),
        (1.00, (2.20, 2.25, 2.50)),
    ]))
    nt.links.new(mr.outputs['Result'], ramp.inputs[0])
    env = node(nt, 'ShaderNodeBackground', (0, 80))
    nt.links.new(ramp.outputs['Color'], env.inputs['Color'])
    env.inputs['Strength'].default_value = P.get('env_strength', 1.2)
    bg = node(nt, 'ShaderNodeBackground', (0, -80))
    bg.inputs['Color'].default_value = (*P.get('bg_color', (0, 0, 0)), 1)
    lp = node(nt, 'ShaderNodeLightPath', (0, 300))
    mix = node(nt, 'ShaderNodeMixShader', (300, 0))
    nt.links.new(lp.outputs['Is Camera Ray'], mix.inputs['Fac'])
    nt.links.new(env.outputs[0], mix.inputs[1])
    nt.links.new(bg.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs['Surface'])
    return world


def bg_glow(sc, P, color=(0.06, 0.12, 0.32), loc=(0, 9, 0)):
    bpy.ops.mesh.primitive_plane_add(size=60, location=loc, rotation=(radians(90), 0, 0))
    pl = bpy.context.active_object
    m = bpy.data.materials.new('bgglow')
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    o2 = node(nt, 'ShaderNodeOutputMaterial', (600, 0))
    em = node(nt, 'ShaderNodeEmission', (400, 0))
    tcp = node(nt, 'ShaderNodeTexCoord', (-600, 0))
    grad = node(nt, 'ShaderNodeTexGradient', (-200, 0), gradient_type='SPHERICAL')
    mp = node(nt, 'ShaderNodeMapping', (-400, 0))
    s = P.get('glow_scale', 3.2)
    mp.inputs['Scale'].default_value = (s, s, s)
    nt.links.new(tcp.outputs['Object'], mp.inputs['Vector'])
    nt.links.new(mp.outputs['Vector'], grad.inputs['Vector'])
    rp = node(nt, 'ShaderNodeValToRGB', (100, 0))
    c = P.get('glow_bg_color', color)
    ramp_set(rp, [(0.0, (0, 0, 0)), (0.55, tuple(x / 6 for x in c)), (1.0, tuple(c))])
    nt.links.new(grad.outputs['Fac'], rp.inputs[0])
    nt.links.new(rp.outputs['Color'], em.inputs['Color'])
    em.inputs['Strength'].default_value = P.get('glow_strength', 0.8)
    nt.links.new(em.outputs[0], o2.inputs['Surface'])
    pl.data.materials.append(m)
    return pl


def area(sc, name, loc, rot, energy, size, color=(1, 1, 1), size_y=None):
    L = bpy.data.lights.new(name, 'AREA')
    L.energy = energy
    if size_y:
        L.shape = 'RECTANGLE'
        L.size = size
        L.size_y = size_y
    else:
        L.size = size
    L.color = color
    ob = bpy.data.objects.new(name, L)
    sc.collection.objects.link(ob)
    ob.location = loc
    ob.rotation_euler = [radians(r) for r in rot]
    return ob


def studio_lights(sc, P):
    return {
        'key': area(sc, 'key', (-5, -6, 6), (55, 0, -40), P.get('key', 900), 5),
        'rim': area(sc, 'rim', (6, 2, 3), (70, 0, 110), P.get('rim', 700), 3, (0.75, 0.85, 1.0)),
        'fill': area(sc, 'fill', (2, -7, -3), (110, 0, 15), P.get('fill', 250), 6, (0.8, 0.85, 1.0)),
    }


def glint(sc, P, f0, f1, x0=-7.0, x1=7.0, energy=2500):
    """Faixa de luz que varre o cromo (o "brilho passando" das vinhetas)."""
    g = area(sc, 'glint', (x0, -3.2, 0.5), (90, 0, -18), 0, 0.25, (1, 0.97, 0.92), size_y=14)
    anim(g, 'location', [(f0, Vector((x0, -3.2, 0.5)), 'SINE', 'EASE_IN_OUT'), (f1, Vector((x1, -3.2, 0.5)))])
    anim(g.data, 'energy', [(f0 - 1, 0.0, 'LINEAR'), (f0 + 2, energy, 'LINEAR'), (f1 - 3, energy, 'LINEAR'), (f1, 0.0)])
    return g


def camera(sc, P):
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.location = P.get('cam_loc', (-0.12, -8.3, 0.1))
    cam.rotation_euler = [radians(r) for r in P.get('cam_rot', (90, 0, 0))]
    cam.data.lens = P.get('lens', 50)
    return cam


def deg(v):
    return Vector([radians(x) for x in v])


# ---------------------------------------------------------------- render
def render_setup(sc, P):
    r = sc.render
    r.engine = 'BLENDER_EEVEE'
    r.resolution_x, r.resolution_y = P.get('res', (1920, 1080))
    r.resolution_percentage = P.get('pct', 100)
    r.fps = P.get('fps', 30)
    ee = sc.eevee
    ee.taa_render_samples = P.get('samples', 16)
    ee.use_ssr = True
    ee.use_gtao = True
    ee.use_bloom = True
    ee.bloom_threshold = P.get('bloom_threshold', 0.85)
    ee.bloom_intensity = P.get('bloom_intensity', 0.06)
    ee.bloom_radius = P.get('bloom_radius', 6.0)
    ee.use_soft_shadows = True
    ee.use_motion_blur = P.get('motion_blur', True)
    ee.motion_blur_shutter = P.get('shutter', 0.5)
    sc.view_settings.view_transform = P.get('view', 'Standard')
    sc.view_settings.look = P.get('look', 'None')
    sc.view_settings.exposure = P.get('exposure', -0.5)
    r.image_settings.file_format = 'PNG'
    r.image_settings.color_mode = 'RGB'
    r.image_settings.compression = 15
    r.use_overwrite = False          # retomável: pula quadros já renderizados
    r.use_placeholder = True


def render_anim(sc, P, out_dir, f0, f1):
    os.makedirs(out_dir, exist_ok=True)
    sc.frame_start, sc.frame_end = f0, f1
    sc.render.filepath = os.path.join(out_dir, 'f_')
    t0 = [time.time()]
    total = f1 - f0 + 1

    def post(scene, *a):
        dt = time.time() - t0[0]
        t0[0] = time.time()
        print(f'QUADRO {scene.frame_current - f0 + 1}/{total} {dt:.1f}s', flush=True)

    bpy.app.handlers.render_post.append(post)
    bpy.ops.render.render(animation=True)
    print('CENA_OK', out_dir, flush=True)


def render_still(sc, path, frame=None):
    if frame is not None:
        sc.frame_set(frame)
    sc.render.filepath = path
    sc.render.use_overwrite = True
    bpy.ops.render.render(write_still=True)
    print('OK', path, flush=True)
