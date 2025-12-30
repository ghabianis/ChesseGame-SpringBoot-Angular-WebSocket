import { Component, signal, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { ApiService } from '../services/api.service';
import { WsService } from '../services/ws.service';
import { AuthService } from '../services/auth.service';

@Component({
  standalone: true,
  imports: [CommonModule],
  selector: 'app-lobby',
  template: `
    <div class="card">
      <div class="row">
        <h2>Lobby</h2>
        <div class="spacer"></div>
        <div class="row">
          <span *ngIf="connectionStatus()" 
                [class.connected]="connectionStatus() === 'Connected'"
                [class.disconnected]="connectionStatus() === 'Disconnected'"
                class="connection-badge">
            {{connectionStatus()}}
          </span>
          <button class="btn btn-primary" 
                  (click)="connect()" 
                  [disabled]="connectionStatus() === 'Connected'">
            Connect
          </button>
          <button class="btn btn-ghost" (click)="refresh()">Refresh</button>
        </div>
      </div>

      <p class="user-info">Players online are shown below. Click invite to challenge.</p>
      
      <div *ngIf="welcome" class="welcome-msg">{{welcome}}</div>

      <div *ngIf="statusMsg()" class="status-msg" [class.error]="isError()">
        {{statusMsg()}}
      </div>

      <div class="players">
        <div class="player-header">
          <strong>Available Players ({{onlineCount()}})</strong>
        </div>
        <div *ngIf="players().length === 0" class="empty-state">
          No players found. Click refresh to update the list.
        </div>
        <div class="player" *ngFor="let p of getDisplayedPlayers()">
          <div class="player-info">
            <div class="presence" 
                 [class.online]="p.online" 
                 [class.offline]="!p.online"></div>
            <div>
              <strong>{{p.username}}</strong>
              <span *ngIf="p.username === currentUser()" class="you-badge">(You)</span>
              <div class="status-text">{{p.online ? 'Online' : 'Offline'}}</div>
            </div>
          </div>
          <div class="spacer"></div>
          <div>
            <button class="btn btn-primary" 
                    *ngIf="p.online && p.username !== currentUser() && !hasPendingInvite(p.username)" 
                    (click)="invite(p.username)"
                    [disabled]="invitingSent().has(p.username)">
              {{invitingSent().has(p.username) ? 'Invited...' : 'Invite'}}
            </button>
            <span *ngIf="invitingSent().has(p.username)" class="pending-text">
              Waiting for response...
            </span>
          </div>
        </div>
      </div>

      <!-- Incoming Invitation -->
      <div *ngIf="incoming" class="invitation-card">
        <div class="invitation-header">
          <strong>🎮 Game Invitation</strong>
        </div>
        <div class="invitation-body">
          <p><strong>{{incoming.from}}</strong> wants to play chess with you!</p>
          <div class="invitation-actions">
            <button class="btn btn-success" (click)="acceptInvite()">
              ✓ Accept
            </button>
            <button class="btn btn-danger" (click)="declineInvite()">
              ✗ Decline
            </button>
          </div>
        </div>
      </div>

      <!-- Outgoing Invitations -->
      <div *ngIf="invitingSent().size > 0" class="outgoing-invites">
        <div class="section-header">Pending Invitations</div>
        <div *ngFor="let username of getInvitedUsers()" class="pending-invite">
          <span>Waiting for {{username}} to respond...</span>
          <button class="btn btn-ghost btn-sm" (click)="cancelInvite(username)">Cancel</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .card {
      background: white;
      border-radius: 8px;
      padding: 20px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.1);
    }
    .row {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .spacer { flex: 1; }
    
    .connection-badge {
      padding: 4px 12px;
      border-radius: 12px;
      font-size: 12px;
      font-weight: 600;
    }
    .connected {
      background: #4caf50;
      color: white;
    }
    .disconnected {
      background: #f44336;
      color: white;
    }
    
    .user-info {
      color: #666;
      margin: 10px 0;
    }
    
    .welcome-msg {
      margin-bottom: 16px;
      color: #1976d2;
      font-weight: 500;
      padding: 8px 12px;
      background: #e3f2fd;
      border-radius: 4px;
    }
    
    .status-msg {
      margin: 10px 0;
      padding: 10px;
      border-radius: 4px;
      background: #e3f2fd;
      color: #1976d2;
    }
    .status-msg.error {
      background: #ffebee;
      color: #c62828;
    }
    
    .players {
      margin-top: 20px;
      border: 1px solid #e0e0e0;
      border-radius: 8px;
      overflow: hidden;
    }
    
    .player-header {
      padding: 12px 16px;
      background: #f5f5f5;
      border-bottom: 1px solid #e0e0e0;
      font-size: 14px;
    }
    
    .empty-state {
      padding: 40px;
      text-align: center;
      color: #999;
    }
    
    .player {
      display: flex;
      align-items: center;
      padding: 12px 16px;
      border-bottom: 1px solid #e0e0e0;
      transition: background 0.2s;
    }
    .player:last-child {
      border-bottom: none;
    }
    .player:hover {
      background: #f9f9f9;
    }
    
    .player-info {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    
    .presence {
      width: 12px;
      height: 12px;
      border-radius: 50%;
      flex-shrink: 0;
    }
    .presence.online {
      background: #4caf50;
      box-shadow: 0 0 8px rgba(76, 175, 80, 0.5);
    }
    .presence.offline {
      background: #bdbdbd;
    }
    
    .status-text {
      font-size: 13px;
      color: #666;
    }
    
    .you-badge {
      font-size: 12px;
      color: #1976d2;
      font-weight: normal;
      margin-left: 6px;
    }
    
    .pending-text {
      font-size: 12px;
      color: #ff9800;
      margin-left: 8px;
    }
    
    .invitation-card {
      margin-top: 20px;
      border: 2px solid #1976d2;
      border-radius: 8px;
      overflow: hidden;
      animation: slideIn 0.3s ease-out;
    }
    
    @keyframes slideIn {
      from {
        transform: translateY(-10px);
        opacity: 0;
      }
      to {
        transform: translateY(0);
        opacity: 1;
      }
    }
    
    .invitation-header {
      padding: 12px 16px;
      background: #1976d2;
      color: white;
    }
    
    .invitation-body {
      padding: 16px;
    }
    
    .invitation-body p {
      margin: 0 0 16px 0;
    }
    
    .invitation-actions {
      display: flex;
      gap: 10px;
    }
    
    .outgoing-invites {
      margin-top: 20px;
      padding: 16px;
      background: #fff3e0;
      border-radius: 8px;
    }
    
    .section-header {
      font-weight: 600;
      margin-bottom: 12px;
      color: #333;
    }
    
    .pending-invite {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 8px 0;
      color: #666;
    }
    
    .btn {
      padding: 8px 16px;
      border: none;
      border-radius: 4px;
      cursor: pointer;
      font-weight: 500;
      transition: all 0.2s;
    }
    .btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
    .btn-primary {
      background: #1976d2;
      color: white;
    }
    .btn-primary:hover:not(:disabled) {
      background: #1565c0;
    }
    .btn-ghost {
      background: transparent;
      color: #1976d2;
      border: 1px solid #1976d2;
    }
    .btn-ghost:hover {
      background: #e3f2fd;
    }
    .btn-success {
      background: #4caf50;
      color: white;
      flex: 1;
    }
    .btn-success:hover {
      background: #43a047;
    }
    .btn-danger {
      background: #f44336;
      color: white;
      flex: 1;
    }
    .btn-danger:hover {
      background: #e53935;
    }
    .btn-sm {
      padding: 4px 12px;
      font-size: 12px;
    }
  `]
})
export class LobbyComponent {
  players = signal<Array<{ username: string; online: boolean }>>([]);
  statusMsg = signal<string>('');
  isError = signal<boolean>(false);
  welcome = '';
  incoming: { from: string; target: string } | null = null;
  currentUser = signal<string | null>(null);
  connectionStatus = signal<'Connected' | 'Disconnected' | ''>('');
  invitingSent = signal<Set<string>>(new Set());
  private lastPresenceTs: Map<string, number> = new Map();
  private lastRefreshTs: number = 0;

