import * as THREE from './vendor/three.module.js';
import { bellyOffset } from './belly.mjs';
import { loadRefinedModel } from './model-loader.js';
import { IdleDirector } from './idle-director.mjs';
import { friendlyWavePose } from './poses.mjs';
import { createStudioLight } from './studio-light.js';
import { rigArm } from './arm-rig.js';
import { createFootball } from './football.js';
import { footballPose } from './dribble.mjs';
import { loadFootballClip } from './football-clip.js';
import { loadFeedingClip,createBiscuit } from './feeding.js';
import { restPose } from './rest-pose.mjs';
import { createHappyParticles } from './happy-particles.js';

// A procedural study made from the supplied front / side / back references.
// Every part is geometry: turning reveals an actual side and back, not a flipped image.
export async function createPet3D(container) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(176, 176);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  renderer.domElement.id = 'pet-canvas';
  renderer.domElement.setAttribute('aria-label', '可旋转的三维看山');
  const scene = new THREE.Scene();
  const studioLight=createStudioLight(renderer);
  scene.environment=studioLight.texture;
  scene.environmentIntensity=.65;
  const camera = new THREE.OrthographicCamera(-3.15, 3.15, 3.15, -3.15, .1, 50);
  camera.position.set(0, 3.705, 12);
  camera.lookAt(0, 2.745, 0);
  scene.add(new THREE.HemisphereLight(0xf9f9ff, 0xa5a4a3, 1.35));
  scene.add(new THREE.AmbientLight(0xffffff,.35));
  const key = new THREE.DirectionalLight(0xfffbf7, 2.0); key.position.set(-4, 10, 10); key.target.position.set(0,2.5,0); scene.add(key, key.target);
  key.castShadow = true; key.shadow.mapSize.set(1024,1024); key.shadow.blurSamples = 8;
  Object.assign(key.shadow.camera,{left:-4,right:4,top:4,bottom:-4,near:1,far:20});
  key.shadow.normalBias = .025; key.shadow.bias = -.0001; key.shadow.radius = 3;
  const rim = new THREE.DirectionalLight(0xe3edff, .35); rim.position.set(3, 4, -5); scene.add(rim);
  const white = new THREE.MeshStandardMaterial({ color: 0xfaf9f6, roughness: .90 });
  const black = new THREE.MeshStandardMaterial({ color: 0x1e1f21, roughness: .58 });
  const noseMat = new THREE.MeshStandardMaterial({ color: 0x191a1b, roughness: .60, envMapIntensity: .75 });
  const green = new THREE.MeshStandardMaterial({ color: 0x506d60, roughness: .6 });
  const rose = new THREE.MeshStandardMaterial({ color: 0xd18176, roughness: .75 });
  const ochre = new THREE.MeshStandardMaterial({ color: 0xcba65c, roughness: .85 });
  const root = new THREE.Group(); scene.add(root);
  const torso = new THREE.Group(); root.add(torso);
  const sleepLetters = [];
  for (let i=0;i<3;i++) {
    const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
    const ctx=canvas.getContext('2d');ctx.font='bold 90px sans-serif';ctx.fillStyle='#586958';ctx.strokeStyle='#f5f7ec';ctx.lineWidth=7;ctx.lineJoin='round';ctx.textAlign='center';ctx.textBaseline='middle';ctx.strokeText('Z',64,64);ctx.fillText('Z',64,64);
    const letter=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(canvas),transparent:true,depthTest:false,depthWrite:false}));
    letter.visible=false;letter.renderOrder=10;root.add(letter);sleepLetters.push(letter);
  }
  const sphereGeometry = new THREE.SphereGeometry(1, 32, 24);
  function ellipsoid(parent, material, xyz, scale) {
    const mesh = new THREE.Mesh(sphereGeometry, material);
    mesh.position.set(...xyz); mesh.scale.set(...scale); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
  }
  const parts = await loadRefinedModel([white,black,noseMat,black]);
  for (const part of Object.values(parts)) { part.castShadow = true; part.receiveShadow = true; }
  parts.body.receiveShadow=false; // Soft contact comes from the Blender bake.
  const bodyGeometry=parts.body.geometry;
  const bodyPosition=bodyGeometry.getAttribute('position');
  const bellyDisplacement=new Float32Array(bodyPosition.count*3);
  for(let i=0;i<bodyPosition.count;i++){
    const offset=bellyOffset(bodyPosition.getX(i),bodyPosition.getY(i),bodyPosition.getZ(i));
    bellyDisplacement[i*3]=offset.x;bellyDisplacement[i*3+1]=offset.y;bellyDisplacement[i*3+2]=offset.z;
  }
  bodyGeometry.morphTargetsRelative=true;
  bodyGeometry.morphAttributes.position=[new THREE.Float32BufferAttribute(bellyDisplacement,3)];
  parts.body.updateMorphTargets();
  torso.add(parts.body);
  const nose = parts.nose; torso.add(nose);
  const eyes = [];
  for (const side of ['left','right']) { const eye=parts['eye_' + side]; eye.castShadow=false; eyes.push(eye); torso.add(eye); }
  const arms = [], legs = [], armRigs = [];
  for (const sign of [-1, 1]) {
    const side = sign < 0 ? 'left' : 'right';
    const armRig=rigArm(parts['arm_' + side],sign);
    const arm = armRig.mesh; parts['arm_' + side]=arm; torso.add(arm); arms.push(arm); armRigs.push(armRig);
    const leg = parts['leg_' + side]; root.add(leg); legs.push(leg);
  }
  const armRestPositions = arms.map(arm => arm.position.clone());
  const footballClip=await loadFootballClip();
  const feedingClip=await loadFeedingClip();
  // Sample the actual forehead surface once. Animation targets the palm,
  // rather than mistaking the wrist joint for the point of contact.
  parts.body.updateMatrixWorld(true);
  const foreheadRay=new THREE.Raycaster(new THREE.Vector3(-1.0,4.52,3),new THREE.Vector3(0,0,-1));
  const foreheadHit=foreheadRay.intersectObject(parts.body,false)[0];
  if(!foreheadHit)throw new Error('Forehead contact surface unavailable');
  const foreheadPoint=foreheadHit.point.clone();
  const foreheadNormal=foreheadHit.face.normal.clone().transformDirection(parts.body.matrixWorld);
  let playDiagnostics={};
  const outfits = {};
  for (const name of ['glasses', 'bow', 'cap']) { outfits[name] = new THREE.Group(); torso.add(outfits[name]); outfits[name].visible = false; }
  // The frames wrap around the snout, and the temples run back to the sides.
  for (const sign of [-1, 1]) {
    const lens = new THREE.Mesh(new THREE.TorusGeometry(.19, .024, 8, 40), green);
    lens.position.set(sign * .90, 4.25, .68); lens.rotation.y = sign * .55; outfits.glasses.add(lens);
    const templePath = new THREE.CatmullRomCurve3([new THREE.Vector3(sign * 1.05,4.22,.58),new THREE.Vector3(sign * 1.27,4.23,.30),new THREE.Vector3(sign * 1.23,4.18,-.25)]);
    outfits.glasses.add(new THREE.Mesh(new THREE.TubeGeometry(templePath,12,.023,6,false), green));
    ellipsoid(outfits.bow, rose, [sign * .23, 3.05, 1.13], [.25,.17,.085]).rotation.z = sign * .25;
  }
  const bridgePath = new THREE.CatmullRomCurve3([new THREE.Vector3(-.72,4.22,.74),new THREE.Vector3(0,4.56,1.82),new THREE.Vector3(.72,4.22,.74)]);
  outfits.glasses.add(new THREE.Mesh(new THREE.TubeGeometry(bridgePath,32,.023,8,false), green));
  ellipsoid(outfits.bow, rose, [0, 3.05, 1.19], [.085,.10,.075]);
  // Anchor the bow to the current body surface, including its belly morph.
  const bowHit=new THREE.Raycaster(new THREE.Vector3(0,3.05,3),new THREE.Vector3(0,0,-1)).intersectObject(parts.body,false)[0];
  const bowSurfaceZ=bowHit?.point.z ?? 1.13;
  const bowBellyOffset=bellyOffset(0,3.05,bowSurfaceZ).z;
  outfits.bow.position.z=bowSurfaceZ-1.13+.10;
  ellipsoid(outfits.cap, ochre, [0, 5.10, -.28], [.78,.33,.67]);
  ellipsoid(outfits.cap, ochre, [0, 4.96, .12], [.86,.055,.72]);
  outfits.cap.rotation.z = -.14;
  const ball = createFootball();root.add(ball);
  ball.visible = false;
  const biscuit=createBiscuit();torso.add(biscuit.group);biscuit.group.visible=false;
  const mouthHit=new THREE.Raycaster(new THREE.Vector3(0,3.50,3),new THREE.Vector3(0,0,-1)).intersectObject(parts.body,false)[0];
  const mouth=new THREE.Group();torso.add(mouth);mouth.visible=false;
  mouth.position.copy(mouthHit.point).addScaledVector(mouthHit.face.normal,.025);
  mouth.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),mouthHit.face.normal.clone().normalize());
  const smile=new THREE.Mesh(new THREE.TorusGeometry(.075,.012,6,20,Math.PI),black);smile.rotation.z=Math.PI;smile.scale.y=.45;mouth.add(smile);
  const crumbs=[];
  const happyParticles=createHappyParticles(scene);
  for(let i=0;i<6;i++){const crumb=ellipsoid(torso,new THREE.MeshStandardMaterial({color:0xc78d4c,roughness:1}),[0,0,0],[.018,.022,.016]);crumb.visible=false;crumbs.push(crumb);}
  let targetYaw = .78, yaw = .78, targetPitch = 0, pitch = 0, balance = 0, action = 'idle', actionUntil = 0, roaming = false;
  let visibleBalance = null;
  let frame, disposed = false, active = true, lastFrame = -1, idleEnabled = true, energy = 80, fullness = 55, visibleFullness = null, actionStarted = 0;
  const idleDirector = new IdleDirector();
  const ambientNames = new Set(['look','stretch','sway','wave','doze','nod','peek','hop','march']);
  const durations = { look: 4600, stretch: 4400, sway: 3800, wave: 4000, doze: 5000, nod: 3200, peek: 4800, hop: 3200, march: 4600, pet: 2200, sleep: 5000, play: 4000,feed:feedingClip.duration*1000 };
  function beginAction(name, now = performance.now()) { action = name; actionStarted = now; actionUntil = now + (durations[name] || 4000); }
  const start = performance.now();
  function draw(now) {
    if (disposed || !active) return;
    frame = requestAnimationFrame(draw);
    if (document.hidden || now - lastFrame < 32) return;
    const delta = lastFrame < 0 ? 1 / 30 : Math.min(.5, (now - lastFrame) / 1000);
    lastFrame = now;
    const t = (now - start) / 1000;
    if (now > actionUntil) action = 'idle';
    const nextIdle = idleDirector.next(now,{ enabled: idleEnabled, busy: action !== 'idle', walking: roaming, energy });
    if (nextIdle) beginAction(nextIdle,now);
    const age = Math.max(0,(now-actionStarted)/1000);
    const progress = actionUntil > actionStarted ? THREE.MathUtils.clamp((now-actionStarted)/(actionUntil-actionStarted),0,1) : 0;
    const envelope = Math.sin(Math.PI*progress) ** 2;
    yaw += Math.atan2(Math.sin(targetYaw - yaw), Math.cos(targetYaw - yaw)) * (1 - Math.exp(-9 * delta));
    root.rotation.y = yaw + (action === 'look' ? Math.sin(age*2.3)*.48*envelope : action === 'peek' ? Math.sin(age*1.6)*.32*envelope : 0);
    pitch += (targetPitch - pitch) * (1 - Math.exp(-9 * delta));
    const elevation = Math.atan(.08) + pitch;
    camera.position.set(0,2.745 + Math.sin(elevation)*12,Math.cos(elevation)*12);
    camera.lookAt(0,2.745,0);
    const walking = roaming || action === 'walk';
    const sleeping = action === 'sleep' || action === 'doze';
    const rest=restPose(age);
    torso.position.set(0,sleeping?rest.drop:0,sleeping?-1.4*Math.sin(rest.lean):0);
    sleepLetters.forEach((letter,i)=>{
      letter.visible=sleeping&&rest.letters>.01;
      letter.material.opacity=rest.letters;
      const size=.48+i*.12;letter.scale.setScalar(size);
      // Place beside the silhouette in camera space, so turning cannot hide the Zs on the face.
      const side=-1.40-i*.36, front=1.55;
      const angle=root.rotation.y;
      letter.position.set(Math.cos(angle)*side-Math.sin(angle)*front,3.95+i*.29+Math.sin(age*2-i*.5)*.05,Math.sin(angle)*side+Math.cos(angle)*front);
      letter.material.rotation=-.18;
    });
    root.position.y = sleeping ? 0 : action === 'pet' ? Math.abs(Math.sin(age*7))*.15*envelope : Math.sin(t * (walking ? 8 : 2.2)) * (walking ? .035 : .012);
    root.position.x = action === 'peek' ? Math.sin(age*1.6)*.10*envelope : 0;
    if (action === 'hop') root.position.y = Math.abs(Math.sin(age*5))*.33*envelope;
    if (action === 'march') root.position.y = Math.abs(Math.sin(age*7))*.035*envelope;
    // Grow gently after the last bite; height and the feet stay unchanged.
    if (visibleBalance === null) visibleBalance = balance;
    if (visibleFullness === null) visibleFullness = fullness;
    if (action !== 'feed' || age >= 3.1) {
      visibleBalance += (balance-visibleBalance)*(1-Math.exp(-1.4*delta));
      visibleFullness += (fullness-visibleFullness)*(1-Math.exp(-1.4*delta));
    }
    const mealRoundness = Math.max(0, (visibleFullness - 60) / 40) * .35;
    const roundness = Math.min(1, Math.max(0, visibleBalance) / 100 + mealRoundness);
    parts.body.morphTargetInfluences[0]=Math.min(1,mealRoundness/.35+Math.max(0,visibleBalance)/200);
    outfits.bow.position.z=bowSurfaceZ-1.13+.10+bowBellyOffset*parts.body.morphTargetInfluences[0];
    const lean = Math.min(0, visibleBalance) / 100;
    torso.scale.set(1 + roundness*.38 + lean*.035, 1 + Math.sin(t * 2.2) * .007 + (action === 'stretch' ? .045*envelope : 0), 1 + roundness*.40 + lean*.03);
    root.rotation.z = sleeping ? 0 : action === 'sway' ? Math.sin(age*3)*.065*envelope : action === 'pet' ? Math.sin(age*8)*.04*envelope : 0;
    if (action === 'peek') root.rotation.z = Math.sin(age*1.6)*.105*envelope;
    torso.rotation.x = sleeping ? rest.lean+rest.breath : action === 'look' ? -.035*envelope : 0;
    if (action === 'nod') torso.rotation.x = Math.sin(age*5)*.12*envelope;
    legs.forEach((leg, i) => { leg.rotation.x = walking ? Math.sin(t * 8 + i * Math.PI) * .36 : action === 'march' ? Math.sin(age*7+i*Math.PI)*.42*envelope : 0; });
    arms.forEach((arm, i) => {
      armRigs[i].reset();
      arm.position.copy(armRestPositions[i]);
      arm.rotation.x = walking ? Math.sin(t * 8 + i * Math.PI) * -.3 : 0;
      arm.rotation.z = Math.sin(t * 2 + i) * .035;
      if (action === 'stretch') { arm.rotation.z = (i === 0 ? -1 : 1)*2.2*envelope; arm.rotation.x = -.18*envelope; }
      if ((action === 'wave' || action === 'hello') && i === 0) {
        // Raise, hold two small waves, then lower; the elbow stays outside the body.
        const pose = friendlyWavePose(progress,age);
        arm.rotation.set(0,0,0);armRigs[i].wave(pose);
        root.rotation.z=pose.lean;
      }
      if (action === 'pet' && i === 1) arm.rotation.z = 1.4*envelope;
      if (action === 'hop') arm.rotation.z = (i === 0 ? -1 : 1)*.65*envelope;
      if (action === 'march') arm.rotation.x = -Math.sin(age*7+i*Math.PI)*.30*envelope;
    });
    const blink = (sleeping && envelope > .2) || (action === 'pet' && envelope > .25) || t % 4.8 > 4.65;
    eyes.forEach(eye => { eye.scale.y = sleeping ? rest.eye : blink ? .13 : 1; });
    if(sleeping) arms.forEach(arm=>arm.rotation.set(-rest.lean*.75,0,0));
    nose.scale.z = 1;
    biscuit.group.visible=false;mouth.visible=false;crumbs.forEach(crumb=>{crumb.visible=false;});happyParticles.group.visible=false;
    ball.visible = false;
    if(action==='play'){
      const pose=footballPose(age);
      const clipPose=footballClip.sample(age);
      ball.visible=pose.visible;
      ball.position.copy(clipPose.ball);
      ball.rotation.set(clipPose.spin*.6,clipPose.spin*.3,clipPose.spin);
      const squash=pose.juggling?Math.max(...pose.kicks)*.045:0;
      ball.scale.set(1+squash*.5,1-squash,1+squash*.5).multiplyScalar(footballClip.ballScale);
      root.position.y=pose.bob;root.rotation.z=pose.lean;
      root.rotation.y=yaw+clipPose.turn;
      torso.rotation.x=clipPose.lean;
      torso.scale.y=clipPose.squash;
      legs.forEach((leg,i)=>{leg.rotation.x=-pose.kicks[i]*.68;leg.rotation.z=(i===0?-.04:.04)*pose.active;});
      arms.forEach((arm,i)=>{
        arm.rotation.set(0,0,0);
        armRigs[i].applyClip(clipPose.arms[i],clipPose.active);
        playDiagnostics={...playDiagnostics,clipVersion:footballClip.version,segmentLengths:clipPose.arms[i].p.map(p=>p.length())};
        if(pose.juggling&&clipPose.hold===0){
          playDiagnostics={...playDiagnostics,[`balanceFingerY${i}`]:armRigs[i].fingerDirection().y};
        }
        if(i===0&&clipPose.scratch>.99){
          const contact=foreheadPoint.clone().addScaledVector(foreheadNormal,.10);
          contact.x+=Math.sin(age*11)*.012;
          playDiagnostics={...playDiagnostics,scratchPalmError:armRigs[i].palmPosition().distanceTo(contact),scratchSurfaceClearance:.10};
        }
      });
      eyes.forEach(eye=>{eye.scale.y=age>.30&&age<.40?.25:1;});
    }else{
      legs.forEach(leg=>{leg.rotation.z=0;});
      ball.scale.set(1,1,1);
    }
    if(action==='feed'){
      const eating=feedingClip.sample(age);
      biscuit.group.visible=eating.visible;biscuit.setStage(eating.stage);
      biscuit.group.position.copy(eating.cookie);
      const flutter=eating.airborne?Math.sin(eating.spin*.5):0;
      biscuit.group.rotation.set(.06+flutter*.85,-.15+Math.sin(eating.spin)*.40,-.13+eating.spin+eating.chew*.025);
      arms.forEach((arm,i)=>{arm.rotation.set(-.12*eating.happy,0,(i===0?-1:1)*.40*eating.happy);armRigs[i].applyClip(eating.arms[i],eating.active);});
      torso.rotation.x=eating.lean+Math.sin((age-3.25)*7)*.025*eating.happy;
      torso.scale.y=1-.008*eating.chew-.018*eating.impact+eating.joySquash;
      mouth.visible=eating.lift>.75||eating.happy>.08;mouth.scale.set(1+eating.happy*.3,1+eating.chew*.55+eating.happy*.7,1);
      eyes.forEach(eye=>{eye.scale.y=eating.happy>.15?1-.84*eating.happy:eating.chew>.25?.42:1;});
      root.position.y=eating.hop;root.rotation.z=-.012*eating.active+Math.sin((age-3.3)*8)*.025*eating.happy;
      happyParticles.update(age,eating.happy,root.position,camera);
      const bite=[1.45,2.10,2.75].filter(time=>age>=time).at(-1);
      if(bite!==undefined){const fall=age-bite;
       crumbs.forEach((crumb,i)=>{crumb.visible=fall<.45;crumb.position.set(-.06+(i-2.5)*.045*(1+fall),3.42-fall*.65-fall*fall*.85-i*.012,1.95+fall*.14);const size=Math.max(0,1-fall/.45);crumb.scale.set(.018*size,.022*size,.016*size);});
      }
    }
    armRigs.forEach(rig=>rig.deform());
    renderer.render(scene, camera);
  }
  container.append(renderer.domElement);
  container.classList.add('is-3d');
  frame = requestAnimationFrame(draw);
  renderer.domElement.addEventListener('webglcontextlost', event => { event.preventDefault(); container.classList.remove('is-3d'); });
  renderer.domElement.addEventListener('webglcontextrestored', () => container.classList.toggle('is-3d',active));
  return {
    setActive(value) {
      renderer.domElement.hidden = !value;
      renderer.domElement.style.display = value ? 'block' : 'none';
      if (active === value) return;
      active = value; container.classList.toggle('is-3d',value);
      if (value) { idleDirector.touch(performance.now()); lastFrame=-1; frame=requestAnimationFrame(draw); }
      else { cancelAnimationFrame(frame); renderer.clear(); action='idle'; actionUntil=0; }
    },
    turn(delta) { targetYaw += delta; },
    tilt(delta) { targetPitch = THREE.MathUtils.clamp(targetPitch + delta,-.9,.9); },
    resetView() { targetYaw = 0; targetPitch = 0; },
    getView() { return {yaw:targetYaw,pitch:targetPitch}; },
    setView(view) { if(Number.isFinite(view?.yaw)&&Number.isFinite(view?.pitch)){targetYaw=view.yaw;targetPitch=THREE.MathUtils.clamp(view.pitch,-.9,.9);} },
    face(angle) { targetYaw = angle; },
    update(state) { balance = state.balance; energy = state.energy; fullness = state.fullness; for (const [name, group] of Object.entries(outfits)) group.visible = state.outfit === name; },
    act(name) { idleDirector.touch(performance.now()); beginAction(name); },
    touch() { idleDirector.touch(performance.now()); if (ambientNames.has(action)) { action = 'idle'; actionUntil = 0; } },
    setIdleEnabled(value) { idleEnabled = value; if (!value && ambientNames.has(action)) { action = 'idle'; actionUntil = 0; } },
    walk(value) { roaming = value; },
    info() { return { active, targetYaw, yaw, targetPitch, pitch, action, idleEnabled, nextIdleAt: idleDirector.nextAt, playDiagnostics, happyHearts:happyParticles.visibleCount(), bakedShading:parts.body.geometry.hasAttribute('color'), studioLighting:Boolean(scene.environment), meshes: renderer.info.render.calls, renderer: renderer.getContext().getParameter(renderer.getContext().VERSION) }; },
    captureAction(name, progress, angle = 0, resolution = 176) {
      // Deterministic pose capture for geometry and visual regression checks.
      const now = performance.now();
      beginAction(name,now-(durations[name] || 4000)*THREE.MathUtils.clamp(progress,0,.999));
      targetYaw = yaw = angle; targetPitch = pitch = 0;
      renderer.setSize(resolution,resolution,false);
      cancelAnimationFrame(frame); lastFrame = -1; draw(now);
      const png=renderer.domElement.toDataURL('image/png');
      renderer.setSize(176,176,false);
      return png;
    },
    referenceViews(transparent = false) {
      // Orthographic cameras calibrated to the original reference's pixel scale.
      const oldRotation = root.rotation.clone(), oldPosition = root.position.clone(), oldScale = torso.scale.clone();
      const oldTorsoRotation = torso.rotation.clone(), oldNoseScale = nose.scale.clone(), oldBallVisible = ball.visible;
      const oldHeartsVisible=happyParticles.group.visible;happyParticles.group.visible=false;
      const oldFoodVisible=[biscuit.group.visible,mouth.visible,...crumbs.map(c=>c.visible)];biscuit.group.visible=false;mouth.visible=false;crumbs.forEach(c=>{c.visible=false;});
      const oldArms = arms.map(a => a.rotation.clone()), oldLegs = legs.map(a => a.rotation.clone());
      const oldArmPositions = arms.map(a => a.position.clone());
      const oldRigPoses=armRigs.map(rig=>rig.snapshot());armRigs.forEach(rig=>rig.reset());
      const oldEyeScales = eyes.map(e => e.scale.clone());
      const visible = Object.values(outfits).map(g => g.visible);
      Object.values(outfits).forEach(g => { g.visible = false; });
      root.position.set(0,0,0); root.rotation.set(0,0,0); torso.scale.set(1,1,1);
      torso.rotation.set(0,0,0); nose.scale.set(1,1,1); ball.visible = false;
      arms.forEach(a => a.rotation.set(0,0,0)); legs.forEach(a => a.rotation.set(0,0,0)); eyes.forEach(e => { e.scale.y = 1; });
      arms.forEach((a,i) => a.position.copy(armRestPositions[i]));
      armRigs.forEach(rig=>rig.deform());
      renderer.setPixelRatio(1); renderer.setSize(1672,941,false); renderer.autoClear = false;
      renderer.setScissorTest(false); renderer.setViewport(0,0,1672,941); renderer.setClearColor(0xa8a6a8,transparent?0:1); renderer.clear();
      const referenceCamera = new THREE.OrthographicCamera(-2.4,2.4,3.25,-3.25,.1,50);
      referenceCamera.position.set(0,3.69,12); referenceCamera.lookAt(0,2.73,0);
      renderer.setScissorTest(true);
      for (const [x,angle] of [[90,0],[605,-Math.PI/2],[1105,Math.PI]]) {
        root.rotation.y = angle; renderer.setViewport(x,161,480,650); renderer.setScissor(x,161,480,650); renderer.clearDepth(); renderer.render(scene,referenceCamera);
      }
      const result = renderer.domElement.toDataURL('image/png');
      root.rotation.copy(oldRotation); root.position.copy(oldPosition); torso.scale.copy(oldScale);
      torso.rotation.copy(oldTorsoRotation); nose.scale.copy(oldNoseScale); ball.visible = oldBallVisible;
      biscuit.group.visible=oldFoodVisible[0];mouth.visible=oldFoodVisible[1];crumbs.forEach((c,i)=>{c.visible=oldFoodVisible[i+2];});
      happyParticles.group.visible=oldHeartsVisible;
      arms.forEach((a,i) => a.rotation.copy(oldArms[i])); legs.forEach((a,i) => a.rotation.copy(oldLegs[i])); eyes.forEach((e,i) => e.scale.copy(oldEyeScales[i]));
      arms.forEach((a,i) => a.position.copy(oldArmPositions[i]));
      armRigs.forEach((rig,i)=>rig.restore(oldRigPoses[i]));
      armRigs.forEach(rig=>rig.deform());
      Object.values(outfits).forEach((g,i) => { g.visible = visible[i]; });
      renderer.setScissorTest(false); renderer.autoClear = true; renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,2)); renderer.setSize(176,176); renderer.setClearColor(0,0);
      return result;
    },
    dispose() {
      disposed = true; cancelAnimationFrame(frame);
      const geometries = new Set(), materials = new Set();
      scene.traverse(object => { if (object.geometry) geometries.add(object.geometry); if (object.material) materials.add(object.material); });
      geometries.forEach(g => g.dispose()); materials.forEach(m => m.dispose()); armRigs.forEach(rig=>rig.dispose()); studioLight.dispose(); renderer.dispose(); renderer.domElement.remove(); container.classList.remove('is-3d');
    }
  };
}
