import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  DesafioValidacaoRequest,
  DesafioValidacaoResponse,
  DesafioValidacaoUpdateRequest,
  PageResponse
} from '../models/azreal.model';

@Injectable({ providedIn: 'root' })
export class DesafioService {
  private readonly http = inject(HttpClient);

  listar(): Observable<DesafioValidacaoResponse[]> {
    return this.http.get<DesafioValidacaoResponse[]>('/desafios');
  }

  listarPaginado(page = 0, size = 10): Observable<PageResponse<DesafioValidacaoResponse>> {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<PageResponse<DesafioValidacaoResponse>>('/desafios/paginado', { params });
  }

  buscar(id: string): Observable<DesafioValidacaoResponse> {
    return this.http.get<DesafioValidacaoResponse>(`/desafios/${id}`);
  }

  listarPorAmbiente(ambienteId: string): Observable<DesafioValidacaoResponse[]> {
    return this.http.get<DesafioValidacaoResponse[]>(`/desafios/ambiente/${ambienteId}`);
  }

  criar(payload: DesafioValidacaoRequest): Observable<DesafioValidacaoResponse> {
    return this.http.post<DesafioValidacaoResponse>('/desafios', payload);
  }

  atualizar(
    id: string,
    payload: DesafioValidacaoUpdateRequest
  ): Observable<DesafioValidacaoResponse> {
    return this.http.put<DesafioValidacaoResponse>(`/desafios/${id}`, payload);
  }

  inativar(id: string): Observable<DesafioValidacaoResponse> {
    return this.http.patch<DesafioValidacaoResponse>(`/desafios/${id}/inativar`, {});
  }
}
