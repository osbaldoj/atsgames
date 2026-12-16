"""Rebuild the studio set with blender -b -t 6 -P arcade/classics/board-covers.py -- [ids].
Source geometry only. Run from repository root; review renders before replacing artwork.
"""
import json
import sys
from math import atan2, hypot, pi, sin, cos
from pathlib import Path
import bpy
from mathutils import Vector

OUT = Path("arcade-results/board-art").resolve()
OUT.mkdir(parents=True, exist_ok=True)
catalog = json.loads(Path("arcade/classics/catalog.json").read_text())
boards = [r[0] for r in catalog if r[1] == "board" and r[0] != "chess"]


def paint(rgb, metal=0, roughness=.24):
    material = bpy.data.materials.new(rgb)
    if not material.use_nodes:
        material.use_nodes = True
    shader = material.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*[v/255 for v in bytes.fromhex(rgb)], 1)
    shader.inputs["Metallic"].default_value = metal
    shader.inputs["Roughness"].default_value = roughness
    return material


def finish(m, size, bevel=0):
    obj = bpy.context.object
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(m)
    if bevel:
        mod = obj.modifiers.new("Edge", "BEVEL")
        mod.width = bevel
        mod.segments = 4
        mod.harden_normals = True
        obj.modifiers.new("Normals", "WEIGHTED_NORMAL")
    return obj


def box(x, y, z, w, d, h, m, b=.03):
    bpy.ops.mesh.primitive_cube_add(location=(x, y, z))
    return finish(m, (w, d, h), b)


def disk(x, y, z, r, h, m, b=.03):
    bpy.ops.mesh.primitive_cylinder_add(vertices=64, location=(x, y, z))
    return finish(m, (2*r, 2*r, h), b)


def stone(x, y, z, r, h, m):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, location=(x, y, z))
    obj = finish(m, (2*r, 2*r, h))
    for f in obj.data.polygons:
        f.use_smooth = True


def ring(x, y, z, r, width, m):
    bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=width,
                                    major_segments=64, location=(x, y, z))
    bpy.context.object.data.materials.append(m)


def line(x, y, a, b, m, width=.032, h=.018):
    beam = box((x+a)/2, (y+b)/2, h/2, hypot(a-x, b-y)+width, width, h, m, width/4)
    beam.rotation_euler.z = atan2(b-y, a-x)


def frame(w, d, m):
    box(0, 0, -.26, w+.46, d+.46, .38, dark, .10)
    box(0, 0, -.09, w+.43, d+.43, .06, gold)
    box(0, 0, -.05, w+.34, d+.34, .085, dark)
    box(0, 0, -.032, w, d, .064, m)


def token(x, y, m, z=0):
    disk(x,y,z+.19,.43,.35,m,.074)
    ring(x,y,z+.19,.428,.014,gold)
    ring(x,y,z+.36,.32,.023,gold)
    disk(x,y,z+.366,.26,.024,m,.01)


def squared(game):
    n = 7 if game == "tafl" else 8
    frame(n,n,dark)
    for i in range(n):
        for j in range(n):
            x,y = i-(n-1)/2, j-(n-1)/2
            m = teal if (i+j)%2 == 0 else ivory
            if game == "tafl":
                m = gold if abs(x*y)==9 or x==y==0 else teal
            box(x,y,-.017,.995,.995,.06,m,.011)
    if game == "draughts":
        for x,y in [(1.5,-.5),(-.5,-.5),(-2.5,1.5),(2.5,2.5),(-3.5,-1.5),(.5,2.5)]:
            token(x,y,ruby if y<=0 else dark)
        token(1.5,-.5,ruby,.35)
        token(1.5,-.5,ruby,.7)
    else:
        if game == "tafl":
            points = [(x,y,ivory if x*y==0 and abs(x+y)<=1 else dark)
                      for x in range(-3,4) for y in range(-3,4)
                      if (x==0) != (y==0)]
            disk(0,0,.51,.32,1,gold)
            for i in range(8):
                box(.28*cos(i*pi/4),.28*sin(i*pi/4),1.08,.12,.12,.24,gold)
            ring(0,0,.79,.32,.04,ruby)
        else:
            points = [(x*s,y*s,azure if s>0 else ruby) for s in [-1,1]
                      for x,y in [(3.5,3.5),(2.5,3.5),(3.5,2.5),(2.5,2.5),
                                  (1.5,1.5),(.5,-.5),(1.5,-.5)]]
        for x,y,m in points:
            disk(x,y,.10,.37,.18,m)
            stone(x,y,.31,.30,.54,m)
            ring(x,y,.486,.24,.035,gold)
            stone(x,y,.73,.255,.51,m)


