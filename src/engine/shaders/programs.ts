export const vertex = `#version 300 es
in vec2 aPosition;
out vec2 uv;
void main(){ uv=aPosition*.5+.5; gl_Position=vec4(aPosition,0.,1.); }`;
export const common = `
precision highp float;
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float field(vec2 p){ return .55*noise(p*8.)+.3*noise(p*25.)+.15*noise(p*83.); }
`;
export const composite = `#version 300 es
${common}
in vec2 uv; out vec4 color;
uniform sampler2D liveFrame, room, mask;
uniform float progress;
uniform bool ready, safe;
float person(vec2 p){ vec2 d=1./vec2(textureSize(mask,0)); float m=texture(mask,vec2(p.x,1.-p.y)).r*.5; m+=(texture(mask,vec2(p.x+d.x,1.-p.y)).r+texture(mask,vec2(p.x-d.x,1.-p.y)).r+texture(mask,vec2(p.x,1.-p.y-d.y)).r+texture(mask,vec2(p.x,1.-p.y+d.y)).r)*.125; return smoothstep(.25,.78,m); }
void main(){
 if(safe){ color=vec4(.025,.025,.035,1.); return; }
 vec3 fg=texture(liveFrame,uv).rgb;
 if(!ready){color=vec4(fg,1);return;}
 vec3 bg=texture(room,uv).rgb;
 if(progress>=.9999){color=vec4(bg,1);return;}
 float m=person(uv);
 float edge=field(uv)*.65+(1.-uv.x)*.35;
 float erosion=progress*1.22-.11;
 float intact=1.-smoothstep(edge-.035,edge+.035,erosion);
 float ember=exp(-abs(edge-erosion)*110.)*m*(step(.01,progress)-step(.99,progress));
 vec3 result=mix(bg,fg,1.-m+m*intact);
 color=vec4(result+vec3(.32,.19,.08)*ember,1.);
}`;
export const background = `#version 300 es
precision highp float;
in vec2 uv; out vec4 color;
uniform sampler2D liveFrame, room, mask;
uniform float blendAmount;
uniform bool adaptive;
void main(){ float m=texture(mask,vec2(uv.x,1.-uv.y)).r; float weight=adaptive ? blendAmount*(1.-smoothstep(.02,.12,m)) : blendAmount;
 color=vec4(mix(texture(room,uv).rgb,texture(liveFrame,uv).rgb,weight),1.); }`;
export const particleVertex = `#version 300 es
${common}
in vec2 origin;
in vec2 corner;
uniform sampler2D mask;
uniform float progress, size, density, wind, turbulence;
uniform vec2 direction, resolution;
out vec2 sourceUv; out float alpha; out vec2 particleUv;
void main(){
 sourceUv=origin;
 float seed=hash(origin*932.);
 float edge=field(origin)*.65+(1.-origin.x)*.35;
 float life=(progress*1.22-.11-edge)*2.3;
 float m=texture(mask,vec2(origin.x,1.-origin.y)).r;
 alpha=smoothstep(0.,.035,life)*(1.-smoothstep(.1,1.,life))*smoothstep(.5,.85,m)*step(seed,density);
 float t=max(0.,life);
 vec2 drift=direction*t*(.15+seed*.4)*wind;
 drift+=vec2(sin(t*5.+seed*80.),cos(t*4.+seed*71.))*t*.08*turbulence;
 drift.y-=t*t*.15;
 vec2 p=origin+drift;
 float angle=seed*6.28+t*4.;
 float pixelSize=size*(.45+seed*1.4)*(resolution.y/720.)*(1.+t*.8);
 vec2 local=mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*corner;
 gl_Position=vec4(p*2.-1.+local*pixelSize*2./resolution,0,1);
 particleUv=corner+.5;
}`;
export const particleFragment = `#version 300 es
precision highp float;
uniform sampler2D liveFrame;
in vec2 sourceUv; in float alpha; in vec2 particleUv; out vec4 color;
void main(){ vec2 p=particleUv-.5;
 float shape=1.-smoothstep(.26,.49,max(abs(p.x),abs(p.y)));
 if(alpha*shape<.015)discard;
 color=vec4(texture(liveFrame,sourceUv).rgb*1.12+vec3(.04,.025,.01),alpha*shape); }`;
