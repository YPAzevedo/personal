import math, random, glob
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
W,H=1000,1350
K='#1d1620'; Y='#f6c70f'; R='#e33d1b'; O='#f28a1e'; B='#2585b4'; DB='#175a86'; G='#6d9a3c'; DG='#456b34'; P='#e0588e'; C='#f3e8cf'; T='#46b0a8'; V='#6b4590'; GR='#b9bdbb'
out=[];defs=[];n=0
def e(s): out.append(s)
def shape(d,fill,sw=6,shade=None,off=(14,12),dots=True,tf=''):
    """flat colour, a crescent of shade on the lower right, halftone where the two meet, then ink"""
    global n
    n+=1; t=f' transform="{tf}"' if tf else ''
    e(f'<g{t}><path d="{d}" fill="{fill}"/>')
    if shade:
        defs.append(f'<clipPath id="c{n}"><path d="{d}"/></clipPath><mask id="m{n}"><rect x="-3000" y="-3000" width="7000" height="7000" fill="#fff"/><path d="{d}" fill="#000" transform="translate({-off[0]} {-off[1]})"/></mask><mask id="h{n}"><rect x="-3000" y="-3000" width="7000" height="7000" fill="#fff"/><path d="{d}" fill="#000" transform="translate({-off[0]*2.2} {-off[1]*2.2})"/></mask>')
        e(f'<g clip-path="url(#c{n})">')
        if dots:
            pid='d'+shade[1:]; 
            if not any(f'id="{pid}"' in x for x in defs): defs.append(f'<pattern id="{pid}" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><circle cx="3.5" cy="3.5" r="2.35" fill="{shade}"/></pattern>')
            e(f'<rect x="-3000" y="-3000" width="7000" height="7000" fill="url(#{pid})" mask="url(#h{n})"/>')
        e(f'<rect x="-3000" y="-3000" width="7000" height="7000" fill="{shade}" mask="url(#m{n})"/></g>')
    if sw: e(f'<path d="{d}" fill="none" stroke="{K}" stroke-width="{sw}" stroke-linejoin="round" stroke-linecap="round"/>')
    e('</g>')
def poly(pts,close=True): return 'M'+' L'.join(f'{x:.1f} {y:.1f}' for x,y in pts)+(' Z' if close else '')
def circ(x,y,r,ry=None): ry=ry or r; return f'M{x-r} {y} A{r} {ry} 0 1 1 {x+r} {y} A{r} {ry} 0 1 1 {x-r} {y} Z'
def rr(x,y,w,h,r): return f'M{x+r} {y} H{x+w-r} Q{x+w} {y} {x+w} {y+r} V{y+h-r} Q{x+w} {y+h} {x+w-r} {y+h} H{x+r} Q{x} {y+h} {x} {y+h-r} V{y+r} Q{x} {y} {x+r} {y} Z'
def ink(d,sw=5,col=K): e(f'<path d="{d}" fill="none" stroke="{col}" stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round"/>')
def blot(d,col=K): e(f'<path d="{d}" fill="{col}"/>')
def limb(x1,y1,x2,y2,w1,w2,fill,shade,bulge=1.18,bands=0,band=None):
    a=math.atan2(y2-y1,x2-x1); L=math.hypot(x2-x1,y2-y1)
    tf=f'translate({x1:.1f} {y1:.1f}) rotate({math.degrees(a):.1f})'
    w=max(w1,w2)*bulge
    d=f'M0 {-w1} C{L*.3:.1f} {-w} {L*.6:.1f} {-w} {L:.1f} {-w2} L{L:.1f} {w2} C{L*.6:.1f} {w} {L*.3:.1f} {w} 0 {w1} Z'
    c,s=math.cos(a),math.sin(a); off=(14*c+12*s,-14*s+12*c)
    shape(d,fill,6,shade,off,tf=tf)
    e(f'<g transform="{tf}">')
    for i in range(bands):
        x=L*(.62+i*.13); ink(f'M{x} {-w*.86} Q{x+9} 0 {x} {w*.86}',5)
    # speed-ink hatching on the shadow side
    for i in range(6):
        x=L*(.2+i*.07); s2=1 if c>=0 else -1; ink(f'M{x} {s2*w*.9} L{x+5} {s2*w*(.5+.05*i)}',3)
    e('</g>')
