"""Boiler armour, pit mask, gauge and salvage jaws of the Kesselgänger."""
import bpy
from math import cos, sin, pi
from preview_walker_sheets import legs, left_silhouette


def smoke(g, clouds):
    """Noise modulated volume inside soft, variably stretched ellipsoids."""
    m = g.p['soot'] = bpy.data.materials.new('Cinder smoke')
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    nodes.clear()
    def node(t,x,y):
        n = nodes.new('ShaderNode'+t)
        n.location = x,y
        return n
    coord = node('TexCoord',-1050,250)
    dist = node('VectorMath',-800,305)
    dist.operation = 'DISTANCE'
    dist.inputs[1].default_value = (.5,.5,.5)
    links.new(coord.outputs['Generated'],dist.inputs[0])
    fade = node('MapRange',-530,270)
    fade.interpolation_type = 'SMOOTHERSTEP'
    for i,f in enumerate((.05,.49,1.3,0.),1):
        fade.inputs[i].default_value = f
    links.new(dist.outputs['Value'],fade.inputs[0])
    noise = node('TexNoise',-776,15)
    noise.inputs['Scale'].default_value = 7
    noise.inputs['Detail'].default_value = 4
    noise.inputs['Roughness'].default_value = .73
    links.new(coord.outputs['Object'],noise.inputs[0])
    grit = node('MapRange',-543,-127)
    for i,f in enumerate((.34,.64,0.,1.5),1):
        grit.inputs[i].default_value = f
    links.new(noise.outputs[0],grit.inputs[0])
    mix = node('Math',-262,195)
    mix.operation = 'MULTIPLY'
    links.new(grit.outputs[0],mix.inputs[0])
    links.new(fade.outputs[0],mix.inputs[1])
    vol = node('VolumePrincipled',-40,135)
    vol.inputs['Color'].default_value = (.064,.061,.059,1)
    links.new(mix.outputs[0],vol.inputs['Density'])
    links.new(vol.outputs[0],node('OutputMaterial',275,155).inputs['Volume'])
    for x,y,w,h,ang in clouds:
        g.oval('soot',x,y,-210,w,h,h,ang,n=20)


