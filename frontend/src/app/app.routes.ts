import { Routes } from '@angular/router';
import { LoginComponent } from './components/login.component';
import { LobbyComponent } from './components/lobby.component';
import { GameComponent } from './components/game.component';

export const routes: Routes = [
	{ path: '', pathMatch: 'full', redirectTo: 'login' },
	{ path: 'login', component: LoginComponent },
	{ path: 'lobby', component: LobbyComponent },
	{ path: 'game', component: GameComponent },
];
