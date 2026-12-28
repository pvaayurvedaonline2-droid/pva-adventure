// Realistic people: GLB bodies built by tools/make_people.py, coloured and patterned in the shader.
import { THREE } from './engine.js';
import { Actor } from './character.js';
import { GLTFLoader } from './lib/GLTFLoader.js';
const loader = new GLTFLoader(), cache = {};
const C = (h) => new THREE.Color(h);
// skin, hair, top, bottom, trim; pat: [top pattern, bottom pattern] 0 plain 1 stripes 2 checks 3 dots 4 embroidered placket 5 sport stripe 6 denim 7 gold border
export const LOOKS = {
  hero_m: { skin: 0xa8683f, hair: 0x120b08, top: 0x1c7f56, bottom: 0x4b5a72, trim: 0xf0b93a, pat: [4, 6] },
  hero_f: { skin: 0xb87a50, hair: 0x1a0f0a, top: 0xe0962c, bottom: 0x33465f, trim: 0x1c7f56, pat: [3, 6] },
  suhana: { skin: 0xc68d63, hair: 0x25140c, top: 0xd23f6e, bottom: 0xf6e9cf, trim: 0xf2b84a, pat: [4, 0] },
  sandra: { skin: 0xcf9a72, hair: 0x3a2013, top: 0xf6cf3f, bottom: 0x3f6b9e, trim: 0xe8445a, pat: [1, 6] },
  aneesa: { skin: 0xbc8055, hair: 0x140c08, top: 0x2f9a94, bottom: 0xf3ead6, trim: 0xf7f0de, pat: [3, 0] },
  midhuna: { skin: 0x9a5c36, hair: 0x0e0908, top: 0x6a3fa8, bottom: 0x23232b, trim: 0xffffff, pat: [5, 0] },
  anju: { skin: 0xa96c44, hair: 0x120b08, top: 0xf3e7cf, bottom: 0x2d7a4f, trim: 0xe0a92e, pat: [0, 7] },
  safwan: { skin: 0xc08a60, hair: 0x1b100b, top: 0xb23b2e, bottom: 0x8d7650, trim: 0xf6ead0, pat: [2, 0] },
  musaamil: { skin: 0xa4693f, hair: 0x100a07, top: 0xf08a24, bottom: 0x2b5c55, trim: 0x203b5c, pat: [3, 0] },
  athif: { skin: 0x8b5230, hair: 0x0d0807, top: 0x1b9ad6, bottom: 0x20242e, trim: 0xf4f6f8, pat: [5, 5] },
  fargan: { skin: 0xb97f57, hair: 0x1d1512, top: 0x2b2440, bottom: 0x191921, trim: 0xb58cff, pat: [4, 0] },
  sari: { skin: 0xb67a50, hair: 0x120b08, top: 0x1c7f56, bottom: 0xf8eed6, trim: 0xe0a92e, pat: [0, 7] },
  doctor: { skin: 0xa8693f, hair: 0x4b423c, top: 0x8fbdd6, bottom: 0x39434f, trim: 0xf6f7f5, pat: [1, 0] },
  pharmacist: { skin: 0xc68d63, hair: 0x1a0f0a, top: 0x2f9a94, bottom: 0x35404c, trim: 0xf6f7f5, pat: [0, 0] },
  manager: { skin: 0xb97f57, hair: 0x2a1a12, top: 0xf3efe4, bottom: 0x2b3038, trim: 0x24507a, pat: [1, 0] },
  staff_m: { skin: 0x9c6138, hair: 0x120b08, top: 0x4f9a5b, bottom: 0xeadfc6, trim: 0xffffff, pat: [0, 0] },
  staff_f: { skin: 0xb98056, hair: 0x140c08, top: 0x2f8f8a, bottom: 0x2f8f8a, trim: 0xffffff, pat: [0, 0] },
};
function material(L) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, metalness: 1, envMapIntensity: .45 }), u = { uC: { value: [L.skin, L.hair, L.top, L.bottom, L.trim].map(C) }, uPat: { value: new THREE.Vector2(...L.pat) } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = 'varying vec3 vR;varying vec2 vS;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=position;vS=uv;');
    s.fragmentShader = `varying vec3 vR;varying vec2 vS;uniform vec3 uC[5];uniform vec2 uPat;float kls;
      float h3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
      float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
      vec3 cloth(vec3 c,float p,vec3 tr){float x=vR.x,y=vR.y;float a=atan(vR.x,vR.z);
        if(p<.5)return c; if(p<1.5)return mix(c,tr,.8*smoothstep(.55,.65,abs(fract(y*13.)-.5)*2.)*step(abs(x),.24));
        if(p<2.5){float s=smoothstep(.5,.6,abs(fract(a*4.)-.5)*2.),t=smoothstep(.5,.6,abs(fract(y*12.)-.5)*2.);vec3 q=mix(c,c*.35,.5*(s+t));float l=step(.94,fract(a*4.+.25))+step(.94,fract(y*12.+.25));return mix(q,tr,min(l,1.)*.6);}
        if(p<3.5){vec2 g=vec2(a*6.,y*22.);g.x+=.5*mod(floor(g.y),2.);vec2 f=fract(g)-.5;float d=length(f*vec2(1.,.9));return mix(c,tr,smoothstep(.2,.15,d));}
        if(p<4.5){float on=step(0.,vR.z)*step(.95,y);float pl=smoothstep(.027,.024,abs(x))*on;float v=.5+.5*sin(y*230.)*cos(x*260.);vec3 q=mix(c,mix(c*.6,tr,step(.45,v)),pl);float hem=smoothstep(.695,.69,y);q=mix(q,mix(c*.6,tr,step(.4,.5+.5*sin(a*70.)*sin(y*200.))),hem);return q;}
        if(p<5.5){float side=smoothstep(.10,.11,abs(x));float s=smoothstep(.018,.014,abs(vR.z+.012))*side;float ch=smoothstep(.02,.017,abs(y-1.27))*step(abs(x),.2);return mix(c,tr,max(s,ch));}
        if(p<6.5){float n=n3(vR*vec3(900.,120.,900.));return c*(.8+.35*n)*(1.+.35*smoothstep(.09,.02,abs(vR.z-.04))*smoothstep(.95,.7,y)*n3(vR*30.));}
        float b=smoothstep(.155,.15,y);float z=.5+.5*sin(a*90.)*sin(y*260.);vec3 q=mix(c,mix(tr,tr*.6,step(.6,z)),b);return mix(q,tr,smoothstep(.006,.004,abs(y-.18)));}
      ` + s.fragmentShader
      .replace('#include <color_fragment>', `kls=floor(vColor.a*255./32.+.01);vec3 vc=vColor.rgb*vColor.rgb*4.;float hgt=0.;
        if(kls<.5){float n=n3(vR*vec3(160.));diffuseColor.rgb=uC[0]*vc*(.93+.12*n);hgt=n3(vR*420.)*.00016;}
        else if(kls<1.5){float s=n3(vec3(vS.x*420.,vS.y*7.,1.))*.6+n3(vec3(vS.x*1100.,vS.y*11.,4.))*.4;diffuseColor.rgb=uC[1]*vc*(.45+1.5*s);hgt=s*.0008;}
        else if(kls<4.5){int i=int(kls);vec3 c=i==2?uC[2]:i==3?uC[3]:uC[4];float p=i==2?uPat.x:i==3?uPat.y:0.;diffuseColor.rgb=cloth(c,p,uC[4])*vc;float f=n3(vR*vec3(17.,6.,17.))+.5*n3(vR*vec3(38.,14.,38.));diffuseColor.rgb*=.86+.16*f;hgt=f*.0085+n3(vR*700.)*.00025;}
        else if(kls<6.5)diffuseColor.rgb=vc; else diffuseColor.rgb=vec3(.85,.56,.18);`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=kls<.5?.52:kls<1.5?.88:kls<4.5?.88:kls<5.5?.5:kls<6.5?.16:.25;`)
      .replace('#include <metalnessmap_fragment>', `float metalnessFactor=kls>6.5?.9:0.;`)
      .replace('#include <normal_fragment_maps>', `{vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);vec3 r1=cross(sy,normal),r2=cross(normal,sx);float det=dot(sx,r1);vec2 dh=vec2(dFdx(hgt),dFdy(hgt));vec3 g=sign(det)*(dh.x*r1+dh.y*r2);vec3 nn=normalize(abs(det)*normal-g);normal=normalize(mix(normal,nn,.85));}`)
      .replace('#include <emissivemap_fragment>', `if(kls<.5)totalEmissiveRadiance+=diffuseColor.rgb*vec3(.10,.035,.02);`);
  };
  m.customProgramCacheKey = () => 'people'; return m;
}
const tint = {}; // materials shared by look
export async function person(file, look, o = {}) {
  const g = await (cache[file] || (cache[file] = loader.loadAsync(new URL(`../assets/people/${file}.glb`, import.meta.url).href)));
  const L = { ...LOOKS[file], ...look }, src = g.scene.getObjectByProperty('isSkinnedMesh', true), key = JSON.stringify([file, look || 0]);
  const bones = {}, list = src.skeleton.bones.map((b) => { const n = new THREE.Bone(); n.name = b.name; n.position.copy(b.position); bones[b.name] = n; return n; });
  src.skeleton.bones.forEach((b, i) => { if (b.parent && b.parent.isBone) bones[b.parent.name].add(list[i]); });
  const mesh = new THREE.SkinnedMesh(src.geometry, tint[key] || (tint[key] = material(L))); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.add(bones.hips); mesh.bind(new THREE.Skeleton(list, src.skeleton.boneInverses));
  const root = new THREE.Group(); root.add(mesh); root.scale.setScalar(o.scale || 1); const a = new Actor(root, bones, mesh, true); a.file = file; a.height = src.geometry.boundingBox ? src.geometry.boundingBox.max.y : 1.7; return a;
}
