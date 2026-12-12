"""Cenas animadas do vídeo de apresentação (Blender 4.0, Eevee).

uso: blender -b --factory-startup -P cena.py -- spec.json [--still quadro saida.png]

tipos: logo (montagem da abertura), titulo (vinheta-título de módulo / remake),
       aramado (texto em aramado vira cromo), parede (parede de telas),
       final (V arco-íris de encerramento)
"""
import json
import math
import os
import sys
from math import radians

import bpy
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:]
P = json.load(open(args[0]))
sys.path.insert(0, P['lib_dir'])
import vsa_lib as L  # noqa: E402

sc = L.reset()
font_b = bpy.data.fonts.load(os.path.join(P['assets'], 'AvantGardeBold.ttf'))
font_d = bpy.data.fonts.load(os.path.join(P['assets'], 'AvantGardeDemi.ttf'))
N = P['frames']


def comum(glow=True):
    L.world_studio(sc, P)
    if glow and P.get('glow_bg', True):
        L.bg_glow(sc, P)
    luzes = L.studio_lights(sc, P)
    cam = L.camera(sc, P)
    L.render_setup(sc, P)
    return luzes, cam


def mover_camera(cam, f_fim):
    c1 = Vector(P['cam_loc'])
    r1 = L.deg(P.get('cam_rot', (90, 0, 0)))
    c0 = c1 + Vector(P.get('cam_start_off', (0, 0, 0)))
    r0 = r1 + L.deg(P.get('cam_start_rot', (0, 0, 0)))
    L.anim(cam, 'location', [(0, c0, 'CUBIC', 'EASE_OUT'), (f_fim, c1, 'LINEAR'),
                             (N, c1 + Vector(P.get('drift', (0.1, 0.3, 0.0))))])
    L.anim(cam, 'rotation_euler', [(0, r0, 'CUBIC', 'EASE_OUT'), (f_fim, r1, 'LINEAR'),
                                   (N, r1 + L.deg(P.get('drift_rot', (0, 0, -1.0))))])


def entrar_palavra(went, wobjs, f0, f1):
    fin = went.location.copy()
    ang = went.rotation_euler.z
    d = Vector((math.cos(ang), math.sin(ang), 0))
    lado = P.get('word_from', -1)
    L.anim(went, 'location', [(f0, fin + d * P.get('word_dist', 7.0) * lado + Vector((0, 0, 1.2)), 'BACK', 'EASE_OUT'),
                              (f1, fin)])
    L.anim(went, 'rotation_euler', [(f0, Vector((radians(P.get('word_flip', -70)), 0, ang)), 'BACK', 'EASE_OUT'),
                                    (f1, Vector((0, 0, ang)))])
    # letras maiores (o "R" de ESPORTE, o "AI" de STUDIO AI) entram com um salto de escala
    for o in wobjs:
        if o.data.size > P.get('big_threshold', 9):
            L.anim(o, 'scale', [(f1 - 8, Vector((0.01, 0.01, 0.01)), 'BACK', 'EASE_OUT'), (f1 + 8, Vector((1, 1, 1)))])


# ---------------------------------------------------------------- abertura
def cena_logo():
    root, stand, lines, chrome = L.build_logo(sc, P, font_b)
    went, wobjs, glow = L.build_word(sc, P, font_b, stand)
    luzes, cam = comum()
    E = P.get('entradas', [
        {'off': (-3.5, 2.8, 5.0), 'rot': (0, -95, 25), 'f': (0, 34)},
        {'off': (6.0, -0.5, -2.0), 'rot': (85, 0, -20), 'f': (8, 42)},
        {'off': (2.5, -3.5, 6.0), 'rot': (0, 110, -30), 'f': (16, 50)},
    ])
    for (e, objs), en in zip(lines, E):
        fin = e.location.copy()
        f0, f1 = en['f']
        L.anim(e, 'location', [(f0, fin + Vector(en['off']), 'EXPO', 'EASE_OUT'), (f1, fin)])
        L.anim(e, 'rotation_euler', [(f0, L.deg(en['rot']), 'EXPO', 'EASE_OUT'), (f1, Vector((0, 0, 0)))])
    entrar_palavra(went, wobjs, *P.get('word_f', (52, 80)))
    mover_camera(cam, P.get('cam_f', 96))
    L.glint(sc, P, *P.get('glint_f', (86, 122)))


