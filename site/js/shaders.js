export const QUAD = `#version 300 es
out vec2 uv;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);uv=p*.5+.5;gl_Position=vec4(p,0,1);}`;

// Tiling noise baked once into a 3D texture on the visitor's GPU, so it costs no download.
export const NOISE = `#version 300 es
precision highp float;precision highp int;in vec2 uv;out vec4 o;uniform float uZ;
uvec3 h3(ivec3 q){uvec3 v=uvec3(q)*uvec3(1597334673u,3812015801u,2798796415u);uint n=v.x^v.y^v.z;return n*uvec3(1597334673u,3812015801u,2798796415u);}
vec3 r3(ivec3 q){return vec3(h3(q)>>8)/16777215.;}
ivec3 wrap(ivec3 q,int f){return (q%f+f)%f;}
float wor(vec3 p,int f){p*=float(f);ivec3 i=ivec3(floor(p));vec3 w=fract(p);float m=1.;
for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){ivec3 c=ivec3(x,y,z);vec3 d=vec3(c)+r3(wrap(i+c,f)+f*7)-w;m=min(m,dot(d,d));}
return 1.-min(sqrt(m),1.);}
float gr(ivec3 c,vec3 d,int f){return dot(r3(wrap(c,f)+f*13)*2.-1.,d);}
float per(vec3 p,int f){p*=float(f);ivec3 i=ivec3(floor(p));vec3 w=fract(p),u=w*w*w*(w*(w*6.-15.)+10.);
#define G(a,b,c) gr(i+ivec3(a,b,c),w-vec3(a,b,c),f)
return mix(mix(mix(G(0,0,0),G(1,0,0),u.x),mix(G(0,1,0),G(1,1,0),u.x),u.y),mix(mix(G(0,0,1),G(1,0,1),u.x),mix(G(0,1,1),G(1,1,1),u.x),u.y),u.z);}
void main(){vec3 p=vec3(uv,uZ);
float w=wor(p,4)*.6+wor(p,8)*.28+wor(p,16)*.12,n=.5+.62*(per(p,3)+per(p,6)*.5+per(p,12)*.25);
float b=clamp(mix(n,w,.42),0.,1.),d=wor(p,6)*.55+wor(p,12)*.3+wor(p,24)*.15;
o=vec4(clamp((b-.22)*1.7,0.,1.),d,0,1);}`;

const COMMON = `#version 300 es
precision highp float;precision highp sampler3D;in vec2 uv;
uniform vec2 uRes;uniform vec3 uCam,uCrater;uniform float uPitch,uTime,uEmber;uniform sampler3D uNoise;
vec3 ray(vec2 q){return vec3((q.x-.5)*uRes.x/uRes.y,q.y-.5+uPitch,1.);}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}`;

