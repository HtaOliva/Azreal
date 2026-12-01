import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  AvaliacaoMatchRequest,
  AvaliacaoMatchResponse,
  ConfirmacaoExecucaoRequest,
  ConfirmacaoExecucaoResponse,
  EntregaPilotoRequest,
  PageResponse,
  PropostaPocRequest,
  PropostaPocResponse,
  RecusaPropostaRequest,
  RegistroAuditoriaResponse,
  TermoPilotoResponse
} from '../models/azreal.model';

@Injectable({ providedIn: 'root' })
export class PropostaPocService {
  private readonly http = inject(HttpClient);

  criar(payload: PropostaPocRequest): Observable<PropostaPocResponse> {
    return this.http.post<PropostaPocResponse>('/propostas-poc', payload);
  }

  listarMinhas(startupId?: string): Observable<PropostaPocResponse[]> {
    let params = new HttpParams();
    if (startupId) {
      params = params.set('startupId', startupId);
    }
    return this.http.get<PropostaPocResponse[]>('/propostas-poc/minhas', { params });
  }

  listarMinhasPaginado(
    startupId?: string,
    page = 0,
    size = 10
  ): Observable<PageResponse<PropostaPocResponse>> {
    let params = new HttpParams().set('page', page).set('size', size);
    if (startupId) {
      params = params.set('startupId', startupId);
    }
    return this.http.get<PageResponse<PropostaPocResponse>>('/propostas-poc/minhas/paginado', {
      params
    });
  }

  listarFila(ambienteValidacaoId?: string): Observable<PropostaPocResponse[]> {
    let params = new HttpParams();
    if (ambienteValidacaoId) {
      params = params.set('ambienteValidacaoId', ambienteValidacaoId);
    }
    return this.http.get<PropostaPocResponse[]>('/propostas-poc/fila', { params });
  }

  listarFilaPaginado(
    ambienteValidacaoId?: string,
    page = 0,
    size = 10
  ): Observable<PageResponse<PropostaPocResponse>> {
    let params = new HttpParams().set('page', page).set('size', size);
    if (ambienteValidacaoId) {
      params = params.set('ambienteValidacaoId', ambienteValidacaoId);
    }
    return this.http.get<PageResponse<PropostaPocResponse>>('/propostas-poc/fila/paginado', {
      params
    });
  }

  cancelar(propostaId: string): Observable<PropostaPocResponse> {
    return this.http.post<PropostaPocResponse>(`/propostas-poc/${propostaId}/cancelar`, {});
  }

  aceitar(propostaId: string): Observable<TermoPilotoResponse> {
    return this.http.post<TermoPilotoResponse>(`/propostas-poc/${propostaId}/aceitar`, {});
  }

  recusar(propostaId: string, payload: RecusaPropostaRequest): Observable<PropostaPocResponse> {
    return this.http.post<PropostaPocResponse>(`/propostas-poc/${propostaId}/recusar`, payload);
  }

  obterTermo(propostaId: string): Observable<TermoPilotoResponse> {
    return this.http.get<TermoPilotoResponse>(`/propostas-poc/${propostaId}/termo`);
  }

  registrarEntrega(
    propostaId: string,
    payload: EntregaPilotoRequest
  ): Observable<TermoPilotoResponse> {
    return this.http.post<TermoPilotoResponse>(`/propostas-poc/${propostaId}/entrega`, payload);
  }

  confirmarResultado(
    propostaId: string,
    payload: ConfirmacaoExecucaoRequest
  ): Observable<ConfirmacaoExecucaoResponse> {
    return this.http.post<ConfirmacaoExecucaoResponse>(
      `/propostas-poc/${propostaId}/confirmacao-resultado`,
      payload
    );
  }

  avaliarMatch(
    propostaId: string,
    payload: AvaliacaoMatchRequest
  ): Observable<AvaliacaoMatchResponse> {
    return this.http.post<AvaliacaoMatchResponse>(
      `/propostas-poc/${propostaId}/avaliar-match`,
      payload
    );
  }

  listarAvaliacoesMatch(propostaId: string): Observable<AvaliacaoMatchResponse[]> {
    return this.http.get<AvaliacaoMatchResponse[]>(
      `/propostas-poc/${propostaId}/avaliacoes-match`
    );
  }

  obterAuditoria(propostaId: string): Observable<RegistroAuditoriaResponse[]> {
    return this.http.get<RegistroAuditoriaResponse[]>(`/propostas-poc/${propostaId}/auditoria`);
  }
}