# ---------------------------------------------------------------- vinheta-título
def cena_titulo():
    root, stand, lines, chrome = L.build_logo(sc, P, font_b)
    went, wobjs, glow = L.build_word(sc, P, font_b, stand)
    luzes, cam = comum()
    # o logotipo "assenta" girando um pouco no próprio plano
    st = P.get('settle', 6)
    if st:
        r_fin = stand.rotation_euler.copy()
        r_ini = r_fin.copy()
        r_ini.z += radians(st)
        L.anim(stand, 'rotation_euler', [(0, r_ini, 'CUBIC', 'EASE_OUT'), (P.get('cam_f', 40), r_fin)])
    entrar_palavra(went, wobjs, *P.get('word_f', (2, 24)))
    mover_camera(cam, P.get('cam_f', 40))
    L.glint(sc, P, *P.get('glint_f', (24, 54)))


# ---------------------------------------------------------------- aramado → cromo
def material_revelacao(base, limiar_inicial, inverso=False):
    """Mistura o material com transparente conforme a posição X no mundo (varredura)."""
    m = base
    m.blend_method = 'CLIP'
    m.shadow_method = 'CLIP'
    nt = m.node_tree
    out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL')
    shader = out.inputs['Surface'].links[0].from_socket
    geo = L.node(nt, 'ShaderNodeNewGeometry', (-600, 600))
    sep = L.node(nt, 'ShaderNodeSeparateXYZ', (-400, 600))
    nt.links.new(geo.outputs['Position'], sep.inputs[0])
    val = L.node(nt, 'ShaderNodeValue', (-400, 450))
    val.outputs[0].default_value = limiar_inicial
    cmp = L.node(nt, 'ShaderNodeMath', (-200, 600), operation='GREATER_THAN')
    nt.links.new(sep.outputs['X'], cmp.inputs[0])
    nt.links.new(val.outputs[0], cmp.inputs[1])
    tr = L.node(nt, 'ShaderNodeBsdfTransparent', (0, 400))
    mix = L.node(nt, 'ShaderNodeMixShader', (200, 300))
    nt.links.new(cmp.outputs[0], mix.inputs['Fac'])
    if inverso:      # visível onde X > limiar (o aramado fica à direita da varredura)
        nt.links.new(tr.outputs[0], mix.inputs[1])
        nt.links.new(shader, mix.inputs[2])
    else:            # visível onde X <= limiar (o cromo fica à esquerda)
        nt.links.new(shader, mix.inputs[1])
        nt.links.new(tr.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs['Surface'])
    return val


