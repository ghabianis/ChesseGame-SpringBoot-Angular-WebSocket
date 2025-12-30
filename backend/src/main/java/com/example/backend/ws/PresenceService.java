package com.example.backend.ws;

import org.springframework.stereotype.Service;
import org.springframework.web.socket.WebSocketSession;

import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

@Service
public class PresenceService {

    private final Map<String, WebSocketSession> sessions = new ConcurrentHashMap<>();
    private final Map<String, String> tokenToUser = new ConcurrentHashMap<>();
    private final Map<String, String> sessionIdToToken = new ConcurrentHashMap<>();

    public void add(String token, String username, WebSocketSession session) {
        tokenToUser.put(token, username);
        sessions.put(token, session);
        sessionIdToToken.put(session.getId(), token);
    }

    public void removeBySession(WebSocketSession session) {
        sessions.entrySet().removeIf(e -> e.getValue().getId().equals(session.getId()));
        tokenToUser.entrySet().removeIf(e -> {
            WebSocketSession s = sessions.get(e.getKey());
            return s == null || s.getId().equals(session.getId());
        });
        sessionIdToToken.remove(session.getId());
    }

    public Set<String> onlineUsernames() {
        return tokenToUser.values().stream().collect(Collectors.toSet());
    }

    public WebSocketSession getSessionByToken(String token) { return sessions.get(token); }

    // Return the set of currently-known tokens (used for broadcasting messages)
    public Set<String> onlineTokens() {
        return sessions.keySet();
    }

    public java.util.Optional<String> tokenForUsername(String username) {
        return tokenToUser.entrySet().stream()
                .filter(e -> e.getValue().equals(username))
                .map(java.util.Map.Entry::getKey).findFirst();
    }

    public java.util.Optional<String> usernameForSession(org.springframework.web.socket.WebSocketSession session) {
        String token = sessionIdToToken.get(session.getId());
        if (token == null) return java.util.Optional.empty();
        return java.util.Optional.ofNullable(tokenToUser.get(token));
    }
}
