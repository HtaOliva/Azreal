package br.senac.fullstack.service;

import br.senac.fullstack.dto.DesafioRecomendadoDTO;
import br.senac.fullstack.dto.RankedDesafioAiResult;
import br.senac.fullstack.exception.AiMatchmakingException;
import br.senac.fullstack.model.AmbienteValidacao;
import br.senac.fullstack.model.DesafioValidacao;
import br.senac.fullstack.model.Estagio;
import br.senac.fullstack.model.ModalidadeTeste;
import br.senac.fullstack.model.Startup;
import br.senac.fullstack.model.StatusDesafio;
import br.senac.fullstack.repository.DesafioValidacaoRepository;
import br.senac.fullstack.repository.StartupRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class MatchmakingDiagnosticsCoverageTest {

    private final MatchmakingService service = new MatchmakingService(
            new NullObjectProvider<>(),
            new NullObjectProvider<>(),
            new NullObjectProvider<>(),
            new NullObjectProvider<>(),
            new NullObjectProvider<>());

    @Test
    void detectarConflitoCobreTodosOsCenariosDeStartupEDesafio() {
        assertNull(service.detectarConflito(null, null));

        Startup s1 = new Startup();
        s1.setEstagioAtual(Estagio.EM_TESTE);
        s1.setDescricao("Ainda no papel");
        assertNotNull(service.detectarConflito(s1, null));

        Startup s2 = new Startup();
        s2.setLigadaIncubadora(false);
        s2.setIncubadoraLigada("Porto Digital");
        assertNotNull(service.detectarConflito(s2, null));

        Startup s3 = new Startup();
        s3.setModalidadesSuportadas(List.of(ModalidadeTeste.REMOTO));
        s3.setOQuePrecisaValidar("Instalacao de totem fisico na recepcao");
        assertNotNull(service.detectarConflito(s3, null));

        DesafioValidacao dConflito = new DesafioValidacao();
        dConflito.setModalidade(ModalidadeTeste.REMOTO);
        dConflito.setDescricaoProblema("Atendimento presencialmente no balcao fisico");
        assertNotNull(service.detectarConflito(null, dConflito));

        Startup sOk = new Startup();
        sOk.setEstagioAtual(Estagio.MVP_FUNCIONAL);
        sOk.setDescricao("Plataforma web operando em clientes");
        sOk.setModalidadesSuportadas(List.of(ModalidadeTeste.REMOTO));
        DesafioValidacao dOk = new DesafioValidacao();
        dOk.setModalidade(ModalidadeTeste.REMOTO);
        dOk.setDescricaoProblema("Integracao via API remota");
        assertNull(service.detectarConflito(sOk, dOk));
    }

    @Test
    void diagnosticarExclusaoCobreTodosOsMotivos() {
        assertNotNull(service.diagnosticarExclusao(null, null));

        Startup startup = new Startup();
        startup.setUfIbge("PE");
        startup.setModalidadesSuportadas(List.of(ModalidadeTeste.PRESENCIAL));

        AmbienteValidacao amb = new AmbienteValidacao();
        amb.setAtivo(false);
        amb.setUfIbge("PE");

        DesafioValidacao d = new DesafioValidacao();
        d.setAtivo(false);
        d.setStatus(StatusDesafio.ABERTO);
        assertTrue(service.diagnosticarExclusao(startup, d).contains("inativo"));

        d.setAtivo(true);
        d.setStatus(StatusDesafio.CANCELADO);
        assertTrue(service.diagnosticarExclusao(startup, d).contains("ABERTO"));

        d.setStatus(StatusDesafio.ABERTO);
        d.setAmbienteValidacao(amb);
        assertTrue(service.diagnosticarExclusao(startup, d).contains("Ambiente"));

        amb.setAtivo(true);
        d.setModalidade(ModalidadeTeste.REMOTO);
        assertTrue(service.diagnosticarExclusao(startup, d).contains("Modalidade"));

        d.setModalidade(ModalidadeTeste.PRESENCIAL);
        amb.setUfIbge("SP");
        assertTrue(service.diagnosticarExclusao(startup, d).contains("Localidade"));

        amb.setUfIbge("PE");
        assertNull(service.diagnosticarExclusao(startup, d));
    }

    @Test
    void validarDadosMinimosCobreCamposAusentesEValidos() {
        assertEquals(1, service.validarDadosMinimos(null).size());

        Startup incompleta = new Startup();
        incompleta.setModalidadesSuportadas(List.of());
        List<String> pendencias = service.validarDadosMinimos(incompleta);
        assertEquals(2, pendencias.size());

        Startup semUf = new Startup();
        semUf.setAreaAtuacao("Saude");
        semUf.setModalidadesSuportadas(List.of(ModalidadeTeste.HIBRIDO));
        assertEquals(1, service.validarDadosMinimos(semUf).size());

        semUf.setUfIbge("PE");
        assertTrue(service.validarDadosMinimos(semUf).isEmpty());
    }

    @Test
    void recomendarComIaPropagaConflitoDetectado() {
        UUID startupId = UUID.randomUUID();
        UUID desafioId = UUID.randomUUID();

        Startup startup = new Startup();
        startup.setId(startupId);
        startup.setNome("TechPulse");
        startup.setAreaAtuacao("Varejo");
        startup.setModalidadesSuportadas(List.of(ModalidadeTeste.REMOTO));

        DesafioValidacao desafio = new DesafioValidacao();
        desafio.setId(desafioId);
        desafio.setTitulo("Checkout");
        desafio.setDescricaoProblema("Melhorar checkout");
        desafio.setModalidade(ModalidadeTeste.REMOTO);
        desafio.setStatus(StatusDesafio.ABERTO);
        desafio.setAtivo(true);

        StartupRepository startupRepo = mock(StartupRepository.class);
        DesafioValidacaoRepository desafioRepo = mock(DesafioValidacaoRepository.class);
        MatchmakingAiClient aiClient = mock(MatchmakingAiClient.class);

        when(startupRepo.findById(startupId)).thenReturn(Optional.of(startup));
        when(desafioRepo.findByAtivoTrue()).thenReturn(List.of(desafio));
        when(aiClient.rankearComIa(any(), anyList())).thenReturn(List.of(
                new RankedDesafioAiResult(desafioId, "Aderente ao varejo", true, "Escopo ambiguo")
        ));

        MatchmakingService svc = new MatchmakingService(
                new NullObjectProvider<>(),
                new FixedObjectProvider<>(startupRepo),
                new FixedObjectProvider<>(desafioRepo),
                new NullObjectProvider<>(),
                new FixedObjectProvider<>(aiClient));

        List<DesafioRecomendadoDTO> result = svc.recomendarDesafiosParaStartup(startupId, List.of(desafio));
        assertEquals(1, result.size());
        assertTrue(result.get(0).conflitoDetectado());
        assertEquals("PENDENCIA_REVISAO", result.get(0).statusAnalise());
        assertEquals("Escopo ambiguo", result.get(0).motivoConflito());

        DesafioRecomendadoDTO semConflito = DesafioRecomendadoDTO.de(desafio, "Bom match", "REGRAS");
        assertFalse(semConflito.conflitoDetectado());
        assertEquals("RECOMENDADO", semConflito.statusAnalise());
    }

    @Test
    void matchmakingAiClientCobreRespostasVaziasEInvalidas() throws Exception {
        ObjectMapper mapper = new ObjectMapper();
        Startup s = new Startup();
        s.setId(UUID.randomUUID());
        s.setNome("Tech");
        DesafioValidacao d = new DesafioValidacao();
        d.setId(UUID.randomUUID());
        d.setTitulo("Dor");
        d.setDescricaoProblema("Desc");
        List<DesafioValidacao> desafios = List.of(d);

        // Resposta vazia
        RestClient.Builder b1 = RestClient.builder().baseUrl("https://generativelanguage.googleapis.com/v1beta");
        MockRestServiceServer srv1 = MockRestServiceServer.bindTo(b1).build();
        srv1.expect(requestTo("https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent"))
                .andRespond(withSuccess("", MediaType.APPLICATION_JSON));
        MatchmakingAiClient c1 = new MatchmakingAiClient(true, "k", b1.build(), mapper);
        assertThrows(AiMatchmakingException.class, () -> c1.rankearComIa(s, desafios));

        // Estrutura sem candidates
        RestClient.Builder b2 = RestClient.builder().baseUrl("https://generativelanguage.googleapis.com/v1beta");
        MockRestServiceServer srv2 = MockRestServiceServer.bindTo(b2).build();
        srv2.expect(requestTo("https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent"))
                .andRespond(withSuccess("{}", MediaType.APPLICATION_JSON));
        MatchmakingAiClient c2 = new MatchmakingAiClient(true, "k", b2.build(), mapper);
        assertThrows(AiMatchmakingException.class, () -> c2.rankearComIa(s, desafios));

        // Lista retornada sem IDs validos
        String invalidInner = mapper.writeValueAsString(List.of(
                new RankedDesafioAiResult(UUID.randomUUID(), "Motivo de ID inexistente")
        ));
        String geminiResp = mapper.writeValueAsString(Map.of(
                "candidates", List.of(Map.of(
                        "content", Map.of("parts", List.of(Map.of("text", invalidInner)))
                ))
        ));
        RestClient.Builder b3 = RestClient.builder().baseUrl("https://generativelanguage.googleapis.com/v1beta");
        MockRestServiceServer srv3 = MockRestServiceServer.bindTo(b3).build();
        srv3.expect(requestTo("https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent"))
                .andRespond(withSuccess(geminiResp, MediaType.APPLICATION_JSON));
        MatchmakingAiClient c3 = new MatchmakingAiClient(true, "k", b3.build(), mapper);
        assertThrows(AiMatchmakingException.class, () -> c3.rankearComIa(s, desafios));
    }
}
