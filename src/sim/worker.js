import { createSimulation } from './simulation.js';

const handle = createSimulation();
onmessage = ({ data: { id, m } }) => {
  const f = handle(m);
  postMessage({ id, f }, f ? [f.H.buffer, f.Z.buffer, f.q.buffer, f.l.buffer] : []);
};
