import { CommonModule } from '@angular/common';
import { Component, signal } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../services/api.service';
import { AuthService } from '../services/auth.service';

@Component({
  standalone: true,
  imports: [CommonModule, FormsModule],
  selector: 'app-login',
  template: `
  <div class="login-container">
    <div class="login-card">
      <h2>Welcome to Chess</h2>
      <p class="user-info">Sign in or create an account to play with friends in realtime.</p>
      
      <div class="login-form">
        <div class="form-group">
          <label for="username">Username</label>
          <input 
            id="username"
            class="form-input" 
            [(ngModel)]="username" 
            placeholder="Username"
            (keyup.enter)="doLogin()"
          />
        </div>
        
        <div class="form-group">
          <label for="password">Password</label>
          <input 
            id="password"
            class="form-input" 
            [(ngModel)]="password" 
            type="password" 
            placeholder="••••••"
            (keyup.enter)="doLogin()"
          />
        </div>
        
        <div class="button-group">
          <button 
            class="btn btn-primary" 
            (click)="doLogin()" 
            [disabled]="!isFormValid() || isLoading()"
          >
            <span *ngIf="!isLoading()">Login</span>
            <span *ngIf="isLoading()">Logging in...</span>
          </button>
          <button 
            class="btn btn-secondary" 
            (click)="doRegister()" 
            [disabled]="!isFormValid() || isLoading()"
          >
            <span *ngIf="!isLoading()">Register</span>
            <span *ngIf="isLoading()">Registering...</span>
          </button>
        </div>
        
        <div *ngIf="error()" class="error-message">
          {{error()}}
        </div>
        
        <div *ngIf="success()" class="success-message">
          {{success()}}
        </div>
        
        <div *ngIf="isLoading()" class="loading-overlay">
          <div class="spinner"></div>
        </div>
      </div>
    </div>
  </div>
  `,
  styles: [`
    .login-container {
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 100vh;
      padding: 1rem;
      box-sizing: border-box;
    }

    /* Use a light card and dark text so the form is visible on the app's light background */
    .login-card {
      background: var(--card);
      border-radius: 12px;
      padding: 2rem;
      width: 100%;
      max-width: 480px;
      border: 1px solid rgba(16,24,40,0.06);
      box-shadow: 0 8px 30px rgba(12,18,30,0.06);
      color: #111;
    }

    h2 {
      color: #111;
      margin: 0 0 0.5rem 0;
      font-size: 1.75rem;
      text-align: center;
    }

    .user-info {
      color: var(--muted);
      text-align: center;
      margin: 0 0 1.25rem 0;
      line-height: 1.4;
    }
    
    .form-group {
      margin-bottom: 1.5rem;
    }
    
    label {
      display: block;
      color: rgba(255, 255, 255, 0.9);
      margin-bottom: 0.5rem;
      font-weight: 500;
      font-size: 0.9rem;
    }
    
    .form-input {
      width: 100%;
      padding: 0.75rem 1rem;
      background: #fff;
      border: 1px solid rgba(16,24,40,0.06);
      border-radius: 8px;
      color: #111;
      font-size: 1rem;
      transition: all 0.2s ease;
    }
    
    .form-input:focus {
      outline: none;
      border-color: #667eea;
      box-shadow: 0 0 0 2px rgba(102, 126, 234, 0.2);
    }
    
    .form-input::placeholder {
      color: var(--muted);
    }
    
    .button-group {
      display: flex;
      gap: 0.75rem;
      margin-top: 2rem;
    }
    
    .btn {
      flex: 1;
      padding: 0.75rem 1.5rem;
      border: none;
      border-radius: 8px;
      font-size: 1rem;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.3s ease;
    }
    
    .btn-primary {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
    }
    
    .btn-primary:hover:not(:disabled) {
      transform: translateY(-2px);
      box-shadow: 0 10px 25px rgba(102, 126, 234, 0.3);
    }
    
    .btn-secondary {
      background: transparent;
      color: #111;
      border: 1px solid rgba(16,24,40,0.06);
    }
    
    .btn-secondary:hover:not(:disabled) {
      background: rgba(255, 255, 255, 0.2);
      transform: translateY(-2px);
    }
    
    .btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
      transform: none !important;
    }
    
    .error-message {
      margin-top: 1rem;
      padding: 0.75rem 1rem;
      background: rgba(244, 67, 54, 0.1);
      border: 1px solid rgba(244, 67, 54, 0.2);
      border-radius: 8px;
      color: #ff5252;
      font-size: 0.9rem;
    }
    
    .success-message {
      margin-top: 1rem;
      padding: 0.75rem 1rem;
      background: rgba(76, 175, 80, 0.1);
      border: 1px solid rgba(76, 175, 80, 0.2);
      border-radius: 8px;
      color: #69f0ae;
      font-size: 0.9rem;
    }
    
    .loading-overlay {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(0, 0, 0, 0.7);
      display: flex;
      justify-content: center;
      align-items: center;
      border-radius: 16px;
      z-index: 10;
    }
    
    .spinner {
      width: 40px;
      height: 40px;
      border: 3px solid rgba(255, 255, 255, 0.1);
      border-top-color: #667eea;
      border-radius: 50%;
      animation: spin 1s linear infinite;
    }
    
    @keyframes spin {
      to { transform: rotate(360deg); }
    }
    
    @media (max-width: 480px) {
      .login-card {
        padding: 1.5rem;
      }
      
      .button-group {
        flex-direction: column;
      }
    }
  `]
})
export class LoginComponent {
  username = '';
  password = '';
  
