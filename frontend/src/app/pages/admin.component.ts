import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { catchError, forkJoin, of } from 'rxjs';
import { SidebarLayoutComponent } from '../components/sidebar-layout.component';
import {
  RegistroAuditoriaResponse,
  RegraPlataformaResponse,
  TemaResponse,
  TipoVocabulario
} from '../models/azreal.model';
import { Usuario } from '../models/usuario.model';
import { PropostaPocService } from '../services/proposta-poc.service';
import { RegraPlataformaService } from '../services/regra-plataforma.service';
import { TemaService } from '../services/tema.service';
import { ToastService } from '../services/toast.service';
import { UsuarioService } from '../services/usuario.service';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [SidebarLayoutComponent, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin.component.html'
})
export class AdminComponent implements OnInit {
  private readonly temaService = inject(TemaService);
  private readonly regraService = inject(RegraPlataformaService);
  private readonly usuarioService = inject(UsuarioService);
  private readonly propostaService = inject(PropostaPocService);
  private readonly toastService = inject(ToastService);

  protected readonly activeTab = signal<'temas' | 'termos' | 'usuarios' | 'auditoria'>('temas');
  protected readonly loading = signal<boolean>(false);
  protected readonly submitting = signal<boolean>(false);

  // Temas (RF08)
  protected readonly temas = signal<TemaResponse[]>([]);
  protected readonly filtroTemas = signal<'todos' | 'ativos' | 'inativos'>('todos');
  protected readonly temaModalOpen = signal<boolean>(false);
  protected readonly editingTemaId = signal<string | null>(null);
  protected readonly temaNome = signal<string>('');
  protected readonly temaDescricao = signal<string>('');
  protected readonly temaTipo = signal<TipoVocabulario>('TEMA');
  protected readonly temaAtivo = signal<boolean>(true);

  protected readonly temasFiltrados = computed(() => {
    const f = this.filtroTemas();
    if (f === 'ativos') return this.temas().filter((t) => t.ativo);
    if (f === 'inativos') return this.temas().filter((t) => !t.ativo);
    return this.temas();
  });

  // Modelo Termo de Piloto (RF09)
  protected readonly regras = signal<RegraPlataformaResponse[]>([]);
  protected readonly regraModalOpen = signal<boolean>(false);
  protected readonly editingRegraId = signal<string | null>(null);
  protected readonly regraTexto = signal<string>('');
  protected readonly regraAtivo = signal<boolean>(true);