def joint(x,y,r,fill=GR,shade='#7d8385'):
    shape(circ(x,y,r),fill,6,shade,(r*.3,r*.3)); ink(circ(x,y,r*.42),4); blot(circ(x,y,r*.16))
def bolt(x,y,r=5): e(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{C}" stroke="{K}" stroke-width="3"/>')
def burst(x,y,r1,r2,k,seed=1,sx=1,sy=1):
    q=random.Random(seed); pts=[]
    for i in range(k*2):
        a=i*math.pi/k; r=(r1*(.8+.4*q.random()) if i%2==0 else r2*(.9+.2*q.random())); pts.append((x+math.cos(a)*r*sx,y+math.sin(a)*r*sy))
    return poly(pts)

# ── lettering: real glyphs, bent through an envelope ──
def font(name): return TTFont(glob.glob(f'x_*{name}*/package/files/*latin-400-normal.woff')[0])
F={'b':font('bangers'),'l':font('luckiest')}
def text(s,f,env,track=0):
    """env(u,v) maps the unit box (v up) to the page"""
    f=F[f]; gs=f.getGlyphSet(); cm=f.getBestCmap(); x=0; runs=[]
    for ch in s:
        g=cm[ord(ch)]; pen=DecomposingRecordingPen(gs); gs[g].draw(pen); runs.append((x,pen.value)); x+=gs[g].width+track
    tot=x-track; ys=[p[1] for _,v in runs for _,a in v for p in a if p]; lo,hi=min(ys),max(ys)
    m=lambda ox,p: env((ox+p[0])/tot,(p[1]-lo)/(hi-lo)); d=''
    for ox,v in runs:
        cur=None;start=None
        def line(a,b):
            r=''
            for i in range(1,9):
                q=m(ox,(a[0]+(b[0]-a[0])*i/8,a[1]+(b[1]-a[1])*i/8)); r+=f'L{q[0]:.1f} {q[1]:.1f} '
            return r
        for op,a in v:
            if op=='moveTo': cur=start=a[0]; q=m(ox,cur); d+=f'M{q[0]:.1f} {q[1]:.1f} '
            elif op=='lineTo': d+=line(cur,a[0]); cur=a[0]
            elif op=='curveTo':
                for i in range(1,11):
                    t=i/10; p=[(1-t)**3*cur[k]+3*(1-t)**2*t*a[0][k]+3*(1-t)*t*t*a[1][k]+t**3*a[2][k] for k in(0,1)]; q=m(ox,p); d+=f'L{q[0]:.1f} {q[1]:.1f} '
                cur=a[2]
            elif op=='qCurveTo':
                pts=list(a)
                for j in range(len(pts)-1):
                    c0=pts[j]; end=pts[j+1] if j==len(pts)-2 else ((pts[j][0]+pts[j+1][0])/2,(pts[j][1]+pts[j+1][1])/2)
                    for i in range(1,9):
                        t=i/8; p=[(1-t)**2*cur[k]+2*(1-t)*t*c0[k]+t*t*end[k] for k in(0,1)]; q=m(ox,p); d+=f'L{q[0]:.1f} {q[1]:.1f} '
                    cur=end
            elif op in('closePath','endPath'):
                if cur!=start: d+=line(cur,start)
                d+='Z '
    return d
def letters(d,fill,sw,drop=(9,9)):
    if drop:
        e(f'<path d="{d}" fill="{K}" stroke="{K}" stroke-width="{sw+8}" stroke-linejoin="round" transform="translate({drop[0]} {drop[1]})"/>')
    e(f'<path d="{d}" fill="{fill}" stroke="{K}" stroke-width="{sw}" stroke-linejoin="round" paint-order="stroke"/>')
lerp=lambda a,b,t:a+(b-a)*t
def quad(tl,tr,br,bl,arch=0,sag=0):
    def f(u,v):
        top=(lerp(tl[0],tr[0],u),lerp(tl[1],tr[1],u)-arch*4*u*(1-u)); bot=(lerp(bl[0],br[0],u),lerp(bl[1],br[1],u)-sag*4*u*(1-u))
        return lerp(bot[0],top[0],v),lerp(bot[1],top[1],v)
    return f

# ── sky ──
e(f'<rect width="{W}" height="{H}" fill="{K}"/>')
q=random.Random(5)
for i in range(330):
    x,y=q.random()*W,q.random()*1040; r=q.random()**3*4.4+.9; e(f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{r:.1f}" fill="{C}"/>')
# ringed planet
shape(circ(905,455,62),P,6,V,(20,16)); ink('M812 492 C850 520 980 450 996 414',11); ink('M812 492 C850 520 980 450 996 414',5,Y)
# rays from the clash
for i in range(64):
    a=i/64*math.tau+q.random()*.06; r1=150+q.random()*60; r2=r1+60+q.random()*330
    x,y=545,560; w=.006+.008*q.random()
    if math.sin(a)<-.42: r2=min(r2,r1+10+q.random()*50)
    blot(poly([(x+math.cos(a)*r1,y+math.sin(a)*r1),(x+math.cos(a-w)*r2,y+math.sin(a-w)*r2),(x+math.cos(a+w)*r2,y+math.sin(a+w)*r2)]),[C,Y,O][i%3])
# ── ground ──
shape('M-20 1010 L60 985 L150 1002 L260 970 L380 998 L520 972 L660 1000 L800 968 L910 992 L1020 965 V1400 H-20 Z',P,6)
for i in range(170): x=i*6; ink(f'M{x} 1000 V1100',2,'#a83465')
shape('M-20 1062 C140 1015 260 1052 420 1040 S760 1010 1020 1050 V1400 H-20 Z',G,7,DG,(-10,-26))
for i in range(60):
    x=q.random()*1000;y=1070+q.random()*90; ink(f'M{x:.0f} {y:.0f} l{14+q.random()*22:.0f} {-3-q.random()*5:.0f}',3)

# ── far crowd: little chat bots cheering ──
def fan(x,y,s,c,sh,face):
    e(f'<g transform="translate({x} {y}) scale({s})">')
    ink('M-24 40 L-46 -4',9); ink('M24 40 L48 -10',9); ink('M-24 40 L-46 -4',4,C); ink('M24 40 L48 -10',4,C)
    shape(rr(-30,22,60,50,14),c,5,sh,(10,8)); shape(rr(-36,-34,72,54,18),c,5,sh,(10,8)); shape(rr(-26,-24,52,34,9),K,0)
    ink(face,5,Y); ink('M0 -34 V-52',5); shape(circ(0,-57,7),R,4)
    ink('M-14 72 V88 M14 72 V88',9); e('</g>')
fan(500,966,.72,O,'#b85312','M-14 -12 v8 M14 -12 v8 M-10 2 q10 8 20 0'); fan(552,1000,.84,T,'#256e6c','M-18 -6 l8 -8 l8 8 M2 -6 l8 -8 l8 8 M-7 4 h14'); fan(604,962,.7,Y,'#c08a08','M-12 -10 h2 M12 -10 h2 M-10 0 q11 12 22 0')

# ── right: the glass-brained duellist ──
# cape
shape('M792 596 C880 560 960 610 985 560 C1000 700 960 800 990 905 C940 880 905 930 868 965 C872 890 820 880 800 820 Z',V,7,'#3d2560',(-26,18))
for d in ('M850 620 C880 720 860 800 872 930','M905 620 C930 720 915 800 930 890','M950 610 C960 700 950 760 962 860'): ink(d,6)
# far arm, back leg
limb(800,850,900,935,40,33,R,'#9c2413',bands=2); joint(900,935,30); limb(900,935,868,1062,31,24,GR,'#7d8385'); 
shape('M830 1052 L892 1052 L905 1098 L800 1100 Q800 1072 830 1052 Z',R,6,'#9c2413')
# front leg, lunging
limb(738,850,668,930,44,36,R,'#9c2413',bands=2); limb(662,932,700,1062,34,26,GR,'#7d8385'); joint(662,932,34)
shape('M668 1052 L736 1050 L742 1100 L622 1104 Q626 1074 668 1052 Z',R,6,'#9c2413')
# waist rings
for i in range(4): shape(rr(716+i*3,772+i*19,112-i*6,24,11),GR,5,'#7d8385',(16,6))
shape('M704 838 L838 838 L822 888 L770 906 L722 888 Z',R,6,'#9c2413')
shape(circ(771,862,20),Y,5,O,(6,6))
# chest
shape('M664 622 C700 590 840 590 880 622 C884 690 852 760 830 782 L714 782 C690 750 662 690 664 622 Z',R,7,'#9c2413',(24,18))
shape('M706 640 H838 L818 704 L772 734 L726 704 Z',Y,6,O,(14,12))
ink('M740 660 H804 M746 676 H798 M754 692 H790',6)
# neck + collar, glass dome with a brain
shape(rr(738,574,68,36,10),GR,5,'#7d8385'); 
shape('M684 604 C700 560 844 560 860 604 L842 616 H702 Z',Y,6,O,(12,8))
shape('M690 566 C668 420 876 420 854 566 Z','#bfe3df',6,'#7fc0c0',(18,14))
shape('M716 512 C700 484 724 462 744 468 C752 444 792 444 800 466 C828 460 846 488 830 512 C842 532 812 540 800 530 H744 C730 542 704 532 716 512 Z',P,5,'#ab2f63',(10,8))
ink('M744 470 C752 484 740 492 730 490 M772 454 C766 476 784 480 776 500 C770 512 782 520 778 530 M800 468 C794 484 812 490 818 484 M740 512 C752 500 762 512 756 524 M800 512 C808 502 822 506 820 516',4)
ink('M704 500 C706 474 720 458 736 450',7,'#ffffff')
# face plate
shape('M694 548 H850 L838 592 L804 604 H740 L706 592 Z',GR,6,'#7d8385',(12,8))
blot('M712 558 L762 566 L758 582 L720 576 Z'); blot('M832 558 L782 566 L786 582 L824 576 Z')
blot('M722 564 L754 570 L752 577 L726 573 Z',R); blot('M822 564 L790 570 L792 577 L818 573 Z',R)
ink('M752 592 H792',5)
for x in(684,860): shape(circ(x,556,16),R,5,'#9c2413',(6,6)); ink(f'M{x} 540 L{x+(-14 if x<700 else 14)} 498',5); shape(circ(x+(-15 if x<700 else 15),492,6),Y,4)
# near arm swings the plasma blade
limb(866,640,925,720,33,28,GR,'#7d8385'); joint(872,636,40,R,'#9c2413'); joint(925,722,25); limb(925,722,838,742,27,25,R,'#9c2413',bands=1)
limb(684,640,640,720,32,27,GR,'#7d8385'); limb(642,722,700,752,26,24,R,'#9c2413'); joint(640,722,25); joint(676,636,40,R,'#9c2413')
# blade, from her hands to the clash
defs.append('<linearGradient id="bl" x1="1" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fff7c4"/><stop offset="1" stop-color="#8fe0e4"/></linearGradient>')
shape('M758 734 L548 538 L536 548 L728 764 Z','url(#bl)',7); ink('M735 742 L566 572',4,'#ffffff')
shape('M700 706 L782 788 L764 806 L682 726 Z',Y,6,O,(8,8)); shape(circ(733,756,13),R,5)
shape('M756 768 L802 812 L788 828 L742 784 Z',K,0); 
for x,y in((716,752),(790,782)): shape(rr(x-24,y-20,50,42,16),GR,6,'#7d8385',(8,8)); ink(f'M{x-10} {y-16} V{y+16} M{x+4} {y-17} V{y+17}',4)

# ── left: the mainframe titan ──
limb(330,890,418,955,58,48,B,DB,bands=2); joint(424,958,42); limb(424,960,404,1080,44,50,O,'#b85312',bands=1)
shape('M350 1078 H462 L484 1134 H326 Z',B,7,DB,(16,10)); ink('M342 1112 H470',5)
limb(214,890,142,975,60,50,B,DB,bands=2); limb(136,980,120,1104,46,54,O,'#b85312',bands=1); joint(136,978,44)
shape('M60 1100 H178 L200 1160 H32 Z',B,7,DB,(16,10)); ink('M50 1136 H188',5)
# far arm cocked back
limb(118,640,58,742,46,40,GR,'#7d8385'); limb(56,748,112,846,42,46,B,DB,bands=2); joint(56,746,38)
shape(rr(74,830,92,82,22),O,7,'#b85312',(14,12)); ink('M96 846 V894 M118 844 V898 M140 846 V894',5)
# pelvis, belly
shape('M176 836 H372 L352 918 L274 940 L194 918 Z',DB,7,'#0e3b5c',(16,10)); shape(rr(236,846,76,46,8),Y,6,O,(10,8)); ink('M250 862 H298 M250 876 H284',5)
for i in range(3): shape(rr(186+i*4,784+i*18,176-i*8,24,8),GR,5,'#7d8385',(18,6))
# chest cabinet
shape('M108 588 L442 566 L406 796 L156 804 Z',B,8,DB,(28,20))
shape('M140 610 L410 592 L396 700 L154 708 Z',C,6,'#c9b78e',(14,10))
for x,y,a in((212,656,20),(338,647,70)):
    shape(circ(x,y,43),GR,6,'#7d8385',(12,12)); shape(circ(x,y,31),K,0)
    for k in range(3):
        t=math.radians(a+k*120); shape(circ(x+math.cos(t)*17,y+math.sin(t)*17,8.5),C,0)
    shape(circ(x,y,7),R,3)
ink('M212 613 Q275 640 338 604',5); ink('M214 699 Q275 716 336 690',5)
for i in range(7): shape(rr(172+i*31,728-i*1.6,21,18,3),[R,Y,G,C,O,R,T][i],4)
for i in range(4): ink(f'M176 {762+i*9} L{300} {756+i*9}',5)
shape(rr(320,750,60,30,4),K,0); ink('M326 766 l9 0 l5 -10 l7 20 l6 -14 l5 4 h14',4,'#8fd15a')
# near shoulder and the punch
limb(446,604,500,632,48,42,GR,'#7d8385'); limb(486,636,556,566,46,54,B,DB,bands=0); joint(492,634,38)
shape(circ(112,616,68),O,8,'#b85312',(22,20)); shape(circ(436,594,66),O,8,'#b85312',(22,20))
for x,y in((112,616),(436,594)):
    for k in range(6): t=k*math.pi/3+.3; bolt(x+math.cos(t)*46,y+math.sin(t)*46,5)
# head
shape(rr(236,528,84,56,10),GR,6,'#7d8385'); ink('M240 546 H316 M240 562 H316',5)
shape('M196 432 L214 392 L342 386 L364 426 L356 520 L320 550 H238 L202 524 Z',B,8,DB,(20,14))
shape('M186 440 L166 356 L206 402 Z',Y,6,O,(8,6)); shape('M372 432 L398 346 L354 394 Z',Y,6,O,(8,6))
shape('M206 430 L278 452 L354 424 L350 462 L280 482 L212 468 Z',K,0)
blot('M220 444 L268 460 L262 471 L224 462 Z',R); blot('M342 440 L292 460 L298 471 L340 458 Z',R); blot('M234 451 L254 458 L252 463 L236 459 Z','#ffd9a0'); blot('M328 449 L306 458 L308 463 L326 456 Z','#ffd9a0')
shape('M232 492 L328 488 L318 532 H244 Z',C,6,'#c9b78e',(8,8)); ink('M252 492 V530 M270 491 V531 M288 490 V531 M306 489 V531 M236 511 H324',5)
shape(rr(258,366,42,26,5),R,5,'#9c2413')

# ── the clash ──
shape(burst(560,536,150,66,13,3),R,7); shape(burst(560,536,112,52,12,9),Y,6); shape(burst(560,536,72,34,10,4),'#ffffff',0)
e('<g transform="translate(562 540) rotate(-38)">')
shape(rr(-66,-52,60,104,16),O,8,'#b85312',(8,14))
for i in range(4): shape(rr(-22,-58+i*29,70,31,12),O,7,'#b85312',(8,9)); ink(f'M16 {-50+i*29} v16',4)
shape(rr(-48,18,66,34,15),O,7,'#b85312',(8,10)); e('</g>')
for a,l in((-1.2,190),(-.5,200),(.5,150),(2.6,120),(-2.2,170)):
    x,y=560,536; pts=[(x+math.cos(a)*96,y+math.sin(a)*96)]
    for k in range(1,5): r=88+(l-88)*k/4; j=(.13 if k%2 else -.1); pts.append((x+math.cos(a+j)*r,y+math.sin(a+j)*r))
    ink(poly(pts,False),13); ink(poly(pts,False),6,'#fff')

# ── flying eye, upper left ──
e('<g transform="translate(86 452) rotate(-14) scale(.92)">')
shape('M-30 40 C-60 70 -40 96 -66 122 C-30 108 -26 92 -6 60 Z',O,5,R,(6,6)); shape('M-22 44 C-36 64 -30 78 -42 92 C-22 84 -18 70 -8 56 Z',Y,0)
shape('M-44 -10 L-84 -34 L-70 20 Z',R,5,'#9c2413'); shape('M44 -10 L84 -34 L70 20 Z',R,5,'#9c2413')
shape(circ(0,0,52),G,6,DG,(16,14)); shape(circ(6,-2,33),C,5,'#c9b78e',(8,8)); shape(circ(14,0,16),K,0); shape(circ(19,-6,5),'#fff',0); ink('M-24 -34 L34 -24',9); ink('M0 -52 V-74',5); shape(circ(0,-79,7),Y,4); e('</g>')

# ── yellow hill ──
shape('M-20 1240 C60 1216 90 1190 170 1186 C270 1180 300 1132 420 1124 C560 1114 640 1140 760 1122 C860 1108 930 1118 1020 1096 V1400 H-20 Z',Y,8,'#dca406',(-6,-16))
for i in range(26):
    x=30+i*38; ink(f'M{x} {1232-(x/1000)**.5*118+q.random()*26:.0f} q8 -7 18 -3',4)

# ── the little terminal, late for the fight ──
e('<g transform="translate(168 1168) rotate(-9) scale(1.06)">')
ink('M-34 52 C-60 74 -84 66 -104 88',17); ink('M-34 52 C-60 74 -84 66 -104 88',8,GR); shape('M-132 72 L-98 78 L-92 108 L-140 110 Z',R,5,'#9c2413')
ink('M30 54 C52 78 74 70 84 92',17); ink('M30 54 C52 78 74 70 84 92',8,GR); shape('M66 86 L104 78 L120 104 L70 112 Z',R,5,'#9c2413')
ink('M-56 10 C-92 0 -96 -30 -84 -48',17); ink('M-56 10 C-92 0 -96 -30 -84 -48',8,GR); shape(circ(-84,-60,25),R,6,'#9c2413',(8,8)); ink('M-100 -48 q14 10 30 2',4)
shape('M-64 -62 L58 -70 L68 52 L-58 60 Z',C,7,'#c9b78e',(14,12)); shape('M58 -70 L84 -54 L90 38 L68 52 Z','#c9b78e',6)
shape(rr(-46,-52,92,72,14),K,5); ink('M-28 -32 l16 9 l-16 9',7,'#8fd15a'); ink('M30 -32 l-16 9 l16 9',7,'#8fd15a'); ink('M-14 6 q14 -14 30 0',6,'#8fd15a'); ink('M-46 38 H10',5); shape(circ(38,36,6),R,3)
ink('M60 8 C96 4 104 -8 118 -22',17); ink('M60 8 C96 4 104 -8 118 -22',8,GR); shape(circ(126,-34,27),R,6,'#9c2413',(8,8)); ink('M112 -20 q16 10 32 0',4); e('</g>')
for y in(1130,1156,1186): ink(f'M8 {y} h{34+(y%7)*5}',5)

# ── toaster, unimpressed, on the hill ──
e('<g transform="translate(862 1092) rotate(5)">')
for x,r,yy in((-24,-12,-104),(22,14,-128)): shape('M-24 24 V-10 C-38 -34 -10 -44 0 -38 C10 -44 38 -34 24 -10 V24 Z',O,5,'#8a4310',(7,6),tf=f'translate({x} {yy}) rotate({r})')
shape('M-78 34 V-30 C-78 -62 -56 -72 -30 -72 H34 C62 -72 80 -60 80 -30 V34 Z',GR,7,'#7d8385',(16,14)); blot(rr(-46,-78,40,12,5)); blot(rr(6,-78,40,12,5))
ink('M-48 -34 L-10 -28 M12 -28 L50 -34',8); shape(circ(-28,-14,12),'#fff',5); shape(circ(32,-14,12),'#fff',5); blot(circ(-32,-11,5)); blot(circ(28,-11,5)); ink('M-14 16 Q4 6 24 14',6)
shape(rr(-88,34,178,16,7),K,0); shape(rr(80,-24,20,12,5),R,4); e('</g>')

# ── words ──
letters(text('BATTLE','b',quad((52,120),(585,58),(560,222),(70,296),26,10),22),Y,7,(8,9))
letters(text('OF THE','b',quad((612,78),(742,64),(738,132),(618,146)),18),O,6,(5,6))
letters(text('A.I.s','l',quad((600,170),(952,40),(962,330),(588,342),0,-10),14),Y,8,(10,11))
def plain(s,f,x,y,w,h,col,skew=.16,sw=0,lean=0):
    d=text(s,f,lambda u,v:(x+u*w+v*h*skew,y-v*h-u*lean),16); e(f'<path d="{d}" fill="{col}"'+(f' stroke="{K}" stroke-width="{sw}"' if sw else '')+'/>')
plain('THEY PASSED THE TEST--','b',356,1196,470,38,K); plain('NOW THEY WANT A REMATCH!','b',350,1246,506,38,K)
plain('YAGO','l',352,1322,196,52,K,0); plain('COMICS','l',566,1322,232,52,R,0,5)
shape(burst(908,1262,74,50,13,8),R,6); e('<g transform="rotate(-10 908 1262)">'); plain('ONLY','b',876,1254,58,24,C,.1); plain('75¢','l',868,1294,78,34,Y,0,0); e('</g>')

svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}"><defs><filter id="ink" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="3.2"/></filter>{"".join(defs)}</defs><g filter="url(#ink)">{"".join(out)}</g><rect x="4" y="4" width="{W-8}" height="{H-8}" fill="none" stroke="{K}" stroke-width="9"/></svg>'
open('art.svg','w').write(svg)
