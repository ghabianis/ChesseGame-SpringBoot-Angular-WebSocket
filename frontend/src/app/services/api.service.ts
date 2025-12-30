import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { AuthService } from './auth.service';
import { catchError, Observable, throwError } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);

    private baseUrl = 'http://localhost/api';


  private getHeaders(): HttpHeaders {
    const token = this.auth.getToken();
    let headers = new HttpHeaders({
      'Content-Type': 'application/json'
    });
    
    if (token) {
      headers = headers.set('Authorization', `Bearer ${token}`);
    }
    
    return headers;
  }

  register(username: string, password: string): Observable<any> {
    return this.http.post(
      `${this.baseUrl}/auth/register`,
      { username, password },
      { headers: this.getHeaders() }
    ).pipe(
      catchError(this.handleError)
    );
  }

  login(username: string, password: string): Observable<any> {
    return this.http.post(
      `${this.baseUrl}/auth/login`,
      { username, password },
      { headers: this.getHeaders() }
    ).pipe(
      catchError(this.handleError)
    );
  }

  getCurrentUser(): Observable<any> {
    return this.http.get(
      `${this.baseUrl}/auth/me`,
      { headers: this.getHeaders() }
    ).pipe(
      catchError(this.handleError)
    );
  }

  logout(): Observable<any> {
    return this.http.post(
      `${this.baseUrl}/auth/logout`,
      {},
      { headers: this.getHeaders() }
    ).pipe(
      catchError(this.handleError)
    );
  }

  private handleError(error: any): Observable<never> {
    console.error('API Error:', error);
    
    let errorMessage = 'An error occurred';
    if (error.error instanceof ErrorEvent) {
      errorMessage = error.error.message;
    } else {
      errorMessage = error.error?.error || error.message || `Error Code: ${error.status}`;
    }
    
    return throwError(() => new Error(errorMessage));
  }

  players() {
    const token = this.auth.getToken();
    const headers: Record<string,string> = token ? { Authorization: `Bearer ${token}` } : {};
    return this.http.get<{ username: string; online: boolean }[]>(this.baseUrl + '/players', { headers });
  }

  getGameMoves(gameId: number) {
    const token = this.auth.getToken();
    const headers: Record<string,string> = token ? { Authorization: `Bearer ${token}` } : {};
    return this.http.get<{ moveNumber: number; from: string; to: string; piece: string }[]>(this.baseUrl + `/games/${gameId}/moves`, { headers });
  }

  getGame(gameId: number) {
    const token = this.auth.getToken();
    const headers: Record<string,string> = token ? { Authorization: `Bearer ${token}` } : {};
    return this.http.get<{ id: number; white: string; black: string; status: string }>(this.baseUrl + `/games/${gameId}`, { headers });
  }
}
