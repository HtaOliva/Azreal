import { AvaliacaoMetrica } from '../models/azreal.model';

export function formatAvaliacao(avaliacao?: AvaliacaoMetrica): string {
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

export function formatData(dateStr?: string): string {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  return Number.isNaN(d.getTime()) ? dateStr : d.toLocaleDateString('pt-BR');
}

export function formatDataHora(dateStr?: string): string {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return (
    d.toLocaleDateString('pt-BR') +
    ' às ' +
    d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  );
}