def boiler(g):
    smoke(g,[(435,352,58,27,.84),(394,311,89,52,.52),(341,272,95,52,.32),
             (795,342,59,25,1.2),(762,304,87,46,.57),(706,267,95,45,.47)])
    for x in (454,804):
        g.rod('steel',(x,378,-82),(x,489,-82),45,53,3)
        g.rod('brass',(x,375,-81),(x,390,-81),47,47)
        for i in (-1,0,1):
            g.spike((x+i*29,384),(x+i*35,354),-67,14,'steel')
            for j in range(3):
                g.oval('slot',x+i*19,400+j*17,-28,5,7,3)
    for x,y,u,v in [(575,449,561,347),(632,419,620,366),(865,440,883,379),(938,459,950,417)]:
        g.rod('steel',(x,y,-71),(u,v,-71),13,10)
        g.rod('brass',(u-1,v+6,-71),(u,v-4,-71),16,16)
    g.edge('steel',-71,10,562,354,558,335,542,317)
    g.shell('dark',[(486,531,914),(644,415,1085),(759,443,1049),
              (875,495,969),(941,621,909)],48,157,4)
    g.shell('steel',[(389,641,798,-48),(401,596,875,-32),(441,483,968,-19),
             (505,406,1042,2),(578,402,1081,17),(673,411,1093,11),
             (708,497,1088),(762,569,1033)],104,166,4)
    g.shell('olive',[(388,671,801,-58),(408,658,850,-42),(449,694,903,-26),
                     (497,754,933),(532,771,946,11)],144,49,2)
    g.edge('steel',156,6,685,408,736,460,770,524,845,519,941,522,913,471,845,413)
    g.plate('steel',134,721,399,770,397,801,406,814,417,748,419,h=13)
    g.plate('opal',139,742,403,775,402,798,410,752,413,h=7)
    for x,y in [(598,515),(961,477),(975,501),(986,522),(995,546)]:
        g.edge('steel',140,5,x,y+14,x+4,y+4,x+44,y+2,x+48,y+11)
    for i in range(5):
        g.band((696+6*i,498+i*10),(714+6*i,490+i*10),146,5,'slot')
    g.shell('brass',[(531,802,921),(555,754,958),(615,709,999),(687,719,1012),
                        (743,727,1002)],170,106,3)
    g.shell('dark',[(597,796,941),(648,758,978),(762,742,985),(854,782,967)],190,81,3)
    g.edge('brass',190,8,734,746,761,633,818,603,937,604,981,633,999,724)
    g.plate('brass',146,555,648,607,621,697,609,717,628,717,720,569,718,h=68,b=5)
    g.plate('brass',144,990,618,1073,630,1097,704,1004,737,h=67,b=5)
    g.plate('steel',113,483,873,574,853,645,886,665,941,528,950,480,923,h=73,b=4)
    g.pin(590,903,123,44,41)
    g.plate('dark',146,616,728,944,742,964,864,916,913,858,946,704,946,602,895,h=87,b=7)
    g.plate('brass',167,666,766,751,753,934,832,907,884,839,913,702,934,660,867,h=56,b=5)
    for j in range(4):
        g.band((682,878+j*10),(716,876+j*10),170,4,'slot')
    g.shell('steel',[(918,642,850),(973,636,859),(1010,605,870)],67,93,3)
    for y in (968,993):
        g.rod('steel',(608,y,80),(850,y,78),9)
    g.oval('olive',1044,740,151,38,47,38)
    g.rod('steel',(1042,741,178),(1147,781,207),19,15,2)
    g.oval('slot',1146,782,217,9,12,6)
    # Ivory pressure gauge set into the brass collar.
    g.hose([(601,744,147),(588,813,143),(622,847,169),(702,784,179)],12)
    g.pin(654,751,180,51,54)
    g.oval('canvas',654,751,213,34,32,5,.1)
    for i in range(11):
        t = 2.45+i*.446
        g.band((654+29*cos(t),751+28*sin(t)),(654+23*cos(t),751+22*sin(t)),219,
               2.3,'slot' if i < 8 else 'red')
    g.band((641,766),(677,730),222,4,'iron')
    g.stud(654,751,223,5,'brass')
    # Recessed mask, paired lit slits and hoses.
    g.shell('steel',[(616,831,919),(648,791,963),(701,772,976),(752,787,968)],213,76)
    g.shell('olive',[(681,849,925),(697,837,945),(739,833,958),(792,838,948)],238,53,2)
    g.plate('dark',246,839,728,910,746,957,725,957,783,867,801,838,773,h=22)
    g.plate('brass',255,836,763,881,770,939,769,946,832,917,860,870,840,857,795,834,781,h=32,b=3)
    g.glow((856,747),(899,761),254,6)
    g.glow((923,759),(947,746),254,5)
    for x in (886,907):
        g.band((x,785),(x-4,834),259,11,'slot')
        g.band((x,790),(x-4,828),261,5,'iris')
    g.hose([(787,740,119),(806,787,184),(831,825,226),(861,820,243)],11)
    g.hose([(953,746,187),(964,783,204),(955,813,228),(941,822,238)],9)
    for x in (743,983):
        g.pin(x,791,189,19)


