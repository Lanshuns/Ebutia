import { TURN_PORT } from '../lib/turn';

const queue: chrome.runtime.Port[] = [];

const startFirst = () => queue[0]?.postMessage('start');

chrome.runtime.onConnect.addListener(port => {
  if (port.name !== TURN_PORT) return;
  port.onDisconnect.addListener(() => {
    const wasFirst = queue[0] === port;
    queue.splice(queue.indexOf(port), 1);
    if (wasFirst) startFirst();
  });
  queue.push(port);
  if (queue.length === 1) startFirst();
});