  // Usuários (RF07)
  protected readonly usuarios = signal<Usuario[]>([]);
  protected readonly buscaUsuario = signal<string>('');
  protected readonly usuariosFiltrados = computed(() => {
    const q = this.buscaUsuario().trim().toLowerCase();
    if (!q) return this.usuarios();
    return this.usuarios().filter(
      (u) => u.nome?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q)
    );
  });

  // Auditoria (RNF08)
  protected readonly auditoriaPropostaId = signal<string>('');
  protected readonly auditoriaEventos = signal<RegistroAuditoriaResponse[]>([]);
  protected readonly loadingAuditoria = signal<boolean>(false);
  protected readonly auditoriaConsultada = signal<boolean>(false);

  ngOnInit(): void {
    this.carregarDados();
  }

  carregarDados(): void {
    this.loading.set(true);
    forkJoin({
      temas: this.temaService.listarTodos().pipe(catchError(() => of([] as TemaResponse[]))),
      regras: this.regraService
        .listarTodos()
        .pipe(catchError(() => of([] as RegraPlataformaResponse[]))),
      usuarios: this.usuarioService.listar().pipe(catchError(() => of([] as Usuario[])))
    }).subscribe({
      next: ({ temas, regras, usuarios }) => {
        this.temas.set(temas);
        this.regras.set(regras);
        this.usuarios.set(usuarios);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
      }
    });
  }

  // --- TEMAS (RF08) ---
  openNovoTema(): void {
    this.editingTemaId.set(null);
    this.temaNome.set('');
    this.temaDescricao.set('');
    this.temaTipo.set('TEMA');
    this.temaAtivo.set(true);
    this.temaModalOpen.set(true);
  }

  openEditarTema(tema: TemaResponse): void {
    this.editingTemaId.set(tema.id);
    this.temaNome.set(tema.nome);
    this.temaDescricao.set(tema.descricao || '');
    this.temaTipo.set(tema.tipo || 'TEMA');
    this.temaAtivo.set(tema.ativo);
    this.temaModalOpen.set(true);
  }

  salvarTema(): void {
    const nome = this.temaNome().trim();
    if (!nome) {
      this.toastService.show('Informe o nome do tema ou setor.');
      return;
    }

    const payload = {
      nome,
      descricao: this.temaDescricao().trim() || undefined,
      tipo: this.temaTipo(),
      ativo: this.temaAtivo()
    };

    const id = this.editingTemaId();
    this.submitting.set(true);

    const req$ = id ? this.temaService.atualizar(id, payload) : this.temaService.criar(payload);
    req$.subscribe({
      next: (saved) => {
        if (id) {
          this.temas.update((list) => list.map((t) => (t.id === id ? saved : t)));
          this.toastService.show('Tema atualizado com sucesso!');
        } else {
          this.temas.update((list) => [saved, ...list]);
          this.toastService.show('Tema criado com sucesso!');
        }
        this.submitting.set(false);
        this.temaModalOpen.set(false);
      },
      error: (err: Error) => {
        this.submitting.set(false);
        this.toastService.show(err.message || 'Não foi possível salvar o tema.');
      }
    });
  }

  alternarAtivoTema(tema: TemaResponse): void {
    this.temaService.alterarAtivo(tema.id, !tema.ativo).subscribe({
      next: (updated) => {
        this.temas.update((list) => list.map((t) => (t.id === tema.id ? updated : t)));
        this.toastService.show(`Tema "${updated.nome}" ${updated.ativo ? 'ativado' : 'inativado'}.`);
      },
      error: (err: Error) => {
        this.toastService.show(err.message || 'Não foi possível alterar o status do tema.');
      }
    });
  }

  // --- MODELO TERMO DE PILOTO (RF09) ---
  openNovaRegra(): void {
    this.editingRegraId.set(null);
    this.regraTexto.set('');
    this.regraAtivo.set(true);
    this.regraModalOpen.set(true);
  }

  openEditarRegra(regra: RegraPlataformaResponse): void {
    this.editingRegraId.set(regra.id);
    this.regraTexto.set(regra.texto);
    this.regraAtivo.set(regra.ativo);
    this.regraModalOpen.set(true);
  }

  salvarRegra(): void {
    const texto = this.regraTexto().trim();
    if (!texto) {
      this.toastService.show('Informe o texto completo do Termo de Piloto e Sigilo.');
      return;
    }

    const id = this.editingRegraId();
    const payload = { texto, ativo: this.regraAtivo() };
    this.submitting.set(true);

    const req$ = id ? this.regraService.atualizar(id, payload) : this.regraService.criar(payload);
    req$.subscribe({
      next: (saved) => {
        if (id) {
          this.regras.update((list) => list.map((r) => (r.id === id ? saved : r)));
          this.toastService.show('Modelo do Termo de Piloto atualizado!');
        } else {
          this.regras.update((list) => [saved, ...list]);
          this.toastService.show('Nova versão do Termo de Piloto cadastrada!');
        }
        this.submitting.set(false);
        this.regraModalOpen.set(false);
      },
      error: (err: Error) => {
        this.submitting.set(false);
        this.toastService.show(err.message || 'Não foi possível salvar o termo.');
      }
    });
  }

  definirRegraAtiva(regra: RegraPlataformaResponse): void {
    this.regraService.definirAtivo(regra.id, true).subscribe({
      next: (updated) => {
        this.regras.update((list) =>
          list.map((r) => (r.id === regra.id ? updated : { ...r, ativo: false }))
        );
        this.toastService.show('Versão definida como ativa para novas propostas!');
      },
      error: (err: Error) => {
        this.toastService.show(err.message || 'Não foi possível ativar esta versão.');
      }
    });
  }

  // --- USUÁRIOS (RF07) ---
  alternarAtivoUsuario(usuario: Usuario): void {
    const novoAtivo = usuario.ativo === false;
    this.usuarioService.alterarAtivo(usuario.id, novoAtivo).subscribe({
      next: (updated) => {
        this.usuarios.update((list) =>
          list.map((u) => (u.id === usuario.id ? { ...u, ...updated, ativo: novoAtivo } : u))
        );
        this.toastService.show(
          `Conta "${usuario.nome}" ${novoAtivo ? 'ativada' : 'desativada'} com sucesso.`
        );
      },
      error: (err: Error) => {
        this.toastService.show(err.message || 'Não foi possível alterar o status da conta.');
      }
    });
  }

  excluirUsuario(usuario: Usuario): void {
    this.usuarioService.deletar(usuario.id).subscribe({
      next: () => {
        this.usuarios.update((list) => list.filter((u) => u.id !== usuario.id));
        this.toastService.show(`Conta "${usuario.nome}" removida.`);
      },
      error: (err: Error) => {
        this.toastService.show(err.message || 'Não foi possível remover a conta.');
      }
    });
  }

  // --- AUDITORIA (RNF08) ---
  consultarAuditoria(): void {
    const id = this.auditoriaPropostaId().trim();
    if (!id) {
      this.toastService.show('Informe o UUID da proposta ou do Termo de Piloto.');
      return;
    }

    this.loadingAuditoria.set(true);
    this.auditoriaConsultada.set(false);
    this.propostaService
      .obterAuditoria(id)
      .pipe(catchError(() => of([] as RegistroAuditoriaResponse[])))
      .subscribe((eventos) => {
        this.auditoriaEventos.set(eventos);
        this.auditoriaConsultada.set(true);
        this.loadingAuditoria.set(false);
      });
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
}
