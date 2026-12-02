import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { catchError, forkJoin, of } from 'rxjs';
import { SidebarLayoutComponent } from '../components/sidebar-layout.component';
import {
  DesafioValidacaoResponse,
  ModalidadeTeste,
  PageResponse,
  PropostaPocResponse
} from '../models/azreal.model';
import { AuthService } from '../services/auth.service';
import { DesafioService } from '../services/desafio.service';
import { PropostaPocService } from '../services/proposta-poc.service';
import { ToastService } from '../services/toast.service';

@Component({
  selector: 'app-dashboard-ambiente',
  standalone: true,
  imports: [SidebarLayoutComponent, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dashboard-ambiente.component.html'
})
export class DashboardAmbienteComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly desafioService = inject(DesafioService);
  private readonly propostaService = inject(PropostaPocService);
  private readonly toastService = inject(ToastService);

  protected readonly displayName = this.authService.displayName;
  protected readonly desafios = signal<DesafioValidacaoResponse[]>([]);
  protected readonly fila = signal<PropostaPocResponse[]>([]);
  protected readonly loading = signal<boolean>(false);
  protected readonly submitting = signal<boolean>(false);

  // Pagination state (RNF01)
  protected readonly page = signal<number>(0);
  protected readonly pageSize = 10;
  protected readonly totalPages = signal<number>(1);
  protected readonly totalElements = signal<number>(0);

  protected readonly activeModal = signal<
    'novoDesafio' | 'editarDesafio' | 'inativarDesafio' | 'aceitar' | 'recusar' | 'avaliarMatch' | null
  >(null);
  protected readonly selectedProposta = signal<PropostaPocResponse | null>(null);
  protected readonly selectedDesafio = signal<DesafioValidacaoResponse | null>(null);
  protected readonly modalError = signal<string | null>(null);

  // Novo / Editar desafio signals (RF05)
  protected readonly novoTitulo = signal<string>('');
  protected readonly novaDescricao = signal<string>('');
  protected readonly novoPublicoAlvo = signal<string>('');
  protected readonly novoTamanhoAmostra = signal<number | null>(null);
  protected readonly novaModalidade = signal<ModalidadeTeste>('REMOTO');
  protected readonly novaDuracao = signal<number>(30);

  // Recusa signals
  protected readonly motivoSelecionado = signal<string>(
    'Fora de prioridade operacional no trimestre'
  );
  protected readonly motivoObservacao = signal<string>('');

  // Avaliação do Match signals (RF21)
  protected readonly matchEncaixeFezSentido = signal<boolean>(true);
  protected readonly matchNotaQualidade = signal<number>(5);
  protected readonly matchComentario = signal<string>('');
  protected readonly avaliados = signal<Record<string, boolean>>({});
  protected readonly notasOpcoes = [1, 2, 3, 4, 5];

  ngOnInit(): void {
    this.carregarDados();
  }

  carregarDados(pagina = this.page()): void {
    this.loading.set(true);
    const ambienteId = this.authService.entityId() ?? undefined;

    const desafios$ = ambienteId
      ? this.desafioService.listarPorAmbiente(ambienteId)
      : this.desafioService.listar();

    forkJoin({
      desafios: desafios$.pipe(catchError(() => of([] as DesafioValidacaoResponse[]))),
      filaRes: this.propostaService.listarFilaPaginado(ambienteId, pagina, this.pageSize).pipe(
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
      )
    }).subscribe({
      next: ({ desafios, filaRes }) => {
        const normalized = Array.isArray(filaRes)
          ? {
              content: filaRes,
              totalElements: filaRes.length,
              totalPages: 1,
              number: 0,
              size: filaRes.length || this.pageSize,
              first: true,
              last: true
            }
          : filaRes;

        this.desafios.set(desafios);
        this.fila.set(normalized.content ?? []);
        this.page.set(normalized.number ?? pagina);
        this.totalPages.set(Math.max(1, normalized.totalPages ?? 1));
        this.totalElements.set(normalized.totalElements ?? (normalized.content?.length ?? 0));
        this.loading.set(false);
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

  openNovoDesafio(): void {
    this.modalError.set(null);
    this.selectedDesafio.set(null);
    this.novoTitulo.set('');
    this.novaDescricao.set('');
    this.novoPublicoAlvo.set('');
    this.novoTamanhoAmostra.set(null);
    this.novaModalidade.set('REMOTO');
    this.novaDuracao.set(30);
    this.activeModal.set('novoDesafio');
  }

  openEditarDesafio(desafio: DesafioValidacaoResponse): void {
    this.modalError.set(null);
    this.selectedDesafio.set(desafio);
    this.novoTitulo.set(desafio.titulo || '');
    this.novaDescricao.set(desafio.descricaoProblema || '');
    this.novoPublicoAlvo.set(desafio.publicoAlvo || '');
    this.novoTamanhoAmostra.set(desafio.tamanhoAmostra ?? null);
    this.novaModalidade.set(desafio.modalidade || 'REMOTO');
    this.novaDuracao.set(desafio.duracaoMaxima ?? 30);
    this.activeModal.set('editarDesafio');
  }

  openInativarDesafio(desafio: DesafioValidacaoResponse): void {
    this.selectedDesafio.set(desafio);
    this.activeModal.set('inativarDesafio');
  }

  openAceitarModal(proposta: PropostaPocResponse): void {
    this.selectedProposta.set(proposta);
    this.activeModal.set('aceitar');
  }

  openRecusarModal(proposta: PropostaPocResponse): void {
    this.selectedProposta.set(proposta);
    this.activeModal.set('recusar');
  }

  openAvaliarMatchModal(proposta: PropostaPocResponse): void {
    this.selectedProposta.set(proposta);
    this.matchEncaixeFezSentido.set(true);
    this.matchNotaQualidade.set(5);
    this.matchComentario.set('');
    this.activeModal.set('avaliarMatch');
  }

  closeModal(): void {
    this.modalError.set(null);
    this.activeModal.set(null);
    this.selectedProposta.set(null);
    this.selectedDesafio.set(null);
  }

  publicarDesafio(): void {
    this.modalError.set(null);
    const titulo = this.novoTitulo().trim();
    const descricaoProblema = this.novaDescricao().trim();
    const ambienteValidacaoId =
      this.authService.entityId() || this.desafios()[0]?.ambienteValidacaoId;

    if (!titulo || !descricaoProblema) {
      const msg = 'Informe o título e a descrição do problema operacional.';
      this.modalError.set(msg);
      this.toastService.show(msg);
      return;
    }

    if (!ambienteValidacaoId) {
      const msg = 'Ambiente de validação não identificado na sessão.';
      this.modalError.set(msg);
      this.toastService.show(msg);
      return;
    }

    const amostra = this.novoTamanhoAmostra();
    this.submitting.set(true);
    this.desafioService
      .criar({
        ambienteValidacaoId,
        titulo,
        descricaoProblema,
        publicoAlvo: this.novoPublicoAlvo().trim() || undefined,
        tamanhoAmostra: amostra && amostra > 0 ? Number(amostra) : undefined,
        modalidade: this.novaModalidade(),
        duracaoMaxima: Number(this.novaDuracao()) || 30
      })
      .subscribe({
        next: (created) => {
          this.desafios.update((list) => [created, ...list]);
          this.novoTitulo.set('');
          this.novaDescricao.set('');
          this.novoPublicoAlvo.set('');
          this.novoTamanhoAmostra.set(null);
          this.submitting.set(false);
          this.closeModal();
          this.toastService.show(
            'Novo Desafio de Validação publicado de forma anônima.'
          );
        },
        error: (err: Error) => {
          this.submitting.set(false);
          const msg = err.message || 'Não foi possível publicar o desafio.';
          this.modalError.set(msg);
          this.toastService.show(msg);
        }
      });
  }

  salvarEdicaoDesafio(): void {
    this.modalError.set(null);
    const desafio = this.selectedDesafio();
    const titulo = this.novoTitulo().trim();
    const descricaoProblema = this.novaDescricao().trim();
    if (!desafio || !titulo || !descricaoProblema) {
      const msg = 'Informe o título e a descrição do problema operacional.';
      this.modalError.set(msg);
      this.toastService.show(msg);
      return;
    }

    const amostra = this.novoTamanhoAmostra();
    this.submitting.set(true);
    this.desafioService
      .atualizar(desafio.id, {
        titulo,
        descricaoProblema,
        publicoAlvo: this.novoPublicoAlvo().trim() || undefined,
        tamanhoAmostra: amostra && amostra > 0 ? Number(amostra) : undefined,
        modalidade: this.novaModalidade(),
        duracaoMaxima: Number(this.novaDuracao()) || 30
      })
      .subscribe({
        next: (updated) => {
          this.desafios.update((list) =>
            list.map((d) => (d.id === desafio.id ? updated : d))
          );
          this.submitting.set(false);
          this.closeModal();
          this.toastService.show('Desafio de Validação atualizado com sucesso!');
        },
        error: (err: Error) => {
          this.submitting.set(false);
          const msg = err.message || 'Não foi possível atualizar o desafio.';
          this.modalError.set(msg);
          this.toastService.show(msg);
        }
      });
  }

  confirmarInativacaoDesafio(): void {
    const desafio = this.selectedDesafio();
    if (!desafio) {
      return;
    }

    this.submitting.set(true);
    this.desafioService.inativar(desafio.id).subscribe({
      next: (updated) => {
        this.desafios.update((list) =>
          list.map((d) => (d.id === desafio.id ? { ...d, ...updated, ativo: false } : d))
        );
        this.submitting.set(false);
        this.closeModal();
        this.toastService.show('Desafio inativado! Ele não aparecerá mais para novas startups.');
      },
      error: (err: Error) => {
        this.submitting.set(false);
        this.toastService.show(err.message || 'Não foi possível inativar o desafio.');
      }
    });
  }

  confirmarAceite(): void {
    const proposta = this.selectedProposta();
    if (!proposta) {
      return;
    }

    this.submitting.set(true);
    this.propostaService.aceitar(proposta.id).subscribe({
      next: () => {
        this.fila.update((list) =>
          list.map((p) => (p.id === proposta.id ? { ...p, status: 'EM_TESTE' } : p))
        );
        this.submitting.set(false);
        this.closeModal();
        this.toastService.show('Match aceito! Identidade revelada e contatos liberados.');
      },
      error: (err: Error) => {
        this.submitting.set(false);
        this.toastService.show(err.message || 'Não foi possível aceitar a proposta.');
      }
    });
  }

  confirmarRecusa(): void {
    const proposta = this.selectedProposta();
    if (!proposta) {
      return;
    }

    const obs = this.motivoObservacao().trim();
    const motivoRecusa = obs
      ? `${this.motivoSelecionado()} — ${obs}`
      : this.motivoSelecionado();

    this.submitting.set(true);
    this.propostaService.recusar(proposta.id, { motivoRecusa }).subscribe({
      next: (updated) => {
        this.fila.update((list) =>
          list.map((p) => (p.id === proposta.id ? updated : p))
        );
        this.motivoObservacao.set('');
        this.submitting.set(false);
        this.closeModal();
        this.toastService.show('Proposta recusada com motivo. Vaga liberada automaticamente.');
      },
      error: (err: Error) => {
        this.submitting.set(false);
        this.toastService.show(err.message || 'Não foi possível recusar a proposta.');
      }
    });
  }

  enviarAvaliacaoMatch(): void {
    const proposta = this.selectedProposta();
    if (!proposta) {
      return;
    }

    this.submitting.set(true);
    this.propostaService
      .avaliarMatch(proposta.id, {
        encaixeFezSentido: this.matchEncaixeFezSentido(),
        notaQualidade: this.matchNotaQualidade(),
        comentario: this.matchComentario().trim() || undefined
      })
      .subscribe({
        next: () => {
          this.avaliados.update((map) => ({ ...map, [proposta.id]: true }));
          this.submitting.set(false);
          this.closeModal();
          this.toastService.show('Avaliação do matchmaking registrada com sucesso!');
        },
        error: (err: Error) => {
          this.submitting.set(false);
          this.toastService.show(err.message || 'Não foi possível registrar a avaliação.');
        }
      });
  }

  desafioTituloPorId(desafioId: string): string {
    return this.desafios().find((d) => d.id === desafioId)?.titulo || desafioId;
  }

  formatPrazo(prazo?: string): string {
    if (!prazo) return '5 dias úteis (PE)';
    try {
      const d = new Date(prazo);
      return Number.isNaN(d.getTime()) ? prazo : `Responder até ${d.toLocaleDateString('pt-BR')}`;
    } catch {
      return prazo;
    }
  }
}