def clamp(g):
    for x,y,u,v in [(348,726,312,885),(1078,740,1103,906)]:
        g.rod('dark',(x,y,-38),(u,v,-11),64,54,4)
        for t in (0,.16,.28,.8):
            a,b = x+t*(u-x),y+t*(v-y)
            g.rod('steel',(a,b,-38),(a-3,b+17,-38),68,67,2)
        g.pin(u-41,v,57,46,48)
    for x,y,u,v in [(254,762,283,865),(379,835,399,921),(1038,802,1058,899),(1120,775,1156,857)]:
        g.rod('steel',(x,y,46),(u,v,55),11,9)
        g.rod('brass',(x,y,47),((u+x)/2,(y+v)/2,52),17,15)
    g.hose([(1047,839,-13),(1009,893,-2),(1018,957,19),(1085,989,25)],10)
    g.hose([(1080,915,15),(1055,1009,22),(1086,1051,25),(1125,1046,29)],9)
    g.rod('dark',(1143,919,40),(1242,1037,87),88,99,5)
    g.plate('steel',149,1077,976,1096,918,1180,883,1282,967,1289,1064,1169,1110,1122,1075,h=72,b=5)
    g.plate('olive',167,1152,910,1210,881,1241,889,1307,947,1349,1031,
            1307,1040,1246,984,1181,961,h=73,b=4)
    g.edge('brass',168,6,1161,911,1190,959,1248,980,1309,1031)
    g.rod('steel',(1246,902,91),(1331,1001,128),18,13)
    g.plate('dark',163,1161,1039,1232,985,1361,1040,1386,1090,
            1358,1125,1275,1083,1236,1085,1228,1129,1181,1127,h=74,b=5)
    g.plate('steel',183,1165,1064,1202,1033,1225,1049,1221,1124,1254,1168,
            1304,1199,1291,1225,1220,1218,1172,1159,h=47,b=5)
    g.plate('steel',188,1304,1052,1331,1024,1386,1066,1418,1144,1386,1202,
            1335,1237,1325,1201,1361,1163,1366,1121,h=48,b=5)
    for x,y,dx,dy in [(1220,1123,12,16),(1360,1117,3,14)]:
        for i in range(3):
            u,v = x+dx*i,y+dy*i
            g.spike((u,v),(u+(13 if x<1250 else -14),v-10),181,9,'tin')
    for x,y,r in [(1194,1051,32),(1201,1131,27),(1302,1030,28),(1344,1072,25)]:
        g.pin(x,y,201,r)
    for x,y,a in [(1252,1085,5),(1283,1101,7),(1310,1125,3),(1300,1166,4),(1343,1138,4)]:
        g.rod('iris',(x-a,y-1.6*a,191),(x+a,y+1.6*a,191),a*.42,.65,.14)


def kesselgaenger(g):
    # Same stance and hip spacing as the shared walker rig. All painted surfaces
    # are projected from the Kesselgänger sheet, including the leg and arm castings.
    g.chaos = False
    g.p['ivory'] = g.p['navy'] = g.p['olive']
    legs(g)
    left_silhouette(g)
    boiler(g)
    clamp(g)
    # Curved bronze-rimmed shoulders with capped boiler fittings.
    for x,y,z,r in [(450,699,-18,92),(1078,693,-17,72)]:
        g.socket(x,y,z,r,r)
    g.oval('dark',322,700,25,184,22,34,.10)
    g.oval('dark',1186,702,-8,76,15,38,-.20)
    g.shell('olive',[(448,409,474,-24),(462,370,505,-8),(501,325,535),
             (541,260,548),(592,220,552),(635,190,554),(686,141,550,2,9),
             (701,145,482,-6,22)],115,135,2.5)
    g.shell('olive',[(447,968,1009,-21),(476,974,1061),(523,1024,1119),
             (575,1054,1177),(641,1077,1215),(686,1096,1252),(708,1150,1255,-7,-13)],81,83,2.6)
    g.edge('brass',117,9,144,675,224,676,372,692,467,706)
    g.edge('brass',95,10,376,474,426,451,483,477,517,549,540,669)
    g.edge('brass',73,9,1003,465,1055,515,1089,601,1103,674)
    g.edge('brass',86,8,1142,708,1196,693,1255,670)
    g.rivets([(228,671),(306,677),(388,687),(429,691)],126,4)
    g.oval('steel',317,522,116,43,22,17,-.37)
    g.taper('steel',[(318,520,122,27),(294,470,131,22),(288,444,133,14),(292,404,138,1)])
    for x,y,z in [(401,582,123),(598,460,135),(1121,512,77),(1177,560,71)]:
        g.rod('brass',(x,y+20,z),(x-8,y-7,z+12),21,15,2,8)
        g.oval('steel',x-8,y-7,z+23,15,10,7)
    for x,y in [(617,1099),(594,1193)]:
        g.spike((x,y),(x+31,y+10),302,15,'steel')
    g.chain(161,1014,314,1123,131,173,22)
