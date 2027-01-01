import { listen, send } from '../lib/messages';
import { closeFrame, keepFrame, openFrame } from './frames';

listen({
  openFrame: async frame => openFrame(frame, id => void send('frameLoaded', id)),
  keepFrame: async id => keepFrame(id),
  closeFrame: async id => closeFrame(id),
});
