import '@angular/compiler';
import { describe, it, expect, vi } from 'vitest';
import { Injector, createEnvironmentInjector, runInInjectionContext } from '@angular/core';
import { of, throwError } from 'rxjs';
import {
  RegistroAuditoriaResponse,
  RegraPlataformaResponse,
  TemaResponse
} from '../models/azreal.model';
import { Usuario } from '../models/usuario.model';
import { PropostaPocService } from '../services/proposta-poc.service';
import { RegraPlataformaService } from '../services/regra-plataforma.service';
import { TemaService } from '../services/tema.service';
import { ToastService } from '../services/toast.service';
import { UsuarioService } from '../services/usuario.service';
import { AuditTimelineComponent } from '../components/audit-timeline.component';
import { AdminComponent } from './admin.component';

function setupAdmin(overrides?: {
  temaService?: Partial<TemaService>;
  regraService?: Partial<RegraPlataformaService>;
  usuarioService?: Partial<UsuarioService>;
  propostaService?: Partial<PropostaPocService>;
}) {
  const toast = new ToastService();

  const temaService = {
    listarTodos: vi.fn(() =>
      of<TemaResponse[]>([
        { id: 't-1', nome: 'Varejo', descricao: 'Setor varejista', tipo: 'SETOR', ativo: true },
        { id: 't-2', nome: 'IA', descricao: 'Inteligência Artificial', tipo: 'TEMA', ativo: false }
      ])
    ),
    criar: vi.fn((payload) => of<TemaResponse>({ id: 't-3', ...payload })),
    atualizar: vi.fn((id, payload) => of<TemaResponse>({ id, ...payload })),
    alterarAtivo: vi.fn((id, ativo) =>
      of<TemaResponse>({ id, nome: 'Varejo', tipo: 'SETOR', ativo })
    ),
    ...overrides?.temaService
  };

  const regraService = {
    listarTodos: vi.fn(() =>
      of<RegraPlataformaResponse[]>([
        { id: 'r-1', texto: 'Termo v1', ativo: true },
        { id: 'r-2', texto: 'Termo v2', ativo: false }
      ])
    ),
    criar: vi.fn((payload) => of<RegraPlataformaResponse>({ id: 'r-3', ...payload })),
    atualizar: vi.fn((id, payload) => of<RegraPlataformaResponse>({ id, ...payload })),
    definirAtivo: vi.fn((id, ativo) =>
      of<RegraPlataformaResponse>({ id, texto: 'Termo v2', ativo })
    ),
    ...overrides?.regraService
  };

  const usuarioService = {
    listar: vi.fn(() =>
      of<Usuario[]>([
        { id: 'u-1', nome: 'Ana Silva', email: 'ana@startup.com', ativo: true },
        { id: 'u-2', nome: 'Bruno Lima', email: 'bruno@ambiente.com', ativo: false }
      ])
    ),
    alterarAtivo: vi.fn((id, ativo) =>
      of<Usuario>({ id, nome: 'Ana Silva', email: 'ana@startup.com', ativo })
    ),
    deletar: vi.fn(() => of(void 0)),
    ...overrides?.usuarioService
  };

  const propostaService = {
    obterAuditoria: vi.fn(() =>
      of<RegistroAuditoriaResponse[]>([
        {
          id: 'aud-1',
          entidade: 'PropostaPoc',
          entidadeId: 'prop-1',
          acao: 'CRIACAO',
          usuarioEmail: 'ana@startup.com',
          criadoEm: '2026-05-10T14:30:00Z'
        }
      ])
    ),
    ...overrides?.propostaService
  };

  const injector = createEnvironmentInjector(
    [
      { provide: TemaService, useValue: temaService },
      { provide: RegraPlataformaService, useValue: regraService },
      { provide: UsuarioService, useValue: usuarioService },
      { provide: PropostaPocService, useValue: propostaService },
      { provide: ToastService, useValue: toast }
    ],
    Injector.NULL
  );

  const comp = runInInjectionContext(injector, () => new AdminComponent());
  return { comp, toast, temaService, regraService, usuarioService, propostaService };
}

