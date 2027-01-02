import * as T from "three";
import { MAX_LIGHTS, shared } from "../../../voxel/material";
import { sources } from "./layout";
import { fieldBounds } from "../../lighting/probe";

const vertexShader = /* glsl */ `
  varying vec3 P, N, tint;
  varying vec2 tex;
  #ifdef SCATTER
    attribute vec4 placement;
  #endif
  void main(){
    tex=uv;
    N=mat3(modelMatrix)*normal;
    #ifdef SCATTER
      float turn=placement.x*34.81+placement.z*15.24;
      mat2 rot=mat2(cos(turn),sin(turn),-sin(turn),cos(turn));
      float fade=1.-smoothstep(REACH-6.,REACH,distance(cameraPosition,placement.xyz));
      vec3 offset=position*placement.w*fade;
      offset.xz=rot*offset.xz;
      N.xz=rot*N.xz;
      #ifdef GRASS
        tint=color;
        tint.r*=1.15+.64*fract(turn);
      #else
        tint=vec3(2.21+.68*fract(turn));
        offset.y+=placement.w*fade*.044;
      #endif
      P=placement.xyz+offset;
    #elif defined(USE_INSTANCING)
      P=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
      tint=instanceColor;
      tex=vec2((.5-position.y)*instanceMatrix[1].y,(.5+position.y)*instanceMatrix[1].y);
    #else
      P=(modelMatrix*vec4(position,1.)).xyz;
      tint=color;
    #endif
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  }
`;