def intersections(game):
    a,b = {"go":(4,4), "alquerque":(2,2), "fanorona":(4,2), "mill":(3,3)}[game]
    frame(2*a+1,2*b+1,wood if game=="go" else teal)
    if game == "mill":
        for i in [1,2,3]:
            for s in [-1,1]:
                line(-i,i*s,i,i*s,gold,.06)
                line(i*s,-i,i*s,i,gold,.06)
        for s in [-1,1]:
            line(0,s,0,3*s,gold,.06)
            line(s,0,3*s,0,gold,.06)
        pts = [(-3,0),(1,1),(2,0),(0,-2),(0,1),(1,0),(-2,2),(1,-1),(0,3),(-1,-1)]
    else:
        ink = dark if game=="go" else gold
        for i in range(-a,a+1):
            line(i,-b,i,b,ink)
        for j in range(-b,b+1):
            line(-a,j,a,j,ink)
        if game != "go":
            for i in range(-a,a):
                for j in range(-b,b):
                    s=(i+j)%2
                    line(i+s,j,i+1-s,j+1,gold)
        pts = [(1,0),(0,0),(2,0),(1,-1),(0,1),(-1,0),(-1,-1),(-2,1),
               (0,-1),(2,1),(1,1),(-2,-2),(-1,2),(2,2)]
        if game=="fanorona":
            pts = [(i,j) for i in range(-4,5) for j in [-2,-1,1,2]
                   if (i+j)%4 != 0]+[(1,0),(-2,0),(2,0)]
    for i,(x,y) in enumerate(pts):
        m = (dark if game in ["go","fanorona"] else ruby) if (y>0 if game=="fanorona" else i%2) else ivory
        if game in ["mill","fanorona"]:
            token(x,y,m)
        else:
            stone(x,y,.205,.455,.43,m)


def boxes(game):
    frame(6,6,teal)
    if game=="dots":
        for x,y,m in [(-1,0,ruby),(0,0,azure),(1,1,ruby),(0,-1,azure)]:
            box(x*1.7,y*1.7,.06,1.65,1.65,.12,m)
            for s in [-.85,.85]:
                line(x*1.7+s,y*1.7-.85,x*1.7+s,y*1.7+.85,m,.15,.26)
                line(x*1.7-.85,y*1.7+s,x*1.7+.85,y*1.7+s,m,.15,.26)
        for x in range(4):
            for y in range(4):
                stone((x-1.5)*1.7,(y-1.5)*1.7,.18,.21,.42,ivory)
    else:
        for s in [-1,1]:
            line(s,-3,s,3,gold,.056)
            line(-3,s,3,s,gold,.056)
        for x,y in [(-2,2),(0,0),(2,-2)]:
            for s in [-1,1]:
                line(x-.58,y-.58*s,x+.58,y+.58*s,ruby,.33,.36)
        for x,y in [(2,0),(0,2),(-2,-2)]:
            ring(x,y,.18,.61,.18,ivory)


def oware():
    frame(10.4,3.65,wood)
    for i in range(12):
        x,y = (i%6-2.5)*1.68, .88 if i<6 else -.88
        disk(x,y,.01,.748,.1,dark)
        ring(x,y,.085,.72,.065,gold)
        for j in range(1+i%5):
            angle = j*2*pi/(i%5+1)
            r = .43 if i%5 else 0
            stone(x+cos(angle)*r,y+sin(angle)*r,.24,.236,.41,[azure,ivory,ruby,gold][(j+i)%4])


