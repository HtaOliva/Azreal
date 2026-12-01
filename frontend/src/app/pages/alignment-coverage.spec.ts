import '@angular/compiler';
import { describe, it, expect, vi } from 'vitest';
import { Injector, createEnvironmentInjector, runInInjectionContext } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom, of, throwError } from 'rxjs';
import {
  AvaliacaoMatchResponse,
  DesafioValidacaoResponse,
  PropostaPocResponse,
  RegistroAuditoriaResponse
} from '../models/azreal.model';
import { AuthApiService } from '../services/auth-api.service';
import { AuthService } from '../services/auth.service';
import { DesafioService } from '../services/desafio.service';
import { PropostaPocService } from '../services/proposta-poc.service';
import { RegistroPocService } from '../services/registro-poc.service';
import { StartupService } from '../services/startup.service';
import { ToastService } from '../services/toast.service';
import { UsuarioService } from '../services/usuario.service';
import { DashboardAmbienteComponent } from './dashboard-ambiente.component';
import { PocsTrajetoriaComponent } from './pocs-trajetoria.component';

describe('Frontend Alignment Coverage (Services & Pages)', () => {
  it('should cover remaining endpoints in PropostaPoc, Desafio, Usuario, Startup, and AuthApi services', async () => {
    const getSpy = vi.fn().mockReturnValue(of([]));
    const postSpy = vi.fn().mockReturnValue(of({}));
    const putSpy = vi.fn().mockReturnValue(of({}));
    const patchSpy = vi.fn().mockReturnValue(of({}));
    const deleteSpy = vi.fn().mockReturnValue(of(void 0));

    const injector = createEnvironmentInjector(
      [
        {
          provide: HttpClient,
          useValue: { get: getSpy, post: postSpy, put: putSpy, patch: patchSpy, delete: deleteSpy }
        },
        PropostaPocService,
        DesafioService,
        UsuarioService,
        StartupService,
        AuthApiService
      ],
      Injector.NULL
    );

    const propostaSvc = injector.get(PropostaPocService);
    await firstValueFrom(propostaSvc.listarFila('amb-1'));
    await firstValueFrom(propostaSvc.listarFila());
    await firstValueFrom(propostaSvc.cancelar('p-1'));
    await firstValueFrom(
      propostaSvc.avaliarMatch('p-1', { encaixeFezSentido: true, notaQualidade: 5 })
    );
    await firstValueFrom(propostaSvc.listarAvaliacoesMatch('p-1'));
    await firstValueFrom(propostaSvc.obterAuditoria('p-1'));

    const desafioSvc = injector.get(DesafioService);
    await firstValueFrom(desafioSvc.listarPaginado(1, 20));
    await firstValueFrom(desafioSvc.atualizar('d-1', { titulo: 'T', descricaoProblema: 'D' }));
    await firstValueFrom(desafioSvc.inativar('d-1'));

    const usuarioSvc = injector.get(UsuarioService);
    await firstValueFrom(usuarioSvc.alterarAtivo(1, false));
    await firstValueFrom(usuarioSvc.deletar(1));

    const startupSvc = injector.get(StartupService);
    await firstValueFrom(startupSvc.listarPaginado(0, 10));

    const authApiSvc = injector.get(AuthApiService);
    await firstValueFrom(authApiSvc.excluirMinhaConta());

    expect(getSpy).toHaveBeenCalledWith('/propostas-poc/fila', expect.anything());
    expect(postSpy).toHaveBeenCalledWith('/propostas-poc/p-1/cancelar', {});
    expect(postSpy).toHaveBeenCalledWith('/propostas-poc/p-1/avaliar-match', expect.anything());
    expect(getSpy).toHaveBeenCalledWith('/propostas-poc/p-1/avaliacoes-match');
    expect(getSpy).toHaveBeenCalledWith('/propostas-poc/p-1/auditoria');
    expect(getSpy).toHaveBeenCalledWith('/desafios/paginado', expect.anything());
    expect(putSpy).toHaveBeenCalledWith('/desafios/d-1', expect.anything());
    expect(patchSpy).toHaveBeenCalledWith('/desafios/d-1/inativar', {});
    expect(putSpy).toHaveBeenCalledWith('/usuarios/1/ativo', { ativo: false });
    expect(deleteSpy).toHaveBeenCalledWith('/usuarios/1');
    expect(getSpy).toHaveBeenCalledWith('/startups/paginado', expect.anything());
    expect(deleteSpy).toHaveBeenCalledWith('/me');
  });

  it('should cover edit, inactivate, pagination, match evaluation, and prazo formatting in DashboardAmbienteComponent', () => {
    const auth = new AuthService();
    auth.setEntityContext('amb-1', 'Nova Era');
    const toast = new ToastService();

    const desafio: DesafioValidacaoResponse = {
      id: 'd-1',
      ambienteValidacaoId: 'amb-1',
      titulo: 'Reduzir filas',
      descricaoProblema: 'Filas longas no caixa',
      publicoAlvo: 'Clientes',
      tamanhoAmostra: 50,
      modalidade: 'REMOTO',
      duracaoMaxima: 30,
      ativo: true
    };
    const proposta: PropostaPocResponse = {
      id: 'p-1',
      startupId: 's-1',
      desafioId: 'd-1',
      escopoTeste: 'Checkout móvel',
      metricaValidacao: '-20% tempo',
      duracaoSugeridaDias: 30,
      status: 'EM_TESTE'
    };

    const desafioSvc = {
      listarPorAmbiente: vi.fn(() => of([desafio])),
      listar: vi.fn(() => of([desafio])),
      criar: vi.fn(() => of(desafio)),
      atualizar: vi.fn((_id, body) => of({ ...desafio, ...body })),
      inativar: vi.fn(() => of({ ...desafio, ativo: false }))
    };
    const propostaSvc = {
      listarFilaPaginado: vi.fn((_id, page = 0) =>
        of({
          content: [proposta],
          totalElements: 20,
          totalPages: 2,
          number: page,
          size: 10,
          first: page === 0,
          last: page === 1
        })
      ),
      aceitar: vi.fn(() => of({})),
      recusar: vi.fn(() => of({ ...proposta, status: 'RECUSADA' })),
      avaliarMatch: vi.fn(() => of({ id: 'av-1', encaixeFezSentido: true, notaQualidade: 5 }))
    };

    const injector = createEnvironmentInjector(
      [
        { provide: AuthService, useValue: auth },
        { provide: ToastService, useValue: toast },
        { provide: DesafioService, useValue: desafioSvc },
        { provide: PropostaPocService, useValue: propostaSvc }
      ],
      Injector.NULL
    );

    const comp = runInInjectionContext(injector, () => new DashboardAmbienteComponent());
    comp.ngOnInit();

    // Pagination guard & transition
    comp.irParaPagina(-1);
    comp.irParaPagina(0);
    comp.irParaPagina(1);
    expect(propostaSvc.listarFilaPaginado).toHaveBeenCalledWith('amb-1', 1, 10);

    // Edit desafio validation & success
    comp.openEditarDesafio(desafio);
    comp['novoTitulo'].set('   ');
    comp.salvarEdicaoDesafio();
    expect(toast.toasts().some((t) => t.message.includes('Informe o título'))).toBe(true);

    comp['novoTitulo'].set('Reduzir filas v2');
    comp['novaDescricao'].set('Nova descrição');
    comp.salvarEdicaoDesafio();
    expect(desafioSvc.atualizar).toHaveBeenCalled();
    expect(comp['desafios']()[0].titulo).toBe('Reduzir filas v2');

    // Inactivate desafio
    comp.openInativarDesafio(desafio);
    comp.confirmarInativacaoDesafio();
    expect(desafioSvc.inativar).toHaveBeenCalledWith('d-1');
    expect(comp['desafios']()[0].ativo).toBe(false);

    // Evaluate match
    comp.openAvaliarMatchModal(proposta);
    comp['matchComentario'].set('Ótimo encaixe');
    comp.enviarAvaliacaoMatch();
    expect(propostaSvc.avaliarMatch).toHaveBeenCalled();
    expect(comp['avaliados']()['p-1']).toBe(true);

    // Format prazo
    expect(comp.formatPrazo(undefined)).toBe('5 dias úteis (PE)');
    expect(comp.formatPrazo('invalid-date')).toBe('invalid-date');
    expect(comp.formatPrazo('2026-05-10T12:00:00Z')).toContain('Responder até');

    // Error paths
    desafioSvc.atualizar.mockReturnValueOnce(throwError(() => new Error('Erro editar')));
    comp.openEditarDesafio(desafio);
    comp.salvarEdicaoDesafio();
    expect(toast.toasts().some((t) => t.message.includes('Erro editar'))).toBe(true);

    desafioSvc.inativar.mockReturnValueOnce(throwError(() => new Error('Erro inativar')));
    comp.openInativarDesafio(desafio);
    comp.confirmarInativacaoDesafio();
    expect(toast.toasts().some((t) => t.message.includes('Erro inativar'))).toBe(true);

    propostaSvc.avaliarMatch.mockReturnValueOnce(throwError(() => new Error('Erro avaliar')));
    comp.openAvaliarMatchModal(proposta);
    comp.enviarAvaliacaoMatch();
    expect(toast.toasts().some((t) => t.message.includes('Erro avaliar'))).toBe(true);
  });

  it('should cover cancel, match evaluation, and audit modals in PocsTrajetoriaComponent', () => {
    const auth = new AuthService();
    auth.setCurrentUser({
      id: 'u-1',
      username: 'startup@test.com',
      email: 'startup@test.com',
      roles: ['ROLE_STARTUP'],
      perfil: 'STARTUP'
    });
    auth.setEntityContext('s-1', 'TechPulse');
    const toast = new ToastService();

    const proposta: PropostaPocResponse = {
      id: 'p-1',
      startupId: 's-1',
      desafioId: 'd-1',
      escopoTeste: 'Checkout',
      metricaValidacao: 'Conversão',
      duracaoSugeridaDias: 30,
      status: 'PENDENTE'
    };

    const propostaSvc = {
      listarMinhasPaginado: vi.fn(() =>
        of({
          content: [proposta],
          totalElements: 1,
          totalPages: 1,
          number: 0,
          size: 10,
          first: true,
          last: true
        })
      ),
      cancelar: vi.fn(() => of({ ...proposta, status: 'CANCELADA' })),
      listarAvaliacoesMatch: vi.fn(() =>
        of<AvaliacaoMatchResponse[]>([
          { id: 'av-0', propostaId: 'p-1', encaixeFezSentido: true, notaQualidade: 4 }
        ])
      ),
      avaliarMatch: vi.fn(() =>
        of<AvaliacaoMatchResponse>({
          id: 'av-1',
          propostaId: 'p-1',
          encaixeFezSentido: true,
          notaQualidade: 5
        })
      ),
      obterAuditoria: vi.fn(() =>
        of<RegistroAuditoriaResponse[]>([
          { id: 'aud-1', acao: 'CRIACAO', dataHora: '2026-05-10T12:00:00Z' }
        ])
      )
    };
    const registroSvc = {
      listarPorStartup: vi.fn(() => of([]))
    };

    const injector = createEnvironmentInjector(
      [
        { provide: AuthService, useValue: auth },
        { provide: ToastService, useValue: toast },
        { provide: PropostaPocService, useValue: propostaSvc },
        { provide: RegistroPocService, useValue: registroSvc }
      ],
      Injector.NULL
    );

    const comp = runInInjectionContext(injector, () => new PocsTrajetoriaComponent());
    comp.ngOnInit();

    // Cancel proposta (success + error)
    comp.openCancelarModal(proposta);
    comp.confirmarCancelamento();
    expect(propostaSvc.cancelar).toHaveBeenCalledWith('p-1');
    expect(comp['propostas']()[0].status).toBe('CANCELADA');

    propostaSvc.cancelar.mockReturnValueOnce(throwError(() => new Error('Erro cancelar')));
    comp.openCancelarModal(proposta);
    comp.confirmarCancelamento();
    expect(toast.toasts().some((t) => t.message.includes('Erro cancelar'))).toBe(true);

    // Avaliar match (success + error)
    comp.openAvaliarMatchModal('p-1', proposta);
    expect(comp['avaliacoesPorProposta']()['p-1']).toHaveLength(1);
    comp['matchComentario'].set('Excelente');
    comp.enviarAvaliacaoMatch();
    expect(comp['avaliacoesPorProposta']()['p-1']).toHaveLength(2);

    propostaSvc.avaliarMatch.mockReturnValueOnce(throwError(() => new Error('Erro match')));
    comp.openAvaliarMatchModal('p-1', proposta);
    comp.enviarAvaliacaoMatch();
    expect(toast.toasts().some((t) => t.message.includes('Erro match'))).toBe(true);

    // Auditoria modal
    comp.openAuditoriaModal('p-1', proposta);
    expect(propostaSvc.obterAuditoria).toHaveBeenCalledWith('p-1');
    expect(comp['auditoriaAtual']()).toHaveLength(1);
    expect(comp['loadingAuditoria']()).toBe(false);
  });
});