const fragmentShader = /* glsl */ `
  varying vec3 P, N, tint;
  varying vec2 tex;
  uniform sampler2D grain, stone, earth, leaves, field;
  uniform vec4 sources[FIRE_COUNT], dynPos[MAX_DYNAMIC];
  uniform vec3 dynColor[MAX_DYNAMIC], sunDirection;
  uniform int dynCount;
  uniform float time;
  float sat(float x){return clamp(x,0.,1.);}
  float sq(float x){return x*x;}
  vec3 stucco(float layer, vec3 normal) {
    float side=abs(normal.x)>.5?P.z-330.:P.x-75.75;
    vec2 p=floor(vec2(side,P.y-12.)*24.)/24.;
    vec3 red=vec3(.58,.056,.022), cream=vec3(.76,.55,.32), jade=vec3(.014,.243,.193);
    vec3 c=red;
    float span=layer<4.15?3.16:4.64;
    vec2 q=vec2(abs(mod(p.x+span*.5,span)-span*.5),p.y);
    if(layer>4.25 && layer<4.35) return mix(cream,jade,step(.72,fract(p.x*2.)));
    if(layer>4.15 && layer<4.25 && abs(normal.x)>.5 && q.x<1.04 && p.y<3.61){
      return q.x<.76 && p.y<3.22?vec3(.029,.006,.003):cream;
    }
    q.y-=layer<4.15?5.88:layer<4.25?2.28:9.04;
    float ring=length(q-vec2(.62,.26));
    if(ring<.64)c=cream;
    if(ring<.46)c=jade;
    if(ring<.28)c=vec3(.048,.01,.006);
    if(ring<.135)c=cream;
    float teeth=step(.14,mod(q.x,.33));
    if(q.x<.91 && q.y<-.41 && q.y>-.97)c=mix(cream,red,.82*teeth);
    if(q.x<.23 && abs(q.y+.04)<.6)c=vec3(.895,.366,.048);
    if(abs(q.y-.93)<.18 || abs(q.y+1.19)<.104)c=cream;
    if(abs(q.y-.93)<.08 && teeth>.5)c=jade;
    if(q.x>1.19 && abs(q.y)<1.03)c=mix(jade,cream,step(.64,fract((q.y+q.x)*2.)));
    return c;
  }
  vec2 local(vec2 uv){return texture2D(field,uv).rg*31.875;}
  const vec2 area=vec2(${fieldBounds.width}.,${fieldBounds.depth}.);
  float block(vec2 uv,vec2 d){return sat((local(uv+d/area).r-P.y-.03)/(length(d)+.06));}
  float contact(vec2 uv,vec3 n) {
    vec2 u=vec2(.19,.0), v=vec2(.0,.19);
    uv+=n.xz*.19/area;
    float near=block(uv,u)+block(uv,-u)+block(uv,v)+block(uv,-v);
    float far=block(uv,6.*u)+block(uv,-6.*u)+block(uv,6.*v)+block(uv,-6.*v);
    return max(.18,1.-near*.28-far*.145);
  }
  vec3 action(vec3 n) {
    vec3 l=vec3(0.);
    for(int i=0;i<MAX_DYNAMIC;i++){
      if(i>=dynCount)break;
      vec3 delta=dynPos[i].xyz-P;
      float r=length(delta);
      l+=dynColor[i]*sq(sat(1.-r/dynPos[i].w))*(.46+sat(dot(n,delta/max(r,.01))));
    }
    return l;
  }
  vec3 haze(vec3 col,float distanceM) {
    float d=max(0.,distanceM-5.);
    float ground=exp(-max(P.y,0.)*.35);
    float fog=1.-exp(-d*(.0027+.0028*ground)-d*d*.000014);
    vec3 air=mix(vec3(.103,.067,.057),vec3(.174,.083,.079),smoothstep(34.,147.,d));
    air*=1.-.34*smoothstep(6.,31.,P.y);
    #if defined(CROWN) || defined(BARK)
      fog+=.1*smoothstep(35.,130.,d);
      fog=min(fog,.79+.17*smoothstep(160.,550.,d));
    #else
      fog*=.73;
    #endif
    float rim=pow(sat(dot(sunDirection,normalize(P-cameraPosition))),4.);
    air+=vec3(.42,.17,.053)*rim;
    return mix(col,air,min(1.,fog));
  }
  void main(){
    vec3 toEye=cameraPosition-P;
    float range=length(toEye);
    vec3 V=toEye/range;
    vec3 n=normalize(N);
    vec2 uv=(P.xz-vec2(${fieldBounds.x}.,${fieldBounds.z}.))/area;
    bool inCourt=all(lessThan(abs(uv-.5),vec2(.5)));
    bool chamber=P.y>=11.99 && ((P.y<=27.01 && abs(P.z-330.)<=18.01 && abs(P.x-72.)<=10.51) ||
      (P.y<=15.51 && abs(P.z-316.)<=1.26 && P.x>=82.49 && P.x<91.01));
    vec3 albedo;
    float ao=1.,wet=0.,rough=.76;
    vec3 reflection=vec3(0.);
    #if defined(CROWN) || defined(BARK)
      #ifdef CROWN
        vec4 sampleLeaf=texture2D(leaves,tex);
        if(sampleLeaf.a<.35)discard;
        float leaf=sampleLeaf.r/max(.35,sampleLeaf.a);
        float rim=pow(sat(dot(sunDirection,-V)),4.);
        float lit=leaf*tint.r*(.68+sampleLeaf.g*.87);
        float edge=smoothstep(.63,1.,tex.y+.17*sampleLeaf.b);
        albedo=mix(vec3(.017,.036,.009),vec3(.182,.201,.052),tint.g*.62+sampleLeaf.g*.38);
        vec3 col=albedo*lit*lit*vec3(.9,.85,.68)*(.8+2.3*rim)+edge*sq(leaf)*vec3(.113,.085,.036);
      #else
        vec4 wood=texture2D(grain,vec2(P.x+P.z,P.y*.14)*.18);
        vec3 col=mix(vec3(.012,.008,.007),vec3(.094,.052,.029),wood.g)*sq(wood.r*.42+wood.b)*tint.r;
      #endif
      gl_FragColor=vec4(haze(col,range),1.);
      #include <colorspace_fragment>
      return;
    #elif defined(GRASS)
      n=vec3(.05,.98,.05);
      albedo=mix(vec3(.19,.185,.042),vec3(.041,.109,.022),tint.g)*sq(tint.r);
      if(tint.g>1.5)albedo=vec3(.93,.68,.55);
    #else
      vec3 U=abs(n.x)>.5?vec3(0.,0.,1.):vec3(1.,0.,0.);
      vec3 W=abs(n.y)>.5?vec3(0.,0.,1.):vec3(0.,1.,0.);
      vec2 st=vec2(dot(U,P),dot(W,P));
      vec4 detail=texture2D(grain,st*.043);
      vec4 broad=texture2D(grain,st*.0127+vec2(.37,.21));
      #ifdef SOIL
        vec4 soil=texture2D(earth,st*.086,-.78);
        float grit=sq(max(.11,(soil.r-.55)*1.57+.55))*1.57;
        float trail=texture2D(field,uv).b;
        vec4 scree=texture2D(grain,st*.154,-.57);
        float track=.39*detail.b+.22*broad.b+.16*scree.b+.23*soil.a-.32*trail;
        float grass=smoothstep(.42,.585,track)*smoothstep(.15,.44,soil.a);
        float rain=.43*soil.a+.38*detail.b+.19*broad.g;
        float alley=step(151.,P.z)*step(P.z,184.)*step(abs(P.x-36.8),3.7);
        wet=smoothstep(.38,.58,rain)*(1.-grass*.61);
        wet=mix(wet,smoothstep(.31,.56,rain),alley);
        albedo=mix(vec3(.26,.121,.066),vec3(.089,.128,.022),grass)*grit*(.41+detail.g*1.08)*(1.-.52*wet);
        albedo*=.75+.48*scree.g;
        float gravel=smoothstep(.61,.76,scree.a*.57+scree.g*.43);
        albedo=mix(albedo,vec3(.239,.198,.144)*(.52+scree.r),gravel*(1.-.74*grass));
        vec2 ripple=(soil.gb-.5)*(1.18-.93*wet)+(detail.ga-.5)*.039;
        n=normalize(n+U*ripple.x+W*ripple.y);
        rough=mix(.53,.134,wet);
        float fresnel=.042+.958*pow(1.-sat(dot(n,V)),5.);
        reflection=vec3(.168,.111,.132)*fresnel*wet*(.09+.39*wet);
        vec3 skyRay=reflect(-V,n);
        reflection+=vec3(1.,.47,.17)*pow(sat(dot(skyRay,sunDirection)),10.)*wet*(.09+fresnel);
        for(int j=0;j<4;j++){
          vec2 diff=abs(P.xz-sources[j].xz);
          ao*=.22+.78*smoothstep(.39,.92,max(diff.x,diff.y));
          vec3 ray=reflect(-V,n);
          vec3 fire=sources[j].xyz-P;
          vec3 delta=normalize(fire)-ray;
          float horizontal=dot(delta.xz,normalize(vec2(ray.z,-ray.x)));
          float streak=exp(-sq(horizontal)*2440.-sq(delta.y)*68.);
          reflection+=(sources[j].w<0.?vec3(.06,1.,.86):vec3(1.,.4,.108))*streak*wet*(.41+soil.r*1.8)*detail.g*2./(1.+.003*dot(fire,fire));
        }
      #else
        float density=n.y>.5?.125:P.z>218.|| (P.z>181.&&P.x>57.)?.0625:.125;
        vec4 rock=texture2D(stone,(st+.0001)*density,-.68);
        float wash=.6*broad.b+.4*detail.b;
        float moss=smoothstep(.62,.82,rock.a*.46+wash*.42+.12*detail.r);
        float lichen=smoothstep(.68,.81,detail.g*.41+rock.a*.59);
        albedo=mix(vec3(.382,.312,.261),vec3(.115,.102,.109),wash)*sq(rock.r)*2.18*(.44+detail.g*.99);
        albedo=mix(albedo,vec3(.078,.099,.027)*rock.r,moss);
        albedo+=vec3(.079,.093,.049)*lichen;
        if(tint.r<.6)albedo=vec3(.062,.056,.079)*tint.r*(.15+detail.g+.53*rock.r);
        else if(tint.r>4.){
          albedo=stucco(tint.r,n)*(.45+.51*detail.g+.42*rock.r);
        }else if(tint.r>2.){
          albedo=vec3(.189,.164,.135)*(tint.r-1.81)*(.3+detail.r*.64+broad.b*.47);
          albedo=mix(albedo,vec3(.048,.075,.017),smoothstep(.55,.77,detail.g*.55+rock.a*.45));
          if(n.y<.5)albedo*=.55;
        }else if(tint.r>1.4){
          vec2 g=fract(floor(st*62.)/32.)-.5;
          float frame=max(abs(g.x),abs(g.y));
          float motif=min(abs(length(abs(g)-vec2(.18,.09))-.08),abs(length(g)-.31));
          albedo*=mix(.61,1.08,step(.035,min(motif,abs(frame-.425))));
          if(P.y<21.1&&P.x>58.&&P.x<82.2&&abs(P.z-204.)<5.1) {
            albedo*=.74+.26*smoothstep(.0,.12,mod(P.y,.5));
          }
        }else if(tint.r>1.2 && n.y>.5 && !chamber){
          vec4 dirt=texture2D(earth,st*.099,-.55);
          float path=texture2D(field,uv).b;
          float mixSoil=.53*detail.b+.3*broad.b+.17*dirt.a;
          float grass=smoothstep(.4,.63,mixSoil-.35*path);
          float earthMix=smoothstep(.26,.53,mixSoil+.36*path+.09*(dirt.r-.5));
          float crack=1.-smoothstep(.007,.026,abs(detail.b+.17*detail.g-.48));
          vec3 loam=mix(vec3(.176,.103,.065),vec3(.08,.132,.028),grass)*sq(dirt.r)*2.4;
          albedo=mix(albedo,loam,earthMix)*(.68+.68*detail.g)*(1.-.46*crack*(1.-grass));
          rock.gb=mix(rock.gb,dirt.gb,earthMix);
        }else if(tint.r<=1.2)albedo*=tint.r;
        if(P.z>=182.&&P.z<226.&&P.x>65.&&abs(N.x)>.5) {
          float seam=mod(P.y,3.5);
          ao*=.45+.55*smoothstep(0.,.69,min(seam,3.5-seam));
        }
        wet=sat((wash-.39)*2.5)*(.21+.55*abs(n.y));
        if(tint.r>1.2 && tint.r<1.4 && abs(n.y)<.5 && !chamber){
          float cornice=min(tex.x,tex.y);
          albedo*=1.-.52*step(.21,cornice)*(1.-smoothstep(.36,.49,cornice));
          albedo*=1.+.32*(1.-step(.18,cornice));
        }
        rough=.61-.34*wet;
        if(abs(n.y)<.5)ao*=.58+.42*smoothstep(0.,.48,P.y);
        if(P.z>152.39&&P.z<180.42&&P.y<3.01&&N.y>.5) {
          float edge=mod(abs(P.x-36.85)-3.06,.913);
          ao*=.52+.48*smoothstep(0.,.43,.913-edge);
        }
        if(P.z>220.&&abs(N.y)<.5){
          float edge=mod(P.y,6.);
          ao*=.42+.58*smoothstep(0.,.74,min(edge,6.-edge));
          ao*=.65+.35*smoothstep(.0,.8,abs(mod(P.x,5.25)-1.8));
        }
        n=normalize(n+(U*(rock.g-.5)+W*(rock.b-.5))*.94);
      #endif
      if(inCourt && !chamber)ao*=contact(uv,N);
      #ifndef SCATTER
        if (N.y>.5 && inCourt) ao*=1.-.78*texture2D(field,uv).a;
      #endif
    #endif
    float sun=inCourt?smoothstep(-.28,.18,P.y-local(uv+n.xz*.14/area).g):.33;
    vec3 light=mix(vec3(.136,.096,.107),vec3(.249,.207,.22),.5+.5*n.y);
    if(chamber)light*=tint.r>4.?1.34:.34;
    light+=vec3(.56,.315,.122)*sun*sat(dot(n,sunDirection));
    light+=action(n);
    for(int i=0;i<FIRE_COUNT;i++){
      vec3 L=sources[i].xyz-P;
      float d2=dot(L,L);
      if(d2>196.)continue;
      L*=inversesqrt(max(.001,d2));
      float flicker=.97+.056*sin(11.*time+float(i)*4.)+.042*sin(17.*time+float(i));
      vec3 radiance=sources[i].w<0.?vec3(.067,1.,.83):vec3(1.,.391,.102);
      radiance*=abs(sources[i].w)*sq(1.-d2/196.)*flicker;
      float nl=sat(dot(n,L));
      light+=radiance*((.115+.91*nl)/(.89+d2)+.155/(3.9+d2));
      #if !defined(GRASS) && !defined(CHEAP)
        vec3 H=normalize(L+V);
        float nh=sat(dot(n,H));
        float a2=sq(rough*rough);
        float distribution=a2/max(1.e-7,3.14159*sq(1.+nh*nh*(a2-1.)));
        float f=.035+.965*pow(1.-sat(dot(V,H)),5.);
        float g=nl/(nl*(1.-rough*.5)+rough*.5);
        reflection+=radiance*(wet*f*g*distribution*.24/((1.+d2)*max(.12,dot(n,V))));
      #endif
    }
    vec3 color=(albedo*light+reflection)*ao;
    #if defined(SOIL) && !defined(CHEAP)
      // A thin sheet above the soil, seen from the side more than from above. It hangs in the world: nothing here
      // may depend on how far away the player is, or it opens up in front of them as they run.
      vec2 over=P.xz+V.xz*.35/max(V.y,.03);
      vec2 drift=over*vec2(.036,.089)+vec2(time*.004,0.);
      float mist=smoothstep(.34,.73,texture2D(grain,drift).b*.75+texture2D(grain,drift*.48).g*.25);
      color=mix(color,vec3(.219,.132,.117),.13*mist*.05/(.05+max(V.y,.02)));
    #endif
    // The plants and loose stone read against the dark soil.
    #ifdef SCATTER
      #ifdef GRASS
        color*=vec3(1.5,1.62,1.35);
      #else
        color*=1.75;
      #endif
    #endif
    gl_FragColor=vec4(haze(color,range),1.);
    #include <colorspace_fragment>
  }
`;

