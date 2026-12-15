"""Fitted armour for the four new portrait sheets.
Coordinates follow the large pose on each sheet, depth toward the orthographic camera.
All details are carried by solids. Paint is projected from the matching portrait.
"""
from math import cos, sin, tau, pi, hypot
from geometry import material
from preview_forms import Workshop
from preview_materials import enamel, linear


def paint(sheet,center,chaos):
    library={}
    def add(key,tint,metal=.38,rough=.52,mix=.94,cloth=False):
        mat=enamel(key,tint,metal,rough,sheet,center,mix,cloth)
        nodes,links=mat.node_tree.nodes,mat.node_tree.links
        tex=next(n for n in nodes if n.type=='TEX_IMAGE')
        shader=nodes['Principled BSDF']
        # Protect thin silhouette edges where the cylindrical surface grazes
        # the parchment. Preserve cream enamel and the painted specular marks.
        use=list(tex.outputs['Color'].links)
        value=nodes.new('ShaderNodeRGBToBW')
        value.location=(-795,1310)
        links.new(tex.outputs['Color'],value.inputs[0])
        ramp=nodes.new('ShaderNodeMapRange')
        ramp.location=(-560,1310)
        ramp.inputs[1].default_value=.56 if key in ('ivory','paper') else .41
        ramp.inputs[2].default_value=.735
        ramp.interpolation_type='SMOOTHSTEP'
        links.new(value.outputs[0],ramp.inputs[0])
        trim=nodes.new('ShaderNodeMixRGB')
        trim.location=(-290,1130)
        trim.inputs[2].default_value=linear(tint)
        links.new(ramp.outputs[0],trim.inputs[0])
        links.new(tex.outputs['Color'],trim.inputs[1])
        for link in use:
            links.new(trim.outputs[0],link.to_socket)
        # Keep the sheet's ink readable even in the recesses of the pose.
        links.new(trim.outputs[0],shader.inputs['Emission Color'])
        shader.inputs['Emission Strength'].default_value=.18
        shader.inputs['Specular IOR Level'].default_value=.29
        library[key]=mat
    add('red','721d15')
    add('olive','625c3c')
    add('navy','303947')
    add('ivory','dfc9a5',.29,.49,.95)
    add('steel','564c43',.51,.49)
    add('dark','282322',.49,.56,.95)
    add('brass','98602e' if chaos else 'b38951',.61,.43,.84)
    add('bone','a07c55',.23,.52,.93)
    add('paper','b99d74',.02,.76,.95,True)
    add('cloth','63241c' if chaos else 'ac9065',.01,.81,.94,True)
    add('leather','452a1e',.05,.63,.95,True)
    add('wax','76231a',.19,.47,.77)
    for k,c,m,e in [('iron','2e2722',.5,0),('slot','130f0d',.1,0),
            ('iris','ff470a' if chaos else '7cd8ff',.12,1.34),
            ('heart','ffbd42' if chaos else 'e0f6ff',.08,2.4),
            ('lamp','ffdc95',.12,2.1),('opal','b0c5ad',.22,.47)]:
        library[k]=material(k,c,m,e)
    return library


class Armoury(Workshop):
    def __init__(self,image,center,chaos):
        super().__init__(paint(image,center,chaos),center)
        self.chaos=chaos

    def shell(self,mat,rows,z,depth,bevel=1.7,flute=0):
        """Swept cross sections of an asymmetric convex casting or fabric fold.
        Each station specifies y, left edge, right edge, optional local depth offset
        and optional differential elevation of the two ends of the section.
        """
        rings=[]
        for j,row in enumerate(rows):
            y,l,r,*args=row
            front=z+(args[0] if args else 0)
            tilt=args[1] if len(args)>1 else 0
            rad=min(depth,(r-l)*.52)
            ring=[]
            for i in range(32):
                t=tau*i/32
                k=cos(t)
                sag=sin(t)
                x=(l+r+(r-l)*k)/2
                d=front-rad+rad*sag+flute*sin(11*t+j*.21)*sag
                ring.append((x,y+tilt*k,d))
            rings.append(ring)
        self.mesh(mat,rings,bevel,True)

    def lip(self,mat,points,z,r):
        self.tube(mat,[(x,y,z) for x,y in points],r)

    def rivets(self,xy,z,r=4,mat='brass'):
        for x,y in xy:
            self.stud(x,y,z,r,mat)

    def taper(self,mat,sections):
        rings=[]
        for i,(x,y,z,r) in enumerate(sections):
            a=sections[max(0,i-1)]
            b=sections[min(i+1,len(sections)-1)]
            dx,dy=b[0]-a[0],b[1]-a[1]
            k=r/hypot(dx,dy)
            rings.append([(x-dy*k*cos(t*tau/16),y+dx*k*cos(t*tau/16),
                           z+r*.87*sin(t*tau/16)) for t in range(16)])
        self.mesh(mat,rings,.6,True)

    def spike(self,a,b,z,r,mat='bone',bend=0):
        x,y=a
        u,v=b
        self.taper(mat,[(x,y,z,r),(.62*x+.38*u+bend,.62*y+.38*v,z+6,r*.63),
                        (.27*x+.73*u+bend*.7,.27*y+.73*v,z+9,r*.29),(u,v,z+10,.65)])

    def socket(self,x,y,z,w,h,core='dark'):
        self.oval('dark',x,y,z,w,h,10,n=20)
        self.oval('steel',x,y,z+6,w*.83,h*.83,8,n=20)
        self.oval(core,x,y,z+11,w*.61,h*.61,6,n=20)

    def glow(self,a,b,z,r,hue='iris'):
        x,y=a
        u,v=b
        self.taper(hue,[(x,y,z,.6),(.68*x+.32*u,.68*y+.32*v,z,r),
                        (.35*x+.65*u,.35*y+.65*v,z,r*.8),(u,v,z,.5)])
        self.rod('opal' if hue=='opal' else 'heart',(.73*x+.27*u,.73*y+.27*v,z+r*.86),
                 (.36*x+.64*u,.36*y+.64*v,z+r*.8),r*.35,r*.23,bevel=.23)

    def seal(self,x,y,z,tip,r=20):
        u,v=tip
        self.panel('paper',[(x-r*.61,y+3),(x+r*.65,y+3),(u+r*.68,v),
                   (u-1,v-15),(u-r*.73,v-2),(x-r*.58,(y+v)*.5)],z,4,1.1)
        self.oval('wax',x,y,z+7,r,r*1.07,8)
        self.arc('wax',x,y,z+14,r*.68,r*.70,2.3)
