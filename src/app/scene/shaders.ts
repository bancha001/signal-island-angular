import { v3 } from './build';

/** GLSL shared by the sky and the sea. */
export const GL = `
  uniform vec3 uSun; uniform float uT;
  float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
  float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
  vec3 skyCol(vec3 d,float clouds){
    float y=max(d.y,0.);
    vec3 c=mix(vec3(.66,.76,.78),vec3(.22,.50,.72),smoothstep(0.,.20,y));
    c=mix(c,vec3(.07,.24,.45),smoothstep(.14,.8,y));
    float s=max(dot(d,uSun),0.);
    c+=vec3(1.,.62,.32)*(pow(s,5.)*.22+pow(s,60.)*.35);
    if(clouds>0.){vec2 q=d.xz/(d.y+.12);float n=fb(q*1.15+uT*.006);float m=smoothstep(.5,.78,n)*smoothstep(.02,.2,d.y);
      float lit=smoothstep(.35,.9,fb(q*1.15+uSun.xz*.25+uT*.006));c=mix(c,mix(vec3(1.05,.98,.9),vec3(.62,.68,.74),lit),m*.88);}
    return c;}
  float wave(vec2 p){return .20*sin(p.x*.16+uT*.9)+.15*sin(p.y*.23+p.x*.09+uT*1.15)+.07*sin(p.x*.5-p.y*.31+uT*1.7);}
`;
export const uni = { uSun: { value: v3(-0.62, 0.42, 0.55).normalize() }, uT: { value: 0 } };
export const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
