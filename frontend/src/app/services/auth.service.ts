import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, tap } from 'rxjs';

@Injectable({
    providedIn: 'root'
})
export class AuthService {
    private apiUrl = 'http://localhost/api/auth';
    // Align keys with the rest of the frontend which uses 'chess_token' / 'chess_username'
    private tokenKey = 'chess_token';
    private usernameKey = 'chess_username';

    private loggedIn = new BehaviorSubject<boolean>(this.hasToken());

    constructor(private http: HttpClient) { }


    private isLoggedInSubject = new BehaviorSubject<boolean>(this.hasValidToken());

    isLoggedIn$ = this.isLoggedInSubject.asObservable();

    setToken(token: string): void {
        localStorage.setItem(this.tokenKey, token);
        this.isLoggedInSubject.next(true);
    }


    clearToken(): void {
        localStorage.removeItem(this.tokenKey);
        localStorage.removeItem(this.usernameKey);
        localStorage.removeItem('chess_user_id');
        localStorage.removeItem('chess_token_expiry');
        this.isLoggedInSubject.next(false);
    }

    private hasValidToken(): boolean {
        const token = this.getToken();
        const expiry = localStorage.getItem('chess_token_expiry');

        if (!token) return false;

        if (expiry) {
            const expiryTime = parseInt(expiry, 10);
            if (Date.now() > expiryTime) {
                this.clearToken();
                return false;
            }
        }

        return true;
    }

    checkTokenValidity(): void {
        if (!this.hasValidToken()) {
            this.clearToken();
        }
    }

    startTokenChecker(): void {
        setInterval(() => this.checkTokenValidity(), 60000);
    }

    register(username: string, password: string): Observable<any> {
        return this.http.post(`${this.apiUrl}/register`, { username, password })
            .pipe(
                tap((response: any) => {
                    if (response.token) {
                        this.setSession(response);
                    }
                })
            );
    }

    login(username: string, password: string): Observable<any> {
        return this.http.post(`${this.apiUrl}/login`, { username, password })
            .pipe(
                tap((response: any) => {
                    if (response.token) {
                        this.setSession(response);
                    }
                })
            );
    }

    private setSession(authResult: any): void {
        localStorage.setItem(this.tokenKey, authResult.token);
        if (authResult.username) {
            localStorage.setItem(this.usernameKey, authResult.username);
        }
        this.loggedIn.next(true);
    }

    logout(): void {
        localStorage.removeItem(this.tokenKey);
        localStorage.removeItem(this.usernameKey);
        this.loggedIn.next(false);
    }

    getToken(): string | null {
        return localStorage.getItem(this.tokenKey);
    }

    getUsername(): string | null {
        return localStorage.getItem(this.usernameKey);
    }

    isLoggedIn(): Observable<boolean> {
        return this.loggedIn.asObservable();
    }

    private hasToken(): boolean {
        return !!localStorage.getItem(this.tokenKey);
    }

    refreshToken(): Observable<any> {
        return this.http.post(`${this.apiUrl}/refresh`, {}, {
            headers: { Authorization: `Bearer ${this.getToken()}` }
        }).pipe(
            tap((response: any) => {
                if (response.token) {
                    localStorage.setItem(this.tokenKey, response.token);
                }
            })
        );
    }
}