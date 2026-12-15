"""Lichtfalke & Dorn. Lofted hull stations, layered decks and radial engine bells."""
from math import cos, sin, tau, pi


def keel(g,mat,stations,near,thickness):
    # At each station form the deck, shoulder, broadside and underside.
    section=[(0,.15),(.10,.71),(.28,.99),(.65,1),(.89,.82),(1,.49),(.81,-.65),(.48,-1),(.12,-.67)]
    g.mesh(mat,[[(x,(1-f)*top+f*bottom,near+(v-1)*r*thickness)
                 for f,v in section] for x,top,bottom,r in stations],2)


def bell(g,x,y,d,r):
    # Concentric flared exit, inset throat, segmented locking ring.
    def p(t,offset,radius):
        a,b=r*radius*cos(t),r*radius*sin(t)
        return (x+.63*a+.145*b-offset*r*.80, y+b+.18*r*offset, d+.76*a+.60*r*offset)
    def shell(mat,profile):
        g.mesh(mat,[[p(i*tau/44,a,b) for i in range(44)] for a,b in profile],1.2,True)
    shell('dark',[(-1.6,.78),(-.95,1.05),(-.5,.97),(-.12,1),(.01,.94)])
    for a in (-1.11,-.74,-.45):
        shell('brass',[(a-.048,1.04),(a+.048,1.04)])
    # Layered discs avoid coplanar caps across the intake.
    shell('steel',[(.02,.97),(.12,.95)])
    shell('iron',[(.13,.83),(.16,.78)])
    shell('fire',[(.17,.71),(.19,.67)])
    shell('light',[(.20,.40),(.215,.37)])
    shell('hot',[(.22,.205),(.23,.18)])
    for i in range(20):
        t=i*tau/20
        g.mesh('brass' if i%2==0 else 'steel',
               [[p(v,a,b) for a,b in [(-.30,1.05),(.16,1.054),(.17,.85),(-.29,.89)]]
                for v in (t-.096,t+.096)],1)
        if i%2==0:
            g.stud(*p(t,.195,.948),2.3,'gold')
    for radius in (.45,.59,.735,.82):
        g.tube('brass' if radius>.6 else 'steel',[p(i*tau/36,.248,radius) for i in range(36)],1.55,True)
    for i in range(24):
        t=i*tau/24
        g.rod('steel',p(t,.24,.46),p(t,.24,.86),1.2,1.75,bevel=.23,n=8)


def gallery(g,x,y,z,count,dx,dy,height,hot='amber'):
    for j in range(count):
        u,v=x+dx*j,y+dy*j
        w=dx*.37
        arch=[(u-w,v),(u-w,v-height*.69),(u-w*.7,v-height*.85),(u,v-height),
              (u+w*.7,v-height*.85),(u+w,v-height*.69),(u+w,v)]
        g.panel('dark',arch,z,9,1)
        g.tube('brass',[(a,b,z+1) for a,b in arch],1.65)
        g.oval(hot,u,v-height*.39,z+1,1.75,height*.218,1.6)
    g.rod('brass',(x-dx*.65,y+3,z),(x+(count-.35)*dx,y+3+dy*count,z),2.5)


def citadel(g,chaos):
    if chaos:
        g.panel('dark',[(338,340),(365,243),(506,225),(554,308),(525,349),(392,373)],79,110,4)
        g.panel('steel',[(349,243),(364,223),(477,202),(511,215),(525,236),(408,259)],93,57,3)
        g.panel('armor',[(375,227),(393,210),(384,180),(358,154),(321,132),(281,119),
                         (318,119),(357,125),(406,140),(452,167),(495,215)],75,51,2)
        g.tube('brass',[(314,121,76),(378,143,76),(411,172,80),(429,222,87)],2.5)
        for x,y,s in [(277,223,-1),(551,197,1)]:
            g.loft('brass',[(y,x,1,25,1),(y+28,x+12*s,6,26,6),(y+54,x+16*s,11,30,11),
                            (y+77,x+8*s,17,30,15),(y+92,x,21,30,19)])
        x,y,n=442,265,7
        gallery(g,467,356,88,5,16,-3,38)
    else:
        g.panel('navy',[(393,378),(436,250),(606,223),(660,328),(624,372),(425,401)],78,110,4)
        g.panel('armor',[(412,239),(423,219),(458,201),(571,178),(635,204),(650,230),
                         (500,260),(454,254)],97,65,3)
        g.panel('brass',[(459,212),(571,187),(624,205),(503,232)],99,12,2)
        for u,v,h in [(438,219,82),(451,217,72),(329,293,93),(1061,196,57)]:
            g.rod('steel',(u,v,104),(u,v-h,104),4,.72)
            for k in (.04,.23,.69):
                g.rod('brass',(u,v-h*k,104),(u,v-h*k-5,104),6,4)
        x,y,n=535,269,8
        gallery(g,548,355,88,4,18,-2.8,53)
        for u in (465,502,622):
            g.rod('brass',(u,271,89),(u-21 if u<600 else u+22,371,89),4,7)
    for i in range(n):
        xx,yy=x+i*11,y-1.85*i
        g.panel('fire' if chaos else 'light',[(xx-4,yy-5),(xx+4,yy-6),
               (xx+4,yy+4),(xx-4,yy+5)],86,6,.9)
    g.rod('brass',(x-15,y+13,86),(x+11*n,y+11-1.85*n,86),3.7)