  constructor(
    private api: ApiService, 
    private ws: WsService, 
    private auth: AuthService,
    private router: Router
  ) {
    this.initializeUser();

    effect(() => {
      const m = this.ws.messages();
      if (!m) return;

      console.log('Lobby received message:', m);

      if (m.type === 'connected') {
        this.handleConnected();
      } else if (m.type === 'presence') {
        this.handlePresence(m);
      } else if (m.type === 'invite') {
        this.handleInvite(m);
      } else if (m.type === 'inviteResponse') {
        this.handleInviteResponse(m);
      } else if (m.type === 'gameStart') {
        this.handleGameStart(m);
      } else {
        this.showStatus(`Message: ${m.type}`);
      }
    }, { allowSignalWrites: true });

    this.autoConnect();
  }

  initializeUser() {
    const fallbackUser = localStorage.getItem('chess_username');
    if (fallbackUser) {
      this.currentUser.set(fallbackUser);
      this.welcome = `Welcome, ${fallbackUser}!`;
      console.log('Current user initialized from localStorage:', fallbackUser);
      return;
    }

    const token = this.auth.getToken();
    if (token && token.includes('.')) {
      try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        const username = payload.username || payload.sub || payload.name;
        if (username) {
          this.currentUser.set(username);
          this.welcome = `Welcome, ${username}!`;
          console.log('Current user initialized from token payload:', username);
          return;
        }
      } catch (e) {
        console.warn('Failed to parse token payload; skipping JWT decode');
      }
    }