def cena_aramado():
    root = L.empty(sc, 'root')
    stand = L.empty(sc, 'stand', parent=root, rot=(90, 0, 0))
    chrome = L.mat_chrome(P)
    linha = P['line']
    s = P.get('size', 1.0)
    w = linha['width'] * s
    e1, solidos = L.glyph_line(sc, 'C', linha['glyphs'], font_b, s, 0.16, 0.014, chrome, stand)
    e1.location = (-w / 2, -0.28 * s, 0)
    wire_m = L.mat_emit('wire', (0.15, 0.85, 1.0), 2.5)
    e2, fios = L.glyph_line(sc, 'F', linha['glyphs'], font_b, s, 0.16, 0.014, wire_m, stand)
    e2.location = (-w / 2, -0.28 * s, 0)
    bpy.context.view_layer.update()
    for ob in fios:
        bpy.context.view_layer.objects.active = ob
        for o in bpy.context.view_layer.objects:
            o.select_set(False)
        ob.select_set(True)
        bpy.ops.object.convert(target='MESH')
        md = ob.modifiers.new('wire', 'WIREFRAME')
        md.thickness = P.get('wire_thick', 0.008)
        md.use_even_offset = False
        md.use_relative_offset = False
        md.use_replace = True
    luzes, cam = comum()
    x0, x1 = -w / 2 - 0.6, w / 2 + 0.6
    v1 = material_revelacao(chrome, x0)
    v2 = material_revelacao(wire_m, x0, inverso=True)
    f0, f1 = P.get('reveal_f', (24, 84))
    for mat, v in ((chrome, v1), (wire_m, v2)):
        L.anim_socket(mat.node_tree, v.outputs[0], [(f0, x0, 'SINE', 'EASE_IN_OUT'), (f1, x1)])
    L.anim(root, 'rotation_euler', [(0, L.deg((0, 0, P.get('turn0', -28))), 'LINEAR'),
                                    (N, L.deg((0, 0, P.get('turn1', 18))))])
    mover_camera(cam, N)
    L.glint(sc, P, *P.get('glint_f', (84, 114)))


# ---------------------------------------------------------------- parede de telas
def cena_parede():
    world = L.world_studio(sc, P)
    L.bg_glow(sc, P, loc=(0, 22, 0))
    cam = L.camera(sc, P)
    L.render_setup(sc, P)
    img = bpy.data.images.load(P['atlas'])
    img.source = 'MOVIE'
    cols, rows = P['atlas_grid']
    n_tiles = cols * rows
    mats = []
    for t in range(n_tiles):
        m = bpy.data.materials.new(f'tela{t}')
        m.use_nodes = True
        nt = m.node_tree
        for n in list(nt.nodes):
            nt.nodes.remove(n)
        out = L.node(nt, 'ShaderNodeOutputMaterial', (600, 0))
        em = L.node(nt, 'ShaderNodeEmission', (400, 0))
        tex = L.node(nt, 'ShaderNodeTexImage', (100, 0))
        tex.image = img
        tex.image_user.frame_duration = P['atlas_frames']
        tex.image_user.frame_start = 0
        tex.image_user.frame_offset = (t * 17) % max(1, P['atlas_frames'] - N - 1)
        tex.image_user.use_auto_refresh = True
        tex.image_user.use_cyclic = True
        tc = L.node(nt, 'ShaderNodeTexCoord', (-400, 0))
        mp = L.node(nt, 'ShaderNodeMapping', (-200, 0))
        c, r = t % cols, t // cols
        mp.inputs['Scale'].default_value = (1 / cols, 1 / rows, 1)
        mp.inputs['Location'].default_value = (c / cols, (rows - 1 - r) / rows, 0)
        nt.links.new(tc.outputs['UV'], mp.inputs['Vector'])
        nt.links.new(mp.outputs['Vector'], tex.inputs['Vector'])
        nt.links.new(tex.outputs['Color'], em.inputs['Color'])
        em.inputs['Strength'].default_value = P.get('tela_brilho', 1.6)
        nt.links.new(em.outputs[0], out.inputs['Surface'])
        mats.append(m)
    moldura = L.mat_chrome(P, 'moldura')
    R, linhas, colunas = P.get('raio', 9.0), P.get('linhas', 5), P.get('colunas', 11)
    tw, th, gap = 1.6, 1.2, 0.14
    passo_ang = (tw + gap) / R
    k = 0
    for i in range(linhas):
        z = (i - (linhas - 1) / 2) * (th + gap)
        for j in range(colunas):
            a = (j - (colunas - 1) / 2) * passo_ang
            x, y = R * math.sin(a), R * (math.cos(a) - 1)
            bpy.ops.mesh.primitive_plane_add(size=1, location=(x, y, z), rotation=(radians(90), 0, -a))
            tela = bpy.context.active_object
            tela.scale = (tw, th, 1)
            tela.data.materials.append(mats[(i * 5 + j * 3) % n_tiles])
            bpy.ops.mesh.primitive_cube_add(size=1, location=(x + 0.06 * math.sin(a), y + 0.06 * math.cos(a), z),
                                            rotation=(radians(90), 0, -a))
            mold = bpy.context.active_object
            mold.scale = (tw + 0.08, th + 0.08, 0.06)
            mold.data.materials.append(moldura)
            k += 1
    # piso preto brilhante para refletir as telas
    bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 0, -(linhas / 2) * (th + gap) - 0.25))
    piso = bpy.context.active_object
    pm = bpy.data.materials.new('piso')
    pm.use_nodes = True
    b = pm.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (0.01, 0.01, 0.015, 1)
    b.inputs['Metallic'].default_value = 0.6
    b.inputs['Roughness'].default_value = 0.18
    piso.data.materials.append(pm)
    L.area(sc, 'topo', (0, -4, 8), (20, 0, 0), 300, 10, (0.7, 0.8, 1.0))
    c_ini, c_fim = Vector(P['cam_from']), Vector(P['cam_to'])
    r_ini, r_fim = L.deg(P['rot_from']), L.deg(P['rot_to'])
    L.anim(cam, 'location', [(0, c_ini, 'SINE', 'EASE_IN'), (N, c_fim)])
    L.anim(cam, 'rotation_euler', [(0, r_ini, 'SINE', 'EASE_IN'), (N, r_fim)])
    L.anim(cam.data, 'lens', [(0, P.get('lens0', 28.0), 'SINE', 'EASE_IN'), (N, P.get('lens1', 40.0))])


