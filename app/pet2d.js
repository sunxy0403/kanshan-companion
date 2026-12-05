import { IdleDirector } from './idle-director.mjs';

const clips = {
  idle:['idle',0], look:['wander',3000], sway:['wander',3000], march:['wander',3000],
  wave:['hello',4000], hello:['hello',4000], pet:['hello',4000],
  play:['ball',4000], ball:['ball',4000], computer:['computer',6000],
  sleep:['sleep',5000], doze:['sleep',5000], feed:['hello',4000],
  nod:['idle',2600], peek:['idle',3200], hop:['idle',2600], stretch:['idle',3400]
};

export function createPet2D(container) {
  const image = container.querySelector('#sprite');
  const accessory = container.querySelector('#accessory');
  const director = new IdleDirector();
  let active = false, enabled = true, walking = false, energy = 80;
  let action = 'idle', until = 0, automatic = false, finishTimer;
  function reset() {
    clearTimeout(finishTimer); action = 'idle'; until = 0; automatic = false;
    container.dataset.pose = 'idle'; image.src = new URL('../assets/idle.gif',import.meta.url).href;
  }
  function play(name, ambient = false) {
    if (!active) return;
    const [file,duration] = clips[name] || clips.hello;
    clearTimeout(finishTimer); action = name; automatic = ambient; until = performance.now()+duration;
    if (!ambient) director.touch(performance.now());
    container.dataset.pose = name;
    image.src = new URL(`../assets/${file}.gif`,import.meta.url).href;
    if (duration) finishTimer = setTimeout(reset,duration);
  }
  const timer = setInterval(() => {
    if (!active || document.hidden) return;
    const name = director.next(performance.now(),{enabled,busy:performance.now()<until,walking,energy});
    if (name) play(name,true);
  },500);
  return {
    setActive(value) {
      image.hidden = !value;
      active = value; container.classList.toggle('is-2d',value);
      if (value) { reset(); director.touch(performance.now()); } else clearTimeout(finishTimer);
    },
    setIdleEnabled(value) { enabled = value; if (!value && automatic) reset(); },
    act(name) { play(name); },
    touch() { director.touch(performance.now()); if (automatic) reset(); },
    update(state) { energy = state.energy; },
    walk(value) { walking = value; if (!value && action === 'march') reset(); },
    face(direction) { container.style.setProperty('--pet-facing',direction < 0 ? '-1' : '1'); },
    info() { return {active,action,idleEnabled:enabled}; },
    dispose() { clearInterval(timer); clearTimeout(finishTimer); accessory.hidden=false; }
  };
}
