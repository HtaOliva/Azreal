import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AvaliacaoMetrica, RegistroOficialPocResponse } from '../models/azreal.model';
import { RegistroPocService } from '../services/registro-poc.service';

@Component({
  selector: 'app-verificar-poc',
  standalone: true,
  imports: [FormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './verificar-poc.component.html'
})
export class VerificarPocComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly registroService = inject(RegistroPocService);

  protected readonly codigo = signal<string>('');
  protected readonly loading = signal<boolean>(false);
  protected readonly consultado = signal<boolean>(false);
  protected readonly registro = signal<RegistroOficialPocResponse | null>(null);
  protected readonly erro = signal<string | null>(null);

  ngOnInit(): void {
    const paramCodigo = this.route.snapshot.paramMap.get('codigo')?.trim();
    if (paramCodigo) {
      this.codigo.set(paramCodigo);
      this.verificar();
    }
  }

  verificar(): void {
    const code = this.codigo().trim();
    if (!code) {
      this.erro.set('Informe o código verificador do registro declarado pelo parceiro.');
      this.registro.set(null);
      this.consultado.set(true);
      return;
    }

    this.loading.set(true);
    this.erro.set(null);
    this.registro.set(null);
    this.consultado.set(false);

    this.registroService.verificarPorCodigo(code).subscribe({
      next: (res) => {
        this.registro.set(res);
        this.consultado.set(true);
        this.loading.set(false);
      },
      error: () => {
        this.registro.set(null);
        this.erro.set('Registro não encontrado. Confira o código verificador digitado.');
        this.consultado.set(true);
        this.loading.set(false);
      }
    });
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
}