def scythe(g,back):
    # The two curved prongs have independent foreshortening. Each tapers to a knife edge.
    stations = ([(520,281,329),(600,247,314),(704,226,315),(775,207,298),
                 (869,181,269),(957,163,231),(1018,146,193),(1075,142,171),
                 (1124,145,166),(1176,153,169),(1214,172,180),(1229,191,192)] if back else
                [(340,602,603),(412,536,591),(495,494,573),(562,476,565),(637,449,549),
                 (729,430,535),(819,439,519),(922,435,495),(1015,419,469),(1090,402,443),
                 (1138,380,431),(1188,362,396),(1222,343,365),(1248,315,329),(1258,296,297)])
    depth = -99 if back else 166
    for i,(l,r) in enumerate(zip(stations,stations[1:])):
        rings=[]
        for x,a,b in (l,r):
            k=min(1,(b-a)/53)
            rings.append([(x,a,depth+6*k),(x,a+.10*(b-a),depth+18*k),
                          (x,a+.69*(b-a),depth+26*k),(x,b,depth+12*k),
                          (x,b,depth-14*k),(x,a+.7*(b-a),depth-26*k),
                          (x,a,depth-9*k)])
        g.mesh('brass' if r[0]>(1018 if back else 1110) else 'armor',rings,1.7)
        x,a,b=l
        if b-a>35:
            g.rod('brass',(x,a+2,depth+25),(x,b-3,depth+26),2.35)
            g.stud(x+7,a+.68*(b-a),depth+26,2.4,'gold')
            for j in range(3):
                u=x+(r[0]-x)*(.2+j*.29)
                v=(a+(r[1]-a)*(.2+j*.29))*.25+(b+(r[2]-b)*(.2+j*.29))*.75
                g.stud(u,v,depth+25,2.2,'brass')
    for t in (.055,.78):
        g.tube('brass',[(x,a+t*(b-a),depth+min(1,(b-a)/53)*(16 if t<.5 else 24))
                        for x,a,b in stations[1:-1]],1.9)
    if back:
        for i in range(5):
            x=677+i*49
            y=238-i*13
            g.panel('steel',[(x,y+4),(x-11,y-10),(x+8,y-7),(x+25,y+3)],-35,25,1)


def wing(g,back):
    pts=([(41,364),(56,341),(222,299),(325,278),(441,282),(509,317),(230,377),(53,382)] if back else
         [(287,644),(301,619),(421,508),(487,462),(733,408),(817,398),(808,444),
          (671,496),(558,547),(407,615),(317,653)])
    depth=-105 if back else 185
    g.panel('brass',pts,depth,43,3)
    pts=([(60,356),(206,314),(318,285),(437,290),(374,327),(135,363)] if back else
         [(327,623),(466,488),(529,460),(746,416),(783,428),(637,488),(503,548)])
    g.panel('navy',pts,depth+5,10,2)
    for a,b in zip(pts,pts[1:]+pts[:1]):
        g.rod('brass',(*a,depth+6),(*b,depth+6),2.6)
        for t in (.15,.45,.75):
            g.stud(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,depth+8,2)
    marks=([(160,318),(178,313),(207,318),(174,341),(154,345),(182,323)] if back else
           [(438,494),(512,479),(529,482),(497,538),(474,545),(496,501),(453,508)])
    g.panel('vermilion',marks,depth+10,5,1.1)


