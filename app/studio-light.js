import * as THREE from './vendor/three.module.js';

// Broad photographic softboxes give the black nose a satin highlight.
export function createStudioLight(renderer) {
  const studio=new THREE.Scene();
  const room=new THREE.Mesh(new THREE.SphereGeometry(18,24,12),new THREE.MeshBasicMaterial({color:0x55575a,side:THREE.BackSide}));
  studio.add(room);
  for(const [position,size,power] of [[[-5,7,6],[4,5],5],[[5,3,5],[3,5],1.5],[[0,8,-4],[4,3],2]]) {
    const panel=new THREE.Mesh(new THREE.PlaneGeometry(...size),new THREE.MeshBasicMaterial({color:new THREE.Color().setRGB(power,power,power),side:THREE.DoubleSide}));
    panel.position.set(...position);panel.lookAt(0,2.5,0);studio.add(panel);
  }
  const generator=new THREE.PMREMGenerator(renderer);
  const target=generator.fromScene(studio,.05,.1,50);
  generator.dispose();
  studio.traverse(object=>{object.geometry?.dispose();object.material?.dispose();});
  return target;
}
