import{A as Ke,B as ae,C as Y,D as N,E as Ye,F as Xe,G as Xt,H as qe,I as $e,J as Ze,K as qt,M as $t,N as Zt,O as Jt,P as ei,Q as ti,T as I,U as A,V as ii,W as Je,X as si,Y as ri,Z as ai,_ as et,a as Dt,aa as oi,b as Ft,ba as ni,c as re,ca as li,d as Ut,da as ui,e as zt,f as Nt,g as xe,h as It,i as Lt,j as Ot,k as kt,l as j,m as Gt,n as Vt,p as Qt,q as x,r as Me,s as R,t as Wt,u as K,v as jt,w as Kt,x as z,y as Yt,z as be}from"./c-I7TFNX2E.js";var X={name:"CopyShader",uniforms:{tDiffuse:{value:null},opacity:{value:1}},vertexShader:`

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		uniform float opacity;

		uniform sampler2D tDiffuse;

		varying vec2 vUv;

		void main() {

			vec4 texel = texture2D( tDiffuse, vUv );
			gl_FragColor = opacity * texel;


		}`};var _=class{constructor(){this.isPass=!0,this.enabled=!0,this.needsSwap=!0,this.clear=!1,this.renderToScreen=!1}setSize(){}render(){console.error("THREE.Pass: .render() must be implemented in derived pass.")}dispose(){}},Mi=new ai(-1,1,1,-1,0,1),tt=class extends ae{constructor(){super(),this.setAttribute("position",new Ke([-1,3,0,-1,-1,0,3,-1,0],3)),this.setAttribute("uv",new Ke([0,2,0,0,2,0],2))}},bi=new tt,F=class{constructor(e){this._mesh=new N(bi,e)}dispose(){this._mesh.geometry.dispose()}render(e){e.render(this._mesh,Mi)}get material(){return this._mesh.material}set material(e){this._mesh.material=e}};var q=class extends _{constructor(e,i="tDiffuse"){super(),this.textureID=i,this.uniforms=null,this.material=null,e instanceof A?(this.uniforms=e.uniforms,this.material=e):e&&(this.uniforms=I.clone(e.uniforms),this.material=new A({name:e.name!==void 0?e.name:"unspecified",defines:Object.assign({},e.defines),uniforms:this.uniforms,vertexShader:e.vertexShader,fragmentShader:e.fragmentShader})),this._fsQuad=new F(this.material)}render(e,i,r){this.uniforms[this.textureID]&&(this.uniforms[this.textureID].value=r.texture),this._fsQuad.material=this.material,this.renderToScreen?(e.setRenderTarget(null),this._fsQuad.render(e)):(e.setRenderTarget(i),this.clear&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),this._fsQuad.render(e))}dispose(){this.material.dispose(),this._fsQuad.dispose()}};var oe=class extends _{constructor(e,i){super(),this.scene=e,this.camera=i,this.clear=!0,this.needsSwap=!1,this.inverse=!1}render(e,i,r){let o=e.getContext(),s=e.state;s.buffers.color.setMask(!1),s.buffers.depth.setMask(!1),s.buffers.color.setLocked(!0),s.buffers.depth.setLocked(!0);let n,m;this.inverse?(n=0,m=1):(n=1,m=0),s.buffers.stencil.setTest(!0),s.buffers.stencil.setOp(o.REPLACE,o.REPLACE,o.REPLACE),s.buffers.stencil.setFunc(o.ALWAYS,n,4294967295),s.buffers.stencil.setClear(m),s.buffers.stencil.setLocked(!0),e.setRenderTarget(r),this.clear&&e.clear(),e.render(this.scene,this.camera),e.setRenderTarget(i),this.clear&&e.clear(),e.render(this.scene,this.camera),s.buffers.color.setLocked(!1),s.buffers.depth.setLocked(!1),s.buffers.color.setMask(!0),s.buffers.depth.setMask(!0),s.buffers.stencil.setLocked(!1),s.buffers.stencil.setFunc(o.EQUAL,1,4294967295),s.buffers.stencil.setOp(o.KEEP,o.KEEP,o.KEEP),s.buffers.stencil.setLocked(!0)}},Ee=class extends _{constructor(){super(),this.needsSwap=!1}render(e){e.state.buffers.stencil.setLocked(!1),e.state.buffers.stencil.setTest(!1)}};var we=class{constructor(e,i){if(this.renderer=e,this._pixelRatio=e.getPixelRatio(),i===void 0){let r=e.getSize(new x);this._width=r.width,this._height=r.height,i=new K(this._width*this._pixelRatio,this._height*this._pixelRatio,{type:j}),i.texture.name="EffectComposer.rt1"}else this._width=i.width,this._height=i.height;this.renderTarget1=i,this.renderTarget2=i.clone(),this.renderTarget2.texture.name="EffectComposer.rt2",this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2,this.renderToScreen=!0,this.passes=[],this.copyPass=new q(X),this.copyPass.material.blending=Ft,this.timer=new oi}swapBuffers(){let e=this.readBuffer;this.readBuffer=this.writeBuffer,this.writeBuffer=e}addPass(e){this.passes.push(e),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}insertPass(e,i){this.passes.splice(i,0,e),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}removePass(e){let i=this.passes.indexOf(e);i!==-1&&this.passes.splice(i,1)}isLastEnabledPass(e){for(let i=e+1;i<this.passes.length;i++)if(this.passes[i].enabled)return!1;return!0}render(e){this.timer.update(),e===void 0&&(e=this.timer.getDelta());let i=this.renderer.getRenderTarget(),r=!1;for(let o=0,s=this.passes.length;o<s;o++){let n=this.passes[o];if(n.enabled!==!1){if(n.renderToScreen=this.renderToScreen&&this.isLastEnabledPass(o),n.render(this.renderer,this.writeBuffer,this.readBuffer,e,r),n.needsSwap){if(r){let m=this.renderer.getContext(),c=this.renderer.state.buffers.stencil;c.setFunc(m.NOTEQUAL,1,4294967295),this.copyPass.render(this.renderer,this.writeBuffer,this.readBuffer,e),c.setFunc(m.EQUAL,1,4294967295)}this.swapBuffers()}oe!==void 0&&(n instanceof oe?r=!0:n instanceof Ee&&(r=!1))}}this.renderer.setRenderTarget(i)}reset(e){if(e===void 0){let i=this.renderer.getSize(new x);this._pixelRatio=this.renderer.getPixelRatio(),this._width=i.width,this._height=i.height,e=this.renderTarget1.clone(),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.renderTarget1=e,this.renderTarget2=e.clone(),this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2}setSize(e,i){this._width=e,this._height=i;let r=this._width*this._pixelRatio,o=this._height*this._pixelRatio;this.renderTarget1.setSize(r,o),this.renderTarget2.setSize(r,o);for(let s=0;s<this.passes.length;s++)this.passes[s].setSize(r,o)}setPixelRatio(e){this._pixelRatio=e,this.setSize(this._width,this._height)}dispose(){this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.copyPass.dispose()}};var _e=class extends _{constructor(e,i,r=null,o=null,s=null){super(),this.scene=e,this.camera=i,this.overrideMaterial=r,this.clearColor=o,this.clearAlpha=s,this.clear=!0,this.clearDepth=!1,this.needsSwap=!1,this.isRenderPass=!0,this._oldClearColor=new z}render(e,i,r){let o=e.autoClear;e.autoClear=!1;let s,n;this.overrideMaterial!==null&&(n=this.scene.overrideMaterial,this.scene.overrideMaterial=this.overrideMaterial),this.clearColor!==null&&(e.getClearColor(this._oldClearColor),e.setClearColor(this.clearColor,e.getClearAlpha())),this.clearAlpha!==null&&(s=e.getClearAlpha(),e.setClearAlpha(this.clearAlpha)),this.clearDepth==!0&&e.clearDepth(),e.setRenderTarget(this.renderToScreen?null:r),this.clear===!0&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),e.render(this.scene,this.camera),this.clearColor!==null&&e.setClearColor(this._oldClearColor),this.clearAlpha!==null&&e.setClearAlpha(s),this.overrideMaterial!==null&&(this.scene.overrideMaterial=n),e.autoClear=o}};var hi={name:"LuminosityHighPassShader",uniforms:{tDiffuse:{value:null},luminosityThreshold:{value:1},smoothWidth:{value:1},defaultColor:{value:new z(0)},defaultOpacity:{value:0}},vertexShader:`

		varying vec2 vUv;

		void main() {

			vUv = uv;

			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		uniform sampler2D tDiffuse;
		uniform vec3 defaultColor;
		uniform float defaultOpacity;
		uniform float luminosityThreshold;
		uniform float smoothWidth;

		varying vec2 vUv;

		void main() {

			vec4 texel = texture2D( tDiffuse, vUv );

			float v = luminance( texel.xyz );

			vec4 outputColor = vec4( defaultColor.rgb, defaultOpacity );

			float alpha = smoothstep( luminosityThreshold, luminosityThreshold + smoothWidth, v );

			gl_FragColor = mix( outputColor, texel, alpha );

		}`};var $=class f extends _{constructor(e,i=1,r,o){super(),this.strength=i,this.radius=r,this.threshold=o,this.resolution=e!==void 0?new x(e.x,e.y):new x(256,256),this.clearColor=new z(0,0,0),this.needsSwap=!1,this.renderTargetsHorizontal=[],this.renderTargetsVertical=[],this.nMips=5;let s=Math.round(this.resolution.x/2),n=Math.round(this.resolution.y/2);this.renderTargetBright=new K(s,n,{type:j,depthBuffer:!1}),this.renderTargetBright.texture.name="UnrealBloomPass.bright",this.renderTargetBright.texture.generateMipmaps=!1;for(let p=0;p<this.nMips;p++){let d=new K(s,n,{type:j,depthBuffer:!1});d.texture.name="UnrealBloomPass.h"+p,d.texture.generateMipmaps=!1,this.renderTargetsHorizontal.push(d);let k=new K(s,n,{type:j,depthBuffer:!1});k.texture.name="UnrealBloomPass.v"+p,k.texture.generateMipmaps=!1,this.renderTargetsVertical.push(k),s=Math.round(s/2),n=Math.round(n/2)}let m=hi;this.highPassUniforms=I.clone(m.uniforms),this.highPassUniforms.luminosityThreshold.value=o,this.highPassUniforms.smoothWidth.value=.01,this.materialHighPassFilter=new A({uniforms:this.highPassUniforms,vertexShader:m.vertexShader,fragmentShader:m.fragmentShader}),this.separableBlurMaterials=[];let c=[6,10,14,18,22];s=Math.round(this.resolution.x/2),n=Math.round(this.resolution.y/2);for(let p=0;p<this.nMips;p++)this.separableBlurMaterials.push(this._getSeparableBlurMaterial(c[p])),this.separableBlurMaterials[p].uniforms.invSize.value=new x(1/s,1/n),s=Math.round(s/2),n=Math.round(n/2);this.compositeMaterial=this._getCompositeMaterial(this.nMips),this.compositeMaterial.uniforms.blurTexture1.value=this.renderTargetsVertical[0].texture,this.compositeMaterial.uniforms.blurTexture2.value=this.renderTargetsVertical[1].texture,this.compositeMaterial.uniforms.blurTexture3.value=this.renderTargetsVertical[2].texture,this.compositeMaterial.uniforms.blurTexture4.value=this.renderTargetsVertical[3].texture,this.compositeMaterial.uniforms.blurTexture5.value=this.renderTargetsVertical[4].texture,this.compositeMaterial.uniforms.bloomStrength.value=i,this.compositeMaterial.uniforms.bloomRadius.value=.1;let O=[1,.8,.6,.4,.2];this.compositeMaterial.uniforms.bloomFactors.value=O,this.bloomTintColors=[new R(1,1,1),new R(1,1,1),new R(1,1,1),new R(1,1,1),new R(1,1,1)],this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors,this.copyUniforms=I.clone(X.uniforms),this.blendMaterial=new A({uniforms:this.copyUniforms,vertexShader:X.vertexShader,fragmentShader:X.fragmentShader,premultipliedAlpha:!0,blending:re,depthTest:!1,depthWrite:!1,transparent:!0}),this._oldClearColor=new z,this._oldClearAlpha=1,this._basic=new Y,this._fsQuad=new F(null)}dispose(){for(let e=0;e<this.renderTargetsHorizontal.length;e++)this.renderTargetsHorizontal[e].dispose();for(let e=0;e<this.renderTargetsVertical.length;e++)this.renderTargetsVertical[e].dispose();this.renderTargetBright.dispose();for(let e=0;e<this.separableBlurMaterials.length;e++)this.separableBlurMaterials[e].dispose();this.compositeMaterial.dispose(),this.blendMaterial.dispose(),this._basic.dispose(),this._fsQuad.dispose()}setSize(e,i){let r=Math.round(e/2),o=Math.round(i/2);this.renderTargetBright.setSize(r,o);for(let s=0;s<this.nMips;s++)this.renderTargetsHorizontal[s].setSize(r,o),this.renderTargetsVertical[s].setSize(r,o),this.separableBlurMaterials[s].uniforms.invSize.value=new x(1/r,1/o),r=Math.round(r/2),o=Math.round(o/2)}render(e,i,r,o,s){e.getClearColor(this._oldClearColor),this._oldClearAlpha=e.getClearAlpha();let n=e.autoClear;e.autoClear=!1,e.setClearColor(this.clearColor,0),s&&e.state.buffers.stencil.setTest(!1),this.renderToScreen&&(this._fsQuad.material=this._basic,this._basic.map=r.texture,e.setRenderTarget(null),e.clear(),this._fsQuad.render(e)),this.highPassUniforms.tDiffuse.value=r.texture,this.highPassUniforms.luminosityThreshold.value=this.threshold,this._fsQuad.material=this.materialHighPassFilter,e.setRenderTarget(this.renderTargetBright),e.clear(),this._fsQuad.render(e);let m=this.renderTargetBright;for(let c=0;c<this.nMips;c++)this._fsQuad.material=this.separableBlurMaterials[c],this.separableBlurMaterials[c].uniforms.colorTexture.value=m.texture,this.separableBlurMaterials[c].uniforms.direction.value=f.BlurDirectionX,e.setRenderTarget(this.renderTargetsHorizontal[c]),e.clear(),this._fsQuad.render(e),this.separableBlurMaterials[c].uniforms.colorTexture.value=this.renderTargetsHorizontal[c].texture,this.separableBlurMaterials[c].uniforms.direction.value=f.BlurDirectionY,e.setRenderTarget(this.renderTargetsVertical[c]),e.clear(),this._fsQuad.render(e),m=this.renderTargetsVertical[c];this._fsQuad.material=this.compositeMaterial,this.compositeMaterial.uniforms.bloomStrength.value=this.strength,this.compositeMaterial.uniforms.bloomRadius.value=this.radius,this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors,e.setRenderTarget(this.renderTargetsHorizontal[0]),e.clear(),this._fsQuad.render(e),this._fsQuad.material=this.blendMaterial,this.copyUniforms.tDiffuse.value=this.renderTargetsHorizontal[0].texture,s&&e.state.buffers.stencil.setTest(!0),this.renderToScreen?(e.setRenderTarget(null),this._fsQuad.render(e)):(e.setRenderTarget(r),this._fsQuad.render(e)),e.setClearColor(this._oldClearColor,this._oldClearAlpha),e.autoClear=n}_getSeparableBlurMaterial(e){let i=[],r=e/3;for(let n=0;n<e;n++)i.push(.39894*Math.exp(-.5*n*n/(r*r))/r);let o=[],s=[];for(let n=1;n<e;n+=2){let m=i[n],c=n+1<e?i[n+1]:0,O=m+c;o.push((n*m+(n+1)*c)/O),s.push(O)}return new A({defines:{KERNEL_PAIRS:o.length},uniforms:{colorTexture:{value:null},invSize:{value:new x(.5,.5)},direction:{value:new x(.5,.5)},centerWeight:{value:i[0]},gaussianOffsets:{value:o},gaussianWeights:{value:s}},vertexShader:`

				varying vec2 vUv;

				void main() {

					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

				}`,fragmentShader:`

				#include <common>

				varying vec2 vUv;

				uniform sampler2D colorTexture;
				uniform vec2 invSize;
				uniform vec2 direction;
				uniform float centerWeight;
				uniform float gaussianOffsets[KERNEL_PAIRS];
				uniform float gaussianWeights[KERNEL_PAIRS];

				void main() {

					vec3 diffuseSum = texture2D( colorTexture, vUv ).rgb * centerWeight;

					for ( int i = 0; i < KERNEL_PAIRS; i ++ ) {

						vec2 uvOffset = direction * invSize * gaussianOffsets[ i ];
						vec3 sample1 = texture2D( colorTexture, vUv + uvOffset ).rgb;
						vec3 sample2 = texture2D( colorTexture, vUv - uvOffset ).rgb;
						diffuseSum += ( sample1 + sample2 ) * gaussianWeights[ i ];

					}

					gl_FragColor = vec4( diffuseSum, 1.0 );

				}`})}_getCompositeMaterial(e){return new A({defines:{NUM_MIPS:e},uniforms:{blurTexture1:{value:null},blurTexture2:{value:null},blurTexture3:{value:null},blurTexture4:{value:null},blurTexture5:{value:null},bloomStrength:{value:1},bloomFactors:{value:null},bloomTintColors:{value:null},bloomRadius:{value:0}},vertexShader:`

				varying vec2 vUv;

				void main() {

					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

				}`,fragmentShader:`

				varying vec2 vUv;

				uniform sampler2D blurTexture1;
				uniform sampler2D blurTexture2;
				uniform sampler2D blurTexture3;
				uniform sampler2D blurTexture4;
				uniform sampler2D blurTexture5;
				uniform float bloomStrength;
				uniform float bloomRadius;
				uniform float bloomFactors[NUM_MIPS];
				uniform vec3 bloomTintColors[NUM_MIPS];

				float lerpBloomFactor( const in float factor ) {

					float mirrorFactor = 1.2 - factor;
					return mix( factor, mirrorFactor, bloomRadius );

				}

				void main() {

					// 3.0 for backwards compatibility with previous alpha-based intensity
					vec3 bloom = 3.0 * bloomStrength * (
						lerpBloomFactor( bloomFactors[ 0 ] ) * bloomTintColors[ 0 ] * texture2D( blurTexture1, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 1 ] ) * bloomTintColors[ 1 ] * texture2D( blurTexture2, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 2 ] ) * bloomTintColors[ 2 ] * texture2D( blurTexture3, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 3 ] ) * bloomTintColors[ 3 ] * texture2D( blurTexture4, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 4 ] ) * bloomTintColors[ 4 ] * texture2D( blurTexture5, vUv ).rgb
					);

					float bloomAlpha = max( bloom.r, max( bloom.g, bloom.b ) );
					gl_FragColor = vec4( bloom, bloomAlpha );

				}`})}};$.BlurDirectionX=new x(1,0);$.BlurDirectionY=new x(0,1);var ne={name:"OutputShader",uniforms:{tDiffuse:{value:null},toneMappingExposure:{value:1}},vertexShader:`
		precision highp float;

		uniform mat4 modelViewMatrix;
		uniform mat4 projectionMatrix;

		attribute vec3 position;
		attribute vec2 uv;

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		precision highp float;

		uniform sampler2D tDiffuse;

		#include <tonemapping_pars_fragment>
		#include <colorspace_pars_fragment>

		varying vec2 vUv;

		void main() {

			gl_FragColor = texture2D( tDiffuse, vUv );

			// tone mapping

			#ifdef LINEAR_TONE_MAPPING

				gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );

			#elif defined( REINHARD_TONE_MAPPING )

				gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );

			#elif defined( CINEON_TONE_MAPPING )

				gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );

			#elif defined( ACES_FILMIC_TONE_MAPPING )

				gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );

			#elif defined( AGX_TONE_MAPPING )

				gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );

			#elif defined( NEUTRAL_TONE_MAPPING )

				gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );

			#elif defined( CUSTOM_TONE_MAPPING )

				gl_FragColor.rgb = CustomToneMapping( gl_FragColor.rgb );

			#endif

			// color space

			#ifdef SRGB_TRANSFER

				gl_FragColor = sRGBTransferOETF( gl_FragColor );

			#endif

		}`};var Se=class extends _{constructor(){super(),this.isOutputPass=!0,this.uniforms=I.clone(ne.uniforms),this.material=new ii({name:ne.name,uniforms:this.uniforms,vertexShader:ne.vertexShader,fragmentShader:ne.fragmentShader}),this._fsQuad=new F(this.material),this._outputColorSpace=null,this._toneMapping=null}render(e,i,r){this.uniforms.tDiffuse.value=r.texture,this.uniforms.toneMappingExposure.value=e.toneMappingExposure,(this._outputColorSpace!==e.outputColorSpace||this._toneMapping!==e.toneMapping)&&(this._outputColorSpace=e.outputColorSpace,this._toneMapping=e.toneMapping,this.material.defines={},Wt.getTransfer(this._outputColorSpace)===Vt&&(this.material.defines.SRGB_TRANSFER=""),this._toneMapping===Ut?this.material.defines.LINEAR_TONE_MAPPING="":this._toneMapping===zt?this.material.defines.REINHARD_TONE_MAPPING="":this._toneMapping===Nt?this.material.defines.CINEON_TONE_MAPPING="":this._toneMapping===xe?this.material.defines.ACES_FILMIC_TONE_MAPPING="":this._toneMapping===Lt?this.material.defines.AGX_TONE_MAPPING="":this._toneMapping===Ot?this.material.defines.NEUTRAL_TONE_MAPPING="":this._toneMapping===It&&(this.material.defines.CUSTOM_TONE_MAPPING=""),this.material.needsUpdate=!0),this.renderToScreen===!0?(e.setRenderTarget(null),this._fsQuad.render(e)):(e.setRenderTarget(i),this.clear&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),this._fsQuad.render(e))}dispose(){this.material.dispose(),this._fsQuad.dispose()}};var H=window.bitcompDoor,L=Math.PI*2,it=f=>Math.PI/2-f*L,fi=f=>1-Math.pow(1-Math.min(1,Math.max(0,f)),3),M=f=>{let e=Math.sin(f*127.1)*43758.5453;return e-Math.floor(e)};if(H)try{Ei()}catch(f){console.warn("[door] 3D scene not available:",f&&f.message),document.body.classList.add("nogl")}function Ei(){let f=document.getElementById("gl"),e=new li({canvas:f,antialias:!0,powerPreference:"high-performance"});e.setClearColor(0,1),e.toneMapping=xe,e.toneMappingExposure=1;let{view:i,WINDOWS:r,YEAR_MS:o,winStart:s,winLen:n,reduce:m}=H,c=new Yt,O=new ni(e);c.environment=O.fromScene(new ui,.04).texture,c.environmentIntensity=.3;let p=new si(30,1,.1,100),d=new Kt;c.add(d);function k(t,a){let u=new Je({color:t,metalness:1,roughness:a});return u.onBeforeCompile=l=>{l.vertexShader=l.vertexShader.replace("#include <common>",`#include <common>
attribute float aHeat;
varying float vHeat;
varying vec3 vLocal;`).replace("#include <begin_vertex>",`#include <begin_vertex>
vHeat = aHeat;
vLocal = position;`),l.fragmentShader=l.fragmentShader.replace("#include <common>",`#include <common>
varying float vHeat;
varying vec3 vLocal;`).replace("#include <emissivemap_fragment>",`#include <emissivemap_fragment>
          {
            float h = clamp(vHeat, 0.0, 1.0);
            vec3 hc = mix(vec3(0.80, 0.09, 0.015), vec3(1.0, 0.62, 0.20), smoothstep(0.18, 0.72, h));
            hc = mix(hc, vec3(1.0, 0.93, 0.80), smoothstep(0.80, 1.0, h));
            float inner = 0.6 + 0.8 * (0.5 - vLocal.y);
            totalEmissiveRadiance += hc * h * h * 1.5 * inner;
          }`)},u.customProgramCacheKey=()=>"hot-metal",u}let Ce=new Jt;Ce.absarc(0,0,1,0,L,!1);let G=new Zt,Re=15/32,U=4/32,ye=Math.sqrt(Re*Re-U*U),st=22/32;G.moveTo(-U,st),G.lineTo(-U,ye),G.absarc(0,0,Re,Math.atan2(ye,-U),Math.atan2(ye,U)+L,!1),G.lineTo(U,st),G.closePath(),Ce.holes.push(G);let rt=new ei(Ce,{depth:.24,bevelEnabled:!0,bevelThickness:.035,bevelSize:.035,bevelSegments:4,curveSegments:72});rt.translate(0,0,-.12);let ci=(()=>{let t=document.createElement("canvas");t.width=t.height=512;let a=t.getContext("2d");a.fillStyle="#8a8a8a",a.fillRect(0,0,512,512);for(let l=0;l<2600;l++){let E=10+M(l)*250,v=M(l+.5)*L,ie=.05+M(l+.25)*.5,D=Math.floor(90+M(l+.75)*120);a.strokeStyle=`rgba(${D},${D},${D},0.35)`,a.lineWidth=.6+M(l+.1)*1.2,a.beginPath(),a.arc(256,256,E,v,v+ie),a.stroke()}let u=new $e(t);return u.wrapS=u.wrapT=kt,u.repeat.set(.5,.5),u.offset.set(.5,.5),u.anisotropy=8,u})(),mi=new Je({color:15643210,metalness:1,roughness:.9,roughnessMap:ci,envMapIntensity:.85}),di=new N(rt,mi);d.add(di);let pi=(()=>{let t=document.createElement("canvas");t.width=t.height=128;let a=t.getContext("2d"),u=a.createRadialGradient(64,64,0,64,64,64);u.addColorStop(0,"#fff"),u.addColorStop(.35,"#ffd9a0"),u.addColorStop(.75,"#ff8a2a"),u.addColorStop(1,"#5a1c04"),a.fillStyle=u,a.fillRect(0,0,128,128);let l=new $e(t);return l.colorSpace=Gt,l})(),Pe=new N(new qt(.62,48),new Y({map:pi,toneMapped:!1}));Pe.position.z=-.1,d.add(Pe);let Ae=new ri(16756810,3,7,1.8);Ae.position.set(0,0,.3),d.add(Ae);let He=2.5,gi=.7,vi=2829869,Be=new Ze(1,1,1),De=new Float32Array(r);Be.setAttribute("aHeat",new Ye(De,1));let Fe=new Xe(Be,k(vi,.34),r);d.add(Fe);let at=new jt,ot=new Me,le=new Me,nt=new Me,ue=new R,he=new R,lt=new R(0,0,1),Ti=new R(0,1,0);function Ue(t,a){let u=s(t)/o,l=(s(t)+n(t))/o,E=it((u+l)/2),v=(l-u)*L*He;le.setFromAxisAngle(lt,E-Math.PI/2),nt.setFromAxisAngle(Ti,t===0?0:.55),ot.copy(le).multiply(nt),ue.set(Math.cos(E)*(He+a*.1),Math.sin(E)*(He+a*.1),a*.16),he.set(t===0?v*.92:v*.5,gi*(1+a*.25),t===0?.42:.5),Fe.setMatrixAt(t,at.compose(ue,ot,he))}for(let t=0;t<r;t++)Ue(t,0);let fe=-1,xi=[1.3,1.52,1.74,1.96],Z=256,ze=new Ze(1,1,1),ut=new Float32Array(Z);ze.setAttribute("aHeat",new Ye(ut,1));let Ne=new Xe(ze,k(2106146,.42),Z);d.add(Ne);let ht=new Float32Array(Z);function ft(t,a){let u=t>>6,l=t&63,E=it((l+.5)/64),v=xi[u];le.setFromAxisAngle(lt,E-Math.PI/2),ue.set(Math.cos(E)*v,Math.sin(E)*v,-.04+a*.13),he.set(L*v/64*.78,.165,.05+a*.1),Ne.setMatrixAt(t,at.compose(ue,le,he))}for(let t=0;t<Z;t++)ft(t,0);let ce=new N(new $t(.055,.22,3),new Y({color:16777215}));d.add(ce);let Ie=1400,me=new Float32Array(Ie*3),ct=new Float32Array(Ie);for(let t=0;t<Ie;t++){let a=M(t)*L,u=(M(t+.3)-.35)*.9;me[t*3]=Math.cos(a),me[t*3+1]=Math.sin(a),me[t*3+2]=u,ct[t]=M(t+.7)}let Le=new ae;Le.setAttribute("position",new be(me,3)),Le.setAttribute("aSeed",new be(ct,1));let J=new A({transparent:!0,depthWrite:!1,blending:re,toneMapped:!1,uniforms:{uTime:{value:0},uAmt:{value:0},uPx:{value:1}},vertexShader:`attribute float aSeed; uniform float uTime, uAmt, uPx; varying float vA;
      void main(){ float life = fract(uTime * (0.22 + aSeed * 0.5) + aSeed * 17.0);
        vec3 p = position * (0.35 + life * (1.5 + aSeed * 2.6)); p.z = position.z * life * 2.2 + life * life * 0.8;
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
        vA = (1.0 - life) * uAmt * step(aSeed, uAmt + 0.04);
        gl_PointSize = uPx * (0.5 + aSeed) * (1.0 - life * 0.6) / -mv.z; }`,fragmentShader:"varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d) * vA; gl_FragColor = vec4(vec3(1.0, 0.66, 0.26) * 2.6 * a, a); }"}),mt=new qe(Le,J);mt.frustumCulled=!1,d.add(mt);let dt=420,de=new Float32Array(dt*3);for(let t=0;t<dt;t++)de[t*3]=(M(t+3)-.5)*20,de[t*3+1]=(M(t+5)-.5)*13,de[t*3+2]=(M(t+7)-.6)*12;let pt=new ae;pt.setAttribute("position",new be(de,3));let V=new qe(pt,new Xt({color:14207396,size:.024,sizeAttenuation:!0,transparent:!0,opacity:.28,depthWrite:!1}));c.add(V);let Oe=[0,1,2].map(()=>{let t=new N(new ti(.985,1,160),new Y({color:16761962,transparent:!0,opacity:0,blending:re,depthWrite:!1,toneMapped:!1,side:Dt}));return t.visible=!1,d.add(t),{mesh:t,t0:0}}),ee=0,ke=0,gt=-1e9,Ge=!!H.cool;new et(Ge?14674431:16773340,2.2).position.set(-7,8,2.2);let vt=new et(Ge?8373503:11130111,Ge?2.6:1.7);vt.position.set(6,-3,-5),c.add(vt);let y=new we(e);y.addPass(new _e(c,p));let te=new $(new x(256,256),.55,.55,.86);y.addPass(te),y.addPass(new Se);let B=new q({uniforms:{tDiffuse:{value:null},uTime:{value:0},uRes:{value:new x(1,1)},uDim:{value:1},uCool:{value:H.cool?1:0}},vertexShader:"varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",fragmentShader:`uniform sampler2D tDiffuse; uniform float uTime, uDim, uCool; uniform vec2 uRes; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){ vec2 c = vUv - 0.5; float r2 = dot(c, c); vec2 off = c * r2 * 0.02;
        vec3 col = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
        col *= mix(1.0, 0.3, smoothstep(0.12, 0.8, r2 * 1.7));
        col += (h(floor(vUv * uRes) + fract(uTime) * 91.7) - 0.5) * (0.028 + 0.05 * dot(col, vec3(0.33)));
        float lum = dot(col, vec3(0.3, 0.55, 0.15)); col = mix(col, col * vec3(0.86, 1.0, 1.16) + vec3(0.0, 0.004, 0.009), uCool * (1.0 - smoothstep(0.0, 0.45, lum)));
        gl_FragColor = vec4(col * uDim, 1.0); }`});y.addPass(B);let b=1,T=1,Q=1,Ve=16,g={dist:16,x:0,y:0,tilt:-.3,dim:1},w={dist:16,x:0,y:0,tilt:-.3,dim:1},Qe=Math.tan(Qt.degToRad(15));function Tt(t){let a=b<860,u=6.2,l=H.layout||{},E=a?Math.min(.84*b,(l.stackH||.36)*T):Math.min((l.acrossH||.72)*T,(l.acrossW||.54)*b);Ve=u/(E/T)/(2*Qe),w.dist=Ve*(t==="work"?a?.9:.86:1),w.dim=1,w.tilt=t==="work"?-.12:-.3,w.x=a?0:l.x===void 0?.18:l.x,w.y=a?l.stackY===void 0?.255:l.stackY:l.y||0}function pe(){let t=f.getBoundingClientRect();b=Math.max(1,Math.round(t.width)),T=Math.max(1,Math.round(t.height)),Q=Math.min(4,Math.min(window.devicePixelRatio||1,b<700?1.75:2)*(H.sharp||1)),e.setPixelRatio(Q),e.setSize(b,T,!1),y.setPixelRatio(Q),y.setSize(b,T),p.aspect=b/T,p.updateProjectionMatrix(),B.uniforms.uRes.value.set(b*Q/1.5,T*Q/1.5),J.uniforms.uPx.value=T*Q*.09,Tt(H.step())}pe(),Object.assign(g,w),g.dist=w.dist*1.25,window.ResizeObserver?new ResizeObserver(pe).observe(f):addEventListener("resize",pe);let P={x:0,y:0,tx:0,ty:0};matchMedia("(pointer: fine)").matches&&addEventListener("pointermove",t=>{P.tx=t.clientX/innerWidth-.5,P.ty=t.clientY/innerHeight-.5});let xt=performance.now(),We=xt,Mt="",_i=-1,bt=!0;new IntersectionObserver(t=>{bt=t[0].isIntersecting}).observe(f);function Et(t,a,u){let l=(t-xt)/1e3,E=Date.now(),v=H.clock(E),ie=H.step();ie!==Mt&&(Mt=ie,Tt(ie));let D=m||u?1:fi(l/2.4),St=m?.3:Math.exp(-(E%1e3/1e3)*5),S=i.work>=0?i.work:-1;ke=u?0:Math.exp(-(t-gt)/480);let Ct=Math.floor(v.closed*D),W=v.state==="open"&&D>=1?v.i:-1;for(let h=0;h<r;h++)De[h]=h<Ct?.3+.46*Math.exp(-(Ct-1-h)/9):0;W>=0&&(De[W]=.88+.12*St),Be.attributes.aHeat.needsUpdate=!0,W!==fe&&(fe>=0&&Ue(fe,0),W>=0&&Ue(W,1),fe=W,Fe.instanceMatrix.needsUpdate=!0);let je=it(v.state==="open"?v.t/o:v.state==="after"?1:0);ce.position.set(Math.cos(je)*3.08,Math.sin(je)*3.08,0),ce.rotation.z=je+Math.PI/2,ce.material.color.setScalar(v.state==="open"?1.6:.35);let Rt=i.bits,ge=Math.floor(t/70),yt=!1;for(let h=0;h<Z;h++){let C=h>>6,se=h&63,ve=0,Te=0;if(Rt){let Bt=Math.floor(64*Math.max(0,Math.min(1,i.reveal*1.45-C*.15)));se<Bt&&Rt[h>>3]>>7-(h&7)&1?(ve=[.7,.64,.58,.53][C],Te=1):se===Bt&&i.reveal<1&&(ve=1)}else S>=0&&M(h*3.1+ge*.618)<.08+S*.34&&(ve=.35+.5*M(h+ge));ut[h]=ve,ht[h]!==Te&&(ht[h]=Te,ft(h,Te),yt=!0)}ze.attributes.aHeat.needsUpdate=!0,yt&&(Ne.instanceMatrix.needsUpdate=!0);let Pt=i.bits?Math.min(1,i.reveal):0,At=D*(.9-.35*Pt+.5*St+(S>=0?.6+2.6*S:0)+ke*1.5);Pe.material.color.setScalar(.5+At*.55),Ae.intensity=1+At*2.2;let Ht=S>=0?.2+.8*S:0;for(J.uniforms.uAmt.value+=(Ht-J.uniforms.uAmt.value)*Math.min(1,a*(Ht?6:1.4)),J.uniforms.uTime.value=l;ee<i.ripples.length;){let h=Oe[ee%Oe.length];h.t0=t,h.mesh.visible=!0,ee++,gt=t}i.ripples.length<ee&&(ee=i.ripples.length);for(let h of Oe){if(!h.mesh.visible)continue;let C=(t-h.t0)/1700;if(C>=1){h.mesh.visible=!1;continue}h.mesh.scale.setScalar(3.2+fi(C)*3.4),h.mesh.material.opacity=(1-C)*.9}if(te.strength=(.55-.17*Pt+ke*.8+(S>=0?S*.55:0))*Math.min(1,Math.pow(Ve/g.dist,1.6)),!u){let h=m?1:1-Math.exp(-a*2.6);g.dist+=(w.dist-g.dist)*h,g.x+=(w.x-g.x)*h,g.y+=(w.y-g.y)*h,g.tilt+=(w.tilt-g.tilt)*h,g.dim+=(w.dim-g.dim)*h,P.x+=(P.tx-P.x)*Math.min(1,a*3),P.y+=(P.ty-P.y)*Math.min(1,a*3);let C=m?0:1,se=S>=0&&!m?S*.012:0;d.position.set((M(ge)-.5)*se,(M(ge+9)-.5)*se,0),p.setViewOffset(b,T,-g.x*b,g.y*T,b,T),d.rotation.x=g.tilt+C*(Math.sin(l*.21)*.04+P.y*.14),S<0&&w.tilt<-.2&&(d.rotation.x=Math.min(d.rotation.x,-.24)),d.rotation.y=C*(Math.sin(l*.13)*.22+P.x*.24),V.rotation.y=l*.012*C,V.position.y=Math.sin(l*.05)*.3*C,p.position.set(0,0,g.dist),p.lookAt(0,0,0),B.uniforms.uDim.value=g.dim*(.25+.75*D),i.frame={x:b/2+g.x*b,y:T/2-g.y*T,s:T/(2*g.dist*Qe),tilt:d.rotation.x}}B.uniforms.uTime.value=m?.3:l}let wt=0;function _t(t){if(requestAnimationFrame(_t),document.hidden||!bt){We=t;return}if(m&&t-wt<400)return;let a=Math.min(.25,(t-We)/1e3);We=t,wt=t,Et(t,a,!1),y.render()}i.snapshot=t=>{let a={rx:d.rotation.x,ry:d.rotation.y,z:p.position.z,dim:B.uniforms.uDim.value,dust:V.visible,bloom:te.strength};e.setPixelRatio(1),e.setSize(t,t,!1),y.setPixelRatio(1),y.setSize(t,t),p.clearViewOffset(),p.aspect=1,p.updateProjectionMatrix(),B.uniforms.uRes.value.set(t/1.5,t/1.5),d.position.set(0,0,0),d.rotation.set(-.2,.12,0),p.position.set(0,0,6.2/.86/(2*Qe)),p.lookAt(0,0,0),B.uniforms.uDim.value=1,V.visible=!1,Et(performance.now(),.016,!0),te.strength=.4,y.render();let u=document.createElement("canvas");return u.width=u.height=t,u.getContext("2d").drawImage(f,0,0,t,t),d.rotation.set(a.rx,a.ry,0),te.strength=a.bloom,p.position.z=a.z,B.uniforms.uDim.value=a.dim,V.visible=a.dust,pe(),u},i.gl=!0,document.body.classList.add("gl"),requestAnimationFrame(_t)}