// One march, light and cover only. rg: cloud in front of the subject, ba: cloud behind it.
export const CLOUDS = COMMON + `
out vec4 o;uniform sampler2D uDeck,uPrev;
uniform vec4 uDeckR;uniform float uSplit,uClear,uVeil,uBlend,uFrame,uCover;uniform int uSteps;
float base(vec3 p,float lod){vec3 q=vec3(p.x,p.y*1.25,p.z)/12.+vec3(uTime*.0026,0,uTime*.0009);
 return textureLod(uNoise,q,lod).r*.74+textureLod(uNoise,q*.29+vec3(.37,.11,.71),lod).r*.36;}
float cover(vec3 p){return textureLod(uDeck,vec2((p.y-uDeckR.x)/uDeckR.y,.5),0.).r*uCover+uVeil*.7*smoothstep(7.,1.,abs(p.y-uCam.y));}
float raw(vec3 p,float lod){float c=cover(p);return c>.02?base(p,lod)-(1.-c):0.;}
float dens(vec3 p,float t,float lod){
 float c=cover(p),d=0.;
 if(c>.02){float n=base(p,lod);d=n-(1.-c);
  float r=length((p.xy-uCam.xy)*vec2(.7,1.))+(n-.5)*2.6; // the opening the camera keeps in front of itself
  d-=(1.-smoothstep(uClear*.4,uClear*1.5,r))*(1.-smoothstep(7.,13.,t))*smoothstep(.5,2.4,uClear)*.8;}
 if(uEmber>.01){vec3 q=p-uCrater;if(q.y>-.4&&abs(q.z)<6.){float w=.7+q.y*.42,n=textureLod(uNoise,(q-vec3(q.y*.5+uTime*.03,uTime*.13,0))/9.,0.).r;
  float r=length(vec2(q.x-q.y*.42-(n-.5)*q.y*.5,q.z));d=max(d,(1.-smoothstep(w*.35,w*1.15,r))*(n*1.5-.2)*smoothstep(-.4,.3,q.y)*exp(-q.y*.04)*uEmber*.8);}}
 return d;}
void main(){
 vec3 rd=ray(uv);float len=length(rd),j=fract(ign(gl_FragCoord.xy)+uFrame*.61803399);
 const float T0=.45,T1=64.;float N=float(uSteps),k=log(T1/T0)/N;
 const vec3 L=vec3(.58,.70,.12);
 float ta=1.,tb=1.,ca=0.,cb=0.;
 for(int i=0;i<uSteps;i++){
  float t=T0*exp((float(i)+j)*k),dt=t*k*len;vec3 p=uCam+rd*t;
  if(p.y<0.)break;
  float lod=clamp(log2(t/14.),0.,2.5),d=dens(p,t,lod);
  if(d>0.){
   if(t<44.)d-=((1.-textureLod(uNoise,p/3.7+uTime*.004,clamp(log2(t/7.),0.,3.)).g)*.24+(t<12.?(1.-textureLod(uNoise,p/1.31,0.).g)*.09*smoothstep(12.,6.,t):.045))*(1.-smoothstep(.12,.5,d)*smoothstep(3.,9.,t));
   if(d>0.){
    float s=max(raw(p+L*.55,lod+.3),0.)+max(raw(p+L*1.6,lod+.8),0.)*1.4;
    float am=(1.-smoothstep(3.,9.,t))*clamp(.62-d*.9,0.,.6);
    float c=clamp(exp(-s*3.4)*(.5+.75*(1.-exp(-d*14.)))*1.15+am,0.,1.);
    if(uEmber>.01){vec3 q=p-uCrater;c=mix(c,min(c+1.3*exp(-length(q*vec3(1.,.8,1.))*.36),1.),uEmber);}
    float al=1.-exp(-min(d*3.4,1.)*mix(.8,4.2,smoothstep(1.5,9.,t))*dt*smoothstep(.3,1.6,t));
    al*=mix(1.,.55,smoothstep(20.,60.,t));
    if(t<uSplit){ca+=ta*al*c;ta*=1.-al;}else{cb+=tb*al*c;tb*=1.-al;if(tb<.02||ta*tb<.015)break;}
   }}}
 o=mix(texture(uPrev,uv),vec4(ca,1.-ta,cb,1.-tb),uBlend);}`;

// Art. The page draws tone, not color: r = stone light, g = cloud light, b = stone cover, a = all cover.
export const LAYER_V = `#version 300 es
uniform vec4 uBox;uniform float uFlipY;out vec2 st,scr;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);st=q;vec2 p=uBox.xy+(q*2.-1.)*uBox.zw;st.y=mix(1.-st.y,st.y,uFlipY);scr=p*.5+.5;gl_Position=vec4(p,0,1);}`;
export const LAYER = `#version 300 es
precision highp float;in vec2 st,scr;out vec4 o;uniform sampler2D uTex;uniform float uFlipX,uWater,uTime,uAlpha,uFade,uWide,uRipple,uUp;uniform vec4 uMap,uDeep,uLid;uniform vec2 uTrim;uniform int uKind; // 0 stone, 1 sky cloud, 2 the photograph itself
void main(){vec2 p=st,gx=dFdx(st),gy=dFdy(st);
 if(uWater>0.)p.x+=(sin(scr.y*210.+uTime*1.3)*.5+sin(scr.y*97.-uTime*.9))*.012*(1.+2.*p.y);
 vec2 e=step(vec2(0),p)*step(p,vec2(1));p.x=mix(p.x,1.-p.x,uFlipX);
 float dk=0.,lid=0.; // wide: fills the window; past its edges the picture goes on as its own mirror image
 if(uWide>.5){vec2 m=uMap.xy+vec2(scr.x,1.-scr.y)*uMap.zw;gx=dFdx(m)/vec2(1.,uTrim.y);gy=dFdy(m)/vec2(1.,uTrim.y);
  m.x+=uRipple*max(0.,m.y-.61)*(sin(m.y*330.-uTime*1.1)*.6+sin(m.y*141.+uTime*.8));dk=uDeep.a*smoothstep(.7,.98,m.y);float ld=uLid.a*smoothstep(0.,-.3,m.y);
  lid=ld;float up=m.y<0.?uUp:1.;m=1.-abs(1.-mod(m,2.));p=vec2(m.x,(m.y-uTrim.x)/uTrim.y);e=step(vec2(0),p)*step(p,vec2(1));e.y*=up;}
 vec4 t=textureGrad(uTex,p,gx,gy)*e.x*e.y;t=mix(mix(t,vec4(uDeep.rgb,1),dk),vec4(uLid.rgb,1),lid);float a=t.a,l=a>.001?dot(t.rgb,vec3(.2627,.678,.0593))/a:0.;
 float fd=smoothstep(-.001,uFade,1.-p.y);a*=fd;t*=fd;
 if(uKind==2){o=t*uAlpha;return;}
 a*=uAlpha;if(uWater>0.)a*=.55*smoothstep(1.,.35,1.-p.y);
 o=uKind==1?vec4(0,l*a,0,a):vec4(l*a,0,a,a);}`;

