"""Parametric forms in the plane of the orthographic camera, depth positive towards lens.
A hundred design units equal one Blender unit. All profiles are closed solids.
"""
from math import cos, sin, tau, pi, hypot
import bpy
from mathutils import Vector
from geometry import solid


class Workshop:
    def __init__(self, palette, center):
        self.p, self.c = palette, center

    def v(self, x, y, d):
        return ((x-self.c[0])/100, (self.c[1]-y)/100, d/100)

    def mesh(self, mat, sections, bevel=1.5, smooth=False):
        solid(self.p[mat], [[self.v(*p) for p in ring] for ring in sections], bevel/100)
        obj = bpy.context.collection.objects[-1]
        if smooth:
            for poly in obj.data.polygons[2:]:
                poly.use_smooth = True

    def panel(self, mat, outline, front, depth=10, bevel=1.5, slope=(0,0)):
        x0,y0 = outline[0]
        self.mesh(mat, [[(x,y,z+slope[0]*(x-x0)+slope[1]*(y-y0)) for x,y in outline]
                        for z in (front-depth,front)], bevel)

    def loft(self, mat, sections, bevel=1.5, folds=0, n=32):
        # y, horizontal centre, half width, depth centre and depth radius.
        rings=[]
        for j,(y,x,w,d,r) in enumerate(sections):
            ring=[]
            for i in range(n):
                t = i*tau/n
                k = 1+folds*(cos(t*9+j*.63)+.5*sin(t*5-j))
                ring.append((x+w*cos(t)*k,y+folds*w*sin(3*t+j),d+r*sin(t)*k))
            rings.append(ring)
        self.mesh(mat,rings,bevel,True)

    def oval(self, mat, x, y, d, w, h, r, angle=0, n=24):
        rings=[]
        for j in range(13):
            phi = (j/12-.5)*3.11
            ring=[]
            for i in range(n):
                t=i*tau/n
                a,b=w*cos(phi)*cos(t),h*cos(phi)*sin(t)
                ring.append((x+a*cos(angle)-b*sin(angle),y+a*sin(angle)+b*cos(angle),d+r*sin(phi)))
            rings.append(ring)
        self.mesh(mat,rings,0,True)

    def stud(self, x, y, d, size=4, mat='brass'):
        self.oval(mat,x,y,d,size,size,size*.8,n=10)

    def rod(self, mat, a, b, r, end=None, bevel=.7, n=16):
        a,b = Vector(a),Vector(b)
        w = (b-a).normalized()
        u = w.orthogonal().normalized()
        v = w.cross(u).normalized()
        self.mesh(mat,[[p+s*(cos(t*tau/n)*u+sin(t*tau/n)*v) for t in range(n)]
                       for p,s in [(a,r),(b,r if end is None else end)]],bevel,True)

    def tube(self, mat, pts, radius, loop=False):
        path = bpy.data.curves.new(mat,'CURVE')
        path.dimensions = '3D'
        path.resolution_u = 7
        path.bevel_resolution = 2
        path.bevel_depth = radius/100
        path.use_fill_caps = True
        spline = path.splines.new('BEZIER')
        spline.bezier_points.add(len(pts)-1)
        for ctrl, p in zip(spline.bezier_points,pts):
            ctrl.co=self.v(*p)
            ctrl.handle_left_type=ctrl.handle_right_type='AUTO'
        spline.use_cyclic_u=loop
        obj=bpy.data.objects.new(mat,path)
        path.materials.append(self.p[mat])
        bpy.context.collection.objects.link(obj)
        return path

    def hose(self, points, r):
        # Sample the path for the corrugation, including bends in the depth axis.
        path=self.tube('iron',points,r)
        from mathutils.geometry import interpolate_bezier
        pts=path.splines[0].bezier_points
        pos=[]
        for a,b in zip(pts,pts[1:]):
            pos.extend(interpolate_bezier(a.co,a.handle_right,b.handle_left,b.co,32)[:-1])
        pos.append(pts[-1].co)
        dist=0
        for a,b in zip(pos,pos[1:]):
            dist+=(b-a).length*100
            if dist<r*.8: continue
            dist-=r*.8
            x,y,z=a*100
            p=Vector((x+self.c[0],self.c[1]-y,z))
            w=(b-a).normalized()
            delta=Vector((w.x,-w.y,w.z))*r*.19
            self.rod('steel',p-delta,p+delta,r*1.07,bevel=.55)

    def arc(self, mat, x,y,d,w,h,r, a=0,b=tau):
        loop=abs(b-a-tau)<.0001
        self.tube(mat,[(x+w*cos(t),y+h*sin(t),d) for t in
                       [a+(b-a)*i/16 for i in range(16 if loop else 17)]],r,loop)

    def brand(self,x,y,d,s,chaos):
        if chaos:
            for a in range(4):
                t=pi*a/2
                self.arc('gold',x,y,d,s*.89,s,s*.135,t+.105,t+1.465)
            self.panel('steel',[(x-s*.18,y-.42*s),(x+s*.15,y-1.6*s),
                       (x+s*.13,y-.19*s),(x+.18*s,y+.4*s),(x-.18*s,y+1.65*s)],d+2,4,.65)
        else:
            for k in (-1,1):
                self.rod('gold',(x,y+s*.68,d),(x+s*k*.71,y-s*.65,d),s*.09,s*.128)
                self.rod('gold',(x+s*k*.45,y-s*.65,d),(x+s*k*.95,y-s*.65,d),s*.064)
