package com.example.backend.web;

import com.example.backend.model.User;
import com.example.backend.repository.UserRepository;
import com.example.backend.security.JwtTokenUtil;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@RestController
@RequestMapping("/api/auth")
@CrossOrigin(origins = "http://localhost", allowCredentials = "true")
public class AuthController {

    private final UserRepository users;
    private final JwtTokenUtil jwtTokenUtil;

    public AuthController(UserRepository users, JwtTokenUtil jwtTokenUtil) {
        this.users = users;
        this.jwtTokenUtil = jwtTokenUtil;
    }

    @PostMapping("/register")
    public ResponseEntity<?> register(@RequestBody Map<String, String> body) {
        String username = body.get("username");
        String password = body.get("password");
        
        if (username == null || password == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "missing fields"));
        }
        
        if (users.findByUsername(username).isPresent()) {
            return ResponseEntity.status(409).body(Map.of("error", "username exists"));
        }
        
        User u = new User();
        u.setUsername(username);
        u.setPassword(password);
        
        String jwtToken = jwtTokenUtil.generateToken(username);
        u.setJwtToken(jwtToken);
        u.setTokenExpiry(LocalDateTime.now().plusHours(24));
        
        String legacyToken = UUID.randomUUID().toString();
        u.setToken(legacyToken);
        
        users.save(u);
        
        Map<String, Object> response = new HashMap<>();
        response.put("token", jwtToken);
        response.put("username", u.getUsername());
        
        return ResponseEntity.ok(response);
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody Map<String, String> body) {
        String username = body.get("username");
        String password = body.get("password");
        
        Optional<User> ou = users.findByUsername(username);
        if (ou.isEmpty() || !ou.get().getPassword().equals(password)) {
            return ResponseEntity.status(401).body(Map.of("error", "invalid credentials"));
        }
        
        User u = ou.get();
        
        String jwtToken = jwtTokenUtil.generateToken(username);
        u.setJwtToken(jwtToken);
        u.setTokenExpiry(LocalDateTime.now().plusHours(24));
        
        if (u.getToken() == null) {
            u.setToken(UUID.randomUUID().toString());
        }
        
        users.save(u);
        
        Map<String, Object> response = new HashMap<>();
        response.put("token", jwtToken);
        response.put("username", u.getUsername());
        
        return ResponseEntity.ok(response);
    }

    @GetMapping("/me")
    public ResponseEntity<?> me(@RequestHeader(value = "Authorization", required = false) String auth) {
        if (auth == null || !auth.startsWith("Bearer ")) {
            return ResponseEntity.status(401).build();
        }
        
        String token = auth.substring(7);
        
        try {
            String username = jwtTokenUtil.extractUsername(token);
            
            if (!jwtTokenUtil.validateToken(token, username)) {
                return ResponseEntity.status(401).build();
            }
            
            Optional<User> ou = users.findByUsername(username);
            if (ou.isEmpty()) {
                return ResponseEntity.status(401).build();
            }
            
            User u = ou.get();
            
            Map<String, Object> response = new HashMap<>();
            response.put("username", u.getUsername());
            response.put("id", u.getId());
            
            return ResponseEntity.ok(response);
            
        } catch (Exception e) {
            return ResponseEntity.status(401).build();
        }
    }
}