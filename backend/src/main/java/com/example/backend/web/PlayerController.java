package com.example.backend.web;

import com.example.backend.repository.UserRepository;
import com.example.backend.ws.PresenceService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.CrossOrigin;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/players")
@CrossOrigin(origins = "http://localhost", allowCredentials = "true")
public class PlayerController {

    private final UserRepository users;
    private final PresenceService presence;

    public PlayerController(UserRepository users, PresenceService presence) {
        this.users = users;
        this.presence = presence;
    }

    @GetMapping
    public List<Map<String, Object>> list() {
        var online = presence.onlineUsernames();
        var result = new java.util.ArrayList<Map<String,Object>>();
        for (var u : users.findAll()) {
            var m = new java.util.HashMap<String, Object>();
            m.put("username", u.getUsername());
            m.put("online", online.contains(u.getUsername()));
            result.add(m);
        }
        return result;
    }
}