describe('AdminComponent', () => {
  it('should load initial data and filter temas and usuarios', () => {
    const { comp } = setupAdmin();
    comp.ngOnInit();

    expect(comp['loading']()).toBe(false);
    expect(comp['temas']()).toHaveLength(2);
    expect(comp['regras']()).toHaveLength(2);
    expect(comp['usuarios']()).toHaveLength(2);

    expect(comp['temasFiltrados']()).toHaveLength(2);
    comp['filtroTemas'].set('ativos');
    expect(comp['temasFiltrados']().map((t) => t.id)).toEqual(['t-1']);
    comp['filtroTemas'].set('inativos');
    expect(comp['temasFiltrados']().map((t) => t.id)).toEqual(['t-2']);

    expect(comp['usuariosFiltrados']()).toHaveLength(2);
    comp['buscaUsuario'].set('ana');
    expect(comp['usuariosFiltrados']().map((u) => u.id)).toEqual(['u-1']);
    comp['buscaUsuario'].set('ambiente.com');
    expect(comp['usuariosFiltrados']().map((u) => u.id)).toEqual(['u-2']);
  });

  it('should fallback to empty lists when initial forkJoin calls fail', () => {
    const { comp } = setupAdmin({
      temaService: { listarTodos: vi.fn(() => throwError(() => new Error('fail'))) },
      regraService: { listarTodos: vi.fn(() => throwError(() => new Error('fail'))) },
      usuarioService: { listar: vi.fn(() => throwError(() => new Error('fail'))) }
    });

    comp.ngOnInit();
    expect(comp['temas']()).toEqual([]);
    expect(comp['regras']()).toEqual([]);
    expect(comp['usuarios']()).toEqual([]);
    expect(comp['loading']()).toBe(false);
  });

  it('should create, edit, toggle, and handle errors for Temas', () => {
    const { comp, toast, temaService } = setupAdmin();
    comp.ngOnInit();

    // Validation on empty name
    comp.openNovoTema();
    comp.salvarTema();
    expect(toast.toasts().some((t) => t.message.includes('Informe o nome'))).toBe(true);

    // Create tema
    comp['temaNome'].set('Logística');
    comp['temaDescricao'].set('Cadeia de suprimentos');
    comp.salvarTema();
    expect(temaService.criar).toHaveBeenCalled();
    expect(comp['temas']().some((t) => t.id === 't-3')).toBe(true);
    expect(comp['temaModalOpen']()).toBe(false);

    // Edit tema
    comp.openEditarTema(comp['temas']()[1]);
    comp['temaNome'].set('Varejo Digital');
    comp.salvarTema();
    expect(temaService.atualizar).toHaveBeenCalledWith(
      't-1',
      expect.objectContaining({ nome: 'Varejo Digital' })
    );

    // Toggle active
    comp.alternarAtivoTema(comp['temas']()[1]);
    expect(temaService.alterarAtivo).toHaveBeenCalledWith('t-1', false);

    // Error paths
    const errSetup = setupAdmin({
      temaService: {
        criar: vi.fn(() => throwError(() => new Error('Erro tema'))),
        alterarAtivo: vi.fn(() => throwError(() => new Error('Erro status')))
      }
    });
    errSetup.comp.ngOnInit();
    errSetup.comp.openNovoTema();
    errSetup.comp['temaNome'].set('Teste');
    errSetup.comp.salvarTema();
    expect(errSetup.toast.toasts().some((t) => t.message.includes('Erro tema'))).toBe(true);

    errSetup.comp.alternarAtivoTema(errSetup.comp['temas']()[0]);
    expect(errSetup.toast.toasts().some((t) => t.message.includes('Erro status'))).toBe(true);
  });

  it('should create, edit, activate, and handle errors for Regras (Termo de Piloto)', () => {
    const { comp, toast, regraService } = setupAdmin();
    comp.ngOnInit();

    // Validation
    comp.openNovaRegra();
    comp.salvarRegra();
    expect(toast.toasts().some((t) => t.message.includes('Informe o texto completo'))).toBe(true);

    // Create regra
    comp['regraTexto'].set('Termo v3 completo');
    comp.salvarRegra();
    expect(regraService.criar).toHaveBeenCalledWith({ texto: 'Termo v3 completo', ativo: true });
    expect(comp['regras']().some((r) => r.id === 'r-3')).toBe(true);

    // Edit regra
    comp.openEditarRegra(comp['regras']()[1]);
    comp['regraTexto'].set('Termo v1 revisado');
    comp.salvarRegra();
    expect(regraService.atualizar).toHaveBeenCalledWith('r-1', {
      texto: 'Termo v1 revisado',
      ativo: true
    });

    // Activate regra
    comp.definirRegraAtiva(comp['regras']()[2]);
    expect(regraService.definirAtivo).toHaveBeenCalledWith('r-2', true);
    expect(comp['regras']().find((r) => r.id === 'r-2')?.ativo).toBe(true);
    expect(comp['regras']().find((r) => r.id === 'r-1')?.ativo).toBe(false);

    // Error paths
    const errSetup = setupAdmin({
      regraService: {
        criar: vi.fn(() => throwError(() => new Error('Erro regra'))),
        definirAtivo: vi.fn(() => throwError(() => new Error('Erro ativar')))
      }
    });
    errSetup.comp.ngOnInit();
    errSetup.comp.openNovaRegra();
    errSetup.comp['regraTexto'].set('Texto');
    errSetup.comp.salvarRegra();
    expect(errSetup.toast.toasts().some((t) => t.message.includes('Erro regra'))).toBe(true);

    errSetup.comp.definirRegraAtiva(errSetup.comp['regras']()[0]);
    expect(errSetup.toast.toasts().some((t) => t.message.includes('Erro ativar'))).toBe(true);
  });

  it('should toggle active and delete Usuarios, including error paths', () => {
    const { comp, usuarioService } = setupAdmin();
    comp.ngOnInit();

    comp.alternarAtivoUsuario(comp['usuarios']()[0]);
    expect(usuarioService.alterarAtivo).toHaveBeenCalledWith('u-1', false);
    expect(comp['usuarios']().find((u) => u.id === 'u-1')?.ativo).toBe(false);

    comp.excluirUsuario(comp['usuarios']()[1]);
    expect(usuarioService.deletar).toHaveBeenCalledWith('u-2');
    expect(comp['usuarios']().some((u) => u.id === 'u-2')).toBe(false);

    const errSetup = setupAdmin({
      usuarioService: {
        alterarAtivo: vi.fn(() => throwError(() => new Error('Erro usuario'))),
        deletar: vi.fn(() => throwError(() => new Error('Erro delete')))
      }
    });
    errSetup.comp.ngOnInit();
    errSetup.comp.alternarAtivoUsuario(errSetup.comp['usuarios']()[0]);
    errSetup.comp.excluirUsuario(errSetup.comp['usuarios']()[0]);
    expect(errSetup.toast.toasts().some((t) => t.message.includes('Erro usuario'))).toBe(true);
    expect(errSetup.toast.toasts().some((t) => t.message.includes('Erro delete'))).toBe(true);
  });

  it('should query auditoria and format date/time values', () => {
    const { comp, toast, propostaService } = setupAdmin();

    comp.consultarAuditoria();
    expect(toast.toasts().some((t) => t.message.includes('Informe o UUID'))).toBe(true);

    comp['auditoriaPropostaId'].set('prop-1');
    comp.consultarAuditoria();
    expect(propostaService.obterAuditoria).toHaveBeenCalledWith('prop-1');
    expect(comp['auditoriaEventos']()).toHaveLength(1);
    expect(comp['auditoriaConsultada']()).toBe(true);

    expect(comp.formatDataHora(undefined)).toBe('-');
    expect(comp.formatDataHora('not-a-date')).toBe('not-a-date');
    expect(comp.formatDataHora('2026-05-10T14:30:00Z')).toContain(' às ');

    const timeline = runInInjectionContext(
      createEnvironmentInjector([], Injector.NULL),
      () => new AuditTimelineComponent()
    );
    expect(timeline['formatDataHora'](undefined)).toBe('-');
  });
});
