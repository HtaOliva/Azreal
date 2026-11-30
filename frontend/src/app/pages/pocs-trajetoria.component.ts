import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { SidebarLayoutComponent } from '../components/sidebar-layout.component';
import {
  AvaliacaoMatchResponse,
  AvaliacaoMetrica,
  ModoPrivacidadePoc,
  PageResponse,
  PropostaPocResponse,
  RegistroAuditoriaResponse,
  RegistroOficialPocResponse,
  StatusProposta,
  TermoPilotoResponse
} from '../models/azreal.model';
import { AuthService } from '../services/auth.service';
import { PropostaPocService } from '../services/proposta-poc.service';
import { RegistroPocService } from '../services/registro-poc.service';
import { ToastService } from '../services/toast.service';

@Component({
  selector: 'app-pocs-trajetoria',
  standalone: true,
  imports: [SidebarLayoutComponent, FormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pocs-trajetoria.component.html'
})
export class PocsTrajetoriaComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly propostaService = inject(PropostaPocService);
  private readonly registroService = inject(RegistroPocService);
  private readonly toastService = inject(ToastService);

  protected readonly perfil = this.authService.perfil;
  protected readonly displayName = this.authService.displayName;

  protected readonly activeTab = signal<'ativas' | 'encerradas' | 'portfolio'>('ativas');
  protected readonly propostas = signal<PropostaPocResponse[]>([]);
  protected readonly registros = signal<RegistroOficialPocResponse[]>([]);
  protected readonly termosPorProposta = signal<Record<string, TermoPilotoResponse>>({});
  protected readonly avaliacoesPorProposta = signal<Record<string, AvaliacaoMatchResponse[]>>({});
  protected readonly auditoriaAtual = signal<RegistroAuditoriaResponse[]>([]);
  protected readonly loadingAuditoria = signal<boolean>(false);
  protected readonly loading = signal<boolean>(false);
  protected readonly submitting = signal<boolean>(false);

  // Pagination state (RNF01)
  protected readonly page = signal<number>(0);
  protected readonly pageSize = 10;
  protected readonly totalPages = signal<number>(1);
  protected readonly totalElements = signal<number>(0);

  protected readonly activeModal = signal<
    'termo' | 'entrega' | 'confirmacao' | 'evidencia' | 'cancelar' | 'avaliarMatch' | 'auditoria' | null
  >(null);
  protected readonly selectedTermo = signal<TermoPilotoResponse | null>(null);
  protected readonly selectedProposta = signal<PropostaPocResponse | null>(null);
  protected readonly selectedRegistro = signal<RegistroOficialPocResponse | null>(null);

  // Conclusão informada ao parceiro form signals (RF18)
  protected readonly resumoEntrega = signal<string>('');
  protected readonly linksEvidencias = signal<string>('');

  // Confirmação declarada pelo parceiro form signals (RF19)
  protected readonly pilotoExecutado = signal<boolean>(true);
  protected readonly avaliacaoMetrica = signal<AvaliacaoMetrica>('ATENDEU_TOTALMENTE');
  protected readonly parecer = signal<string>('');
  protected readonly modoPrivacidade = signal<ModoPrivacidadePoc>('EXIBICAO_NOMINAL');

  // Avaliação do Match form signals (RF21)
  protected readonly matchEncaixeFezSentido = signal<boolean>(true);
  protected readonly matchNotaQualidade = signal<number>(5);
  protected readonly matchComentario = signal<string>('');
  protected readonly avaliacaoPropostaId = signal<string | null>(null);
  protected readonly notasOpcoes = [1, 2, 3, 4, 5];

  protected readonly ativasEPendentes = computed(() =>
    this.propostas().filter((p) => p.status === 'EM_TESTE' || p.status === 'PENDENTE')
  );

  protected readonly encerradas = computed(() =>
    this.propostas().filter((p) => p.status !== 'EM_TESTE' && p.status !== 'PENDENTE')
  );

  ngOnInit(): void {
    this.carregarDados();
  }

  carregarDados(pagina = this.page()): void {
    this.loading.set(true);
    const entityId = this.authService.entityId() ?? undefined;
    const isAmbiente = this.perfil() === 'AMBIENTE_VALIDACAO';

    const propostas$ = isAmbiente
      ? this.propostaService.listarFilaPaginado(entityId, pagina, this.pageSize)
      : this.propostaService.listarMinhasPaginado(entityId, pagina, this.pageSize);

    const registros$ =
      !isAmbiente && entityId
        ? this.registroService.listarPorStartup(entityId)
        : of([] as RegistroOficialPocResponse[]);

    forkJoin({
      propostasRes: propostas$.pipe(
        catchError(() =>
          of({
            content: [],
            totalElements: 0,
            totalPages: 1,
            number: 0,
            size: this.pageSize,
            first: true,
            last: true
          } as PageResponse<PropostaPocResponse>)
        )
      ),
      registros: registros$.pipe(catchError(() => of([] as RegistroOficialPocResponse[])))
    }).subscribe({
      next: ({ propostasRes, registros }) => {
        const normalized = Array.isArray(propostasRes)
          ? {
              content: propostasRes,
              totalElements: propostasRes.length,
              totalPages: 1,
              number: 0,
              size: propostasRes.length || this.pageSize,
              first: true,
              last: true
            }
          : propostasRes;

        const lista = normalized.content ?? [];
        this.propostas.set(lista);
        this.page.set(normalized.number ?? pagina);
        this.totalPages.set(Math.max(1, normalized.totalPages ?? 1));
        this.totalElements.set(normalized.totalElements ?? lista.length);
        this.registros.set(registros);
        this.loading.set(false);
        this.carregarTermosAtivos(lista);
      },
      error: () => {
        this.loading.set(false);
      }
    });
  }

  irParaPagina(novaPagina: number): void {
    if (novaPagina < 0 || novaPagina >= this.totalPages() || novaPagina === this.page()) {
      return;
    }
    this.carregarDados(novaPagina);
  }

  private carregarTermosAtivos(propostas: PropostaPocResponse[]): void {
    const aceitas = propostas.filter((p) => p.status === 'EM_TESTE');
    for (const proposta of aceitas) {
      this.propostaService
        .obterTermo(proposta.id)
        .pipe(catchError(() => of(null)))
        .subscribe((termo) => {
          if (termo) {
            this.termosPorProposta.update((map) => ({
              ...map,
              [proposta.id]: termo
            }));
          }
        });
    }
  }

  termoDaProposta(propostaId: string): TermoPilotoResponse | undefined {
    return this.termosPorProposta()[propostaId];
  }

  jaAvaliouMatch(propostaId: string): boolean {
    return (this.avaliacoesPorProposta()[propostaId]?.length ?? 0) > 0;
  }

  openTermoModal(proposta: PropostaPocResponse): void {
    const cached = this.termoDaProposta(proposta.id);
    if (cached) {
      this.selectedTermo.set(cached);
      this.activeModal.set('termo');
      return;
    }

    this.propostaService
      .obterTermo(proposta.id)
      .pipe(catchError(() => of(null)))
      .subscribe((termo) => {
        if (!termo) {
          this.toastService.show('Dados da conexão ainda não disponíveis para esta proposta.');
          return;
        }
        this.termosPorProposta.update((map) => ({ ...map, [proposta.id]: termo }));
        this.selectedTermo.set(termo);
        this.activeModal.set('termo');
      });
  }

  openEntregaModal(proposta: PropostaPocResponse): void {
    this.selectedProposta.set(proposta);
    this.resumoEntrega.set('');
    this.linksEvidencias.set('');
    this.activeModal.set('entrega');
  }

  openConfirmacaoModal(proposta: PropostaPocResponse): void {
    this.selectedProposta.set(proposta);
    this.pilotoExecutado.set(true);
    this.avaliacaoMetrica.set('ATENDEU_TOTALMENTE');
    this.parecer.set('');
    this.modoPrivacidade.set('EXIBICAO_NOMINAL');
    this.activeModal.set('confirmacao');
  }

  openCancelarModal(proposta: PropostaPocResponse): void {
    this.selectedProposta.set(proposta);
    this.activeModal.set('cancelar');
  }

  openAvaliarMatchModal(propostaId: string, proposta?: PropostaPocResponse): void {
    this.selectedProposta.set(proposta ?? null);
    this.avaliacaoPropostaId.set(propostaId);
    this.matchEncaixeFezSentido.set(true);
    this.matchNotaQualidade.set(5);
    this.matchComentario.set('');
    this.activeModal.set('avaliarMatch');

    this.propostaService
      .listarAvaliacoesMatch(propostaId)
      .pipe(catchError(() => of([] as AvaliacaoMatchResponse[])))
      .subscribe((avaliacoes) => {
        if (avaliacoes.length > 0) {
          this.avaliacoesPorProposta.update((map) => ({ ...map, [propostaId]: avaliacoes }));
        }
      });
  }

  openAuditoriaModal(propostaId: string, proposta?: PropostaPocResponse): void {
    this.selectedProposta.set(proposta ?? null);
    this.auditoriaAtual.set([]);
    this.loadingAuditoria.set(true);
    this.activeModal.set('auditoria');

    this.propostaService
      .obterAuditoria(propostaId)
      .pipe(catchError(() => of([] as RegistroAuditoriaResponse[])))
      .subscribe((registros) => {
        this.auditoriaAtual.set(registros);
        this.loadingAuditoria.set(false);
      });
  }

  openEvidenciaModal(registro: RegistroOficialPocResponse): void {
    this.selectedRegistro.set(registro);
    this.activeModal.set('evidencia');
  }

  closeModal(): void {
    this.activeModal.set(null);
    this.selectedTermo.set(null);
    this.selectedProposta.set(null);
    this.selectedRegistro.set(null);
    this.avaliacaoPropostaId.set(null);
  }

  confirmarCancelamento(): void {
    const proposta = this.selectedProposta();
    if (!proposta) {
      return;
    }

    this.submitting.set(true);
    this.propostaService.cancelar(proposta.id).subscribe({
      next: (updated) => {
        this.propostas.update((list) =>
          list.map((p) => (p.id === proposta.id ? { ...p, status: updated.status || 'CANCELADA' } : p))
        );
        this.submitting.set(false);
        this.closeModal();
        this.toastService.show('Proposta cancelada! Sua vaga no limite de 3 propostas foi liberada.');
      },
      error: (err: Error) => {
        this.submitting.set(false);
        this.toastService.show(err.message || 'Não foi possível cancelar a proposta.');
      }
    });
  }

  enviarAvaliacaoMatch(): void {
    const propostaId = this.avaliacaoPropostaId() || this.selectedProposta()?.id;
    if (!propostaId) {
      return;
    }

    this.submitting.set(true);
    this.propostaService
      .avaliarMatch(propostaId, {
        encaixeFezSentido: this.matchEncaixeFezSentido(),
        notaQualidade: this.matchNotaQualidade(),
        comentario: this.matchComentario().trim() || undefined
      })
      .subscribe({
        next: (created) => {
          this.avaliacoesPorProposta.update((map) => ({
            ...map,
            [propostaId]: [...(map[propostaId] ?? []), created]
          }));
          this.submitting.set(false);
          this.closeModal();
          this.toastService.show('Avaliação do matchmaking registrada com sucesso!');
        },
        error: (err: Error) => {
          this.submitting.set(false);
          this.toastService.show(err.message || 'Não foi possível registrar a avaliação do match.');
        }
      });
  }

  registrarEntrega(): void {
    const proposta = this.selectedProposta();
    const resumo = this.resumoEntrega().trim();
    if (!proposta || !resumo) {
      this.toastService.show('Descreva o resumo informado ao parceiro.');
      return;
    }

    this.submitting.set(true);
    this.propostaService
      .registrarEntrega(proposta.id, {
        resumoEntrega: resumo,
        linksEvidencias: this.linksEvidencias().trim() || undefined
      })
      .subscribe({
        next: (termo) => {
          this.termosPorProposta.update((map) => ({ ...map, [proposta.id]: termo }));
          this.submitting.set(false);
          this.closeModal();
          this.toastService.show(
            'Resumo enviado! O Ambiente de Validação foi notificado para confirmar a realização.'
          );
        },
        error: (err: Error) => {
          this.submitting.set(false);
          this.toastService.show(err.message || 'Não foi possível enviar o resumo.');
        }
      });
  }

  confirmarResultado(): void {
    const proposta = this.selectedProposta();
    if (!proposta) {
      return;
    }

    this.submitting.set(true);
    this.propostaService
      .confirmarResultado(proposta.id, {
        pilotoExecutado: this.pilotoExecutado(),
        avaliacaoMetrica: this.avaliacaoMetrica(),
        parecer: this.parecer().trim() || undefined,
        modoPrivacidade: this.modoPrivacidade()
      })
      .subscribe({
        next: (res) => {
          this.propostas.update((list) =>
            list.map((p) => (p.id === proposta.id ? { ...p, status: res.status } : p))
          );
          this.submitting.set(false);
          this.closeModal();
          this.toastService.show('Declaração do parceiro registrada com código verificável.');
        },
        error: (err: Error) => {
          this.submitting.set(false);
          this.toastService.show(err.message || 'Não foi possível registrar a confirmação.');
        }
      });
  }

  baixarComprovante(): void {
    const reg = this.selectedRegistro();
    this.toastService.show(
      `Impressão/Download do Registro Verificável ${reg?.codigoVerificador ?? ''} iniciado.`
    );
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
    this.closeModal();
  }

  formatStatus(status: StatusProposta): string {
    switch (status) {
      case 'PENDENTE':
        return 'Aguardando Avaliação';
      case 'EM_TESTE':
        return 'Match Aceito';
      case 'POC_CONCLUIDA':
        return 'Confirmada pelo Parceiro';
      case 'RECUSADA':
        return 'Recusada';
      case 'CANCELADA':
        return 'Cancelada';
      case 'POC_NAO_CONFIRMADA':
        return 'Não Confirmada';
      default:
        return status;
    }
  }

  formatAvaliacao(avaliacao?: AvaliacaoMetrica): string {
    switch (avaliacao) {
      case 'ATENDEU_TOTALMENTE':
        return 'Atendeu totalmente';
      case 'ATENDEU_PARCIALMENTE':
        return 'Atendeu parcialmente';
      case 'NAO_ATINGIU_METRICA':
        return 'Não atingiu métrica';
      default:
        return '-';
    }
  }

  formatData(dateStr?: string): string {
    if (!dateStr) return '-';
    try {
      const d = new Date(dateStr);
      return Number.isNaN(d.getTime()) ? dateStr : d.toLocaleDateString('pt-BR');
    } catch {
      return dateStr;
    }
  }

  formatDataHora(dateStr?: string): string {
    if (!dateStr) return '-';
    try {
      const d = new Date(dateStr);
      if (Number.isNaN(d.getTime())) return dateStr;
      return (
        d.toLocaleDateString('pt-BR') +
        ' às ' +
        d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
      );
    } catch {
      return dateStr;
    }
  }

  obterDataFim(termo: TermoPilotoResponse): string {
    if (termo.dataFim) {
      return this.formatData(termo.dataFim);
    }
    const base = termo.dataInicio || termo.dataCriacao;
    if (!base) return '-';
    const d = new Date(base);
    if (Number.isNaN(d.getTime())) return '-';
    d.setDate(d.getDate() + (termo.duracaoDias || 30));
    return d.toLocaleDateString('pt-BR');
  }
}