# ---------------------------------------------------------------- V arco-íris final
def faixa(nome, pts, mat, segs=40):
    """Quadrilátero subdividido (para curvar com o modificador de dobra)."""
    import bmesh
    me = bpy.data.meshes.new(nome)
    bm = bmesh.new()
    (a, b, c, d) = [Vector(p) for p in pts]       # a-b embaixo, d-c em cima
    grade = []
    for i in range(segs + 1):
        t = i / segs
        p0, p1 = a.lerp(d, t), b.lerp(c, t)
        lin = []
        for j in range(segs + 1):
            u = j / segs
            lin.append(bm.verts.new(p0.lerp(p1, u)))
        grade.append(lin)
    for i in range(segs):
        for j in range(segs):
            bm.faces.new((grade[i][j], grade[i][j + 1], grade[i + 1][j + 1], grade[i + 1][j]))
    uv = bm.loops.layers.uv.new()
    for f in bm.faces:
        for lp in f.loops:
            v = lp.vert.co
            lp[uv].uv = ((v.x + 3) / 6, (v.z + 2) / 4)
    bm.to_mesh(me)
    bm.free()
    for poly in me.polygons:
        poly.use_smooth = True
    ob = bpy.data.objects.new(nome, me)
    sc.collection.objects.link(ob)
    ob.data.materials.append(mat)
    return ob


