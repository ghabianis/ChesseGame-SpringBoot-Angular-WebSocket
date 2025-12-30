import { Component, signal, effect, computed, OnDestroy, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { WsService } from '../services/ws.service';
import { AuthService } from '../services/auth.service';
import { ApiService } from '../services/api.service';
import { Subscription, interval } from 'rxjs';

interface Piece {
  type: string;
  color: 'white' | 'black';
  hasMoved?: boolean;
}

type Cell = Piece | null;

function emptyBoard(): Cell[][] {
  const b: Cell[][] = [];
  for (let r = 0; r < 8; r++) {
    const row: Cell[] = [];
    for (let c = 0; c < 8; c++) row.push(null);
    b.push(row);
  }
  return b;
}

function initialBoard(): Cell[][] {
  const board = emptyBoard();
  
  // Black pieces (lowercase)
  board[0][0] = { type: 'r', color: 'black' };
  board[0][1] = { type: 'n', color: 'black' };
  board[0][2] = { type: 'b', color: 'black' };
  board[0][3] = { type: 'q', color: 'black' };
  board[0][4] = { type: 'k', color: 'black' };
  board[0][5] = { type: 'b', color: 'black' };
  board[0][6] = { type: 'n', color: 'black' };
  board[0][7] = { type: 'r', color: 'black' };
  
  for (let i = 0; i < 8; i++) {
    board[1][i] = { type: 'p', color: 'black' };
  }
  
  // White pieces (uppercase)
  board[7][0] = { type: 'R', color: 'white' };
  board[7][1] = { type: 'N', color: 'white' };
  board[7][2] = { type: 'B', color: 'white' };
  board[7][3] = { type: 'Q', color: 'white' };
  board[7][4] = { type: 'K', color: 'white' };
  board[7][5] = { type: 'B', color: 'white' };
  board[7][6] = { type: 'N', color: 'white' };
  board[7][7] = { type: 'R', color: 'white' };
  
  for (let i = 0; i < 8; i++) {
    board[6][i] = { type: 'P', color: 'white' };
  }
  
  return board;
}

@Component({
  standalone: true,
  imports: [CommonModule],
  selector: 'app-game',
  template: `
  <div class="game-container">
    <!-- Header -->
    <div class="header">
      <button class="btn-back" (click)="backToLobby()">← Lobby</button>
      <div class="game-title">
        <h2>Chess Game {{gameId ? '# ' + gameId : ''}}</h2>
      </div>
      <div class="status" [class.your-turn]="isYourTurn()">
        {{gameStatus()}}
      </div>
    </div>

    <!-- Waiting Screen -->
    <div *ngIf="!gameId" class="waiting">
      <div class="spinner"></div>
      <h3>Waiting for Game</h3>
      <p>Accept an invitation from the lobby</p>
    </div>

    <!-- Game Content -->
    <div *ngIf="gameId" class="content">
      <!-- Sidebar -->
      <div class="sidebar">
        <!-- Player Info -->
        <div class="player-card white" [class.active]="currentTurn() === 'white'">
          <div class="player-header">
            <div class="player-icon">♔</div>
            <div class="player-info">
              <div class="player-name">White</div>
              <div class="player-you" *ngIf="playerColor() === 'white'">(You)</div>
            </div>
          </div>
          <div class="timer">{{formatTime(whiteTime())}}</div>
          <div class="progress">
            <div class="progress-bar" [style.width.%]="(whiteTime() / 600000) * 100"></div>
          </div>
        </div>

        <div class="player-card black" [class.active]="currentTurn() === 'black'">
          <div class="player-header">
            <div class="player-icon">♚</div>
            <div class="player-info">
              <div class="player-name">Black</div>
              <div class="player-you" *ngIf="playerColor() === 'black'">(You)</div>
            </div>
          </div>
          <div class="timer">{{formatTime(blackTime())}}</div>
          <div class="progress">
            <div class="progress-bar" [style.width.%]="(blackTime() / 600000) * 100"></div>
          </div>
        </div>

        <!-- Game Info -->
        <div class="info-card">
          <h3>Game Info</h3>
          <div class="info-grid">
            <div class="info-item">
              <span>Turn</span>
              <strong>{{currentTurn() === 'white' ? '♔ White' : '♚ Black'}}</strong>
            </div>
            <div class="info-item" *ngIf="playerColor()">
              <span>You are</span>
              <strong [class.white]="playerColor() === 'white'" [class.black]="playerColor() === 'black'">
                {{playerColor() === 'white' ? '♔ White' : '♚ Black'}}
              </strong>
            </div>
            <div class="info-item">
              <span>Time Left</span>
              <strong [class.low]="timeRemaining() <= 30000">{{formatTime(timeRemaining())}}</strong>
            </div>
            <div class="info-item">
              <span>Moves</span>
              <strong>{{moveHistory().length}}</strong>
            </div>
          </div>
        </div>

        <!-- Move History -->
        <div class="move-history">
          <div class="move-header">
            <h3>Moves</h3>
            <button class="btn-clear" (click)="clearSelection()" *ngIf="selection !== null">Clear</button>
          </div>
          <div class="moves-list">
            <div *ngFor="let move of moveHistory(); let i = index" class="move">
              <span class="move-num">{{i + 1}}.</span>
              <span class="move-text">{{move.san}}</span>
            </div>
            <div *ngIf="moveHistory().length === 0" class="no-moves">
              No moves yet
            </div>
          </div>
        </div>
      </div>

      <!-- Board Area -->
      <div class="board-area">
        <!-- Turn Indicator -->
        <div class="turn-indicator" *ngIf="isYourTurn()">
          <div class="pulse"></div>
          <span>YOUR TURN!</span>
          <span class="turn-time">{{formatTime(timeRemaining())}}</span>
        </div>

        <!-- Chess Board -->
        <div class="board-container">
          <div class="board-wrapper">
            <div class="ranks">
              <div *ngFor="let rank of [8,7,6,5,4,3,2,1]" class="rank">{{rank}}</div>
            </div>
            
            <div class="board-section">
              <div class="board">
                <div *ngFor="let cell of cells(); let i = index"
                     (click)="onCellClick(i)"
                     [class.light]="isLight(i)"
                     [class.dark]="!isLight(i)"
                     [class.selected]="selection===i"
                     [class.valid]="isValidMoveTarget(i)"
                     [class.your]="isYourPiece(i)"
                     [class.last]="isLastMove(i)"
                     class="cell">
                  <span class="piece">{{getPieceSymbol(cell)}}</span>
                  <div *ngIf="showValidMoves().includes(i)" class="dot"></div>
                </div>
              </div>
              <div class="files">
                <div *ngFor="let file of ['a','b','c','d','e','f','g','h']" class="file">{{file}}</div>
              </div>
            </div>

            <div class="ranks">
              <div *ngFor="let rank of [8,7,6,5,4,3,2,1]" class="rank">{{rank}}</div>
            </div>
          </div>

          <div class="controls">
            <button class="btn" (click)="clearSelection()" [disabled]="selection === null">
              Clear Selection
            </button>
            <button class="btn" (click)="toggleOrientation()">
              Flip Board
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
  `,
  styles: [`
    /* Base Styles */
    .game-container {
      min-height: 100vh;
      background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
      color: #e0e0e0;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    }

    /* Header */
    .header {
      background: rgba(255, 255, 255, 0.05);
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
      padding: 1rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      flex-wrap: wrap;
    }

    .btn-back {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      border: none;
      padding: 0.5rem 1rem;
      border-radius: 8px;
      font-weight: 600;
      cursor: pointer;
      transition: transform 0.2s;
    }

    .btn-back:hover {
      transform: translateY(-2px);
    }

    .game-title h2 {
      margin: 0;
      color: white;
      font-size: 1.5rem;
    }

    .status {
      background: rgba(30, 136, 229, 0.2);
      border: 1px solid rgba(30, 136, 229, 0.3);
      border-radius: 8px;
      padding: 0.5rem 1rem;
      font-weight: 600;
      font-size: 0.9rem;
      color: #4fc3f7;
    }

    .status.your-turn {
      background: rgba(76, 175, 80, 0.3);
      border-color: rgba(76, 175, 80, 0.4);
      color: #69f0ae;
      animation: pulse 2s infinite;
    }

    @keyframes pulse {
      0%, 100% { box-shadow: 0 0 10px rgba(76, 175, 80, 0.2); }
      50% { box-shadow: 0 0 20px rgba(76, 175, 80, 0.4); }
    }

    /* Waiting Screen */
    .waiting {
      padding: 3rem 1rem;
      text-align: center;
    }

    .spinner {
      width: 60px;
      height: 60px;
      border: 3px solid rgba(255, 255, 255, 0.1);
      border-top-color: #667eea;
      border-radius: 50%;
      animation: spin 1s linear infinite;
      margin: 0 auto 2rem;
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }

    .waiting h3 {
      color: white;
      font-size: 1.5rem;
      margin: 0 0 0.5rem;
    }

    .waiting p {
      color: rgba(255, 255, 255, 0.7);
      margin: 0;
    }

    /* Content Layout */
    .content {
      display: flex;
      padding: 1rem;
      gap: 1rem;
      max-width: 1400px;
      margin: 0 auto;
    }

    @media (max-width: 1024px) {
      .content {
        flex-direction: column;
      }
    }

    /* Sidebar */
    .sidebar {
      width: 300px;
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    @media (max-width: 1024px) {
      .sidebar {
        width: 100%;
      }
    }

    /* Player Cards */
    .player-card {
      background: rgba(255, 255, 255, 0.05);
      border-radius: 12px;
      padding: 1rem;
      border: 2px solid transparent;
    }

    .player-card.active {
      border-color: #4caf50;
      box-shadow: 0 0 20px rgba(76, 175, 80, 0.2);
    }

    .player-card.white.active {
      background: rgba(76, 175, 80, 0.05);
    }

    .player-card.black.active {
      background: rgba(76, 175, 80, 0.05);
    }

    .player-header {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      margin-bottom: 1rem;
    }

    .player-icon {
      width: 40px;
      height: 40px;
      border-radius: 10px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.5rem;
      font-weight: bold;
    }

    .player-card.white .player-icon {
      background: linear-gradient(135deg, #e3f2fd 0%, #bbdefb 100%);
      color: #1976d2;
    }

    .player-card.black .player-icon {
      background: linear-gradient(135deg, #212121 0%, #424242 100%);
      color: #fff;
    }

    .player-info {
      flex: 1;
    }

    .player-name {
      font-weight: 600;
      color: white;
      font-size: 1.1rem;
    }

    .player-you {
      color: #4caf50;
      font-size: 0.85rem;
      margin-top: 2px;
    }

    .timer {
      font-family: 'Roboto Mono', monospace;
      font-size: 1.5rem;
      font-weight: 700;
      color: white;
      text-align: center;
      margin-bottom: 0.5rem;
    }

    .progress {
      height: 6px;
      background: rgba(255, 255, 255, 0.1);
      border-radius: 3px;
      overflow: hidden;
    }

    .progress-bar {
      height: 100%;
      background: linear-gradient(90deg, #4caf50 0%, #8bc34a 100%);
      transition: width 0.3s;
    }

    /* Info Card */
    .info-card {
      background: rgba(255, 255, 255, 0.05);
      border-radius: 12px;
      padding: 1rem;
    }

    .info-card h3 {
      color: white;
      font-size: 1.1rem;
      margin: 0 0 1rem;
      font-weight: 600;
    }

    .info-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 0.75rem;
    }

    .info-item {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }

    .info-item span {
      font-size: 0.85rem;
      color: rgba(255, 255, 255, 0.6);
    }

    .info-item strong {
      font-size: 1rem;
      color: white;
    }

    .info-item strong.white {
      color: #4fc3f7;
    }

    .info-item strong.black {
      color: #fff;
    }

    .info-item strong.low {
      color: #ff5252;
      animation: blink 1s infinite;
    }

    @keyframes blink {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.5; }
    }

    /* Move History */
    .move-history {
      background: rgba(255, 255, 255, 0.05);
      border-radius: 12px;
      padding: 1rem;
      flex: 1;
      display: flex;
      flex-direction: column;
    }

    .move-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 0.75rem;
    }

    .move-header h3 {
      color: white;
      font-size: 1.1rem;
      margin: 0;
      font-weight: 600;
    }

    .btn-clear {
      background: rgba(255, 255, 255, 0.1);
      color: rgba(255, 255, 255, 0.8);
      border: none;
      padding: 0.25rem 0.5rem;
      border-radius: 6px;
      font-size: 0.85rem;
      cursor: pointer;
    }

    .btn-clear:hover {
      background: rgba(255, 255, 255, 0.2);
    }

    .moves-list {
      flex: 1;
      overflow-y: auto;
      max-height: 300px;
    }

    .moves-list::-webkit-scrollbar {
      width: 6px;
    }

    .moves-list::-webkit-scrollbar-track {
      background: rgba(255, 255, 255, 0.05);
      border-radius: 3px;
    }

    .moves-list::-webkit-scrollbar-thumb {
      background: rgba(255, 255, 255, 0.2);
      border-radius: 3px;
    }

    .move {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.5rem;
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
      font-size: 0.9rem;
    }

    .move:last-child {
      border-bottom: none;
    }

    .move-num {
      color: rgba(255, 255, 255, 0.6);
      min-width: 20px;
    }

    .move-text {
      color: white;
      font-weight: 500;
    }

    .no-moves {
      text-align: center;
      padding: 2rem 1rem;
      color: rgba(255, 255, 255, 0.4);
    }

    /* Board Area */
    .board-area {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    /* Turn Indicator */
    .turn-indicator {
      background: linear-gradient(135deg, #4caf50 0%, #2e7d32 100%);
      color: white;
      padding: 0.75rem 1rem;
      border-radius: 12px;
      display: flex;
      align-items: center;
      gap: 0.75rem;
      font-weight: 700;
      font-size: 0.9rem;
      animation: pulse 2s infinite;
    }

    .pulse {
      width: 10px;
      height: 10px;
      background: white;
      border-radius: 50%;
      animation: dot-pulse 1.5s infinite;
    }

    @keyframes dot-pulse {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.5; transform: scale(1.2); }
    }

    .turn-time {
      margin-left: auto;
      font-family: 'Roboto Mono', monospace;
      font-weight: 700;
    }

    /* Board Container */
    .board-container {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 1rem;
      flex: 1;
      justify-content: center;
    }

    .board-wrapper {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      background: rgba(255, 255, 255, 0.05);
      border-radius: 16px;
      padding: 1.5rem;
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3);
    }

    .ranks {
      display: flex;
      flex-direction: column;
      justify-content: space-around;
      padding: 0 0.5rem;
    }

    .rank {
      height: 60px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 700;
      color: rgba(255, 255, 255, 0.7);
      font-size: 0.9rem;
    }

    .board-section {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }

    .board {
      display: grid;
      grid-template-columns: repeat(8, 60px);
      grid-template-rows: repeat(8, 60px);
      border: 2px solid rgba(255, 255, 255, 0.2);
      border-radius: 6px;
      overflow: hidden;
      box-shadow: 0 5px 20px rgba(0, 0, 0, 0.4);
    }

    .cell {
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: all 0.2s;
      user-select: none;
      position: relative;
    }

    .cell.light {
      background: #f0d9b5;
    }

    .cell.dark {
      background: #b58863;
    }

    .cell:hover:not(.selected) {
      filter: brightness(1.1);
    }

    .cell.selected {
      background: #7fc97f !important;
      animation: selected-pulse 2s infinite;
    }

    @keyframes selected-pulse {
      0%, 100% { box-shadow: inset 0 0 15px rgba(0, 0, 0, 0.2); }
      50% { box-shadow: inset 0 0 25px rgba(0, 0, 0, 0.4); }
    }

    .cell.valid {
      background: rgba(76, 175, 80, 0.3) !important;
    }

    .cell.your:hover {
      transform: scale(1.05);
      cursor: grab;
    }

    .cell.last {
      background: rgba(255, 235, 59, 0.4) !important;
    }

    .piece {
      font-size: 42px;
      text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.3);
      pointer-events: none;
    }

    .dot {
      position: absolute;
      width: 15px;
      height: 15px;
      background: rgba(0, 0, 0, 0.3);
      border-radius: 50%;
      pointer-events: none;
    }

    .files {
      display: flex;
      justify-content: space-around;
      padding: 0 0.5rem;
    }

    .file {
      width: 60px;
      text-align: center;
      font-weight: 700;
      color: rgba(255, 255, 255, 0.7);
      font-size: 0.9rem;
    }

    /* Controls */
    .controls {
      display: flex;
      gap: 0.75rem;
    }

    .btn {
      background: rgba(255, 255, 255, 0.1);
      color: rgba(255, 255, 255, 0.9);
      border: none;
      padding: 0.5rem 1rem;
      border-radius: 8px;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.2s;
    }

    .btn:hover:not(:disabled) {
      background: rgba(255, 255, 255, 0.2);
      transform: translateY(-2px);
    }

    .btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    /* Responsive Design */
    @media (max-width: 768px) {
      .header {
        flex-direction: column;
        text-align: center;
        gap: 0.75rem;
      }

      .game-title h2 {
        font-size: 1.25rem;
      }

      .status {
        font-size: 0.8rem;
        padding: 0.4rem 0.8rem;
      }

      .board {
        grid-template-columns: repeat(8, 40px);
        grid-template-rows: repeat(8, 40px);
      }

      .piece {
        font-size: 28px;
      }

      .rank, .file {
        height: 40px;
        width: 40px;
        font-size: 0.8rem;
      }

      .board-wrapper {
        padding: 1rem;
      }

      .turn-indicator {
        font-size: 0.8rem;
        padding: 0.5rem 0.75rem;
      }

      .player-header {
        flex-direction: column;
        text-align: center;
      }

      .timer {
        font-size: 1.25rem;
      }
    }

    @media (max-width: 480px) {
      .content {
        padding: 0.5rem;
      }

      .board {
        grid-template-columns: repeat(8, 35px);
        grid-template-rows: repeat(8, 35px);
      }

      .piece {
        font-size: 24px;
      }

      .rank, .file {
        height: 35px;
        width: 35px;
        font-size: 0.7rem;
      }

      .info-grid {
        grid-template-columns: 1fr;
      }
    }
  `]
})
export class GameComponent implements OnDestroy {
  cells = signal<Cell[]>(emptyBoard().flat());
  selection: number | null = null;
  gameId: number | null = null;
  gameStatus = signal<string>('Waiting for game...');
  playerColor = signal<'white' | 'black' | null>(null);
  currentTurn = signal<'white' | 'black'>('white');
  moveHistory = signal<{san: string, from: string, to: string}[]>([]);
  lastMoveIndices: number[] = [];
  
  whiteTime = signal<number>(600000);
  blackTime = signal<number>(600000);
  timeRemaining = computed(() => {
    return this.currentTurn() === 'white' ? this.whiteTime() : this.blackTime();
  });
  
  private timerSubscription: Subscription | null = null;
  private lastUpdateTime: number = Date.now();
  private validMoves: number[] = [];
  showValidMoves = signal<number[]>([]);
  
  private lastProcessedMove: string | null = null;
  private isProcessingMove = false;

  constructor(
    private ws: WsService,
    private auth: AuthService,
    private api: ApiService,
    private router: Router
  ) {
    effect(() => {
      const m = this.ws.messages();
      if (!m) return;

      console.log('Game received message:', m);

      const moveId = `${m.type}-${m['gameId'] || ''}-${m['from'] || ''}-${m['to'] || ''}-${m['moveNumber'] || Date.now()}`;
      
      if (this.isProcessingMove || this.lastProcessedMove === moveId) {
        console.log('Skipping duplicate or already processing move:', moveId);
        return;
      }

      this.isProcessingMove = true;
      this.lastProcessedMove = moveId;

      try {
        if (m.type === 'gameStart') {
          this.handleGameStart(m);
        } else if (m.type === 'move') {
          this.handleMove(m);
        } else if (m.type === 'resume') {
          console.log('Handling resume payload:', m);
          const moves = m['moves'] || [];
          for (const mv of moves) {
            const moveMsg: any = { type: 'move', gameId: m['gameId'], from: mv['from'], to: mv['to'], moveNumber: mv['moveNumber'], piece: mv['piece'] };
            if ((this.moveHistory().length) < (mv['moveNumber'] || 0)) {
              this.handleMove(moveMsg);
            }
          }
        } else if (m.type === 'resumeError') {
          console.warn('Resume error from server:', m);
          try { localStorage.removeItem('current_game'); } catch (e) {}
          this.gameStatus.set('Could not resume game (server reported missing game). Returning to lobby.');
          setTimeout(() => { this.router.navigate(['/lobby']); }, 1000);
        } else if (m.type === 'gameEnd') {
          this.handleGameEnd(m);
        } else if (m.type === 'moveResult') {
          console.log('Move result:', m);
          if (m['accepted'] === false) {
            const reason = m['reason'] || 'unknown';
            this.gameStatus.set(`Move rejected: ${reason}`);
          }
        }
      } catch (error) {
        console.error('Error processing message:', error);
      } finally {
        setTimeout(() => {
          this.isProcessingMove = false;
        }, 100);
      }
    }, { allowSignalWrites: true });
  }

  ngOnInit() {
    const cg = localStorage.getItem('current_game');
    if (cg) {
      this.gameId = Number(cg);
      this.loadGame(this.gameId);
    }
  }

  ngOnDestroy() {
    this.stopTimer();
  }

  handleGameStart(m: any) {
    console.log('Handling game start:', m);
    this.gameId = m.gameId;
    localStorage.setItem('current_game', String(this.gameId));
    
    const username = localStorage.getItem('chess_username');
    if (username) {
      if (m.white === username || m.whitePlayerId === username) {
        this.playerColor.set('white');
      } else if (m.black === username || m.blackPlayerId === username) {
        this.playerColor.set('black');
      } else {
        console.warn('Could not determine player color from username');
      }
    } else {
      const token = this.auth.getToken();
      if (token && token.includes('.')) {
        try {
          const payload = JSON.parse(atob(token.split('.')[1]));
          const userId = payload.sub || payload.userId || payload.id || payload.username;
          if (m.whitePlayerId === userId || m.white === userId) {
            this.playerColor.set('white');
          } else if (m.blackPlayerId === userId || m.black === userId) {
            this.playerColor.set('black');
          } else {
            console.warn('Could not determine player color from token payload');
          }
        } catch (e) {
          console.warn('Failed to parse token payload');
        }
      }
    }
    
    this.cells.set(initialBoard().flat());
    this.currentTurn.set('white');
    this.moveHistory.set([]);
    this.gameStatus.set('Game started! White to move.');
    
    this.whiteTime.set(600000);
    this.blackTime.set(600000);
    
    this.clearSelection();
    
    if (this.isYourTurn()) {
      this.startTimer();
    }
    
    console.log('Game initialized. Playing as:', this.playerColor());
  }

  handleMove(m: any) {
    console.log('Handling move:', m);
    
    this.stopTimer();
    
    const to = this.squareIndex(m.to);
    const from = this.squareIndex(m.from);
    const arr = [...this.cells()];
    
    const piece = arr[from];
    if (piece) {
      arr[to] = { ...piece, hasMoved: true };
      arr[from] = null;
    }
    
    this.cells.set(arr);
    
    this.lastMoveIndices = [from, to];
    
    const history = [...this.moveHistory()];
    history.push({
      san: `${m.from} → ${m.to}`,
      from: m.from,
      to: m.to
    });
    this.moveHistory.set(history);
    
    this.currentTurn.set(this.currentTurn() === 'white' ? 'black' : 'white');
    this.gameStatus.set(`${m.from} → ${m.to}. ${this.currentTurn() === 'white' ? 'White' : 'Black'}'s turn.`);
    
    this.clearSelection();
    
    if (this.isYourTurn()) {
      this.startTimer();
    }
  }

  handleGameEnd(m: any) {
    this.gameStatus.set(`Game ended: ${m.result || 'Draw'}`);
    this.stopTimer();
    this.clearSelection();
    
    setTimeout(() => {
      localStorage.removeItem('current_game');
      if (this.gameId) {
        const prefix = this.timerKeyPrefix(this.gameId);
        localStorage.removeItem(prefix + '_whiteTime');
        localStorage.removeItem(prefix + '_blackTime');
        localStorage.removeItem(prefix + '_currentTurn');
        localStorage.removeItem(prefix + '_lastUpdate');
      }
    }, 3000);
  }

  loadGame(id: number) {
    this.api.getGame(id).subscribe({
      next: (gameMeta) => {
        const username = localStorage.getItem('chess_username');
        if (username) {
          if (gameMeta.white === username) this.playerColor.set('white');
          else if (gameMeta.black === username) this.playerColor.set('black');
        } else {
          const token = this.auth.getToken();
          if (token && token.includes('.')) {
            try {
              const payload = JSON.parse(atob(token.split('.')[1]));
              const uid = payload.username || payload.sub || payload.id || payload.userId;
              if (uid) {
                if (gameMeta.white === uid) this.playerColor.set('white');
                else if (gameMeta.black === uid) this.playerColor.set('black');
              }
            } catch (e) {}
          }
        }

        this.api.getGameMoves(id).subscribe({
          next: (list) => {
            const board = initialBoard();
            const arr = board.flat();
            const history: {san: string, from: string, to: string}[] = [];

            for (const mv of list) {
              const to = this.squareIndex(mv.to);
              const from = this.squareIndex(mv.from);
              const piece = arr[from];
              if (piece) {
                arr[to] = { ...piece, hasMoved: true };
                arr[from] = null;
              }
              history.push({ san: `${mv.from} → ${mv.to}`, from: mv.from, to: mv.to });
            }

            this.cells.set(arr);
            this.moveHistory.set(history);
            const turn = list.length % 2 === 0 ? 'white' : 'black';
            this.currentTurn.set(turn);
            this.gameStatus.set('Game loaded. ' + (turn === 'white' ? 'White' : 'Black') + "'s turn.");

            this.clearSelection();
            this.restoreTimerState(id);
            try {
              const last = this.moveHistory().length;
              console.log('Requesting resume from server for game', id, 'lastMoveNumber=', last);
              this.ws.send({ type: 'resumeRequest', gameId: id, lastMoveNumber: last });
            } catch (e) { console.warn('Failed to send resumeRequest', e); }

            if (this.isYourTurn()) {
              this.startTimer();
            }
          },
          error: (err) => {
            console.error('Failed to load game moves:', err);
            this.gameStatus.set('Error loading game moves');
          }
        });
      },
      error: (err) => {
        console.error('Failed to load game metadata:', err);
        this.gameStatus.set('Error loading game');
      }
    });
  }

  startTimer() {
    this.stopTimer();
    this.lastUpdateTime = Date.now();

    this.persistTimerState();

    this.timerSubscription = interval(100).subscribe(() => {
      const now = Date.now();
      const elapsed = now - this.lastUpdateTime;
      this.lastUpdateTime = now;

      if (this.currentTurn() === 'white') {
        const newTime = Math.max(0, this.whiteTime() - elapsed);
        this.whiteTime.set(newTime);
        if (newTime <= 0) {
          this.handleTimeOut();
        }
      } else {
        const newTime = Math.max(0, this.blackTime() - elapsed);
        this.blackTime.set(newTime);
        if (newTime <= 0) {
          this.handleTimeOut();
        }
      }

      this.persistTimerState();
    });
  }

  stopTimer() {
    if (this.timerSubscription) {
      this.timerSubscription.unsubscribe();
      this.timerSubscription = null;
    }
    this.persistTimerState();
  }

  handleTimeOut() {
    this.stopTimer();
    const loser = this.currentTurn();
    const winner = loser === 'white' ? 'black' : 'white';
    
    this.gameStatus.set(`${winner === 'white' ? 'White' : 'Black'} wins by time!`);
    
    this.clearSelection();
    
    if (this.gameId) {
      this.ws.send({
        type: 'timeout',
        gameId: this.gameId,
        winner: winner
      });
    }
  }

  formatTime(ms: number): string {
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  }

  isLight(i: number): boolean {
    const row = Math.floor(i / 8);
    const col = i % 8;
    return (row + col) % 2 === 0;
  }

  squareIndex(s: string): number {
    if (!s || s.length < 2) return 0;
    const file = s[0].charCodeAt(0) - 97;
    const rank = 8 - parseInt(s[1]);
    return rank * 8 + file;
  }

  indexToSquare(i: number): string {
    const file = String.fromCharCode(97 + (i % 8));
    const rank = 8 - Math.floor(i / 8);
    return file + rank;
  }

  isYourPiece(i: number): boolean {
    const piece = this.cells()[i];
    if (!piece) return false;
    return piece.color === this.playerColor();
  }

  isYourTurn(): boolean {
    return this.currentTurn() === this.playerColor();
  }

  isValidMoveTarget(i: number): boolean {
    return this.validMoves.includes(i);
  }

  isLastMove(i: number): boolean {
    return this.lastMoveIndices.includes(i);
  }

  getPieceSymbol(piece: Cell): string {
    if (!piece) return '';
    const symbols: Record<string, string> = {
      'K': '♔', 'Q': '♕', 'R': '♖', 'B': '♗', 'N': '♘', 'P': '♙',
      'k': '♚', 'q': '♛', 'r': '♜', 'b': '♝', 'n': '♞', 'p': '♟'
    };
    return symbols[piece.type] || '';
  }

  calculateValidMoves(fromIndex: number): number[] {
    const piece = this.cells()[fromIndex];
    if (!piece) return [];
    
    const moves: number[] = [];
    const fromRow = Math.floor(fromIndex / 8);
    const fromCol = fromIndex % 8;
    
    if (piece.type.toLowerCase() === 'p') {
      const direction = piece.color === 'white' ? -1 : 1;
      const startRow = piece.color === 'white' ? 6 : 1;
      
      const forwardOne = (fromRow + direction) * 8 + fromCol;
      if (forwardOne >= 0 && forwardOne < 64 && this.cells()[forwardOne] === null) {
        moves.push(forwardOne);
        
        if (fromRow === startRow) {
          const forwardTwo = (fromRow + 2 * direction) * 8 + fromCol;
          if (forwardTwo >= 0 && forwardTwo < 64 && this.cells()[forwardTwo] === null) {
            moves.push(forwardTwo);
          }
        }
      }
      
      if (fromCol > 0) {
        const captureLeft = (fromRow + direction) * 8 + (fromCol - 1);
        if (captureLeft >= 0 && captureLeft < 64 && this.cells()[captureLeft] && 
            this.cells()[captureLeft]!.color !== piece.color) {
          moves.push(captureLeft);
        }
      }
      
      if (fromCol < 7) {
        const captureRight = (fromRow + direction) * 8 + (fromCol + 1);
        if (captureRight >= 0 && captureRight < 64 && this.cells()[captureRight] && 
            this.cells()[captureRight]!.color !== piece.color) {
          moves.push(captureRight);
        }
      }
    } else if (piece.type.toLowerCase() === 'n') {
      const knightMoves = [
        [-2, -1], [-2, 1], [-1, -2], [-1, 2],
        [1, -2], [1, 2], [2, -1], [2, 1]
      ];
      
      for (const [dr, dc] of knightMoves) {
        const newRow = fromRow + dr;
        const newCol = fromCol + dc;
        if (newRow >= 0 && newRow < 8 && newCol >= 0 && newCol < 8) {
          const targetIndex = newRow * 8 + newCol;
          const targetPiece = this.cells()[targetIndex];
          if (!targetPiece || targetPiece.color !== piece.color) {
            moves.push(targetIndex);
          }
        }
      }
    } else if (piece.type.toLowerCase() === 'k') {
      const kingMoves = [
        [-1, -1], [-1, 0], [-1, 1],
        [0, -1], [0, 1],
        [1, -1], [1, 0], [1, 1]
      ];
      
      for (const [dr, dc] of kingMoves) {
        const newRow = fromRow + dr;
        const newCol = fromCol + dc;
        if (newRow >= 0 && newRow < 8 && newCol >= 0 && newCol < 8) {
          const targetIndex = newRow * 8 + newCol;
          const targetPiece = this.cells()[targetIndex];
          if (!targetPiece || targetPiece.color !== piece.color) {
            moves.push(targetIndex);
          }
        }
      }
    }
    
    return moves;
  }

  onCellClick(i: number) {
    if (!this.gameId) {
      this.gameStatus.set('No active game. Wait for game start.');
      return;
    }

    if (!this.isYourTurn()) {
      this.gameStatus.set("It's not your turn!");
      return;
    }

    if (this.selection === null) {
      const piece = this.cells()[i];
      if (!piece) {
        this.gameStatus.set('No piece at this square');
        return;
      }
      if (!this.isYourPiece(i)) {
        this.gameStatus.set('That\'s not your piece!');
        return;
      }
      
      this.selection = i;
      this.validMoves = this.calculateValidMoves(i);
      this.showValidMoves.set(this.validMoves);
      this.gameStatus.set('Piece selected. Choose destination.');
      return;
    }

    const from = this.selection;
    const to = i;
    
    if (!this.validMoves.includes(to)) {
      this.gameStatus.set('Invalid move!');
      this.clearSelection();
      return;
    }

    if (from === to) {
      this.gameStatus.set('Move cancelled');
      this.clearSelection();
      return;
    }

    const fromSquare = this.indexToSquare(from);
    const toSquare = this.indexToSquare(to);
    const piece = this.cells()[from];

    console.log('Making move:', fromSquare, '→', toSquare);

    if (piece) {
      this.clearSelection();
      
      this.ws.send({
        type: 'move',
        gameId: this.gameId,
        from: fromSquare,
        to: toSquare,
        piece: piece.type
      });
      
      this.gameStatus.set(`Moving ${piece.type}...`);
    }
  }

  clearSelection() {
    this.selection = null;
    this.validMoves = [];
    this.showValidMoves.set([]);
  }

  toggleOrientation() {
    this.gameStatus.set('Board flipped');
  }

  backToLobby() {
    this.stopTimer();
    this.clearSelection();
    this.gameId = null;
    this.playerColor.set(null);
    this.router.navigate(['/lobby']);
  }

  private timerKeyPrefix(gameId: number | null) {
    return gameId ? `chess_game_${gameId}` : `chess_game_unknown`;
  }

  private persistTimerState() {
    try {
      if (!this.gameId) return;
      const prefix = this.timerKeyPrefix(this.gameId);
      localStorage.setItem(prefix + '_whiteTime', String(this.whiteTime()));
      localStorage.setItem(prefix + '_blackTime', String(this.blackTime()));
      localStorage.setItem(prefix + '_currentTurn', String(this.currentTurn()));
      localStorage.setItem(prefix + '_lastUpdate', String(this.lastUpdateTime));
    } catch (e) { console.warn('Failed to persist timer state', e); }
  }

  private restoreTimerState(gameId: number) {
    try {
      const prefix = this.timerKeyPrefix(gameId);
      const wt = localStorage.getItem(prefix + '_whiteTime');
      const bt = localStorage.getItem(prefix + '_blackTime');
      const ct = localStorage.getItem(prefix + '_currentTurn');
      const lu = localStorage.getItem(prefix + '_lastUpdate');
      if (wt && bt && ct && lu) {
        const white = Number(wt);
        const black = Number(bt);
        const savedTurn = ct as 'white' | 'black';
        const last = Number(lu);
        const now = Date.now();
        const elapsed = Math.max(0, now - last);
        if (savedTurn === 'white') {
          const newWhite = Math.max(0, white - elapsed);
          this.whiteTime.set(newWhite);
          this.blackTime.set(black);
        } else {
          const newBlack = Math.max(0, black - elapsed);
          this.blackTime.set(newBlack);
          this.whiteTime.set(white);
        }
        this.currentTurn.set(savedTurn);
        this.lastUpdateTime = now;
      }
    } catch (e) { console.warn('Failed to restore timer state', e); }
  }
}