    // No username found
    this.currentUser.set(null);
  }

  autoConnect() {
    const token = this.auth.getToken();
    if (token) {
      setTimeout(() => {
        const cur = localStorage.getItem('current_game');
        if (cur) {
          const gid = Number(cur);
          (this.ws as any).connect('ws://localhost:8080/ws', token, gid);
        } else {
          this.ws.connect('ws://localhost:8080/ws', token);
        }
      }, 100);
    }
  }

  handleConnected() {
    this.connectionStatus.set('Connected');
    this.showStatus('Connected to server!', false);
    const now = Date.now();
    if (now - this.lastRefreshTs > 1000) {
      this.lastRefreshTs = now;
      this.refresh();
    } else {
      console.log('Skipping rapid refresh on connect');
    }
  }

  handlePresence(m?: any) {
    if (m && typeof m.username === 'string' && typeof m.online === 'boolean') {
      const existing = this.players();
      const cur = this.currentUser();
      const now = Date.now();
      const last = this.lastPresenceTs.get(m.username) || 0;
      if (now - last < 300) {
        console.log('Ignoring rapid presence update for', m.username);
        return;
      }
      this.lastPresenceTs.set(m.username, now);
      const map = new Map<string, boolean>();
      for (const p of existing) {
        if (p.username === cur) continue;
        map.set(p.username, p.online);
      }

      if (m.username !== cur) {
        map.set(m.username, m.online);
      }

      const deduped = Array.from(map.entries()).map(([username, online]) => ({ username, online }));
      this.players.set(deduped);
      console.log('Updated presence (deduped) local list size=', deduped.length, 'for', m.username, 'online=', m.online);
      return;
    }

    this.refresh();
  }

  getDisplayedPlayers(): Array<{ username: string; online: boolean }> {
    const cur = this.currentUser();
    return this.players().filter(p => p.username !== cur);
  }

  handleInvite(m: any) {
    const target = m.target;
    const from = m.from;
    const currentUsername = this.currentUser();

    console.log('Invite received:', { target, from, currentUsername });

    if (target === currentUsername) {
      this.incoming = { from, target };
      this.showStatus(`${from} wants to play with you!`, false);
      console.log('Invitation set for current user');
    } else {
      console.log('Invite not for current user');
    }
  }

  handleInviteResponse(m: any) {
    const response = m.response;
    const from = m.from;
    const to = m.to;

    console.log('Invite response received:', { response, from, to });

    const invites = new Set(this.invitingSent());
    invites.delete(to);
    this.invitingSent.set(invites);

    if (response === 'accept') {
      this.showStatus(`${to} accepted your invitation! Starting game...`, false);
    } else if (response === 'reject') {
      this.showStatus(`${to} declined your invitation.`, true);
    }
  }

  handleGameStart(m: any) {
    const gameId = m.gameId;
    console.log('Game start received:', gameId);
    
    this.showStatus(`Game started! ID: ${gameId}`, false);
    localStorage.setItem('current_game', String(gameId));
    
    this.incoming = null;
    this.invitingSent.set(new Set());
    
    setTimeout(() => {
      console.log('Navigating to game...');
      this.router.navigate(['/game']);
    }, 1000);
  }

  refresh() {
    this.api.players().subscribe({
      next: (p) => {
        const cur = this.currentUser();
        const filtered = p.filter((u: any) => u.username !== cur);
        // dedupe just in case
        const map = new Map<string, boolean>();
        for (const item of filtered) map.set(item.username, !!item.online);
        const deduped = Array.from(map.entries()).map(([username, online]) => ({ username, online }));
        this.players.set(deduped);
        console.log('Players refreshed (deduped):', deduped.length);
      },
      error: (err) => {
        console.error('Failed to fetch players:', err);
        this.showStatus('Failed to fetch players', true);
      }
    });
  }

  connect() {
    const token = this.auth.getToken();
    if (!token) {
      this.showStatus('Not logged in. Please login first.', true);
      return;
    }
    const cur = localStorage.getItem('current_game');
    if (cur) {
      const gid = Number(cur);
      (this.ws as any).connect('ws://localhost:8080/ws', token, gid);
    } else {
      this.ws.connect('ws://localhost:8080/ws', token);
    }
  }

  invite(username: string) {
    const currentUsername = this.currentUser();
    if (!currentUsername) {
      this.showStatus('You must be logged in to send invitations', true);
      return;
    }
    
    if (username === currentUsername) {
      this.showStatus('You cannot invite yourself!', true);
      return;
    }

    const invites = new Set(this.invitingSent());
    invites.add(username);
    this.invitingSent.set(invites);

    this.ws.send({ 
      type: 'invite', 
      from: currentUsername, 
      target: username 
    });
    
    console.log('Invitation sent to:', username);
    this.showStatus(`Invitation sent to ${username}`, false);
  }

  acceptInvite() {
    if (!this.incoming) return;
    
    console.log('Accepting invitation from:', this.incoming.from);
    
    this.ws.send({ 
      type: 'inviteResponse', 
      response: 'accept', 
      from: this.incoming.from, 
      to: this.incoming.target 
    });
    
    this.showStatus(`Accepted invitation from ${this.incoming.from}. Waiting for game to start...`, false);
    this.incoming = null;
  }

  declineInvite() {
    if (!this.incoming) return;
    
    this.ws.send({ 
      type: 'inviteResponse', 
      response: 'reject', 
      from: this.incoming.from, 
      to: this.incoming.target 
    });
    
    this.showStatus(`Declined invitation from ${this.incoming.from}`, false);
    this.incoming = null;
  }

  cancelInvite(username: string) {
    const invites = new Set(this.invitingSent());
    invites.delete(username);
    this.invitingSent.set(invites);
    this.showStatus(`Cancelled invitation to ${username}`, false);
  }

  hasPendingInvite(username: string): boolean {
    return this.invitingSent().has(username);
  }

  getInvitedUsers(): string[] {
    return Array.from(this.invitingSent());
  }

  onlineCount(): number {
    return this.players().filter(p => p.online).length;
  }

  showStatus(msg: string, error: boolean = false) {
    this.statusMsg.set(msg);
    this.isError.set(error);
    setTimeout(() => this.statusMsg.set(''), 5000);
  }
}