def frigate(g,chaos):
    outer=scythe if chaos else wing
    outer(g,True)
    if chaos:
        stations=[(139,341,509,1),(260,316,570,1),(335,281,546,1),(430,290,515,.94),
                  (625,246,474,.88),(760,247,423,.81),(903,245,371,.63),
                  (1030,238,324,.5),(1198,227,281,.37),(1365,214,242,.21),(1504,200,201,.01)]
        motors=[(124,449,-17,76),(211,518,101,77)]
        top=[(343,291),(592,254),(635,278),(827,264),(1087,239),(1332,218),
             (1471,204),(1227,253),(946,297),(735,326),(477,387),(336,398)]
        g.panel('armor',[(524,354),(554,332),(746,299),(786,340),(738,424),(649,452),
                        (600,425),(524,430)],128,66,3)
        g.brand(661,374,132,42,True)
        gallery(g,775,397,95,11,18,-4.65,46)
        gallery(g,997,335,88,13,14,-3.72,24)
        gallery(g,595,311,63,12,16,-3.2,34)
        for i in range(8):
            x=779+52*i
            y=263-i*4.2
            g.panel('steel',[(x,y+30),(x,y),(x+40,y-3),(x+49,y+16),(x+42,y+23)],45,33,2)
        for x,y,v in [(850,309,62),(976,282,60),(1100,264,45),(1220,244,36),(1331,226,21)]:
            g.panel('brass',[(x-6,y),(x+6,y-2),(x+16,y+v*.27),
                    (x+12,y+v),(x,y+v+3),(x+3,y+v*.27)],104,28,2)
        # Dark raised ridge along the forward taper of the central prong.
        g.panel('iron',[(873,251),(1079,235),(1328,219),(1489,202),(1190,247),
                (962,279),(873,286)],75,29,2.1)
        for i in range(12):
            x=913+i*32
            y=250-2.67*i
            g.panel('steel',[(x,y),(x+24,y-2),(x+30,y+7),(x+3,y+11)],79,18,1.8)
            g.stud(x+13,y+4,81,1.9)
        g.rod('brass',(885,282,81),(1422,216,81),2.6,.8)
        g.tube('brass',[(788,315,100),(1026,276,95),(1240,247,86),(1479,205,65)],2.3)
    else:
        stations=[(154,340,525,1),(270,314,596,1),(383,283,559,.98),(548,278,547,.92),
                  (716,258,502,.9),(809,257,481,.78),(940,226,455,.73),(1103,214,393,.63),
                  (1160,182,367,.64),(1276,175,308,.43),(1402,168,250,.22),(1514,181,183,.01)]
        motors=[(137,466,-17,75),(235,519,103,78)]
        top=[(268,321),(445,282),(687,250),(1000,216),(1174,182),(1426,169),
             (1510,176),(1336,201),(1074,274),(888,309),(516,393),(296,412)]
        g.panel('olive',[(608,309),(907,229),(1097,200),(1150,260),(865,316),(675,348)],54,100,3)
        gallery(g,734,330,64,16,19,-4.37,36)
        gallery(g,1056,351,93,4,21,-4.4,52)
        gallery(g,845,439,120,3,18,-4,45)
        for x,y in [(681,263),(798,227),(962,200),(1049,195)]:
            g.panel('steel',[(x,y+24),(x+12,y-3),(x+49,y-9),(x+69,y+10),(x+73,y+34),(x+22,y+41)],56,52,2.4)
            gallery(g,x+32,y+35,62,3,12,-2.1,21)
        for i in range(2):
            pts=([(1116,218),(1156,184),(1299,169),(1411,166),(1511,174),(1384,192),(1172,230)]
                 if not i else [(1118,217),(1186,233),(1514,183),(1384,254),(1158,345),(1155,250)])
            g.panel('armor',pts,90+9*i,40,2.5)
        for j in range(2):
            x=1190+24*j
            g.panel('vermilion',[(x,315),(x+43,259),(x+23,247),(x+40,244),(x+60,255),(x+18,307)],101,6,1)
        g.rod('fire',(1242,217,96),(1503,180,96),3.7,1)
        g.tube('brass',[(1158,343,102),(1380,257,99),(1510,186,96)],3)
        g.panel('navy',[(897,328),(1027,304),(1038,378),(907,411)],118,42,3)
        for side in (-1,1):
            for j in range(4):
                x=974+side*13
                y=335+j*6
                g.rod('gold',(x,y,124),(x+side*(33-j*6),y-13+j*2,124),2.6,1.3)
        g.oval('gold',974,338,123,9,10,5)
        for s in (-1,1):
            g.stud(974+s*4,340,128,2.7,'slot')
        g.rod('brass',(640,371,111),(1148,265,111),5.5)
        g.rod('brass',(896,413,117),(1143,351,117),3.5)
    keel(g,'dark',stations,69,106)
    g.panel('armor' if chaos else 'steel',top,38,33,2.5)
    citadel(g,chaos)
    # Layered aft cowl, raised conduits and illuminated secondary deck.
    for i,(x,y,d,r) in enumerate(motors):
        bell(g,x,y,d,r)
        for j in range(3):
            u,v=x+91,y-53+j*25
            g.rod('steel',(u,v,d+21),(u+217,v-46,d+21),7.2)
            for k in range(6):
                g.rod('brass',(u+k*23,v-4.9*k,d+21),(u+k*23+4,v-4.9*k-.8,d+21),9)
        a,b=x+9,y-113
        g.panel('armor',[(a-13,b+9),(a+28,b-15),(a+140,b-37),(a+167,b-1),
                        (a+29,b+38)],d+32,36,3.8)
    gallery(g,416,482,106,5,18,-4.1,42)
    if not chaos:
        gallery(g,605,433,115,6,17,-4,32)
    for i in range(6 if chaos else 12):
        x=354+i*43
        y=(386 if chaos else 403)-i*8.6
        g.panel('armor' if i%3 else 'steel',[(x,y-8),(x+37,y-15),(x+46,y+6),
                (x+46,y+23),(x+8,y+30)],115,33,2)
        for dx in (10,37):
            g.stud(x+dx,y+13,116,2.8)
    outer(g,False)
    if not chaos:
        for i in range(3):
            x=1272+64*i
            g.rod('steel',(x,221-10*i,101),(x+18,289-i*24,101),1.8)
            g.stud(x+6,227-10*i,102,2.7)
