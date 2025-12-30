package com.example.backend.repository;

import com.example.backend.model.Move;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MoveRepository extends JpaRepository<Move, Long> {
	java.util.List<Move> findByGameOrderByMoveNumber(com.example.backend.model.Game game);
	int countByGameId(Long gameId);

	java.util.Optional<Move> findByGameIdAndMoveNumber(Long gameId, Integer moveNumber);
}
