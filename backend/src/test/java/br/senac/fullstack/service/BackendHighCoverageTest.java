package br.senac.fullstack.service;

import br.senac.fullstack.controller.PropostaPocController;
import br.senac.fullstack.dto.AmbienteValidacaoResponseDTO;
import br.senac.fullstack.dto.AvaliacaoMatchRequestDTO;
import br.senac.fullstack.dto.DesafioRecomendadoDTO;
import br.senac.fullstack.dto.DesafioValidacaoResponseDTO;
import br.senac.fullstack.dto.PropostaPocRequestDTO;
import br.senac.fullstack.dto.PropostaPocResponseDTO;
import br.senac.fullstack.dto.RankedDesafioAiResult;
import br.senac.fullstack.dto.RegistroOficialPocResponseDTO;
import br.senac.fullstack.dto.StartupRequestDTO;
import br.senac.fullstack.dto.StartupResponseDTO;
import br.senac.fullstack.dto.TermoPilotoResponseDTO;
import br.senac.fullstack.repository.TermoPilotoRepository;
import br.senac.fullstack.model.AmbienteValidacao;
import br.senac.fullstack.model.AvaliacaoMatch;
import br.senac.fullstack.model.AvaliacaoMetrica;
import br.senac.fullstack.model.DesafioValidacao;
import br.senac.fullstack.model.Estagio;
import br.senac.fullstack.model.ModalidadeTeste;
import br.senac.fullstack.model.ModoPrivacidadePoc;
import br.senac.fullstack.model.OrigemMatch;
import br.senac.fullstack.model.PorteOrganizacao;
import br.senac.fullstack.model.PropostaPoc;
import br.senac.fullstack.model.RegistroAuditoria;
import br.senac.fullstack.model.Startup;
import br.senac.fullstack.model.StatusDesafio;
import br.senac.fullstack.model.StatusProposta;
import br.senac.fullstack.model.TermoPiloto;
import br.senac.fullstack.model.TipoAvaliadorMatch;
import br.senac.fullstack.repository.AvaliacaoMatchRepository;
import br.senac.fullstack.repository.DesafioValidacaoRepository;
import br.senac.fullstack.repository.PropostaPocRepository;
import br.senac.fullstack.repository.RegistroAuditoriaRepository;
import br.senac.fullstack.repository.RegistroOficialPocRepository;
import br.senac.fullstack.repository.StartupRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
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
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class BackendHighCoverageTest {

    @Test
    void propostaPocServiceBranchesComRepositorioEAuditoria() {
        PropostaPocRepository repo = mock(PropostaPocRepository.class);
        AuditoriaService auditoria = mock(AuditoriaService.class);
        doThrow(new RuntimeException("audit fail")).when(auditoria)
                .registrar(any(), any(), any(), any(), any(), any(), any());

        PropostaPocService svc = new PropostaPocService(
                new FixedObjectProvider<>(repo),
                new NullObjectProvider<>(),
                new FixedObjectProvider<>(auditoria));

        UUID startupId = UUID.randomUUID();
        UUID desafioId = UUID.randomUUID();
        PropostaPoc p = new PropostaPoc();
        p.setId(UUID.randomUUID());
        p.setStartupId(startupId);
        p.setDesafioValidacaoId(desafioId);
        p.setEscopoTeste("Escopo de teste completo");
        p.setMetricaValidacao("Metrica mensuravel 10%");
        p.setDuracaoSugeridaDias(15);
        p.setStatus(StatusProposta.PENDENTE);
        p.setDataCriacao(LocalDateTime.now());

        when(repo.countByStartupIdAndStatus(startupId, StatusProposta.PENDENTE)).thenReturn(0L);
        when(repo.existsByStartupIdAndDesafioValidacaoIdAndStatusIn(eq(startupId), eq(desafioId), any()))
                .thenReturn(false);
        when(repo.save(any())).thenThrow(new RuntimeException("db error"));

        PropostaPocRequestDTO req = new PropostaPocRequestDTO(
                startupId, desafioId, "Escopo de teste completo", 15,
                "Resp S", "Resp A", "Metrica mensuravel 10%", true);
        assertNotNull(svc.criar(req));

        when(repo.findByStatusAndDesafioValidacaoIdIn(eq(StatusProposta.PENDENTE), any()))
                .thenReturn(List.of(p));
        assertEquals(1, svc.listarFilaAmbiente(List.of(desafioId)).size());

        when(repo.findByStartupId(startupId)).thenReturn(List.of(p));
        assertEquals(1, svc.listarPorStartup(startupId).size());

        when(repo.findByStartupIdAndStatus(eq(startupId), eq(StatusProposta.PENDENTE), any()))
                .thenReturn(new PageImpl<>(List.of(p)));
        assertEquals(1, svc.listarPorStartupPaginado(startupId, StatusProposta.PENDENTE, null).getTotalElements());

        when(repo.findByStartupId(eq(startupId), any())).thenReturn(new PageImpl<>(List.of(p)));
        assertEquals(1, svc.listarPorStartupPaginado(startupId, null, PageRequest.of(0, 5)).getTotalElements());
        assertThrows(ResponseStatusException.class, () -> svc.listarPorStartupPaginado(null, null, null));

        when(repo.findByDesafioValidacaoId(desafioId)).thenReturn(List.of(p));
        assertEquals(1, svc.listarPorDesafio(desafioId).size());

        when(repo.findAll()).thenReturn(List.of(p));
        assertEquals(1, svc.listarTodas().size());

        when(repo.findById(p.getId())).thenReturn(Optional.of(p));
        doAnswer(inv -> inv.getArgument(0)).when(repo).save(any());
        svc.atualizarStatus(p.getId(), StatusProposta.EM_TESTE);
        assertEquals(StatusProposta.EM_TESTE, p.getStatus());

        // Memory pagination edge cases
        PropostaPocService memSvc = new PropostaPocService();
        memSvc.criar(req);
        Page<?> emptyFila = memSvc.listarFilaAmbientePaginado(null, null, null);
        assertEquals(0, emptyFila.getTotalElements());
        Page<?> outOfBoundsFila = memSvc.listarFilaAmbientePaginado(
                List.of(desafioId), null, PageRequest.of(5, 10));
        assertEquals(0, outOfBoundsFila.getContent().size());
        Page<?> outOfBoundsStartup = memSvc.listarPorStartupPaginado(
                startupId, null, PageRequest.of(5, 10));
        assertEquals(0, outOfBoundsStartup.getContent().size());
        Page<?> filteredStartup = memSvc.listarPorStartupPaginado(
                startupId, StatusProposta.RECUSADA, PageRequest.of(0, 10));
        assertEquals(0, filteredStartup.getTotalElements());
    }

    @Test
    void auditoriaServiceBranchesComRepositorioEFallback() {
        AuditoriaService semRepo = new AuditoriaService();
        UUID propId = UUID.randomUUID();
        UUID termoId = UUID.randomUUID();
        assertNotNull(semRepo.registrar(propId, termoId, null, StatusProposta.PENDENTE, null, null, "det"));
        assertEquals(1, semRepo.listarPorProposta(propId).size());
        assertEquals(1, semRepo.listarPorTermo(termoId).size());

        RegistroAuditoriaRepository repo = mock(RegistroAuditoriaRepository.class);
        AuditoriaService comRepo = new AuditoriaService(new FixedObjectProvider<>(repo));
        RegistroAuditoria reg = new RegistroAuditoria(
                propId, termoId, null, StatusProposta.PENDENTE, "SYS", "ACAO", "det");

        when(repo.findByPropostaPocIdOrderByDataHoraAsc(propId)).thenReturn(List.of(reg));
        assertEquals(1, comRepo.listarPorProposta(propId).size());

        when(repo.findByPropostaPocIdOrderByDataHoraAsc(propId)).thenReturn(List.of());
        assertTrue(comRepo.listarPorProposta(propId).isEmpty());

        when(repo.findByPropostaPocIdOrderByDataHoraAsc(propId)).thenThrow(new RuntimeException("db"));
        assertTrue(comRepo.listarPorProposta(propId).isEmpty());

        when(repo.findByTermoPilotoIdOrderByDataHoraAsc(termoId)).thenReturn(List.of());
        assertTrue(comRepo.listarPorTermo(termoId).isEmpty());

        when(repo.findByTermoPilotoIdOrderByDataHoraAsc(termoId)).thenThrow(new RuntimeException("db"));
        assertTrue(comRepo.listarPorTermo(termoId).isEmpty());
    }

    @Test
    void registroOficialPocServiceBranchesDeAmbienteAuditoriaERepositorio() {
        RegistroOficialPocRepository repo = mock(RegistroOficialPocRepository.class);
        AmbienteValidacaoService ambSvc = mock(AmbienteValidacaoService.class);
        AuditoriaService audSvc = mock(AuditoriaService.class);

        UUID ambId = UUID.randomUUID();
        UUID startupId = UUID.randomUUID();
        AmbienteValidacaoResponseDTO ambDto = new AmbienteValidacaoResponseDTO(
                ambId, null, "Fantasia SA", "Varejo", PorteOrganizacao.MEDIO,
                "PE", "Recife", "a@a.com", "999", "https://li", true, LocalDateTime.now());
        when(ambSvc.buscar(ambId)).thenReturn(ambDto);
        doThrow(new RuntimeException("audit err")).when(audSvc)
                .registrar(any(), any(), any(), any(), any(), any(), any());
        when(repo.save(any())).thenAnswer(inv -> inv.getArgument(0));

        RegistroOficialPocService svc = new RegistroOficialPocService(
                new FixedObjectProvider<>(repo),
                new FixedObjectProvider<>(ambSvc),
                new FixedObjectProvider<>(audSvc));

        TermoPiloto termo = new TermoPiloto();
        termo.setId(UUID.randomUUID());
        termo.setPropostaPocId(UUID.randomUUID());
        termo.setStartupId(startupId);
        termo.setAmbienteValidacaoId(ambId);
        termo.setDesafioValidacaoId(UUID.randomUUID());
        termo.setEscopoTeste("Escopo");
        termo.setDuracaoDias(15);
        termo.setStatus(StatusProposta.POC_CONCLUIDA);
        termo.setAvaliacaoMetrica(AvaliacaoMetrica.ATENDEU_TOTALMENTE);
        termo.setParecer("Excelente");
        termo.setModoPrivacidade(ModoPrivacidadePoc.EXIBICAO_NOMINAL);

        RegistroOficialPocResponseDTO emitted = svc.emitir(termo);
        assertEquals("Fantasia SA", emitted.nomeOrganizacao());

        // Ambiente service throws exception
        UUID ambErr = UUID.randomUUID();
        when(ambSvc.buscar(ambErr)).thenThrow(new RuntimeException("not found"));
        TermoPiloto termo2 = new TermoPiloto();
        termo2.setId(UUID.randomUUID());
        termo2.setPropostaPocId(UUID.randomUUID());
        termo2.setStartupId(startupId);
        termo2.setAmbienteValidacaoId(ambErr);
        termo2.setEscopoTeste("Escopo 2");
        termo2.setDuracaoDias(10);
        termo2.setStatus(StatusProposta.POC_CONCLUIDA);
        termo2.setAvaliacaoMetrica(AvaliacaoMetrica.ATENDEU_PARCIALMENTE);
        termo2.setParecer("Bom");
        termo2.setModoPrivacidade(ModoPrivacidadePoc.ANONIMO_QUALIFICADO);
        assertNotNull(svc.emitir(termo2).nomeOrganizacao());

        // listarPorStartup repo returning null, empty, and throwing
        when(repo.findByStartupIdOrderByDataEmissaoDesc(startupId)).thenReturn(null);
        assertFalse(svc.listarPorStartup(startupId).isEmpty());
        when(repo.findByStartupIdOrderByDataEmissaoDesc(startupId)).thenReturn(List.of());
        assertFalse(svc.listarPorStartup(startupId).isEmpty());
        when(repo.findByStartupIdOrderByDataEmissaoDesc(startupId)).thenThrow(new RuntimeException("db"));
        assertFalse(svc.listarPorStartup(startupId).isEmpty());
    }

    @Test
    void avaliacaoMatchServiceBranchesDePapelRepositorioEFallback() {
        AvaliacaoMatchRepository repo = mock(AvaliacaoMatchRepository.class);
        TermoPilotoService termoSvc = mock(TermoPilotoService.class);
        UUID id = UUID.randomUUID();

        when(termoSvc.buscarPorIdOuPropostaId(id)).thenThrow(new RuntimeException("no termo"));
        when(repo.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(repo.findByPropostaPocIdAndTipoAvaliador(any(), any())).thenReturn(Optional.empty());

        AvaliacaoMatchService svc = new AvaliacaoMatchService(
                new FixedObjectProvider<>(repo),
                new FixedObjectProvider<>(termoSvc),
                new NullObjectProvider<>());

        Authentication adminAuth = new UsernamePasswordAuthenticationToken(
                "admin@azreal.com", "pw", List.of(new SimpleGrantedAuthority("ROLE_ADMIN")));
        AvaliacaoMatchRequestDTO req = new AvaliacaoMatchRequestDTO(true, 5, "Otimo", OrigemMatch.IA, null);
        assertEquals(TipoAvaliadorMatch.ADMIN, svc.avaliar(id, req, adminAuth).tipoAvaliador());

        Authentication otherAuth = new UsernamePasswordAuthenticationToken(
                "user@azreal.com", "pw", List.of(new SimpleGrantedAuthority("ROLE_GUEST")));
        assertEquals(TipoAvaliadorMatch.STARTUP, svc.avaliar(id, req, otherAuth).tipoAvaliador());

        // listarPorPropostaOuTermo branches
        AvaliacaoMatch av = new AvaliacaoMatch();
        av.setId(UUID.randomUUID());
        av.setPropostaPocId(id);
        av.setTermoPilotoId(id);
        av.setTipoAvaliador(TipoAvaliadorMatch.STARTUP);
        av.setUsuarioResponsavel("u@u.com");
        av.setEncaixeFezSentido(true);
        av.setNotaQualidade(4);
        av.setOrigemMatch(OrigemMatch.REGRAS);
        av.setDataCriacao(LocalDateTime.now());

        when(repo.findByPropostaPocIdOrderByDataCriacaoAsc(id)).thenReturn(List.of());
        when(repo.findByTermoPilotoIdOrderByDataCriacaoAsc(id)).thenReturn(List.of(av));
        assertEquals(1, svc.listarPorPropostaOuTermo(id).size());

        when(repo.findByTermoPilotoIdOrderByDataCriacaoAsc(id)).thenReturn(List.of());
        assertFalse(svc.listarPorPropostaOuTermo(id).isEmpty());

        when(repo.findByPropostaPocIdOrderByDataCriacaoAsc(id)).thenThrow(new RuntimeException("db err"));
        assertFalse(svc.listarPorPropostaOuTermo(id).isEmpty());
    }

    @Test
    void matchmakingServiceEAiClientBranchesComplementares() throws Exception {
        MatchmakingService svc = new MatchmakingService(
                new NullObjectProvider<>(),
                new NullObjectProvider<>(),
                new NullObjectProvider<>(),
                new NullObjectProvider<>(),
                new NullObjectProvider<>());

        // Conflitos de startup variados
        Startup sIdeacao = new Startup();
        sIdeacao.setEstagioAtual(Estagio.MVP_FUNCIONAL);
        sIdeacao.setDescricao("Estamos em fase de ideação");
        assertNotNull(svc.detectarConflito(sIdeacao, null));

        Startup sIdeia = new Startup();
        sIdeia.setEstagioAtual(Estagio.MVP_FUNCIONAL);
        sIdeia.setOQuePrecisaValidar("Temos apenas uma ideia inicial");
        assertNotNull(svc.detectarConflito(sIdeia, null));

        Startup sPresencial = new Startup();
        sPresencial.setModalidadesSuportadas(List.of(ModalidadeTeste.REMOTO));
        sPresencial.setDescricao("Operacao exclusivamente presencial");
        assertNotNull(svc.detectarConflito(sPresencial, null));

        Startup sIncubada = new Startup();
        sIncubada.setLigadaIncubadora(true);
        sIncubada.setIncubadoraLigada("Porto Digital");
        sIncubada.setModalidadesSuportadas(List.of(ModalidadeTeste.REMOTO, ModalidadeTeste.HIBRIDO));
        DesafioValidacao dSemDesc = new DesafioValidacao();
        dSemDesc.setModalidade(ModalidadeTeste.REMOTO);
        dSemDesc.setDescricaoProblema(null);
        assertNull(svc.detectarConflito(sIncubada, dSemDesc));

        DesafioValidacao dBalcao = new DesafioValidacao();
        dBalcao.setModalidade(ModalidadeTeste.REMOTO);
        dBalcao.setDescricaoProblema("Precisa de balcao fisico");
        assertNotNull(svc.detectarConflito(null, dBalcao));

        // diagnosticarExclusao & validarDadosMinimos edge cases
        assertNotNull(svc.diagnosticarExclusao(sIncubada, null));
        DesafioValidacao dStatusNull = new DesafioValidacao();
        dStatusNull.setAtivo(true);
        dStatusNull.setStatus(null);
        dStatusNull.setModalidade(ModalidadeTeste.REMOTO);
        assertNull(svc.diagnosticarExclusao(sIncubada, dStatusNull));

        Startup sRemotaSemUf = new Startup();
        sRemotaSemUf.setAreaAtuacao("Fintech");
        sRemotaSemUf.setModalidadesSuportadas(List.of(ModalidadeTeste.REMOTO));
        assertTrue(svc.validarDadosMinimos(sRemotaSemUf).isEmpty());

        Startup sPresencialSemUf = new Startup();
        sPresencialSemUf.setAreaAtuacao("   ");
        sPresencialSemUf.setModalidadesSuportadas(List.of(ModalidadeTeste.PRESENCIAL));
        assertEquals(2, svc.validarDadosMinimos(sPresencialSemUf).size());

        // MatchmakingService AI path with blank motivoConflito + sorting in regras
        UUID sid = UUID.randomUUID();
        UUID did1 = UUID.randomUUID();
        UUID did2 = UUID.randomUUID();
        Startup st = new Startup();
        st.setId(sid);
        st.setNome("S");
        st.setAreaAtuacao("Varejo");
        st.setLocalidadeAtuacao("Recife / PE");
        st.setModalidadesSuportadas(List.of(ModalidadeTeste.REMOTO, ModalidadeTeste.HIBRIDO));

        AmbienteValidacao amb1 = new AmbienteValidacao();
        amb1.setAtivo(true);
        amb1.setSetor("Varejo");
        amb1.setUfIbge("PE");
        DesafioValidacao d1 = new DesafioValidacao();
        d1.setId(did1);
        d1.setTitulo("D1");
        d1.setDescricaoProblema("Desc 1");
        d1.setModalidade(ModalidadeTeste.REMOTO);
        d1.setStatus(StatusDesafio.ABERTO);
        d1.setAtivo(true);
        d1.setAmbienteValidacao(amb1);

        AmbienteValidacao amb2 = new AmbienteValidacao();
        amb2.setAtivo(true);
        amb2.setSetor("Educacao");
        amb2.setUfIbge("PE");
        DesafioValidacao d2 = new DesafioValidacao();
        d2.setId(did2);
        d2.setTitulo("D2");
        d2.setDescricaoProblema("Desc 2");
        d2.setModalidade(ModalidadeTeste.HIBRIDO);
        d2.setStatus(StatusDesafio.ABERTO);
        d2.setAtivo(true);
        d2.setAmbienteValidacao(amb2);

        List<DesafioRecomendadoDTO> regras = svc.rankearPorRegras(st, List.of(d2, d1));
        assertEquals(2, regras.size());
        assertEquals(did1, regras.get(0).id());
        assertTrue(svc.rankearPorRegras(st, List.of()).isEmpty());

        // MatchmakingAiClient constructors & filter branches
        MatchmakingAiClient clientDefaults = new MatchmakingAiClient(false, "", "  ", "  ", 0, null);
        assertNotNull(clientDefaults);
        String longText = "a".repeat(1300);
        assertTrue(clientDefaults.sanitizar(longText).endsWith("[truncado]"));

        ObjectMapper mapper = new ObjectMapper();
        String mixedInner = mapper.writeValueAsString(List.of(
                new RankedDesafioAiResult(null, "sem id"),
                new RankedDesafioAiResult(did1, "   "),
                new RankedDesafioAiResult(did1, "Match valido")
        ));
        String geminiResp = mapper.writeValueAsString(Map.of(
                "candidates", List.of(Map.of("content", Map.of("parts", List.of(Map.of("text", mixedInner)))))
        ));
        RestClient.Builder builder = RestClient.builder().baseUrl("https://generativelanguage.googleapis.com/v1beta");
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        server.expect(requestTo("https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent"))
                .andRespond(withSuccess(geminiResp, MediaType.APPLICATION_JSON));
        MatchmakingAiClient client = new MatchmakingAiClient(true, "key", builder.build(), mapper);
        assertEquals(1, client.rankearComIa(st, List.of(d1)).size());
    }

    @Test
    void termoPilotoServiceBranchesDeAcessoEHelpersEstaticos() {
        AmbienteValidacaoService ambSvc = mock(AmbienteValidacaoService.class);
        StartupService stSvc = mock(StartupService.class);
        UUID ambId = UUID.randomUUID();
        UUID stId = UUID.randomUUID();

        when(ambSvc.buscar(ambId)).thenThrow(new RuntimeException("err"));
        when(ambSvc.buscarPorEmail("amb@err.com")).thenThrow(new RuntimeException("err"));
        when(stSvc.buscar(stId)).thenReturn(new StartupResponseDTO(
                stId, "S", "st@ok.com", "d", "Varejo", LocalDate.now(),
                Estagio.MVP_FUNCIONAL, List.of(), "PE", "PE", false, null, LocalDateTime.now()));

        assertNull(TermoPilotoService.buscarAmbienteRevelado(null, new FixedObjectProvider<>(ambSvc)));
        assertNull(TermoPilotoService.buscarAmbienteRevelado(ambId, null));
        assertNull(TermoPilotoService.buscarAmbienteRevelado(ambId, new NullObjectProvider<>()));
        assertNull(TermoPilotoService.buscarAmbienteRevelado(ambId, new FixedObjectProvider<>(ambSvc)));

        assertNull(TermoPilotoService.resolverNomeStartup(null, new FixedObjectProvider<>(stSvc)));
        assertNull(TermoPilotoService.resolverNomeStartup(stId, null));
        assertNull(TermoPilotoService.resolverNomeStartup(stId, new NullObjectProvider<>()));

        TermoPilotoService svc = new TermoPilotoService(
                new NullObjectProvider<>(),
                new FixedObjectProvider<>(ambSvc),
                new FixedObjectProvider<>(stSvc));

        TermoPiloto termo = new TermoPiloto();
        termo.setId(UUID.randomUUID());
        termo.setStartupId(stId);
        termo.setAmbienteValidacaoId(ambId);

        assertFalse(svc.isAcessoTermoNaoAutorizado(null, null));
        assertFalse(svc.isAcessoTermoNaoAutorizado(termo, null));

        Authentication admin = new UsernamePasswordAuthenticationToken(
                "admin@a.com", "p", List.of(new SimpleGrantedAuthority("ROLE_ADMIN")));
        assertFalse(svc.isAcessoTermoNaoAutorizado(termo, admin));

        Authentication ambErr = new UsernamePasswordAuthenticationToken(
                "amb@err.com", "p", List.of(new SimpleGrantedAuthority("ROLE_AMBIENTE_VALIDACAO")));
        assertTrue(svc.isAcessoTermoNaoAutorizado(termo, ambErr));

        assertNull(svc.construirResponseDTO(null, null));
    }

    @Test
    void propostaPocControllerFilaPaginadaEEdgeCasesDeAcesso() {
        PropostaPocService propSvc = mock(PropostaPocService.class);
        StartupService stSvc = mock(StartupService.class);
        AmbienteValidacaoService ambSvc = mock(AmbienteValidacaoService.class);
        DesafioValidacaoService desSvc = mock(DesafioValidacaoService.class);

        UUID ambId = UUID.randomUUID();
        UUID desId = UUID.randomUUID();

        PropostaPocController ctrl = new PropostaPocController(
                propSvc,
                new FixedObjectProvider<>(stSvc),
                new FixedObjectProvider<>(ambSvc),
                new FixedObjectProvider<>(desSvc),
                new NullObjectProvider<>(),
                new NullObjectProvider<>(),
                new NullObjectProvider<>());

        PageRequest pageable = PageRequest.of(0, 10);

        // consultarFilaPaginado: 401 when auth null
        assertEquals(401, ctrl.consultarFilaPaginado(null, null, pageable, null).getStatusCode().value());

        // consultarFilaPaginado: 403 when ambiente lookup throws
        Authentication ambAuth = new UsernamePasswordAuthenticationToken(
                "amb@test.com", "p", List.of(new SimpleGrantedAuthority("ROLE_AMBIENTE_VALIDACAO")));
        when(ambSvc.buscarPorEmail("amb@test.com")).thenThrow(new RuntimeException("not found"));
        assertEquals(403, ctrl.consultarFilaPaginado(ambId, null, pageable, ambAuth).getStatusCode().value());

        // consultarFilaPaginado: empty desafios -> empty page
        AmbienteValidacaoResponseDTO ambDto = new AmbienteValidacaoResponseDTO(
                ambId, "Razao", "Fantasia", "Varejo", PorteOrganizacao.MEDIO,
                "PE", "Recife", "amb@test.com", "999", "https://li", true, LocalDateTime.now());
        doAnswer(inv -> ambDto).when(ambSvc).buscarPorEmail("amb@test.com");
        when(desSvc.listarPorAmbiente(ambId)).thenReturn(List.of());
        assertEquals(0, ctrl.consultarFilaPaginado(ambId, null, pageable, ambAuth)
                .getBody().getTotalElements());

        // consultarFilaPaginado: non-empty desafios -> delegates to service
        DesafioValidacao desEnt = new DesafioValidacao();
        desEnt.setId(desId);
        desEnt.setTitulo("Titulo");
        desEnt.setDescricaoProblema("Desc");
        desEnt.setModalidade(ModalidadeTeste.REMOTO);
        desEnt.setStatus(StatusDesafio.ABERTO);
        desEnt.setAtivo(true);
        DesafioValidacaoResponseDTO desDto = DesafioValidacaoResponseDTO.fromEntity(desEnt);
        when(desSvc.listarPorAmbiente(ambId)).thenReturn(List.of(desDto));
        when(propSvc.listarFilaAmbientePaginado(any(), any(), any())).thenReturn(Page.empty(pageable));
        assertEquals(200, ctrl.consultarFilaPaginado(ambId, StatusProposta.PENDENTE, pageable, ambAuth)
                .getStatusCode().value());

        // listarMinhasPaginado: startupService throws -> targetStartupId == null -> empty page
        Authentication stAuth = new UsernamePasswordAuthenticationToken(
                "st@test.com", "p", List.of(new SimpleGrantedAuthority("ROLE_STARTUP")));
        when(stSvc.buscarPorEmail("st@test.com")).thenThrow(new RuntimeException("not found"));
        assertEquals(0, ctrl.listarMinhasPaginado(null, null, pageable, stAuth).getBody().getTotalElements());

        // listarMinhasPaginado: startupService returns null
        doAnswer(inv -> null).when(stSvc).buscarPorEmail("st@test.com");
        assertEquals(0, ctrl.listarMinhasPaginado(null, null, pageable, stAuth).getBody().getTotalElements());

        // Admin consulting fila with null ambienteId
        Authentication adminAuth = new UsernamePasswordAuthenticationToken(
                "admin@test.com", "p", List.of(new SimpleGrantedAuthority("ROLE_ADMIN")));
        assertEquals(0, ctrl.consultarFilaPaginado(null, null, pageable, adminAuth).getBody().getTotalElements());

        // ambienteService returns null in resolverAmbienteIdFila
        doAnswer(inv -> null).when(ambSvc).buscarPorEmail("amb@test.com");
        assertEquals(200, ctrl.consultarFilaPaginado(ambId, null, pageable, ambAuth).getStatusCode().value());
    }

    @Test
    void matchmakingServiceBranchesDeLocalidadeModalidadeERanking() {
        DesafioValidacaoRepository desRepo = mock(DesafioValidacaoRepository.class);
        MatchmakingAiClient aiClient = mock(MatchmakingAiClient.class);

        MatchmakingService svc = new MatchmakingService(
                new NullObjectProvider<>(),
                new NullObjectProvider<>(),
                new FixedObjectProvider<>(desRepo),
                new NullObjectProvider<>(),
                new FixedObjectProvider<>(aiClient));

        // obterDesafiosAtivos via repo
        when(desRepo.findByAtivoTrue()).thenReturn(List.of());
        assertTrue(svc.obterDesafiosAtivos().isEmpty());

        // HIBRIDO desafio with startup [PRESENCIAL, REMOTO] (no HIBRIDO) + localidadeSede fallback
        Startup st = new Startup();
        st.setId(UUID.randomUUID());
        st.setNome("HybridSt");
        st.setAreaAtuacao("varejo digital");
        st.setUfIbge("  ");
        st.setLocalidadeAtuacao("PE");
        st.setMunicipioIbge("  ");
        st.setLocalidadeSede("Recife");
        st.setModalidadesSuportadas(List.of(ModalidadeTeste.PRESENCIAL, ModalidadeTeste.REMOTO));

        AmbienteValidacao amb = new AmbienteValidacao();
        amb.setAtivo(true);
        amb.setSetor("Varejo");
        amb.setUfIbge("PE");
        amb.setMunicipioIbge("Recife");

        DesafioValidacao dHibrido = new DesafioValidacao();
        dHibrido.setId(UUID.randomUUID());
        dHibrido.setTitulo("Hibrido");
        dHibrido.setDescricaoProblema("Desc");
        dHibrido.setModalidade(ModalidadeTeste.HIBRIDO);
        dHibrido.setStatus(StatusDesafio.ABERTO);
        dHibrido.setAtivo(true);
        dHibrido.setAmbienteValidacao(amb);
        assertTrue(svc.atendeCriteriosObjetivos(st, dHibrido));

        // PRESENCIAL municipio mismatch vs match
        DesafioValidacao dPresencial = new DesafioValidacao();
        dPresencial.setId(UUID.randomUUID());
        dPresencial.setModalidade(ModalidadeTeste.PRESENCIAL);
        dPresencial.setStatus(StatusDesafio.ABERTO);
        dPresencial.setAtivo(true);
        AmbienteValidacao ambOlinda = new AmbienteValidacao();
        ambOlinda.setAtivo(true);
        ambOlinda.setUfIbge("PE");
        ambOlinda.setMunicipioIbge("Olinda");
        dPresencial.setAmbienteValidacao(ambOlinda);
        assertFalse(svc.atendeCriteriosObjetivos(st, dPresencial));

        // rankearPorRegras: areaStartup contains setorLower ("varejo digital" contains "varejo") + null ambiente
        DesafioValidacao dSemAmb = new DesafioValidacao();
        dSemAmb.setId(UUID.randomUUID());
        dSemAmb.setTitulo("Geral");
        dSemAmb.setModalidade(ModalidadeTeste.REMOTO);
        dSemAmb.setStatus(StatusDesafio.ABERTO);
        dSemAmb.setAtivo(true);
        List<DesafioRecomendadoDTO> ranked = svc.rankearPorRegras(st, List.of(dSemAmb, dHibrido));
        assertEquals(2, ranked.size());
        assertEquals(dHibrido.getId(), ranked.get(0).id());

        // rankearPorRegras with blank areaStartup
        Startup stSemArea = new Startup();
        stSemArea.setAreaAtuacao("  ");
        assertEquals(2, svc.rankearPorRegras(stSemArea, List.of(dSemAmb, dHibrido)).size());

        // recomendarDesafios: AI returns empty list -> falls back to regras
        when(aiClient.rankearComIa(any(), any())).thenReturn(List.of());
        assertEquals(1, svc.recomendarDesafios(st, List.of(dHibrido)).size());

        // recomendarDesafios: AI returns unknown ID + blank motivoConflito
        when(aiClient.rankearComIa(any(), any())).thenReturn(List.of(
                new RankedDesafioAiResult(UUID.randomUUID(), "desconhecido"),
                new RankedDesafioAiResult(dHibrido.getId(), "ok", false, "   ")
        ));
        assertEquals(1, svc.recomendarDesafios(st, List.of(dHibrido)).size());

        // DTO edge cases
        assertNotNull(DesafioValidacaoResponseDTO.fromEntity(dSemAmb));
        assertNotNull(DesafioValidacaoResponseDTO.fromEntity(dHibrido));
        assertNull(TermoPilotoResponseDTO.fromEntity(null, null, null));
        TermoPiloto tpNullStatus = new TermoPiloto();
        tpNullStatus.setStatus(null);
        tpNullStatus.setCertificadoEmitido(null);
        assertEquals(StatusProposta.EM_TESTE,
                TermoPilotoResponseDTO.fromEntity(tpNullStatus, null, null).statusProposta());
        assertNotNull(new PropostaPocResponseDTO(
                UUID.randomUUID(), UUID.randomUUID(), UUID.randomUUID(), "e", 10,
                "rs", "ra", "m", true, StatusProposta.PENDENTE, LocalDateTime.now(), null, null));
    }

    @Test
    void termoPilotoDesafioEStartupPaginacaoBranches() {
        // TermoPilotoService repo fallback + ownership helpers
        TermoPilotoRepository tpRepo = mock(TermoPilotoRepository.class);
        StartupService stSvc = mock(StartupService.class);
        AmbienteValidacaoService ambSvc = mock(AmbienteValidacaoService.class);
        UUID id = UUID.randomUUID();
        UUID propId = UUID.randomUUID();
        when(tpRepo.findById(any())).thenThrow(new RuntimeException("db"));
        when(tpRepo.findByPropostaPocId(any())).thenThrow(new RuntimeException("db"));
        when(stSvc.buscarPorEmail("st@err.com")).thenThrow(new RuntimeException("err"));
        when(ambSvc.buscarPorEmail("amb@null.com")).thenReturn(null);

        TermoPilotoService tpSvc = new TermoPilotoService(
                new FixedObjectProvider<>(tpRepo),
                new FixedObjectProvider<>(ambSvc),
                new FixedObjectProvider<>(stSvc));

        assertThrows(ResponseStatusException.class, () -> tpSvc.buscarPorId(id));
        assertThrows(ResponseStatusException.class, () -> tpSvc.buscarPorPropostaId(propId));
        assertThrows(ResponseStatusException.class, () -> tpSvc.buscarPorIdOuPropostaId(id));

        Authentication stErr = new UsernamePasswordAuthenticationToken(
                "st@err.com", "p", List.of(new SimpleGrantedAuthority("ROLE_STARTUP")));
        Authentication ambNull = new UsernamePasswordAuthenticationToken(
                "amb@null.com", "p", List.of(new SimpleGrantedAuthority("ROLE_AMBIENTE_VALIDACAO")));

        assertFalse(tpSvc.isStartupDonaDoTermo(null, stErr));
        assertFalse(tpSvc.isStartupDonaDoTermo(id, null));
        assertFalse(tpSvc.isStartupDonaDoTermo(id, stErr));
        assertFalse(tpSvc.isAmbienteDonoDoTermo(null, ambNull));
        assertFalse(tpSvc.isAmbienteDonoDoTermo(id, null));
        assertFalse(tpSvc.isAmbienteDonoDoTermo(id, ambNull));

        // DesafioValidacaoService paginated with repo
        DesafioValidacaoRepository desRepo = mock(DesafioValidacaoRepository.class);
        when(desRepo.findByAtivoTrue(any())).thenReturn(Page.empty());
        when(desRepo.findByAtivoTrueComFiltros(any(), any(), any())).thenReturn(Page.empty());
        DesafioValidacaoService desSvc = new DesafioValidacaoService(
                new FixedObjectProvider<>(desRepo), new NullObjectProvider<>(), new NullObjectProvider<>());
        assertEquals(0, desSvc.listarAtivosAnonimosPaginado(null, null, null).getTotalElements());
        assertEquals(0, desSvc.listarAtivosAnonimosPaginado("busca", null, PageRequest.of(0, 5)).getTotalElements());
        assertEquals(0, desSvc.listarAtivosAnonimosPaginado(null, ModalidadeTeste.REMOTO, PageRequest.of(0, 5))
                .getTotalElements());

        // StartupService paginated with repo and memory
        StartupRepository stRepo = mock(StartupRepository.class);
        AceiteTermoService aceiteSvc = new AceiteTermoService(new NullObjectProvider<>());
        UUID aceiteId = aceiteSvc.registrar(
                new br.senac.fullstack.dto.AceiteTermoRequestDTO("LGPD-1.0", "localhost", true),
                null, "localhost").id();
        when(stRepo.findAll(any(PageRequest.class))).thenReturn(Page.empty());
        when(stRepo.buscarComFiltros(any(), any(), any())).thenReturn(Page.empty());
        StartupService stServiceRepo = new StartupService(new FixedObjectProvider<>(stRepo), aceiteSvc);
        assertEquals(0, stServiceRepo.listarPaginado(null, null, null).getTotalElements());
        assertEquals(0, stServiceRepo.listarPaginado(Estagio.MVP_FUNCIONAL, null, PageRequest.of(0, 5))
                .getTotalElements());
        assertEquals(0, stServiceRepo.listarPaginado(null, "varejo", PageRequest.of(0, 5)).getTotalElements());

        StartupService stServiceMem = new StartupService(new NullObjectProvider<>(), aceiteSvc);
        stServiceMem.criar(new StartupRequestDTO(
                "Alpha", "a@alpha.com", "123456", "Solucao de logistica", "Logistica",
                LocalDate.of(2024, 1, 1), Estagio.MVP_FUNCIONAL, List.of("Ana"), "PE", "PE",
                false, null, aceiteId, "PE", "Recife", "Validar", List.of(),
                List.of(ModalidadeTeste.REMOTO)));
        assertEquals(1, stServiceMem.listarPaginado(Estagio.MVP_FUNCIONAL, "logistica", PageRequest.of(0, 5))
                .getTotalElements());
        assertEquals(1, stServiceMem.listarPaginado(null, "solucao", PageRequest.of(0, 5)).getTotalElements());
        assertEquals(0, stServiceMem.listarPaginado(null, "   ", PageRequest.of(5, 5)).getContent().size());
    }
}
