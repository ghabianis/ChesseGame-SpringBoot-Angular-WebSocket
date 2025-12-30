package com.example.backend.web;

import com.example.backend.model.Game;
import com.example.backend.model.Move;
import com.example.backend.repository.GameRepository;
import com.example.backend.repository.MoveRepository;
import com.example.backend.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.CrossOrigin;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@CrossOrigin(origins = "http://localhost", allowCredentials = "true")
public class GameController {

    private final GameRepository games;
    private final MoveRepository moves;
    private final UserRepository users;

    public GameController(GameRepository games, MoveRepository moves, UserRepository users) {
        this.games = games;
        this.moves = moves;
        this.users = users;
    }

    @GetMapping("/api/games/{id}/moves")
    public ResponseEntity<?> moves(@PathVariable Long id, @RequestHeader(name = "Authorization", required = false) String auth) {
        var gopt = games.findById(id);
        if (gopt.isEmpty()) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "game not found"));
        Game g = gopt.get();

        if (auth != null && auth.startsWith("Bearer ")) {
            String token = auth.substring(7);
            var uopt = users.findByToken(token);
            if (uopt.isPresent()) {
                String username = uopt.get().getUsername();
                if (!username.equals(g.getPlayerWhite()) && !username.equals(g.getPlayerBlack())) {
                    return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "forbidden"));
                }
            }
        }

        List<Move> list = moves.findByGameOrderByMoveNumber(g);
        var out = list.stream().map(m -> Map.<String,Object>of(
                "moveNumber", m.getMoveNumber(),
                "from", m.getFromSquare(),
                "to", m.getToSquare(),
                "piece", m.getPiece()
        )).collect(Collectors.toList());

        return ResponseEntity.ok(out);
    }

    @GetMapping("/api/games/{id}")
    public ResponseEntity<?> getGame(@PathVariable Long id, @RequestHeader(name = "Authorization", required = false) String auth) {
        var gopt = games.findById(id);
        if (gopt.isEmpty()) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "game not found"));
        Game g = gopt.get();

        // basic access check: if auth provided, ensure requester is participant
        if (auth != null && auth.startsWith("Bearer ")) {
            String token = auth.substring(7);
            var uopt = users.findByToken(token);
            if (uopt.isPresent()) {
                String username = uopt.get().getUsername();
                if (!username.equals(g.getPlayerWhite()) && !username.equals(g.getPlayerBlack())) {
                    return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "forbidden"));
                }
            }
        }

        var out = Map.<String,Object>of(
                "id", g.getId(),
                "white", g.getPlayerWhite(),
                "black", g.getPlayerBlack(),
                "status", g.getStatus()
        );

        return ResponseEntity.ok(out);
    }
}
