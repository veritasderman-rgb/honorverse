/**
 * Bojová kamera — záře, výbuchy a stuhy (stopy raket, paprsky). Každý snímek se
 * skládá znovu od nuly, takže záběr je čistá funkce času a jde přetáčet.
 */
import * as T from 'three'

/** druhy záře: měkké světlo, ohnivá koule, prstenec, hvězdicový záblesk, potrhaná tenká vlna */
export const MEKKE = 0
export const OHEN = 1
export const PRSTENEC = 2
export const HVEZDA = 3
export const VLNA = 4

export class Zare {
  readonly mesh: T.Mesh
  private g = new T.InstancedBufferGeometry()
  private a: T.InstancedBufferAttribute
  private b: T.InstancedBufferAttribute
  private n = 0

  constructor(private max: number) {
    this.g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3))
    this.g.setIndex([0, 1, 2, 0, 2, 3])
    this.a = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4)
    this.b = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4)
    this.a.setUsage(T.DynamicDrawUsage)
    this.b.setUsage(T.DynamicDrawUsage)
    this.g.setAttribute('misto', this.a)
    this.g.setAttribute('vzhled', this.b)
    this.mesh = new T.Mesh(this.g, new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: `attribute vec4 misto,vzhled;varying vec2 P;varying vec3 C;varying float D,S;
void main(){P=position.xy;C=vzhled.rgb;D=floor(vzhled.a);S=fract(vzhled.a);
vec4 m=modelViewMatrix*vec4(misto.xyz,1.);m.xy+=position.xy*misto.w;C*=smoothstep(2.,12.,-m.z);m.z+=misto.w*.3;gl_Position=projectionMatrix*m;}`,
      fragmentShader: `varying vec2 P;varying vec3 C;varying float D,S;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
void main(){float r=length(P);if(r>1.)discard;vec3 c;
if(D<.5){float g=1.-r;c=C*(g*g*g*.55+exp(-r*r*42.)*1.5);}
else if(D<1.5){vec2 q=P*2.6+C.xy*7.;float s=n(q)*.55+n(q*2.3)*.3+n(q*5.1)*.15;
float t=smoothstep(1.,.12,r+(s-.5)*1.1)-S*1.15*(.45+s);t=clamp(t*1.9,0.,1.);
c=mix(vec3(.32,.03,.005),mix(vec3(1.5,.42,.07),vec3(3.4,2.4,1.35),smoothstep(.72,1.12,t)),smoothstep(.05,.55,t))*t*C.z;}
else if(D<2.5){float g=smoothstep(.72,.95,r)*smoothstep(1.,.95,r);c=C*g;}
else if(D>3.5){vec2 e=P/max(r,.001);float k=n(e*2.3+S*5.)*.6+n(e*7.+S*11.)*.4;float q=.84+.07*(k-.5);float g=exp(-abs(r-q)*60.)*.7+exp(-abs(r-q)*8.)*.2;c=C*g*smoothstep(.25,.75,k)*smoothstep(1.,.93,r);}
else{float g=exp(-abs(P.y)*52.)*exp(-abs(P.x)*3.2)+exp(-abs(P.x)*52.)*exp(-abs(P.y)*5.)*.7+exp(-r*r*46.)*2.;c=C*g*(1.-r);}
gl_FragColor=vec4(c,1.);}`,
    }))
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 6
  }

  zacni(): void { this.n = 0 }

  /** barva se násobí jasem; `stari` 0–1 řídí dohořívání ohně */
  pridej(p: T.Vector3, r: number, c: T.Color, jas: number, druh = MEKKE, stari = 0): void {
    if (this.n >= this.max || jas <= 0.002 || r <= 0) return
    this.a.setXYZW(this.n, p.x, p.y, p.z, r)
    // u ohně nesou první dvě složky posun šumu a třetí jas
    if (druh === OHEN) this.b.setXYZW(this.n, (p.x * 0.37) % 1, (p.z * 0.53) % 1, jas, druh + Math.min(0.99, stari))
    else this.b.setXYZW(this.n, c.r * jas, c.g * jas, c.b * jas, druh + Math.min(0.99, stari))
    this.n++
  }

  konec(): void {
    this.g.instanceCount = this.n
    this.a.needsUpdate = this.b.needsUpdate = true
    this.mesh.visible = this.n > 0
  }
}

/** Pásky otočené ke kameře: stopy, paprsky, protirakety. Jeden draw call. */
export class Stuhy {
  readonly mesh: T.Mesh
  private g = new T.BufferGeometry()
  private pol: Float32Array
  private bar: Float32Array
  private kraj: Float32Array
  private idx: Uint16Array
  private v = 0
  private i = 0
  private s = new T.Vector3()
  private k = new T.Vector3()

  constructor(private max: number) {
    this.pol = new Float32Array(max * 3)
    this.bar = new Float32Array(max * 3)
    this.kraj = new Float32Array(max)
    this.idx = new Uint16Array(max * 3)
    const dyn = (a: T.BufferAttribute): T.BufferAttribute => a.setUsage(T.DynamicDrawUsage)
    this.g.setAttribute('position', dyn(new T.BufferAttribute(this.pol, 3)))
    this.g.setAttribute('barva', dyn(new T.BufferAttribute(this.bar, 3)))
    this.g.setAttribute('kraj', dyn(new T.BufferAttribute(this.kraj, 1)))
    this.g.setIndex(dyn(new T.BufferAttribute(this.idx, 1)))
    this.mesh = new T.Mesh(this.g, new T.ShaderMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
      vertexShader: 'attribute vec3 barva;attribute float kraj;varying vec3 C;varying float K;void main(){C=barva;K=kraj;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec3 C;varying float K;void main(){float k=clamp(1.-abs(K),0.,1.);gl_FragColor=vec4(C*(k*k*.55+pow(k,8.)*1.6),1.);}',
    }))
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 5
  }

  zacni(): void { this.v = 0; this.i = 0 }

  /** body[0] je hlava; šířka a jas podle polohy 0 (hlava) – 1 (konec) */
  pridej(
    body: T.Vector3[], oko: T.Vector3, c: T.Color,
    sirka: (u: number) => number, jas: (u: number) => number,
  ): void {
    const n = body.length
    if (n < 2 || this.v + n * 2 > this.max) return
    for (let j = 0; j < n; j++) {
      const p = body[j]
      this.s.subVectors(body[Math.min(n - 1, j + 1)], body[Math.max(0, j - 1)])
      this.k.subVectors(oko, p)
      const u = j / (n - 1)
      // vzdálená stopa nesmí být tenčí než pixel, jinak bliká
      const w = Math.max(sirka(u), this.k.length() * 0.0011)
      this.s.cross(this.k).normalize().multiplyScalar(w)
      for (const z of [1, -1]) {
        const q = this.v * 3
        this.pol[q] = p.x + this.s.x * z
        this.pol[q + 1] = p.y + this.s.y * z
        this.pol[q + 2] = p.z + this.s.z * z
        const f = jas(u)
        this.bar[q] = c.r * f
        this.bar[q + 1] = c.g * f
        this.bar[q + 2] = c.b * f
        this.kraj[this.v++] = z
      }
      if (j > 0) {
        const a = this.v - 4
        this.idx.set([a, a + 1, a + 2, a + 1, a + 3, a + 2], this.i)
        this.i += 6
      }
    }
  }

  konec(): void {
    this.g.setDrawRange(0, this.i)
    for (const a of ['position', 'barva', 'kraj']) this.g.getAttribute(a).needsUpdate = true
    this.g.index!.needsUpdate = true
    this.mesh.visible = this.i > 0
  }
}