export function materials(textures: Record<string, T.Texture>, low: boolean) {
  const count = low ? 6 : 16;
  const active = sources.slice(0, count);
  const order = sources.map((p, i) => ({ p, i, d: 0 }));
  const uniforms = {
    ...shared,
    ...Object.fromEntries(Object.entries(textures).map(([k, value]) => [k, { value }])),
    sources: { value: active },
  };
  function shader(name: string, instanced = false, scatter = false) {
    return new T.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms,
      defines: {
        [name]: 1,
        MAX_DYNAMIC: MAX_LIGHTS,
        FIRE_COUNT: count,
        ...(scatter ? { SCATTER: 1, REACH: low ? "15." : "31." } : {}),
        ...(low ? { CHEAP: 1 } : {}),
      },
      vertexColors: !instanced,
      side: instanced ? T.FrontSide : T.DoubleSide,
    });
  }
  return {
    update(p: T.Vector3) {
      for (const source of order) {
        const a = source.p;
        source.d = (a.x - p.x) ** 2 + (a.y - p.y) ** 2 + (a.z - p.z) ** 2;
      }
      order.sort((a, b) => a.d - b.d);
      for (let i = 0; i < count; i++) active[i] = order[i].p;
    },
    stone: shader("STONE", true),
    soil: shader("SOIL", true),
    bark: shader("BARK"),
    crown: shader("CROWN"),
    grass: shader("GRASS"),
    chips: shader("STONE", true, true),
    cover: shader("GRASS", false, true),
  };
}