export const COMP = `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D uTex;uniform vec2 uPx;uniform float uNear;
void main(){vec2 d=uPx*.75;vec4 c=texture(uTex,uv)*.28;
c+=(texture(uTex,uv+d)+texture(uTex,uv+vec2(-d.x,d.y))+texture(uTex,uv+vec2(d.x,-d.y))+texture(uTex,uv-d))*.12;
d*=1.5;c+=(texture(uTex,uv+vec2(d.x,0))+texture(uTex,uv-vec2(d.x,0))+texture(uTex,uv+vec2(0,d.y))+texture(uTex,uv-vec2(0,d.y)))*.06;
vec2 q=mix(c.ba,c.rg,uNear);o=vec4(0,q.x,0,q.y);}`;

// The darkroom. Tone becomes color here, for the scene we are leaving (A) and the one coming (B),
// and B develops in A: darkest areas first, with a thin bright line at the front.
export const FINAL = COMMON + `
out vec4 o;uniform sampler2D uA,uB,uLut,uPhoto,uPhotoB;uniform float uP,uHalfA,uHalfB,uBurst,uSeed,uSea,uText,uOver,uOpen,uMode,uRad,uHalfTop;uniform vec2 uPhotoOn,uScrim,uTopS,uFrom;
uniform vec4 uDisc,uCalm;uniform vec4 uL[20]; // four looks of five vec4: A, A left, B, B left. uMode: 0 tone, 1 out of the circle, 2 into it, 3 wipe to the plumb line, 4 print dots
float h(float n){return fract(sin(n*91.7+uSeed*17.3)*43758.5453);}
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 lut(float t,float row){return texture(uLut,vec2(clamp(t,.001,.999),(row+.5)/6.)).rgb;}
struct Bg{float e,w,disc,star,glow;};
vec3 look(int i,sampler2D T,vec2 q,vec2 s,Bg b,float side,float top){int k=i*5;bool ph=(i<2?uPhotoOn.x:uPhotoOn.y)>.5;float ov=ph?0.:uOver;top=ph?smoothstep(39.,45.,s.y)*.9*(i<2?uTopS.x:uTopS.y):top;vec4 a0=uL[k],a1=uL[k+1],a2=uL[k+2],a3=uL[k+3],a4=uL[k+4];
 vec4 g=texture(T,q);float g0=g.b;g.rb*=1.-side*ov;g.a-=ov*side*g0;
 float bg=mix(a0.x,a0.y,a3.z>.5?smoothstep(0.,.62,b.e):pow(uv.y,.7));
 bg=mix(bg,a3.w,b.disc*a4.w)+b.star*a4.x+b.glow*a4.y;
 if(a3.z>.5&&b.e<0.)bg=mix(a3.x,a3.y,clamp(b.w,0.,1.));
 float cs=side;bg=mix(mix(bg,a4.z,cs),a0.y,top);
 float cc=max(g.a-g.b,0.)*(1.-.9*b.disc*a4.w)*(i==0?1.-smoothstep(uOpen-5.,uOpen+5.,s.y):1.),ct=mix(a0.z,a0.w,cc>.003?clamp(g.g/cc,0.,1.):0.);ct=mix(mix(ct,a4.z,cs*.9),a0.y,top);
 g.a=cc+g.b;float sc=g.b,l=sc>.003?clamp(g.r/sc,0.,1.):0.;
 if(a2.x>.5){ // printed: halftone dots or engraver's lines, cut from the stone's tone
  float ang=radians(a2.z),cell=a2.y*.01*uRes.y;mat2 R=mat2(cos(ang),-sin(ang),sin(ang),cos(ang));
  vec2 c=R*(q*uRes)/cell,id=floor(c)+.5;vec2 at=a2.x<1.5?(id*R)*cell/uRes:vec2(q.x,(floor(c.y)+.5)*cell/uRes.y);
  vec4 m=texture(T,at);float ink=m.b>.02?(1.-pow(clamp(m.r/m.b,0.,1.),.8))*m.b:0.;ink=ink*.94+.06*m.b;
  float ed=.9/cell,dd=a2.x<1.5?length(c-id):abs(c.y-id.y),rad=a2.x<1.5?sqrt(ink/3.1416)*(1.+.25*ink*ink*ink):ink*.5;
  float dots=(1.-smoothstep(-ed,ed,dd-rad))*smoothstep(0.,.02,ink);
  vec3 p=mix(lut(mix(bg,ct,clamp(cc/max(1.-sc,.01),0.,1.)),a1.w),lut(a2.w,a1.w),sc);
  return mix(p,lut(a3.x,a1.w),dots);}
 float up=pow(sin(clamp(l/a1.x,0.,1.)*1.5708),1.25),f=clamp((l-a1.x)/(1.-a1.x),0.,1.);f=f*f*(3.-2.*f);
 float st=l<a1.x?up:1.-(1.-a1.y)*f;
 float wl=fwidth(l);st=max(st,(1.-smoothstep(.8,2.,abs(l-a1.x)/max(wl,1e-4)))*smoothstep(.004,.02,wl)); // the Mackie line keeps a minimum width
 st=mix(l,st,a1.z);
 if(ph){vec4 f=i<2?texture(uPhoto,q):texture(uPhotoB,q);if(f.a>.004){vec3 r=mix(lut((bg*(1.-g.a)+ct*cc)/max(1.-sc,.004),a1.w),f.rgb/f.a,sc);return mix(mix(r,lut(a4.z,a1.w),side*(i<2?uScrim.x:uScrim.y)),lut(a0.y,a1.w),top);}}
 return lut(bg*(1.-g.a)+ct*cc+st*sc,a1.w);}
void main(){
 vec2 q=uv,s=(uv-.5)*vec2(uRes.x/uRes.y,1.)*100.; // s: % of window height from the middle, y up
 if(uBurst>.002)for(int i=0;i<3;i++){float c=h(float(i)+3.)*.8+.1,w=.012+.05*h(float(i)+9.);if(abs(uv.y-c)<w)q.x+=(h(float(i)+20.)-.5)*.07*uBurst;}
 vec3 r=ray(uv);Bg b=Bg(r.y,0.,0.,0.,0.);
 b.disc=(1.-smoothstep(-.12,.12,length(s-uDisc.xy)-uDisc.z));
 vec2 hz=r.xy-(uCrater.xy-uCam.xy)/(uCrater.z-uCam.z);
 if(r.y>0.){vec2 g=r.xy*58.,i=floor(g);float n=h2(i);vec2 f=fract(g)-vec2(h2(i+7.),h2(i+19.))*.8-.1;b.star=smoothstep(.93,1.,n)*smoothstep(.07,0.,length(f))*smoothstep(.03,.4,r.y)*(.8+.2*sin(uTime+n*40.));b.glow=exp(-length(hz*vec2(1.,.85))*5.5);}
 else if(uSea>.5){
  float t=uCam.y/-r.y;vec2 p=vec2(uCam.x+r.x*t,uCam.z+t);float lod=clamp(log2(t/7.),0.,5.),fr=exp(-t*.02);
  float w=(textureLod(uNoise,vec3(p.x*.045,p.y*.11,uTime*.017),lod).g-.5)+(textureLod(uNoise,vec3(p.x*.13+.3,p.y*.31,uTime*.03),lod).g-.5)*.7;
  b.w=.24+w*.55*fr+.18*exp(r.y*9.);
  b.w+=exp(-abs(r.x-uDisc.x*.01+w*.22)*11.)*smoothstep(.0,.22,w+.06)*exp(r.y*1.2)*.8*(1.-uEmber);
  b.w+=exp(-abs(hz.x+w*.3)*6.)*smoothstep(-.06,.26,w+.1)*exp(r.y*3.)*.75*uEmber;}
 float side=uText*(1.-smoothstep(.45,1.,length((s-uCalm.xy)/uCalm.zw))),top=smoothstep(36.,46.,s.y)*.75;
 int ia=s.x<uHalfA||s.y>uHalfTop?1:0,ib=s.x<uHalfB||s.y>uHalfTop?3:2;if(uHalfA<-900.)ia=0;if(uHalfB<-900.)ib=2;
 vec3 c=vec3(0);
 if(uP<.999)c=look(ia,uA,q,s,b,side,top);
 if(uP>.001){
  // One edge crosses the window and leaves the next scene behind it. Nothing dissolves in patches.
  float na=textureLod(uNoise,vec3(s*.012,.3),0.).r-.5,nb=textureLod(uNoise,vec3(s*.045,.6),0.).g-.5,nc=textureLod(uNoise,vec3(s*.11,.1),0.).g-.5;
  float W=uRes.x/uRes.y*50.,px=100./uRes.y,k=1.,d;vec3 n=look(ib,uB,q,s,b,side,top);
  if(uMode==4.){ // Olympus breaks into ink dots, from the cloud deck upward
   float t=uv.y+(na+nb)*.3,e=uP*1.8-.4,z=smoothstep(e-.24,e+.24,t),ed=.9/(.011*uRes.y);vec2 cc=mat2(.924,-.383,.383,.924)*(uv*uRes)/(.011*uRes.y);
   k=smoothstep(-ed,ed,length(fract(cc)-.5)-z*.76);k=max(k,1.-smoothstep(e-.26,e-.2,t));}
  else if(uMode==1.){ // coral opens out of the circle
   d=length(s-uDisc.xy)-mix(-8.,length(vec2(W,50.))+length(uDisc.xy)+8.,pow(uP,1.5))+(na*9.+nb*4.)*smoothstep(0.,.3,uP);k=1.-smoothstep(-.35,.35,d);}
  else if(uMode==5.){ // a bank of cloud rises
   float Y=mix(-78.,80.,uP),p1=textureLod(uNoise,vec3(s*.011+vec2(0.,uP*.2),.3),3.2).r-.5,p2=textureLod(uNoise,vec3(s*.026,.55),2.4).r-.5,p3=textureLod(uNoise,vec3(s*.07,.2),1.6).r-.5,bn=p1*1.5+p2*.9+p3*.3;d=s.y-Y+p1*20.;k=1.-smoothstep(-1.,1.,d);
   float a=smoothstep(.0,.14,.9+bn-abs(d)/(d>0.?17.:26.));c=mix(c,n,k);k=0.;c=mix(c,mix(vec3(1.,.955,.87),vec3(1.,.77,.6),smoothstep(0.,1.,clamp(.34-(p2*2.6+p3*2.)-d*.026,0.,1.))),a);}
  else if(uMode==3.){ // the plumb line sweeps across
   d=s.x-mix(-W-1.,W+1.,uP);k=1.-smoothstep(-px,px,d);c=mix(c,n,k);k=0.;c=mix(c,vec3(.047,.086,.408),1.-smoothstep(px,px*2.2,abs(d)));}
  else if(uMode==6.){ // the tide comes in
   d=s.y-mix(-57.,58.,uP)-sin(s.x*.11+uTime*.9)*1.3-sin(s.x*.29-uTime*1.3)*.55-na*5.;k=1.-smoothstep(-px,px,d);
   n=mix(n,lut(.3,4.),.55*smoothstep(-16.,0.,d));c=mix(c,n,k);k=0.;float g2=abs(d+2.6+sin(s.x*.17-uTime)*.8);
   c=mix(c,vec3(.99,.965,.89),max(1.-smoothstep(.22,.22+px*1.6,abs(d)),.6*(1.-smoothstep(.1,.1+px*1.6,g2))));}
  else if(uMode==7.){ // lava light spreads from the crater
   d=length((s-uFrom)*vec2(1.,1.15))-mix(-6.,length(vec2(W,58.))+length(uFrom)+8.,pow(uP,1.35))+na*12.+nb*5.;k=1.-smoothstep(-.3,.3,d);
   c*=mix(1.,smoothstep(-6.,30.,d),smoothstep(0.,.1,uP));c=mix(c,n,k);k=0.;c+=vec3(1.,.36,.12)*(exp(-abs(d)*(d>0.?.28:.5))*.8)*smoothstep(0.,.08,uP);c=mix(c,vec3(1.,.95,.82),(1.-smoothstep(.12,.5,abs(d))));}
  c=mix(c,n,uP>=.999?1.:k);}
 float L=dot(c,vec3(.26,.68,.06)),g=h2(gl_FragCoord.xy+floor(uTime*10.)*vec2(13.,7.))-.5;
 o=vec4(c+g*.05*(.3+2.2*L*(1.-L)),1);}`;
