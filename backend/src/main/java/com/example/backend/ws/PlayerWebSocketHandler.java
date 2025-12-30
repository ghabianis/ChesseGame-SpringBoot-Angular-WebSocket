package com.example.backend.ws;

import com.example.backend.model.User;
import com.example.backend.repository.UserRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;

import java.util.Map;
import java.util.List;
import java.util.Optional;
import com.example.backend.model.Game;
import com.example.backend.security.JwtTokenUtil;
import com.example.backend.repository.GameRepository;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class PlayerWebSocketHandler extends TextWebSocketHandler {

    private final UserRepository users;
    private final ObjectMapper mapper = new ObjectMapper();

    private final PresenceService presenceService;
    private final GameRepository games;
    private final com.example.backend.repository.MoveRepository moves;
    private final JwtTokenUtil jwtUtil;

    public PlayerWebSocketHandler(UserRepository users, PresenceService presenceService, GameRepository games, com.example.backend.repository.MoveRepository moves, JwtTokenUtil jwtUtil) {
        this.users = users;
        this.presenceService = presenceService;
        this.games = games;
        this.moves = moves;
        this.jwtUtil = jwtUtil;
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession session) throws Exception {
        // wait for client to send initial auth message with token
    }

    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) throws Exception {
        Map<String, Object> payload = mapper.readValue(message.getPayload(), Map.class);
        String type = (String) payload.get("type");
        if ("init".equals(type)) {
            String token = (String) payload.get("token");
            System.out.println("WS handler: received init token='" + token + "' for session=" + session.getId());
            Number resumeG = (Number) payload.get("resumeGameId");
            Number lastNum = (Number) payload.get("lastMoveNumber");
            // try to find user by stored token first
            Optional<com.example.backend.model.User> userOpt = users.findByToken(token);
            if (userOpt.isEmpty() && token != null && token.contains(".")) {
                // token looks like a JWT, try to extract username
                try {
                    String extracted = jwtUtil.extractUsername(token);
                    System.out.println("WS init: decoded JWT username=" + extracted);
                    userOpt = users.findByUsername(extracted);
                } catch (Exception e) {
                    System.out.println("WS init: failed to decode JWT: " + e.getMessage());
                }
            }

            userOpt.ifPresent(u -> {
                System.out.println("WS init received: token=" + token + " sessionId=" + session.getId());
                System.out.println(" -> resolved username=" + u.getUsername());
                presenceService.add(token, u.getUsername(), session);
                System.out.println(" -> presence after add: " + presenceService.onlineUsernames());
                broadcast(Map.of("type", "presence", "username", u.getUsername(), "online", true));
                System.out.println(" -> broadcasted presence for " + u.getUsername());

                if (resumeG != null) {
                    Long gid = resumeG.longValue();
                    System.out.println("WS init: resume requested for gameId=" + gid + " lastMoveNumber=" + (lastNum != null ? lastNum.intValue() : 0));
                    var gopt = games.findById(gid);
                    if (gopt.isPresent()) {
                        Game g = gopt.get();
                        List<com.example.backend.model.Move> all = moves.findByGameOrderByMoveNumber(g);
                        int last = lastNum != null ? lastNum.intValue() : 0;
                        List<Map<String, Object>> pending = all.stream()
                            .filter(mv -> mv.getMoveNumber() != null && mv.getMoveNumber() > last)
                            .map(mv -> {
                                Map<String, Object> mm = new java.util.HashMap<>();
                                mm.put("moveNumber", mv.getMoveNumber());
                                mm.put("from", mv.getFromSquare());
                                mm.put("to", mv.getToSquare());
                                mm.put("piece", mv.getPiece());
                                return mm;
                            })
                            .toList();
                        System.out.println("WS init: sending resume payload size=" + pending.size() + " to session=" + session.getId());
                        try {
                            session.sendMessage(new TextMessage(mapper.writeValueAsString(Map.of("type", "resume", "gameId", gid, "moves", pending))));
                        } catch (Exception ignored) {}
                    } else {
                        System.out.println("WS init: resume requested but game not found: " + gid);
                        try {
                            session.sendMessage(new TextMessage(mapper.writeValueAsString(Map.of("type", "resumeError", "reason", "game_not_found", "gameId", gid))));
                        } catch (Exception ignored) {}
                    }
                }
            });
        } else if ("invite".equals(type)) {
            String target = (String) payload.get("target");
            // Resolve the target's active token via PresenceService (may be a JWT token key)
            presenceService.tokenForUsername(target).flatMap(t -> java.util.Optional.ofNullable(presenceService.getSessionByToken(t))).ifPresent(tsession -> {
                System.out.println("Invite from " + payload.get("from") + " to " + target + " session=" + (tsession!=null));
                if (tsession != null && tsession.isOpen()) {
                    try {
                        tsession.sendMessage(new TextMessage(mapper.writeValueAsString(payload)));
                    } catch (Exception ex) {
                        System.out.println("Failed to send invite to " + target + " : " + ex.getMessage());
                    }
                } else {
                    System.out.println("Target " + target + " not online to receive invite.");
                }
            });
        }
        else if ("resumeRequest".equals(type)) {
            Number gidNum = (Number) payload.get("gameId");
            Number lastNumReq = (Number) payload.get("lastMoveNumber");
            if (gidNum != null) {
                Long gid = gidNum.longValue();
                System.out.println("WS resumeRequest for gameId=" + gid + " lastMoveNumber=" + (lastNumReq != null ? lastNumReq.intValue() : 0));
                var gopt = games.findById(gid);
                if (gopt.isPresent()) {
                    Game g = gopt.get();
                    List<com.example.backend.model.Move> all = moves.findByGameOrderByMoveNumber(g);
                    int last = lastNumReq != null ? lastNumReq.intValue() : 0;
                    List<Map<String, Object>> pending = all.stream()
                            .filter(mv -> mv.getMoveNumber() != null && mv.getMoveNumber() > last)
                            .map(mv -> {
                                Map<String, Object> mm = new java.util.HashMap<>();
                                mm.put("moveNumber", mv.getMoveNumber());
                                mm.put("from", mv.getFromSquare());
                                mm.put("to", mv.getToSquare());
                                mm.put("piece", mv.getPiece());
                                return mm;
                            })
                            .toList();
                    System.out.println("WS resumeRequest: sending " + pending.size() + " moves to session=" + session.getId());
                    try {
                        session.sendMessage(new TextMessage(mapper.writeValueAsString(Map.of("type", "resume", "gameId", gid, "moves", pending))));
                    } catch (Exception ignored) {}
                } else {
                    System.out.println("WS resumeRequest: game not found " + gid);
                }
            }
        }
        else if ("inviteResponse".equals(type)) {
            String response = (String) payload.get("response");
            String fromUser = (String) payload.get("from");
            String toUser = (String) payload.get("to");
            if ("accept".equals(response)) {
                Game g = new Game();
                g.setPlayerWhite(fromUser);
                g.setPlayerBlack(toUser);
                g.setStatus("ongoing");
                g = games.save(g);

                System.out.println("Game created id=" + g.getId() + " white=" + fromUser + " black=" + toUser);

                var m = Map.of("type", "gameStart", "gameId", g.getId(), "white", fromUser, "black", toUser);

                presenceService.tokenForUsername(fromUser).flatMap(t -> java.util.Optional.ofNullable(presenceService.getSessionByToken(t))).ifPresent(s -> {
                    try { s.sendMessage(new TextMessage(mapper.writeValueAsString(m))); } catch (Exception ignored) {}
                });
                presenceService.tokenForUsername(toUser).flatMap(t -> java.util.Optional.ofNullable(presenceService.getSessionByToken(t))).ifPresent(s -> {
                    try { s.sendMessage(new TextMessage(mapper.writeValueAsString(m))); } catch (Exception ignored) {}
                });
            } else {
                users.findByUsername(fromUser).ifPresent(u -> {
                    presenceService.tokenForUsername(fromUser).flatMap(t -> java.util.Optional.ofNullable(presenceService.getSessionByToken(t))).ifPresent(s -> {
                        try { s.sendMessage(new TextMessage(mapper.writeValueAsString(Map.of("type", "inviteDeclined", "from", toUser)))); } catch (Exception ignored) {}
                    });
                });
            }
        }
        else if ("move".equals(type)) {
            Number gid = (Number) payload.get("gameId");
            if (gid == null) return;
            Long gameId = gid.longValue();
            var gopt = games.findById(gameId);
            if (gopt.isEmpty()) return;
            Game g = gopt.get();

            Optional<String> senderOpt = presenceService.usernameForSession(session);
            if (senderOpt.isEmpty()) {
                System.out.println("Move rejected: sender not authenticated for session=" + session.getId());
                try {
                    session.sendMessage(new TextMessage(mapper.writeValueAsString(Map.of("type", "moveResult", "accepted", false, "reason", "not authenticated"))));
                } catch (Exception ignored) {}
                return;
            }
            String sender = senderOpt.get();

            String fromSquare = (String) payload.get("from");
            String toSquare = (String) payload.get("to");
            String piece = (String) payload.get("piece");

            int existing = moves.countByGameId(gameId);

            MoveValidator.ValidationResult vr = MoveValidator.validateMove(sender, g, existing, fromSquare, toSquare);
            if (!vr.accepted) {
                System.out.println("Move rejected for gameId=" + gameId + " by user=" + sender + " reason=" + vr.reason + " from=" + fromSquare + " to=" + toSquare);
                try {
                    session.sendMessage(new TextMessage(mapper.writeValueAsString(Map.of("type", "moveResult", "accepted", false, "reason", vr.reason))));
                } catch (Exception ignored) {}
                return;
            }

            int expectedMoveNumber = existing + 1;
            Optional<com.example.backend.model.Move> existingMvOpt = moves.findByGameIdAndMoveNumber(gameId, expectedMoveNumber);
            if (existingMvOpt.isPresent()) {
                com.example.backend.model.Move emv = existingMvOpt.get();
                if (fromSquare.equals(emv.getFromSquare()) && toSquare.equals(emv.getToSquare()) && ((piece == null && emv.getPiece() == null) || (piece != null && piece.equals(emv.getPiece())))) {
                    try {
                        session.sendMessage(new TextMessage(mapper.writeValueAsString(Map.of("type", "moveResult", "accepted", true, "moveNumber", emv.getMoveNumber()))));
                    } catch (Exception ignored) {}
                    return;
                }
                try {
                    session.sendMessage(new TextMessage(mapper.writeValueAsString(Map.of("type", "moveResult", "accepted", false, "reason", "move number already taken"))));
                } catch (Exception ignored) {}
                return;
            }

            com.example.backend.model.Move mv = new com.example.backend.model.Move();
            mv.setGame(g);
            mv.setMoveNumber(expectedMoveNumber);
            mv.setFromSquare(fromSquare);
            mv.setToSquare(toSquare);
            mv.setPiece(piece);
            mv = moves.save(mv);

            var msg = Map.of("type", "move", "gameId", gameId, "moveNumber", mv.getMoveNumber(), "from", fromSquare, "to", toSquare, "piece", piece);
            presenceService.tokenForUsername(g.getPlayerWhite()).flatMap(t -> java.util.Optional.ofNullable(presenceService.getSessionByToken(t))).ifPresent(s -> {
                try { s.sendMessage(new TextMessage(mapper.writeValueAsString(msg))); } catch (Exception ignored) {}
            });
            presenceService.tokenForUsername(g.getPlayerBlack()).flatMap(t -> java.util.Optional.ofNullable(presenceService.getSessionByToken(t))).ifPresent(s -> {
                try { s.sendMessage(new TextMessage(mapper.writeValueAsString(msg))); } catch (Exception ignored) {}
            });

            // Fallback: broadcast to all active sessions to ensure delivery if direct mapping failed
            System.out.println("Move saved; broadcasting move to all active sessions for gameId=" + gameId + " moveNumber=" + mv.getMoveNumber());
            broadcast(msg);

            try {
                session.sendMessage(new TextMessage(mapper.writeValueAsString(Map.of("type", "moveResult", "accepted", true, "moveNumber", mv.getMoveNumber()))));
            } catch (Exception ignored) {}
        }
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, org.springframework.web.socket.CloseStatus status) throws Exception {
        // determine username for this session before removal so we can notify others
        java.util.Optional<String> uname = presenceService.usernameForSession(session);
        presenceService.removeBySession(session);
        uname.ifPresent(u -> broadcast(Map.of("type", "presence", "username", u, "online", false)));
    }

    private void broadcast(Object obj) {
        String text;
        try { text = mapper.writeValueAsString(obj); } catch (Exception e) { return; }
        // iterate over active tokens (keys in the sessions map) so we can obtain the session objects
        for (String token : presenceService.onlineTokens().stream().toList()) {
            var s = presenceService.getSessionByToken(token);
            if (s != null && s.isOpen()) {
                try { s.sendMessage(new TextMessage(text)); } catch (Exception ignored) {}
            }
        }
    }
}
