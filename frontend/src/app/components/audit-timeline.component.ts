import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RegistroAuditoriaResponse } from '../models/azreal.model';
import { formatDataHora } from '../utils/formatters';

@Component({
  selector: 'app-audit-timeline',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ol class="audit-timeline">
      @for (item of eventos(); track item.id) {
        <li class="audit-item">
          <div class="audit-header">
            <span class="badge badge-lavender">
              @if (item.statusAnterior && item.statusNovo) {
                {{ item.statusAnterior }} → {{ item.statusNovo }}
              } @else {
                {{ item.acao }}
              }
            </span>
            <span class="audit-time">{{ formatDataHora(item.dataHora) }}</span>
          </div>
          <p class="audit-action"><strong>{{ item.acao }}</strong></p>
          @if (item.detalhes) {
            <p class="audit-details">{{ item.detalhes }}</p>
          }
          @if (item.usuarioResponsavel) {
            <p class="audit-user">Responsável: {{ item.usuarioResponsavel }}</p>
          }
        </li>
      }
    </ol>
  `
})
export class AuditTimelineComponent {
  readonly eventos = input.required<RegistroAuditoriaResponse[]>();
  protected readonly formatDataHora = formatDataHora;
}