  error = signal<string>('');
  success = signal<string>('');
  isLoading = signal<boolean>(false);

  constructor(
    private api: ApiService, 
    private auth: AuthService, 
    private router: Router
  ) {}

  isFormValid(): boolean {
    return this.username.length >= 3 && this.password.length >= 4;
  }

  doRegister() {
    this.clearMessages();
    
    if (!this.validateForm()) return;
    
    this.isLoading.set(true);
    
    this.api.register(this.username, this.password).subscribe({
      next: (res: any) => {
        this.handleAuthSuccess(res);
        this.success.set('Account created successfully! Redirecting...');
        
        setTimeout(() => {
          this.router.navigate(['/lobby']);
        }, 1500);
      },
      error: (error) => {
        this.handleAuthError(error, 'Registration failed');
      },
      complete: () => {
        this.isLoading.set(false);
      }
    });
  }

  doLogin() {
    this.clearMessages();
    
    if (!this.validateForm()) return;
    
    this.isLoading.set(true);
    
    this.api.login(this.username, this.password).subscribe({
      next: (res: any) => {
        this.handleAuthSuccess(res);
        this.success.set('Login successful! Redirecting...');
        
        setTimeout(() => {
          this.router.navigate(['/lobby']);
        }, 1000);
      },
      error: (error) => {
        this.handleAuthError(error, 'Login failed');
      },
      complete: () => {
        this.isLoading.set(false);
      }
    });
  }

  private validateForm(): boolean {
    if (!this.username || !this.password) {
      this.error.set('Username and password are required');
      return false;
    }
    
    if (this.username.length < 3) {
      this.error.set('Username must be at least 3 characters');
      return false;
    }
    
    if (this.password.length < 4) {
      this.error.set('Password must be at least 4 characters');
      return false;
    }
    
    return true;
  }

  private handleAuthSuccess(response: any): void {
    this.auth.setToken(response.token);
    
    if (response.username) {
      localStorage.setItem('chess_username', response.username);
    } else {
      localStorage.setItem('chess_username', this.username);
    }
    
    window.dispatchEvent(new CustomEvent('user:changed', { 
      detail: localStorage.getItem('chess_username') 
    }));
    
    if (response.id) {
      localStorage.setItem('chess_user_id', response.id);
    }
    
    if (response.expires_in) {
      const expiryTime = Date.now() + (response.expires_in * 1000);
      localStorage.setItem('chess_token_expiry', expiryTime.toString());
    }
  }

  private handleAuthError(error: any, defaultMessage: string): void {
    console.error('Auth error:', error);
    
    if (error?.error?.error) {
      this.error.set(error.error.error);
    } else if (error?.status === 401) {
      this.error.set('Invalid credentials');
    } else if (error?.status === 409) {
      this.error.set('Username already exists');
    } else if (error?.status === 0) {
      this.error.set('Cannot connect to server. Please check your connection.');
    } else {
      this.error.set(defaultMessage);
    }
  }

  private clearMessages(): void {
    this.error.set('');
    this.success.set('');
  }

  ngOnInit() {
    const token = this.auth.getToken();
    const username = localStorage.getItem('chess_username');
    
    if (token && username) {
      this.api.getCurrentUser().subscribe({
        next: (user: any) => {
          this.router.navigate(['/lobby']);
        },
        error: () => {
          this.auth.clearToken();
          localStorage.removeItem('chess_username');
        }
      });
    }
  }
}