def mat_arco_iris_vertical(nome):
    m = bpy.data.materials.new(nome)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    tc = L.node(nt, 'ShaderNodeTexCoord', (-900, 0))
    sep = L.node(nt, 'ShaderNodeSeparateXYZ', (-700, 0))
    nt.links.new(tc.outputs['Generated'], sep.inputs[0])
    ramp = L.node(nt, 'ShaderNodeValToRGB', (-450, 0))
    L.ramp_set(ramp, L.RAINBOW)
    nt.links.new(sep.outputs['Z'], ramp.inputs[0])
    nt.links.new(ramp.outputs['Color'], b.inputs['Base Color'])
    nt.links.new(ramp.outputs['Color'], b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = P.get('v_emit', 1.4)
    b.inputs['Roughness'].default_value = 0.2
    b.inputs['Coat Weight'].default_value = 1.0
    return m


def cena_final():
    luzes, cam = comum()
    raiz = L.empty(sc, 'raiz')
    banda_m = L.mat_chrome(dict(P, chrome_rough=0.22), 'banda')
    H, W = 2.4, 5.0
    banda = faixa('banda', [(-W / 2, 0, -H / 2), (W / 2, 0, -H / 2), (W / 2, 0, H / 2), (-W / 2, 0, H / 2)], banda_m)
    sol = banda.modifiers.new('esp', 'SOLIDIFY')
    sol.thickness = 0.06
    arco = mat_arco_iris_vertical('arco')
    lw = 0.62
    esq = faixa('v_esq', [(-0.36, -0.035, -H / 2), (-0.36 + lw, -0.035, -H / 2),
                          (-2.05 + lw, -0.035, H / 2), (-2.05, -0.035, H / 2)], arco)
    dir_ = faixa('v_dir', [(0.36 - lw, -0.035, -H / 2), (0.36, -0.035, -H / 2),
                           (2.05, -0.035, H / 2), (2.05 - lw, -0.035, H / 2)], arco)
    for ob in (banda, esq, dir_):
        ob.parent = raiz
        bd = ob.modifiers.new('dobra', 'SIMPLE_DEFORM')
        bd.deform_method = 'BEND'
        bd.deform_axis = 'Z'
        bd.angle = radians(P.get('dobra', -75))
    raiz.location = (0, 0, 0.75)
    raiz.scale = [P.get('escala_v', 0.62)] * 3
    # nome embaixo
    txt = L.empty(sc, 'txt')
    stand = L.empty(sc, 'stand_t', parent=txt, rot=(90, 0, 0))
    chrome = L.mat_chrome(P)
    l1 = P['line']
    s1 = P.get('size1', 0.62)
    e1, _ = L.glyph_line(sc, 'N', l1['glyphs'], font_b, s1, 0.10, 0.012, chrome, stand)
    e1.location = (-l1['width'] * s1 / 2, 0, 0)
    l2 = P['line2']
    s2 = P.get('size2', 0.34)
    rb = None
    went2 = L.empty(sc, 'w2', parent=stand)
    rb = L.mat_plastic('rb2', emit=0.5, ref=went2, width=l2['width'] * s2, rainbow=True)
    e2, _ = L.glyph_line(sc, 'S', l2['glyphs'], font_b, s2, 0.06, 0.008, rb, went2)
    went2.location = (-l2['width'] * s2 / 2, -0.52, 0)
    txt.location = (0, -0.4, -1.25)
    # animação: banda gira para a frente, V "desenha", nome sobe
    L.anim(raiz, 'rotation_euler', [(0, L.deg((-20, 0, 75)), 'EXPO', 'EASE_OUT'), (60, L.deg((0, 0, 0)))])
    L.anim(raiz, 'location', [(0, Vector((2.5, 6.0, 1.6)), 'EXPO', 'EASE_OUT'), (60, Vector((0, 0, P.get('v_z', 0.55))))])
    for ob, f in ((esq, 18), (dir_, 26)):
        L.anim(ob, 'scale', [(f, Vector((1, 1, 0.001)), 'CUBIC', 'EASE_OUT'), (f + 30, Vector((1, 1, 1)))])
    L.anim(txt, 'location', [(48, Vector((0, -0.4, -2.4)), 'EXPO', 'EASE_OUT'), (80, Vector((0, -0.4, -1.25)))])
    L.anim(txt, 'scale', [(48, Vector((0.6, 0.6, 0.6)), 'EXPO', 'EASE_OUT'), (80, Vector((1, 1, 1)))])
    mover_camera(cam, P.get('cam_f', 100))
    L.glint(sc, P, *P.get('glint_f', (96, 136)))


{'logo': cena_logo, 'titulo': cena_titulo, 'aramado': cena_aramado,
 'parede': cena_parede, 'final': cena_final}[P['tipo']]()

if '--still' in args:
    i = args.index('--still')
    L.render_still(sc, args[i + 2], int(args[i + 1]))
elif '--blend' in args:
    bpy.ops.wm.save_as_mainfile(filepath=args[args.index('--blend') + 1])
else:
    L.render_anim(sc, P, P['out_dir'], 0, N - 1)
