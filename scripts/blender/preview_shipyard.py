"""Camera-fitted hulls, illuminated bays and ion plumes for the four fleet sheets.
Design coordinates use the large three-quarter view on each 1752 x 2336 plate.
"""
from math import hypot, sin, cos, pi
import bpy
from geometry import material
from preview_materials import linear
from preview_platework import Armoury


class Shipyard(Armoury):
    def __init__(self,image,center,chaos):
        super().__init__(image,center,chaos)
        self.p['amber']=material('Cathedral glass','ff6617' if chaos else 'f9932c',.09,1.58)
        self.p['light']=material('Hot glass','ffc26b' if chaos else 'ffe0a2',.07,2.1)
        self.p['corona']=material('Corona','ff550e' if chaos else '4fc6ff',.18,1.55)
        self.p['alloy']=material('Edge alloy','ae7040' if chaos else 'd7a457',.61,.045)
        # Bring back the cooler painted shadows under the warm key light.
        for key in ('ivory','navy','red','steel','brass','dark'):
            bs=self.p[key].node_tree.nodes['Principled BSDF']
            bs.inputs['Specular IOR Level'].default_value=.215
            bs.inputs['Emission Strength'].default_value=.27 if key in ('ivory','navy','red') else .19

    def plate(self,m,d,*coords,b=2.2,h=30,s=(0,0)):
        """An armoured panel. Optional depth gradient for angled deck faces."""
        self.panel(m,list(zip(coords[::2],coords[1::2],strict=True)),d,h,b,s)

    def edge(self,m,d,r,*coords):
        ps=[(x,y,d) for x,y in zip(coords[::2],coords[1::2],strict=True)]
        self.tube(m,ps,r)

    def band(self,a,b,d,w,m='brass',studs=0):
        x,y=a
        u,v=b
        l=hypot(u-x,v-y)
        dx,dy=(v-y)*w*.5/l,(x-u)*w*.5/l
        self.panel(m,[(x+dx,y+dy),(u+dx,v+dy),(u-dx,v-dy),(x-dx,y-dy)],
                   d,w*.62,min(2.4,w*.21))
        for i in range(studs):
            t=(i+.5)/studs
            self.stud(x+(u-x)*t,y+(v-y)*t,d,w*.148,m)

    def lancet(self,x,y,d,w,h,lit=True):
        """Arched clerestory window. y locates its sill."""
        def opening(m,f,z):
            a=w*f*.5
            top=y-h*f
            self.plate(m,z,x-a,y,x-a,top+a*1.35,x-a*.67,top+a*.54,x,top,
                       x+a*.67,top+a*.54,x+a,top+a*1.35,x+a,y,h=7,b=1.1)
        opening('brass' if self.chaos else 'steel',1,d)
        opening('dark',.86,d+1.6)
        if lit:
            opening('amber',.53,d+3.1)
            self.oval('light',x,y-h*.20,d+3.5,w*.083,h*.148,1.1)

    def panes(self,a,b,d,n,h):
        for i in range(n):
            t=i/(n-1)
            x=a[0]+t*(b[0]-a[0])
            y=a[1]+t*(b[1]-a[1])
            w=.54*hypot(a[0]-b[0],a[1]-b[1])/(n-1)
            self.plate('amber',d,x-w*.5,y,x+w*.5,y,x+w*.5,y-h,x-w*.5,y-h,b=.75,h=6)
            self.oval('light',x,y-h*.44,d+.3,w*.31,h*.35,1.1)

    def steeple(self,x,tip,y,d,w):
        """Octagonal copper roof with raised ribs and a narrow finial."""
        h=y-tip
        self.loft('brass',[(tip,x,.8,d,1),(tip+.30*h,x,w*.21,d,w*.17),
                 (y-.10*h,x,w*.83,d,w*.81),(y,x,w,d,w)],.85,n=8)
        self.rod('steel',(x,tip,d),(x,y,d+w),1.2,2.5)
        for t in (.23,.43,.63,.83):
            r=w*(.12+t*.9)
            self.rod('brass',(x,tip+h*t-2,d),(x,tip+h*t+2,d),r+.7,r+1.8,.7,8)

    def chain(self,x,y,u,v,sag,d,n):
        def at(t):
            return (x+t*(u-x), y+t*(v-y)+4*t*(1-t)*sag)
        for i in range(n):
            a,b=at(i/n),at((i+1)/n)
            dx,dy=b[0]-a[0],b[1]-a[1]
            r=hypot(dx,dy)
            pts=[]
            for j in range(10):
                alpha=pi*j/5
                t=.5+.68*cos(alpha)
                k=sin(alpha)*(4.1 if i%2 else 1.65)/r
                pts.append((a[0]+t*dx-k*dy,a[1]+t*dy+k*dx,d+2*sin(alpha)))
            self.tube('steel',pts,2.9,True)

    def jet(self,x,y,tx,ty,d,r):
        """Tapered emissive wake with a white core and transparent, noisy falloff."""
        key='Plasma '+str(x)
        mat=self.p[key]=bpy.data.materials.new(key)
        mat.use_nodes=True
        nodes,links=mat.node_tree.nodes,mat.node_tree.links
        nodes.clear()
        def node(kind,a,b):
            n=nodes.new('ShaderNode'+kind)
            n.location=(a,b)
            return n
        def math(op,a,b,px,py):
            n=node('Math',px,py)
            n.operation=op
            for i,val in enumerate((a,b)):
                if isinstance(val,(float,int)):
                    n.inputs[i].default_value=val
                else:
                    links.new(val,n.inputs[i])
            return n.outputs[0]
        dx,dy=tx-x,ty-y
        length=hypot(dx,dy)
        a,b=dx/length,dy/length
        p=node('NewGeometry',-1730,150)
        local=node('VectorMath',-1500,120)
        local.operation='SUBTRACT'
        local.inputs[1].default_value=self.v(x,y,d)
        links.new(p.outputs['Position'],local.inputs[0])
        def projection(px,py,k):
            n=node('VectorMath',-1290,k)
            n.operation='DOT_PRODUCT'
            n.inputs[1].default_value=(px*100,-py*100,0)
            links.new(local.outputs[0],n.inputs[0])
            return n.outputs['Value']
        t=projection(a/length,b/length,370)
        side=projection(-b/r,a/r,105)
        lateral=math('MULTIPLY',side,side,-1040,135)
        radial=math('ADD',lateral,t,-860,265)
        noise=node('TexNoise',-1150,-95)
        noise.inputs['Scale'].default_value=9
        noise.inputs['Detail'].default_value=3
        links.new(local.outputs[0],noise.inputs['Vector'])
        grit=math('MULTIPLY_ADD',noise.outputs[0],.28,-865,-70)
        grit.node.inputs[2].default_value=-.14
        field=math('ADD',radial,grit,-665,182)
        fade=node('MapRange',-458,238)
        fade.interpolation_type='SMOOTHERSTEP'
        for i,val in enumerate((.05,1.,.98,0.),1):
            fade.inputs[i].default_value=val
        links.new(field,fade.inputs[0])
        ramp=node('ValToRGB',-452,-105)
        stops=ramp.color_ramp.elements
        stops[0].color=linear('fff4a8' if self.chaos else 'f3fcff')
        stops.new(.32).color=linear('ffa12e' if self.chaos else '70daff')
        stops[2].color=linear('c72a07' if self.chaos else '226bd4')
        links.new(field,ramp.inputs[0])
        trans=node('BsdfTransparent',-125,275)
        glow=node('Emission',-125,55)
        glow.inputs['Strength'].default_value=1.9
        links.new(ramp.outputs[0],glow.inputs[0])
        mix=node('MixShader',90,110)
        links.new(fade.outputs[0],mix.inputs[0])
        links.new(trans.outputs[0],mix.inputs[1])
        links.new(glow.outputs[0],mix.inputs[2])
        out=node('OutputMaterial',290,112)
        links.new(mix.outputs[0],out.inputs[0])
        self.taper(key,[(x+dx*t,y+dy*t,d,r*f) for t,f in
                    [(-.08,.94),(.06,1.05),(.48,.82),(.85,.51),(1.04,.05)]])
        obj=bpy.context.collection.objects[-1]
        obj.visible_shadow=False
        obj.visible_diffuse=False
        obj.visible_glossy=False
        obj.visible_transmission=False
        obj.visible_volume_scatter=False
