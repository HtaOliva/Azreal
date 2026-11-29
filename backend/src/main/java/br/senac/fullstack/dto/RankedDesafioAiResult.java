package br.senac.fullstack.dto;

import java.util.UUID;

public record RankedDesafioAiResult(
        UUID desafioId,
        String motivo,
        boolean conflitoDetectado,
        String motivoConflito
) {
    public RankedDesafioAiResult(UUID desafioId, String motivo) {
        this(desafioId, motivo, false, null);
    }
}
