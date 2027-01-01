import * as T from "three";
import { MAX_LIGHTS, shared } from "../../../voxel/material";
import { fires } from "./layout";

const vertexShader = /* glsl */ `
  varying vec3 P, N, tint;
  varying vec2 tex;
  void main(){
    tex=uv;
    #ifdef USE_INSTANCING
      P=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
      tint=instanceColor;
    #else
      P=(modelMatrix*vec4(position,1.)).xyz;
      tint=color;
    #endif
    N=mat3(modelMatrix)*normal;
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
  vec2 local(vec2 uv){return texture2D(field,uv).rg*31.875;}
  float block(vec2 uv,vec2 d){return sat((local(uv+d/102.4).r-P.y-.03)/(length(d)+.06));}
  float contact(vec2 uv,vec3 n) {
    vec2 u=vec2(.19,.0), v=vec2(.0,.19);
    uv+=n.xz*.0014;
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
    float fog=1.-exp(-d*(.0012+.0025*ground)-d*d*.000027);
    vec3 air=mix(vec3(.103,.067,.057),vec3(.174,.083,.079),smoothstep(34.,147.,d));
    air*=1.-.34*smoothstep(6.,31.,P.y);
    #if defined(CROWN) || defined(BARK)
      fog+=.24*smoothstep(35.,130.,d);
    #else
      fog*=.73;
    #endif
    return mix(col,air,min(1.,fog));
  }
  void main(){
    vec3 toEye=cameraPosition-P;
    float range=length(toEye);
    vec3 V=toEye/range;
    vec3 n=normalize(N);
    vec2 uv=(P.xz+vec2(14.,-115.))/102.4;
    bool inCourt=all(lessThan(abs(uv-.5),vec2(.5)));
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
        float track=abs(P.x-36.8)+detail.b*1.87+broad.b*1.5-1.62;
        float grass=smoothstep(1.15,2.6,track)*smoothstep(.14,.53,soil.a)*(1.-smoothstep(151.,154.,P.z));
        float rain=.43*soil.a+.38*detail.b+.19*broad.g;
        wet=smoothstep(.31,.56,rain)*(1.-grass*.63)*(.16+.84*smoothstep(149.,154.,P.z));
        albedo=mix(vec3(.201,.134,.105),vec3(.129,.129,.048),grass)*grit*(.53+detail.g*.88)*(1.-.62*wet);
        vec2 ripple=(soil.gb-.5)*(.87-.7*wet)+(detail.ga-.5)*.028;
        n=normalize(n+U*ripple.x+W*ripple.y);
        rough=mix(.53,.134,wet);
        float fresnel=.042+.958*pow(1.-sat(dot(n,V)),5.);
        reflection=vec3(.183,.128,.147)*fresnel*wet*(.11+.45*wet);
        for(int j=0;j<4;j++){
          vec2 diff=abs(P.xz-sources[j].xz);
          ao*=.22+.78*smoothstep(.39,.92,max(diff.x,diff.y));
          vec3 ray=reflect(-V,n);
          vec3 fire=sources[j].xyz-P;
          vec3 delta=normalize(fire)-ray;
          float horizontal=dot(delta.xz,normalize(vec2(ray.z,-ray.x)));
          float streak=exp(-sq(horizontal)*2440.-sq(delta.y)*68.);
          reflection+=vec3(1.,.4,.108)*streak*wet*(.41+soil.r*1.8)*detail.g*2./(1.+.003*dot(fire,fire));
        }
      #else
        float density=P.z>220.?.0625:.125;
        vec4 rock=texture2D(stone,(st+.0001)*density,-.68);
        float wash=.6*broad.b+.4*detail.b;
        float moss=smoothstep(.62,.82,rock.a*.46+wash*.42+.12*detail.r);
        float lichen=smoothstep(.68,.81,detail.g*.41+rock.a*.59);
        albedo=mix(vec3(.382,.312,.261),vec3(.115,.102,.109),wash)*sq(rock.r)*2.18*(.44+detail.g*.99);
        albedo=mix(albedo,vec3(.078,.099,.027)*rock.r,moss);
        albedo+=vec3(.079,.093,.049)*lichen;
        if(tint.r<.6)albedo=vec3(.062,.056,.079)*tint.r*(.15+detail.g+.53*rock.r);
        else albedo*=tint.r;
        wet=sat((wash-.39)*2.5)*(.21+.55*abs(n.y));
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
      if(inCourt)ao*=contact(uv,N);
    #endif
    float sun=inCourt?smoothstep(-.28,.18,P.y-local(uv+n.xz*.001).g):.33;
    vec3 light=mix(vec3(.136,.096,.107),vec3(.249,.207,.22),.5+.5*n.y);
    light+=vec3(.45,.224,.099)*sun*sat(dot(n,sunDirection));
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
      vec2 drift=P.xz*vec2(.036,.089)+vec2(time*.004,0.);
      float mist=smoothstep(.34,.73,texture2D(grain,drift).b*.75+texture2D(grain,drift*.48).g*.25);
      color=mix(color,vec3(.219,.132,.117),.32*mist*smoothstep(5.,11.,range));
    #endif
    gl_FragColor=vec4(haze(color,range),1.);
    #include <colorspace_fragment>
  }
`;

export function materials(textures: Record<string, T.Texture>, low: boolean) {
  const sources = fires.map(
    ([x, y, z, type]) =>
      new T.Vector4(x, y + (type === "torch" ? 1.97 : 1.52), z, type === "torch" ? 14 : type === "jade" ? -36 : 19),
  );
  const uniforms = {
    ...shared,
    ...Object.fromEntries(Object.entries(textures).map(([k, value]) => [k, { value }])),
    sources: { value: sources },
  };
  function shader(name: string, instanced = false) {
    return new T.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms,
      defines: {
        [name]: 1,
        MAX_DYNAMIC: MAX_LIGHTS,
        FIRE_COUNT: low ? 8 : sources.length,
        ...(low ? { CHEAP: 1 } : {}),
      },
      vertexColors: !instanced,
      side: instanced ? T.FrontSide : T.DoubleSide,
    });
  }
  return {
    stone: shader("STONE", true),
    soil: shader("SOIL", true),
    bark: shader("BARK"),
    crown: shader("CROWN"),
    grass: shader("GRASS"),
  };
}
