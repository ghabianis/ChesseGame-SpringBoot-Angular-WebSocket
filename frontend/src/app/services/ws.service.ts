import { Injectable, signal } from '@angular/core';

type Msg = { type: string; [k: string]: any };

@Injectable({ providedIn: 'root' })
export class WsService {
  private socket: WebSocket | null = null;
  public messages = signal<Msg | null>(null);

  connect(url: string, token: string, resumeGameId?: number, lastMoveNumber?: number) {
    if (this.socket) this.socket.close();
    this.socket = new WebSocket(url);
    this.socket.addEventListener('open', () => {
      const initPayload: any = { type: 'init', token };
      if (typeof resumeGameId === 'number') initPayload.resumeGameId = resumeGameId;
      if (typeof lastMoveNumber === 'number') initPayload.lastMoveNumber = lastMoveNumber;
      console.log('WsService: socket open, sending init', initPayload);
      try { this.socket?.send(JSON.stringify(initPayload)); } catch (e) { console.error('WsService: failed to send init', e); }
      this.messages.set({ type: 'connected' });
    });
    this.socket.addEventListener('message', (ev) => {
      try {
        const payload = JSON.parse(ev.data.toString());
        console.log('WsService: received message', payload);
        this.messages.set(payload);
        (window as any)['__ws_messages'] = () => this.messages;
      } catch (e) { console.warn(e); }
    });
    this.socket.addEventListener('close', () => this.messages.set({ type: 'closed' }));
  }

  send(obj: Msg) {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return;
    this.socket.send(JSON.stringify(obj));
  }
}