def backgammon():
    frame(12,8,teal)
    box(0,0,.1,.24,8,.25,wood)
    for sign in [-1,1]:
        for i in range(12):
            x,y = i-5.5, sign*3.99
            mesh = bpy.data.meshes.new("Pip")
            mesh.from_pydata([(x-.45,y,.01),(x+.45,y,.01),(x,sign*.62,.01)],[],[(0,1,2)])
            ob = bpy.data.objects.new("Triangle",mesh)
            bpy.context.collection.objects.link(ob)
            mesh.materials.append(ivory if i%2 else ruby)
            for j in range({0:2,4:3,6:3,9:3,11:2}.get(i,0)):
                token(x,sign*(3.53-j*.89),dark if (i%2)==(sign>0) else ivory)
    for x,y in [(1.6,-.4),(2.4,.64)]:
        box(x,y,.46,.89,.89,.89,ivory,.12)
        for a in [-.21,.21]:
            for b in [-.21,.21]:
                disk(x+a,y+b,.905,.073,.012,dark)
        if y<0:
            disk(x,y,.905,.073,.012,dark)
        for a in [-.2,.2]:
            stone(x+a,y-.445,.46+a,.07,.14,dark)


def point(obj, target):
    obj.rotation_euler = (Vector(target)-obj.location).to_track_quat("-Z","Y").to_euler()


def studio(game):
    global gold, dark, ivory, ruby, azure, teal, wood
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.samples = 12
    sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = 1280,640
    sc.world = bpy.data.worlds.new("Dusk")
    sc.world.color = (.055,.075,.12)
    sc.view_settings.look = "AgX - Medium High Contrast"
    gold, dark, ivory = paint("e17919",.76), paint("04030a",.3), paint("ffd095")
    ruby, azure = paint("ac0604",.27), paint("024db0",.25)
    teal = paint({"dots":"041027","alquerque":"34131b","mill":"051137",
                  "halma":"06261a","fanorona":"063947"}.get(game,"031b20"),.2,.36)
    wood = paint("9e4515",.11,.4)
    box(0,0,-.65,70,70,.35,paint("020610",.08,.34))
    for pos, power, width, color in [
        ((-4,-3,7),850,5,(1,.72,.48)), ((3,5,4),1150,3,(1,.57,.23)),
        ((6,-3,4),530,4,(.47,.74,1)), ((-5,6,3),640,3,(.13,.72,1))]:
        bpy.ops.object.light_add(type="AREA",location=pos)
        light=bpy.context.object
        light.data.energy,light.data.size,light.data.color = power,width,color
        point(light,(0,0,0))
    focal = {"draughts":(1.05,-.35,.46),"tafl":(0,0,.52),
             "backgammon":(1.4,0,.26),"halma":(.72,-.2,.4)}.get(game,(.22,0,.2))
    height = {"mill":10,"dots":10,"three-in-row":11,"oware":8,"alquerque":8,
              "fanorona":7,"backgammon":7,"go":5,"draughts":4}.get(game,6)
    bpy.ops.object.camera_add(location=((3 if game in ["tafl","go","mill","oware"] else -3),-9,height))
    cam=sc.camera=bpy.context.object
    point(cam,focal)
    cam.data.lens = {"oware":44,"backgammon":52,"alquerque":60,"draughts":57,
                     "fanorona":48,"mill":54,"go":60}.get(game,56)
    cam.data.dof.use_dof=True
    cam.data.dof.focus_distance=(cam.location-Vector(focal)).length
    cam.data.dof.aperture_fstop=.32
    if game in ["draughts","tafl","halma"]:
        squared(game)
    elif game in ["dots","three-in-row"]:
        boxes(game)
    elif game=="oware":
        oware()
    elif game=="backgammon":
        backgammon()
    else:
        intersections(game)
    sc.render.image_settings.file_format = "WEBP"
    sc.render.image_settings.quality = 92
    sc.render.filepath=str(OUT/(game+"-cover.webp"))
    bpy.ops.render.render(write_still=True)


for name in (sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []) or boards:
    assert name in boards
    studio(name)
