package com.example.backend.ws;

import com.example.backend.model.Game;

public class MoveValidator {

    public static boolean isValidSquare(String s) {
        if (s == null) return false;
        return s.matches("^[a-h][1-8]$");
    }

    public static ValidationResult validateMove(String senderUsername, Game game, int existingMovesCount, String from, String to) {
        if (from == null || to == null) return ValidationResult.reject("from/to missing");
        if (!isValidSquare(from) || !isValidSquare(to)) return ValidationResult.reject("invalid square format");
        if (from.equals(to)) return ValidationResult.reject("from and to are identical");

        int nextMoveNumber = existingMovesCount + 1;
        boolean whiteTurn = (nextMoveNumber % 2) == 1; // 1 -> white
        if (whiteTurn) {
            if (!senderUsername.equals(game.getPlayerWhite())) return ValidationResult.reject("not white's turn");
        } else {
            if (!senderUsername.equals(game.getPlayerBlack())) return ValidationResult.reject("not black's turn");
        }

        return ValidationResult.accept();
    }

    public static class ValidationResult {
        public final boolean accepted;
        public final String reason;

        private ValidationResult(boolean accepted, String reason) {
            this.accepted = accepted;
            this.reason = reason;
        }

        public static ValidationResult accept() { return new ValidationResult(true, null); }
        public static ValidationResult reject(String reason) { return new ValidationResult(false, reason); }
    }
}
