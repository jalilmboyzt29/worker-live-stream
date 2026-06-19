import { LiveRoom } from './durable/liveRoom.js';
export { LiveRoom };

export default {
  async fetch(request, env, ctx) {
    const id = env.LIVE_ROOM.idFromName('live');
    const room = env.LIVE_ROOM.get(id);
    return room.fetch(request);
  }
}
