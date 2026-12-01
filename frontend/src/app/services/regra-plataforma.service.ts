import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { RegraPlataformaRequest, RegraPlataformaResponse } from '../models/azreal.model';

@Injectable({ providedIn: 'root' })
export class RegraPlataformaService {
  private readonly http = inject(HttpClient);

  obterAtivo(): Observable<RegraPlataformaResponse> {
    return this.http.get<RegraPlataformaResponse>('/termos/modelo-piloto');
  }

  listarTodos(): Observable<RegraPlataformaResponse[]> {
    return this.http.get<RegraPlataformaResponse[]>('/termos/modelo-piloto/todos');
  }

  criar(payload: RegraPlataformaRequest): Observable<RegraPlataformaResponse> {
    return this.http.post<RegraPlataformaResponse>('/termos/modelo-piloto', payload);
  }

  atualizar(id: string, payload: RegraPlataformaRequest): Observable<RegraPlataformaResponse> {
    return this.http.put<RegraPlataformaResponse>(`/termos/modelo-piloto/${id}`, payload);
  }

  definirAtivo(id: string, ativo = true): Observable<RegraPlataformaResponse> {
    return this.http.put<RegraPlataformaResponse>(`/termos/modelo-piloto/${id}/ativo`, { ativo });
  }
}
