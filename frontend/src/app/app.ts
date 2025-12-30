import { Component, signal, effect } from '@angular/core';
import { RouterOutlet, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AuthService } from './services/auth.service';
import { WsService } from './services/ws.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, CommonModule],
  templateUrl: './app.html',
  styleUrls: ['./app.css']
})
export class App {
  protected readonly title = signal('frontend');
  username = signal<string | null>(localStorage.getItem('chess_username'));

  constructor(private router: Router, private auth: AuthService, private ws: WsService) {}

  logout() {
    this.auth.clearToken();
    localStorage.removeItem('chess_username');
    this.username.set(null);
    this.router.navigate(['/login']);
  }
  
  ngOnInit() {
    try {
      window.addEventListener('user:changed', (ev: any) => {
        try { this.username.set(ev?.detail || localStorage.getItem('chess_username')); } catch (e) { console.error('username set failed', e); }
      });
      this.auth.isLoggedIn$.subscribe((logged) => {
        try {
          if (logged) {
            this.username.set(this.auth.getUsername());
          } else {
            this.username.set(null);
          }
        } catch (e) { console.error('isLoggedIn subscription failed', e); }
      });
      const token = localStorage.getItem('chess_token');
      if (token) {
        setTimeout(() => {
          try {
            const cur = localStorage.getItem('current_game');
            if (cur) {
              const gid = Number(cur);
              (this.ws as any).connect('ws://localhost:8080/ws', token, gid);
            } else {
              if (this.ws && typeof (this.ws as any).connect === 'function') this.ws.connect('ws://localhost:8080/ws', token);
            }
          } catch (e) { console.error('ws.connect failed', e); }
        }, 50);
      }

      effect(() => {
        try {
          if (!this.ws || typeof (this.ws as any).messages !== 'function') return;
          const m = (this.ws as any).messages();
          if (!m) return;
          if (m.type === 'gameStart') {
            try { localStorage.setItem('current_game', String((m as any).gameId)); } catch (e) { console.error('store current_game failed', e); }
            this.router.navigate(['/game']);
          }
        } catch (e) {
          console.error('App effect error', e);
        }
      });
    } catch (e) {
      console.error('App.ngOnInit error', e);
    }
  }
}
