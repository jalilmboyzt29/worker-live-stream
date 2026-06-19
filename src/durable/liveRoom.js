export class LiveRoom {
  constructor(state, env) {
    this.state = state;
    this.sessions = new Set();
    this.status = { active: false, publicWsUrl: null };
    this.chatHistory = [];
  }

  async fetch(request) {
    const url = new URL(request.url);
    this.status = await this.state.storage.get('status') || this.status;
    this.chatHistory = await this.state.storage.get('chat') || [];

    // Endpoint dari lokal kamu
    if (url.pathname === '/push' && request.method === 'POST') {
      const body = await request.json();

      this.status = {
       active: body.active !== undefined ? body.active : true,
       publicWsUrl: body.publicWsUrl,
       ts: Date.now()
      };

      await this.state.storage.put('status', this.status);
      this.broadcast(JSON.stringify(this.status));
      return Response.json({ success: true });
    }

    // WebSocket buat client
    if (request.headers.get('Upgrade') === 'websocket') {
      const { 0: client, 1: server } = new WebSocketPair();
      server.accept();
      const userId = 'user-' + crypto.randomUUID().substring(0, 6);
      this.sessions.add(server);

      server.send(JSON.stringify({ type: 'chat_history', data: this.chatHistory }));
      server.send(JSON.stringify(this.status));

      server.addEventListener('message', async (event) => {
        try {
          const parsed = JSON.parse(event.data);
          if (parsed.type === 'send_chat') {
            const newChat = {
              id: userId,
              text: parsed.text.substring(0, 60),
              timestamp: Date.now()
            };
            this.chatHistory.unshift(newChat);
            if (this.chatHistory.length > 10) this.chatHistory = this.chatHistory.slice(0, 10);
            await this.state.storage.put('chat', this.chatHistory);
            this.broadcast(JSON.stringify({ type: 'new_chat', data: newChat }));
          }
        } catch (e) {}
      });

      server.addEventListener('close', () => this.sessions.delete(server));
      return new Response(null, { status: 101, webSocket: client });
    }

    return new Response('OK');
  }

  broadcast(msg) {
    this.sessions.forEach(ws => ws.readyState === 1 && ws.send(msg));
  }
}
